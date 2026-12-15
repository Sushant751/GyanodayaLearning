using System.Data;
using Dapper;
using SkillSpark.Api.Data;
using SkillSpark.Api.Models;

namespace SkillSpark.Api.Repositories;

public class SubscriptionRepository
{
    private readonly IDbConnectionFactory _db;

    public SubscriptionRepository(IDbConnectionFactory db)
    {
        _db = db;
    }

    public async Task<IEnumerable<SubscriptionPlan>> GetPlansAsync(bool includeInactive = false)
    {
        using var conn = _db.CreateConnection();
        return await conn.QueryAsync<SubscriptionPlan>(
            "dbo.sp_Plan_GetAll",
            new { IncludeInactive = includeInactive },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<SubscriptionPlan?> GetPlanByIdAsync(int planId)
    {
        using var conn = _db.CreateConnection();
        return await conn.QuerySingleOrDefaultAsync<SubscriptionPlan>(
            "dbo.sp_Plan_GetById",
            new { PlanId = planId },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<bool> UpdatePlanAsync(int planId, UpdatePlanRequest req)
    {
        using var conn = _db.CreateConnection();
        var affected = await conn.ExecuteScalarAsync<int>(
            "dbo.sp_Plan_Update",
            new
            {
                Id = planId,
                req.Name,
                req.Tagline,
                req.Price,
                req.OriginalPrice,
                req.DurationDays,
                req.Features,
                req.IsActive
            },
            commandType: CommandType.StoredProcedure);
        return affected > 0;
    }

    public async Task<UserSubscription?> GetActiveSubscriptionAsync(int userId)
    {
        using var conn = _db.CreateConnection();
        return await conn.QuerySingleOrDefaultAsync<UserSubscription>(
            "dbo.sp_Subscription_GetActive",
            new { UserId = userId },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<UserSubscription> ActivateSubscriptionAsync(int userId, SubscriptionPlan plan, string paymentMethod)
    {
        using var conn = _db.CreateConnection();
        return await conn.QuerySingleAsync<UserSubscription>(
            "dbo.sp_Subscription_Activate",
            new
            {
                UserId = userId,
                PlanId = plan.Id,
                plan.DurationDays,
                plan.Price,
                PaymentMethod = paymentMethod
            },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<bool> HasPurchasedItemAsync(int userId, string itemType, int itemId)
    {
        using var conn = _db.CreateConnection();
        var count = await conn.ExecuteScalarAsync<int>(
            "dbo.sp_Order_HasPurchased",
            new { UserId = userId, ItemType = itemType, ItemId = itemId },
            commandType: CommandType.StoredProcedure);
        return count > 0;
    }

    public async Task RecordOrderAsync(int userId, string itemType, int itemId, decimal amount, string paymentMethod)
    {
        using var conn = _db.CreateConnection();
        await conn.ExecuteAsync(
            "dbo.sp_Order_Record",
            new { UserId = userId, ItemType = itemType, ItemId = itemId, Amount = amount, PaymentMethod = paymentMethod },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<AdminDashboardStats> GetAdminStatsAsync()
    {
        using var conn = _db.CreateConnection();
        return await conn.QuerySingleAsync<AdminDashboardStats>(
            "dbo.sp_Admin_GetStats",
            commandType: CommandType.StoredProcedure);
    }

    public async Task<IEnumerable<StudentStatusDto>> GetAllStudentStatusesAsync()
    {
        using var conn = _db.CreateConnection();
        return await conn.QueryAsync<StudentStatusDto>(
            "dbo.sp_Admin_GetStudentStatuses",
            commandType: CommandType.StoredProcedure);
    }

    public async Task<IEnumerable<AdminEnrollmentItemDto>> GetAllEnrollmentsAdminAsync()
    {
        using var conn = _db.CreateConnection();
        return await conn.QueryAsync<AdminEnrollmentItemDto>(
            "dbo.sp_Admin_GetEnrollments",
            commandType: CommandType.StoredProcedure);
    }

    public async Task<bool> SetEnrollmentActiveAsync(int enrollmentId, bool isActive)
    {
        using var conn = _db.CreateConnection();
        var affected = await conn.ExecuteScalarAsync<int>(
            "dbo.sp_Admin_SetEnrollmentStatus",
            new { EnrollmentId = enrollmentId, IsActive = isActive },
            commandType: CommandType.StoredProcedure);
        return affected > 0;
    }
}
