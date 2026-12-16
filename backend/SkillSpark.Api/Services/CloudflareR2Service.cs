using System.Globalization;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using SkillSpark.Api.Models;
using SkillSpark.Api.Repositories;

namespace SkillSpark.Api.Services;

/// <summary>
/// Zero-dependency S3 / Cloudflare R2 AWS Signature Version 4 (SigV4) client.
/// Supports private bucket uploads (PUT with UNSIGNED-PAYLOAD streaming),
/// short-lived expiring Pre-Signed GET URLs for authenticated video playback,
/// and connection verification (HEAD/List bucket).
/// </summary>
public class CloudflareR2Service
{
    private readonly IHttpClientFactory _httpClientFactory;

    public CloudflareR2Service(IHttpClientFactory httpClientFactory)
    {
        _httpClientFactory = httpClientFactory;
    }

    public static bool IsWorkerCdnMode(StorageSetting? cfg) =>
        cfg != null
        && cfg.IsActive
        && cfg.Provider.Equals("CloudflareR2", StringComparison.OrdinalIgnoreCase)
        && !string.IsNullOrWhiteSpace(cfg.CdnBaseUrl)
        && !string.IsNullOrWhiteSpace(cfg.SecretKey);

    public static bool IsConfigured(StorageSetting? cfg) =>
        IsWorkerCdnMode(cfg)
        || (cfg != null
            && cfg.IsActive
            && cfg.Provider.Equals("CloudflareR2", StringComparison.OrdinalIgnoreCase)
            && !string.IsNullOrWhiteSpace(cfg.EndpointUrl)
            && !string.IsNullOrWhiteSpace(cfg.BucketOrLibraryId)
            && !string.IsNullOrWhiteSpace(cfg.AccessKey)
            && !string.IsNullOrWhiteSpace(cfg.SecretKey));

