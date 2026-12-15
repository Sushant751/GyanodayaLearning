using System.Data;
using Dapper;
using SkillSpark.Api.Data;

namespace SkillSpark.Api.Repositories;

public class RoleItem
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class MenuItem
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Path { get; set; }
    public string Icon { get; set; } = "Circle";
    public int? ParentId { get; set; }
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
    public List<MenuItem> Children { get; set; } = new();
}

public class SimpleUserItem
{
    public int Id { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

public record CreateRoleRequest(string Name, string? Description);
public record CreateMenuRequest(string Title, string? Path, string Icon = "Circle", int? ParentId = null, int SortOrder = 1);
public record SaveAccessRequest(List<int> MenuIds);

public class AccessRepository
{
    private readonly IDbConnectionFactory _db;

    public AccessRepository(IDbConnectionFactory db)
    {
        _db = db;
    }

    public async Task<IEnumerable<RoleItem>> GetRolesAsync()
    {
        using var conn = _db.CreateConnection();
        return await conn.QueryAsync<RoleItem>("dbo.sp_Role_GetAll", commandType: CommandType.StoredProcedure);
    }

    public async Task<int> CreateRoleAsync(CreateRoleRequest req)
    {
        using var conn = _db.CreateConnection();
        return await conn.ExecuteScalarAsync<int>(
            "dbo.sp_Role_Create",
            new { Name = req.Name.Trim(), req.Description },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<IEnumerable<SimpleUserItem>> GetAllUsersAsync()
    {
        using var conn = _db.CreateConnection();
        return await conn.QueryAsync<SimpleUserItem>("dbo.sp_User_GetAll", commandType: CommandType.StoredProcedure);
    }

    public async Task<List<MenuItem>> GetAllMenusAsync()
    {
        using var conn = _db.CreateConnection();
        return (await conn.QueryAsync<MenuItem>("dbo.sp_Menu_GetAll", commandType: CommandType.StoredProcedure)).ToList();
    }

    public async Task<List<MenuItem>> GetMenusForUserAsync(int userId, string roleName)
    {
        using var conn = _db.CreateConnection();
        return (await conn.QueryAsync<MenuItem>(
            "dbo.sp_Menu_GetForUser",
            new { UserId = userId, RoleName = roleName },
            commandType: CommandType.StoredProcedure)).ToList();
    }

    public async Task<int> CreateMenuAsync(CreateMenuRequest req)
    {
        using var conn = _db.CreateConnection();
        return await conn.ExecuteScalarAsync<int>(
            "dbo.sp_Menu_Create",
            new
            {
                Title = req.Title.Trim(),
                Path = string.IsNullOrWhiteSpace(req.Path) ? null : req.Path.Trim(),
                Icon = string.IsNullOrWhiteSpace(req.Icon) ? "Circle" : req.Icon.Trim(),
                req.ParentId,
                req.SortOrder
            },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<bool> DeleteMenuAsync(int id)
    {
        using var conn = _db.CreateConnection();
        var affected = await conn.ExecuteScalarAsync<int>(
            "dbo.sp_Menu_Delete",
            new { Id = id },
            commandType: CommandType.StoredProcedure);
        return affected > 0;
    }

    public async Task<List<int>> GetRoleMenuIdsAsync(string roleName)
    {
        using var conn = _db.CreateConnection();
        return (await conn.QueryAsync<int>(
            "dbo.sp_RoleMenuAccess_GetByRole",
            new { RoleName = roleName },
            commandType: CommandType.StoredProcedure)).ToList();
    }

    public async Task SaveRoleMenuAccessAsync(string roleName, List<int> menuIds)
    {
        var csv = string.Join(",", menuIds.Distinct());
        using var conn = _db.CreateConnection();
        await conn.ExecuteAsync(
            "dbo.sp_RoleMenuAccess_Save",
            new { RoleName = roleName, MenuIdsCsv = csv },
            commandType: CommandType.StoredProcedure);
    }

    public async Task<List<int>> GetUserMenuIdsAsync(int userId)
    {
        using var conn = _db.CreateConnection();
        return (await conn.QueryAsync<int>(
            "dbo.sp_UserMenuAccess_GetByUser",
            new { UserId = userId },
            commandType: CommandType.StoredProcedure)).ToList();
    }

    public async Task SaveUserMenuAccessAsync(int userId, List<int> menuIds)
    {
        var csv = string.Join(",", menuIds.Distinct());
        using var conn = _db.CreateConnection();
        await conn.ExecuteAsync(
            "dbo.sp_UserMenuAccess_Save",
            new { UserId = userId, MenuIdsCsv = csv },
            commandType: CommandType.StoredProcedure);
    }

    public static List<MenuItem> BuildTree(List<MenuItem> flat)
    {
        var map = flat.ToDictionary(m => m.Id, m =>
        {
            m.Children = new List<MenuItem>();
            return m;
        });

        var roots = new List<MenuItem>();
        foreach (var item in flat)
        {
            if (item.ParentId.HasValue && map.TryGetValue(item.ParentId.Value, out var parent))
            {
                parent.Children.Add(item);
            }
            else if (!item.ParentId.HasValue)
            {
                roots.Add(item);
            }
        }
        return roots;
    }
}
