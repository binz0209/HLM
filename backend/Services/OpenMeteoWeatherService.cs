using System.Collections.Concurrent;
using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using MaiVangDaNang.Api.Helpers;
using MaiVangDaNang.Api.Models;
using Microsoft.Extensions.Caching.Memory;

namespace MaiVangDaNang.Api.Services;

public sealed class OpenMeteoWeatherService : IOpenMeteoWeatherService
{
    private const double Latitude = 16.0544;
    private const double Longitude = 108.2022;
    private const double DefaultSunshineSeconds = 14400.0; // 4.0 hours
    private const string LastGoodCacheKey = "openmeteo_danang_dataset_last_good";
    private const int MaxRetries = 3;
    private static readonly TimeSpan CacheTtl = TimeSpan.FromHours(3);
    private static readonly TimeSpan LastGoodTtl = TimeSpan.FromDays(7);
    private static readonly ConcurrentDictionary<string, SemaphoreSlim> CacheLocks = new();

    private readonly HttpClient _httpClient;
    private readonly IMemoryCache _cache;
    private readonly ILogger<OpenMeteoWeatherService> _logger;

    public OpenMeteoWeatherService(
        HttpClient httpClient,
        IMemoryCache cache,
        ILogger<OpenMeteoWeatherService> logger)
    {
        _httpClient = httpClient;
        _cache = cache;
        _logger = logger;
    }

