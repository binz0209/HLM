using System.Text.Json.Serialization;
using MaiVangDaNang.Api.Models;
using MaiVangDaNang.Api.Services;
using Microsoft.Extensions.Options;

var builder = WebApplication.CreateBuilder(args);

// Bind dynamically to Render's PORT environment variable when present
var renderPort = Environment.GetEnvironmentVariable("PORT");
if (!string.IsNullOrWhiteSpace(renderPort) && int.TryParse(renderPort, out var port))
{
    builder.WebHost.UseUrls($"http://0.0.0.0:{port}");
}

builder.Services
    .AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    });

builder.Services.AddMemoryCache();

builder.Services.AddHttpClient<IOpenMeteoWeatherService, OpenMeteoWeatherService>(client =>
{
    client.Timeout = TimeSpan.FromSeconds(25);
    client.DefaultRequestHeaders.UserAgent.ParseAdd("MaiVangDaNang/1.0");
});

builder.Services.Configure<GeminiOptions>(
    builder.Configuration.GetSection(GeminiOptions.SectionName));

builder.Services.AddHttpClient<IGeminiExplanationService, GeminiExplanationService>((sp, client) =>
{
    var geminiOptions = sp.GetRequiredService<IOptions<GeminiOptions>>().Value;
    var timeoutSeconds = Math.Clamp(geminiOptions.TimeoutSeconds, 5, 120);
    client.Timeout = TimeSpan.FromSeconds(timeoutSeconds);
    client.DefaultRequestHeaders.UserAgent.ParseAdd("MaiVangDaNang/1.0");
});

builder.Services.AddScoped<IDefoliationCalculatorService, DefoliationCalculatorService>();

var allowedOriginsEnv = builder.Configuration["AllowedOrigins"];
var configuredOrigins = string.IsNullOrWhiteSpace(allowedOriginsEnv)
    ? new[] { "http://localhost:5173", "http://127.0.0.1:5173" }
    : allowedOriginsEnv
        .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
        .Select(o => o.TrimEnd('/'))
        .ToArray();

builder.Services.AddCors(options =>
{
    options.AddPolicy("FrontendCors", policy =>
    {
        policy
            .SetIsOriginAllowed(origin =>
            {
                if (string.IsNullOrWhiteSpace(origin)) return false;
                var normalized = origin.TrimEnd('/');
                if (configuredOrigins.Contains(normalized, StringComparer.OrdinalIgnoreCase))
                {
                    return true;
                }

                // Allow Vercel preview & production deployments cleanly
                if (Uri.TryCreate(normalized, UriKind.Absolute, out var uri))
                {
                    return uri.Scheme == Uri.UriSchemeHttps &&
                           uri.Host.EndsWith(".vercel.app", StringComparison.OrdinalIgnoreCase);
                }

                return false;
            })
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

var app = builder.Build();

app.UseCors("FrontendCors");
app.MapGet("/health", () => Results.Ok(new { status = "ok" }));
app.MapControllers();

app.Run();
