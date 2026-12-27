using System.Net;
using System.Text;
using System.Text.Json;
using MaiVangDaNang.Api.Models;
using MaiVangDaNang.Api.Services;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Xunit;

namespace MaiVangDaNang.Tests;

public sealed class GeminiExplanationServiceTests
{
    private sealed class StubGeminiHandler : HttpMessageHandler
    {
        private readonly HttpStatusCode _statusCode;
        private readonly string _responseBody;

        public int CallCount { get; private set; }
        public Uri? LastRequestUri { get; private set; }
        public string? LastApiKeyHeader { get; private set; }
        public string? LastRequestBody { get; private set; }

        public StubGeminiHandler(HttpStatusCode statusCode, string responseBody)
        {
            _statusCode = statusCode;
            _responseBody = responseBody;
        }

        protected override async Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
        {
            CallCount++;
            LastRequestUri = request.RequestUri;
            LastApiKeyHeader = request.Headers.TryGetValues("x-goog-api-key", out var values)
                ? values.FirstOrDefault()
                : null;
            LastRequestBody = request.Content is null
                ? null
                : await request.Content.ReadAsStringAsync(cancellationToken);

            return new HttpResponseMessage(_statusCode)
            {
                Content = new StringContent(_responseBody, Encoding.UTF8, "application/json")
            };
        }
    }

    private static (AnalyzeRequest Request, MaiAnalysisResponse Analysis) BuildSampleInput()
    {
        var request = new AnalyzeRequest
        {
            Variety = MaiVariety.MaiTa5Canh,
            BudSize = BudSize.Medium,
            PlantingMedium = PlantingMedium.Pot,
            TetYear = 2027,
            SeasonalTempOffset = 0.0
        };

        var analysis = new MaiAnalysisResponse
        {
            Variety = MaiVariety.MaiTa5Canh,
            VarietyName = "Mai Ta (5 cánh)",
            TetInfo = new TetYearInfo
            {
                Year = 2027,
                CanChi = "Đinh Mùi",
                SolarDate = new DateOnly(2027, 2, 6),
                DisplayLabel = "2027 - Đinh Mùi: 06/02/2027"
            },
            BaseEtu = 340,
            BudFactor = 1.0,
            MediumFactor = 1.0,
            RequiredEtu = 340,
            HuskCrackRatio = 0.84,
            RecommendedWindowStart = new LunarDateDisplay
            {
                SolarDate = new DateOnly(2026, 12, 29),
                SolarFormatted = "29/12/2026",
                LunarFormatted = "21 tháng 11",
                DaysBeforeTet = 39
            },
            RecommendedWindowEnd = new LunarDateDisplay
            {
                SolarDate = new DateOnly(2027, 1, 1),
                SolarFormatted = "01/01/2027",
                LunarFormatted = "24 tháng 11",
                DaysBeforeTet = 36
            },
            MedianDate = new LunarDateDisplay
            {
                SolarDate = new DateOnly(2027, 1, 1),
                SolarFormatted = "01/01/2027",
                LunarFormatted = "24 tháng 11",
                DaysBeforeTet = 36
            },
            ExpectedHuskCrackDate = new LunarDateDisplay
            {
                SolarDate = new DateOnly(2027, 1, 30),
                SolarFormatted = "30/01/2027",
                LunarFormatted = "23 tháng Chạp",
                DaysBeforeTet = 7
            }
        };

        return (request, analysis);
    }

    [Fact]
    public async Task ExplainAsync_Throws400WhenNoApiKeyConfigured()
    {
        var handler = new StubGeminiHandler(HttpStatusCode.OK, "{}");
        using var httpClient = new HttpClient(handler);
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var service = new GeminiExplanationService(
            httpClient,
            cache,
            Options.Create(new GeminiOptions { ApiKey = "" }),
            NullLogger<GeminiExplanationService>.Instance);

        Assert.False(service.GetStatus().IsServerKeyConfigured);

        var (req, analysis) = BuildSampleInput();
        var ex = await Assert.ThrowsAsync<GeminiServiceException>(
            () => service.ExplainAsync(req, analysis, headerApiKey: null));

        Assert.Equal(400, ex.StatusCode);
        Assert.Equal(0, handler.CallCount);
    }

