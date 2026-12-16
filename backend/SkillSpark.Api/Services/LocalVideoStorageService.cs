using SkillSpark.Api.Models;

namespace SkillSpark.Api.Services;

/// <summary>
/// Pluggable video storage abstraction.
/// Default implementation: LocalVideoStorageService (disk storage + HTTP 206 Range Streaming).
/// Production cloud scaling: Implement this interface with Azure Blob Storage, AWS S3 + CloudFront,
/// or Cloudflare R2 / Mux / Bunny Stream without changing any controller or Dapper repository code.
/// </summary>
public interface IVideoStorageService
{
    string ProviderName { get; }
    Task<VideoUploadResult> SaveVideoAsync(IFormFile file, CancellationToken cancellationToken = default);
    (Stream Stream, string ContentType)? OpenVideoStream(string fileName);
    bool DeleteVideo(string fileName);
    List<VideoFileInfo> ListStoredVideos();
}

public record VideoFileInfo(string FileName, long SizeBytes, string StreamUrl, DateTime UploadedAt);

public class LocalVideoStorageService : IVideoStorageService
{
    private readonly string _rootPath;
    private readonly HashSet<string> _allowedExtensions;
    private readonly long _maxBytes;

    public string ProviderName => "LocalDisk-RangeStreaming";

    public LocalVideoStorageService(IWebHostEnvironment env, IConfiguration config)
    {
        var relativePath = config["VideoStorage:LocalRootPath"] ?? "App_Data/Videos";
        _rootPath = Path.IsPathRooted(relativePath)
            ? relativePath
            : Path.Combine(env.ContentRootPath, relativePath);

        Directory.CreateDirectory(_rootPath);

        var allowed = config.GetSection("VideoStorage:AllowedExtensions").Get<string[]>()
            ?? new[] { ".mp4", ".webm", ".mov", ".m4v" };
        _allowedExtensions = new HashSet<string>(allowed, StringComparer.OrdinalIgnoreCase);

        var maxMb = config.GetValue<long?>("VideoStorage:MaxFileSizeMB") ?? 500;
        _maxBytes = maxMb * 1024L * 1024L;
    }

    public async Task<VideoUploadResult> SaveVideoAsync(IFormFile file, CancellationToken cancellationToken = default)
    {
        if (file == null || file.Length == 0)
            throw new ArgumentException("Video file is empty.");

        if (file.Length > _maxBytes)
            throw new ArgumentException($"Video exceeds max size of {_maxBytes / (1024 * 1024)} MB.");

        var ext = Path.GetExtension(file.FileName);
        if (string.IsNullOrWhiteSpace(ext) || !_allowedExtensions.Contains(ext))
            throw new ArgumentException($"Unsupported video format '{ext}'. Allowed: {string.Join(", ", _allowedExtensions)}");

        var safeFileName = $"{DateTime.UtcNow:yyyyMMddHHmmss}_{Guid.NewGuid():N}{ext.ToLowerInvariant()}";
        var fullPath = Path.Combine(_rootPath, safeFileName);

        await using var stream = new FileStream(fullPath, FileMode.Create, FileAccess.Write, FileShare.None, 81920, useAsync: true);
        await file.CopyToAsync(stream, cancellationToken);

        return new VideoUploadResult(
            FileName: safeFileName,
            StreamUrl: $"/api/videos/stream/{safeFileName}",
            SizeBytes: file.Length,
            StorageProvider: ProviderName
        );
    }

    public (Stream Stream, string ContentType)? OpenVideoStream(string fileName)
    {
        var sanitized = Path.GetFileName(fileName);
        var fullPath = Path.Combine(_rootPath, sanitized);

        if (!File.Exists(fullPath))
            return null;

        var ext = Path.GetExtension(sanitized).ToLowerInvariant();
        var contentType = ext switch
        {
            ".mp4" or ".m4v" => "video/mp4",
            ".webm" => "video/webm",
            ".mov" => "video/quicktime",
            _ => "application/octet-stream"
        };

        var stream = new FileStream(fullPath, FileMode.Open, FileAccess.Read, FileShare.Read, 65536, useAsync: true);
        return (stream, contentType);
    }

    public bool DeleteVideo(string fileName)
    {
        var sanitized = Path.GetFileName(fileName);
        var fullPath = Path.Combine(_rootPath, sanitized);
        if (!File.Exists(fullPath)) return false;
        File.Delete(fullPath);
        return true;
    }

    public List<VideoFileInfo> ListStoredVideos()
    {
        if (!Directory.Exists(_rootPath)) return new List<VideoFileInfo>();
        return Directory.GetFiles(_rootPath)
            .Select(path => new FileInfo(path))
            .Where(f => _allowedExtensions.Contains(f.Extension.ToLowerInvariant()))
            .OrderByDescending(f => f.CreationTimeUtc)
            .Select(f => new VideoFileInfo(
                f.Name,
                f.Length,
                $"/api/videos/stream/{f.Name}",
                f.CreationTimeUtc
            ))
            .ToList();
    }
}
