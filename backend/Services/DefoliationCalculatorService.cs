using MaiVangDaNang.Api.Helpers;
using MaiVangDaNang.Api.Models;

namespace MaiVangDaNang.Api.Services;

public sealed class DefoliationCalculatorService : IDefoliationCalculatorService
{
    private const int ScenarioWindowDays = 90;
    private const int ScenarioCount = 10;

    private readonly IOpenMeteoWeatherService _weatherService;

    public DefoliationCalculatorService(IOpenMeteoWeatherService weatherService)
    {
        _weatherService = weatherService;
    }

    public async Task<MaiAnalysisResponse> AnalyzeAsync(AnalyzeRequest request, CancellationToken cancellationToken = default)
    {
        var dataset = await _weatherService.GetDaNangWeatherDatasetAsync(cancellationToken);
        return ComputeAnalysis(request, dataset);
    }

    public async Task<MaiComparisonResponse> CompareAsync(CompareRequest request, CancellationToken cancellationToken = default)
    {
        var maiTaTask = AnalyzeAsync(new AnalyzeRequest
        {
            Variety = MaiVariety.MaiTa5Canh,
            BudSize = request.BudSize,
            PlantingMedium = request.PlantingMedium,
            TetYear = request.TetYear,
            SeasonalTempOffset = request.SeasonalTempOffset
        }, cancellationToken);

        var maiHongDiepTask = AnalyzeAsync(new AnalyzeRequest
        {
            Variety = MaiVariety.MaiHongDiep,
            BudSize = request.BudSize,
            PlantingMedium = request.PlantingMedium,
            TetYear = request.TetYear,
            SeasonalTempOffset = request.SeasonalTempOffset
        }, cancellationToken);

        await Task.WhenAll(maiTaTask, maiHongDiepTask);

        var maiTaResult = await maiTaTask;
        var maiHongDiepResult = await maiHongDiepTask;

        return new MaiComparisonResponse
        {
            TetInfo = maiTaResult.TetInfo,
            SeasonalTempOffset = Math.Clamp(request.SeasonalTempOffset, -2.0, 2.0),
            MaiTa5Canh = maiTaResult,
            MaiHongDiep = maiHongDiepResult
        };
    }

    public static double CalculateDailyEtu(double tMax, double tMin, double rain, double sunshineHours)
    {
        var gddRaw = Math.Max(0.0, ((Math.Min(tMax, 32.0) + Math.Max(tMin, 13.0)) / 2.0) - 13.0);
        var kSun = 1.0 + 0.15 * ((sunshineHours - 4.0) / 10.0);

        double kRain;
        if (rain >= 15.0 && tMin < 19.0)
        {
            kRain = 0.85;
        }
        else if (rain >= 5.0 && rain < 15.0 && tMin < 21.0)
        {
            kRain = 0.93;
        }
        else
        {
            kRain = 1.00;
        }

        var diurnal = tMax - tMin;
        double kDiurnal;
        if (diurnal > 8.0)
        {
            kDiurnal = 1.03;
        }
        else if (diurnal < 4.0)
        {
            kDiurnal = 0.97;
        }
        else
        {
            kDiurnal = 1.00;
        }

        return gddRaw * kSun * kRain * kDiurnal;
    }

