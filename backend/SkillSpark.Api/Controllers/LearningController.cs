using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SkillSpark.Api.Models;
using SkillSpark.Api.Repositories;

namespace SkillSpark.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class LearningController : ControllerBase
{
    private readonly LearningRepository _learning;
    private readonly UserRepository _users;
    private readonly CourseRepository _courses;

    public LearningController(LearningRepository learning, UserRepository users, CourseRepository courses)
    {
        _learning = learning;
        _users = users;
        _courses = courses;
    }

    private int GetUserId()
    {
        var idStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(idStr, out var id) ? id : throw new UnauthorizedAccessException();
    }

    [Authorize]
    [HttpPost("enroll/{courseId:int}")]
    public async Task<IActionResult> Enroll(int courseId)
    {
        var userId = GetUserId();
        await _learning.EnrollAsync(userId, courseId);
        await _users.AddXpAsync(userId, 25);
        return Ok(new { message = "Enrolled successfully!", courseId, xpEarned = 25 });
    }

    [Authorize]
    [HttpGet("my-courses")]
    public async Task<IActionResult> MyCourses()
    {
        var userId = GetUserId();
        var list = await _learning.GetMyEnrolledCoursesAsync(userId);
        return Ok(list);
    }

    public record SavePositionRequest(int WatchedSeconds);

    [Authorize]
    [HttpPost("lessons/{lessonId:int}/progress")]
    public async Task<IActionResult> SaveLessonPosition(int lessonId, [FromBody] SavePositionRequest req)
    {
        var userId = GetUserId();
        await _learning.SaveLessonPositionAsync(userId, lessonId, req.WatchedSeconds);
        return Ok(new { lessonId, watchedSeconds = Math.Max(0, req.WatchedSeconds) });
    }

    [Authorize]
    [HttpPost("lessons/{lessonId:int}/complete")]
    public async Task<IActionResult> CompleteLesson(int lessonId)
    {
        var userId = GetUserId();
        var (courseId, progressPercent, newlyCompleted) = await _learning.MarkLessonCompleteAsync(userId, lessonId);
        var xp = newlyCompleted ? 50 : 0;
        if (xp > 0)
        {
            await _users.AddXpAsync(userId, xp);
        }

        return Ok(new { courseId, lessonId, progressPercent, xpEarned = xp });
    }

    [Authorize]
    [HttpGet("quizzes/course/{courseId:int}")]
    public async Task<IActionResult> GetCourseQuiz(int courseId)
    {
        var userId = GetUserId();
        var course = await _courses.GetByIdAsync(courseId);
        if (course == null) return NotFound(new { message = "Course not found." });

        if (course.ContentType != "CourseWithCertification")
            return BadRequest(new { message = "This is an Only Course batch and does not have a certification exam." });

        if (!User.IsInRole("Admin"))
        {
            var enrollment = await _learning.GetEnrollmentAsync(userId, courseId);
            var progress = enrollment?.IsActive == true ? enrollment.ProgressPercent : 0;
            if (progress < 100)
            {
                return StatusCode(403, new
                {
                    requiresCourseCompletion = true,
                    progressPercent = progress,
                    message = $"You must complete 100% of the course lessons first (currently {progress}%) to unlock the Certification Exam."
                });
            }
        }

        var quiz = await _learning.GetQuizByCourseIdAsync(courseId);
        if (quiz == null || quiz.Questions.Count == 0)
            return NotFound(new { message = "No certification quiz configured for this course yet." });

        return Ok(new
        {
            quiz.Id,
            quiz.CourseId,
            quiz.Title,
            quiz.PassingScorePercent,
            quiz.DurationMinutes,
            quiz.MarksPerQuestion,
            quiz.NegativeMarks,
            quiz.Instructions,
            Questions = quiz.Questions.Select(q => new
            {
                q.Id,
                q.QuestionText,
                q.OptionA,
                q.OptionB,
                q.OptionC,
                q.OptionD
            })
        });
    }

