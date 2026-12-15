using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SkillSpark.Api.Repositories;

namespace SkillSpark.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AccessController : ControllerBase
{
    private readonly AccessRepository _access;

    public AccessController(AccessRepository access)
    {
        _access = access;
    }

    [Authorize]
    [HttpGet("my-menus")]
    public async Task<IActionResult> GetMyMenus()
    {
        var idStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var role = User.FindFirstValue(ClaimTypes.Role) ?? "Student";
        if (!int.TryParse(idStr, out var userId)) return Unauthorized();

        var flat = await _access.GetMenusForUserAsync(userId, role);
        var tree = AccessRepository.BuildTree(flat);
        return Ok(tree);
    }

    [Authorize]
    [HttpGet("menus")]
    public async Task<IActionResult> GetAllMenus()
    {
        var flat = await _access.GetAllMenusAsync();
        return Ok(new { flat, tree = AccessRepository.BuildTree(flat) });
    }

    [Authorize]
    [HttpPost("menus")]
    public async Task<IActionResult> CreateMenu([FromBody] CreateMenuRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Title))
            return BadRequest(new { message = "Menu title is required." });

        var id = await _access.CreateMenuAsync(req);
        return Ok(new { id, message = $"Menu \"{req.Title}\" created!" });
    }

    [Authorize]
    [HttpDelete("menus/{id:int}")]
    public async Task<IActionResult> DeleteMenu(int id)
    {
        var ok = await _access.DeleteMenuAsync(id);
        return ok ? Ok(new { message = "Menu deleted." }) : NotFound();
    }

    [Authorize]
    [HttpGet("roles")]
    public async Task<IActionResult> GetRoles()
    {
        return Ok(await _access.GetRolesAsync());
    }

    [Authorize]
    [HttpPost("roles")]
    public async Task<IActionResult> CreateRole([FromBody] CreateRoleRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Name))
            return BadRequest(new { message = "Role name is required." });

        try
        {
            var id = await _access.CreateRoleAsync(req);
            return Ok(new { id, message = $"Role \"{req.Name}\" created!" });
        }
        catch (Exception ex)
        {
            return Conflict(new { message = ex.Message });
        }
    }

    [Authorize]
    [HttpGet("users")]
    public async Task<IActionResult> GetAllUsers()
    {
        return Ok(await _access.GetAllUsersAsync());
    }

    [Authorize]
    [HttpGet("role-access/{roleName}")]
    public async Task<IActionResult> GetRoleAccess(string roleName)
    {
        var ids = await _access.GetRoleMenuIdsAsync(roleName);
        return Ok(new { roleName, menuIds = ids });
    }

    [Authorize]
    [HttpPut("role-access/{roleName}")]
    public async Task<IActionResult> SaveRoleAccess(string roleName, [FromBody] SaveAccessRequest req)
    {
        await _access.SaveRoleMenuAccessAsync(roleName, req.MenuIds ?? new List<int>());
        return Ok(new { message = $"Updated menu access for role \"{roleName}\"!" });
    }

    [Authorize]
    [HttpGet("user-access/{userId:int}")]
    public async Task<IActionResult> GetUserAccess(int userId)
    {
        var ids = await _access.GetUserMenuIdsAsync(userId);
        return Ok(new { userId, menuIds = ids });
    }

    [Authorize]
    [HttpPut("user-access/{userId:int}")]
    public async Task<IActionResult> SaveUserAccess(int userId, [FromBody] SaveAccessRequest req)
    {
        await _access.SaveUserMenuAccessAsync(userId, req.MenuIds ?? new List<int>());
        return Ok(new { message = "Updated menu access for user!" });
    }
}
