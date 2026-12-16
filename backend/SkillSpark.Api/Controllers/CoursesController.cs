using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SkillSpark.Api.Models;
using SkillSpark.Api.Repositories;
using SkillSpark.Api.Services;

namespace SkillSpark.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class CoursesController : ControllerBase
{
    private readonly CourseRepository _courses;
    private readonly LearningRepository _learning;
    private readonly SubscriptionRepository _subs;
    private readonly IVideoTokenService _videoTokens;
    private readonly CloudflareR2Service _r2;
    private readonly StorageSettingsRepository _storageSettings;

    public CoursesController(
        CourseRepository courses,
        LearningRepository learning,
        SubscriptionRepository subs,
        IVideoTokenService videoTokens,
        CloudflareR2Service r2,
        StorageSettingsRepository storageSettings)
    {
        _courses = courses;
        _learning = learning;
        _subs = subs;
        _videoTokens = videoTokens;
        _r2 = r2;
        _storageSettings = storageSettings;
    }

    private int? GetCurrentUserId()
    {
        var idStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(idStr, out var id) ? id : null;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] string? search,
        [FromQuery] string? category,
        [FromQuery] string? level,
        [FromQuery] string? sort)
    {
        var courses = await _courses.GetCoursesAsync(search, category, level, sort);
        return Ok(courses);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        var course = await _courses.GetByIdAsync(id);
        if (course == null) return NotFound(new { message = "Course not found." });

        var userId = GetCurrentUserId();
        var sections = await _courses.GetSectionsWithLessonsAsync(id, userId);
        var reviews = await _courses.GetReviewsAsync(id);
        var quiz = await _learning.GetQuizByCourseIdAsync(id);

        var isEnrolled = false;
        var hasSubscriptionAccess = false;
        var progressPercent = 0;

        if (userId.HasValue)
        {
            var activeSub = await _subs.GetActiveSubscriptionAsync(userId.Value);
            hasSubscriptionAccess = activeSub?.IncludesAllCourses == true;

            var enrollment = await _learning.GetEnrollmentAsync(userId.Value, id);
            if (enrollment != null && enrollment.IsActive)
            {
                isEnrolled = true;
                progressPercent = enrollment.ProgressPercent;
            }
            else if (hasSubscriptionAccess)
            {
                await _learning.EnrollAsync(userId.Value, id);
                isEnrolled = true;
            }
        }

        var hasFullAccess = isEnrolled || course.Price <= 0 || User.IsInRole("Admin");
        var visibleSections = hasFullAccess ? sections : sections.Take(1).ToList();

        // Sign all visible lesson video URLs (Cloudflare R2 SigV4 Pre-Signed URL or Local HMAC Token)
        var hasR2Videos = visibleSections.Any(s => s.Lessons.Any(l => !string.IsNullOrWhiteSpace(l.VideoUrl) && l.VideoUrl.StartsWith("r2://", StringComparison.OrdinalIgnoreCase)));
        StorageSetting? storageCfg = hasR2Videos ? await _storageSettings.GetAsync() : null;

        foreach (var sec in visibleSections)
        {
            foreach (var lesson in sec.Lessons)
            {
                if (!string.IsNullOrWhiteSpace(lesson.VideoUrl) && lesson.VideoUrl.StartsWith("r2://", StringComparison.OrdinalIgnoreCase) && CloudflareR2Service.IsConfigured(storageCfg))
                {
                    lesson.VideoUrl = _r2.GeneratePresignedGetUrl(storageCfg!, lesson.VideoUrl, validMinutes: 20, userId: userId ?? 0);
                }
                else
                {
                    lesson.VideoUrl = _videoTokens.SignStreamUrl(lesson.VideoUrl, userId ?? 0, validMinutes: 20);
                }
            }
        }

        var hasCertExam = course.ContentType == "CourseWithCertification" && quiz != null && quiz.Questions.Count > 0;
        return Ok(new CourseDetailResponse(course, visibleSections, reviews, isEnrolled, false, progressPercent, hasCertExam));
    }

    [Authorize]
    [HttpGet("instructor/mine")]
    public async Task<IActionResult> GetInstructorCourses()
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue) return Unauthorized();

        var courses = await _courses.GetByInstructorAsync(userId.Value);
        return Ok(courses);
    }

    [Authorize]
    [HttpPost]
    public async Task<IActionResult> CreateCourse([FromBody] CreateCourseRequest req)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue) return Unauthorized();

        if (string.IsNullOrWhiteSpace(req.Title) || string.IsNullOrWhiteSpace(req.Category))
            return BadRequest(new { message = "Title and category are required." });

        var courseId = await _courses.CreateCourseAsync(userId.Value, req);
        var created = await _courses.GetByIdAsync(courseId);
        return CreatedAtAction(nameof(GetById), new { id = courseId }, created);
    }

    [Authorize]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> UpdateCourse(int id, [FromBody] UpdateCourseRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Title))
            return BadRequest(new { message = "Course title is required." });

        var updated = await _courses.UpdateCourseAsync(id, req);
        if (!updated) return NotFound(new { message = "Course not found." });

        var course = await _courses.GetByIdAsync(id);
        return Ok(course);
    }

    [Authorize]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteCourse(int id)
    {
        var deleted = await _courses.DeleteCourseAsync(id);
        if (!deleted) return NotFound(new { message = "Course not found." });
        return Ok(new { message = "Course deleted successfully.", id });
    }

    [Authorize]
    [HttpPost("{courseId:int}/sections")]
    public async Task<IActionResult> AddSection(int courseId, [FromBody] CreateSectionRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Title))
            return BadRequest(new { message = "Section title is required." });

        var id = await _courses.CreateSectionAsync(courseId, req);
        return Ok(new { id, courseId, req.Title, req.SortOrder });
    }

    [Authorize]
    [HttpPost("sections/{sectionId:int}/lessons")]
    public async Task<IActionResult> AddLesson(int sectionId, [FromBody] CreateLessonRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Title))
            return BadRequest(new { message = "Lesson title is required." });

        var id = await _courses.CreateLessonAsync(sectionId, req);
        return Ok(new { id, sectionId, req.Title, req.VideoUrl, req.VideoStorageType });
    }

    [Authorize]
    [HttpPut("sections/{sectionId:int}")]
    public async Task<IActionResult> UpdateSection(int sectionId, [FromBody] UpdateSectionRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Title))
            return BadRequest(new { message = "Module title is required." });
        var ok = await _courses.UpdateSectionAsync(sectionId, req.Title.Trim());
        return ok ? Ok(new { id = sectionId, title = req.Title.Trim() }) : NotFound();
    }

    [Authorize]
    [HttpDelete("sections/{sectionId:int}")]
    public async Task<IActionResult> DeleteSection(int sectionId)
    {
        var ok = await _courses.DeleteSectionAsync(sectionId);
        return ok ? Ok(new { message = "Module deleted." }) : NotFound();
    }

    [Authorize]
    [HttpPut("lessons/{lessonId:int}")]
    public async Task<IActionResult> UpdateLesson(int lessonId, [FromBody] UpdateLessonRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Title))
            return BadRequest(new { message = "Lesson title is required." });
        var ok = await _courses.UpdateLessonAsync(lessonId, req);
        return ok ? Ok(new { id = lessonId, req.Title }) : NotFound();
    }

    [Authorize]
    [HttpDelete("lessons/{lessonId:int}")]
    public async Task<IActionResult> DeleteLesson(int lessonId)
    {
        var ok = await _courses.DeleteLessonAsync(lessonId);
        return ok ? Ok(new { message = "Lesson deleted." }) : NotFound();
    }

    [Authorize]
    [HttpPost("{courseId:int}/reviews")]
    public async Task<IActionResult> AddReview(int courseId, [FromBody] CreateReviewRequest req)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue) return Unauthorized();

        if (req.Rating < 1 || req.Rating > 5)
            return BadRequest(new { message = "Rating must be between 1 and 5." });

        await _courses.UpsertReviewAsync(userId.Value, courseId, req.Rating, req.Comment);
        var reviews = await _courses.GetReviewsAsync(courseId);
        return Ok(reviews);
    }
}