    private static MaiAnalysisResponse ComputeAnalysis(AnalyzeRequest request, WeatherDataset dataset)
    {
        var tetInfo = VietnameseLunarCalendar.GetTetInfo(request.TetYear);
        var targetBloomDate = tetInfo.SolarDate;
        var tempOffset = Math.Clamp(request.SeasonalTempOffset, -2.0, 2.0);

        var (baseEtu, huskCrackRatio, varietyName) = request.Variety switch
        {
            MaiVariety.MaiTa5Canh => (340.0, 0.84, "Mai Ta (5 cánh)"),
            MaiVariety.MaiHongDiep => (285.0, 0.86, "Mai Hồng Diệp"),
            _ => throw new ArgumentOutOfRangeException(nameof(request.Variety), request.Variety, "Giống mai không hợp lệ.")
        };

        var budFactor = request.BudSize switch
        {
            BudSize.Small => 1.15,
            BudSize.Medium => 1.00,
            BudSize.Large => 0.85,
            _ => 1.00
        };

        var mediumFactor = request.PlantingMedium switch
        {
            PlantingMedium.Pot => 1.00,
            PlantingMedium.Ground => 1.10,
            _ => 1.00
        };

        var requiredEtu = Math.Round(baseEtu * budFactor * mediumFactor, 2);
        var huskCrackEtuTarget = requiredEtu * huskCrackRatio;

        var windowStart = targetBloomDate.AddDays(-ScenarioWindowDays);

        // Pick the 10 most recent completed historical winter years ending at or before ArchiveEndDate
        var todayShifted = ShiftDateToYear(targetBloomDate, dataset.TodayVietnam.Year);
        var latestHistYear = todayShifted <= dataset.ArchiveEndDate
            ? dataset.TodayVietnam.Year
            : dataset.TodayVietnam.Year - 1;

        var historicalYears = Enumerable.Range(latestHistYear - (ScenarioCount - 1), ScenarioCount).ToList();

        var scenarios = new List<ScenarioResult>(ScenarioCount);
        var stitchedByYear = new List<Dictionary<DateOnly, DailyWeatherPoint>>(ScenarioCount);

        foreach (var histYear in historicalYears)
        {
            var yearDelta = targetBloomDate.Year - histYear;
            var stitched = new Dictionary<DateOnly, DailyWeatherPoint>(ScenarioWindowDays + 1);

            for (var d = windowStart; d <= targetBloomDate; d = d.AddDays(1))
            {
                if (dataset.ForecastAndObserved.TryGetValue(d, out var livePoint))
                {
                    stitched[d] = livePoint;
                }
                else
                {
                    var histDate = ShiftDateByYears(d, -yearDelta);
                    var histPoint = LookupArchiveWithFallback(dataset.HistoricalArchive, histDate);
                    stitched[d] = new DailyWeatherPoint
                    {
                        Date = d,
                        TMax = histPoint.TMax + tempOffset,
                        TMin = histPoint.TMin + tempOffset,
                        Precipitation = histPoint.Precipitation,
                        SunshineHours = histPoint.SunshineHours,
                        Source = "Historical"
                    };
                }
            }

            stitchedByYear.Add(stitched);

            // Backward integration from TargetBloomDate - 1
            double accEtu = 0.0;
            var defoliationDate = windowStart;
            for (var d = targetBloomDate.AddDays(-1); d >= windowStart; d = d.AddDays(-1))
            {
                var pt = stitched[d];
                accEtu += CalculateDailyEtu(pt.TMax, pt.TMin, pt.Precipitation, pt.SunshineHours);
                if (accEtu >= requiredEtu)
                {
                    defoliationDate = d;
                    break;
                }
            }

            // Forward integration to husk crack milestone
            double forwardEtu = 0.0;
            var huskCrackDate = targetBloomDate.AddDays(-1);
            double sumTemp = 0.0;
            double totalRain = 0.0;
            int activeDays = 0;

            for (var d = defoliationDate; d < targetBloomDate; d = d.AddDays(1))
            {
                var pt = stitched[d];
                var dayEtu = CalculateDailyEtu(pt.TMax, pt.TMin, pt.Precipitation, pt.SunshineHours);
                forwardEtu += dayEtu;
                if (forwardEtu >= huskCrackEtuTarget && huskCrackDate == targetBloomDate.AddDays(-1))
                {
                    huskCrackDate = d;
                }

                sumTemp += (pt.TMax + pt.TMin) / 2.0;
                totalRain += pt.Precipitation;
                activeDays++;
            }

            var avgTemp = activeDays > 0 ? Math.Round(sumTemp / activeDays, 1) : 0.0;

            scenarios.Add(new ScenarioResult
            {
                Year = histYear,
                DefoliationDate = defoliationDate,
                DefoliationLunar = VietnameseLunarCalendar.FormatLunarDate(defoliationDate, request.TetYear),
                DaysBeforeTet = targetBloomDate.DayNumber - defoliationDate.DayNumber,
                HuskCrackDate = huskCrackDate,
                AvgTemp = avgTemp,
                TotalRain = Math.Round(totalRain, 1)
            });
        }

        // Percentiles (P20, P50, P80)
        var sortedDefol = scenarios.Select(s => s.DefoliationDate.DayNumber).OrderBy(x => x).ToArray();
        var sortedHusk = scenarios.Select(s => s.HuskCrackDate.DayNumber).OrderBy(x => x).ToArray();

        var p20Date = DateOnly.FromDayNumber(PercentileDayNumber(sortedDefol, 0.20));
        var p50Date = DateOnly.FromDayNumber(PercentileDayNumber(sortedDefol, 0.50));
        var p80Date = DateOnly.FromDayNumber(PercentileDayNumber(sortedDefol, 0.80));
        var huskCrackP50 = DateOnly.FromDayNumber(PercentileDayNumber(sortedHusk, 0.50));

        // Weather Safety Filter within 14-day forecast
        var forecastCutoff = dataset.TodayVietnam.AddDays(14);
        var finalMedianDate = p50Date;
        DateOnly? originalMedianDate = null;
        var safetyFilterApplied = false;
        string? weatherWarning = null;

        if (p50Date >= dataset.TodayVietnam &&
            p50Date <= forecastCutoff &&
            dataset.ForecastAndObserved.TryGetValue(p50Date, out var p50Weather) &&
            IsUnsafeWeather(p50Weather))
        {
            safetyFilterApplied = true;
            var reason = BuildUnsafeReason(p50Weather);
            int[] offsets = [1, -1, 2, -2];
            DateOnly? safeCandidate = null;

            foreach (var offset in offsets)
            {
                var candidate = p50Date.AddDays(offset);
                if (candidate >= targetBloomDate)
                {
                    continue;
                }

                if (!dataset.ForecastAndObserved.TryGetValue(candidate, out var candWeather) || !IsUnsafeWeather(candWeather))
                {
                    safeCandidate = candidate;
                    break;
                }
            }

            if (safeCandidate.HasValue)
            {
                originalMedianDate = p50Date;
                finalMedianDate = safeCandidate.Value;
                var candLunar = VietnameseLunarCalendar.FormatLunarDate(finalMedianDate, request.TetYear);
                weatherWarning = $"Ngày tối ưu gốc ({p50Date:dd/MM/yyyy}) dự báo có {reason}. Hệ thống đã tự động dời sang ngày an toàn gần nhất: {finalMedianDate:dd/MM/yyyy} ({candLunar}).";
            }
            else
            {
                weatherWarning = $"Ngày tối ưu ({p50Date:dd/MM/yyyy}) và cả khung ±2 ngày đều dự báo có {reason}. Nên che chắn mưa/gió lạnh và tránh tưới đẫm khi lặt lá.";
            }
        }
        else
        {
            var windowWarnings = new List<string>();
            for (var d = p20Date; d <= p80Date; d = d.AddDays(1))
            {
                if (d >= dataset.TodayVietnam &&
                    d <= forecastCutoff &&
                    dataset.ForecastAndObserved.TryGetValue(d, out var dayWeather))
                {
                    if (IsUnsafeWeather(dayWeather))
                    {
                        windowWarnings.Add($"{d:dd/MM} ({BuildUnsafeReason(dayWeather)})");
                    }
                    else if (dayWeather.TMax >= 32.0)
                    {
                        windowWarnings.Add($"{d:dd/MM} (nắng nóng {dayWeather.TMax:F1}°C)");
                    }
                }
            }

            if (windowWarnings.Count > 0)
            {
                var preview = string.Join(", ", windowWarnings.Take(3));
                weatherWarning = $"Lưu ý trong khung lặt lá an toàn có ngày thời tiết bất lợi: {preview}. Ưu tiên chọn ngày khô ráo, nắng nhẹ.";
            }
        }

        // Build daily weather timeline with seamless forecast/historical overlap
        var timelineStartDay = Math.Max(
            windowStart.DayNumber,
            Math.Min(p20Date.AddDays(-5).DayNumber, targetBloomDate.AddDays(-45).DayNumber));
        var timelineStart = DateOnly.FromDayNumber(timelineStartDay);

        var timelineDays = new List<TimelineDayDto>();
        var lastForecastDate = dataset.ForecastAndObserved.Keys
            .Where(d => d >= timelineStart && d <= targetBloomDate)
            .OrderByDescending(d => d)
            .Select(d => (DateOnly?)d)
            .FirstOrDefault();

        double cumulativeEtu = 0.0;
        for (var d = timelineStart; d <= targetBloomDate; d = d.AddDays(1))
        {
            DailyWeatherPoint point;
            bool isForecast;

            if (dataset.ForecastAndObserved.TryGetValue(d, out var livePoint))
            {
                point = livePoint;
                isForecast = true;
            }
            else
            {
                var samples = stitchedByYear.Select(s => s[d]).ToList();
                point = new DailyWeatherPoint
                {
                    Date = d,
                    TMax = samples.Average(p => p.TMax),
                    TMin = samples.Average(p => p.TMin),
                    Precipitation = samples.Average(p => p.Precipitation),
                    SunshineHours = samples.Average(p => p.SunshineHours),
                    Source = "Historical"
                };
                isForecast = false;
            }

            var dailyEtu = CalculateDailyEtu(point.TMax, point.TMin, point.Precipitation, point.SunshineHours);
            double? cumOut = null;
            if (d == finalMedianDate)
            {
                cumOut = 0.0;
                if (d < targetBloomDate)
                {
                    cumulativeEtu += dailyEtu;
                }
            }
            else if (d > finalMedianDate && d <= targetBloomDate)
            {
                cumOut = Math.Round(cumulativeEtu, 1);
                if (d < targetBloomDate)
                {
                    cumulativeEtu += dailyEtu;
                }
            }

            var tMaxRound = Math.Round(point.TMax, 1);
            var tMinRound = Math.Round(point.TMin, 1);
            var tempAvgRound = Math.Round((tMaxRound + tMinRound) / 2.0, 1);
            var diurnalRound = Math.Round(tMaxRound - tMinRound, 1);
            var isBridgeDay = lastForecastDate.HasValue && d == lastForecastDate.Value;

            timelineDays.Add(new TimelineDayDto
            {
                Date = d,
                Label = d.ToString("dd/MM"),
                LunarLabel = VietnameseLunarCalendar.FormatLunarDate(d, request.TetYear),
                Source = point.Source,
                IsForecast = isForecast,
                TMax = tMaxRound,
                TMin = tMinRound,
                TempAvg = tempAvgRound,
                TempRange = [tMinRound, tMaxRound],
                DiurnalAmplitude = diurnalRound,
                Precipitation = Math.Round(point.Precipitation, 1),
                SunshineHours = Math.Round(point.SunshineHours, 1),
                DailyEtu = Math.Round(dailyEtu, 1),
                CumulativeEtu = cumOut,
                TMaxForecast = isForecast ? tMaxRound : null,
                TMinForecast = isForecast ? tMinRound : null,
                TMaxHistorical = (!isForecast || isBridgeDay) ? tMaxRound : null,
                TMinHistorical = (!isForecast || isBridgeDay) ? tMinRound : null
            });
        }

        var monthlySummaries = BuildMonthlySummaries(targetBloomDate, historicalYears, dataset, tempOffset);

        var windowStartDisplay = VietnameseLunarCalendar.ToLunarDisplay(p20Date, request.TetYear);
        var windowEndDisplay = VietnameseLunarCalendar.ToLunarDisplay(p80Date, request.TetYear);
        var medianDisplay = VietnameseLunarCalendar.ToLunarDisplay(finalMedianDate, request.TetYear);
        var originalMedianDisplay = originalMedianDate.HasValue
            ? VietnameseLunarCalendar.ToLunarDisplay(originalMedianDate.Value, request.TetYear)
            : null;
        var huskCrackDisplay = VietnameseLunarCalendar.ToLunarDisplay(huskCrackP50, request.TetYear);

        var defaultGuidance = BuildDefaultGuidance(
            request,
            varietyName,
            tetInfo,
            tempOffset,
            windowStartDisplay,
            windowEndDisplay,
            medianDisplay,
            originalMedianDisplay,
            huskCrackDisplay,
            safetyFilterApplied,
            weatherWarning);

        var weatherSummaryPhases = BuildWeatherSummaryPhases(
            targetBloomDate,
            request.TetYear,
            finalMedianDate,
            huskCrackP50,
            dataset,
            stitchedByYear);

        return new MaiAnalysisResponse
        {
            Variety = request.Variety,
            VarietyName = varietyName,
            TetInfo = tetInfo,
            SeasonalTempOffset = tempOffset,
            BaseEtu = baseEtu,
            BudFactor = budFactor,
            MediumFactor = mediumFactor,
            RequiredEtu = requiredEtu,
            HuskCrackRatio = huskCrackRatio,
            RecommendedWindowStart = windowStartDisplay,
            RecommendedWindowEnd = windowEndDisplay,
            MedianDate = medianDisplay,
            OriginalMedianDate = originalMedianDisplay,
            SafetyFilterApplied = safetyFilterApplied,
            WeatherWarning = weatherWarning,
            ExpectedHuskCrackDate = huskCrackDisplay,
            ScenarioDistribution = scenarios,
            DailyTimeline = timelineDays,
            MonthlySummaries = monthlySummaries,
            DefaultGuidance = defaultGuidance,
            WeatherSummaryPhases = weatherSummaryPhases
        };
    }

