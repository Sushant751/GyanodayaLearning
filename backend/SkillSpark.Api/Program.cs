using System.Security.Cryptography.X509Certificates;
using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.IdentityModel.Tokens;
using SkillSpark.Api.Data;
using SkillSpark.Api.Repositories;
using SkillSpark.Api.Services;

var builder = WebApplication.CreateBuilder(args);

// Controllers & Swagger
builder.Services.AddControllers();
builder.Services.AddHttpClient();
builder.Services.AddHttpClient("CloudflareCdn").ConfigurePrimaryHttpMessageHandler(() =>
{
    var handler = new SocketsHttpHandler();
    var sslCertFile = Environment.GetEnvironmentVariable("SSL_CERT_FILE");
    if (!string.IsNullOrWhiteSpace(sslCertFile) && File.Exists(sslCertFile))
    {
        var customRoots = new X509Certificate2Collection();
        customRoots.ImportFromPemFile(sslCertFile);
        var policy = new X509ChainPolicy
        {
            TrustMode = X509ChainTrustMode.CustomRootTrust,
            RevocationMode = X509RevocationMode.NoCheck
        };
        policy.CustomTrustStore.AddRange(customRoots);
        handler.SslOptions.CertificateChainPolicy = policy;
    }
    return handler;
});
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// Large video upload limits (up to 500MB)
builder.Services.Configure<FormOptions>(options =>
{
    options.MultipartBodyLengthLimit = 524_288_000;
});

// Dapper SQL Server Connection Factory & Repositories (No EF Core, No LINQ-to-SQL)
builder.Services.AddSingleton<IDbConnectionFactory, SqlConnectionFactory>();
builder.Services.AddSingleton<DatabaseInitializer>();
builder.Services.AddScoped<UserRepository>();
builder.Services.AddScoped<CourseRepository>();
builder.Services.AddScoped<LearningRepository>();
builder.Services.AddScoped<MockTestRepository>();
builder.Services.AddScoped<SubscriptionRepository>();
builder.Services.AddScoped<PaymentRepository>();
builder.Services.AddScoped<StorageSettingsRepository>();
builder.Services.AddScoped<PayrollRepository>();
builder.Services.AddScoped<AccessRepository>();

// Video Storage & Auth Services
builder.Services.AddSingleton<IVideoStorageService, LocalVideoStorageService>();
builder.Services.AddSingleton<IVideoTokenService, VideoTokenService>();
builder.Services.AddSingleton<CloudflareR2Service>();
builder.Services.AddSingleton<IJwtService, JwtService>();

// JWT Authentication
var jwtKey = builder.Configuration["Jwt:Key"] ?? "SkillSpark_SuperSecret_JwtKey_2026_ChangeInProduction_!@#";
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"] ?? "SkillSpark.Api",
            ValidAudience = builder.Configuration["Jwt:Audience"] ?? "SkillSpark.Client",
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey))
        };
    });

builder.Services.AddAuthorization();

// CORS for React Vite frontend (Localhost + Vercel deployments + configured custom domains)
var extraOrigins = (builder.Configuration["Cors:AllowedOrigins"] ?? string.Empty)
    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

builder.Services.AddCors(options =>
{
    options.AddPolicy("FrontendPolicy", policy =>
    {
        policy.SetIsOriginAllowed(origin =>
              {
                  if (!Uri.TryCreate(origin, UriKind.Absolute, out var uri)) return false;
                  if (uri.Host.Equals("localhost", StringComparison.OrdinalIgnoreCase)
                      || uri.Host.Equals("127.0.0.1", StringComparison.OrdinalIgnoreCase)
                      || uri.Host.EndsWith(".vercel.app", StringComparison.OrdinalIgnoreCase)
                      || uri.Host.EndsWith(".pages.dev", StringComparison.OrdinalIgnoreCase))
                      return true;
                  return extraOrigins.Any(o => o.Equals(origin, StringComparison.OrdinalIgnoreCase));
              })
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

var app = builder.Build();

// Initialize SQL Server database & seed demo courses via Dapper
using (var scope = app.Services.CreateScope())
{
    var initializer = scope.ServiceProvider.GetRequiredService<DatabaseInitializer>();
    await initializer.InitializeAsync();
}

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors("FrontendPolicy");
app.UseAuthentication();
app.UseAuthorization();
app.MapGet("/api/health", () => Results.Ok(new
{
    status = "Healthy",
    service = "Gyanodaya Learning API",
    utcTime = DateTime.UtcNow
}));
app.MapControllers();

app.Run();
