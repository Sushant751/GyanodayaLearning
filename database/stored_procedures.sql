-- ============================================================================
-- Gyanodaya Learning - SQL Server Stored Procedures
-- Every write procedure uses SET XACT_ABORT ON + BEGIN TRY / BEGIN TRAN / COMMIT / ROLLBACK + THROW
-- Every read procedure uses SET NOCOUNT ON + BEGIN TRY / CATCH + THROW
-- ============================================================================

-- ==================== 1. USERS ====================

CREATE OR ALTER PROCEDURE dbo.sp_User_GetByEmail
    @Email NVARCHAR(200)
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT Id, FullName, Email, PasswordHash, Role, Bio, AvatarUrl, XpPoints, StreakDays, CreatedAt
        FROM dbo.Users
        WHERE LOWER(Email) = LOWER(@Email);
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_User_GetById
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT Id, FullName, Email, PasswordHash, Role, Bio, AvatarUrl, XpPoints, StreakDays, CreatedAt
        FROM dbo.Users
        WHERE Id = @Id;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_User_Create
    @FullName NVARCHAR(150),
    @Email NVARCHAR(200),
    @PasswordHash NVARCHAR(255),
    @Role NVARCHAR(30),
    @Bio NVARCHAR(500) = NULL,
    @AvatarUrl NVARCHAR(500) = NULL,
    @XpPoints INT = 0,
    @StreakDays INT = 1
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            IF EXISTS (SELECT 1 FROM dbo.Users WHERE LOWER(Email) = LOWER(@Email))
                THROW 50001, 'An account with this email already exists.', 1;

            INSERT INTO dbo.Users (FullName, Email, PasswordHash, Role, Bio, AvatarUrl, XpPoints, StreakDays)
            VALUES (@FullName, @Email, @PasswordHash, @Role, @Bio, @AvatarUrl, @XpPoints, @StreakDays);

            DECLARE @NewId INT = CAST(SCOPE_IDENTITY() AS INT);
        COMMIT TRANSACTION;

        SELECT @NewId AS Id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_User_AddXp
    @UserId INT,
    @XpDelta INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            UPDATE dbo.Users SET XpPoints = XpPoints + @XpDelta WHERE Id = @UserId;
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

-- ==================== 2. COURSES, SECTIONS, LESSONS, REVIEWS ====================

CREATE OR ALTER PROCEDURE dbo.sp_Course_GetAll
    @Search NVARCHAR(200) = NULL,
    @Category NVARCHAR(100) = NULL,
    @Level NVARCHAR(50) = NULL,
    @Sort NVARCHAR(30) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT
            c.Id, c.InstructorId, u.FullName AS InstructorName, u.Bio AS InstructorBio,
            c.Title, c.Subtitle, c.Description, c.Category, c.ContentType, c.Level, c.Language,
            c.Price, c.OriginalPrice, c.ThumbnailUrl, c.PreviewVideoUrl,
            c.WhatYouWillLearn, c.IsBestseller, c.TotalDurationMinutes, c.CreatedAt,
            ISNULL((SELECT AVG(CAST(r.Rating AS FLOAT)) FROM dbo.Reviews r WHERE r.CourseId = c.Id), 4.7) AS AverageRating,
            (SELECT COUNT(*) FROM dbo.Reviews r WHERE r.CourseId = c.Id) AS ReviewCount,
            (SELECT COUNT(*) FROM dbo.Enrollments e WHERE e.CourseId = c.Id) + 120 AS StudentCount,
            (SELECT COUNT(*) FROM dbo.Lessons l INNER JOIN dbo.CourseSections s ON l.SectionId = s.Id WHERE s.CourseId = c.Id) AS LessonCount
        FROM dbo.Courses c
        INNER JOIN dbo.Users u ON c.InstructorId = u.Id
        WHERE (@Category IS NULL OR @Category = '' OR @Category = 'All' OR c.Category = @Category)
          AND (@Level IS NULL OR @Level = '' OR @Level = 'All' OR c.Level = @Level)
          AND (@Search IS NULL OR @Search = '' OR c.Title LIKE '%' + @Search + '%' OR c.Subtitle LIKE '%' + @Search + '%' OR c.Category LIKE '%' + @Search + '%' OR u.FullName LIKE '%' + @Search + '%')
        ORDER BY
            CASE WHEN @Sort = 'price_asc' THEN c.Price END ASC,
            CASE WHEN @Sort = 'price_desc' THEN c.Price END DESC,
            CASE WHEN @Sort = 'newest' THEN c.CreatedAt END DESC,
            c.IsBestseller DESC, c.Id DESC;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Course_GetById
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT
            c.Id, c.InstructorId, u.FullName AS InstructorName, u.Bio AS InstructorBio,
            c.Title, c.Subtitle, c.Description, c.Category, c.ContentType, c.Level, c.Language,
            c.Price, c.OriginalPrice, c.ThumbnailUrl, c.PreviewVideoUrl,
            c.WhatYouWillLearn, c.IsBestseller, c.TotalDurationMinutes, c.CreatedAt,
            ISNULL((SELECT AVG(CAST(r.Rating AS FLOAT)) FROM dbo.Reviews r WHERE r.CourseId = c.Id), 4.7) AS AverageRating,
            (SELECT COUNT(*) FROM dbo.Reviews r WHERE r.CourseId = c.Id) AS ReviewCount,
            (SELECT COUNT(*) FROM dbo.Enrollments e WHERE e.CourseId = c.Id) + 120 AS StudentCount,
            (SELECT COUNT(*) FROM dbo.Lessons l INNER JOIN dbo.CourseSections s ON l.SectionId = s.Id WHERE s.CourseId = c.Id) AS LessonCount
        FROM dbo.Courses c
        INNER JOIN dbo.Users u ON c.InstructorId = u.Id
        WHERE c.Id = @Id;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Course_GetByInstructor
    @InstructorId INT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT
            c.Id, c.InstructorId, u.FullName AS InstructorName, u.Bio AS InstructorBio,
            c.Title, c.Subtitle, c.Description, c.Category, c.ContentType, c.Level, c.Language,
            c.Price, c.OriginalPrice, c.ThumbnailUrl, c.PreviewVideoUrl,
            c.WhatYouWillLearn, c.IsBestseller, c.TotalDurationMinutes, c.CreatedAt,
            ISNULL((SELECT AVG(CAST(r.Rating AS FLOAT)) FROM dbo.Reviews r WHERE r.CourseId = c.Id), 4.8) AS AverageRating,
            (SELECT COUNT(*) FROM dbo.Reviews r WHERE r.CourseId = c.Id) AS ReviewCount,
            (SELECT COUNT(*) FROM dbo.Enrollments e WHERE e.CourseId = c.Id) AS StudentCount,
            (SELECT COUNT(*) FROM dbo.Lessons l INNER JOIN dbo.CourseSections s ON l.SectionId = s.Id WHERE s.CourseId = c.Id) AS LessonCount
        FROM dbo.Courses c
        INNER JOIN dbo.Users u ON c.InstructorId = u.Id
        WHERE c.InstructorId = @InstructorId
        ORDER BY c.CreatedAt DESC;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Course_GetSections
    @CourseId INT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT Id, CourseId, Title, SortOrder
        FROM dbo.CourseSections
        WHERE CourseId = @CourseId
        ORDER BY SortOrder, Id;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Course_GetLessons
    @CourseId INT,
    @UserId INT = -1
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT
            l.Id, l.SectionId, l.Title, l.Description,
            l.VideoStorageType, l.VideoFileName, l.VideoUrl,
            l.DurationSeconds, l.IsFreePreview, l.SortOrder,
            CAST(CASE WHEN lp.IsCompleted = 1 THEN 1 ELSE 0 END AS BIT) AS IsCompleted,
            ISNULL(lp.WatchedSeconds, 0) AS WatchedSeconds
        FROM dbo.Lessons l
        INNER JOIN dbo.CourseSections s ON l.SectionId = s.Id
        LEFT JOIN dbo.LessonProgress lp ON lp.LessonId = l.Id AND lp.UserId = @UserId
        WHERE s.CourseId = @CourseId
        ORDER BY s.SortOrder, l.SortOrder, l.Id;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Course_Create
    @InstructorId INT,
    @Title NVARCHAR(200),
    @Subtitle NVARCHAR(350),
    @Description NVARCHAR(MAX),
    @Category NVARCHAR(100),
    @ContentType NVARCHAR(40),
    @Level NVARCHAR(50),
    @Language NVARCHAR(50),
    @Price DECIMAL(10,2),
    @OriginalPrice DECIMAL(10,2),
    @ThumbnailUrl NVARCHAR(500) = NULL,
    @WhatYouWillLearn NVARCHAR(MAX) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            INSERT INTO dbo.Courses
                (InstructorId, Title, Subtitle, Description, Category, ContentType, Level, Language, Price, OriginalPrice, ThumbnailUrl, WhatYouWillLearn, IsBestseller, TotalDurationMinutes)
            VALUES
                (@InstructorId, @Title, @Subtitle, @Description, @Category, @ContentType, @Level, @Language, @Price, @OriginalPrice, @ThumbnailUrl, @WhatYouWillLearn, 0, 0);

            DECLARE @NewId INT = CAST(SCOPE_IDENTITY() AS INT);
        COMMIT TRANSACTION;

        SELECT @NewId AS Id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Course_Update
    @Id INT,
    @Title NVARCHAR(200),
    @Subtitle NVARCHAR(350),
    @Description NVARCHAR(MAX),
    @Category NVARCHAR(100),
    @ContentType NVARCHAR(40),
    @Price DECIMAL(10,2),
    @WhatYouWillLearn NVARCHAR(MAX) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            UPDATE dbo.Courses
            SET Title = @Title,
                Subtitle = @Subtitle,
                Description = @Description,
                Category = @Category,
                ContentType = @ContentType,
                Price = @Price,
                OriginalPrice = @Price,
                WhatYouWillLearn = COALESCE(@WhatYouWillLearn, WhatYouWillLearn)
            WHERE Id = @Id;

            DECLARE @Affected INT = @@ROWCOUNT;
        COMMIT TRANSACTION;

        SELECT @Affected AS RowsAffected;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Course_Delete
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            DELETE FROM dbo.Courses WHERE Id = @Id;
            DECLARE @Affected INT = @@ROWCOUNT;
        COMMIT TRANSACTION;

        SELECT @Affected AS RowsAffected;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Section_Create
    @CourseId INT,
    @Title NVARCHAR(200),
    @SortOrder INT = 1
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            INSERT INTO dbo.CourseSections (CourseId, Title, SortOrder)
            VALUES (@CourseId, @Title, @SortOrder);
            DECLARE @NewId INT = CAST(SCOPE_IDENTITY() AS INT);
        COMMIT TRANSACTION;

        SELECT @NewId AS Id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Section_Update
    @Id INT,
    @Title NVARCHAR(200)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            UPDATE dbo.CourseSections SET Title = @Title WHERE Id = @Id;
            DECLARE @Affected INT = @@ROWCOUNT;
        COMMIT TRANSACTION;

        SELECT @Affected AS RowsAffected;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Section_Delete
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            DELETE FROM dbo.CourseSections WHERE Id = @Id;
            DECLARE @Affected INT = @@ROWCOUNT;
        COMMIT TRANSACTION;

        SELECT @Affected AS RowsAffected;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Lesson_Create
    @SectionId INT,
    @Title NVARCHAR(200),
    @Description NVARCHAR(MAX) = NULL,
    @VideoStorageType NVARCHAR(30) = 'Local',
    @VideoFileName NVARCHAR(300) = NULL,
    @VideoUrl NVARCHAR(500) = NULL,
    @DurationSeconds INT = 0,
    @IsFreePreview BIT = 0,
    @SortOrder INT = 1
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            INSERT INTO dbo.Lessons
                (SectionId, Title, Description, VideoStorageType, VideoFileName, VideoUrl, DurationSeconds, IsFreePreview, SortOrder)
            VALUES
                (@SectionId, @Title, @Description, @VideoStorageType, @VideoFileName, @VideoUrl, @DurationSeconds, @IsFreePreview, @SortOrder);

            DECLARE @NewId INT = CAST(SCOPE_IDENTITY() AS INT);

            UPDATE dbo.Courses
            SET TotalDurationMinutes = ISNULL((
                SELECT SUM(l.DurationSeconds) / 60
                FROM dbo.Lessons l
                INNER JOIN dbo.CourseSections s ON l.SectionId = s.Id
                WHERE s.CourseId = dbo.Courses.Id
            ), 0)
            WHERE Id = (SELECT CourseId FROM dbo.CourseSections WHERE Id = @SectionId);
        COMMIT TRANSACTION;

        SELECT @NewId AS Id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Lesson_Update
    @Id INT,
    @Title NVARCHAR(200),
    @Description NVARCHAR(MAX) = NULL,
    @VideoUrl NVARCHAR(500) = NULL,
    @DurationSeconds INT = 600,
    @VideoFileName NVARCHAR(300) = NULL,
    @VideoStorageType NVARCHAR(30) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            UPDATE dbo.Lessons
            SET Title = @Title,
                Description = @Description,
                VideoUrl = COALESCE(NULLIF(@VideoUrl, ''), VideoUrl),
                VideoFileName = COALESCE(NULLIF(@VideoFileName, ''), VideoFileName),
                VideoStorageType = COALESCE(NULLIF(@VideoStorageType, ''), VideoStorageType),
                DurationSeconds = @DurationSeconds
            WHERE Id = @Id;
            DECLARE @Affected INT = @@ROWCOUNT;
        COMMIT TRANSACTION;

        SELECT @Affected AS RowsAffected;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Lesson_Delete
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            DELETE FROM dbo.Lessons WHERE Id = @Id;
            DECLARE @Affected INT = @@ROWCOUNT;
        COMMIT TRANSACTION;

        SELECT @Affected AS RowsAffected;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Review_GetByCourse
    @CourseId INT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT r.Id, r.UserId, u.FullName AS UserName, r.CourseId, r.Rating, r.Comment, r.CreatedAt
        FROM dbo.Reviews r
        INNER JOIN dbo.Users u ON r.UserId = u.Id
        WHERE r.CourseId = @CourseId
        ORDER BY r.CreatedAt DESC;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Review_Upsert
    @UserId INT,
    @CourseId INT,
    @Rating INT,
    @Comment NVARCHAR(1000) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            IF EXISTS (SELECT 1 FROM dbo.Reviews WHERE UserId = @UserId AND CourseId = @CourseId)
                UPDATE dbo.Reviews SET Rating = @Rating, Comment = @Comment, CreatedAt = GETUTCDATE()
                WHERE UserId = @UserId AND CourseId = @CourseId;
            ELSE
                INSERT INTO dbo.Reviews (UserId, CourseId, Rating, Comment)
                VALUES (@UserId, @CourseId, @Rating, @Comment);
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