    private static List<WeatherSummaryPhaseDto> BuildWeatherSummaryPhases(
        DateOnly targetBloomDate,
        int tetYear,
        DateOnly finalMedianDate,
        DateOnly huskCrackDate,
        WeatherDataset dataset,
        List<Dictionary<DateOnly, DailyWeatherPoint>> stitchedByYear)
    {
        var daysUntilTet = targetBloomDate.DayNumber - dataset.TodayVietnam.DayNumber;
        var phaseStart = (dataset.TodayVietnam <= targetBloomDate && daysUntilTet <= ScenarioWindowDays)
            ? dataset.TodayVietnam
            : targetBloomDate.AddDays(-56);

        var phases = new List<WeatherSummaryPhaseDto>();
        var cursor = phaseStart;

        while (cursor <= targetBloomDate)
        {
            var blockEnd = cursor.AddDays(6);
            if (blockEnd > targetBloomDate)
            {
                blockEnd = targetBloomDate;
            }

            var blockPoints = new List<DailyWeatherPoint>();
            var forecastDaysInBlock = 0;

            for (var d = cursor; d <= blockEnd; d = d.AddDays(1))
            {
                if (dataset.ForecastAndObserved.TryGetValue(d, out var livePoint))
                {
                    blockPoints.Add(livePoint);
                    forecastDaysInBlock++;
                }
                else
                {
                    var samples = stitchedByYear
                        .Where(s => s.ContainsKey(d))
                        .Select(s => s[d])
                        .ToList();

                    if (samples.Count > 0)
                    {
                        blockPoints.Add(new DailyWeatherPoint
                        {
                            Date = d,
                            TMax = samples.Average(p => p.TMax),
                            TMin = samples.Average(p => p.TMin),
                            Precipitation = samples.Average(p => p.Precipitation),
                            SunshineHours = samples.Average(p => p.SunshineHours),
                            Source = "Historical"
                        });
                    }
                }
            }

            if (blockPoints.Count > 0)
            {
                var minTMin = blockPoints.Min(p => p.TMin);
                var maxTMax = blockPoints.Max(p => p.TMax);
                var avgTemp = blockPoints.Average(p => (p.TMax + p.TMin) / 2.0);
                var avgSun = blockPoints.Average(p => p.SunshineHours);
                var rainyDays = blockPoints.Count(p => p.Precipitation >= 5.0);
                var hasHeavyRain = blockPoints.Any(p => p.Precipitation >= 15.0);

                var conditionSummary =
                    (minTMin < 17.0 && hasHeavyRain) || (minTMin < 18.0 && rainyDays >= 2)
                        ? "Có đợt mưa lạnh"
                        : minTMin < 17.5
                            ? "Trời trở rét về đêm"
                            : (rainyDays >= 3 || hasHeavyRain)
                                ? "Có ngày mưa vừa đến lớn"
                                : (avgTemp >= 23.5 && avgSun >= 6.5 && rainyDays <= 1)
                                    ? "Nắng ấm thuận lợi"
                                    : rainyDays <= 1
                                        ? "Trời mát, ít mưa"
                                        : "Mát dịu, có mưa rào nhẹ";

                var dataBasis = forecastDaysInBlock * 2 >= blockPoints.Count
                    ? "Dự báo thực tế"
                    : "Tham khảo nhiều năm";

                var startLunar = FormatCompactLunarDate(cursor, tetYear);
                var endLunar = FormatCompactLunarDate(blockEnd, tetYear);
                var lunarRange = endLunar == "Mùng 1 Tết"
                    ? $"{startLunar} – {endLunar}"
                    : $"{startLunar} – {endLunar} ÂL";

                phases.Add(new WeatherSummaryPhaseDto
                {
                    PeriodLabel = $"{cursor:dd/MM} – {blockEnd:dd/MM}",
                    LunarRange = lunarRange,
                    TempMin = Math.Round(minTMin, 0),
                    TempMax = Math.Round(maxTMax, 0),
                    RainyDays = rainyDays,
                    AvgSunshineHours = Math.Round(avgSun, 1),
                    ConditionSummary = conditionSummary,
                    DataBasis = dataBasis,
                    ContainsDefoliationDate = finalMedianDate >= cursor && finalMedianDate <= blockEnd,
                    ContainsHuskCrackDate = huskCrackDate >= cursor && huskCrackDate <= blockEnd
                });
            }

            cursor = blockEnd.AddDays(1);
        }

        return phases;
    }

