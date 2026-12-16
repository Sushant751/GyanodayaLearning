using System.Data;
using Dapper;
using SkillSpark.Api.Data;
using SkillSpark.Api.Models;

namespace SkillSpark.Api.Repositories;

public class CourseRepository
{
    private readonly IDbConnectionFactory _db;

    public CourseRepository(IDbConnectionFactory db)
    {
        _db = db;
    }

    public async Task<IEnumerable<Course>> GetCoursesAsync(string? search, string? category, string? level, string? sort)
    {
        using var conn = _db.CreateConnection();
        return await conn.QueryAsync<Course>(
            "dbo.sp_Course_GetAll",
            new { Search = search, Category = category, Level = level, Sort = sort },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<Course?> GetByIdAsync(int id)
    {
        using var conn = _db.CreateConnection();
        return await conn.QuerySingleOrDefaultAsync<Course>(
            "dbo.sp_Course_GetById",
            new { Id = id },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<IEnumerable<Course>> GetByInstructorAsync(int instructorId)
    {
        using var conn = _db.CreateConnection();
        return await conn.QueryAsync<Course>(
            "dbo.sp_Course_GetByInstructor",
            new { InstructorId = instructorId },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<List<CourseSection>> GetSectionsWithLessonsAsync(int courseId, int? userId)
    {
        using var conn = _db.CreateConnection();
        var sections = (await conn.QueryAsync<CourseSection>(
            "dbo.sp_Course_GetSections",
            new { CourseId = courseId },
            commandType: CommandType.StoredProcedure)).ToList();

        var lessons = (await conn.QueryAsync<Lesson>(
            "dbo.sp_Course_GetLessons",
            new { CourseId = courseId, UserId = userId ?? -1 },
            commandType: CommandType.StoredProcedure)).ToList();

        var sectionMap = new Dictionary<int, CourseSection>();
        foreach (var s in sections)
        {
            s.Lessons = new List<Lesson>();
            sectionMap[s.Id] = s;
        }

        foreach (var l in lessons)
        {
            if (sectionMap.TryGetValue(l.SectionId, out var sec))
            {
                sec.Lessons.Add(l);
            }
        }

        return sections;
    }

    public async Task<int> CreateCourseAsync(int instructorId, CreateCourseRequest req)
    {
        using var conn = _db.CreateConnection();
        return await conn.ExecuteScalarAsync<int>(
            "dbo.sp_Course_Create",
            new
            {
                InstructorId = instructorId,
                req.Title,
                req.Subtitle,
                req.Description,
                req.Category,
                ContentType = req.ContentType == "CourseWithCertification" ? "CourseWithCertification" : "OnlyCourse",
                Level = string.IsNullOrWhiteSpace(req.Level) ? "All Levels" : req.Level,
                Language = string.IsNullOrWhiteSpace(req.Language) ? "English" : req.Language,
                req.Price,
                OriginalPrice = req.OriginalPrice > 0 ? req.OriginalPrice : req.Price,
                ThumbnailUrl = string.IsNullOrWhiteSpace(req.ThumbnailUrl)
                    ? "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=80"
                    : req.ThumbnailUrl,
                req.WhatYouWillLearn
            },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<bool> UpdateCourseAsync(int id, UpdateCourseRequest req)
    {
        using var conn = _db.CreateConnection();
        var affected = await conn.ExecuteScalarAsync<int>(
            "dbo.sp_Course_Update",
            new
            {
                Id = id,
                req.Title,
                req.Subtitle,
                req.Description,
                req.Category,
                ContentType = req.ContentType == "CourseWithCertification" ? "CourseWithCertification" : "OnlyCourse",
                req.Price,
                req.WhatYouWillLearn
            },
            commandType: CommandType.StoredProcedure);
        return affected > 0;
    }

    public async Task<bool> DeleteCourseAsync(int id)
    {
        using var conn = _db.CreateConnection();
        var affected = await conn.ExecuteScalarAsync<int>(
            "dbo.sp_Course_Delete",
            new { Id = id },
            commandType: CommandType.StoredProcedure);
        return affected > 0;
    }

    public async Task<int> CreateSectionAsync(int courseId, CreateSectionRequest req)
    {
        using var conn = _db.CreateConnection();
        return await conn.ExecuteScalarAsync<int>(
            "dbo.sp_Section_Create",
            new { CourseId = courseId, req.Title, req.SortOrder },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<bool> UpdateSectionAsync(int sectionId, string title)
    {
        using var conn = _db.CreateConnection();
        var affected = await conn.ExecuteScalarAsync<int>(
            "dbo.sp_Section_Update",
            new { Id = sectionId, Title = title },
            commandType: CommandType.StoredProcedure);
        return affected > 0;
    }

    public async Task<bool> DeleteSectionAsync(int sectionId)
    {
        using var conn = _db.CreateConnection();
        var affected = await conn.ExecuteScalarAsync<int>(
            "dbo.sp_Section_Delete",
            new { Id = sectionId },
            commandType: CommandType.StoredProcedure);
        return affected > 0;
    }

    public async Task<int> CreateLessonAsync(int sectionId, CreateLessonRequest req)
    {
        using var conn = _db.CreateConnection();
        return await conn.ExecuteScalarAsync<int>(
            "dbo.sp_Lesson_Create",
            new
            {
                SectionId = sectionId,
                req.Title,
                req.Description,
                VideoStorageType = string.IsNullOrWhiteSpace(req.VideoStorageType) ? "Local" : req.VideoStorageType,
                req.VideoFileName,
                req.VideoUrl,
                req.DurationSeconds,
                req.IsFreePreview,
                req.SortOrder
            },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<bool> UpdateLessonAsync(int lessonId, UpdateLessonRequest req)
    {
        using var conn = _db.CreateConnection();
        var affected = await conn.ExecuteScalarAsync<int>(
            "dbo.sp_Lesson_Update",
            new
            {
                Id = lessonId,
                req.Title,
                req.Description,
                req.VideoUrl,
                req.DurationSeconds,
                req.VideoFileName,
                req.VideoStorageType
            },
            commandType: CommandType.StoredProcedure);
        return affected > 0;
    }

    public async Task<bool> DeleteLessonAsync(int lessonId)
    {
        using var conn = _db.CreateConnection();
        var affected = await conn.ExecuteScalarAsync<int>(
            "dbo.sp_Lesson_Delete",
            new { Id = lessonId },
            commandType: CommandType.StoredProcedure);
        return affected > 0;
    }

    public async Task<List<Review>> GetReviewsAsync(int courseId)
    {
        using var conn = _db.CreateConnection();
        return (await conn.QueryAsync<Review>(
            "dbo.sp_Review_GetByCourse",
            new { CourseId = courseId },
            commandType: CommandType.StoredProcedure)).ToList();
    }

    public async Task UpsertReviewAsync(int userId, int courseId, int rating, string? comment)
    {
        using var conn = _db.CreateConnection();
        await conn.ExecuteAsync(
            "dbo.sp_Review_Upsert",
            new { UserId = userId, CourseId = courseId, Rating = rating, Comment = comment },
            commandType: CommandType.StoredProcedure);
    }
}
