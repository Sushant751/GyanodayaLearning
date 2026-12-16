using System.Security.Cryptography;
using System.Text;

namespace SkillSpark.Api.Services;

public interface IVideoTokenService
{
    string SignStreamUrl(string? videoUrl, int userId, int validMinutes = 20);
    bool ValidateToken(string fileName, long exp, int uid, string sig);
}

/// <summary>
/// Generates and validates short-lived HMAC-SHA256 signed URLs for authenticated video streaming.
/// Prevents direct unauthenticated access or link sharing of local/free-hosted video files.
/// </summary>
public class VideoTokenService : IVideoTokenService
{
    private readonly byte[] _secretBytes;

    public VideoTokenService(IConfiguration config)
    {
        var key = config["VideoStorage:SigningKey"]
            ?? config["Jwt:Key"]
            ?? "SkillSpark_SuperSecret_JwtKey_2026_ChangeInProduction_!@#";
        _secretBytes = Encoding.UTF8.GetBytes($"video-stream-auth::{key}");
    }

    public string SignStreamUrl(string? videoUrl, int userId, int validMinutes = 20)
    {
        if (string.IsNullOrWhiteSpace(videoUrl)) return string.Empty;

        const string prefix = "/api/videos/stream/";
        if (!videoUrl.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
            return videoUrl;

        var rawPath = videoUrl.Split('?')[0];
        var fileName = Path.GetFileName(rawPath);
        if (string.IsNullOrWhiteSpace(fileName)) return videoUrl;

        var exp = DateTimeOffset.UtcNow.AddMinutes(validMinutes).ToUnixTimeSeconds();
        var sig = ComputeSignature(fileName, exp, userId);

        return $"{prefix}{Uri.EscapeDataString(fileName)}?exp={exp}&uid={userId}&sig={sig}";
    }

    public bool ValidateToken(string fileName, long exp, int uid, string sig)
    {
        if (string.IsNullOrWhiteSpace(fileName) || string.IsNullOrWhiteSpace(sig))
            return false;

        if (DateTimeOffset.UtcNow.ToUnixTimeSeconds() > exp)
            return false;

        var safeFileName = Path.GetFileName(fileName);
        var expected = ComputeSignature(safeFileName, exp, uid);

        var expectedBytes = Encoding.UTF8.GetBytes(expected);
        var actualBytes = Encoding.UTF8.GetBytes(sig);

        return expectedBytes.Length == actualBytes.Length
            && CryptographicOperations.FixedTimeEquals(expectedBytes, actualBytes);
    }

    private string ComputeSignature(string fileName, long exp, int uid)
    {
        var payload = $"{fileName}|{exp}|{uid}";
        using var hmac = new HMACSHA256(_secretBytes);
        var hash = hmac.ComputeHash(Encoding.UTF8.GetBytes(payload));
        return Convert.ToBase64String(hash)
            .Replace('+', '-')
            .Replace('/', '_')
            .TrimEnd('=');
    }
}