    private static string FormatCompactLunarDate(DateOnly date, int tetYear)
    {
        var full = VietnameseLunarCalendar.FormatLunarDate(date, tetYear);
        if (full == "Mùng 1 Tết")
        {
            return full;
        }

        return full
            .Replace(" tháng Chạp", "/12")
            .Replace(" tháng Giêng", "/01")
            .Replace(" tháng 11", "/11")
            .Replace(" tháng 10", "/10")
            .Replace("Mùng ", "");
    }

    private static DefaultGuidanceDto BuildDefaultGuidance(
        AnalyzeRequest request,
        string varietyName,
        TetYearInfo tetInfo,
        double tempOffset,
        LunarDateDisplay windowStart,
        LunarDateDisplay windowEnd,
        LunarDateDisplay median,
        LunarDateDisplay? originalMedian,
        LunarDateDisplay huskCrack,
        bool safetyFilterApplied,
        string? weatherWarning)
    {
        var seasonPhrase = tempOffset switch
        {
            > 0.05 => $"nắng ấm hơn mọi năm (+{tempOffset:F1}°C)",
            < -0.05 => $"rét hơn mọi năm ({tempOffset:F1}°C)",
            _ => "tương đương mọi năm"
        };

        var varietyPaceNote = request.Variety == MaiVariety.MaiTa5Canh
            ? $"{varietyName} thường nở chậm hơn Mai Hồng Diệp khoảng 5–7 ngày nên cần lặt lá sớm hơn."
            : $"{varietyName} nhạy nắng và bung nụ nhanh hơn Mai Ta nên không nên lặt quá sớm.";

        var budNote = request.BudSize switch
        {
            BudSize.Small => "cây nụ kim (nhỏ) nên cần lặt sớm hơn để kịp lớn nụ",
            BudSize.Large => "cây nụ to nên lùi ngày lặt lá lại kẻo hoa nở sớm trước Tết",
            _ => "cây nụ vừa nên giữ đúng lịch chuẩn"
        };

        var mediumNote = request.PlantingMedium == PlantingMedium.Ground
            ? "cây trồng đất giữ ẩm lâu hơn chậu nên cần thêm vài ngày khô ráo để kích nụ"
            : "cây trồng chậu thoát nước nhanh nên dễ chủ động hãm hoặc kích nước";

        var shiftSentence = safetyFilterApplied && originalMedian is not null
            ? $" Ngày gốc ({originalMedian.SolarFormatted} — {originalMedian.LunarFormatted}) vướng mưa lạnh nên đã tự động dời sang ngày an toàn hơn."
            : string.Empty;

        var summary =
            $"Nên lặt lá {varietyName} vào ngày {median.SolarFormatted} ({median.LunarFormatted}, trước Tết {median.DaysBeforeTet} ngày) để hoa nở rộ đúng Mùng 1 Tết {tetInfo.CanChi} ({tetInfo.SolarDate:dd/MM/yyyy}). " +
            $"Thời tiết năm nay dự kiến {seasonPhrase}.{shiftSentence}";

        var weatherBullet = safetyFilterApplied && originalMedian is not null
            ? $"Tránh mưa lớn hoặc trời trở rét ngày {originalMedian.SolarFormatted} ({originalMedian.LunarFormatted}) nên dời sang ngày {median.SolarFormatted} ({median.LunarFormatted}) cho cây khỏe và nụ khỏi chùn."
            : !string.IsNullOrWhiteSpace(weatherWarning)
                ? weatherWarning
                : "Dự báo 2 tuần tới chưa có đợt mưa lớn hay rét sâu đáng ngại, thuận lợi để xuống lá trong khung ngày đẹp.";

        var whyThisDate = new List<string>
        {
            $"{varietyPaceNote} Với {budNote} và {mediumNote}, ngày này là vừa đẹp.",
            $"Theo kinh nghiệm 10 mùa Tết gần đây tại Đà Nẵng, khung ngày lặt lá an toàn là từ {windowStart.SolarFormatted} ({windowStart.LunarFormatted}) đến {windowEnd.SolarFormatted} ({windowEnd.LunarFormatted}).",
            weatherBullet
        };

        var careTimeline = new List<CareStepDto>
        {
            new()
            {
                Stage = "Từ nay đến trước ngày lặt lá (2–3 ngày trước)",
                Advice = "Ngưng tưới nhẹ cho ráo chậu, giữ ẩm đều và tránh tưới đẫm gây sốc nước. Quan sát nụ hoa để chắc chắn lá đã già và dễ bứt."
            },
            new()
            {
                Stage = $"Ngày lặt lá ({median.SolarFormatted} — {median.LunarFormatted})",
                Advice = "Chọn lúc trời tạnh ráo, nắng nhẹ buổi sáng để lặt lá. Tuốt nhẹ tay theo chiều thuận tránh làm gãy nụ; lặt xong tưới đẫm lại một lần cho cây hồi sức."
            },
            new()
            {
                Stage = $"Mốc kiểm tra bung vỏ trấu ({huskCrack.SolarFormatted} — {huskCrack.LunarFormatted})",
                Advice = "Ra vườn xem nụ đã bung vỏ trấu đều chưa: nếu bung sớm thì đưa vào chỗ mát, che lưới lan để hãm; nếu bung chậm thì đưa ra nắng ấm và tưới nước ấm 30–35°C vào gốc để kích."
            },
            new()
            {
                Stage = "Sát Tết (cuối tháng Chạp đến Mùng 1 Tết)",
                Advice = "Tưới giữ ẩm nhẹ mỗi sáng, tránh tưới trực tiếp lên cánh hoa lúc trời nắng gắt. Che gió mạnh hoặc mưa dầm nếu có để hoa giữ màu vàng tươi và lâu tàn."
            }
        };

        return new DefaultGuidanceDto
        {
            Summary = summary,
            WhyThisDate = whyThisDate,
            CareTimeline = careTimeline
        };
    }