    public async Task<WeatherDataset> GetDaNangWeatherDatasetAsync(CancellationToken cancellationToken = default)
    {
        var today = VietnameseLunarCalendar.GetVietnamToday();
        var cacheKey = $"openmeteo_danang_dataset_{today:yyyy-MM-dd}";

        if (_cache.TryGetValue(cacheKey, out WeatherDataset? cached) && cached is not null)
        {
            _logger.LogInformation("Cache HIT for {CacheKey}. Serving cached Da Nang weather dataset (0 Open-Meteo requests).", cacheKey);
            return cached;
        }

        var gate = CacheLocks.GetOrAdd(cacheKey, _ => new SemaphoreSlim(1, 1));
        await gate.WaitAsync(cancellationToken);
        try
        {
            if (_cache.TryGetValue(cacheKey, out cached) && cached is not null)
            {
                _logger.LogInformation("Cache HIT for {CacheKey} after acquiring lock. Serving cached Da Nang weather dataset (0 Open-Meteo requests).", cacheKey);
                return cached;
            }

            var archiveEnd = today.AddDays(-5);
            var archiveStart = new DateOnly(today.Year - 11, 10, 1);

            var forecastUrl = string.Create(
                CultureInfo.InvariantCulture,
                $"https://api.open-meteo.com/v1/forecast?latitude={Latitude}&longitude={Longitude}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,sunshine_duration&timezone=Asia%2FBangkok&past_days=30&forecast_days=16");

            var archiveUrl = string.Create(
                CultureInfo.InvariantCulture,
                $"https://archive-api.open-meteo.com/v1/archive?latitude={Latitude}&longitude={Longitude}&start_date={archiveStart:yyyy-MM-dd}&end_date={archiveEnd:yyyy-MM-dd}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,sunshine_duration&timezone=Asia%2FBangkok");

            _logger.LogInformation("Cache MISS for {CacheKey}. Fetching forecast then consolidated 10-year archive from Open-Meteo...", cacheKey);

            try
            {
                // Fetch sequentially to avoid simultaneous burst rate-limiting (HTTP 429) on shared cloud IPs
                var forecastResponse = await FetchOpenMeteoWithRetryAsync(forecastUrl, "forecast", cancellationToken);
                var archiveResponse = await FetchOpenMeteoWithRetryAsync(archiveUrl, "archive", cancellationToken);

                var forecastMap = ParseDailySeries(forecastResponse, today, isForecastFeed: true);
                var rawArchiveMap = ParseDailySeries(archiveResponse, today, isForecastFeed: false);

                // Filter in memory via LINQ to retain only the relevant winter window (Oct–Mar)
                var archiveMap = rawArchiveMap
                    .Where(kvp => kvp.Key.Month is >= 10 or <= 3)
                    .ToDictionary(kvp => kvp.Key, kvp => kvp.Value);

                var actualArchiveEnd = rawArchiveMap.Count > 0 ? rawArchiveMap.Keys.Max() : archiveEnd;

                var dataset = new WeatherDataset
                {
                    ForecastAndObserved = forecastMap,
                    HistoricalArchive = archiveMap,
                    TodayVietnam = today,
                    ArchiveEndDate = actualArchiveEnd
                };

                _cache.Set(cacheKey, dataset, new MemoryCacheEntryOptions
                {
                    AbsoluteExpirationRelativeToNow = CacheTtl
                });
                _cache.Set(LastGoodCacheKey, dataset, new MemoryCacheEntryOptions
                {
                    AbsoluteExpirationRelativeToNow = LastGoodTtl
                });

                return dataset;
            }
            catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or InvalidOperationException && !cancellationToken.IsCancellationRequested)
            {
                if (_cache.TryGetValue(LastGoodCacheKey, out WeatherDataset? stale) && stale is not null)
                {
                    _logger.LogWarning(ex, "Open-Meteo refresh failed; serving last-known-good cached dataset.");
                    return stale;
                }

                var snapshot = await TryLoadSnapshotFallbackAsync(today, cancellationToken);
                if (snapshot is not null)
                {
                    _logger.LogWarning(ex, "Live Open-Meteo unavailable (e.g. shared cloud IP HTTP 429); serving bundled real Open-Meteo Da Nang snapshot.");
                    // Cache snapshot briefly (15 min) so we retry live Open-Meteo automatically when quota resets
                    _cache.Set(cacheKey, snapshot, new MemoryCacheEntryOptions
                    {
                        AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(15)
                    });
                    return snapshot;
                }

                throw;
            }
        }
        finally
        {
            gate.Release();
        }
    }

    private static async Task<WeatherDataset?> TryLoadSnapshotFallbackAsync(DateOnly today, CancellationToken cancellationToken)
    {
        var dataDir = Path.Combine(AppContext.BaseDirectory, "Data");
        var forecastPath = Path.Combine(dataDir, "danang_forecast_snapshot.json");
        var archivePath = Path.Combine(dataDir, "danang_archive_snapshot.json");

        if (!File.Exists(forecastPath) || !File.Exists(archivePath))
        {
            return null;
        }

        await using var fStream = File.OpenRead(forecastPath);
        await using var aStream = File.OpenRead(archivePath);

        var forecastData = await JsonSerializer.DeserializeAsync<OpenMeteoDailyResponse>(fStream, cancellationToken: cancellationToken);
        var archiveData = await JsonSerializer.DeserializeAsync<OpenMeteoDailyResponse>(aStream, cancellationToken: cancellationToken);

        if (forecastData?.Daily is null || archiveData?.Daily is null)
        {
            return null;
        }

        var forecastMap = ParseDailySeries(forecastData, today, isForecastFeed: true);
        var archiveMap = ParseDailySeries(archiveData, today, isForecastFeed: false)
            .Where(kvp => kvp.Key.Month is >= 10 or <= 3)
            .ToDictionary(kvp => kvp.Key, kvp => kvp.Value);

        if (forecastMap.Count == 0 || archiveMap.Count == 0)
        {
            return null;
        }

        return new WeatherDataset
        {
            ForecastAndObserved = forecastMap,
            HistoricalArchive = archiveMap,
            TodayVietnam = today,
            ArchiveEndDate = archiveMap.Keys.Max()
        };
    }

    private async Task<OpenMeteoDailyResponse> FetchOpenMeteoWithRetryAsync(
        string url,
        string feedName,
        CancellationToken cancellationToken)
    {
        Exception? lastError = null;

        for (var attempt = 1; attempt <= MaxRetries; attempt++)
        {
            try
            {
                using var response = await _httpClient.GetAsync(url, cancellationToken);

                if (response.StatusCode is HttpStatusCode.TooManyRequests
                    or HttpStatusCode.BadGateway
                    or HttpStatusCode.ServiceUnavailable
                    or HttpStatusCode.GatewayTimeout)
                {
                    lastError = new HttpRequestException(
                        $"Open-Meteo {feedName} returned HTTP {(int)response.StatusCode} ({response.ReasonPhrase}).",
                        null,
                        response.StatusCode);

                    var retryAfter = response.Headers.RetryAfter?.Delta;
                    // Fail fast when Open-Meteo sends a long daily-quota Retry-After (e.g., 13+ hours on shared cloud IPs)
                    if (retryAfter.HasValue && retryAfter.Value > TimeSpan.FromSeconds(10))
                    {
                        _logger.LogWarning(
                            "Open-Meteo {Feed} returned HTTP {StatusCode} with long Retry-After ({Seconds}s). Failing fast.",
                            feedName, (int)response.StatusCode, (int)retryAfter.Value.TotalSeconds);
                        throw lastError;
                    }

                    if (attempt < MaxRetries)
                    {
                        var delay = retryAfter ?? TimeSpan.FromSeconds(Math.Min(5, 1.5 * attempt));
                        _logger.LogWarning(
                            "Open-Meteo {Feed} returned HTTP {StatusCode} (attempt {Attempt}/{Max}). Retrying in {DelayMs}ms...",
                            feedName, (int)response.StatusCode, attempt, MaxRetries, (int)delay.TotalMilliseconds);
                        await Task.Delay(delay, cancellationToken);
                        continue;
                    }

                    throw lastError;
                }

                if (!response.IsSuccessStatusCode)
                {
                    throw new HttpRequestException(
                        $"Open-Meteo {feedName} returned HTTP {(int)response.StatusCode} ({response.ReasonPhrase}).",
                        null,
                        response.StatusCode);
                }

                var data = await response.Content.ReadFromJsonAsync<OpenMeteoDailyResponse>(cancellationToken: cancellationToken);
                if (data?.Daily is null || data.Daily.Time.Length == 0)
                {
                    throw new InvalidOperationException($"Open-Meteo {feedName} returned empty daily data.");
                }

                return data;
            }
            catch (TaskCanceledException ex) when (!cancellationToken.IsCancellationRequested && attempt < MaxRetries)
            {
                lastError = ex;
                var delay = TimeSpan.FromSeconds(2 * attempt);
                _logger.LogWarning("Open-Meteo {Feed} timed out (attempt {Attempt}/{Max}). Retrying in {DelayMs}ms...", feedName, attempt, MaxRetries, (int)delay.TotalMilliseconds);
                await Task.Delay(delay, cancellationToken);
            }
            catch (HttpRequestException ex) when (attempt < MaxRetries && ex.StatusCode is null)
            {
                lastError = ex;
                var delay = TimeSpan.FromSeconds(2 * attempt);
                _logger.LogWarning(ex, "Open-Meteo {Feed} network error (attempt {Attempt}/{Max}). Retrying in {DelayMs}ms...", feedName, attempt, MaxRetries, (int)delay.TotalMilliseconds);
                await Task.Delay(delay, cancellationToken);
            }
        }

        throw lastError ?? new HttpRequestException($"Failed to fetch Open-Meteo {feedName} after {MaxRetries} attempts.");
    }

    private static Dictionary<DateOnly, DailyWeatherPoint> ParseDailySeries(
        OpenMeteoDailyResponse response,
        DateOnly today,
        bool isForecastFeed)
    {
        var result = new Dictionary<DateOnly, DailyWeatherPoint>();
        var daily = response.Daily;
        if (daily is null)
        {
            return result;
        }

        var count = daily.Time.Length;
        double? lastTMax = null;
        double? lastTMin = null;

        for (var i = 0; i < count; i++)
        {
            if (!DateOnly.TryParseExact(daily.Time[i], "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var date))
            {
                continue;
            }

            var tMax = i < daily.Temperature2mMax.Length ? daily.Temperature2mMax[i] : null;
            var tMin = i < daily.Temperature2mMin.Length ? daily.Temperature2mMin[i] : null;

            tMax ??= lastTMax;
            tMin ??= lastTMin;

            if (tMax is null || tMin is null)
            {
                continue;
            }

            lastTMax = tMax;
            lastTMin = tMin;

            var precipitation = i < daily.PrecipitationSum.Length ? (daily.PrecipitationSum[i] ?? 0.0) : 0.0;
            var sunshineSeconds = i < daily.SunshineDuration.Length
                ? (daily.SunshineDuration[i] ?? DefaultSunshineSeconds)
                : DefaultSunshineSeconds;
            var sunshineHours = Math.Clamp(sunshineSeconds / 3600.0, 0.0, 14.0);

            var source = isForecastFeed
                ? (date < today ? "Observed" : "Forecast")
                : "Historical";

            result[date] = new DailyWeatherPoint
            {
                Date = date,
                TMax = Math.Round(tMax.Value, 2),
                TMin = Math.Round(tMin.Value, 2),
                Precipitation = Math.Round(Math.Max(0.0, precipitation), 2),
                SunshineHours = Math.Round(sunshineHours, 2),
                Source = source
            };
        }

        return result;
    }
}
