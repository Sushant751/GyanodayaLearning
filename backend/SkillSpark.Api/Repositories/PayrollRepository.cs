using System.Data;
using Dapper;
using SkillSpark.Api.Data;

namespace SkillSpark.Api.Repositories;

public class BiometricDeviceDto
{
    public int Id { get; set; }
    public string DeviceName { get; set; } = string.Empty;
    public string Brand { get; set; } = "eSSL";
    public string SerialNumber { get; set; } = string.Empty;
    public string ConnectionMode { get; set; } = "CloudPush";
    public string? IpAddress { get; set; }
    public int Port { get; set; } = 4370;
    public string? BranchLocation { get; set; }
    public string ApiKey { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
    public DateTime? LastSyncAt { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class EmployeeBiometricMapDto
{
    public int UserId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public int MapId { get; set; }
    public string BiometricEnrollId { get; set; } = string.Empty;
    public decimal BaseMonthlySalary { get; set; }
    public string ShiftStart { get; set; } = "09:30";
    public string ShiftEnd { get; set; } = "18:30";
    public int GraceMinutes { get; set; } = 15;
    public bool IsActive { get; set; } = true;
}

public class AttendancePunchDto
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public int? DeviceId { get; set; }
    public string DeviceName { get; set; } = string.Empty;
    public DateTime PunchTime { get; set; }
    public string PunchType { get; set; } = "IN";
    public string VerifyMode { get; set; } = "Fingerprint";
    public string Source { get; set; } = "Biometric";
}

public class PayrollRunDto
{
    public int Id { get; set; }
    public string PayMonth { get; set; } = string.Empty;
    public string Status { get; set; } = "Draft";
    public int TotalEmployees { get; set; }
    public decimal TotalNetPay { get; set; }
    public string? ApprovedBy { get; set; }
    public DateTime? ApprovedAt { get; set; }
    public string? LockedBy { get; set; }
    public DateTime? LockedAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class PayrollItemDto
{
    public int Id { get; set; }
    public int PayrollRunId { get; set; }
    public int UserId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public int WorkingDays { get; set; }
    public int PresentDays { get; set; }
    public int AbsentDays { get; set; }
    public decimal BaseSalary { get; set; }
    public decimal Allowances { get; set; }
    public decimal Deductions { get; set; }
    public decimal NetPay { get; set; }
}

public class PayrollAuditLogDto
{
    public int Id { get; set; }
    public int PayrollRunId { get; set; }
    public string Action { get; set; } = string.Empty;
    public string PerformedBy { get; set; } = string.Empty;
    public string? Reason { get; set; }
    public DateTime CreatedAt { get; set; }
}

public record SaveBiometricDeviceRequest(
    int Id,
    string DeviceName,
    string Brand,
    string SerialNumber,
    string ConnectionMode,
    string? IpAddress,
    int Port,
    string? BranchLocation,
    string ApiKey,
    bool IsActive
);

public record SaveBiometricMapRequest(
    int UserId,
    string BiometricEnrollId,
    decimal BaseMonthlySalary,
    string ShiftStart,
    string ShiftEnd,
    int GraceMinutes,
    bool IsActive
);

public record RecordPunchRequest(
    int UserId,
    int? DeviceId,
    DateTime? PunchTime,
    string PunchType = "IN",
    string VerifyMode = "Fingerprint",
    string Source = "Manual"
);

public record CloudBiometricPushRequest(
    string SerialNumber,
    string BiometricEnrollId,
    DateTime? PunchTime,
    string PunchType = "IN",
    string VerifyMode = "Fingerprint"
);

public record GeneratePayrollRequest(string PayMonth, int WorkingDays = 26);
public record UpdatePayrollItemRequest(int PresentDays, decimal Allowances, decimal Deductions);
public record PayrollStatusActionRequest(string? Reason);

public class PayrollRepository
{
    private readonly IDbConnectionFactory _db;

    public PayrollRepository(IDbConnectionFactory db)
    {
        _db = db;
    }

    public async Task<List<BiometricDeviceDto>> GetDevicesAsync()
    {
        using var conn = _db.CreateConnection();
        return (await conn.QueryAsync<BiometricDeviceDto>(
            "dbo.sp_BiometricDevice_GetAll",
            commandType: CommandType.StoredProcedure)).ToList();
    }

    public async Task<BiometricDeviceDto> SaveDeviceAsync(SaveBiometricDeviceRequest req)
    {
        using var conn = _db.CreateConnection();
        return await conn.QuerySingleAsync<BiometricDeviceDto>(
            "dbo.sp_BiometricDevice_Save",
            new
            {
                req.Id,
                DeviceName = req.DeviceName.Trim(),
                Brand = string.IsNullOrWhiteSpace(req.Brand) ? "eSSL" : req.Brand.Trim(),
                SerialNumber = req.SerialNumber.Trim(),
                ConnectionMode = string.IsNullOrWhiteSpace(req.ConnectionMode) ? "CloudPush" : req.ConnectionMode.Trim(),
                IpAddress = req.IpAddress?.Trim(),
                Port = req.Port <= 0 ? 4370 : req.Port,
                BranchLocation = req.BranchLocation?.Trim(),
                ApiKey = string.IsNullOrWhiteSpace(req.ApiKey) ? Guid.NewGuid().ToString("N")[..16] : req.ApiKey.Trim(),
                req.IsActive
            },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<bool> DeleteDeviceAsync(int id)
    {
        using var conn = _db.CreateConnection();
        var affected = await conn.ExecuteScalarAsync<int>(
            "dbo.sp_BiometricDevice_Delete",
            new { Id = id },
            commandType: CommandType.StoredProcedure);
        return affected > 0;
    }

    public async Task<List<EmployeeBiometricMapDto>> GetBiometricMapsAsync()
    {
        using var conn = _db.CreateConnection();
        return (await conn.QueryAsync<EmployeeBiometricMapDto>(
            "dbo.sp_BiometricMap_GetAll",
            commandType: CommandType.StoredProcedure)).ToList();
    }

    public async Task SaveBiometricMapAsync(SaveBiometricMapRequest req)
    {
        using var conn = _db.CreateConnection();
        await conn.ExecuteAsync(
            "dbo.sp_BiometricMap_Save",
            new
            {
                req.UserId,
                BiometricEnrollId = req.BiometricEnrollId.Trim(),
                req.BaseMonthlySalary,
                ShiftStart = string.IsNullOrWhiteSpace(req.ShiftStart) ? "09:30" : req.ShiftStart.Trim(),
                ShiftEnd = string.IsNullOrWhiteSpace(req.ShiftEnd) ? "18:30" : req.ShiftEnd.Trim(),
                GraceMinutes = Math.Max(0, req.GraceMinutes),
                req.IsActive
            },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<int> RecordPunchAsync(RecordPunchRequest req)
    {
        using var conn = _db.CreateConnection();
        return await conn.ExecuteScalarAsync<int>(
            "dbo.sp_AttendancePunch_Record",
            new
            {
                req.UserId,
                req.DeviceId,
                req.PunchTime,
                PunchType = string.IsNullOrWhiteSpace(req.PunchType) ? "IN" : req.PunchType.Trim().ToUpperInvariant(),
                VerifyMode = string.IsNullOrWhiteSpace(req.VerifyMode) ? "Fingerprint" : req.VerifyMode.Trim(),
                Source = string.IsNullOrWhiteSpace(req.Source) ? "Biometric" : req.Source.Trim()
            },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<List<AttendancePunchDto>> GetRecentPunchesAsync()
    {
        using var conn = _db.CreateConnection();
        return (await conn.QueryAsync<AttendancePunchDto>(
            "dbo.sp_AttendancePunch_GetRecent",
            commandType: CommandType.StoredProcedure)).ToList();
    }

    public async Task<PayrollRunDto?> GetPayrollRunByMonthAsync(string payMonth)
    {
        using var conn = _db.CreateConnection();
        return await conn.QuerySingleOrDefaultAsync<PayrollRunDto>(
            "dbo.sp_PayrollRun_GetByMonth",
            new { PayMonth = payMonth },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<List<PayrollItemDto>> GetPayrollItemsAsync(int runId)
    {
        using var conn = _db.CreateConnection();
        return (await conn.QueryAsync<PayrollItemDto>(
            "dbo.sp_PayrollRun_GetItems",
            new { PayrollRunId = runId },
            commandType: CommandType.StoredProcedure)).ToList();
    }

    public async Task<int> GeneratePayrollAsync(string payMonth, string performedBy, int workingDays = 26)
    {
        using var conn = _db.CreateConnection();
        return await conn.ExecuteScalarAsync<int>(
            "dbo.sp_PayrollRun_Generate",
            new { PayMonth = payMonth, PerformedBy = performedBy, WorkingDays = Math.Clamp(workingDays, 1, 31) },
            commandType: CommandType.StoredProcedure);
    }

    public async Task UpdatePayrollItemAsync(int itemId, UpdatePayrollItemRequest req, string performedBy)
    {
        using var conn = _db.CreateConnection();
        await conn.ExecuteAsync(
            "dbo.sp_PayrollItem_Update",
            new { ItemId = itemId, req.PresentDays, req.Allowances, req.Deductions, PerformedBy = performedBy },
            commandType: CommandType.StoredProcedure);
    }

    public async Task SetPayrollStatusAsync(int runId, string targetStatus, string performedBy, string? reason)
    {
        using var conn = _db.CreateConnection();
        await conn.ExecuteAsync(
            "dbo.sp_PayrollRun_SetStatus",
            new { PayrollRunId = runId, TargetStatus = targetStatus, PerformedBy = performedBy, Reason = reason },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<List<PayrollAuditLogDto>> GetAuditLogsAsync(int runId)
    {
        using var conn = _db.CreateConnection();
        return (await conn.QueryAsync<PayrollAuditLogDto>(
            "dbo.sp_PayrollAudit_GetByRun",
            new { PayrollRunId = runId },
            commandType: CommandType.StoredProcedure)).ToList();
    }
}
