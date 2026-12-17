using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using SkillSpark.Api.Repositories;

namespace SkillSpark.Api.Controllers;

[ApiController]
[Route("api/payroll")]
public class PayrollController : ControllerBase
{
    private readonly PayrollRepository _repo;

    public PayrollController(PayrollRepository repo)
    {
        _repo = repo;
    }

    private string CurrentActor =>
        User.FindFirstValue(ClaimTypes.Name)
        ?? User.FindFirstValue(ClaimTypes.Email)
        ?? "Admin";

    // ==================== BIOMETRIC DEVICES ====================

    [Authorize(Roles = "Admin")]
    [HttpGet("biometric/devices")]
    public async Task<IActionResult> GetDevices() => Ok(await _repo.GetDevicesAsync());

    [Authorize(Roles = "Admin")]
    [HttpPost("biometric/devices")]
    public async Task<IActionResult> SaveDevice([FromBody] SaveBiometricDeviceRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.DeviceName) || string.IsNullOrWhiteSpace(req.SerialNumber))
            return BadRequest(new { message = "Device Name and Serial Number are required." });

        var saved = await _repo.SaveDeviceAsync(req);
        return Ok(new { message = $"Biometric device '{saved.DeviceName}' saved!", device = saved });
    }

    [Authorize(Roles = "Admin")]
    [HttpDelete("biometric/devices/{id:int}")]
    public async Task<IActionResult> DeleteDevice(int id)
    {
        var ok = await _repo.DeleteDeviceAsync(id);
        return ok ? Ok(new { message = "Biometric device removed." }) : NotFound();
    }

    // ==================== EMPLOYEE BIOMETRIC MAPPING & PUNCHES ====================

    [Authorize(Roles = "Admin")]
    [HttpGet("biometric/mappings")]
    public async Task<IActionResult> GetMappings() => Ok(await _repo.GetBiometricMapsAsync());

    [Authorize(Roles = "Admin")]
    [HttpPut("biometric/mappings")]
    public async Task<IActionResult> SaveMapping([FromBody] SaveBiometricMapRequest req)
    {
        if (req.UserId <= 0 || string.IsNullOrWhiteSpace(req.BiometricEnrollId))
            return BadRequest(new { message = "Employee and Biometric Enroll ID are required." });

        await _repo.SaveBiometricMapAsync(req);
        return Ok(new { message = "Employee biometric & salary mapping saved!" });
    }

    [Authorize(Roles = "Admin")]
    [HttpGet("biometric/punches")]
    public async Task<IActionResult> GetRecentPunches() => Ok(await _repo.GetRecentPunchesAsync());

    [Authorize(Roles = "Admin")]
    [HttpPost("biometric/punches")]
    public async Task<IActionResult> RecordManualPunch([FromBody] RecordPunchRequest req)
    {
        if (req.UserId <= 0) return BadRequest(new { message = "Please select a staff member." });
        var id = await _repo.RecordPunchAsync(req);
        return Ok(new { id, message = $"Attendance punch ({req.PunchType}) recorded!" });
    }

    /// <summary>
    /// Live Cloud Push endpoint for eSSL / ZKTeco / Hikvision biometric devices.
    /// Authenticated via device SerialNumber + X-Device-Key header matching BiometricDevices.ApiKey.
    /// </summary>
    [HttpPost("biometric/push")]
    public async Task<IActionResult> CloudBiometricPush([FromBody] CloudBiometricPushRequest req)
    {
        var key = Request.Headers["X-Device-Key"].FirstOrDefault() ?? string.Empty;
        var devices = await _repo.GetDevicesAsync();
        var device = devices.FirstOrDefault(d =>
            d.IsActive &&
            d.SerialNumber.Equals(req.SerialNumber?.Trim(), StringComparison.OrdinalIgnoreCase) &&
            d.ApiKey == key);

        if (device == null)
            return Unauthorized(new { message = "Invalid biometric device serial number or X-Device-Key." });

        var maps = await _repo.GetBiometricMapsAsync();
        var emp = maps.FirstOrDefault(m => m.BiometricEnrollId.Equals(req.BiometricEnrollId?.Trim(), StringComparison.OrdinalIgnoreCase));
        if (emp == null)
            return NotFound(new { message = $"No employee mapped to Biometric Enroll ID '{req.BiometricEnrollId}'." });

        var id = await _repo.RecordPunchAsync(new RecordPunchRequest(
            emp.UserId,
            device.Id,
            req.PunchTime ?? DateTime.UtcNow,
            req.PunchType,
            req.VerifyMode,
            "Biometric-CloudPush"));

        return Ok(new { ok = true, punchId = id, employee = emp.FullName, device = device.DeviceName });
    }

    // ==================== PAYROLL RUNS: GENERATE, APPROVE, LOCK, UNLOCK + AUDIT LOG ====================

    [Authorize(Roles = "Admin")]
    [HttpGet("runs/{payMonth}")]
    public async Task<IActionResult> GetPayrollByMonth(string payMonth)
    {
        var run = await _repo.GetPayrollRunByMonthAsync(payMonth);
        if (run == null)
            return Ok(new { run = (PayrollRunDto?)null, items = Array.Empty<PayrollItemDto>(), auditLogs = Array.Empty<PayrollAuditLogDto>() });

        var items = await _repo.GetPayrollItemsAsync(run.Id);
        var auditLogs = await _repo.GetAuditLogsAsync(run.Id);
        return Ok(new { run, items, auditLogs });
    }

    [Authorize(Roles = "Admin")]
    [HttpPost("runs/generate")]
    public async Task<IActionResult> GeneratePayroll([FromBody] GeneratePayrollRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.PayMonth))
            return BadRequest(new { message = "PayMonth (YYYY-MM) is required." });

        try
        {
            var runId = await _repo.GeneratePayrollAsync(req.PayMonth.Trim(), CurrentActor, req.WorkingDays);
            return Ok(new { id = runId, message = $"Payroll generated for {req.PayMonth}!" });
        }
        catch (SqlException ex) when (ex.Number >= 50000)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [Authorize(Roles = "Admin")]
    [HttpPut("items/{itemId:int}")]
    public async Task<IActionResult> UpdatePayrollItem(int itemId, [FromBody] UpdatePayrollItemRequest req)
    {
        try
        {
            await _repo.UpdatePayrollItemAsync(itemId, req, CurrentActor);
            return Ok(new { message = "Payroll item updated!" });
        }
        catch (SqlException ex) when (ex.Number >= 50000)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [Authorize(Roles = "Admin")]
    [HttpPost("runs/{runId:int}/approve")]
    public async Task<IActionResult> ApprovePayroll(int runId, [FromBody] PayrollStatusActionRequest? req)
    {
        try
        {
            await _repo.SetPayrollStatusAsync(runId, "Approved", CurrentActor, req?.Reason);
            return Ok(new { message = "Payroll approved! Ready to lock." });
        }
        catch (SqlException ex) when (ex.Number >= 50000)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [Authorize(Roles = "Admin")]
    [HttpPost("runs/{runId:int}/lock")]
    public async Task<IActionResult> LockPayroll(int runId, [FromBody] PayrollStatusActionRequest? req)
    {
        try
        {
            await _repo.SetPayrollStatusAsync(runId, "Locked", CurrentActor, req?.Reason);
            return Ok(new { message = "Payroll LOCKED! Edits are now frozen." });
        }
        catch (SqlException ex) when (ex.Number >= 50000)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [Authorize(Roles = "Admin")]
    [HttpPost("runs/{runId:int}/unlock")]
    public async Task<IActionResult> UnlockPayroll(int runId, [FromBody] PayrollStatusActionRequest req)
    {
        if (string.IsNullOrWhiteSpace(req?.Reason) || req.Reason.Trim().Length < 3)
            return BadRequest(new { message = "Please provide a clear unlock reason (min 3 characters) for the audit log." });

        try
        {
            await _repo.SetPayrollStatusAsync(runId, "Draft", CurrentActor, req.Reason.Trim());
            return Ok(new { message = "Payroll UNLOCKED and reverted to Draft (logged in Audit Trail)." });
        }
        catch (SqlException ex) when (ex.Number >= 50000)
        {
            return BadRequest(new { message = ex.Message });
        }
    }
}
