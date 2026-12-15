using System.Net.Http.Headers;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SkillSpark.Api.Repositories;

namespace SkillSpark.Api.Controllers;

public record CreateRazorpayOrderRequest(string ItemType, int ItemId);

public record VerifyRazorpayPaymentRequest(
    string ItemType,
    int ItemId,
    string RazorpayOrderId,
    string RazorpayPaymentId,
    string RazorpaySignature
);

[ApiController]
[Route("api/[controller]")]
public class PaymentsController : ControllerBase
{
    private readonly PaymentRepository _payments;
    private readonly CourseRepository _courses;
    private readonly MockTestRepository _mocks;
    private readonly LearningRepository _learning;
    private readonly SubscriptionRepository _subs;
    private readonly IHttpClientFactory _httpClientFactory;

    public PaymentsController(
        PaymentRepository payments,
        CourseRepository courses,
        MockTestRepository mocks,
        LearningRepository learning,
        SubscriptionRepository subs,
        IHttpClientFactory httpClientFactory)
    {
        _payments = payments;
        _courses = courses;
        _mocks = mocks;
        _learning = learning;
        _subs = subs;
        _httpClientFactory = httpClientFactory;
    }

    private int GetUserId()
    {
        var idStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(idStr, out var id) ? id : throw new UnauthorizedAccessException();
    }

    /// <summary>
    /// Public Razorpay config for frontend Checkout (never exposes KeySecret).
    /// </summary>
    [HttpGet("config")]
    public async Task<IActionResult> GetPublicConfig()
    {
        var s = await _payments.GetRazorpaySettingsAsync();
        return Ok(new
        {
            s.Provider,
            s.CheckoutScriptUrl,
            s.KeyId,
            s.Currency,
            s.IsEnabled,
            IsConfigured = !string.IsNullOrWhiteSpace(s.KeyId) && !string.IsNullOrWhiteSpace(s.KeySecret)
        });
    }

    /// <summary>
    /// Admin-only endpoint to view full Razorpay URL and keys.
    /// </summary>
    [Authorize(Roles = "Admin")]
    [HttpGet("settings/admin")]
    public async Task<IActionResult> GetAdminSettings()
    {
        var s = await _payments.GetRazorpaySettingsAsync();
        return Ok(s);
    }

    /// <summary>
    /// Admin-only endpoint to update Razorpay API URL, Checkout URL, Key ID, and Key Secret.
    /// </summary>
    [Authorize(Roles = "Admin")]
    [HttpPut("settings/admin")]
    public async Task<IActionResult> UpdateAdminSettings([FromBody] UpdatePaymentSettingRequest req)
    {
        var updated = await _payments.UpdateRazorpaySettingsAsync(req);
        return Ok(new { message = "Razorpay settings saved successfully!", settings = updated });
    }

