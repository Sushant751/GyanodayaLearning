using System.Data;
using Dapper;
using SkillSpark.Api.Data;
using SkillSpark.Api.Models;

namespace SkillSpark.Api.Repositories;

public class UserRepository
{
    private readonly IDbConnectionFactory _db;

    public UserRepository(IDbConnectionFactory db)
    {
        _db = db;
    }

    public async Task<User?> GetByEmailAsync(string email)
    {
        using var conn = _db.CreateConnection();
        return await conn.QuerySingleOrDefaultAsync<User>(
            "dbo.sp_User_GetByEmail",
            new { Email = email },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<User?> GetByIdAsync(int id)
    {
        using var conn = _db.CreateConnection();
        return await conn.QuerySingleOrDefaultAsync<User>(
            "dbo.sp_User_GetById",
            new { Id = id },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<int> CreateAsync(User user)
    {
        using var conn = _db.CreateConnection();
        return await conn.ExecuteScalarAsync<int>(
            "dbo.sp_User_Create",
            new
            {
                user.FullName,
                user.Email,
                user.PasswordHash,
                user.Role,
                user.Bio,
                user.AvatarUrl,
                user.XpPoints,
                user.StreakDays
            },
            commandType: CommandType.StoredProcedure);
    }

    public async Task AddXpAsync(int userId, int xpDelta)
    {
        using var conn = _db.CreateConnection();
        await conn.ExecuteAsync(
            "dbo.sp_User_AddXp",
            new { UserId = userId, XpDelta = xpDelta },
            commandType: CommandType.StoredProcedure);
    }
}
