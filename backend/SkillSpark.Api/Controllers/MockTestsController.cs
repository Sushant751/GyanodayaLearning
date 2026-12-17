using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SkillSpark.Api.Models;
using SkillSpark.Api.Repositories;

namespace SkillSpark.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class MockTestsController : ControllerBase
{
    private readonly MockTestRepository _mocks;
    private readonly SubscriptionRepository _subs;
    private readonly UserRepository _users;

    public MockTestsController(MockTestRepository mocks, SubscriptionRepository subs, UserRepository users)
    {
        _mocks = mocks;
        _subs = subs;
        _users = users;
    }

    private int? GetCurrentUserId()
    {
        var idStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(idStr, out var id) ? id : null;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] string? examCategory)
    {
        var tests = (await _mocks.GetAllAsync(examCategory)).ToList();
        var userId = GetCurrentUserId();

        bool hasMockPlan = false;
        if (userId.HasValue)
        {
            var activeSub = await _subs.GetActiveSubscriptionAsync(userId.Value);
            hasMockPlan = activeSub?.IncludesAllMockTests == true;
        }

        var result = new List<object>();
        foreach (var t in tests)
        {
            var unlocked = t.IsFree || hasMockPlan;
            if (!unlocked && userId.HasValue)
            {
                unlocked = User.IsInRole("Admin") || await _subs.HasPurchasedItemAsync(userId.Value, "MockTest", t.Id);
            }

            result.Add(new
            {
                t.Id,
                t.Title,
                t.ExamCategory,
                t.Description,
                t.Difficulty,
                t.DurationMinutes,
                t.MarksPerQuestion,
                t.NegativeMarks,
                t.Price,
                t.IsFree,
                t.Instructions,
                t.QuestionCount,
                t.AttemptCount,
                IsUnlocked = unlocked
            });
        }

        return Ok(result);
    }

    [Authorize]
    [HttpGet("{id:int}/start")]
    public async Task<IActionResult> StartMockTest(int id)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue) return Unauthorized();

        var test = await _mocks.GetByIdWithQuestionsAsync(id);
        if (test == null) return NotFound(new { message = "Mock test not found." });

        // Check unlock: Free mock OR OnlyMockTest Plan OR Individual Purchase OR Admin
        var isAdmin = User.IsInRole("Admin");
        var activeSub = await _subs.GetActiveSubscriptionAsync(userId.Value);
        var purchased = await _subs.HasPurchasedItemAsync(userId.Value, "MockTest", id);

        if (!test.IsFree && !isAdmin && activeSub?.IncludesAllMockTests != true && !purchased)
        {
            return StatusCode(403, new
            {
                message = $"This mock test costs ₹{test.Price:0} (or unlock all with the Only Mock Test Plan).",
                requiresPayment = true
            });
        }

        return Ok(new
        {
            test.Id,
            test.Title,
            test.ExamCategory,
            test.Description,
            test.Difficulty,
            test.DurationMinutes,
            test.MarksPerQuestion,
            test.NegativeMarks,
            test.Instructions,
            Questions = test.Questions.Select(q => new
            {
                q.Id,
                q.SectionName,
                q.QuestionText,
                q.OptionA,
                q.OptionB,
                q.OptionC,
                q.OptionD
            })
        });
    }

    [Authorize]
    [HttpPost("{id:int}/submit")]
    public async Task<ActionResult<MockTestResultResponse>> SubmitMockTest(int id, [FromBody] SubmitMockTestRequest req)
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue) return Unauthorized();

        var test = await _mocks.GetByIdWithQuestionsAsync(id);
        if (test == null || test.Questions.Count == 0)
            return NotFound(new { message = "Mock test not found." });

        int correct = 0;
        int wrong = 0;
        int skipped = 0;
        var reviews = new List<MockQuestionReview>();

        foreach (var q in test.Questions)
        {
            req.Answers.TryGetValue(q.Id, out var selected);
            var isSkipped = string.IsNullOrWhiteSpace(selected);
            var isCorrect = !isSkipped && string.Equals(selected!.Trim(), q.CorrectOption.Trim(), StringComparison.OrdinalIgnoreCase);

            if (isSkipped) skipped++;
            else if (isCorrect) correct++;
            else wrong++;

            reviews.Add(new MockQuestionReview(
                QuestionId: q.Id,
                SectionName: q.SectionName,
                QuestionText: q.QuestionText,
                OptionA: q.OptionA,
                OptionB: q.OptionB,
                OptionC: q.OptionC,
                OptionD: q.OptionD,
                SelectedOption: isSkipped ? null : selected!.Trim().ToUpperInvariant(),
                CorrectOption: q.CorrectOption.Trim().ToUpperInvariant(),
                IsCorrect: isCorrect,
                IsSkipped: isSkipped,
                Explanation: q.Explanation
            ));
        }

        int attempted = correct + wrong;
        decimal score = (correct * test.MarksPerQuestion) - (wrong * test.NegativeMarks);
        decimal maxScore = test.Questions.Count * test.MarksPerQuestion;
        int accuracy = attempted == 0 ? 0 : (int)Math.Round((double)correct * 100 / attempted);

        var attemptId = await _mocks.RecordAttemptAsync(new MockTestAttempt
        {
            UserId = userId.Value,
            MockTestId = test.Id,
            TotalQuestions = test.Questions.Count,
            AttemptedCount = attempted,
            CorrectCount = correct,
            WrongCount = wrong,
            ScoreObtained = score,
            MaxScore = maxScore,
            AccuracyPercent = accuracy,
            TimeTakenSeconds = req.TimeTakenSeconds
        });

        var xp = Math.Max(30, correct * 25);
        await _users.AddXpAsync(userId.Value, xp);

        return Ok(new MockTestResultResponse(
            AttemptId: attemptId,
            MockTestTitle: test.Title,
            ExamCategory: test.ExamCategory,
            TotalQuestions: test.Questions.Count,
            AttemptedCount: attempted,
            CorrectCount: correct,
            WrongCount: wrong,
            SkippedCount: skipped,
            ScoreObtained: score,
            MaxScore: maxScore,
            AccuracyPercent: accuracy,
            TimeTakenSeconds: req.TimeTakenSeconds,
            XpEarned: xp,
            QuestionReviews: reviews
        ));
    }

    [Authorize]
    [HttpGet("my-attempts")]
    public async Task<IActionResult> MyAttempts()
    {
        var userId = GetCurrentUserId();
        if (!userId.HasValue) return Unauthorized();

        var attempts = await _mocks.GetMyAttemptsAsync(userId.Value);
        return Ok(attempts);
    }

    [Authorize]
    [HttpPost]
    public async Task<IActionResult> CreateMockTest([FromBody] CreateMockTestRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Title) || string.IsNullOrWhiteSpace(req.ExamCategory))
            return BadRequest(new { message = "Title and Exam Category are required." });

        var id = await _mocks.CreateMockTestAsync(req);
        return Ok(new { id, req.Title, req.ExamCategory });
    }

    [Authorize]
    [HttpPost("{mockTestId:int}/questions")]
    public async Task<IActionResult> AddQuestion(int mockTestId, [FromBody] CreateMockTestQuestionRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.QuestionText))
            return BadRequest(new { message = "Question text is required." });

        var id = await _mocks.AddQuestionAsync(mockTestId, req);
        return Ok(new { id, mockTestId });
    }

    [Authorize]
    [HttpGet("{id:int}/admin")]
    public async Task<IActionResult> GetMockTestForAdmin(int id)
    {
        var test = await _mocks.GetByIdWithQuestionsAsync(id);
        return test == null ? NotFound() : Ok(test);
    }

    [Authorize]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> UpdateMockTest(int id, [FromBody] CreateMockTestRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Title))
            return BadRequest(new { message = "Title is required." });
        var ok = await _mocks.UpdateMockTestAsync(id, req);
        return ok ? Ok(new { id, req.Title, req.ExamCategory }) : NotFound();
    }

    [Authorize]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteMockTest(int id)
    {
        var ok = await _mocks.DeleteMockTestAsync(id);
        return ok ? Ok(new { message = "Mock test deleted." }) : NotFound();
    }

    [Authorize]
    [HttpPut("questions/{questionId:int}")]
    public async Task<IActionResult> UpdateQuestion(int questionId, [FromBody] CreateMockTestQuestionRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.QuestionText))
            return BadRequest(new { message = "Question text is required." });
        var ok = await _mocks.UpdateQuestionAsync(questionId, req);
        return ok ? Ok(new { id = questionId }) : NotFound();
    }

    [Authorize]
    [HttpDelete("questions/{questionId:int}")]
    public async Task<IActionResult> DeleteQuestion(int questionId)
    {
        var ok = await _mocks.DeleteQuestionAsync(questionId);
        return ok ? Ok(new { message = "Question deleted." }) : NotFound();
    }
}