    public async Task<VideoUploadResult> UploadVideoAsync(
        StorageSetting cfg,
        IFormFile file,
        CancellationToken ct = default)
    {
        if (file == null || file.Length == 0)
            throw new ArgumentException("Please select a valid video file.");

        var allowed = (cfg.AllowedExtensions ?? ".mp4,.webm,.mov,.m4v")
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(e => e.StartsWith('.') ? e.ToLowerInvariant() : "." + e.ToLowerInvariant())
            .ToHashSet();

        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (!allowed.Contains(ext))
            throw new ArgumentException($"Unsupported video format '{ext}'. Allowed: {string.Join(", ", allowed)}");

        var maxBytes = (long)(cfg.MaxUploadSizeMb > 0 ? cfg.MaxUploadSizeMb : 500) * 1024L * 1024L;
        if (file.Length > maxBytes)
            throw new ArgumentException($"File exceeds maximum upload limit ({cfg.MaxUploadSizeMb} MB).");

        var baseName = Path.GetFileNameWithoutExtension(file.FileName);
        var cleanBase = new string(baseName.Where(c => char.IsLetterOrDigit(c) || c == '-' || c == '_').Take(40).ToArray());
        if (string.IsNullOrWhiteSpace(cleanBase)) cleanBase = "lecture";

        var objectKey = $"{cleanBase}_{DateTime.UtcNow:yyyyMMddHHmmss}_{Guid.NewGuid():N}"[..Math.Min(72, cleanBase.Length + 28)] + ext;
        var contentType = ext switch
        {
            ".mp4" or ".m4v" => "video/mp4",
            ".webm" => "video/webm",
            ".mov" => "video/quicktime",
            _ => "application/octet-stream"
        };

        if (IsWorkerCdnMode(cfg))
        {
            var cdnBase = cfg.CdnBaseUrl.Trim().TrimEnd('/');
            var cdnUri = new Uri($"{cdnBase}/upload/{Uri.EscapeDataString(objectKey)}");
            using var cdnReq = new HttpRequestMessage(HttpMethod.Put, cdnUri);
            await using var cdnStream = file.OpenReadStream();
            cdnReq.Content = new StreamContent(cdnStream);
            cdnReq.Content.Headers.ContentType = new MediaTypeHeaderValue(contentType);
            cdnReq.Content.Headers.ContentLength = file.Length;
            cdnReq.Headers.Add("X-Upload-Secret", cfg.SecretKey.Trim());

            var cdnClient = _httpClientFactory.CreateClient("CloudflareCdn");
            cdnClient.Timeout = TimeSpan.FromMinutes(15);
            using var cdnResp = await cdnClient.SendAsync(cdnReq, ct);
            if (!cdnResp.IsSuccessStatusCode)
            {
                var errBody = await cdnResp.Content.ReadAsStringAsync(ct);
                throw new InvalidOperationException($"Cloudflare CDN Worker upload failed ({(int)cdnResp.StatusCode}): {errBody}");
            }

            return new VideoUploadResult(
                objectKey,
                $"r2://{objectKey}",
                file.Length,
                "CloudflareR2-CDN"
            );
        }

        var endpoint = NormalizeEndpoint(cfg.EndpointUrl, cfg.BucketOrLibraryId);
        var bucket = cfg.BucketOrLibraryId.Trim();
        var region = string.IsNullOrWhiteSpace(cfg.Region) ? "auto" : cfg.Region.Trim();

        var requestUri = new Uri($"{endpoint}/{Uri.EscapeDataString(bucket)}/{Uri.EscapeDataString(objectKey)}");
        var now = DateTime.UtcNow;

        using var req = new HttpRequestMessage(HttpMethod.Put, requestUri);
        await using var stream = file.OpenReadStream();
        req.Content = new StreamContent(stream);
        req.Content.Headers.ContentType = new MediaTypeHeaderValue(contentType);
        req.Content.Headers.ContentLength = file.Length;

        SignRequestHeaders(req, cfg.AccessKey.Trim(), cfg.SecretKey.Trim(), region, now, "UNSIGNED-PAYLOAD");

        var client = _httpClientFactory.CreateClient();
        client.Timeout = TimeSpan.FromMinutes(15);
        using var resp = await client.SendAsync(req, ct);
        if (!resp.IsSuccessStatusCode)
        {
            var errBody = await resp.Content.ReadAsStringAsync(ct);
            throw new InvalidOperationException($"Cloudflare R2 upload failed ({(int)resp.StatusCode}): {errBody}");
        }

        // Store logical private key "r2://{objectKey}" in DB — never a public URL
        return new VideoUploadResult(
            objectKey,
            $"r2://{objectKey}",
            file.Length,
            contentType
        );
    }