    [Fact]
    public async Task ExplainAsync_UsesHeaderKeyStructuredJsonAndCachesResult()
    {
        var innerJson = JsonSerializer.Serialize(new
        {
            headline = "Ngày 01/01/2027 giúp Mai Ta tích lũy đủ 340 ETU đúng Mùng 1 Tết.",
            whyThisDate = new[]
            {
                "Đáp ứng đúng 340 ETU dựa trên 10 mùa đông Đà Nẵng.",
                "Nằm trong khung an toàn P20–P80."
            },
            weatherImpact = "Có đợt lạnh nhẹ nhưng biên độ nhiệt ổn định.",
            varietyAdvice = "Mai Ta 5 cánh cần bung vỏ trấu ở mốc 84% (~23 tháng Chạp).",
            careChecklist = new[]
            {
                "Ngừng tưới trước khi lặt lá 2 ngày.",
                "Đặt chậu nơi thoáng nắng sau lặt lá.",
                "Kiểm tra bung vỏ trấu ngày 30/01/2027."
            },
            riskLevel = "Medium"
        });

        var geminiResponse = JsonSerializer.Serialize(new
        {
            candidates = new[]
            {
                new
                {
                    content = new
                    {
                        parts = new[] { new { text = innerJson } }
                    }
                }
            }
        });

        var handler = new StubGeminiHandler(HttpStatusCode.OK, geminiResponse);
        using var httpClient = new HttpClient(handler);
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var service = new GeminiExplanationService(
            httpClient,
            cache,
            Options.Create(new GeminiOptions { ApiKey = "", Model = "gemini-2.5-flash" }),
            NullLogger<GeminiExplanationService>.Instance);

        var (req, analysis) = BuildSampleInput();

        var first = await service.ExplainAsync(req, analysis, headerApiKey: "test-secret-key-123");

        Assert.False(first.FromCache);
        Assert.Equal("Medium", first.RiskLevel);
        Assert.Equal("gemini-2.5-flash", first.Model);
        Assert.Equal(2, first.WhyThisDate.Count);
        Assert.Equal(3, first.CareChecklist.Count);

        // Security & protocol assertions
        Assert.NotNull(handler.LastRequestUri);
        Assert.DoesNotContain("key=", handler.LastRequestUri!.Query, StringComparison.OrdinalIgnoreCase);
        Assert.Equal("test-secret-key-123", handler.LastApiKeyHeader);
        Assert.NotNull(handler.LastRequestBody);
        Assert.Contains("\"responseMimeType\":\"application/json\"", handler.LastRequestBody);
        Assert.Contains("\"responseSchema\"", handler.LastRequestBody);

        // Second call must hit 1-hour IMemoryCache
        var second = await service.ExplainAsync(req, analysis, headerApiKey: "test-secret-key-123");
        Assert.True(second.FromCache);
        Assert.Equal(1, handler.CallCount);
    }

    [Fact]
    public async Task ExplainAsync_Maps429RateLimitToGeminiServiceException()
    {
        var handler = new StubGeminiHandler(HttpStatusCode.TooManyRequests, "{}");
        using var httpClient = new HttpClient(handler);
        using var cache = new MemoryCache(new MemoryCacheOptions());
        var service = new GeminiExplanationService(
            httpClient,
            cache,
            Options.Create(new GeminiOptions { ApiKey = "server-key" }),
            NullLogger<GeminiExplanationService>.Instance);

        var (req, analysis) = BuildSampleInput();
        var ex = await Assert.ThrowsAsync<GeminiServiceException>(
            () => service.ExplainAsync(req, analysis, headerApiKey: null));

        Assert.Equal(429, ex.StatusCode);
    }
}