-- ==================== 3. LEARNING, PROGRESS, QUIZZES, CERTIFICATES ====================

CREATE OR ALTER PROCEDURE dbo.sp_Enrollment_Get
    @UserId INT,
    @CourseId INT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT Id, UserId, CourseId, EnrolledAt, ProgressPercent, ISNULL(IsActive, 1) AS IsActive, CompletedAt
        FROM dbo.Enrollments
        WHERE UserId = @UserId AND CourseId = @CourseId;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Enrollment_Enroll
    @UserId INT,
    @CourseId INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            IF NOT EXISTS (SELECT 1 FROM dbo.Enrollments WHERE UserId = @UserId AND CourseId = @CourseId)
                INSERT INTO dbo.Enrollments (UserId, CourseId, ProgressPercent, IsActive)
                VALUES (@UserId, @CourseId, 0, 1);
            ELSE
                UPDATE dbo.Enrollments SET IsActive = 1 WHERE UserId = @UserId AND CourseId = @CourseId;
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Enrollment_GetMyCourses
    @UserId INT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT
            c.Id AS CourseId,
            c.Title,
            c.Subtitle,
            c.Category,
            c.ContentType,
            u.FullName AS InstructorName,
            c.ThumbnailUrl,
            e.ProgressPercent,
            e.EnrolledAt,
            e.CompletedAt,
            (SELECT COUNT(*) FROM dbo.Lessons l INNER JOIN dbo.CourseSections s ON l.SectionId = s.Id WHERE s.CourseId = c.Id) AS LessonCount,
            CAST(CASE WHEN cert.Id IS NOT NULL THEN 1 ELSE 0 END AS BIT) AS HasCertificate,
            cert.CertificateCode
        FROM dbo.Enrollments e
        INNER JOIN dbo.Courses c ON e.CourseId = c.Id
        INNER JOIN dbo.Users u ON c.InstructorId = u.Id
        LEFT JOIN dbo.Certificates cert ON cert.UserId = e.UserId AND cert.CourseId = e.CourseId
        WHERE e.UserId = @UserId AND ISNULL(e.IsActive, 1) = 1
        ORDER BY e.EnrolledAt DESC;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_LessonProgress_MarkComplete
    @UserId INT,
    @LessonId INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            DECLARE @CourseId INT;
            SELECT @CourseId = s.CourseId
            FROM dbo.Lessons l
            INNER JOIN dbo.CourseSections s ON l.SectionId = s.Id
            WHERE l.Id = @LessonId;

            IF @CourseId IS NULL
                THROW 50002, 'Lesson not found.', 1;

            IF NOT EXISTS (SELECT 1 FROM dbo.Enrollments WHERE UserId = @UserId AND CourseId = @CourseId)
                INSERT INTO dbo.Enrollments (UserId, CourseId, ProgressPercent, IsActive)
                VALUES (@UserId, @CourseId, 0, 1);

            DECLARE @AlreadyCompleted BIT = 0;
            SELECT @AlreadyCompleted = ISNULL(IsCompleted, 0)
            FROM dbo.LessonProgress
            WHERE UserId = @UserId AND LessonId = @LessonId;

            IF EXISTS (SELECT 1 FROM dbo.LessonProgress WHERE UserId = @UserId AND LessonId = @LessonId)
                UPDATE dbo.LessonProgress SET IsCompleted = 1, CompletedAt = GETUTCDATE()
                WHERE UserId = @UserId AND LessonId = @LessonId;
            ELSE
                INSERT INTO dbo.LessonProgress (UserId, LessonId, IsCompleted, CompletedAt)
                VALUES (@UserId, @LessonId, 1, GETUTCDATE());

            DECLARE @TotalLessons INT = 0, @CompletedLessons INT = 0;
            SELECT
                @TotalLessons = COUNT(l.Id),
                @CompletedLessons = SUM(CASE WHEN lp.IsCompleted = 1 THEN 1 ELSE 0 END)
            FROM dbo.Lessons l
            INNER JOIN dbo.CourseSections s ON l.SectionId = s.Id
            LEFT JOIN dbo.LessonProgress lp ON lp.LessonId = l.Id AND lp.UserId = @UserId
            WHERE s.CourseId = @CourseId;

            DECLARE @Pct INT = CASE WHEN @TotalLessons = 0 THEN 100 ELSE CAST(ROUND(CAST(@CompletedLessons AS FLOAT) * 100.0 / @TotalLessons, 0) AS INT) END;

            UPDATE dbo.Enrollments
            SET ProgressPercent = @Pct,
                CompletedAt = CASE WHEN @Pct >= 100 AND CompletedAt IS NULL THEN GETUTCDATE() ELSE CompletedAt END
            WHERE UserId = @UserId AND CourseId = @CourseId;
        COMMIT TRANSACTION;

        SELECT @CourseId AS CourseId, @Pct AS ProgressPercent, CAST(CASE WHEN @AlreadyCompleted = 0 THEN 1 ELSE 0 END AS BIT) AS NewlyCompleted;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_LessonProgress_SavePosition
    @UserId INT,
    @LessonId INT,
    @WatchedSeconds INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            DECLARE @SafeSec INT = CASE WHEN @WatchedSeconds < 0 THEN 0 ELSE @WatchedSeconds END;
            IF EXISTS (SELECT 1 FROM dbo.LessonProgress WHERE UserId = @UserId AND LessonId = @LessonId)
                UPDATE dbo.LessonProgress SET WatchedSeconds = @SafeSec WHERE UserId = @UserId AND LessonId = @LessonId;
            ELSE
                INSERT INTO dbo.LessonProgress (UserId, LessonId, IsCompleted, WatchedSeconds)
                VALUES (@UserId, @LessonId, 0, @SafeSec);
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Quiz_GetByCourseId
    @CourseId INT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT TOP 1 Id, CourseId, Title, PassingScorePercent,
               ISNULL(DurationMinutes, 30) AS DurationMinutes,
               ISNULL(MarksPerQuestion, 2.00) AS MarksPerQuestion,
               ISNULL(NegativeMarks, 0.50) AS NegativeMarks,
               Instructions
        FROM dbo.Quizzes
        WHERE CourseId = @CourseId;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Quiz_GetById
    @QuizId INT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT Id, CourseId, Title, PassingScorePercent,
               ISNULL(DurationMinutes, 30) AS DurationMinutes,
               ISNULL(MarksPerQuestion, 2.00) AS MarksPerQuestion,
               ISNULL(NegativeMarks, 0.50) AS NegativeMarks,
               Instructions
        FROM dbo.Quizzes
        WHERE Id = @QuizId;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Quiz_GetQuestions
    @QuizId INT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT Id, QuizId, QuestionText, OptionA, OptionB, OptionC, OptionD, CorrectOption
        FROM dbo.QuizQuestions
        WHERE QuizId = @QuizId
        ORDER BY Id;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Quiz_UpsertSettings
    @CourseId INT,
    @Title NVARCHAR(200),
    @DurationMinutes INT,
    @MarksPerQuestion DECIMAL(5,2),
    @NegativeMarks DECIMAL(5,2),
    @PassingScorePercent INT,
    @Instructions NVARCHAR(MAX) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            DECLARE @ExistingId INT;
            SELECT TOP 1 @ExistingId = Id FROM dbo.Quizzes WHERE CourseId = @CourseId;

            IF @ExistingId IS NOT NULL
                UPDATE dbo.Quizzes
                SET Title = @Title,
                    DurationMinutes = @DurationMinutes,
                    MarksPerQuestion = @MarksPerQuestion,
                    NegativeMarks = @NegativeMarks,
                    PassingScorePercent = @PassingScorePercent,
                    Instructions = COALESCE(@Instructions, Instructions)
                WHERE Id = @ExistingId;
            ELSE
                INSERT INTO dbo.Quizzes (CourseId, Title, PassingScorePercent, DurationMinutes, MarksPerQuestion, NegativeMarks, Instructions)
                VALUES (@CourseId, @Title, @PassingScorePercent, @DurationMinutes, @MarksPerQuestion, @NegativeMarks, @Instructions);
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Quiz_AddQuestion
    @CourseId INT,
    @QuestionText NVARCHAR(500),
    @OptionA NVARCHAR(300),
    @OptionB NVARCHAR(300),
    @OptionC NVARCHAR(300),
    @OptionD NVARCHAR(300),
    @CorrectOption CHAR(1)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            DECLARE @QuizId INT;
            SELECT TOP 1 @QuizId = Id FROM dbo.Quizzes WHERE CourseId = @CourseId;

            IF @QuizId IS NULL
            BEGIN
                INSERT INTO dbo.Quizzes (CourseId, Title, PassingScorePercent, DurationMinutes, MarksPerQuestion, NegativeMarks)
                VALUES (@CourseId, 'Final Certification Exam', 70, 30, 2.00, 0.50);
                SET @QuizId = CAST(SCOPE_IDENTITY() AS INT);
            END

            INSERT INTO dbo.QuizQuestions (QuizId, QuestionText, OptionA, OptionB, OptionC, OptionD, CorrectOption)
            VALUES (@QuizId, @QuestionText, @OptionA, @OptionB, @OptionC, @OptionD, @CorrectOption);

            DECLARE @NewId INT = CAST(SCOPE_IDENTITY() AS INT);
        COMMIT TRANSACTION;

        SELECT @NewId AS Id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Quiz_UpdateQuestion
    @Id INT,
    @QuestionText NVARCHAR(500),
    @OptionA NVARCHAR(300),
    @OptionB NVARCHAR(300),
    @OptionC NVARCHAR(300),
    @OptionD NVARCHAR(300),
    @CorrectOption CHAR(1)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            UPDATE dbo.QuizQuestions
            SET QuestionText = @QuestionText,
                OptionA = @OptionA,
                OptionB = @OptionB,
                OptionC = @OptionC,
                OptionD = @OptionD,
                CorrectOption = @CorrectOption
            WHERE Id = @Id;
            DECLARE @Affected INT = @@ROWCOUNT;
        COMMIT TRANSACTION;

        SELECT @Affected AS RowsAffected;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Quiz_DeleteQuestion
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            DELETE FROM dbo.QuizQuestions WHERE Id = @Id;
            DECLARE @Affected INT = @@ROWCOUNT;
        COMMIT TRANSACTION;

        SELECT @Affected AS RowsAffected;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Quiz_RecordAttempt
    @UserId INT,
    @QuizId INT,
    @ScorePercent INT,
    @Passed BIT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            INSERT INTO dbo.QuizAttempts (UserId, QuizId, ScorePercent, Passed)
            VALUES (@UserId, @QuizId, @ScorePercent, @Passed);
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Certificate_IssueOrGet
    @UserId INT,
    @CourseId INT,
    @ScorePercent INT,
    @CertificateCode NVARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            IF EXISTS (SELECT 1 FROM dbo.Certificates WHERE UserId = @UserId AND CourseId = @CourseId)
            BEGIN
                UPDATE dbo.Certificates
                SET ScorePercent = CASE WHEN @ScorePercent > ScorePercent THEN @ScorePercent ELSE ScorePercent END
                WHERE UserId = @UserId AND CourseId = @CourseId;
            END
            ELSE
            BEGIN
                INSERT INTO dbo.Certificates (UserId, CourseId, CertificateCode, ScorePercent)
                VALUES (@UserId, @CourseId, @CertificateCode, @ScorePercent);
            END
        COMMIT TRANSACTION;

        SELECT cert.Id, cert.UserId, u.FullName AS StudentName, cert.CourseId,
               c.Title AS CourseTitle, inst.FullName AS InstructorName, c.Category,
               ISNULL(c.ContentType, 'OnlyCourse') AS ContentType,
               cert.CertificateCode, cert.ScorePercent, cert.IssuedAt
        FROM dbo.Certificates cert
        INNER JOIN dbo.Users u ON cert.UserId = u.Id
        INNER JOIN dbo.Courses c ON cert.CourseId = c.Id
        INNER JOIN dbo.Users inst ON c.InstructorId = inst.Id
        WHERE cert.UserId = @UserId AND cert.CourseId = @CourseId;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Certificate_GetMy
    @UserId INT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT cert.Id, cert.UserId, u.FullName AS StudentName, cert.CourseId,
               c.Title AS CourseTitle, inst.FullName AS InstructorName, c.Category,
               ISNULL(c.ContentType, 'OnlyCourse') AS ContentType,
               cert.CertificateCode, cert.ScorePercent, cert.IssuedAt
        FROM dbo.Certificates cert
        INNER JOIN dbo.Users u ON cert.UserId = u.Id
        INNER JOIN dbo.Courses c ON cert.CourseId = c.Id
        INNER JOIN dbo.Users inst ON c.InstructorId = inst.Id
        WHERE cert.UserId = @UserId
        ORDER BY cert.IssuedAt DESC;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Certificate_Verify
    @Code NVARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT cert.Id, cert.UserId, u.FullName AS StudentName, cert.CourseId,
               c.Title AS CourseTitle, inst.FullName AS InstructorName, c.Category,
               ISNULL(c.ContentType, 'OnlyCourse') AS ContentType,
               cert.CertificateCode, cert.ScorePercent, cert.IssuedAt
        FROM dbo.Certificates cert
        INNER JOIN dbo.Users u ON cert.UserId = u.Id
        INNER JOIN dbo.Courses c ON cert.CourseId = c.Id
        INNER JOIN dbo.Users inst ON c.InstructorId = inst.Id
        WHERE cert.CertificateCode = @Code;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

