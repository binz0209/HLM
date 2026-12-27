using System.Net;
using System.Text;
using System.Text.Json;
using MaiVangDaNang.Api.Helpers;
using MaiVangDaNang.Api.Services;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace MaiVangDaNang.Tests;

public sealed class OpenMeteoWeatherServiceTests
{
    private sealed class CountingOpenMeteoHandler : HttpMessageHandler
    {
        public int ForecastCalls;
        public int ArchiveCalls;

        protected override async Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
        {
            var uri = request.RequestUri?.ToString() ?? string.Empty;
            var today = VietnameseLunarCalendar.GetVietnamToday();

            DateOnly start;
            DateOnly end;

            if (uri.Contains("/v1/forecast", StringComparison.OrdinalIgnoreCase))
            {
                Interlocked.Increment(ref ForecastCalls);
                start = today.AddDays(-5);
                end = today.AddDays(14);
            }
            else if (uri.Contains("/v1/archive", StringComparison.OrdinalIgnoreCase))
            {
                Interlocked.Increment(ref ArchiveCalls);
                // Return a full calendar year spanning summer & winter to verify LINQ Oct–Mar filtering
                start = new DateOnly(today.Year - 1, 1, 1);
                end = new DateOnly(today.Year - 1, 12, 31);
            }
            else
            {
                return new HttpResponseMessage(HttpStatusCode.NotFound);
            }

            // Small async delay so concurrent callers actually overlap on the semaphore
            await Task.Delay(50, cancellationToken);

            var times = new List<string>();
            var tMax = new List<double>();
            var tMin = new List<double>();
            var rain = new List<double>();
            var sun = new List<double>();

            for (var d = start; d <= end; d = d.AddDays(1))
            {
                times.Add(d.ToString("yyyy-MM-dd"));
                tMax.Add(26.0);
                tMin.Add(19.0);
                rain.Add(2.0);
                sun.Add(18000.0);
            }

            var payload = JsonSerializer.Serialize(new
            {
                daily = new
                {
                    time = times,
                    temperature_2m_max = tMax,
                    temperature_2m_min = tMin,
                    precipitation_sum = rain,
                    sunshine_duration = sun
                }
            });

            return new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(payload, Encoding.UTF8, "application/json")
            };
        }
    }

    [Fact]
    public async Task GetDaNangWeatherDatasetAsync_DeduplicatesConcurrentCallsAndFiltersWinterMonths()
    {
        var handler = new CountingOpenMeteoHandler();
        using var httpClient = new HttpClient(handler);
        using var memoryCache = new MemoryCache(new MemoryCacheOptions());
        var service = new OpenMeteoWeatherService(
            httpClient,
            memoryCache,
            NullLogger<OpenMeteoWeatherService>.Instance);

        // Two concurrent calls (mirrors /api/mai/compare running both varieties in parallel)
        var results = await Task.WhenAll(
            service.GetDaNangWeatherDatasetAsync(),
            service.GetDaNangWeatherDatasetAsync());

        Assert.Equal(1, Volatile.Read(ref handler.ForecastCalls));
        Assert.Equal(1, Volatile.Read(ref handler.ArchiveCalls));
        Assert.Same(results[0], results[1]);

        // Third sequential call must be served purely from IMemoryCache
        var cached = await service.GetDaNangWeatherDatasetAsync();
        Assert.Equal(1, Volatile.Read(ref handler.ForecastCalls));
        Assert.Equal(1, Volatile.Read(ref handler.ArchiveCalls));
        Assert.Same(results[0], cached);

        // Verify LINQ winter filter kept only Oct–Mar dates
        Assert.NotEmpty(cached.HistoricalArchive);
        Assert.All(cached.HistoricalArchive.Keys, date => Assert.True(date.Month is >= 10 or <= 3));
    }
}
