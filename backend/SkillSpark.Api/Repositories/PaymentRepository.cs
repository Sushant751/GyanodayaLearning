using System.Data;
using Dapper;
using SkillSpark.Api.Data;

namespace SkillSpark.Api.Repositories;

public class PaymentSetting
{
    public int Id { get; set; }
    public string Provider { get; set; } = "Razorpay";
    public string ApiBaseUrl { get; set; } = "https://api.razorpay.com/v1";
    public string CheckoutScriptUrl { get; set; } = "https://checkout.razorpay.com/v1/checkout.js";
    public string KeyId { get; set; } = string.Empty;
    public string KeySecret { get; set; } = string.Empty;
    public string Currency { get; set; } = "INR";
    public bool IsEnabled { get; set; } = true;
    public DateTime UpdatedAt { get; set; }
}

public record UpdatePaymentSettingRequest(
    string ApiBaseUrl,
    string CheckoutScriptUrl,
    string KeyId,
    string KeySecret,
    string Currency,
    bool IsEnabled
);

public class PaymentRepository
{
    private readonly IDbConnectionFactory _db;

    public PaymentRepository(IDbConnectionFactory db)
    {
        _db = db;
    }

    public async Task<PaymentSetting> GetRazorpaySettingsAsync()
    {
        using var conn = _db.CreateConnection();
        return await conn.QuerySingleAsync<PaymentSetting>(
            "dbo.sp_PaymentSettings_GetRazorpay",
            commandType: CommandType.StoredProcedure);
    }

    public async Task<PaymentSetting> UpdateRazorpaySettingsAsync(UpdatePaymentSettingRequest req)
    {
        using var conn = _db.CreateConnection();
        return await conn.QuerySingleAsync<PaymentSetting>(
            "dbo.sp_PaymentSettings_UpdateRazorpay",
            new
            {
                ApiBaseUrl = string.IsNullOrWhiteSpace(req.ApiBaseUrl) ? "https://api.razorpay.com/v1" : req.ApiBaseUrl.Trim().TrimEnd('/'),
                CheckoutScriptUrl = string.IsNullOrWhiteSpace(req.CheckoutScriptUrl) ? "https://checkout.razorpay.com/v1/checkout.js" : req.CheckoutScriptUrl.Trim(),
                KeyId = req.KeyId?.Trim() ?? string.Empty,
                KeySecret = req.KeySecret?.Trim() ?? string.Empty,
                Currency = string.IsNullOrWhiteSpace(req.Currency) ? "INR" : req.Currency.Trim().ToUpperInvariant(),
                req.IsEnabled
            },
            commandType: CommandType.StoredProcedure);
    }
}
