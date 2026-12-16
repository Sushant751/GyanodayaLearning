using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SkillSpark.Api.Repositories;
using SkillSpark.Api.Services;

namespace SkillSpark.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class VideosController : ControllerBase
{
    private readonly IVideoStorageService _videoStorage;
    private readonly IVideoTokenService _videoTokens;
    private readonly CloudflareR2Service _r2;
    private readonly StorageSettingsRepository _storageSettings;
    private readonly CourseRepository _courses;
    private readonly LearningRepository _learning;
    private readonly SubscriptionRepository _subs;

    public VideosController(
        IVideoStorageService videoStorage,
        IVideoTokenService videoTokens,
        CloudflareR2Service r2,
        StorageSettingsRepository storageSettings,
        CourseRepository courses,
        LearningRepository learning,
        SubscriptionRepository subs)
    {
        _videoStorage = videoStorage;
        _videoTokens = videoTokens;
        _r2 = r2;
        _storageSettings = storageSettings;
        _courses = courses;
        _learning = learning;
        _subs = subs;
    }

    /// <summary>
    /// Uploads a study video (MP4, WebM, MOV) to the active configured storage:
    /// Cloudflare R2 (private bucket with SigV4 Pre-Signed URLs) when enabled & configured,
    /// or Local Disk (HTTP 206 Authenticated Range Streaming) by default.
    /// </summary>
    [Authorize(Roles = "Admin,Instructor")]
    [HttpPost("upload")]
    [RequestSizeLimit(524_288_000)] // 500 MB
    [RequestFormLimits(MultipartBodyLengthLimit = 524_288_000)]
    public async Task<IActionResult> Upload([FromForm] IFormFile file, CancellationToken cancellationToken)
    {
        try
        {
            var cfg = await _storageSettings.GetAsync();
            if (CloudflareR2Service.IsConfigured(cfg))
            {
                var r2Result = await _r2.UploadVideoAsync(cfg, file, cancellationToken);
                return Ok(r2Result);
            }

            var result = await _videoStorage.SaveVideoAsync(file, cancellationToken);
            return Ok(result);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return StatusCode(502, new { message = ex.Message });
        }
    }

    /// <summary>
    /// Generates a fresh short-lived signed playback URL (Cloudflare R2 SigV4 Pre-Signed URL or Local HMAC Token)
    /// after verifying enrollment or free preview access.
    /// </summary>
    [HttpGet("sign/{courseId:int}/{lessonId:int}")]
    public async Task<IActionResult> GetSignedLessonUrl(int courseId, int lessonId)
    {
        var course = await _courses.GetByIdAsync(courseId);
        if (course == null) return NotFound(new { message = "Course not found." });

        var uidStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        int? userId = int.TryParse(uidStr, out var parsed) ? parsed : null;

        var sections = await _courses.GetSectionsWithLessonsAsync(courseId, userId);
        var sectionIndex = sections.FindIndex(s => s.Lessons.Any(l => l.Id == lessonId));
        if (sectionIndex < 0) return NotFound(new { message = "Lesson not found." });

        var lesson = sections[sectionIndex].Lessons.First(l => l.Id == lessonId);

        var isAuthorized = User.IsInRole("Admin") || User.IsInRole("Instructor") || course.Price <= 0 || sectionIndex == 0;
        if (!isAuthorized && userId.HasValue)
        {
            var enrollment = await _learning.GetEnrollmentAsync(userId.Value, courseId);
            if (enrollment != null && enrollment.IsActive)
                isAuthorized = true;
            else
            {
                var sub = await _subs.GetActiveSubscriptionAsync(userId.Value);
                if (sub?.IncludesAllCourses == true) isAuthorized = true;
            }
        }

        if (!isAuthorized)
            return Forbid();

        string signedUrl;
        if (!string.IsNullOrWhiteSpace(lesson.VideoUrl) && lesson.VideoUrl.StartsWith("r2://", StringComparison.OrdinalIgnoreCase))
        {
            var cfg = await _storageSettings.GetAsync();
            if (!CloudflareR2Service.IsConfigured(cfg))
                return StatusCode(500, new { message = "Cloudflare R2 settings are incomplete." });

            signedUrl = _r2.GeneratePresignedGetUrl(cfg, lesson.VideoUrl, validMinutes: 20, userId: userId ?? 0);
        }
        else
        {
            signedUrl = _videoTokens.SignStreamUrl(lesson.VideoUrl, userId ?? 0, validMinutes: 20);
        }

        return Ok(new
        {
            signedUrl,
            expiresAtUtc = DateTime.UtcNow.AddMinutes(20)
        });
    }

    /// <summary>
    /// Streams a stored local study video with HTTP 206 Partial Content Range support.
    /// Protected: requires either a valid non-expired HMAC signed token (exp, uid, sig) or Admin/Instructor JWT.
    /// </summary>
    [HttpGet("stream/{fileName}")]
    public IActionResult StreamVideo(string fileName, [FromQuery] long? exp, [FromQuery] int? uid, [FromQuery] string? sig)
    {
        var isPrivilegedJwt = User.Identity?.IsAuthenticated == true
            && (User.IsInRole("Admin") || User.IsInRole("Instructor"));

        var hasValidToken = exp.HasValue && uid.HasValue && !string.IsNullOrWhiteSpace(sig)
            && _videoTokens.ValidateToken(fileName, exp.Value, uid.Value, sig);

        if (!isPrivilegedJwt && !hasValidToken)
        {
            return Unauthorized(new
            {
                message = "Authentication required: valid signed video token is missing or expired."
            });
        }

        var result = _videoStorage.OpenVideoStream(fileName);
        if (result == null)
            return NotFound(new { message = "Video file not found." });

        Response.Headers["Cache-Control"] = "private, no-store";
        Response.Headers["Content-Disposition"] = "inline";
        return File(result.Value.Stream, result.Value.ContentType, enableRangeProcessing: true);
    }

    [Authorize(Roles = "Admin,Instructor")]
    [HttpGet("library")]
    public async Task<IActionResult> ListVideos()
    {
        var cfg = await _storageSettings.GetAsync();
        var isR2 = CloudflareR2Service.IsConfigured(cfg);
        return Ok(new
        {
            provider = isR2 ? "CloudflareR2 (Private Bucket)" : _videoStorage.ProviderName,
            authMode = isR2 ? "Cloudflare R2 SigV4 Expiring Pre-Signed URLs" : "HMAC-SHA256 Expiring Signed URLs",
            files = _videoStorage.ListStoredVideos()
        });
    }
}
