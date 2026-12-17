using System.Data;
using Dapper;
using SkillSpark.Api.Data;
using SkillSpark.Api.Models;

namespace SkillSpark.Api.Repositories;

public class MockTestRepository
{
    private readonly IDbConnectionFactory _db;

    public MockTestRepository(IDbConnectionFactory db)
    {
        _db = db;
    }

    public async Task<IEnumerable<MockTest>> GetAllAsync(string? examCategory)
    {
        using var conn = _db.CreateConnection();
        return await conn.QueryAsync<MockTest>(
            "dbo.sp_MockTest_GetAll",
            new { ExamCategory = examCategory },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<MockTest?> GetByIdWithQuestionsAsync(int id)
    {
        using var conn = _db.CreateConnection();
        var test = await conn.QuerySingleOrDefaultAsync<MockTest>(
            "dbo.sp_MockTest_GetById",
            new { Id = id },
            commandType: CommandType.StoredProcedure);
        if (test == null) return null;

        test.Questions = (await conn.QueryAsync<MockTestQuestion>(
            "dbo.sp_MockTest_GetQuestions",
            new { MockTestId = id },
            commandType: CommandType.StoredProcedure)).ToList();
        return test;
    }

    public async Task<int> CreateMockTestAsync(CreateMockTestRequest req)
    {
        using var conn = _db.CreateConnection();
        return await conn.ExecuteScalarAsync<int>(
            "dbo.sp_MockTest_Create",
            new
            {
                req.Title,
                req.ExamCategory,
                req.Description,
                req.Difficulty,
                req.DurationMinutes,
                req.MarksPerQuestion,
                req.NegativeMarks,
                req.Price,
                req.IsFree,
                Instructions = string.IsNullOrWhiteSpace(req.Instructions) ? null : req.Instructions.Trim()
            },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<bool> UpdateMockTestAsync(int id, CreateMockTestRequest req)
    {
        using var conn = _db.CreateConnection();
        var affected = await conn.ExecuteScalarAsync<int>(
            "dbo.sp_MockTest_Update",
            new
            {
                Id = id,
                req.Title,
                req.ExamCategory,
                req.Description,
                req.Difficulty,
                req.DurationMinutes,
                req.MarksPerQuestion,
                req.NegativeMarks,
                req.Price,
                req.IsFree,
                Instructions = string.IsNullOrWhiteSpace(req.Instructions) ? null : req.Instructions.Trim()
            },
            commandType: CommandType.StoredProcedure);
        return affected > 0;
    }

    public async Task<bool> DeleteMockTestAsync(int id)
    {
        using var conn = _db.CreateConnection();
        var affected = await conn.ExecuteScalarAsync<int>(
            "dbo.sp_MockTest_Delete",
            new { Id = id },
            commandType: CommandType.StoredProcedure);
        return affected > 0;
    }

    public async Task<int> AddQuestionAsync(int mockTestId, CreateMockTestQuestionRequest req)
    {
        using var conn = _db.CreateConnection();
        return await conn.ExecuteScalarAsync<int>(
            "dbo.sp_MockTest_AddQuestion",
            new
            {
                MockTestId = mockTestId,
                SectionName = string.IsNullOrWhiteSpace(req.SectionName) ? "General" : req.SectionName,
                req.QuestionText,
                req.OptionA,
                req.OptionB,
                req.OptionC,
                req.OptionD,
                CorrectOption = req.CorrectOption.Trim().ToUpperInvariant().Substring(0, 1),
                req.Explanation
            },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<bool> UpdateQuestionAsync(int questionId, CreateMockTestQuestionRequest req)
    {
        using var conn = _db.CreateConnection();
        var affected = await conn.ExecuteScalarAsync<int>(
            "dbo.sp_MockTest_UpdateQuestion",
            new
            {
                Id = questionId,
                SectionName = string.IsNullOrWhiteSpace(req.SectionName) ? "General" : req.SectionName,
                req.QuestionText,
                req.OptionA,
                req.OptionB,
                req.OptionC,
                req.OptionD,
                CorrectOption = req.CorrectOption.Trim().ToUpperInvariant().Substring(0, 1),
                req.Explanation
            },
            commandType: CommandType.StoredProcedure);
        return affected > 0;
    }

    public async Task<bool> DeleteQuestionAsync(int questionId)
    {
        using var conn = _db.CreateConnection();
        var affected = await conn.ExecuteScalarAsync<int>(
            "dbo.sp_MockTest_DeleteQuestion",
            new { Id = questionId },
            commandType: CommandType.StoredProcedure);
        return affected > 0;
    }

    public async Task<int> RecordAttemptAsync(MockTestAttempt attempt)
    {
        using var conn = _db.CreateConnection();
        return await conn.ExecuteScalarAsync<int>(
            "dbo.sp_MockTest_RecordAttempt",
            new
            {
                attempt.UserId,
                attempt.MockTestId,
                attempt.TotalQuestions,
                attempt.AttemptedCount,
                attempt.CorrectCount,
                attempt.WrongCount,
                attempt.ScoreObtained,
                attempt.MaxScore,
                attempt.AccuracyPercent,
                attempt.TimeTakenSeconds
            },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<IEnumerable<MockTestAttempt>> GetMyAttemptsAsync(int userId)
    {
        using var conn = _db.CreateConnection();
        return await conn.QueryAsync<MockTestAttempt>(
            "dbo.sp_MockTest_GetMyAttempts",
            new { UserId = userId },
            commandType: CommandType.StoredProcedure);
    }
}