-- ==================== 4. MOCK TESTS ====================

CREATE OR ALTER PROCEDURE dbo.sp_MockTest_GetAll
    @ExamCategory NVARCHAR(80) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT
            m.Id, m.Title, m.ExamCategory, m.Description, m.Difficulty,
            m.DurationMinutes, m.MarksPerQuestion, m.NegativeMarks,
            m.Price, m.IsFree, m.Instructions, m.CreatedAt,
            (SELECT COUNT(*) FROM dbo.MockTestQuestions q WHERE q.MockTestId = m.Id) AS QuestionCount,
            (SELECT COUNT(*) FROM dbo.MockTestAttempts a WHERE a.MockTestId = m.Id) + 340 AS AttemptCount
        FROM dbo.MockTests m
        WHERE (@ExamCategory IS NULL OR @ExamCategory = '' OR @ExamCategory = 'All' OR m.ExamCategory = @ExamCategory)
        ORDER BY m.IsFree DESC, m.CreatedAt DESC;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_MockTest_GetById
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT
            m.Id, m.Title, m.ExamCategory, m.Description, m.Difficulty,
            m.DurationMinutes, m.MarksPerQuestion, m.NegativeMarks,
            m.Price, m.IsFree, m.Instructions, m.CreatedAt,
            (SELECT COUNT(*) FROM dbo.MockTestQuestions q WHERE q.MockTestId = m.Id) AS QuestionCount,
            (SELECT COUNT(*) FROM dbo.MockTestAttempts a WHERE a.MockTestId = m.Id) AS AttemptCount
        FROM dbo.MockTests m
        WHERE m.Id = @Id;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_MockTest_GetQuestions
    @MockTestId INT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT Id, MockTestId, SectionName, QuestionText, OptionA, OptionB, OptionC, OptionD, CorrectOption, Explanation
        FROM dbo.MockTestQuestions
        WHERE MockTestId = @MockTestId
        ORDER BY Id;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_MockTest_Create
    @Title NVARCHAR(200),
    @ExamCategory NVARCHAR(80),
    @Description NVARCHAR(1000),
    @Difficulty NVARCHAR(40),
    @DurationMinutes INT,
    @MarksPerQuestion DECIMAL(5,2),
    @NegativeMarks DECIMAL(5,2),
    @Price DECIMAL(10,2),
    @IsFree BIT,
    @Instructions NVARCHAR(MAX) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            INSERT INTO dbo.MockTests
                (Title, ExamCategory, Description, Difficulty, DurationMinutes, MarksPerQuestion, NegativeMarks, Price, IsFree, Instructions)
            VALUES
                (@Title, @ExamCategory, @Description, @Difficulty, @DurationMinutes, @MarksPerQuestion, @NegativeMarks, @Price, @IsFree, @Instructions);

            DECLARE @NewId INT = CAST(SCOPE_IDENTITY() AS INT);
        COMMIT TRANSACTION;

        SELECT @NewId AS Id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_MockTest_Update
    @Id INT,
    @Title NVARCHAR(200),
    @ExamCategory NVARCHAR(80),
    @Description NVARCHAR(1000),
    @Difficulty NVARCHAR(40),
    @DurationMinutes INT,
    @MarksPerQuestion DECIMAL(5,2),
    @NegativeMarks DECIMAL(5,2),
    @Price DECIMAL(10,2),
    @IsFree BIT,
    @Instructions NVARCHAR(MAX) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            UPDATE dbo.MockTests
            SET Title = @Title,
                ExamCategory = @ExamCategory,
                Description = @Description,
                Difficulty = @Difficulty,
                DurationMinutes = @DurationMinutes,
                MarksPerQuestion = @MarksPerQuestion,
                NegativeMarks = @NegativeMarks,
                Price = @Price,
                IsFree = @IsFree,
                Instructions = COALESCE(@Instructions, Instructions)
            WHERE Id = @Id;
            DECLARE @Affected INT = @@ROWCOUNT;
        COMMIT TRANSACTION;

        SELECT @Affected AS RowsAffected;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_MockTest_Delete
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            DELETE FROM dbo.MockTests WHERE Id = @Id;
            DECLARE @Affected INT = @@ROWCOUNT;
        COMMIT TRANSACTION;

        SELECT @Affected AS RowsAffected;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_MockTest_AddQuestion
    @MockTestId INT,
    @SectionName NVARCHAR(100),
    @QuestionText NVARCHAR(1000),
    @OptionA NVARCHAR(350),
    @OptionB NVARCHAR(350),
    @OptionC NVARCHAR(350),
    @OptionD NVARCHAR(350),
    @CorrectOption CHAR(1),
    @Explanation NVARCHAR(1000) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            INSERT INTO dbo.MockTestQuestions
                (MockTestId, SectionName, QuestionText, OptionA, OptionB, OptionC, OptionD, CorrectOption, Explanation)
            VALUES
                (@MockTestId, @SectionName, @QuestionText, @OptionA, @OptionB, @OptionC, @OptionD, @CorrectOption, @Explanation);

            DECLARE @NewId INT = CAST(SCOPE_IDENTITY() AS INT);
        COMMIT TRANSACTION;

        SELECT @NewId AS Id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_MockTest_UpdateQuestion
    @Id INT,
    @SectionName NVARCHAR(100),
    @QuestionText NVARCHAR(1000),
    @OptionA NVARCHAR(350),
    @OptionB NVARCHAR(350),
    @OptionC NVARCHAR(350),
    @OptionD NVARCHAR(350),
    @CorrectOption CHAR(1),
    @Explanation NVARCHAR(1000) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            UPDATE dbo.MockTestQuestions
            SET SectionName = @SectionName,
                QuestionText = @QuestionText,
                OptionA = @OptionA,
                OptionB = @OptionB,
                OptionC = @OptionC,
                OptionD = @OptionD,
                CorrectOption = @CorrectOption,
                Explanation = @Explanation
            WHERE Id = @Id;
            DECLARE @Affected INT = @@ROWCOUNT;
        COMMIT TRANSACTION;

        SELECT @Affected AS RowsAffected;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_MockTest_DeleteQuestion
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            DELETE FROM dbo.MockTestQuestions WHERE Id = @Id;
            DECLARE @Affected INT = @@ROWCOUNT;
        COMMIT TRANSACTION;

        SELECT @Affected AS RowsAffected;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_MockTest_RecordAttempt
    @UserId INT,
    @MockTestId INT,
    @TotalQuestions INT,
    @AttemptedCount INT,
    @CorrectCount INT,
    @WrongCount INT,
    @ScoreObtained DECIMAL(8,2),
    @MaxScore DECIMAL(8,2),
    @AccuracyPercent INT,
    @TimeTakenSeconds INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            INSERT INTO dbo.MockTestAttempts
                (UserId, MockTestId, TotalQuestions, AttemptedCount, CorrectCount, WrongCount, ScoreObtained, MaxScore, AccuracyPercent, TimeTakenSeconds)
            VALUES
                (@UserId, @MockTestId, @TotalQuestions, @AttemptedCount, @CorrectCount, @WrongCount, @ScoreObtained, @MaxScore, @AccuracyPercent, @TimeTakenSeconds);

            DECLARE @NewId INT = CAST(SCOPE_IDENTITY() AS INT);
        COMMIT TRANSACTION;

        SELECT @NewId AS Id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_MockTest_GetMyAttempts
    @UserId INT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT
            a.Id, a.UserId, a.MockTestId, m.Title AS MockTestTitle, m.ExamCategory,
            a.TotalQuestions, a.AttemptedCount, a.CorrectCount, a.WrongCount,
            a.ScoreObtained, a.MaxScore, a.AccuracyPercent, a.TimeTakenSeconds, a.SubmittedAt
        FROM dbo.MockTestAttempts a
        INNER JOIN dbo.MockTests m ON a.MockTestId = m.Id
        WHERE a.UserId = @UserId
        ORDER BY a.SubmittedAt DESC;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

