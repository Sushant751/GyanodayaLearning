using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SkillSpark.Api.Repositories;
using SkillSpark.Api.Services;

namespace SkillSpark.Api.Controllers;

[ApiController]
[Route("api/storage-settings")]
public class StorageSettingsController : ControllerBase
{
    private readonly StorageSettingsRepository _repo;
    private readonly IVideoStorageService _videoStorage;
    private readonly CloudflareR2Service _r2;

    public StorageSettingsController(
        StorageSettingsRepository repo,
        IVideoStorageService videoStorage,
        CloudflareR2Service r2)
    {
        _repo = repo;
        _videoStorage = videoStorage;
        _r2 = r2;
    }

    [Authorize(Roles = "Admin")]
    [HttpGet("admin")]
    public async Task<IActionResult> GetAdminSettings(CancellationToken ct)
    {
        var settings = await _repo.GetAsync();
        var r2Cdn = CloudflareR2Service.IsWorkerCdnMode(settings);
        var r2Ready = CloudflareR2Service.IsConfigured(settings);

        int storedVideoCount;
        double totalSizeMb;
        string usageLabel;

        if (r2Cdn)
        {
            (storedVideoCount, totalSizeMb) = await _r2.GetCdnBucketStatsAsync(settings, ct);
            usageLabel = "Cloudflare R2 Usage";
        }
        else if (r2Ready)
        {
            storedVideoCount = 0;
            totalSizeMb = 0;
            usageLabel = "Cloudflare R2 Usage";
        }
        else
        {
            var files = _videoStorage.ListStoredVideos();
            storedVideoCount = files.Count;
            totalSizeMb = Math.Round(files.Sum(f => f.SizeBytes) / (1024.0 * 1024.0), 2);
            usageLabel = "Local Disk Usage";
        }

        return Ok(new
        {
            settings,
            stats = new
            {
                activeRuntimeProvider = r2Cdn
                    ? "Cloudflare R2 CDN (Active)"
                    : r2Ready
                        ? "Cloudflare R2 Direct (Active)"
                        : "Local Disk (Active)",
                storedVideoCount,
                totalSizeMb,
                usageLabel
            }
        });
    }

    [Authorize(Roles = "Admin")]
    [HttpPut("admin")]
    public async Task<IActionResult> UpdateAdminSettings([FromBody] UpdateStorageSettingsRequest req)
    {
        var updated = await _repo.UpdateAsync(req);
        return Ok(new
        {
            message = $"Video storage settings saved ({updated.Provider}).",
            settings = updated
        });
    }

    [Authorize(Roles = "Admin")]
    [HttpPost("admin/test")]
    public async Task<IActionResult> TestCloudflareR2([FromBody] UpdateStorageSettingsRequest req, CancellationToken ct)
    {
        var tempCfg = new StorageSetting
        {
            Provider = req.Provider,
            EndpointUrl = req.EndpointUrl,
            BucketOrLibraryId = req.BucketOrLibraryId,
            Region = string.IsNullOrWhiteSpace(req.Region) ? "auto" : req.Region,
            AccessKey = req.AccessKey,
            SecretKey = req.SecretKey,
            CdnBaseUrl = req.CdnBaseUrl,
            IsActive = true
        };

        if (!req.Provider.Equals("CloudflareR2", StringComparison.OrdinalIgnoreCase))
            return Ok(new { ok = true, message = $"Provider '{req.Provider}' selected." });

        var (ok, message) = await _r2.TestConnectionAsync(tempCfg, ct);
        return ok ? Ok(new { ok, message }) : BadRequest(new { ok, message });
    }
}