    /// <summary>
    /// Generates an AWS SigV4 expiring Pre-Signed GET URL directly to the private Cloudflare R2 bucket.
    /// Supports full HTTP 206 Range requests for video seeking & pause-resume with zero backend bandwidth load.
    /// </summary>
    public string GeneratePresignedGetUrl(StorageSetting cfg, string r2VideoUrl, int validMinutes = 20, int userId = 0)
    {
        if (string.IsNullOrWhiteSpace(r2VideoUrl)) return string.Empty;

        var objectKey = r2VideoUrl.StartsWith("r2://", StringComparison.OrdinalIgnoreCase)
            ? r2VideoUrl["r2://".Length..].TrimStart('/')
            : Path.GetFileName(r2VideoUrl);

        if (IsWorkerCdnMode(cfg))
        {
            var cdnBase = cfg.CdnBaseUrl.Trim().TrimEnd('/');
            var exp = DateTimeOffset.UtcNow.AddMinutes(validMinutes).ToUnixTimeSeconds();
            var keyBytes = Encoding.UTF8.GetBytes($"r2-cdn-auth::{cfg.SecretKey.Trim()}");
            var payload = $"{objectKey}|{exp}|{userId}";
            var sigBytes = HmacSha256(keyBytes, payload);
            var sig = Convert.ToBase64String(sigBytes)
                .Replace('+', '-')
                .Replace('/', '_')
                .TrimEnd('=');
            return $"{cdnBase}/video/{Uri.EscapeDataString(objectKey)}?exp={exp}&uid={userId}&sig={sig}";
        }

        var endpoint = NormalizeEndpoint(cfg.EndpointUrl, cfg.BucketOrLibraryId);
        var bucket = cfg.BucketOrLibraryId.Trim();
        var region = string.IsNullOrWhiteSpace(cfg.Region) ? "auto" : cfg.Region.Trim();
        var accessKey = cfg.AccessKey.Trim();
        var secretKey = cfg.SecretKey.Trim();

        var uri = new Uri($"{endpoint}/{Uri.EscapeDataString(bucket)}/{Uri.EscapeDataString(objectKey)}");
        var now = DateTime.UtcNow;
        var amzDate = now.ToString("yyyyMMdd'T'HHmmss'Z'", CultureInfo.InvariantCulture);
        var dateStamp = now.ToString("yyyyMMdd", CultureInfo.InvariantCulture);
        var expiresSeconds = Math.Clamp(validMinutes * 60, 60, 86400);

        var credentialScope = $"{dateStamp}/{region}/s3/aws4_request";
        var credential = $"{accessKey}/{credentialScope}";

        var queryParams = new SortedDictionary<string, string>(StringComparer.Ordinal)
        {
            ["X-Amz-Algorithm"] = "AWS4-HMAC-SHA256",
            ["X-Amz-Credential"] = credential,
            ["X-Amz-Date"] = amzDate,
            ["X-Amz-Expires"] = expiresSeconds.ToString(CultureInfo.InvariantCulture),
            ["X-Amz-SignedHeaders"] = "host"
        };

        var canonicalQuery = string.Join("&", queryParams.Select(kvp =>
            $"{AwsUrlEncode(kvp.Key)}={AwsUrlEncode(kvp.Value)}"));

        var hostHeader = uri.IsDefaultPort ? uri.Host : $"{uri.Host}:{uri.Port}";
        var canonicalUri = uri.AbsolutePath;
        var canonicalHeaders = $"host:{hostHeader}\n";
        var signedHeaders = "host";

        var canonicalRequest = string.Join("\n",
            "GET",
            canonicalUri,
            canonicalQuery,
            canonicalHeaders,
            signedHeaders,
            "UNSIGNED-PAYLOAD");

        var stringToSign = string.Join("\n",
            "AWS4-HMAC-SHA256",
            amzDate,
            credentialScope,
            Sha256Hex(canonicalRequest));

        var signingKey = DeriveSigningKey(secretKey, dateStamp, region, "s3");
        var signature = HmacSha256Hex(signingKey, stringToSign);

        return $"{uri.GetLeftPart(UriPartial.Path)}?{canonicalQuery}&X-Amz-Signature={signature}";
    }

    public async Task<(int Count, double TotalSizeMb)> GetCdnBucketStatsAsync(StorageSetting cfg, CancellationToken ct = default)
    {
        if (!IsWorkerCdnMode(cfg)) return (0, 0);
        try
        {
            var cdnBase = cfg.CdnBaseUrl.Trim().TrimEnd('/');
            using var req = new HttpRequestMessage(HttpMethod.Get, $"{cdnBase}/health");
            req.Headers.Add("X-Upload-Secret", cfg.SecretKey.Trim());
            var client = _httpClientFactory.CreateClient("CloudflareCdn");
            client.Timeout = TimeSpan.FromSeconds(10);
            using var resp = await client.SendAsync(req, ct);
            if (!resp.IsSuccessStatusCode) return (0, 0);

            var json = await resp.Content.ReadAsStringAsync(ct);
            using var doc = System.Text.Json.JsonDocument.Parse(json);
            var root = doc.RootElement;
            var count = root.TryGetProperty("totalCount", out var tc)
                ? tc.GetInt32()
                : root.TryGetProperty("sampleObjectCount", out var sc) ? sc.GetInt32() : 0;
            var mb = root.TryGetProperty("totalSizeMb", out var tm) ? tm.GetDouble() : 0;
            return (count, Math.Round(mb, 2));
        }
        catch
        {
            return (0, 0);
        }
    }

