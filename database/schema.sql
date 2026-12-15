-- SkillSpark Learning & Certification Platform - SQL Server Schema
-- Uses Dapper ORM (raw parameterized SQL, no Entity Framework / LINQ)

IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = N'SkillSparkDb')
BEGIN
    CREATE DATABASE [SkillSparkDb];
END
GO

USE [SkillSparkDb];
GO

IF OBJECT_ID('dbo.Users', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Users (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        FullName NVARCHAR(150) NOT NULL,
        Email NVARCHAR(200) NOT NULL UNIQUE,
        PasswordHash NVARCHAR(255) NOT NULL,
        Role NVARCHAR(30) NOT NULL DEFAULT 'Student', -- 'Student', 'Instructor', 'Admin'
        Bio NVARCHAR(500) NULL,
        AvatarUrl NVARCHAR(500) NULL,
        XpPoints INT NOT NULL DEFAULT 0,
        StreakDays INT NOT NULL DEFAULT 1,
        CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE()
    );
END
GO

IF OBJECT_ID('dbo.Courses', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Courses (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        InstructorId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(Id),
        Title NVARCHAR(200) NOT NULL,
        Subtitle NVARCHAR(350) NOT NULL,
        Description NVARCHAR(MAX) NOT NULL,
        Category NVARCHAR(100) NOT NULL,
        Level NVARCHAR(50) NOT NULL DEFAULT 'All Levels', -- Beginner, Intermediate, Advanced, All Levels
        Language NVARCHAR(50) NOT NULL DEFAULT 'English',
        Price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        OriginalPrice DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        ThumbnailUrl NVARCHAR(500) NULL,
        PreviewVideoUrl NVARCHAR(500) NULL,
        WhatYouWillLearn NVARCHAR(MAX) NULL, -- Pipe-separated bullet points
        IsBestseller BIT NOT NULL DEFAULT 0,
        TotalDurationMinutes INT NOT NULL DEFAULT 0,
        CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE()
    );
END
GO

IF OBJECT_ID('dbo.CourseSections', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.CourseSections (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        CourseId INT NOT NULL FOREIGN KEY REFERENCES dbo.Courses(Id) ON DELETE CASCADE,
        Title NVARCHAR(200) NOT NULL,
        SortOrder INT NOT NULL DEFAULT 1
    );
END
GO

IF OBJECT_ID('dbo.Lessons', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Lessons (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        SectionId INT NOT NULL FOREIGN KEY REFERENCES dbo.CourseSections(Id) ON DELETE CASCADE,
        Title NVARCHAR(200) NOT NULL,
        Description NVARCHAR(MAX) NULL,
        VideoStorageType NVARCHAR(30) NOT NULL DEFAULT 'Local', -- 'Local', 'External', 'Cloud'
        VideoFileName NVARCHAR(300) NULL, -- Relative path inside VideoStorage root
        VideoUrl NVARCHAR(500) NULL,      -- Stream URL or external MP4 URL
        DurationSeconds INT NOT NULL DEFAULT 0,
        IsFreePreview BIT NOT NULL DEFAULT 0,
        SortOrder INT NOT NULL DEFAULT 1
    );
END
GO

IF OBJECT_ID('dbo.Enrollments', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Enrollments (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        UserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(Id),
        CourseId INT NOT NULL FOREIGN KEY REFERENCES dbo.Courses(Id) ON DELETE CASCADE,
        EnrolledAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
        ProgressPercent INT NOT NULL DEFAULT 0,
        CompletedAt DATETIME2 NULL,
        CONSTRAINT UQ_Enrollments_User_Course UNIQUE (UserId, CourseId)
    );
END
GO

IF OBJECT_ID('dbo.LessonProgress', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.LessonProgress (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        UserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(Id),
        LessonId INT NOT NULL FOREIGN KEY REFERENCES dbo.Lessons(Id) ON DELETE CASCADE,
        IsCompleted BIT NOT NULL DEFAULT 0,
        WatchedSeconds INT NOT NULL DEFAULT 0,
        CompletedAt DATETIME2 NULL,
        CONSTRAINT UQ_LessonProgress_User_Lesson UNIQUE (UserId, LessonId)
    );
END
GO

IF OBJECT_ID('dbo.Quizzes', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Quizzes (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        CourseId INT NOT NULL FOREIGN KEY REFERENCES dbo.Courses(Id) ON DELETE CASCADE,
        Title NVARCHAR(200) NOT NULL,
        PassingScorePercent INT NOT NULL DEFAULT 70
    );
END
GO

IF OBJECT_ID('dbo.QuizQuestions', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.QuizQuestions (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        QuizId INT NOT NULL FOREIGN KEY REFERENCES dbo.Quizzes(Id) ON DELETE CASCADE,
        QuestionText NVARCHAR(500) NOT NULL,
        OptionA NVARCHAR(300) NOT NULL,
        OptionB NVARCHAR(300) NOT NULL,
        OptionC NVARCHAR(300) NOT NULL,
        OptionD NVARCHAR(300) NOT NULL,
        CorrectOption CHAR(1) NOT NULL -- 'A', 'B', 'C', 'D'
    );
END
GO

IF OBJECT_ID('dbo.QuizAttempts', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.QuizAttempts (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        UserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(Id),
        QuizId INT NOT NULL FOREIGN KEY REFERENCES dbo.Quizzes(Id) ON DELETE CASCADE,
        ScorePercent INT NOT NULL,
        Passed BIT NOT NULL,
        AttemptedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE()
    );
END
GO

IF OBJECT_ID('dbo.Certificates', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Certificates (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        UserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(Id),
        CourseId INT NOT NULL FOREIGN KEY REFERENCES dbo.Courses(Id) ON DELETE CASCADE,
        CertificateCode NVARCHAR(50) NOT NULL UNIQUE,
        ScorePercent INT NOT NULL DEFAULT 100,
        IssuedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
        CONSTRAINT UQ_Certificates_User_Course UNIQUE (UserId, CourseId)
    );
END
GO

IF OBJECT_ID('dbo.Reviews', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Reviews (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        UserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(Id),
        CourseId INT NOT NULL FOREIGN KEY REFERENCES dbo.Courses(Id) ON DELETE CASCADE,
        Rating INT NOT NULL CHECK (Rating >= 1 AND Rating <= 5),
        Comment NVARCHAR(1000) NULL,
        CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
        CONSTRAINT UQ_Reviews_User_Course UNIQUE (UserId, CourseId)
    );
END
GO

-- Competitive Exam Mock Tests & Subscription Passes

IF OBJECT_ID('dbo.MockTests', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.MockTests (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        Title NVARCHAR(200) NOT NULL,
        ExamCategory NVARCHAR(80) NOT NULL, -- SSC-CGL, SBI PO, IBPS PO, RRB NTPC, UPSC
        Description NVARCHAR(1000) NOT NULL,
        Difficulty NVARCHAR(40) NOT NULL DEFAULT 'Moderate',
        DurationMinutes INT NOT NULL DEFAULT 30,
        MarksPerQuestion DECIMAL(5,2) NOT NULL DEFAULT 2.00,
        NegativeMarks DECIMAL(5,2) NOT NULL DEFAULT 0.50,
        Price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        IsFree BIT NOT NULL DEFAULT 0,
        CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE()
    );
END
GO

IF OBJECT_ID('dbo.MockTestQuestions', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.MockTestQuestions (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        MockTestId INT NOT NULL FOREIGN KEY REFERENCES dbo.MockTests(Id) ON DELETE CASCADE,
        SectionName NVARCHAR(100) NOT NULL DEFAULT 'General',
        QuestionText NVARCHAR(1000) NOT NULL,
        OptionA NVARCHAR(350) NOT NULL,
        OptionB NVARCHAR(350) NOT NULL,
        OptionC NVARCHAR(350) NOT NULL,
        OptionD NVARCHAR(350) NOT NULL,
        CorrectOption CHAR(1) NOT NULL,
        Explanation NVARCHAR(1000) NULL
    );
END
GO

IF OBJECT_ID('dbo.MockTestAttempts', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.MockTestAttempts (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        UserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(Id),
        MockTestId INT NOT NULL FOREIGN KEY REFERENCES dbo.MockTests(Id) ON DELETE CASCADE,
        TotalQuestions INT NOT NULL,
        AttemptedCount INT NOT NULL,
        CorrectCount INT NOT NULL,
        WrongCount INT NOT NULL,
        ScoreObtained DECIMAL(8,2) NOT NULL,
        MaxScore DECIMAL(8,2) NOT NULL,
        AccuracyPercent INT NOT NULL,
        TimeTakenSeconds INT NOT NULL DEFAULT 0,
        SubmittedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE()
    );
END
GO

IF OBJECT_ID('dbo.SubscriptionPlans', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.SubscriptionPlans (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        Name NVARCHAR(120) NOT NULL,
        Tagline NVARCHAR(250) NOT NULL,
        Price DECIMAL(10,2) NOT NULL,
        OriginalPrice DECIMAL(10,2) NOT NULL,
        DurationDays INT NOT NULL,
        Features NVARCHAR(MAX) NOT NULL,
        IncludesAllCourses BIT NOT NULL DEFAULT 1,
        IncludesAllMockTests BIT NOT NULL DEFAULT 1,
        IsPopular BIT NOT NULL DEFAULT 0
    );
END
GO

IF OBJECT_ID('dbo.UserSubscriptions', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.UserSubscriptions (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        UserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(Id),
        PlanId INT NOT NULL FOREIGN KEY REFERENCES dbo.SubscriptionPlans(Id),
        StartDate DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
        EndDate DATETIME2 NOT NULL,
        Status NVARCHAR(30) NOT NULL DEFAULT 'Active'
    );
END
GO

IF OBJECT_ID('dbo.Orders', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Orders (
        Id INT IDENTITY(1,1) PRIMARY KEY,
        UserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(Id),
        ItemType NVARCHAR(40) NOT NULL, -- 'Subscription', 'Course', 'MockTest'
        ItemId INT NOT NULL,
        Amount DECIMAL(10,2) NOT NULL,
        PaymentMethod NVARCHAR(40) NOT NULL DEFAULT 'UPI',
        Status NVARCHAR(30) NOT NULL DEFAULT 'Paid',
        CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE()
    );
END
GO
