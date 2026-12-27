using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using MaiVangDaNang.Api.Models;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;

namespace MaiVangDaNang.Api.Services;

public sealed class GeminiExplanationService : IGeminiExplanationService
{
    private const string DefaultModel = "gemini-3.5-flash-lite";
    private static readonly TimeSpan CacheTtl = TimeSpan.FromHours(1);
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    private readonly HttpClient _httpClient;
    private readonly IMemoryCache _cache;
    private readonly GeminiOptions _options;
    private readonly ILogger<GeminiExplanationService> _logger;

    public GeminiExplanationService(
        HttpClient httpClient,
        IMemoryCache cache,
        IOptions<GeminiOptions> options,
        ILogger<GeminiExplanationService> logger)
    {
        _httpClient = httpClient;
        _cache = cache;
        _options = options.Value;
        _logger = logger;
    }

    public AiStatusResponse GetStatus() => new()
    {
        IsServerKeyConfigured = !string.IsNullOrWhiteSpace(_options.ApiKey),
        Model = GetEffectiveModel()
    };

    public async Task<AiExplanationResponse> ExplainAsync(
        AnalyzeRequest request,
        MaiAnalysisResponse analysis,
        string? headerApiKey,
        CancellationToken cancellationToken = default)
    {
        var effectiveKey = !string.IsNullOrWhiteSpace(_options.ApiKey)
            ? _options.ApiKey.Trim()
            : headerApiKey?.Trim();

        if (string.IsNullOrWhiteSpace(effectiveKey))
        {
            throw new GeminiServiceException(
                StatusCodes.Status400BadRequest,
                "Chưa cấu hình Gemini API Key. Vui lòng điền Gemini:ApiKey trong backend/appsettings.json, thiết lập qua dotnet user-secrets, hoặc nhập khóa tạm thời trên giao diện.");
        }

        var model = GetEffectiveModel();
        var cacheKey = BuildCacheKey(request, analysis, model);

        if (_cache.TryGetValue(cacheKey, out AiExplanationResponse? cached) && cached is not null)
        {
            return new AiExplanationResponse
            {
                Headline = cached.Headline,
                WhyThisDate = cached.WhyThisDate,
                WeatherImpact = cached.WeatherImpact,
                VarietyAdvice = cached.VarietyAdvice,
                CareChecklist = cached.CareChecklist,
                RiskLevel = cached.RiskLevel,
                Model = cached.Model,
                FromCache = true
            };
        }

        var endpoint = $"https://generativelanguage.googleapis.com/v1beta/models/{Uri.EscapeDataString(model)}:generateContent";
        var payload = BuildRequestPayload(request, analysis);

        using var httpRequest = new HttpRequestMessage(HttpMethod.Post, endpoint)
        {
            Content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json")
        };
        httpRequest.Headers.Add("x-goog-api-key", effectiveKey);

        HttpResponseMessage response;
        try
        {
            response = await _httpClient.SendAsync(httpRequest, cancellationToken);
        }
        catch (TaskCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            _logger.LogWarning("Gemini API request timed out for model {Model}.", model);
            throw new GeminiServiceException(
                StatusCodes.Status503ServiceUnavailable,
                "Yêu cầu phân tích Gemini AI bị quá thời gian chờ. Vui lòng thử lại sau.");
        }
        catch (HttpRequestException ex)
        {
            _logger.LogError(ex, "Network error calling Gemini API for model {Model}.", model);
            throw new GeminiServiceException(
                StatusCodes.Status503ServiceUnavailable,
                "Không thể kết nối đến dịch vụ Gemini AI. Vui lòng kiểm tra kết nối mạng và thử lại sau.");
        }

        using (response)
        {
            if (response.StatusCode == HttpStatusCode.TooManyRequests)
            {
                throw new GeminiServiceException(
                    StatusCodes.Status429TooManyRequests,
                    "Gemini API đang bị giới hạn tần suất (429). Vui lòng đợi vài giây rồi thử lại.");
            }

            if (response.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden)
            {
                throw new GeminiServiceException(
                    StatusCodes.Status400BadRequest,
                    "Gemini API Key không hợp lệ hoặc không có quyền truy cập model. Vui lòng kiểm tra lại khóa API.");
            }

            if (!response.IsSuccessStatusCode)
            {
                _logger.LogWarning("Gemini API returned HTTP {StatusCode} for model {Model}.", (int)response.StatusCode, model);
                throw new GeminiServiceException(
                    StatusCodes.Status503ServiceUnavailable,
                    $"Dịch vụ Gemini AI tạm thời không khả dụng (HTTP {(int)response.StatusCode}). Vui lòng thử lại sau.");
            }

            var rawBody = await response.Content.ReadAsStringAsync(cancellationToken);
            var parsed = ParseGeminiResponse(rawBody, model);

            _cache.Set(cacheKey, parsed, new MemoryCacheEntryOptions
            {
                AbsoluteExpirationRelativeToNow = CacheTtl
            });

            return parsed;
        }
    }

