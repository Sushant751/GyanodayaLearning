namespace SkillSpark.Api.Models;

public record RegisterRequest(string FullName, string Email, string Password, string Role = "Student");
public record LoginRequest(string Email, string Password);

public record AuthResponse(
    string Token,
    int Id,
    string FullName,
    string Email,
    string Role,
    int XpPoints,
    int StreakDays
);

public record CreateCourseRequest(
    string Title,
    string Subtitle,
    string Description,
    string Category,
    string Level,
    string Language,
    decimal Price,
    decimal OriginalPrice,
    string? ThumbnailUrl,
    string? WhatYouWillLearn,
    string ContentType = "OnlyCourse"
);

public record UpdateCourseRequest(
    string Title,
    string Subtitle,
    string Description,
    string Category,
    string ContentType,
    decimal Price,
    string? WhatYouWillLearn = null
);

public record CreateSectionRequest(string Title, int SortOrder = 1);
public record UpdateSectionRequest(string Title);

public record CreateLessonRequest(
    string Title,
    string? Description,
    string VideoStorageType,
    string? VideoFileName,
    string? VideoUrl,
    int DurationSeconds,
    bool IsFreePreview,
    int SortOrder = 1
);

public record UpdateLessonRequest(
    string Title,
    string? Description,
    string? VideoUrl,
    int DurationSeconds,
    string? VideoFileName = null,
    string? VideoStorageType = null
);

public record CreateQuizQuestionRequest(
    string QuestionText,
    string OptionA,
    string OptionB,
    string OptionC,
    string OptionD,
    string CorrectOption
);

public record UpdateQuizSettingsRequest(
    string Title,
    int DurationMinutes,
    decimal MarksPerQuestion,
    decimal NegativeMarks,
    int PassingScorePercent,
    string? Instructions = null
);

public record SubmitQuizRequest(Dictionary<int, string> Answers);

public record QuizResultResponse(
    int ScorePercent,
    int CorrectCount,
    int WrongCount,
    int SkippedCount,
    int TotalQuestions,
    decimal MarksObtained,
    decimal MaxMarks,
    decimal MarksPerQuestion,
    decimal NegativeMarks,
    bool Passed,
    int PassingScorePercent,
    Certificate? Certificate,
    int XpEarned
);

public record CreateMockTestRequest(
    string Title,
    string ExamCategory,
    string Description,
    string Difficulty,
    int DurationMinutes,
    decimal MarksPerQuestion,
    decimal NegativeMarks,
    decimal Price,
    bool IsFree,
    string? Instructions = null
);

public record CreateMockTestQuestionRequest(
    string SectionName,
    string QuestionText,
    string OptionA,
    string OptionB,
    string OptionC,
    string OptionD,
    string CorrectOption,
    string? Explanation
);

public record SubmitMockTestRequest(
    Dictionary<int, string> Answers,
    int TimeTakenSeconds
);

public record MockQuestionReview(
    int QuestionId,
    string SectionName,
    string QuestionText,
    string OptionA,
    string OptionB,
    string OptionC,
    string OptionD,
    string? SelectedOption,
    string CorrectOption,
    bool IsCorrect,
    bool IsSkipped,
    string? Explanation
);

public record MockTestResultResponse(
    int AttemptId,
    string MockTestTitle,
    string ExamCategory,
    int TotalQuestions,
    int AttemptedCount,
    int CorrectCount,
    int WrongCount,
    int SkippedCount,
    decimal ScoreObtained,
    decimal MaxScore,
    int AccuracyPercent,
    int TimeTakenSeconds,
    int XpEarned,
    List<MockQuestionReview> QuestionReviews
);

public record SubscribeRequest(int PlanId, string PaymentMethod = "UPI");

public record UpdatePlanRequest(
    string Name,
    string Tagline,
    decimal Price,
    decimal OriginalPrice,
    int DurationDays,
    string Features,
    bool IsActive
);

public record StudentStatusDto(
    int Id,
    string FullName,
    string Email,
    int XpPoints,
    DateTime CreatedAt,
    string ActivePlanName,
    string ActivePlanType,
    int EnrolledCoursesCount,
    int AvgCourseProgress,
    int MockTestsAttempted,
    int AvgMockAccuracy,
    int CertificatesEarned,
    decimal TotalSpent
);

public record PurchaseItemRequest(string ItemType, int ItemId, string PaymentMethod = "UPI");

public record AdminEnrollCashRequest(
    string FullName,
    string Email,
    string? Password,
    int CourseId,
    decimal AmountPaid,
    string PaymentMethod = "Cash"
);

public record AdminEnrollmentItemDto(
    int EnrollmentId,
    int UserId,
    string StudentName,
    string StudentEmail,
    int CourseId,
    string CourseTitle,
    string ExamCategory,
    string ContentType,
    int ProgressPercent,
    bool IsActive,
    DateTime EnrolledAt
);

public record ToggleEnrollmentStatusRequest(bool IsActive);

public record AdminDashboardStats(
    int TotalStudents,
    int TotalCourses,
    int TotalMockTests,
    int ActiveSubscriptions,
    decimal TotalRevenue
);

public record CreateReviewRequest(int Rating, string? Comment);

public record EnrolledCourseDto(
    int CourseId,
    string Title,
    string Subtitle,
    string Category,
    string ContentType,
    string InstructorName,
    string? ThumbnailUrl,
    int ProgressPercent,
    DateTime EnrolledAt,
    DateTime? CompletedAt,
    int LessonCount,
    bool HasCertificate,
    string? CertificateCode
);

public record CourseDetailResponse(
    Course Course,
    List<CourseSection> Sections,
    List<Review> Reviews,
    bool IsEnrolled,
    bool HasSubscriptionAccess,
    int ProgressPercent,
    bool HasQuiz
);

public record VideoUploadResult(
    string FileName,
    string StreamUrl,
    long SizeBytes,
    string StorageProvider
);
