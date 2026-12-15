using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SkillSpark.Api.Models;
using SkillSpark.Api.Repositories;
using SkillSpark.Api.Services;

namespace SkillSpark.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly UserRepository _users;
    private readonly IJwtService _jwt;

    public AuthController(UserRepository users, IJwtService jwt)
    {
        _users = users;
        _jwt = jwt;
    }

    [HttpPost("register")]
    public async Task<ActionResult<AuthResponse>> Register([FromBody] RegisterRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.FullName) || string.IsNullOrWhiteSpace(req.Email) || string.IsNullOrWhiteSpace(req.Password))
            return BadRequest(new { message = "Full name, email, and password are required." });

        var existing = await _users.GetByEmailAsync(req.Email.Trim());
        if (existing != null)
            return Conflict(new { message = "An account with this email already exists." });

        // Public registration always creates a Student account
        var user = new User
        {
            FullName = req.FullName.Trim(),
            Email = req.Email.Trim().ToLowerInvariant(),
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.Password),
            Role = "Student",
            XpPoints = 0,
            StreakDays = 1
        };

        user.Id = await _users.CreateAsync(user);
        var token = _jwt.GenerateToken(user);

        return Ok(new AuthResponse(token, user.Id, user.FullName, user.Email, user.Role, user.XpPoints, user.StreakDays));
    }

    [HttpPost("login")]
    public async Task<ActionResult<AuthResponse>> Login([FromBody] LoginRequest req)
    {
        var user = await _users.GetByEmailAsync(req.Email.Trim());
        if (user == null || !BCrypt.Net.BCrypt.Verify(req.Password, user.PasswordHash))
            return Unauthorized(new { message = "Invalid email or password." });

        var token = _jwt.GenerateToken(user);
        return Ok(new AuthResponse(token, user.Id, user.FullName, user.Email, user.Role, user.XpPoints, user.StreakDays));
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<ActionResult<object>> Me()
    {
        var idStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(idStr, out var userId))
            return Unauthorized();

        var user = await _users.GetByIdAsync(userId);
        if (user == null) return NotFound();

        return Ok(new
        {
            user.Id,
            user.FullName,
            user.Email,
            user.Role,
            user.Bio,
            user.XpPoints,
            user.StreakDays,
            user.CreatedAt
        });
    }

    [Authorize(Roles = "Admin")]
    [HttpPost("admin/create-user")]
    public async Task<IActionResult> AdminCreateUser([FromBody] RegisterRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.FullName) || string.IsNullOrWhiteSpace(req.Email) || string.IsNullOrWhiteSpace(req.Password))
            return BadRequest(new { message = "Full name, username/email, and password are required." });

        var existing = await _users.GetByEmailAsync(req.Email.Trim());
        if (existing != null)
            return Conflict(new { message = "A user with this username/email already exists." });

        var role = string.IsNullOrWhiteSpace(req.Role) ? "Student" : req.Role.Trim();

        var user = new User
        {
            FullName = req.FullName.Trim(),
            Email = req.Email.Trim().ToLowerInvariant(),
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.Password),
            Role = role,
            XpPoints = 0,
            StreakDays = 1
        };

        user.Id = await _users.CreateAsync(user);
        return Ok(new
        {
            message = $"Created {role} user \"{user.FullName}\" ({user.Email})!",
            user = new { user.Id, user.FullName, user.Email, user.Role }
        });
    }
}
