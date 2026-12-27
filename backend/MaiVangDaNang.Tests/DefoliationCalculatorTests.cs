using MaiVangDaNang.Api.Models;
using MaiVangDaNang.Api.Services;
using Xunit;

namespace MaiVangDaNang.Tests;

public sealed class DefoliationCalculatorTests
{
    private sealed class StubWeatherService : IOpenMeteoWeatherService
    {
        private readonly WeatherDataset _dataset;

        public StubWeatherService(WeatherDataset dataset) => _dataset = dataset;

        public Task<WeatherDataset> GetDaNangWeatherDatasetAsync(CancellationToken cancellationToken = default) =>
            Task.FromResult(_dataset);
    }

    [Theory]
    [InlineData(25.0, 19.0, 2.0, 5.0, 9.0, 1.015, 1.00, 1.00)]
    [InlineData(35.0, 10.0, 20.0, 4.0, 9.5, 1.00, 0.85, 1.03)]   // T_max cap 32, T_min floor 13, cold heavy rain, diurnal > 8
    [InlineData(22.0, 19.5, 10.0, 14.0, 7.75, 1.15, 0.93, 0.97)] // moderate cold rain, diurnal < 4
    public void CalculateDailyEtu_AppliesAllFactorsAccurately(
        double tMax, double tMin, double rain, double sunHours,
        double expectedGdd, double expectedKSun, double expectedKRain, double expectedKDiurnal)
    {
        var actual = DefoliationCalculatorService.CalculateDailyEtu(tMax, tMin, rain, sunHours);
        var expected = expectedGdd * expectedKSun * expectedKRain * expectedKDiurnal;
        Assert.Equal(expected, actual, precision: 6);
    }