-- ==================== 5. ORDERS, SUBSCRIPTIONS, ADMIN ANALYTICS ====================

CREATE OR ALTER PROCEDURE dbo.sp_Plan_GetAll
    @IncludeInactive BIT = 0
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT Id, PlanType, Name, Tagline, Price, OriginalPrice, DurationDays, Features,
               IncludesAllCourses, IncludesCertification, IncludesAllMockTests, IsPopular, IsActive
        FROM dbo.SubscriptionPlans
        WHERE (@IncludeInactive = 1 OR IsActive = 1)
        ORDER BY Id ASC;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Plan_GetById
    @PlanId INT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT Id, PlanType, Name, Tagline, Price, OriginalPrice, DurationDays, Features,
               IncludesAllCourses, IncludesCertification, IncludesAllMockTests, IsPopular, IsActive
        FROM dbo.SubscriptionPlans
        WHERE Id = @PlanId;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Plan_Update
    @Id INT,
    @Name NVARCHAR(120),
    @Tagline NVARCHAR(250),
    @Price DECIMAL(10,2),
    @OriginalPrice DECIMAL(10,2),
    @DurationDays INT,
    @Features NVARCHAR(MAX),
    @IsActive BIT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            UPDATE dbo.SubscriptionPlans
            SET Name = @Name,
                Tagline = @Tagline,
                Price = @Price,
                OriginalPrice = @OriginalPrice,
                DurationDays = @DurationDays,
                Features = @Features,
                IsActive = @IsActive
            WHERE Id = @Id;
            DECLARE @Affected INT = @@ROWCOUNT;
        COMMIT TRANSACTION;

        SELECT @Affected AS RowsAffected;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Subscription_GetActive
    @UserId INT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT TOP 1
            us.Id, us.UserId, us.PlanId, sp.PlanType, sp.Name AS PlanName,
            sp.IncludesAllCourses, sp.IncludesCertification, sp.IncludesAllMockTests,
            us.StartDate, us.EndDate, us.Status
        FROM dbo.UserSubscriptions us
        INNER JOIN dbo.SubscriptionPlans sp ON us.PlanId = sp.Id
        WHERE us.UserId = @UserId AND us.Status = 'Active' AND us.EndDate > GETUTCDATE()
        ORDER BY us.EndDate DESC;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Subscription_Activate
    @UserId INT,
    @PlanId INT,
    @DurationDays INT,
    @Price DECIMAL(10,2),
    @PaymentMethod NVARCHAR(40)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            UPDATE dbo.UserSubscriptions
            SET Status = 'Upgraded'
            WHERE UserId = @UserId AND Status = 'Active';

            DECLARE @EndDate DATETIME2 = DATEADD(DAY, @DurationDays, GETUTCDATE());

            INSERT INTO dbo.UserSubscriptions (UserId, PlanId, StartDate, EndDate, Status)
            VALUES (@UserId, @PlanId, GETUTCDATE(), @EndDate, 'Active');

            INSERT INTO dbo.Orders (UserId, ItemType, ItemId, Amount, PaymentMethod, Status)
            VALUES (@UserId, 'Subscription', @PlanId, @Price, @PaymentMethod, 'Paid');
        COMMIT TRANSACTION;

        EXEC dbo.sp_Subscription_GetActive @UserId = @UserId;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Order_HasPurchased
    @UserId INT,
    @ItemType NVARCHAR(40),
    @ItemId INT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT COUNT(*) AS PurchaseCount
        FROM dbo.Orders
        WHERE UserId = @UserId AND ItemType = @ItemType AND ItemId = @ItemId AND Status = 'Paid';
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Order_Record
    @UserId INT,
    @ItemType NVARCHAR(40),
    @ItemId INT,
    @Amount DECIMAL(10,2),
    @PaymentMethod NVARCHAR(40)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            INSERT INTO dbo.Orders (UserId, ItemType, ItemId, Amount, PaymentMethod, Status)
            VALUES (@UserId, @ItemType, @ItemId, @Amount, @PaymentMethod, 'Paid');
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Admin_GetStats
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT
            (SELECT COUNT(*) FROM dbo.Users WHERE Role = 'Student') AS TotalStudents,
            (SELECT COUNT(*) FROM dbo.Courses) AS TotalCourses,
            (SELECT COUNT(*) FROM dbo.MockTests) AS TotalMockTests,
            (SELECT COUNT(*) FROM dbo.UserSubscriptions WHERE Status = 'Active' AND EndDate > GETUTCDATE()) AS ActiveSubscriptions,
            ISNULL((SELECT SUM(Amount) FROM dbo.Orders WHERE Status = 'Paid'), 0) AS TotalRevenue;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Admin_GetStudentStatuses
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT
            u.Id,
            u.FullName,
            u.Email,
            u.XpPoints,
            u.CreatedAt,
            ISNULL((
                SELECT TOP 1 sp.Name
                FROM dbo.UserSubscriptions us
                INNER JOIN dbo.SubscriptionPlans sp ON us.PlanId = sp.Id
                WHERE us.UserId = u.Id AND us.Status = 'Active' AND us.EndDate > GETUTCDATE()
                ORDER BY us.EndDate DESC
            ), 'No Active Plan') AS ActivePlanName,
            ISNULL((
                SELECT TOP 1 sp.PlanType
                FROM dbo.UserSubscriptions us
                INNER JOIN dbo.SubscriptionPlans sp ON us.PlanId = sp.Id
                WHERE us.UserId = u.Id AND us.Status = 'Active' AND us.EndDate > GETUTCDATE()
                ORDER BY us.EndDate DESC
            ), 'None') AS ActivePlanType,
            (SELECT COUNT(*) FROM dbo.Enrollments e WHERE e.UserId = u.Id) AS EnrolledCoursesCount,
            ISNULL((SELECT AVG(e.ProgressPercent) FROM dbo.Enrollments e WHERE e.UserId = u.Id), 0) AS AvgCourseProgress,
            (SELECT COUNT(*) FROM dbo.MockTestAttempts m WHERE m.UserId = u.Id) AS MockTestsAttempted,
            ISNULL((SELECT AVG(m.AccuracyPercent) FROM dbo.MockTestAttempts m WHERE m.UserId = u.Id), 0) AS AvgMockAccuracy,
            (SELECT COUNT(*) FROM dbo.Certificates c WHERE c.UserId = u.Id) AS CertificatesEarned,
            ISNULL((SELECT SUM(o.Amount) FROM dbo.Orders o WHERE o.UserId = u.Id AND o.Status = 'Paid'), 0) AS TotalSpent
        FROM dbo.Users u
        WHERE u.Role = 'Student'
        ORDER BY u.CreatedAt DESC;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Admin_GetEnrollments
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT
            e.Id AS EnrollmentId,
            u.Id AS UserId,
            u.FullName AS StudentName,
            u.Email AS StudentEmail,
            c.Id AS CourseId,
            c.Title AS CourseTitle,
            c.Category AS ExamCategory,
            c.ContentType,
            e.ProgressPercent,
            ISNULL(e.IsActive, 1) AS IsActive,
            e.EnrolledAt
        FROM dbo.Enrollments e
        INNER JOIN dbo.Users u ON e.UserId = u.Id
        INNER JOIN dbo.Courses c ON e.CourseId = c.Id
        ORDER BY e.EnrolledAt DESC, e.Id DESC;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Admin_SetEnrollmentStatus
    @EnrollmentId INT,
    @IsActive BIT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            UPDATE dbo.Enrollments SET IsActive = @IsActive WHERE Id = @EnrollmentId;
            DECLARE @Affected INT = @@ROWCOUNT;
        COMMIT TRANSACTION;

        SELECT @Affected AS RowsAffected;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