    public async Task<(bool Ok, string Message)> TestConnectionAsync(StorageSetting cfg, CancellationToken ct = default)
    {
        if (!IsConfigured(cfg))
            return (false, "Fill in either CDN Base URL + Secret Key (Worker CDN mode for India), OR Endpoint URL + Bucket + Access Key + Secret Key (Direct R2 mode).");

        if (IsWorkerCdnMode(cfg))
        {
            try
            {
                var cdnBase = cfg.CdnBaseUrl.Trim().TrimEnd('/');
                using var req = new HttpRequestMessage(HttpMethod.Get, $"{cdnBase}/health");
                req.Headers.Add("X-Upload-Secret", cfg.SecretKey.Trim());
                var client = _httpClientFactory.CreateClient("CloudflareCdn");
                client.Timeout = TimeSpan.FromSeconds(15);
                using var resp = await client.SendAsync(req, ct);
                var body = await resp.Content.ReadAsStringAsync(ct);
                if (resp.IsSuccessStatusCode)
                    return (true, $"Connected to Cloudflare R2 CDN Worker ({cdnBase}) successfully! Works across all Indian ISPs.");
                return (false, $"CDN Worker returned HTTP {(int)resp.StatusCode}: {(body.Length > 180 ? body[..180] : body)}");
            }
            catch (Exception ex)
            {
                var inner = ex.InnerException?.InnerException?.Message ?? ex.InnerException?.Message;
                return (false, $"CDN Worker connection failed: {ex.Message}" + (string.IsNullOrWhiteSpace(inner) ? "" : $" ({inner})"));
            }
        }

        try
        {
            var bucket = cfg.BucketOrLibraryId.Trim();
            var endpoint = NormalizeEndpoint(cfg.EndpointUrl, bucket);
            var region = string.IsNullOrWhiteSpace(cfg.Region) ? "auto" : cfg.Region.Trim();

            if (Uri.TryCreate(endpoint, UriKind.Absolute, out var epUri))
            {
                if (epUri.Host.Equals("r2.cloudflarestorage.com", StringComparison.OrdinalIgnoreCase))
                    return (false, "Endpoint URL must include your Cloudflare Account ID: https://<account-id>.r2.cloudflarestorage.com");

                var hostParts = epUri.Host.Split('.');
                if (epUri.Host.EndsWith(".r2.cloudflarestorage.com", StringComparison.OrdinalIgnoreCase) && hostParts.Length > 4)
                    return (false, "Do not put the bucket name before the Account ID. Use: https://<account-id>.r2.cloudflarestorage.com");
            }

            var uri = new Uri($"{endpoint}/{Uri.EscapeDataString(bucket)}?list-type=2&max-keys=1");
            using var req = new HttpRequestMessage(HttpMethod.Get, uri);
            SignRequestHeaders(req, cfg.AccessKey.Trim(), cfg.SecretKey.Trim(), region, DateTime.UtcNow, "UNSIGNED-PAYLOAD");

            var client = _httpClientFactory.CreateClient();
            client.Timeout = TimeSpan.FromSeconds(15);
            using var resp = await client.SendAsync(req, ct);

            if (resp.IsSuccessStatusCode)
                return (true, $"Connected to Cloudflare R2 bucket '{bucket}' successfully! Ready for authenticated video uploads & streaming.");

            var err = await resp.Content.ReadAsStringAsync(ct);
            return (false, $"Cloudflare R2 returned HTTP {(int)resp.StatusCode}: {(err.Length > 180 ? err[..180] : err)}");
        }
        catch (Exception ex)
        {
            var inner = ex.InnerException?.InnerException?.Message ?? ex.InnerException?.Message;
            var detail = string.IsNullOrWhiteSpace(inner) ? ex.Message : $"{ex.Message} ({inner})";
            return (false, $"Connection failed: {detail}");
        }
    }

    private static string NormalizeEndpoint(string url, string? bucket = null)
    {
        var clean = url.Trim().TrimEnd('/');
        if (!string.IsNullOrWhiteSpace(bucket))
        {
            var suffix = "/" + bucket.Trim();
            if (clean.EndsWith(suffix, StringComparison.OrdinalIgnoreCase))
                clean = clean[..^suffix.Length];
        }
        return clean;
    }