    private static List<MonthlySummaryDto> BuildMonthlySummaries(
        DateOnly targetBloomDate,
        List<int> historicalYears,
        WeatherDataset dataset,
        double tempOffset)
    {
        (int Year, int Month, string Label)[] months =
        [
            (targetBloomDate.Year - 1, 11, "Tháng 11"),
            (targetBloomDate.Year - 1, 12, "Tháng 12"),
            (targetBloomDate.Year, 1, "Tháng 1"),
            (targetBloomDate.Year, 2, "Tháng 2")
        ];

        var summaries = new List<MonthlySummaryDto>(months.Length);

        foreach (var (seasonYear, month, label) in months)
        {
            // 10-year historical averages for this winter month
            var histAvgTemps = new List<double>();
            var histRainTotals = new List<double>();
            var histSunHours = new List<double>();

            foreach (var histBloomYear in historicalYears)
            {
                var histYear = month >= 11 ? histBloomYear - 1 : histBloomYear;
                var daysInHistMonth = DateTime.DaysInMonth(histYear, month);
                var monthPoints = new List<DailyWeatherPoint>(daysInHistMonth);

                for (var day = 1; day <= daysInHistMonth; day++)
                {
                    var d = new DateOnly(histYear, month, day);
                    if (dataset.HistoricalArchive.TryGetValue(d, out var pt))
                    {
                        monthPoints.Add(pt);
                    }
                }

                if (monthPoints.Count > 0)
                {
                    histAvgTemps.Add(monthPoints.Average(p => (p.TMax + p.TMin) / 2.0));
                    histRainTotals.Add(monthPoints.Sum(p => p.Precipitation));
                    histSunHours.Add(monthPoints.Average(p => p.SunshineHours));
                }
            }

            // Current season stitched monthly metrics
            var daysInSeasonMonth = DateTime.DaysInMonth(seasonYear, month);
            var currentTemps = new List<double>(daysInSeasonMonth);
            var currentRainTotal = 0.0;
            var currentSunHours = new List<double>(daysInSeasonMonth);

            for (var day = 1; day <= daysInSeasonMonth; day++)
            {
                var seasonDate = new DateOnly(seasonYear, month, day);
                if (dataset.ForecastAndObserved.TryGetValue(seasonDate, out var livePoint))
                {
                    currentTemps.Add((livePoint.TMax + livePoint.TMin) / 2.0);
                    currentRainTotal += livePoint.Precipitation;
                    currentSunHours.Add(livePoint.SunshineHours);
                }
                else
                {
                    var samples = new List<DailyWeatherPoint>(historicalYears.Count);
                    foreach (var histBloomYear in historicalYears)
                    {
                        var yearDelta = targetBloomDate.Year - histBloomYear;
                        var histDate = ShiftDateByYears(seasonDate, -yearDelta);
                        samples.Add(LookupArchiveWithFallback(dataset.HistoricalArchive, histDate));
                    }

                    if (samples.Count > 0)
                    {
                        var avgTMax = samples.Average(p => p.TMax + tempOffset);
                        var avgTMin = samples.Average(p => p.TMin + tempOffset);
                        currentTemps.Add((avgTMax + avgTMin) / 2.0);
                        currentRainTotal += samples.Average(p => p.Precipitation);
                        currentSunHours.Add(samples.Average(p => p.SunshineHours));
                    }
                }
            }

            summaries.Add(new MonthlySummaryDto
            {
                MonthLabel = label,
                CurrentAvgTemp = currentTemps.Count > 0 ? Math.Round(currentTemps.Average(), 1) : 0.0,
                HistoricalAvgTemp = histAvgTemps.Count > 0 ? Math.Round(histAvgTemps.Average(), 1) : 0.0,
                CurrentTotalRainMm = Math.Round(currentRainTotal, 1),
                HistoricalTotalRainMm = histRainTotals.Count > 0 ? Math.Round(histRainTotals.Average(), 1) : 0.0,
                CurrentAvgSunshineHours = currentSunHours.Count > 0 ? Math.Round(currentSunHours.Average(), 1) : 0.0,
                HistoricalAvgSunshineHours = histSunHours.Count > 0 ? Math.Round(histSunHours.Average(), 1) : 0.0
            });
        }

        return summaries;
    }