-- ==================== 6. RAZORPAY PAYMENT SETTINGS ====================

CREATE OR ALTER PROCEDURE dbo.sp_PaymentSettings_GetRazorpay
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        IF NOT EXISTS (SELECT 1 FROM dbo.PaymentSettings WHERE Provider = 'Razorpay')
        BEGIN
            BEGIN TRANSACTION;
                INSERT INTO dbo.PaymentSettings (Provider, ApiBaseUrl, CheckoutScriptUrl, KeyId, KeySecret, Currency, IsEnabled)
                VALUES ('Razorpay', 'https://api.razorpay.com/v1', 'https://checkout.razorpay.com/v1/checkout.js', '', '', 'INR', 1);
            COMMIT TRANSACTION;
        END

        SELECT TOP 1 Id, Provider, ApiBaseUrl, CheckoutScriptUrl, KeyId, KeySecret, Currency, IsEnabled, UpdatedAt
        FROM dbo.PaymentSettings
        WHERE Provider = 'Razorpay';
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_PaymentSettings_UpdateRazorpay
    @ApiBaseUrl NVARCHAR(300),
    @CheckoutScriptUrl NVARCHAR(300),
    @KeyId NVARCHAR(200),
    @KeySecret NVARCHAR(200),
    @Currency NVARCHAR(10),
    @IsEnabled BIT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            IF NOT EXISTS (SELECT 1 FROM dbo.PaymentSettings WHERE Provider = 'Razorpay')
                INSERT INTO dbo.PaymentSettings (Provider, ApiBaseUrl, CheckoutScriptUrl, KeyId, KeySecret, Currency, IsEnabled)
                VALUES ('Razorpay', @ApiBaseUrl, @CheckoutScriptUrl, @KeyId, @KeySecret, @Currency, @IsEnabled);
            ELSE
                UPDATE dbo.PaymentSettings
                SET ApiBaseUrl = @ApiBaseUrl,
                    CheckoutScriptUrl = @CheckoutScriptUrl,
                    KeyId = @KeyId,
                    KeySecret = @KeySecret,
                    Currency = @Currency,
                    IsEnabled = @IsEnabled,
                    UpdatedAt = GETUTCDATE()
                WHERE Provider = 'Razorpay';
        COMMIT TRANSACTION;

        SELECT TOP 1 Id, Provider, ApiBaseUrl, CheckoutScriptUrl, KeyId, KeySecret, Currency, IsEnabled, UpdatedAt
        FROM dbo.PaymentSettings
        WHERE Provider = 'Razorpay';
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