    private string GetEffectiveModel() =>
        string.IsNullOrWhiteSpace(_options.Model) ? DefaultModel : _options.Model.Trim();

    private static string BuildCacheKey(AnalyzeRequest request, MaiAnalysisResponse analysis, string model)
    {
        var raw = $"{request.Variety}|{request.BudSize}|{request.PlantingMedium}|{request.TetYear}|{request.SeasonalTempOffset:F1}|{analysis.MedianDate.SolarDate:yyyy-MM-dd}|{model}";
        var hash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(raw)));
        return $"gemini_explain_{hash}";
    }

    private static object BuildRequestPayload(AnalyzeRequest request, MaiAnalysisResponse analysis)
    {
        var forecastDays = analysis.DailyTimeline.Where(d => d.Source == "Forecast").ToList();
        var coldDays = forecastDays.Count(d => d.TMin < 17.0);
        var heavyRainDays = forecastDays.Count(d => d.Precipitation >= 15.0);
        var avgSun = forecastDays.Count > 0 ? Math.Round(forecastDays.Average(d => d.SunshineHours), 1) : 0.0;

        var earliestScenario = analysis.ScenarioDistribution.OrderByDescending(s => s.DaysBeforeTet).FirstOrDefault();
        var latestScenario = analysis.ScenarioDistribution.OrderBy(s => s.DaysBeforeTet).FirstOrDefault();

        var budLabel = request.BudSize switch
        {
            BudSize.Small => "Nụ kim (nụ nhỏ)",
            BudSize.Medium => "Nụ vừa (cân đối)",
            BudSize.Large => "Nụ to (nụ lớn)",
            _ => "Nụ vừa"
        };

        var mediumLabel = request.PlantingMedium switch
        {
            PlantingMedium.Pot => "Trồng chậu (thoát nước nhanh)",
            PlantingMedium.Ground => "Trồng đất (giữ ẩm lâu)",
            _ => "Trồng chậu"
        };

        var seasonFeel = analysis.SeasonalTempOffset switch
        {
            > 0.05 => $"Nắng ấm hơn mọi năm (+{analysis.SeasonalTempOffset:F1}°C)",
            < -0.05 => $"Rét hơn mọi năm ({analysis.SeasonalTempOffset:F1}°C)",
            _ => "Bình thường như mọi năm"
        };

        var varietyPace = analysis.Variety == MaiVariety.MaiTa5Canh
            ? "Mai Ta 5 cánh nở chậm hơn, thường cần lặt lá sớm hơn Mai Hồng Diệp khoảng 5 đến 7 ngày."
            : "Mai Hồng Diệp nhạy nắng, bung nụ nhanh hơn Mai Ta 5 cánh khoảng 5 đến 7 ngày.";

        var groundedData = new
        {
            giongMai = analysis.VarietyName,
            tocDoNoCuaGiong = varietyPace,
            coNu = budLabel,
            cachTrong = mediumLabel,
            tetMucTieu = analysis.TetInfo.DisplayLabel,
            duDoanThoiTietMuaNay = seasonFeel,
            khungNgayLatLaAnToan = new
            {
                tuNgay = new { duongLich = analysis.RecommendedWindowStart.SolarFormatted, amLich = analysis.RecommendedWindowStart.LunarFormatted },
                denNgay = new { duongLich = analysis.RecommendedWindowEnd.SolarFormatted, amLich = analysis.RecommendedWindowEnd.LunarFormatted }
            },
            ngayDepNhatNenLat = new
            {
                duongLich = analysis.MedianDate.SolarFormatted,
                amLich = analysis.MedianDate.LunarFormatted,
                truocTetSoNgay = analysis.MedianDate.DaysBeforeTet
            },
            ngayGocTruocKhiDoiTranhMuaRet = analysis.OriginalMedianDate is null
                ? null
                : new { duongLich = analysis.OriginalMedianDate.SolarFormatted, amLich = analysis.OriginalMedianDate.LunarFormatted },
            ngayDuKienBungVoTrau = new
            {
                duongLich = analysis.ExpectedHuskCrackDate.SolarFormatted,
                amLich = analysis.ExpectedHuskCrackDate.LunarFormatted,
                truocTetSoNgay = analysis.ExpectedHuskCrackDate.DaysBeforeTet
            },
            daTuDongDoiTranhMuaRet = analysis.SafetyFilterApplied,
            canhBaoThoiTiet = analysis.WeatherWarning,
            thoiTiet14NgayToi = new
            {
                soNgayDuBao = forecastDays.Count,
                soNgayRetDuoi17Do = coldDays,
                soNgayMuaLonTu15Mm = heavyRainDays,
                gioNangTrungBinhMoiNgay = avgSun
            },
            kinhNghiem10NamGanDay = new
            {
                namLatSomNhat = earliestScenario is null ? null : $"Tết {earliestScenario.Year}: ngày {earliestScenario.DefoliationDate:dd/MM/yyyy} (trước Tết {earliestScenario.DaysBeforeTet} ngày)",
                namLatMuonNhat = latestScenario is null ? null : $"Tết {latestScenario.Year}: ngày {latestScenario.DefoliationDate:dd/MM/yyyy} (trước Tết {latestScenario.DaysBeforeTet} ngày)",
                nhietDoTrungBinh = analysis.ScenarioDistribution.Count > 0 ? Math.Round(analysis.ScenarioDistribution.Average(s => s.AvgTemp), 1) : 0.0,
                tongMuaTrungBinhMm = analysis.ScenarioDistribution.Count > 0 ? Math.Round(analysis.ScenarioDistribution.Average(s => s.TotalRain), 1) : 0.0
            },
            tongQuanTheoThang = analysis.MonthlySummaries.Select(m => new
            {
                thang = m.MonthLabel,
                nhietDoMuaNay = m.CurrentAvgTemp,
                nhietDoMoiNam = m.HistoricalAvgTemp,
                muaMuaNayMm = m.CurrentTotalRainMm,
                muaMoiNamMm = m.HistoricalTotalRainMm,
                gioNangMuaNay = m.CurrentAvgSunshineHours,
                gioNangMoiNam = m.HistoricalAvgSunshineHours
            })
        };

        var userPrompt =
            "Dựa ĐÚNG vào các ngày và thời tiết thực tế dưới đây ở Đà Nẵng, hãy tư vấn thật mộc mạc, dễ hiểu cho người trồng mai:\n" +
            JsonSerializer.Serialize(groundedData);

        return new
        {
            systemInstruction = new
            {
                parts = new[]
                {
                    new
                    {
                        text = "Bạn là một nghệ nhân trồng mai lâu năm tại Đà Nẵng đang trò chuyện, chỉ kinh nghiệm cho hàng xóm. Hãy dùng tiếng Việt mộc mạc, gần gũi, dễ hiểu cho người làm vườn. TUYỆT ĐỐI CẤM dùng các từ kỹ thuật, tên mô hình hoặc ký hiệu toán học sau trong mọi câu trả lời: ETU, GDD, P20, P50, P80, tích ôn, nhiệt lượng tích lũy, biên độ nhiệt, hệ số, thuật toán, kịch bản xác suất, trung vị, phân vị, SeasonalTempOffset, K_sun, K_rain, K_diurnal, AI, Gemini, LLM, Nghệ nhân AI, và các dấu công thức như ×, =, *. Khi nhắc đến ngày lặt lá hay ngày bung vỏ trấu, luôn ghi rõ cả ngày Dương lịch (duongLich) và ngày Âm lịch (amLich) đúng nguyên văn từ dữ liệu; TUYỆT ĐỐI không nhầm lẫn ngày Dương lịch (ví dụ 01/01) thành ngày Âm lịch. Hãy lý giải vì sao chọn ngày đó bằng những điều mắt thấy tai nghe: đợt nắng ấm hay trở rét sắp tới, ngày mưa lớn cần né, số giờ nắng mỗi ngày, tốc độ nở của Mai Ta so với Mai Hồng Diệp, và lời khuyên chăm sóc thực tế (ngưng tưới trước khi lặt lá, che mưa, tưới nước ấm 30–35°C nếu trời lạnh, kiểm tra nụ ngày bung vỏ trấu). Trường headline đúng 1 câu; whyThisDate gồm 2-3 ý ngắn gọn; careChecklist gồm 3-4 việc làm cụ thể."
                    }
                }
            },
            contents = new[]
            {
                new
                {
                    role = "user",
                    parts = new[] { new { text = userPrompt } }
                }
            },
            generationConfig = new
            {
                temperature = 0.35,
                responseMimeType = "application/json",
                responseSchema = new
                {
                    type = "OBJECT",
                    properties = new
                    {
                        headline = new { type = "STRING" },
                        whyThisDate = new
                        {
                            type = "ARRAY",
                            items = new { type = "STRING" }
                        },
                        weatherImpact = new { type = "STRING" },
                        varietyAdvice = new { type = "STRING" },
                        careChecklist = new
                        {
                            type = "ARRAY",
                            items = new { type = "STRING" }
                        },
                        riskLevel = new
                        {
                            type = "STRING",
                            @enum = new[] { "Low", "Medium", "High" }
                        }
                    },
                    required = new[]
                    {
                        "headline",
                        "whyThisDate",
                        "weatherImpact",
                        "varietyAdvice",
                        "careChecklist",
                        "riskLevel"
                    }
                }
            }
        };
    }

    private AiExplanationResponse ParseGeminiResponse(string rawBody, string model)
    {
        try
        {
            using var doc = JsonDocument.Parse(rawBody);
            if (!doc.RootElement.TryGetProperty("candidates", out var candidates) ||
                candidates.GetArrayLength() == 0)
            {
                throw new GeminiServiceException(
                    StatusCodes.Status503ServiceUnavailable,
                    "Gemini AI không trả về nội dung phân tích. Vui lòng thử lại.");
            }

            var text = candidates[0]
                .GetProperty("content")
                .GetProperty("parts")[0]
                .GetProperty("text")
                .GetString();

            if (string.IsNullOrWhiteSpace(text))
            {
                throw new GeminiServiceException(
                    StatusCodes.Status503ServiceUnavailable,
                    "Nội dung phân tích từ Gemini AI trống. Vui lòng thử lại.");
            }

            var payload = JsonSerializer.Deserialize<GeminiJsonPayload>(text, JsonOptions);
            if (payload is null || string.IsNullOrWhiteSpace(payload.Headline))
            {
                throw new GeminiServiceException(
                    StatusCodes.Status503ServiceUnavailable,
                    "Không thể đọc cấu trúc JSON trả về từ Gemini AI.");
            }

            var riskLevel = payload.RiskLevel?.Trim() switch
            {
                "High" or "high" => "High",
                "Medium" or "medium" => "Medium",
                _ => "Low"
            };

            return new AiExplanationResponse
            {
                Headline = payload.Headline.Trim(),
                WhyThisDate = payload.WhyThisDate?.Where(s => !string.IsNullOrWhiteSpace(s)).Select(s => s.Trim()).ToList() ?? [],
                WeatherImpact = payload.WeatherImpact?.Trim() ?? string.Empty,
                VarietyAdvice = payload.VarietyAdvice?.Trim() ?? string.Empty,
                CareChecklist = payload.CareChecklist?.Where(s => !string.IsNullOrWhiteSpace(s)).Select(s => s.Trim()).ToList() ?? [],
                RiskLevel = riskLevel,
                Model = model,
                FromCache = false
            };
        }
        catch (GeminiServiceException)
        {
            throw;
        }
        catch (Exception ex) when (ex is JsonException or KeyNotFoundException or InvalidOperationException)
        {
            _logger.LogError(ex, "Failed to parse Gemini JSON response.");
            throw new GeminiServiceException(
                StatusCodes.Status503ServiceUnavailable,
                "Không thể phân tích phản hồi từ dịch vụ Gemini AI. Vui lòng thử lại sau.");
        }
    }

    private sealed class GeminiJsonPayload
    {
        public string? Headline { get; set; }
        public List<string>? WhyThisDate { get; set; }
        public string? WeatherImpact { get; set; }
        public string? VarietyAdvice { get; set; }
        public List<string>? CareChecklist { get; set; }
        public string? RiskLevel { get; set; }
    }
}