    /// <summary>
    /// Creates a Razorpay Order using the Admin-configured API Base URL, Key ID, and Key Secret.
    /// </summary>
    [Authorize]
    [HttpPost("razorpay/create-order")]
    public async Task<IActionResult> CreateRazorpayOrder([FromBody] CreateRazorpayOrderRequest req)
    {
        var settings = await _payments.GetRazorpaySettingsAsync();
        if (!settings.IsEnabled)
            return BadRequest(new { message = "Online Razorpay payments are currently disabled by Admin." });

        if (string.IsNullOrWhiteSpace(settings.KeyId) || string.IsNullOrWhiteSpace(settings.KeySecret))
            return BadRequest(new { message = "Razorpay Key ID and Key Secret are not configured yet. Admin must set them in Admin → Razorpay Settings." });

        decimal amountInr;
        string itemName;

        if (req.ItemType.Equals("Course", StringComparison.OrdinalIgnoreCase))
        {
            var course = await _courses.GetByIdAsync(req.ItemId);
            if (course == null) return NotFound(new { message = "Course not found." });
            amountInr = course.Price;
            itemName = course.Title;
        }
        else if (req.ItemType.Equals("MockTest", StringComparison.OrdinalIgnoreCase))
        {
            var mock = await _mocks.GetByIdWithQuestionsAsync(req.ItemId);
            if (mock == null) return NotFound(new { message = "Mock test not found." });
            amountInr = mock.Price;
            itemName = mock.Title;
        }
        else
        {
            return BadRequest(new { message = "Invalid itemType. Use 'Course' or 'MockTest'." });
        }

        var amountSubunits = (int)Math.Round(amountInr * 100m);
        if (amountSubunits <= 0)
            return BadRequest(new { message = "Item is free; no payment order required." });

        var client = _httpClientFactory.CreateClient();
        var authToken = Convert.ToBase64String(Encoding.ASCII.GetBytes($"{settings.KeyId}:{settings.KeySecret}"));
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Basic", authToken);

        var orderPayload = new
        {
            amount = amountSubunits,
            currency = settings.Currency,
            receipt = $"rcpt_{req.ItemType}_{req.ItemId}_{DateTimeOffset.UtcNow.ToUnixTimeSeconds()}",
            notes = new { itemType = req.ItemType, itemId = req.ItemId.ToString() }
        };

        var endpoint = $"{settings.ApiBaseUrl.TrimEnd('/')}/orders";
        using var response = await client.PostAsync(
            endpoint,
            new StringContent(JsonSerializer.Serialize(orderPayload), Encoding.UTF8, "application/json")
        );

        var body = await response.Content.ReadAsStringAsync();
        if (!response.IsSuccessStatusCode)
        {
            return StatusCode((int)response.StatusCode, new
            {
                message = "Razorpay order creation failed. Please verify your Razorpay API URL and Key ID / Key Secret.",
                details = body
            });
        }

        using var doc = JsonDocument.Parse(body);
        var razorpayOrderId = doc.RootElement.GetProperty("id").GetString();

        return Ok(new
        {
            orderId = razorpayOrderId,
            amount = amountSubunits,
            amountInr,
            currency = settings.Currency,
            keyId = settings.KeyId,
            checkoutScriptUrl = settings.CheckoutScriptUrl,
            itemName
        });
    }

    /// <summary>
    /// Verifies Razorpay HMAC-SHA256 signature and unlocks the purchased Course or Mock Test.
    /// </summary>
    [Authorize]
    [HttpPost("razorpay/verify")]
    public async Task<IActionResult> VerifyRazorpayPayment([FromBody] VerifyRazorpayPaymentRequest req)
    {
        var userId = GetUserId();
        var settings = await _payments.GetRazorpaySettingsAsync();

        var expectedSignature = ComputeHmacSha256(
            $"{req.RazorpayOrderId}|{req.RazorpayPaymentId}",
            settings.KeySecret
        );

        if (!string.Equals(expectedSignature, req.RazorpaySignature, StringComparison.OrdinalIgnoreCase))
            return BadRequest(new { verified = false, message = "Invalid Razorpay payment signature." });

        if (req.ItemType.Equals("Course", StringComparison.OrdinalIgnoreCase))
        {
            var course = await _courses.GetByIdAsync(req.ItemId);
            if (course == null) return NotFound(new { message = "Course not found." });

            await _subs.RecordOrderAsync(userId, "Course", course.Id, course.Price, "Razorpay");
            await _learning.EnrollAsync(userId, course.Id);
            return Ok(new { verified = true, message = $"Payment verified! Enrolled in {course.Title}." });
        }

        if (req.ItemType.Equals("MockTest", StringComparison.OrdinalIgnoreCase))
        {
            var mock = await _mocks.GetByIdWithQuestionsAsync(req.ItemId);
            if (mock == null) return NotFound(new { message = "Mock test not found." });

            await _subs.RecordOrderAsync(userId, "MockTest", mock.Id, mock.Price, "Razorpay");
            return Ok(new { verified = true, message = $"Payment verified! Unlocked {mock.Title}." });
        }

        return BadRequest(new { message = "Invalid itemType." });
    }

    private static string ComputeHmacSha256(string payload, string secret)
    {
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(secret));
        var hash = hmac.ComputeHash(Encoding.UTF8.GetBytes(payload));
        return Convert.ToHexString(hash).ToLowerInvariant();
    }
}