-- ==================== 7. RBAC: ROLES, DYNAMIC MENUS & ACCESS CONTROL ====================

CREATE OR ALTER PROCEDURE dbo.sp_Role_GetAll
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT Id, Name, Description, CreatedAt
        FROM dbo.Roles
        ORDER BY Id ASC;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Role_Create
    @Name NVARCHAR(50),
    @Description NVARCHAR(250) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            IF EXISTS (SELECT 1 FROM dbo.Roles WHERE LOWER(Name) = LOWER(@Name))
                THROW 50010, 'Role already exists.', 1;

            INSERT INTO dbo.Roles (Name, Description) VALUES (@Name, @Description);
            DECLARE @NewId INT = CAST(SCOPE_IDENTITY() AS INT);
        COMMIT TRANSACTION;

        SELECT @NewId AS Id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_User_GetAll
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT Id, FullName, Email, Role, CreatedAt
        FROM dbo.Users
        ORDER BY Role ASC, FullName ASC;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Menu_GetAll
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT Id, Title, Path, Icon, ParentId, SortOrder, IsActive
        FROM dbo.Menus
        WHERE IsActive = 1
        ORDER BY ISNULL(ParentId, 0), SortOrder, Id;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Menu_Create
    @Title NVARCHAR(100),
    @Path NVARCHAR(200) = NULL,
    @Icon NVARCHAR(50) = 'Circle',
    @ParentId INT = NULL,
    @SortOrder INT = 1
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            INSERT INTO dbo.Menus (Title, Path, Icon, ParentId, SortOrder, IsActive)
            VALUES (@Title, @Path, @Icon, @ParentId, @SortOrder, 1);
            DECLARE @NewId INT = CAST(SCOPE_IDENTITY() AS INT);

            -- Automatically grant Admin access to newly added menus
            INSERT INTO dbo.RoleMenuAccess (RoleName, MenuId) VALUES ('Admin', @NewId);
        COMMIT TRANSACTION;

        SELECT @NewId AS Id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Menu_Delete
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            DELETE FROM dbo.Menus WHERE ParentId = @Id;
            DELETE FROM dbo.Menus WHERE Id = @Id;
            DECLARE @Affected INT = @@ROWCOUNT;
        COMMIT TRANSACTION;

        SELECT @Affected AS RowsAffected;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_Menu_GetForUser
    @UserId INT,
    @RoleName NVARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT m.Id, m.Title, m.Path, m.Icon, m.ParentId, m.SortOrder, m.IsActive
        FROM dbo.Menus m
        WHERE m.IsActive = 1
          AND (
              EXISTS (SELECT 1 FROM dbo.RoleMenuAccess rma WHERE rma.MenuId = m.Id AND LOWER(rma.RoleName) = LOWER(@RoleName))
              OR EXISTS (SELECT 1 FROM dbo.UserMenuAccess uma WHERE uma.MenuId = m.Id AND uma.UserId = @UserId AND uma.CanAccess = 1)
          )
          AND NOT EXISTS (SELECT 1 FROM dbo.UserMenuAccess uma2 WHERE uma2.MenuId = m.Id AND uma2.UserId = @UserId AND uma2.CanAccess = 0)
        ORDER BY ISNULL(m.ParentId, 0), m.SortOrder, m.Id;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_RoleMenuAccess_GetByRole
    @RoleName NVARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT MenuId FROM dbo.RoleMenuAccess WHERE LOWER(RoleName) = LOWER(@RoleName);
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_RoleMenuAccess_Save
    @RoleName NVARCHAR(50),
    @MenuIdsCsv NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            DELETE FROM dbo.RoleMenuAccess WHERE LOWER(RoleName) = LOWER(@RoleName);

            IF @MenuIdsCsv IS NOT NULL AND LEN(LTRIM(RTRIM(@MenuIdsCsv))) > 0
            BEGIN
                INSERT INTO dbo.RoleMenuAccess (RoleName, MenuId)
                SELECT DISTINCT @RoleName, CAST(LTRIM(RTRIM(value)) AS INT)
                FROM STRING_SPLIT(@MenuIdsCsv, ',')
                WHERE LTRIM(RTRIM(value)) <> '';
            END
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_UserMenuAccess_GetByUser
    @UserId INT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT MenuId FROM dbo.UserMenuAccess WHERE UserId = @UserId AND CanAccess = 1;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_UserMenuAccess_Save
    @UserId INT,
    @MenuIdsCsv NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            DELETE FROM dbo.UserMenuAccess WHERE UserId = @UserId;

            IF @MenuIdsCsv IS NOT NULL AND LEN(LTRIM(RTRIM(@MenuIdsCsv))) > 0
            BEGIN
                INSERT INTO dbo.UserMenuAccess (UserId, MenuId, CanAccess)
                SELECT DISTINCT @UserId, CAST(LTRIM(RTRIM(value)) AS INT), 1
                FROM STRING_SPLIT(@MenuIdsCsv, ',')
                WHERE LTRIM(RTRIM(value)) <> '';
            END
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO


-- ==================== 8. VIDEO STORAGE SETTINGS ====================

CREATE OR ALTER PROCEDURE dbo.sp_StorageSettings_Get
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        IF NOT EXISTS (SELECT 1 FROM dbo.StorageSettings)
        BEGIN
            BEGIN TRANSACTION;
                INSERT INTO dbo.StorageSettings (Provider, LocalRootPath, MaxUploadSizeMb, AllowedExtensions, IsActive)
                VALUES ('LocalDisk', 'App_Data/Videos', 500, '.mp4,.webm,.mov,.m4v', 1);
            COMMIT TRANSACTION;
        END

        SELECT TOP 1
            Id, Provider, LocalRootPath, EndpointUrl, BucketOrLibraryId, Region,
            AccessKey, SecretKey, CdnBaseUrl, MaxUploadSizeMb, AllowedExtensions, IsActive, UpdatedAt
        FROM dbo.StorageSettings
        ORDER BY Id ASC;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_StorageSettings_Update
    @Provider NVARCHAR(50),
    @LocalRootPath NVARCHAR(300),
    @EndpointUrl NVARCHAR(300),
    @BucketOrLibraryId NVARCHAR(200),
    @Region NVARCHAR(100),
    @AccessKey NVARCHAR(200),
    @SecretKey NVARCHAR(300),
    @CdnBaseUrl NVARCHAR(300),
    @MaxUploadSizeMb INT,
    @AllowedExtensions NVARCHAR(200),
    @IsActive BIT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            IF NOT EXISTS (SELECT 1 FROM dbo.StorageSettings)
            BEGIN
                INSERT INTO dbo.StorageSettings
                    (Provider, LocalRootPath, EndpointUrl, BucketOrLibraryId, Region, AccessKey, SecretKey, CdnBaseUrl, MaxUploadSizeMb, AllowedExtensions, IsActive)
                VALUES
                    (@Provider, @LocalRootPath, @EndpointUrl, @BucketOrLibraryId, @Region, @AccessKey, @SecretKey, @CdnBaseUrl, @MaxUploadSizeMb, @AllowedExtensions, @IsActive);
            END
            ELSE
            BEGIN
                UPDATE TOP (1) dbo.StorageSettings
                SET Provider = @Provider,
                    LocalRootPath = @LocalRootPath,
                    EndpointUrl = @EndpointUrl,
                    BucketOrLibraryId = @BucketOrLibraryId,
                    Region = @Region,
                    AccessKey = @AccessKey,
                    SecretKey = @SecretKey,
                    CdnBaseUrl = @CdnBaseUrl,
                    MaxUploadSizeMb = @MaxUploadSizeMb,
                    AllowedExtensions = @AllowedExtensions,
                    IsActive = @IsActive,
                    UpdatedAt = GETUTCDATE();
            END
        COMMIT TRANSACTION;

        SELECT TOP 1
            Id, Provider, LocalRootPath, EndpointUrl, BucketOrLibraryId, Region,
            AccessKey, SecretKey, CdnBaseUrl, MaxUploadSizeMb, AllowedExtensions, IsActive, UpdatedAt
        FROM dbo.StorageSettings
        ORDER BY Id ASC;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO


