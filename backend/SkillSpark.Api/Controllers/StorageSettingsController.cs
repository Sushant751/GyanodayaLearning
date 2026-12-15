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

    public StorageSettingsController(StorageSettingsRepository repo, IVideoStorageService videoStorage)
    {
        _repo = repo;
        _videoStorage = videoStorage;
    }

    [Authorize(Roles = "Admin")]
    [HttpGet("admin")]
    public async Task<IActionResult> GetAdminSettings()
    {
        var settings = await _repo.GetAsync();
        var files = _videoStorage.ListStoredVideos();
        var totalSizeMb = Math.Round(files.Sum(f => f.SizeBytes) / (1024.0 * 1024.0), 2);

        return Ok(new
        {
            settings,
            stats = new
            {
                activeRuntimeProvider = _videoStorage.ProviderName,
                storedVideoCount = files.Count,
                totalSizeMb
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
}