    [Fact]
    public async Task AnalyzeAndCompare_UsesCalibratedHuskCrackRatiosAndRealisticSpacing()
    {
        var dataset = BuildUniformDaNangDataset(new DateOnly(2026, 12, 27), tMax: 25.0, tMin: 19.0, rain: 2.0, sunHours: 5.0);
        var service = new DefoliationCalculatorService(new StubWeatherService(dataset));

        var comparison = await service.CompareAsync(new CompareRequest
        {
            BudSize = BudSize.Medium,
            PlantingMedium = PlantingMedium.Pot,
            TetYear = 2027,
            SeasonalTempOffset = 0.0
        });

        Assert.Equal(0.84, comparison.MaiTa5Canh.HuskCrackRatio);
        Assert.Equal(0.86, comparison.MaiHongDiep.HuskCrackRatio);

        var daysEarlier = comparison.MaiTa5Canh.MedianDate.DaysBeforeTet - comparison.MaiHongDiep.MedianDate.DaysBeforeTet;
        Assert.InRange(daysEarlier, 5, 7);

        Assert.InRange(comparison.MaiTa5Canh.ExpectedHuskCrackDate.DaysBeforeTet, 5, 7);
        Assert.InRange(comparison.MaiHongDiep.ExpectedHuskCrackDate.DaysBeforeTet, 5, 7);

        // Verify MonthlySummaries (Nov–Feb)
        var monthly = comparison.MaiTa5Canh.MonthlySummaries;
        Assert.Equal(4, monthly.Count);
        Assert.Equal(["Tháng 11", "Tháng 12", "Tháng 1", "Tháng 2"], monthly.Select(m => m.MonthLabel).ToArray());
        Assert.All(monthly, m =>
        {
            Assert.True(m.CurrentAvgTemp > 0);
            Assert.True(m.HistoricalAvgTemp > 0);
            Assert.True(m.CurrentTotalRainMm >= 0);
            Assert.True(m.CurrentAvgSunshineHours > 0);
        });

        // Verify TempRange, DiurnalAmplitude, and CumulativeEtu ramp (0 -> >= RequiredEtu)
        var timeline = comparison.MaiTa5Canh.DailyTimeline;
        Assert.All(timeline, d =>
        {
            Assert.Equal(2, d.TempRange.Length);
            Assert.Equal(d.TMin, d.TempRange[0]);
            Assert.Equal(d.TMax, d.TempRange[1]);
            Assert.Equal(Math.Round(d.TMax - d.TMin, 1), d.DiurnalAmplitude);
        });

        var defolPoint = timeline.Single(d => d.Date == comparison.MaiTa5Canh.MedianDate.SolarDate);
        var bloomPoint = timeline.Single(d => d.Date == comparison.TetInfo.SolarDate);
        Assert.Equal(0.0, defolPoint.CumulativeEtu);
        Assert.NotNull(bloomPoint.CumulativeEtu);
        Assert.True(bloomPoint.CumulativeEtu >= comparison.MaiTa5Canh.RequiredEtu);

        // Verify DefaultGuidance is populated in plain Vietnamese with zero technical/AI jargon
        var guidance = comparison.MaiTa5Canh.DefaultGuidance;
        Assert.False(string.IsNullOrWhiteSpace(guidance.Summary));
        Assert.Contains(comparison.MaiTa5Canh.MedianDate.SolarFormatted, guidance.Summary);
        Assert.InRange(guidance.WhyThisDate.Count, 2, 4);
        Assert.InRange(guidance.CareTimeline.Count, 3, 5);
        Assert.Contains(guidance.CareTimeline, s => s.Stage.Contains(comparison.MaiTa5Canh.ExpectedHuskCrackDate.SolarFormatted));

        var allText = guidance.Summary + " " + string.Join(" ", guidance.WhyThisDate) + " " + string.Join(" ", guidance.CareTimeline.Select(s => s.Stage + " " + s.Advice));
        Assert.DoesNotContain("ETU", allText, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("P50", allText, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("Gemini", allText, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("Nghệ nhân AI", allText, StringComparison.OrdinalIgnoreCase);

        // Verify WeatherSummaryPhases covers from today to Tet in plain Vietnamese
        var phases = comparison.MaiTa5Canh.WeatherSummaryPhases;
        Assert.NotEmpty(phases);
        Assert.StartsWith("27/12", phases[0].PeriodLabel);
        Assert.EndsWith("06/02", phases[^1].PeriodLabel);
        Assert.Contains(phases, p => p.ContainsDefoliationDate);
        Assert.All(phases, p =>
        {
            Assert.True(p.DataBasis is "Dự báo thực tế" or "Tham khảo nhiều năm");
            Assert.DoesNotContain("ETU", p.ConditionSummary, StringComparison.OrdinalIgnoreCase);
            Assert.DoesNotContain("GDD", p.ConditionSummary, StringComparison.OrdinalIgnoreCase);
            Assert.DoesNotContain("P50", p.ConditionSummary, StringComparison.OrdinalIgnoreCase);
            Assert.DoesNotContain("Offset", p.ConditionSummary, StringComparison.OrdinalIgnoreCase);
        });
    }

    [Fact]
    public async Task Analyze_ShiftsMedianDateWhenForecastIsUnsafeWithin14Days()
    {
        // First calculate the deterministic P50 date for MaiTa5Canh, 2027
        var baseToday = new DateOnly(2026, 12, 27);
        var cleanDataset = BuildUniformDaNangDataset(baseToday, tMax: 25.0, tMin: 19.0, rain: 2.0, sunHours: 5.0);
        var baseService = new DefoliationCalculatorService(new StubWeatherService(cleanDataset));
        var baseline = await baseService.AnalyzeAsync(new AnalyzeRequest
        {
            Variety = MaiVariety.MaiTa5Canh,
            BudSize = BudSize.Medium,
            PlantingMedium = PlantingMedium.Pot,
            TetYear = 2027,
            SeasonalTempOffset = 0.0
        });

        var p50 = baseline.MedianDate.SolarDate;

        // Place today right on P50 so it falls inside the 14-day forecast window, and mark P50 as heavy cold rain
        var unsafeDataset = BuildUniformDaNangDataset(p50, tMax: 25.0, tMin: 19.0, rain: 2.0, sunHours: 5.0);
        unsafeDataset.ForecastAndObserved[p50] = new DailyWeatherPoint
        {
            Date = p50,
            TMax = 21.0,
            TMin = 16.0,
            Precipitation = 22.0,
            SunshineHours = 1.0,
            Source = "Forecast"
        };

        var unsafeService = new DefoliationCalculatorService(new StubWeatherService(unsafeDataset));
        var shifted = await unsafeService.AnalyzeAsync(new AnalyzeRequest
        {
            Variety = MaiVariety.MaiTa5Canh,
            BudSize = BudSize.Medium,
            PlantingMedium = PlantingMedium.Pot,
            TetYear = 2027,
            SeasonalTempOffset = 0.0
        });

        Assert.True(shifted.SafetyFilterApplied);
        Assert.NotNull(shifted.OriginalMedianDate);
        Assert.Equal(p50, shifted.OriginalMedianDate!.SolarDate);
        Assert.NotEqual(p50, shifted.MedianDate.SolarDate);
        Assert.InRange(Math.Abs(shifted.MedianDate.SolarDate.DayNumber - p50.DayNumber), 1, 2);
        Assert.False(string.IsNullOrWhiteSpace(shifted.WeatherWarning));
    }

    private static WeatherDataset BuildUniformDaNangDataset(
        DateOnly today,
        double tMax,
        double tMin,
        double rain,
        double sunHours)
    {
        var forecast = new Dictionary<DateOnly, DailyWeatherPoint>();
        for (var d = today.AddDays(-30); d <= today.AddDays(14); d = d.AddDays(1))
        {
            forecast[d] = new DailyWeatherPoint
            {
                Date = d,
                TMax = tMax,
                TMin = tMin,
                Precipitation = rain,
                SunshineHours = sunHours,
                Source = d < today ? "Observed" : "Forecast"
            };
        }

        var archive = new Dictionary<DateOnly, DailyWeatherPoint>();
        var archiveStart = new DateOnly(today.Year - 11, 10, 1);
        var archiveEnd = today.AddDays(-5);
        for (var d = archiveStart; d <= archiveEnd; d = d.AddDays(1))
        {
            if (d.Month is >= 10 or <= 3)
            {
                archive[d] = new DailyWeatherPoint
                {
                    Date = d,
                    TMax = tMax,
                    TMin = tMin,
                    Precipitation = rain,
                    SunshineHours = sunHours,
                    Source = "Historical"
                };
            }
        }

        return new WeatherDataset
        {
            ForecastAndObserved = forecast,
            HistoricalArchive = archive,
            TodayVietnam = today,
            ArchiveEndDate = archiveEnd
        };
    }
}
