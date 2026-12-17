using System.Text.RegularExpressions;
using Dapper;

namespace SkillSpark.Api.Data;

public class DatabaseInitializer
{
    private readonly IDbConnectionFactory _db;
    private readonly ILogger<DatabaseInitializer> _logger;
    private readonly IWebHostEnvironment _env;
    private readonly IConfiguration _config;

    public DatabaseInitializer(IDbConnectionFactory db, ILogger<DatabaseInitializer> logger, IWebHostEnvironment env, IConfiguration config)
    {
        _db = db;
        _logger = logger;
        _env = env;
        _config = config;
    }

    public async Task InitializeAsync()
    {
        // Only auto-create database on LocalDB; hosted SQL Server (MonsterASP.NET / Azure SQL) provides a pre-created DB.
        var defaultConn = _config.GetConnectionString("DefaultConnection") ?? string.Empty;
        if (defaultConn.Contains("(localdb)", StringComparison.OrdinalIgnoreCase))
        {
            using var masterConn = _db.CreateMasterConnection();
            await masterConn.ExecuteAsync(@"
                IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = N'SkillSparkDb')
                BEGIN
                    CREATE DATABASE [SkillSparkDb];
                END");
        }

        using var conn = _db.CreateConnection();
        await conn.ExecuteAsync(@"
            IF OBJECT_ID('dbo.Users', 'U') IS NULL
            CREATE TABLE dbo.Users (
                Id INT IDENTITY(1,1) PRIMARY KEY,
                FullName NVARCHAR(150) NOT NULL,
                Email NVARCHAR(200) NOT NULL UNIQUE,
                PasswordHash NVARCHAR(255) NOT NULL,
                Role NVARCHAR(30) NOT NULL DEFAULT 'Student',
                Bio NVARCHAR(500) NULL,
                AvatarUrl NVARCHAR(500) NULL,
                XpPoints INT NOT NULL DEFAULT 0,
                StreakDays INT NOT NULL DEFAULT 1,
                CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE()
            );

            IF OBJECT_ID('dbo.Courses', 'U') IS NULL
            CREATE TABLE dbo.Courses (
                Id INT IDENTITY(1,1) PRIMARY KEY,
                InstructorId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(Id),
                Title NVARCHAR(200) NOT NULL,
                Subtitle NVARCHAR(350) NOT NULL,
                Description NVARCHAR(MAX) NOT NULL,
                Category NVARCHAR(100) NOT NULL,
                ContentType NVARCHAR(40) NOT NULL DEFAULT 'OnlyCourse',
                Level NVARCHAR(50) NOT NULL DEFAULT 'All Levels',
                Language NVARCHAR(50) NOT NULL DEFAULT 'English',
                Price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
                OriginalPrice DECIMAL(10,2) NOT NULL DEFAULT 0.00,
                ThumbnailUrl NVARCHAR(500) NULL,
                PreviewVideoUrl NVARCHAR(500) NULL,
                WhatYouWillLearn NVARCHAR(MAX) NULL,
                IsBestseller BIT NOT NULL DEFAULT 0,
                TotalDurationMinutes INT NOT NULL DEFAULT 0,
                CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE()
            );

            IF OBJECT_ID('dbo.CourseSections', 'U') IS NULL
            CREATE TABLE dbo.CourseSections (
                Id INT IDENTITY(1,1) PRIMARY KEY,
                CourseId INT NOT NULL FOREIGN KEY REFERENCES dbo.Courses(Id) ON DELETE CASCADE,
                Title NVARCHAR(200) NOT NULL,
                SortOrder INT NOT NULL DEFAULT 1
            );

            IF OBJECT_ID('dbo.Lessons', 'U') IS NULL
            CREATE TABLE dbo.Lessons (
                Id INT IDENTITY(1,1) PRIMARY KEY,
                SectionId INT NOT NULL FOREIGN KEY REFERENCES dbo.CourseSections(Id) ON DELETE CASCADE,
                Title NVARCHAR(200) NOT NULL,
                Description NVARCHAR(MAX) NULL,
                VideoStorageType NVARCHAR(30) NOT NULL DEFAULT 'Local',
                VideoFileName NVARCHAR(300) NULL,
                VideoUrl NVARCHAR(500) NULL,
                DurationSeconds INT NOT NULL DEFAULT 0,
                IsFreePreview BIT NOT NULL DEFAULT 0,
                SortOrder INT NOT NULL DEFAULT 1
            );

            IF OBJECT_ID('dbo.Enrollments', 'U') IS NULL
            CREATE TABLE dbo.Enrollments (
                Id INT IDENTITY(1,1) PRIMARY KEY,
                UserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(Id),
                CourseId INT NOT NULL FOREIGN KEY REFERENCES dbo.Courses(Id) ON DELETE CASCADE,
                EnrolledAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
                ProgressPercent INT NOT NULL DEFAULT 0,
                IsActive BIT NOT NULL DEFAULT 1,
                CompletedAt DATETIME2 NULL,
                CONSTRAINT UQ_Enrollments_User_Course UNIQUE (UserId, CourseId)
            );

            IF OBJECT_ID('dbo.LessonProgress', 'U') IS NULL
            CREATE TABLE dbo.LessonProgress (
                Id INT IDENTITY(1,1) PRIMARY KEY,
                UserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(Id),
                LessonId INT NOT NULL FOREIGN KEY REFERENCES dbo.Lessons(Id) ON DELETE CASCADE,
                IsCompleted BIT NOT NULL DEFAULT 0,
                WatchedSeconds INT NOT NULL DEFAULT 0,
                CompletedAt DATETIME2 NULL,
                CONSTRAINT UQ_LessonProgress_User_Lesson UNIQUE (UserId, LessonId)
            );

            IF OBJECT_ID('dbo.Quizzes', 'U') IS NULL
            CREATE TABLE dbo.Quizzes (
                Id INT IDENTITY(1,1) PRIMARY KEY,
                CourseId INT NOT NULL FOREIGN KEY REFERENCES dbo.Courses(Id) ON DELETE CASCADE,
                Title NVARCHAR(200) NOT NULL,
                PassingScorePercent INT NOT NULL DEFAULT 70,
                DurationMinutes INT NOT NULL DEFAULT 30,
                MarksPerQuestion DECIMAL(5,2) NOT NULL DEFAULT 2.00,
                NegativeMarks DECIMAL(5,2) NOT NULL DEFAULT 0.50
            );

            IF OBJECT_ID('dbo.QuizQuestions', 'U') IS NULL
            CREATE TABLE dbo.QuizQuestions (
                Id INT IDENTITY(1,1) PRIMARY KEY,
                QuizId INT NOT NULL FOREIGN KEY REFERENCES dbo.Quizzes(Id) ON DELETE CASCADE,
                QuestionText NVARCHAR(500) NOT NULL,
                OptionA NVARCHAR(300) NOT NULL,
                OptionB NVARCHAR(300) NOT NULL,
                OptionC NVARCHAR(300) NOT NULL,
                OptionD NVARCHAR(300) NOT NULL,
                CorrectOption CHAR(1) NOT NULL
            );

            IF OBJECT_ID('dbo.QuizAttempts', 'U') IS NULL
            CREATE TABLE dbo.QuizAttempts (
                Id INT IDENTITY(1,1) PRIMARY KEY,
                UserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(Id),
                QuizId INT NOT NULL FOREIGN KEY REFERENCES dbo.Quizzes(Id) ON DELETE CASCADE,
                ScorePercent INT NOT NULL,
                Passed BIT NOT NULL,
                AttemptedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE()
            );

            IF OBJECT_ID('dbo.Certificates', 'U') IS NULL
            CREATE TABLE dbo.Certificates (
                Id INT IDENTITY(1,1) PRIMARY KEY,
                UserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(Id),
                CourseId INT NOT NULL FOREIGN KEY REFERENCES dbo.Courses(Id) ON DELETE CASCADE,
                CertificateCode NVARCHAR(50) NOT NULL UNIQUE,
                ScorePercent INT NOT NULL DEFAULT 100,
                IssuedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
                CONSTRAINT UQ_Certificates_User_Course UNIQUE (UserId, CourseId)
            );

            IF OBJECT_ID('dbo.Reviews', 'U') IS NULL
            CREATE TABLE dbo.Reviews (
                Id INT IDENTITY(1,1) PRIMARY KEY,
                UserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(Id),
                CourseId INT NOT NULL FOREIGN KEY REFERENCES dbo.Courses(Id) ON DELETE CASCADE,
                Rating INT NOT NULL CHECK (Rating >= 1 AND Rating <= 5),
                Comment NVARCHAR(1000) NULL,
                CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
                CONSTRAINT UQ_Reviews_User_Course UNIQUE (UserId, CourseId)
            );

            IF OBJECT_ID('dbo.MockTests', 'U') IS NULL
            CREATE TABLE dbo.MockTests (
                Id INT IDENTITY(1,1) PRIMARY KEY,
                Title NVARCHAR(200) NOT NULL,
                ExamCategory NVARCHAR(80) NOT NULL,
                Description NVARCHAR(1000) NOT NULL,
                Difficulty NVARCHAR(40) NOT NULL DEFAULT 'Moderate',
                DurationMinutes INT NOT NULL DEFAULT 30,
                MarksPerQuestion DECIMAL(5,2) NOT NULL DEFAULT 2.00,
                NegativeMarks DECIMAL(5,2) NOT NULL DEFAULT 0.50,
                Price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
                IsFree BIT NOT NULL DEFAULT 0,
                CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE()
            );

            IF OBJECT_ID('dbo.MockTestQuestions', 'U') IS NULL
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

            IF OBJECT_ID('dbo.MockTestAttempts', 'U') IS NULL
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

            IF OBJECT_ID('dbo.SubscriptionPlans', 'U') IS NULL
            CREATE TABLE dbo.SubscriptionPlans (
                Id INT IDENTITY(1,1) PRIMARY KEY,
                PlanType NVARCHAR(50) NOT NULL DEFAULT 'OnlyCourse',
                Name NVARCHAR(120) NOT NULL,
                Tagline NVARCHAR(250) NOT NULL,
                Price DECIMAL(10,2) NOT NULL,
                OriginalPrice DECIMAL(10,2) NOT NULL,
                DurationDays INT NOT NULL,
                Features NVARCHAR(MAX) NOT NULL,
                IncludesAllCourses BIT NOT NULL DEFAULT 1,
                IncludesCertification BIT NOT NULL DEFAULT 0,
                IncludesAllMockTests BIT NOT NULL DEFAULT 1,
                IsPopular BIT NOT NULL DEFAULT 0,
                IsActive BIT NOT NULL DEFAULT 1
            );

            IF OBJECT_ID('dbo.UserSubscriptions', 'U') IS NULL
            CREATE TABLE dbo.UserSubscriptions (
                Id INT IDENTITY(1,1) PRIMARY KEY,
                UserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(Id),
                PlanId INT NOT NULL FOREIGN KEY REFERENCES dbo.SubscriptionPlans(Id),
                StartDate DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
                EndDate DATETIME2 NOT NULL,
                Status NVARCHAR(30) NOT NULL DEFAULT 'Active'
            );

            IF OBJECT_ID('dbo.Orders', 'U') IS NULL
            CREATE TABLE dbo.Orders (
                Id INT IDENTITY(1,1) PRIMARY KEY,
                UserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(Id),
                ItemType NVARCHAR(40) NOT NULL,
                ItemId INT NOT NULL,
                Amount DECIMAL(10,2) NOT NULL,
                PaymentMethod NVARCHAR(40) NOT NULL DEFAULT 'Razorpay',
                Status NVARCHAR(30) NOT NULL DEFAULT 'Paid',
                CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE()
            );
        ");

        // Ensure Quizzes has DurationMinutes, MarksPerQuestion, NegativeMarks, Instructions columns
        await conn.ExecuteAsync(@"
            IF COL_LENGTH('dbo.Quizzes', 'DurationMinutes') IS NULL
                ALTER TABLE dbo.Quizzes ADD DurationMinutes INT NOT NULL DEFAULT 30;
            IF COL_LENGTH('dbo.Quizzes', 'MarksPerQuestion') IS NULL
                ALTER TABLE dbo.Quizzes ADD MarksPerQuestion DECIMAL(5,2) NOT NULL DEFAULT 2.00;
            IF COL_LENGTH('dbo.Quizzes', 'NegativeMarks') IS NULL
                ALTER TABLE dbo.Quizzes ADD NegativeMarks DECIMAL(5,2) NOT NULL DEFAULT 0.50;
            IF COL_LENGTH('dbo.Quizzes', 'Instructions') IS NULL
                ALTER TABLE dbo.Quizzes ADD Instructions NVARCHAR(MAX) NULL;
            IF COL_LENGTH('dbo.MockTests', 'Instructions') IS NULL
                ALTER TABLE dbo.MockTests ADD Instructions NVARCHAR(MAX) NULL;");

        // Ensure PaymentSettings table exists (first-time creation also performs one-time cleanup of old demo seed data)
        var paymentTableExists = await conn.ExecuteScalarAsync<int>(
            "SELECT CASE WHEN OBJECT_ID('dbo.PaymentSettings', 'U') IS NOT NULL THEN 1 ELSE 0 END;");

        if (paymentTableExists == 0)
        {
            await conn.ExecuteAsync(@"
                CREATE TABLE dbo.PaymentSettings (
                    Id INT IDENTITY(1,1) PRIMARY KEY,
                    Provider NVARCHAR(50) NOT NULL DEFAULT 'Razorpay',
                    ApiBaseUrl NVARCHAR(300) NOT NULL DEFAULT 'https://api.razorpay.com/v1',
                    CheckoutScriptUrl NVARCHAR(300) NOT NULL DEFAULT 'https://checkout.razorpay.com/v1/checkout.js',
                    KeyId NVARCHAR(200) NOT NULL DEFAULT '',
                    KeySecret NVARCHAR(200) NOT NULL DEFAULT '',
                    Currency NVARCHAR(10) NOT NULL DEFAULT 'INR',
                    IsEnabled BIT NOT NULL DEFAULT 1,
                    UpdatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE()
                );

                INSERT INTO dbo.PaymentSettings (Provider, ApiBaseUrl, CheckoutScriptUrl, KeyId, KeySecret, Currency, IsEnabled)
                VALUES ('Razorpay', 'https://api.razorpay.com/v1', 'https://checkout.razorpay.com/v1/checkout.js', '', '', 'INR', 1);

                -- One-time cleanup: remove all old seeded demo data so Admin starts with a clean production database
                DELETE FROM dbo.Orders;
                DELETE FROM dbo.UserSubscriptions;
                DELETE FROM dbo.SubscriptionPlans;
                DELETE FROM dbo.MockTestAttempts;
                DELETE FROM dbo.MockTestQuestions;
                DELETE FROM dbo.MockTests;
                DELETE FROM dbo.Certificates;
                DELETE FROM dbo.Reviews;
                DELETE FROM dbo.LessonProgress;
                DELETE FROM dbo.Enrollments;
                DELETE FROM dbo.QuizAttempts;
                DELETE FROM dbo.QuizQuestions;
                DELETE FROM dbo.Quizzes;
                DELETE FROM dbo.Lessons;
                DELETE FROM dbo.CourseSections;
                DELETE FROM dbo.Courses;
                DELETE FROM dbo.Users WHERE Email <> 'admin@skillspark.dev';
            ");
        }

        // Ensure ONLY the single Admin account exists with credentials: admin / adminz@123
        var adminHash = BCrypt.Net.BCrypt.HashPassword("adminz@123");
        var existingAdmin = await conn.QuerySingleOrDefaultAsync<int?>(
            "SELECT TOP 1 Id FROM dbo.Users WHERE Role = 'Admin' OR LOWER(Email) IN ('admin', 'admin@skillspark.dev');");

        if (!existingAdmin.HasValue)
        {
            await conn.ExecuteAsync(@"
                INSERT INTO dbo.Users (FullName, Email, PasswordHash, Role, Bio, XpPoints, StreakDays)
                VALUES ('Platform Admin', 'admin', @Hash, 'Admin', 'Primary Administrator', 0, 1);",
                new { Hash = adminHash });
        }
        else
        {
            await conn.ExecuteAsync(
                "UPDATE dbo.Users SET Email = 'admin', PasswordHash = @Hash, Role = 'Admin', FullName = 'Platform Admin' WHERE Id = @Id;",
                new { Hash = adminHash, Id = existingAdmin.Value });
        }

        // Ensure RBAC Tables (Roles, Menus, RoleMenuAccess, UserMenuAccess) exist and seed default Admin menu tree
        await conn.ExecuteAsync(@"
            IF OBJECT_ID('dbo.Roles', 'U') IS NULL
            CREATE TABLE dbo.Roles (
                Id INT IDENTITY(1,1) PRIMARY KEY,
                Name NVARCHAR(50) NOT NULL UNIQUE,
                Description NVARCHAR(250) NULL,
                CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE()
            );

            IF OBJECT_ID('dbo.Menus', 'U') IS NULL
            CREATE TABLE dbo.Menus (
                Id INT IDENTITY(1,1) PRIMARY KEY,
                Title NVARCHAR(100) NOT NULL,
                Path NVARCHAR(200) NULL,
                Icon NVARCHAR(50) NOT NULL DEFAULT 'Circle',
                ParentId INT NULL FOREIGN KEY REFERENCES dbo.Menus(Id),
                SortOrder INT NOT NULL DEFAULT 1,
                IsActive BIT NOT NULL DEFAULT 1
            );

            IF OBJECT_ID('dbo.RoleMenuAccess', 'U') IS NULL
            CREATE TABLE dbo.RoleMenuAccess (
                Id INT IDENTITY(1,1) PRIMARY KEY,
                RoleName NVARCHAR(50) NOT NULL,
                MenuId INT NOT NULL FOREIGN KEY REFERENCES dbo.Menus(Id) ON DELETE CASCADE,
                CONSTRAINT UQ_RoleMenuAccess UNIQUE (RoleName, MenuId)
            );

            IF OBJECT_ID('dbo.UserMenuAccess', 'U') IS NULL
            CREATE TABLE dbo.UserMenuAccess (
                Id INT IDENTITY(1,1) PRIMARY KEY,
                UserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(Id) ON DELETE CASCADE,
                MenuId INT NOT NULL FOREIGN KEY REFERENCES dbo.Menus(Id) ON DELETE CASCADE,
                CanAccess BIT NOT NULL DEFAULT 1,
                CONSTRAINT UQ_UserMenuAccess UNIQUE (UserId, MenuId)
            );");

        // Seed default Roles if empty
        var roleCount = await conn.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM dbo.Roles;");
        if (roleCount == 0)
        {
            await conn.ExecuteAsync(@"
                INSERT INTO dbo.Roles (Name, Description) VALUES
                ('Admin', 'Full platform administrator'),
                ('Instructor', 'Course & mock test creator'),
                ('Staff', 'Student enrollment & support staff'),
                ('Student', 'Registered learner');");
        }

        // Seed default hierarchical Admin Sidebar Menus + Submenus if empty
        var menuCount = await conn.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM dbo.Menus;");
        if (menuCount == 0)
        {
            await conn.ExecuteAsync(@"
                -- Top-level Dashboard
                INSERT INTO dbo.Menus (Title, Path, Icon, ParentId, SortOrder) VALUES ('Dashboard', '/admin?tab=dashboard', 'LayoutDashboard', NULL, 1);

                -- Parent: Courses
                INSERT INTO dbo.Menus (Title, Path, Icon, ParentId, SortOrder) VALUES ('Courses', NULL, 'BookOpen', NULL, 2);
                DECLARE @CoursesId INT = SCOPE_IDENTITY();
                INSERT INTO dbo.Menus (Title, Path, Icon, ParentId, SortOrder) VALUES
                ('Certification Courses', '/admin?tab=certCourses', 'Award', @CoursesId, 1),
                ('Completion Courses', '/admin?tab=compCourses', 'BookOpen', @CoursesId, 2),
                ('Free Courses', '/admin?tab=freeCourses', 'Sparkles', @CoursesId, 3),
                ('Mock Tests', '/admin?tab=mockTests', 'FileCheck2', @CoursesId, 4);

                -- Parent: User And Role
                INSERT INTO dbo.Menus (Title, Path, Icon, ParentId, SortOrder) VALUES ('User And Role', NULL, 'UserCog', NULL, 3);
                DECLARE @UserRoleId INT = SCOPE_IDENTITY();
                INSERT INTO dbo.Menus (Title, Path, Icon, ParentId, SortOrder) VALUES
                ('Add User', '/admin?tab=users', 'UserPlus', @UserRoleId, 1),
                ('Manage Roles', '/admin?tab=roles', 'Shield', @UserRoleId, 2);

                -- Parent: Students
                INSERT INTO dbo.Menus (Title, Path, Icon, ParentId, SortOrder) VALUES ('Students', NULL, 'Users', NULL, 4);
                DECLARE @StudentsId INT = SCOPE_IDENTITY();
                INSERT INTO dbo.Menus (Title, Path, Icon, ParentId, SortOrder) VALUES
                ('Students & Cash', '/admin?tab=students', 'Users', @StudentsId, 1),
                ('Course-wise Access', '/admin?tab=access', 'ToggleRight', @StudentsId, 2);

                -- Parent: Manage Access
                INSERT INTO dbo.Menus (Title, Path, Icon, ParentId, SortOrder) VALUES ('Manage Access', NULL, 'KeyRound', NULL, 5);
                DECLARE @AccessId INT = SCOPE_IDENTITY();
                INSERT INTO dbo.Menus (Title, Path, Icon, ParentId, SortOrder) VALUES
                ('Add Menu', '/admin?tab=addMenu', 'Menu', @AccessId, 1),
                ('Add Access to Role', '/admin?tab=roleAccess', 'ShieldCheck', @AccessId, 2),
                ('Add Access to User', '/admin?tab=userAccess', 'UserCheck', @AccessId, 3);

                -- Parent: Settings
                INSERT INTO dbo.Menus (Title, Path, Icon, ParentId, SortOrder) VALUES ('Settings', NULL, 'Settings', NULL, 6);
                DECLARE @SettingsId INT = SCOPE_IDENTITY();
                INSERT INTO dbo.Menus (Title, Path, Icon, ParentId, SortOrder) VALUES
                ('Razorpay Settings', '/admin?tab=payments', 'CreditCard', @SettingsId, 1),
                ('Storage Settings', '/admin?tab=storage', 'HardDrive', @SettingsId, 2);

                -- Grant Admin access to all seeded menus
                INSERT INTO dbo.RoleMenuAccess (RoleName, MenuId)
                SELECT 'Admin', Id FROM dbo.Menus;
            ");
        }

        // Ensure 'Free Courses' submenu exists under 'Courses' for existing databases
        await conn.ExecuteAsync(@"
            DECLARE @CoursesParentId INT = (SELECT TOP 1 Id FROM dbo.Menus WHERE Title = 'Courses' AND ParentId IS NULL);
            IF @CoursesParentId IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.Menus WHERE Path = '/admin?tab=freeCourses')
            BEGIN
                UPDATE dbo.Menus SET SortOrder = 4 WHERE ParentId = @CoursesParentId AND Path = '/admin?tab=mockTests';
                INSERT INTO dbo.Menus (Title, Path, Icon, ParentId, SortOrder, IsActive)
                VALUES ('Free Courses', '/admin?tab=freeCourses', 'Sparkles', @CoursesParentId, 3, 1);
                DECLARE @FreeMenuId INT = SCOPE_IDENTITY();
                IF NOT EXISTS (SELECT 1 FROM dbo.RoleMenuAccess WHERE RoleName = 'Admin' AND MenuId = @FreeMenuId)
                    INSERT INTO dbo.RoleMenuAccess (RoleName, MenuId) VALUES ('Admin', @FreeMenuId);
            END

            -- Ensure 'Storage Settings' table & submenu exist for existing databases
            IF OBJECT_ID('dbo.StorageSettings', 'U') IS NULL
            BEGIN
                CREATE TABLE dbo.StorageSettings (
                    Id INT IDENTITY(1,1) PRIMARY KEY,
                    Provider NVARCHAR(50) NOT NULL DEFAULT 'LocalDisk',
                    LocalRootPath NVARCHAR(300) NOT NULL DEFAULT 'App_Data/Videos',
                    EndpointUrl NVARCHAR(300) NOT NULL DEFAULT '',
                    BucketOrLibraryId NVARCHAR(200) NOT NULL DEFAULT '',
                    Region NVARCHAR(100) NOT NULL DEFAULT '',
                    AccessKey NVARCHAR(200) NOT NULL DEFAULT '',
                    SecretKey NVARCHAR(300) NOT NULL DEFAULT '',
                    CdnBaseUrl NVARCHAR(300) NOT NULL DEFAULT '',
                    MaxUploadSizeMb INT NOT NULL DEFAULT 500,
                    AllowedExtensions NVARCHAR(200) NOT NULL DEFAULT '.mp4,.webm,.mov,.m4v',
                    IsActive BIT NOT NULL DEFAULT 1,
                    UpdatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE()
                );

                INSERT INTO dbo.StorageSettings (Provider, LocalRootPath, MaxUploadSizeMb, AllowedExtensions, IsActive)
                VALUES ('LocalDisk', 'App_Data/Videos', 500, '.mp4,.webm,.mov,.m4v', 1);
            END

            DECLARE @SettingsParentId INT = (SELECT TOP 1 Id FROM dbo.Menus WHERE Title = 'Settings' AND ParentId IS NULL);
            IF @SettingsParentId IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.Menus WHERE Path = '/admin?tab=storage')
            BEGIN
                INSERT INTO dbo.Menus (Title, Path, Icon, ParentId, SortOrder, IsActive)
                VALUES ('Storage Settings', '/admin?tab=storage', 'HardDrive', @SettingsParentId, 2, 1);
                DECLARE @StorageMenuId INT = SCOPE_IDENTITY();
                IF NOT EXISTS (SELECT 1 FROM dbo.RoleMenuAccess WHERE RoleName = 'Admin' AND MenuId = @StorageMenuId)
                    INSERT INTO dbo.RoleMenuAccess (RoleName, MenuId) VALUES ('Admin', @StorageMenuId);
            END

            -- Ensure HR, Biometric & Payroll tables exist
            IF OBJECT_ID('dbo.BiometricDevices', 'U') IS NULL
            CREATE TABLE dbo.BiometricDevices (
                Id INT IDENTITY(1,1) PRIMARY KEY,
                DeviceName NVARCHAR(120) NOT NULL,
                Brand NVARCHAR(60) NOT NULL DEFAULT 'eSSL',
                SerialNumber NVARCHAR(120) NOT NULL,
                ConnectionMode NVARCHAR(30) NOT NULL DEFAULT 'CloudPush',
                IpAddress NVARCHAR(60) NULL,
                Port INT NOT NULL DEFAULT 4370,
                BranchLocation NVARCHAR(120) NULL,
                ApiKey NVARCHAR(120) NOT NULL DEFAULT '',
                IsActive BIT NOT NULL DEFAULT 1,
                LastSyncAt DATETIME2 NULL,
                CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE()
            );

            IF OBJECT_ID('dbo.EmployeeBiometricMap', 'U') IS NULL
            CREATE TABLE dbo.EmployeeBiometricMap (
                Id INT IDENTITY(1,1) PRIMARY KEY,
                UserId INT NOT NULL UNIQUE FOREIGN KEY REFERENCES dbo.Users(Id) ON DELETE CASCADE,
                BiometricEnrollId NVARCHAR(60) NOT NULL,
                BaseMonthlySalary DECIMAL(12,2) NOT NULL DEFAULT 25000.00,
                ShiftStart NVARCHAR(10) NOT NULL DEFAULT '09:30',
                ShiftEnd NVARCHAR(10) NOT NULL DEFAULT '18:30',
                GraceMinutes INT NOT NULL DEFAULT 15,
                IsActive BIT NOT NULL DEFAULT 1,
                UpdatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE()
            );

            IF OBJECT_ID('dbo.AttendancePunches', 'U') IS NULL
            CREATE TABLE dbo.AttendancePunches (
                Id INT IDENTITY(1,1) PRIMARY KEY,
                UserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(Id) ON DELETE CASCADE,
                DeviceId INT NULL FOREIGN KEY REFERENCES dbo.BiometricDevices(Id) ON DELETE SET NULL,
                PunchTime DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
                PunchType NVARCHAR(15) NOT NULL DEFAULT 'IN',
                VerifyMode NVARCHAR(30) NOT NULL DEFAULT 'Fingerprint',
                Source NVARCHAR(30) NOT NULL DEFAULT 'Biometric'
            );

            IF OBJECT_ID('dbo.PayrollRuns', 'U') IS NULL
            CREATE TABLE dbo.PayrollRuns (
                Id INT IDENTITY(1,1) PRIMARY KEY,
                PayMonth NVARCHAR(7) NOT NULL UNIQUE,
                Status NVARCHAR(20) NOT NULL DEFAULT 'Draft',
                TotalEmployees INT NOT NULL DEFAULT 0,
                TotalNetPay DECIMAL(14,2) NOT NULL DEFAULT 0,
                ApprovedBy NVARCHAR(150) NULL,
                ApprovedAt DATETIME2 NULL,
                LockedBy NVARCHAR(150) NULL,
                LockedAt DATETIME2 NULL,
                CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
                UpdatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE()
            );

            IF OBJECT_ID('dbo.PayrollItems', 'U') IS NULL
            CREATE TABLE dbo.PayrollItems (
                Id INT IDENTITY(1,1) PRIMARY KEY,
                PayrollRunId INT NOT NULL FOREIGN KEY REFERENCES dbo.PayrollRuns(Id) ON DELETE CASCADE,
                UserId INT NOT NULL FOREIGN KEY REFERENCES dbo.Users(Id) ON DELETE CASCADE,
                WorkingDays INT NOT NULL DEFAULT 26,
                PresentDays INT NOT NULL DEFAULT 26,
                AbsentDays INT NOT NULL DEFAULT 0,
                BaseSalary DECIMAL(12,2) NOT NULL DEFAULT 0,
                Allowances DECIMAL(12,2) NOT NULL DEFAULT 0,
                Deductions DECIMAL(12,2) NOT NULL DEFAULT 0,
                NetPay DECIMAL(12,2) NOT NULL DEFAULT 0,
                CONSTRAINT UQ_PayrollItem_RunUser UNIQUE (PayrollRunId, UserId)
            );

            IF OBJECT_ID('dbo.PayrollAuditLogs', 'U') IS NULL
            CREATE TABLE dbo.PayrollAuditLogs (
                Id INT IDENTITY(1,1) PRIMARY KEY,
                PayrollRunId INT NOT NULL FOREIGN KEY REFERENCES dbo.PayrollRuns(Id) ON DELETE CASCADE,
                Action NVARCHAR(40) NOT NULL,
                PerformedBy NVARCHAR(150) NOT NULL,
                Reason NVARCHAR(500) NULL,
                CreatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE()
            );

            -- Ensure 'HR & Payroll' sidebar parent + submenus exist
            IF NOT EXISTS (SELECT 1 FROM dbo.Menus WHERE Title = 'HR & Payroll' AND ParentId IS NULL)
            BEGIN
                INSERT INTO dbo.Menus (Title, Path, Icon, ParentId, SortOrder, IsActive)
                VALUES ('HR & Payroll', NULL, 'Wallet', NULL, 6, 1);
                DECLARE @HrParentId INT = SCOPE_IDENTITY();
                INSERT INTO dbo.Menus (Title, Path, Icon, ParentId, SortOrder, IsActive) VALUES
                ('Biometric Config', '/admin?tab=biometric', 'Fingerprint', @HrParentId, 1, 1),
                ('Payroll Management', '/admin?tab=payroll', 'Wallet', @HrParentId, 2, 1);

                INSERT INTO dbo.RoleMenuAccess (RoleName, MenuId)
                SELECT 'Admin', Id FROM dbo.Menus WHERE Id = @HrParentId OR ParentId = @HrParentId;
            END
        ");

        // Deploy all SQL Server Stored Procedures (TRY/CATCH + Transactions) from database/stored_procedures.sql
        var publishedSpPath = Path.Combine(_env.ContentRootPath, "database", "stored_procedures.sql");
        var devSpPath = Path.GetFullPath(Path.Combine(_env.ContentRootPath, "..", "..", "database", "stored_procedures.sql"));
        var spPath = File.Exists(publishedSpPath) ? publishedSpPath : devSpPath;
        if (File.Exists(spPath))
        {
            var spScript = await File.ReadAllTextAsync(spPath);
            var batches = Regex.Split(spScript, @"^\s*GO\s*$", RegexOptions.Multiline | RegexOptions.IgnoreCase);
            var spCount = 0;
            foreach (var batch in batches)
            {
                var sql = batch.Trim();
                if (string.IsNullOrWhiteSpace(sql)) continue;
                await conn.ExecuteAsync(sql);
                spCount++;
            }
            _logger.LogInformation("Deployed {Count} SQL Server Stored Procedures from stored_procedures.sql.", spCount);
        }
        else
        {
            _logger.LogWarning("stored_procedures.sql not found at {Path}", spPath);
        }

        _logger.LogInformation("SkillSparkDb initialized (clean database, single Admin account, Razorpay PaymentSettings ready).");
    }
}