    private static bool IsUnsafeWeather(DailyWeatherPoint point) =>
        point.Precipitation >= 15.0 || point.TMin < 17.0;

    private static string BuildUnsafeReason(DailyWeatherPoint point)
    {
        var parts = new List<string>();
        if (point.Precipitation >= 15.0)
        {
            parts.Add($"mưa lớn ({point.Precipitation:F1} mm)");
        }
        if (point.TMin < 17.0)
        {
            parts.Add($"rét sâu (nhiệt độ thấp nhất {point.TMin:F1}°C)");
        }
        return string.Join(" và ", parts);
    }

    private static int PercentileDayNumber(int[] sorted, double p)
    {
        if (sorted.Length == 0)
        {
            throw new InvalidOperationException("Không có dữ liệu kịch bản lịch sử để tính phân vị.");
        }

        if (sorted.Length == 1)
        {
            return sorted[0];
        }

        var idx = p * (sorted.Length - 1);
        var lower = (int)Math.Floor(idx);
        var upper = (int)Math.Ceiling(idx);
        if (lower == upper)
        {
            return sorted[lower];
        }

        var weight = idx - lower;
        return (int)Math.Round(sorted[lower] + weight * (sorted[upper] - sorted[lower]));
    }

    private static DateOnly ShiftDateByYears(DateOnly date, int years)
    {
        var targetYear = date.Year + years;
        return ShiftDateToYear(date, targetYear);
    }

    private static DateOnly ShiftDateToYear(DateOnly date, int targetYear)
    {
        var day = Math.Min(date.Day, DateTime.DaysInMonth(targetYear, date.Month));
        return new DateOnly(targetYear, date.Month, day);
    }

    private static DailyWeatherPoint LookupArchiveWithFallback(
        Dictionary<DateOnly, DailyWeatherPoint> archive,
        DateOnly targetDate)
    {
        if (archive.TryGetValue(targetDate, out var exact))
        {
            return exact;
        }

        for (var delta = 1; delta <= 7; delta++)
        {
            if (archive.TryGetValue(targetDate.AddDays(-delta), out var prev))
            {
                return prev;
            }
            if (archive.TryGetValue(targetDate.AddDays(delta), out var next))
            {
                return next;
            }
        }

        throw new InvalidOperationException(
            $"Không tìm thấy dữ liệu thời tiết lịch sử quanh ngày {targetDate:yyyy-MM-dd}.");
    }
}
