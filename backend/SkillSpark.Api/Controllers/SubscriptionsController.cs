using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SkillSpark.Api.Models;
using SkillSpark.Api.Repositories;

namespace SkillSpark.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class SubscriptionsController : ControllerBase
{
    private readonly SubscriptionRepository _subs;
    private readonly CourseRepository _courses;
    private readonly MockTestRepository _mocks;
    private readonly LearningRepository _learning;
    private readonly UserRepository _users;

    public SubscriptionsController(
        SubscriptionRepository subs,
        CourseRepository courses,
        MockTestRepository mocks,
        LearningRepository learning,
        UserRepository users)
    {
        _subs = subs;
        _courses = courses;
        _mocks = mocks;
        _learning = learning;
        _users = users;
    }

    private int GetUserId()
    {
        var idStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(idStr, out var id) ? id : throw new UnauthorizedAccessException();
    }

    [HttpGet("plans")]
    public async Task<IActionResult> GetPlans([FromQuery] bool includeInactive = false)
    {
        var plans = await _subs.GetPlansAsync(includeInactive);
        return Ok(plans);
    }

    [Authorize]
    [HttpPut("plans/{id:int}")]
    public async Task<IActionResult> UpdatePlan(int id, [FromBody] UpdatePlanRequest req)
    {
        var updated = await _subs.UpdatePlanAsync(id, req);
        if (!updated) return NotFound(new { message = "Plan not found." });
        var plan = await _subs.GetPlanByIdAsync(id);
        return Ok(plan);
    }

    [Authorize]
    [HttpGet("admin/students")]
    public async Task<IActionResult> GetStudentStatuses()
    {
        var students = await _subs.GetAllStudentStatusesAsync();
        return Ok(students);
    }

    [Authorize]
    [HttpGet("admin/enrollments")]
    public async Task<IActionResult> GetCourseWiseEnrollments()
    {
        var items = await _subs.GetAllEnrollmentsAdminAsync();
        return Ok(items);
    }

    [Authorize]
    [HttpPut("admin/enrollments/{enrollmentId:int}/status")]
    public async Task<IActionResult> ToggleEnrollmentStatus(int enrollmentId, [FromBody] ToggleEnrollmentStatusRequest req)
    {
        var ok = await _subs.SetEnrollmentActiveAsync(enrollmentId, req.IsActive);
        if (!ok) return NotFound(new { message = "Enrollment record not found." });
        return Ok(new
        {
            enrollmentId,
            isActive = req.IsActive,
            message = req.IsActive ? "Student course access ACTIVATED." : "Student course access DEACTIVATED."
        });
    }

    [Authorize]
    [HttpPost("admin/enroll-cash")]
    public async Task<IActionResult> AdminEnrollStudentByCash([FromBody] AdminEnrollCashRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Email) || req.CourseId <= 0)
            return BadRequest(new { message = "Student email and course are required." });

        var course = await _courses.GetByIdAsync(req.CourseId);
        if (course == null)
            return NotFound(new { message = "Selected course not found." });

        var email = req.Email.Trim().ToLowerInvariant();
        var student = await _users.GetByEmailAsync(email);
        var isNewStudent = false;

        if (student == null)
        {
            if (string.IsNullOrWhiteSpace(req.FullName))
                return BadRequest(new { message = "Full name is required for a new student." });

            var rawPassword = string.IsNullOrWhiteSpace(req.Password) ? "Student123!" : req.Password.Trim();
            student = new User
            {
                FullName = req.FullName.Trim(),
                Email = email,
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(rawPassword),
                Role = "Student",
                XpPoints = 0,
                StreakDays = 1
            };
            student.Id = await _users.CreateAsync(student);
            isNewStudent = true;
        }

        await _learning.EnrollAsync(student.Id, course.Id);
        var paymentMethod = string.IsNullOrWhiteSpace(req.PaymentMethod) ? "Cash" : req.PaymentMethod.Trim();
        await _subs.RecordOrderAsync(student.Id, "Course", course.Id, req.AmountPaid, paymentMethod);

        return Ok(new
        {
            message = isNewStudent
                ? $"Added {student.FullName}, recorded ₹{req.AmountPaid:0} ({paymentMethod}), and assigned \"{course.Title}\"!"
                : $"Recorded ₹{req.AmountPaid:0} ({paymentMethod}) and assigned \"{course.Title}\" to {student.FullName}!",
            studentId = student.Id,
            courseId = course.Id,
            amountPaid = req.AmountPaid,
            paymentMethod
        });
    }

    [Authorize]
    [HttpGet("my")]
    public async Task<IActionResult> MySubscription()
    {
        var userId = GetUserId();
        var active = await _subs.GetActiveSubscriptionAsync(userId);
        return Ok(new { activeSubscription = active });
    }

    [Authorize]
    [HttpPost("subscribe")]
    public async Task<IActionResult> Subscribe([FromBody] SubscribeRequest req)
    {
        var userId = GetUserId();
        var plan = await _subs.GetPlanByIdAsync(req.PlanId);
        if (plan == null) return NotFound(new { message = "Subscription plan not found." });

        var sub = await _subs.ActivateSubscriptionAsync(userId, plan, req.PaymentMethod);
        await _users.AddXpAsync(userId, 200);

        return Ok(new
        {
            message = $"Activated {plan.Name}! All included courses & mock tests are now unlocked.",
            subscription = sub
        });
    }

    [Authorize]
    [HttpPost("purchase")]
    public async Task<IActionResult> PurchaseSingleItem([FromBody] PurchaseItemRequest req)
    {
        var userId = GetUserId();
        if (req.ItemType.Equals("Course", StringComparison.OrdinalIgnoreCase))
        {
            var course = await _courses.GetByIdAsync(req.ItemId);
            if (course == null) return NotFound(new { message = "Course not found." });

            await _subs.RecordOrderAsync(userId, "Course", course.Id, course.Price, req.PaymentMethod);
            await _learning.EnrollAsync(userId, course.Id);
            await _users.AddXpAsync(userId, 50);
            return Ok(new { message = $"Purchased & enrolled in {course.Title}!", amount = course.Price });
        }

        if (req.ItemType.Equals("MockTest", StringComparison.OrdinalIgnoreCase))
        {
            var mock = await _mocks.GetByIdWithQuestionsAsync(req.ItemId);
            if (mock == null) return NotFound(new { message = "Mock test not found." });

            await _subs.RecordOrderAsync(userId, "MockTest", mock.Id, mock.Price, req.PaymentMethod);
            await _users.AddXpAsync(userId, 30);
            return Ok(new { message = $"Unlocked mock test: {mock.Title}!", amount = mock.Price });
        }

        return BadRequest(new { message = "Unsupported itemType. Use 'Course' or 'MockTest'." });
    }

    [Authorize]
    [HttpGet("admin/stats")]
    public async Task<IActionResult> AdminStats()
    {
        var stats = await _subs.GetAdminStatsAsync();
        return Ok(stats);
    }
}
