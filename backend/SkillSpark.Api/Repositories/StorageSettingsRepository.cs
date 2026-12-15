using System.Data;
using Dapper;
using SkillSpark.Api.Data;

namespace SkillSpark.Api.Repositories;

public class StorageSetting
{
    public int Id { get; set; }
    public string Provider { get; set; } = "LocalDisk";
    public string LocalRootPath { get; set; } = "App_Data/Videos";
    public string EndpointUrl { get; set; } = string.Empty;
    public string BucketOrLibraryId { get; set; } = string.Empty;
    public string Region { get; set; } = string.Empty;
    public string AccessKey { get; set; } = string.Empty;
    public string SecretKey { get; set; } = string.Empty;
    public string CdnBaseUrl { get; set; } = string.Empty;
    public int MaxUploadSizeMb { get; set; } = 500;
    public string AllowedExtensions { get; set; } = ".mp4,.webm,.mov,.m4v";
    public bool IsActive { get; set; } = true;
    public DateTime UpdatedAt { get; set; }
}

public record UpdateStorageSettingsRequest(
    string Provider,
    string LocalRootPath,
    string EndpointUrl,
    string BucketOrLibraryId,
    string Region,
    string AccessKey,
    string SecretKey,
    string CdnBaseUrl,
    int MaxUploadSizeMb,
    string AllowedExtensions,
    bool IsActive
);

public class StorageSettingsRepository
{
    private readonly IDbConnectionFactory _db;

    public StorageSettingsRepository(IDbConnectionFactory db)
    {
        _db = db;
    }

    public async Task<StorageSetting> GetAsync()
    {
        using var conn = _db.CreateConnection();
        return await conn.QuerySingleAsync<StorageSetting>(
            "dbo.sp_StorageSettings_Get",
            commandType: CommandType.StoredProcedure);
    }

    public async Task<StorageSetting> UpdateAsync(UpdateStorageSettingsRequest req)
    {
        using var conn = _db.CreateConnection();
        return await conn.QuerySingleAsync<StorageSetting>(
            "dbo.sp_StorageSettings_Update",
            new
            {
                Provider = string.IsNullOrWhiteSpace(req.Provider) ? "LocalDisk" : req.Provider.Trim(),
                LocalRootPath = string.IsNullOrWhiteSpace(req.LocalRootPath) ? "App_Data/Videos" : req.LocalRootPath.Trim(),
                EndpointUrl = req.EndpointUrl?.Trim().TrimEnd('/') ?? string.Empty,
                BucketOrLibraryId = req.BucketOrLibraryId?.Trim() ?? string.Empty,
                Region = req.Region?.Trim() ?? string.Empty,
                AccessKey = req.AccessKey?.Trim() ?? string.Empty,
                SecretKey = req.SecretKey?.Trim() ?? string.Empty,
                CdnBaseUrl = req.CdnBaseUrl?.Trim().TrimEnd('/') ?? string.Empty,
                MaxUploadSizeMb = req.MaxUploadSizeMb <= 0 ? 500 : req.MaxUploadSizeMb,
                AllowedExtensions = string.IsNullOrWhiteSpace(req.AllowedExtensions) ? ".mp4,.webm,.mov,.m4v" : req.AllowedExtensions.Trim(),
                req.IsActive
            },
            commandType: CommandType.StoredProcedure);
    }
}