    private static void SignRequestHeaders(
        HttpRequestMessage req,
        string accessKey,
        string secretKey,
        string region,
        DateTime utcNow,
        string payloadHash)
    {
        var uri = req.RequestUri!;
        var amzDate = utcNow.ToString("yyyyMMdd'T'HHmmss'Z'", CultureInfo.InvariantCulture);
        var dateStamp = utcNow.ToString("yyyyMMdd", CultureInfo.InvariantCulture);
        var hostHeader = uri.IsDefaultPort ? uri.Host : $"{uri.Host}:{uri.Port}";

        req.Headers.Host = hostHeader;
        req.Headers.Remove("x-amz-date");
        req.Headers.Remove("x-amz-content-sha256");
        req.Headers.Add("x-amz-date", amzDate);
        req.Headers.Add("x-amz-content-sha256", payloadHash);

        var canonicalQuery = BuildCanonicalQuery(uri.Query);
        var canonicalHeaders = $"host:{hostHeader}\nx-amz-content-sha256:{payloadHash}\nx-amz-date:{amzDate}\n";
        var signedHeaders = "host;x-amz-content-sha256;x-amz-date";

        var canonicalRequest = string.Join("\n",
            req.Method.Method.ToUpperInvariant(),
            uri.AbsolutePath,
            canonicalQuery,
            canonicalHeaders,
            signedHeaders,
            payloadHash);

        var credentialScope = $"{dateStamp}/{region}/s3/aws4_request";
        var stringToSign = string.Join("\n",
            "AWS4-HMAC-SHA256",
            amzDate,
            credentialScope,
            Sha256Hex(canonicalRequest));

        var signingKey = DeriveSigningKey(secretKey, dateStamp, region, "s3");
        var signature = HmacSha256Hex(signingKey, stringToSign);

        req.Headers.TryAddWithoutValidation(
            "Authorization",
            $"AWS4-HMAC-SHA256 Credential={accessKey}/{credentialScope}, SignedHeaders={signedHeaders}, Signature={signature}");
    }

    private static string BuildCanonicalQuery(string rawQuery)
    {
        if (string.IsNullOrWhiteSpace(rawQuery)) return string.Empty;
        var trimmed = rawQuery.TrimStart('?');
        if (string.IsNullOrWhiteSpace(trimmed)) return string.Empty;

        var pairs = trimmed.Split('&', StringSplitOptions.RemoveEmptyEntries)
            .Select(p =>
            {
                var idx = p.IndexOf('=');
                var k = idx >= 0 ? Uri.UnescapeDataString(p[..idx]) : Uri.UnescapeDataString(p);
                var v = idx >= 0 ? Uri.UnescapeDataString(p[(idx + 1)..]) : string.Empty;
                return new KeyValuePair<string, string>(AwsUrlEncode(k), AwsUrlEncode(v));
            })
            .OrderBy(kv => kv.Key, StringComparer.Ordinal)
            .ThenBy(kv => kv.Value, StringComparer.Ordinal);

        return string.Join("&", pairs.Select(kv => $"{kv.Key}={kv.Value}"));
    }

    private static byte[] DeriveSigningKey(string secretKey, string dateStamp, string region, string service)
    {
        var kDate = HmacSha256(Encoding.UTF8.GetBytes("AWS4" + secretKey), dateStamp);
        var kRegion = HmacSha256(kDate, region);
        var kService = HmacSha256(kRegion, service);
        return HmacSha256(kService, "aws4_request");
    }

    private static byte[] HmacSha256(byte[] key, string data)
    {
        using var hmac = new HMACSHA256(key);
        return hmac.ComputeHash(Encoding.UTF8.GetBytes(data));
    }

    private static string HmacSha256Hex(byte[] key, string data) =>
        Convert.ToHexString(HmacSha256(key, data)).ToLowerInvariant();

    private static string Sha256Hex(string data) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(data))).ToLowerInvariant();

    private static string AwsUrlEncode(string value)
    {
        var sb = new StringBuilder();
        foreach (var b in Encoding.UTF8.GetBytes(value))
        {
            var c = (char)b;
            if ((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '-' || c == '_' || c == '.' || c == '~')
                sb.Append(c);
            else
                sb.Append('%').Append(b.ToString("X2", CultureInfo.InvariantCulture));
        }
        return sb.ToString();
    }
}
