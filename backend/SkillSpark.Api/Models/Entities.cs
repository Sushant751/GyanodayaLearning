namespace SkillSpark.Api.Models;

public class User
{
    public int Id { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public string Role { get; set; } = "Student"; // Student, Admin
    public string? Bio { get; set; }
    public string? AvatarUrl { get; set; }
    public int XpPoints { get; set; }
    public int StreakDays { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class Course
{
    public int Id { get; set; }
    public int InstructorId { get; set; }
    public string InstructorName { get; set; } = string.Empty;
    public string? InstructorBio { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Subtitle { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty; // SSC-CGL, SBI PO, IBPS PO, RRB NTPC, UPSC
    public string ContentType { get; set; } = "OnlyCourse"; // OnlyCourse, CourseWithCertification
    public string Level { get; set; } = "Prelims + Mains";
    public string Language { get; set; } = "Hindi + English";
    public decimal Price { get; set; }
    public decimal OriginalPrice { get; set; }
    public string? ThumbnailUrl { get; set; }
    public string? PreviewVideoUrl { get; set; }
    public string? WhatYouWillLearn { get; set; }
    public bool IsBestseller { get; set; }
    public int TotalDurationMinutes { get; set; }
    public double AverageRating { get; set; }
    public int ReviewCount { get; set; }
    public int StudentCount { get; set; }
    public int LessonCount { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class CourseSection
{
    public int Id { get; set; }
    public int CourseId { get; set; }
    public string Title { get; set; } = string.Empty;
    public int SortOrder { get; set; }
    public List<Lesson> Lessons { get; set; } = new();
}

public class Lesson
{
    public int Id { get; set; }
    public int SectionId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string VideoStorageType { get; set; } = "Local";
    public string? VideoFileName { get; set; }
    public string? VideoUrl { get; set; }
    public int DurationSeconds { get; set; }
    public bool IsFreePreview { get; set; }
    public int SortOrder { get; set; }
    public bool IsCompleted { get; set; }
    public int WatchedSeconds { get; set; }
}

public class Enrollment
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public int CourseId { get; set; }
    public DateTime EnrolledAt { get; set; }
    public int ProgressPercent { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime? CompletedAt { get; set; }
}

public class Quiz
{
    public int Id { get; set; }
    public int CourseId { get; set; }
    public string Title { get; set; } = string.Empty;
    public int PassingScorePercent { get; set; } = 70;
    public int DurationMinutes { get; set; } = 30;
    public decimal MarksPerQuestion { get; set; } = 2.00m;
    public decimal NegativeMarks { get; set; } = 0.50m;
    public string? Instructions { get; set; }
    public List<QuizQuestion> Questions { get; set; } = new();
}

public class QuizQuestion
{
    public int Id { get; set; }
    public int QuizId { get; set; }
    public string QuestionText { get; set; } = string.Empty;
    public string OptionA { get; set; } = string.Empty;
    public string OptionB { get; set; } = string.Empty;
    public string OptionC { get; set; } = string.Empty;
    public string OptionD { get; set; } = string.Empty;
    public string CorrectOption { get; set; } = "A";
}

// --- Competitive Exam Mock Tests ---
public class MockTest
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string ExamCategory { get; set; } = string.Empty; // SSC-CGL, SBI PO, IBPS PO, RRB NTPC
    public string Description { get; set; } = string.Empty;
    public string Difficulty { get; set; } = "Moderate";
    public int DurationMinutes { get; set; } = 30;
    public decimal MarksPerQuestion { get; set; } = 2.0m;
    public decimal NegativeMarks { get; set; } = 0.50m;
    public decimal Price { get; set; } = 0m;
    public bool IsFree { get; set; }
    public string? Instructions { get; set; }
    public int QuestionCount { get; set; }
    public int AttemptCount { get; set; }
    public DateTime CreatedAt { get; set; }
    public List<MockTestQuestion> Questions { get; set; } = new();
}

public class MockTestQuestion
{
    public int Id { get; set; }
    public int MockTestId { get; set; }
    public string SectionName { get; set; } = "General";
    public string QuestionText { get; set; } = string.Empty;
    public string OptionA { get; set; } = string.Empty;
    public string OptionB { get; set; } = string.Empty;
    public string OptionC { get; set; } = string.Empty;
    public string OptionD { get; set; } = string.Empty;
    public string CorrectOption { get; set; } = "A";
    public string? Explanation { get; set; }
}

public class MockTestAttempt
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public int MockTestId { get; set; }
    public string MockTestTitle { get; set; } = string.Empty;
    public string ExamCategory { get; set; } = string.Empty;
    public int TotalQuestions { get; set; }
    public int AttemptedCount { get; set; }
    public int CorrectCount { get; set; }
    public int WrongCount { get; set; }
    public decimal ScoreObtained { get; set; }
    public decimal MaxScore { get; set; }
    public int AccuracyPercent { get; set; }
    public int TimeTakenSeconds { get; set; }
    public DateTime SubmittedAt { get; set; }
}

// --- Subscription Plans & Orders ---
public class SubscriptionPlan
{
    public int Id { get; set; }
    public string PlanType { get; set; } = "OnlyCourse"; // OnlyCourse, CourseWithCertification, OnlyMockTest
    public string Name { get; set; } = string.Empty;
    public string Tagline { get; set; } = string.Empty;
    public decimal Price { get; set; }
    public decimal OriginalPrice { get; set; }
    public int DurationDays { get; set; }
    public string Features { get; set; } = string.Empty; // Pipe-separated
    public bool IncludesAllCourses { get; set; }
    public bool IncludesCertification { get; set; }
    public bool IncludesAllMockTests { get; set; }
    public bool IsPopular { get; set; }
    public bool IsActive { get; set; } = true;
}

public class UserSubscription
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public int PlanId { get; set; }
    public string PlanType { get; set; } = string.Empty;
    public string PlanName { get; set; } = string.Empty;
    public bool IncludesAllCourses { get; set; }
    public bool IncludesCertification { get; set; }
    public bool IncludesAllMockTests { get; set; }
    public DateTime StartDate { get; set; }
    public DateTime EndDate { get; set; }
    public string Status { get; set; } = "Active";
}

public class Certificate
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public string StudentName { get; set; } = string.Empty;
    public int CourseId { get; set; }
    public string CourseTitle { get; set; } = string.Empty;
    public string InstructorName { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string ContentType { get; set; } = "OnlyCourse";
    public string CertificateCode { get; set; } = string.Empty;
    public int ScorePercent { get; set; }
    public DateTime IssuedAt { get; set; }
}

public class Review
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public string UserName { get; set; } = string.Empty;
    public int CourseId { get; set; }
    public int Rating { get; set; }
    public string? Comment { get; set; }
    public DateTime CreatedAt { get; set; }
}