    [Authorize]
    [HttpPost("quizzes/course/{courseId:int}/questions")]
    public async Task<IActionResult> AddQuizQuestion(int courseId, [FromBody] CreateQuizQuestionRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.QuestionText))
            return BadRequest(new { message = "Question text is required." });

        var id = await _learning.AddQuizQuestionAsync(courseId, req);
        return Ok(new { id, courseId });
    }

    [Authorize]
    [HttpGet("quizzes/course/{courseId:int}/admin")]
    public async Task<IActionResult> GetCourseQuizForAdmin(int courseId)
    {
        var quiz = await _learning.GetQuizByCourseIdAsync(courseId);
        if (quiz == null)
        {
            return Ok(new
            {
                id = 0,
                courseId,
                title = "Final Certification Exam",
                passingScorePercent = 70,
                durationMinutes = 30,
                marksPerQuestion = 2.00m,
                negativeMarks = 0.50m,
                questions = Array.Empty<object>()
            });
        }
        return Ok(quiz);
    }

    [Authorize]
    [HttpPut("quizzes/course/{courseId:int}/settings")]
    public async Task<IActionResult> UpdateQuizSettings(int courseId, [FromBody] UpdateQuizSettingsRequest req)
    {
        var quiz = await _learning.UpsertQuizSettingsAsync(courseId, req);
        return Ok(new { message = "Certification exam settings saved!", quiz });
    }

    [Authorize]
    [HttpPut("quizzes/questions/{questionId:int}")]
    public async Task<IActionResult> UpdateQuizQuestion(int questionId, [FromBody] CreateQuizQuestionRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.QuestionText))
            return BadRequest(new { message = "Question text is required." });

        var ok = await _learning.UpdateQuizQuestionAsync(questionId, req);
        return ok ? Ok(new { id = questionId }) : NotFound();
    }

    [Authorize]
    [HttpDelete("quizzes/questions/{questionId:int}")]
    public async Task<IActionResult> DeleteQuizQuestion(int questionId)
    {
        var ok = await _learning.DeleteQuizQuestionAsync(questionId);
        return ok ? Ok(new { message = "Question deleted." }) : NotFound();
    }

    [Authorize]
    [HttpPost("quizzes/{quizId:int}/submit")]
    public async Task<ActionResult<QuizResultResponse>> SubmitQuiz(int quizId, [FromBody] SubmitQuizRequest req)
    {
        var userId = GetUserId();
        var quiz = await _learning.GetQuizByIdAsync(quizId);
        if (quiz == null || quiz.Questions.Count == 0)
            return NotFound(new { message = "Quiz not found." });

        if (!User.IsInRole("Admin"))
        {
            var enrollment = await _learning.GetEnrollmentAsync(userId, quiz.CourseId);
            if (enrollment == null || !enrollment.IsActive || enrollment.ProgressPercent < 100)
                return StatusCode(403, new { message = "Complete 100% of the course lessons before submitting the certification exam." });
        }

        var correct = 0;
        var wrong = 0;
        var skipped = 0;

        foreach (var q in quiz.Questions)
        {
            if (!req.Answers.TryGetValue(q.Id, out var answer) || string.IsNullOrWhiteSpace(answer))
            {
                skipped++;
            }
            else if (string.Equals(answer.Trim(), q.CorrectOption.Trim(), StringComparison.OrdinalIgnoreCase))
            {
                correct++;
            }
            else
            {
                wrong++;
            }
        }

        var marksObtained = (correct * quiz.MarksPerQuestion) - (wrong * quiz.NegativeMarks);
        var maxMarks = quiz.Questions.Count * quiz.MarksPerQuestion;
        var scorePercent = maxMarks <= 0 ? 0 : Math.Max(0, (int)Math.Round(marksObtained * 100m / maxMarks));
        var passed = scorePercent >= quiz.PassingScorePercent;

        await _learning.RecordQuizAttemptAsync(userId, quizId, scorePercent, passed);

        Certificate? cert = null;
        if (passed)
        {
            await _learning.EnrollAsync(userId, quiz.CourseId);
            cert = await _learning.IssueOrGetCertificateAsync(userId, quiz.CourseId, scorePercent);
        }

        return Ok(new QuizResultResponse(
            ScorePercent: scorePercent,
            CorrectCount: correct,
            WrongCount: wrong,
            SkippedCount: skipped,
            TotalQuestions: quiz.Questions.Count,
            MarksObtained: marksObtained,
            MaxMarks: maxMarks,
            MarksPerQuestion: quiz.MarksPerQuestion,
            NegativeMarks: quiz.NegativeMarks,
            Passed: passed,
            PassingScorePercent: quiz.PassingScorePercent,
            Certificate: cert,
            XpEarned: 0
        ));
    }

    [Authorize]
    [HttpPost("courses/{courseId:int}/claim-completion-certificate")]
    public async Task<IActionResult> ClaimCompletionCertificate(int courseId)
    {
        var userId = GetUserId();
        var course = await _courses.GetByIdAsync(courseId);
        if (course == null) return NotFound(new { message = "Course not found." });

        var enrollment = await _learning.GetEnrollmentAsync(userId, courseId);
        if (enrollment == null || !enrollment.IsActive || enrollment.ProgressPercent < 100)
            return StatusCode(403, new { message = "Complete 100% of the course lessons to claim your Completion Certificate." });

        var cert = await _learning.IssueOrGetCertificateAsync(userId, courseId, 100);
        return Ok(new { message = "Completion Certificate issued!", certificate = cert });
    }

    [Authorize]
    [HttpGet("certificates/my")]
    public async Task<IActionResult> MyCertificates()
    {
        var userId = GetUserId();
        var certs = await _learning.GetMyCertificatesAsync(userId);
        return Ok(certs);
    }

    [HttpGet("certificates/verify/{certificateCode}")]
    public async Task<IActionResult> VerifyCertificate(string certificateCode)
    {
        var cert = await _learning.VerifyCertificateAsync(certificateCode.Trim());
        if (cert == null)
            return NotFound(new { valid = false, message = "Certificate code not found." });

        return Ok(new { valid = true, certificate = cert });
    }
}
