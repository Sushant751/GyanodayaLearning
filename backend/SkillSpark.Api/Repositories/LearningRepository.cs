using System.Data;
using Dapper;
using SkillSpark.Api.Data;
using SkillSpark.Api.Models;

namespace SkillSpark.Api.Repositories;

public class LearningRepository
{
    private readonly IDbConnectionFactory _db;

    public LearningRepository(IDbConnectionFactory db)
    {
        _db = db;
    }

    public async Task<Enrollment?> GetEnrollmentAsync(int userId, int courseId)
    {
        using var conn = _db.CreateConnection();
        return await conn.QuerySingleOrDefaultAsync<Enrollment>(
            "dbo.sp_Enrollment_Get",
            new { UserId = userId, CourseId = courseId },
            commandType: CommandType.StoredProcedure);
    }

    public async Task EnrollAsync(int userId, int courseId)
    {
        using var conn = _db.CreateConnection();
        await conn.ExecuteAsync(
            "dbo.sp_Enrollment_Enroll",
            new { UserId = userId, CourseId = courseId },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<IEnumerable<EnrolledCourseDto>> GetMyEnrolledCoursesAsync(int userId)
    {
        using var conn = _db.CreateConnection();
        return await conn.QueryAsync<EnrolledCourseDto>(
            "dbo.sp_Enrollment_GetMyCourses",
            new { UserId = userId },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<(int CourseId, int ProgressPercent, bool NewlyCompleted)> MarkLessonCompleteAsync(int userId, int lessonId)
    {
        using var conn = _db.CreateConnection();
        return await conn.QuerySingleAsync<(int CourseId, int ProgressPercent, bool NewlyCompleted)>(
            "dbo.sp_LessonProgress_MarkComplete",
            new { UserId = userId, LessonId = lessonId },
            commandType: CommandType.StoredProcedure);
    }

    public async Task SaveLessonPositionAsync(int userId, int lessonId, int watchedSeconds)
    {
        using var conn = _db.CreateConnection();
        await conn.ExecuteAsync(
            "dbo.sp_LessonProgress_SavePosition",
            new { UserId = userId, LessonId = lessonId, WatchedSeconds = Math.Max(0, watchedSeconds) },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<Quiz?> GetQuizByCourseIdAsync(int courseId)
    {
        using var conn = _db.CreateConnection();
        var quiz = await conn.QuerySingleOrDefaultAsync<Quiz>(
            "dbo.sp_Quiz_GetByCourseId",
            new { CourseId = courseId },
            commandType: CommandType.StoredProcedure);
        if (quiz == null) return null;

        quiz.Questions = (await conn.QueryAsync<QuizQuestion>(
            "dbo.sp_Quiz_GetQuestions",
            new { QuizId = quiz.Id },
            commandType: CommandType.StoredProcedure)).ToList();
        return quiz;
    }

    public async Task<Quiz?> GetQuizByIdAsync(int quizId)
    {
        using var conn = _db.CreateConnection();
        var quiz = await conn.QuerySingleOrDefaultAsync<Quiz>(
            "dbo.sp_Quiz_GetById",
            new { QuizId = quizId },
            commandType: CommandType.StoredProcedure);
        if (quiz == null) return null;

        quiz.Questions = (await conn.QueryAsync<QuizQuestion>(
            "dbo.sp_Quiz_GetQuestions",
            new { QuizId = quiz.Id },
            commandType: CommandType.StoredProcedure)).ToList();
        return quiz;
    }

    public async Task<Quiz> UpsertQuizSettingsAsync(int courseId, UpdateQuizSettingsRequest req)
    {
        using var conn = _db.CreateConnection();
        await conn.ExecuteAsync(
            "dbo.sp_Quiz_UpsertSettings",
            new
            {
                CourseId = courseId,
                Title = string.IsNullOrWhiteSpace(req.Title) ? "Final Certification Exam" : req.Title.Trim(),
                DurationMinutes = Math.Max(5, req.DurationMinutes),
                MarksPerQuestion = req.MarksPerQuestion <= 0 ? 1.00m : req.MarksPerQuestion,
                NegativeMarks = Math.Max(0m, req.NegativeMarks),
                PassingScorePercent = Math.Clamp(req.PassingScorePercent, 1, 100),
                Instructions = string.IsNullOrWhiteSpace(req.Instructions) ? null : req.Instructions.Trim()
            },
            commandType: CommandType.StoredProcedure);

        return (await GetQuizByCourseIdAsync(courseId))!;
    }

    public async Task<int> AddQuizQuestionAsync(int courseId, CreateQuizQuestionRequest req)
    {
        using var conn = _db.CreateConnection();
        return await conn.ExecuteScalarAsync<int>(
            "dbo.sp_Quiz_AddQuestion",
            new
            {
                CourseId = courseId,
                req.QuestionText,
                req.OptionA,
                req.OptionB,
                req.OptionC,
                req.OptionD,
                CorrectOption = req.CorrectOption.Trim().ToUpperInvariant().Substring(0, 1)
            },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<bool> UpdateQuizQuestionAsync(int questionId, CreateQuizQuestionRequest req)
    {
        using var conn = _db.CreateConnection();
        var affected = await conn.ExecuteScalarAsync<int>(
            "dbo.sp_Quiz_UpdateQuestion",
            new
            {
                Id = questionId,
                req.QuestionText,
                req.OptionA,
                req.OptionB,
                req.OptionC,
                req.OptionD,
                CorrectOption = req.CorrectOption.Trim().ToUpperInvariant().Substring(0, 1)
            },
            commandType: CommandType.StoredProcedure);
        return affected > 0;
    }

    public async Task<bool> DeleteQuizQuestionAsync(int questionId)
    {
        using var conn = _db.CreateConnection();
        var affected = await conn.ExecuteScalarAsync<int>(
            "dbo.sp_Quiz_DeleteQuestion",
            new { Id = questionId },
            commandType: CommandType.StoredProcedure);
        return affected > 0;
    }

    public async Task RecordQuizAttemptAsync(int userId, int quizId, int scorePercent, bool passed)
    {
        using var conn = _db.CreateConnection();
        await conn.ExecuteAsync(
            "dbo.sp_Quiz_RecordAttempt",
            new { UserId = userId, QuizId = quizId, ScorePercent = scorePercent, Passed = passed },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<Certificate> IssueOrGetCertificateAsync(int userId, int courseId, int scorePercent)
    {
        var code = $"GLRN-{DateTime.UtcNow:yyyy}-{Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()}";
        using var conn = _db.CreateConnection();
        return await conn.QuerySingleAsync<Certificate>(
            "dbo.sp_Certificate_IssueOrGet",
            new { UserId = userId, CourseId = courseId, ScorePercent = scorePercent, CertificateCode = code },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<IEnumerable<Certificate>> GetMyCertificatesAsync(int userId)
    {
        using var conn = _db.CreateConnection();
        return await conn.QueryAsync<Certificate>(
            "dbo.sp_Certificate_GetMy",
            new { UserId = userId },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<Certificate?> VerifyCertificateAsync(string certificateCode)
    {
        using var conn = _db.CreateConnection();
        return await conn.QuerySingleOrDefaultAsync<Certificate>(
            "dbo.sp_Certificate_Verify",
            new { Code = certificateCode },
            commandType: CommandType.StoredProcedure);
    }
}
