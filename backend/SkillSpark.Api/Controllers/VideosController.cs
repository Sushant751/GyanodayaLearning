using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SkillSpark.Api.Services;

namespace SkillSpark.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class VideosController : ControllerBase
{
    private readonly IVideoStorageService _videoStorage;

    public VideosController(IVideoStorageService videoStorage)
    {
        _videoStorage = videoStorage;
    }

    /// <summary>
    /// Uploads a study video (MP4, WebM, MOV) to configured video storage (Local Disk with Range Streaming by default).
    /// </summary>
    [Authorize]
    [HttpPost("upload")]
    [RequestSizeLimit(524_288_000)] // 500 MB
    [RequestFormLimits(MultipartBodyLengthLimit = 524_288_000)]
    public async Task<IActionResult> Upload([FromForm] IFormFile file, CancellationToken cancellationToken)
    {
        try
        {
            var result = await _videoStorage.SaveVideoAsync(file, cancellationToken);
            return Ok(result);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Streams a stored study video with HTTP 206 Partial Content Range support for instant seeking/scrubbing.
    /// </summary>
    [HttpGet("stream/{fileName}")]
    public IActionResult StreamVideo(string fileName)
    {
        var result = _videoStorage.OpenVideoStream(fileName);
        if (result == null)
            return NotFound(new { message = "Video file not found." });

        return File(result.Value.Stream, result.Value.ContentType, enableRangeProcessing: true);
    }

    [Authorize]
    [HttpGet("library")]
    public IActionResult ListVideos()
    {
        return Ok(new
        {
            provider = _videoStorage.ProviderName,
            files = _videoStorage.ListStoredVideos()
        });
    }
}