-- ==================== 9. BIOMETRIC ATTENDANCE & PAYROLL MANAGEMENT ====================

CREATE OR ALTER PROCEDURE dbo.sp_BiometricDevice_GetAll
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT Id, DeviceName, Brand, SerialNumber, ConnectionMode, IpAddress, Port,
               BranchLocation, ApiKey, IsActive, LastSyncAt, CreatedAt
        FROM dbo.BiometricDevices
        ORDER BY Id DESC;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_BiometricDevice_Save
    @Id INT = 0,
    @DeviceName NVARCHAR(120),
    @Brand NVARCHAR(60),
    @SerialNumber NVARCHAR(120),
    @ConnectionMode NVARCHAR(30),
    @IpAddress NVARCHAR(60) = NULL,
    @Port INT = 4370,
    @BranchLocation NVARCHAR(120) = NULL,
    @ApiKey NVARCHAR(120),
    @IsActive BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            IF @Id > 0 AND EXISTS (SELECT 1 FROM dbo.BiometricDevices WHERE Id = @Id)
            BEGIN
                UPDATE dbo.BiometricDevices
                SET DeviceName = @DeviceName,
                    Brand = @Brand,
                    SerialNumber = @SerialNumber,
                    ConnectionMode = @ConnectionMode,
                    IpAddress = @IpAddress,
                    Port = @Port,
                    BranchLocation = @BranchLocation,
                    ApiKey = @ApiKey,
                    IsActive = @IsActive
                WHERE Id = @Id;
            END
            ELSE
            BEGIN
                INSERT INTO dbo.BiometricDevices
                    (DeviceName, Brand, SerialNumber, ConnectionMode, IpAddress, Port, BranchLocation, ApiKey, IsActive)
                VALUES
                    (@DeviceName, @Brand, @SerialNumber, @ConnectionMode, @IpAddress, @Port, @BranchLocation, @ApiKey, @IsActive);
                SET @Id = CAST(SCOPE_IDENTITY() AS INT);
            END
        COMMIT TRANSACTION;

        SELECT Id, DeviceName, Brand, SerialNumber, ConnectionMode, IpAddress, Port,
               BranchLocation, ApiKey, IsActive, LastSyncAt, CreatedAt
        FROM dbo.BiometricDevices WHERE Id = @Id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_BiometricDevice_Delete
    @Id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            DELETE FROM dbo.BiometricDevices WHERE Id = @Id;
            DECLARE @Affected INT = @@ROWCOUNT;
        COMMIT TRANSACTION;
        SELECT @Affected AS RowsAffected;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_BiometricMap_GetAll
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT
            u.Id AS UserId,
            u.FullName,
            u.Email,
            u.Role,
            ISNULL(m.Id, 0) AS MapId,
            ISNULL(m.BiometricEnrollId, '') AS BiometricEnrollId,
            ISNULL(m.BaseMonthlySalary, 25000.00) AS BaseMonthlySalary,
            ISNULL(m.ShiftStart, '09:30') AS ShiftStart,
            ISNULL(m.ShiftEnd, '18:30') AS ShiftEnd,
            ISNULL(m.GraceMinutes, 15) AS GraceMinutes,
            ISNULL(m.IsActive, 1) AS IsActive
        FROM dbo.Users u
        LEFT JOIN dbo.EmployeeBiometricMap m ON m.UserId = u.Id
        WHERE u.Role <> 'Student'
        ORDER BY u.FullName ASC;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_BiometricMap_Save
    @UserId INT,
    @BiometricEnrollId NVARCHAR(60),
    @BaseMonthlySalary DECIMAL(12,2),
    @ShiftStart NVARCHAR(10),
    @ShiftEnd NVARCHAR(10),
    @GraceMinutes INT,
    @IsActive BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            IF EXISTS (SELECT 1 FROM dbo.EmployeeBiometricMap WHERE UserId = @UserId)
            BEGIN
                UPDATE dbo.EmployeeBiometricMap
                SET BiometricEnrollId = @BiometricEnrollId,
                    BaseMonthlySalary = @BaseMonthlySalary,
                    ShiftStart = @ShiftStart,
                    ShiftEnd = @ShiftEnd,
                    GraceMinutes = @GraceMinutes,
                    IsActive = @IsActive,
                    UpdatedAt = GETUTCDATE()
                WHERE UserId = @UserId;
            END
            ELSE
            BEGIN
                INSERT INTO dbo.EmployeeBiometricMap (UserId, BiometricEnrollId, BaseMonthlySalary, ShiftStart, ShiftEnd, GraceMinutes, IsActive)
                VALUES (@UserId, @BiometricEnrollId, @BaseMonthlySalary, @ShiftStart, @ShiftEnd, @GraceMinutes, @IsActive);
            END
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_AttendancePunch_Record
    @UserId INT,
    @DeviceId INT = NULL,
    @PunchTime DATETIME2 = NULL,
    @PunchType NVARCHAR(15) = 'IN',
    @VerifyMode NVARCHAR(30) = 'Fingerprint',
    @Source NVARCHAR(30) = 'Biometric'
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            DECLARE @ActualTime DATETIME2 = ISNULL(@PunchTime, GETUTCDATE());
            INSERT INTO dbo.AttendancePunches (UserId, DeviceId, PunchTime, PunchType, VerifyMode, Source)
            VALUES (@UserId, @DeviceId, @ActualTime, @PunchType, @VerifyMode, @Source);

            IF @DeviceId IS NOT NULL
                UPDATE dbo.BiometricDevices SET LastSyncAt = GETUTCDATE() WHERE Id = @DeviceId;

            DECLARE @NewId INT = CAST(SCOPE_IDENTITY() AS INT);
        COMMIT TRANSACTION;

        SELECT @NewId AS Id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_AttendancePunch_GetRecent
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT TOP 50
            p.Id, p.UserId, u.FullName, u.Role, p.DeviceId,
            ISNULL(d.DeviceName, 'Manual Entry') AS DeviceName,
            p.PunchTime, p.PunchType, p.VerifyMode, p.Source
        FROM dbo.AttendancePunches p
        INNER JOIN dbo.Users u ON p.UserId = u.Id
        LEFT JOIN dbo.BiometricDevices d ON p.DeviceId = d.Id
        ORDER BY p.PunchTime DESC;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_PayrollRun_GetByMonth
    @PayMonth NVARCHAR(7)
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT TOP 1 Id, PayMonth, Status, TotalEmployees, TotalNetPay,
               ApprovedBy, ApprovedAt, LockedBy, LockedAt, CreatedAt, UpdatedAt
        FROM dbo.PayrollRuns
        WHERE PayMonth = @PayMonth;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_PayrollRun_GetItems
    @PayrollRunId INT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT pi.Id, pi.PayrollRunId, pi.UserId, u.FullName, u.Email, u.Role,
               pi.WorkingDays, pi.PresentDays, pi.AbsentDays,
               pi.BaseSalary, pi.Allowances, pi.Deductions, pi.NetPay
        FROM dbo.PayrollItems pi
        INNER JOIN dbo.Users u ON pi.UserId = u.Id
        WHERE pi.PayrollRunId = @PayrollRunId
        ORDER BY u.FullName ASC;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_PayrollRun_Generate
    @PayMonth NVARCHAR(7),
    @PerformedBy NVARCHAR(150),
    @WorkingDays INT = 26
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            DECLARE @RunId INT;
            DECLARE @CurrentStatus NVARCHAR(20);
            SELECT TOP 1 @RunId = Id, @CurrentStatus = Status FROM dbo.PayrollRuns WHERE PayMonth = @PayMonth;

            IF @CurrentStatus = 'Locked'
                THROW 50020, 'Payroll for this month is LOCKED. Unlock it first with an audit reason before regenerating.', 1;

            IF @RunId IS NULL
            BEGIN
                INSERT INTO dbo.PayrollRuns (PayMonth, Status) VALUES (@PayMonth, 'Draft');
                SET @RunId = CAST(SCOPE_IDENTITY() AS INT);
            END
            ELSE
            BEGIN
                UPDATE dbo.PayrollRuns SET Status = 'Draft', UpdatedAt = GETUTCDATE() WHERE Id = @RunId;
                DELETE FROM dbo.PayrollItems WHERE PayrollRunId = @RunId;
            END

            -- Populate PayrollItems for all non-student staff/admin/instructors
            INSERT INTO dbo.PayrollItems (PayrollRunId, UserId, WorkingDays, PresentDays, AbsentDays, BaseSalary, Allowances, Deductions, NetPay)
            SELECT
                @RunId,
                u.Id,
                @WorkingDays,
                CASE
                    WHEN ISNULL(att.PunchDays, 0) = 0 THEN @WorkingDays
                    WHEN att.PunchDays > @WorkingDays THEN @WorkingDays
                    ELSE att.PunchDays
                END AS PresentDays,
                CASE
                    WHEN ISNULL(att.PunchDays, 0) = 0 THEN 0
                    WHEN att.PunchDays >= @WorkingDays THEN 0
                    ELSE @WorkingDays - att.PunchDays
                END AS AbsentDays,
                ISNULL(m.BaseMonthlySalary, 25000.00) AS BaseSalary,
                0.00 AS Allowances,
                CASE
                    WHEN ISNULL(att.PunchDays, 0) = 0 OR att.PunchDays >= @WorkingDays THEN 0.00
                    ELSE ROUND((ISNULL(m.BaseMonthlySalary, 25000.00) / @WorkingDays) * (@WorkingDays - att.PunchDays), 2)
                END AS Deductions,
                CASE
                    WHEN ISNULL(att.PunchDays, 0) = 0 OR att.PunchDays >= @WorkingDays THEN ISNULL(m.BaseMonthlySalary, 25000.00)
                    ELSE ROUND(ISNULL(m.BaseMonthlySalary, 25000.00) - ((ISNULL(m.BaseMonthlySalary, 25000.00) / @WorkingDays) * (@WorkingDays - att.PunchDays)), 2)
                END AS NetPay
            FROM dbo.Users u
            LEFT JOIN dbo.EmployeeBiometricMap m ON m.UserId = u.Id
            LEFT JOIN (
                SELECT UserId, COUNT(DISTINCT CAST(PunchTime AS DATE)) AS PunchDays
                FROM dbo.AttendancePunches
                WHERE FORMAT(PunchTime, 'yyyy-MM') = @PayMonth
                GROUP BY UserId
            ) att ON att.UserId = u.Id
            WHERE u.Role <> 'Student';

            UPDATE dbo.PayrollRuns
            SET TotalEmployees = (SELECT COUNT(*) FROM dbo.PayrollItems WHERE PayrollRunId = @RunId),
                TotalNetPay = ISNULL((SELECT SUM(NetPay) FROM dbo.PayrollItems WHERE PayrollRunId = @RunId), 0),
                UpdatedAt = GETUTCDATE()
            WHERE Id = @RunId;

            INSERT INTO dbo.PayrollAuditLogs (PayrollRunId, Action, PerformedBy, Reason)
            VALUES (@RunId, 'Generated', @PerformedBy, 'Generated/recalculated payroll for ' + @PayMonth);
        COMMIT TRANSACTION;

        SELECT @RunId AS Id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_PayrollItem_Update
    @ItemId INT,
    @PresentDays INT,
    @Allowances DECIMAL(12,2),
    @Deductions DECIMAL(12,2),
    @PerformedBy NVARCHAR(150)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            DECLARE @RunId INT, @Status NVARCHAR(20), @WorkingDays INT, @BaseSalary DECIMAL(12,2);
            SELECT @RunId = pi.PayrollRunId, @Status = r.Status, @WorkingDays = pi.WorkingDays, @BaseSalary = pi.BaseSalary
            FROM dbo.PayrollItems pi
            INNER JOIN dbo.PayrollRuns r ON r.Id = pi.PayrollRunId
            WHERE pi.Id = @ItemId;

            IF @RunId IS NULL THROW 50021, 'Payroll item not found.', 1;
            IF @Status = 'Locked' THROW 50022, 'Payroll is LOCKED. Unlock it first before editing.', 1;

            DECLARE @SafePresent INT = CASE WHEN @PresentDays < 0 THEN 0 WHEN @PresentDays > @WorkingDays THEN @WorkingDays ELSE @PresentDays END;
            DECLARE @Absent INT = @WorkingDays - @SafePresent;
            DECLARE @NetPay DECIMAL(12,2) = ROUND(@BaseSalary + @Allowances - @Deductions, 2);
            IF @NetPay < 0 SET @NetPay = 0;

            UPDATE dbo.PayrollItems
            SET PresentDays = @SafePresent,
                AbsentDays = @Absent,
                Allowances = @Allowances,
                Deductions = @Deductions,
                NetPay = @NetPay
            WHERE Id = @ItemId;

            UPDATE dbo.PayrollRuns
            SET TotalNetPay = ISNULL((SELECT SUM(NetPay) FROM dbo.PayrollItems WHERE PayrollRunId = @RunId), 0),
                UpdatedAt = GETUTCDATE()
            WHERE Id = @RunId;

            INSERT INTO dbo.PayrollAuditLogs (PayrollRunId, Action, PerformedBy, Reason)
            VALUES (@RunId, 'Updated', @PerformedBy, 'Adjusted allowances/deductions on item #' + CAST(@ItemId AS NVARCHAR(20)));
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_PayrollRun_SetStatus
    @PayrollRunId INT,
    @TargetStatus NVARCHAR(20),
    @PerformedBy NVARCHAR(150),
    @Reason NVARCHAR(500) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
            DECLARE @CurrentStatus NVARCHAR(20);
            SELECT @CurrentStatus = Status FROM dbo.PayrollRuns WHERE Id = @PayrollRunId;
            IF @CurrentStatus IS NULL THROW 50023, 'Payroll run not found.', 1;

            IF @TargetStatus = 'Approved'
            BEGIN
                IF @CurrentStatus = 'Locked' THROW 50024, 'Payroll is already locked. Unlock it first.', 1;
                UPDATE dbo.PayrollRuns
                SET Status = 'Approved', ApprovedBy = @PerformedBy, ApprovedAt = GETUTCDATE(), UpdatedAt = GETUTCDATE()
                WHERE Id = @PayrollRunId;

                INSERT INTO dbo.PayrollAuditLogs (PayrollRunId, Action, PerformedBy, Reason)
                VALUES (@PayrollRunId, 'Approved', @PerformedBy, ISNULL(NULLIF(@Reason, ''), 'Approved payroll for disbursement'));
            END
            ELSE IF @TargetStatus = 'Locked'
            BEGIN
                UPDATE dbo.PayrollRuns
                SET Status = 'Locked', LockedBy = @PerformedBy, LockedAt = GETUTCDATE(),
                    ApprovedBy = ISNULL(ApprovedBy, @PerformedBy), ApprovedAt = ISNULL(ApprovedAt, GETUTCDATE()),
                    UpdatedAt = GETUTCDATE()
                WHERE Id = @PayrollRunId;

                INSERT INTO dbo.PayrollAuditLogs (PayrollRunId, Action, PerformedBy, Reason)
                VALUES (@PayrollRunId, 'Locked', @PerformedBy, ISNULL(NULLIF(@Reason, ''), 'Locked payroll — frozen for payslips & bank payout'));
            END
            ELSE IF @TargetStatus = 'Draft'
            BEGIN
                IF @Reason IS NULL OR LEN(LTRIM(RTRIM(@Reason))) < 3
                    THROW 50025, 'An unlock reason is required to unlock a payroll.', 1;

                UPDATE dbo.PayrollRuns
                SET Status = 'Draft', LockedBy = NULL, LockedAt = NULL, UpdatedAt = GETUTCDATE()
                WHERE Id = @PayrollRunId;

                INSERT INTO dbo.PayrollAuditLogs (PayrollRunId, Action, PerformedBy, Reason)
                VALUES (@PayrollRunId, 'Unlocked', @PerformedBy, @Reason);
            END
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

CREATE OR ALTER PROCEDURE dbo.sp_PayrollAudit_GetByRun
    @PayrollRunId INT
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        SELECT Id, PayrollRunId, Action, PerformedBy, Reason, CreatedAt
        FROM dbo.PayrollAuditLogs
        WHERE PayrollRunId = @PayrollRunId
        ORDER BY CreatedAt DESC, Id DESC;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH
END
GO
