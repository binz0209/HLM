using System.ComponentModel.DataAnnotations;

namespace MaiVangDaNang.Api.Models;

public sealed class AnalyzeRequest
{
    public MaiVariety Variety { get; set; } = MaiVariety.MaiTa5Canh;
    public BudSize BudSize { get; set; } = BudSize.Medium;
    public PlantingMedium PlantingMedium { get; set; } = PlantingMedium.Pot;

    [Range(2026, 2035, ErrorMessage = "Năm Tết hỗ trợ từ 2026 đến 2035.")]
    public int TetYear { get; set; } = 2027;

    [Range(-2.0, 2.0, ErrorMessage = "Độ lệch nhiệt độ theo mùa phải nằm trong khoảng -2.0°C đến +2.0°C.")]
    public double SeasonalTempOffset { get; set; } = 0.0;
}

public sealed class CompareRequest
{
    public BudSize BudSize { get; set; } = BudSize.Medium;
    public PlantingMedium PlantingMedium { get; set; } = PlantingMedium.Pot;

    [Range(2026, 2035, ErrorMessage = "Năm Tết hỗ trợ từ 2026 đến 2035.")]
    public int TetYear { get; set; } = 2027;

    [Range(-2.0, 2.0, ErrorMessage = "Độ lệch nhiệt độ theo mùa phải nằm trong khoảng -2.0°C đến +2.0°C.")]
    public double SeasonalTempOffset { get; set; } = 0.0;
}

public sealed class TetYearInfo
{
    public int Year { get; init; }
    public string CanChi { get; init; } = string.Empty;
    public DateOnly SolarDate { get; init; }
    public string DisplayLabel { get; init; } = string.Empty;
}

public sealed class LunarDateDisplay
{
    public DateOnly SolarDate { get; init; }
    public string SolarFormatted { get; init; } = string.Empty;
    public string LunarFormatted { get; init; } = string.Empty;
    public int DaysBeforeTet { get; init; }
}

public sealed class ScenarioResult
{
    public int Year { get; init; }
    public DateOnly DefoliationDate { get; init; }
    public string DefoliationLunar { get; init; } = string.Empty;
    public int DaysBeforeTet { get; init; }
    public DateOnly HuskCrackDate { get; init; }
    public double AvgTemp { get; init; }
    public double TotalRain { get; init; }
}

public sealed class MonthlySummaryDto
{
    public string MonthLabel { get; init; } = string.Empty;
    public double CurrentAvgTemp { get; init; }
    public double HistoricalAvgTemp { get; init; }
    public double CurrentTotalRainMm { get; init; }
    public double HistoricalTotalRainMm { get; init; }
    public double CurrentAvgSunshineHours { get; init; }
    public double HistoricalAvgSunshineHours { get; init; }
}

public sealed class TimelineDayDto
{
    public DateOnly Date { get; init; }
    public string Label { get; init; } = string.Empty;
    public string LunarLabel { get; init; } = string.Empty;
    public string Source { get; init; } = string.Empty;
    public bool IsForecast { get; init; }
    public double TMax { get; init; }
    public double TMin { get; init; }
    public double TempAvg { get; init; }
    public double[] TempRange { get; init; } = [];
    public double DiurnalAmplitude { get; init; }
    public double Precipitation { get; init; }
    public double SunshineHours { get; init; }
    public double DailyEtu { get; init; }
    public double? CumulativeEtu { get; init; }
    public double? TMaxForecast { get; init; }
    public double? TMinForecast { get; init; }
    public double? TMaxHistorical { get; init; }
    public double? TMinHistorical { get; init; }
}

public sealed class CareStepDto
{
    public string Stage { get; init; } = string.Empty;
    public string Advice { get; init; } = string.Empty;
}

public sealed class DefaultGuidanceDto
{
    public string Summary { get; init; } = string.Empty;
    public List<string> WhyThisDate { get; init; } = [];
    public List<CareStepDto> CareTimeline { get; init; } = [];
}

public sealed class WeatherSummaryPhaseDto
{
    public string PeriodLabel { get; init; } = string.Empty;
    public string LunarRange { get; init; } = string.Empty;
    public double TempMin { get; init; }
    public double TempMax { get; init; }
    public int RainyDays { get; init; }
    public double AvgSunshineHours { get; init; }
    public string ConditionSummary { get; init; } = string.Empty;
    public string DataBasis { get; init; } = string.Empty;
    public bool ContainsDefoliationDate { get; init; }
    public bool ContainsHuskCrackDate { get; init; }
}

public sealed class MaiAnalysisResponse
{
    public MaiVariety Variety { get; init; }
    public string VarietyName { get; init; } = string.Empty;
    public TetYearInfo TetInfo { get; init; } = new();
    public double SeasonalTempOffset { get; init; }
    public double BaseEtu { get; init; }
    public double BudFactor { get; init; }
    public double MediumFactor { get; init; }
    public double RequiredEtu { get; init; }
    public double HuskCrackRatio { get; init; }
    public LunarDateDisplay RecommendedWindowStart { get; init; } = new();
    public LunarDateDisplay RecommendedWindowEnd { get; init; } = new();
    public LunarDateDisplay MedianDate { get; init; } = new();
    public LunarDateDisplay? OriginalMedianDate { get; init; }
    public bool SafetyFilterApplied { get; init; }
    public string? WeatherWarning { get; init; }
    public LunarDateDisplay ExpectedHuskCrackDate { get; init; } = new();
    public List<ScenarioResult> ScenarioDistribution { get; init; } = [];
    public List<TimelineDayDto> DailyTimeline { get; init; } = [];
    public List<MonthlySummaryDto> MonthlySummaries { get; init; } = [];
    public DefaultGuidanceDto DefaultGuidance { get; init; } = new();
    public List<WeatherSummaryPhaseDto> WeatherSummaryPhases { get; init; } = [];
}

public sealed class MaiComparisonResponse
{
    public TetYearInfo TetInfo { get; init; } = new();
    public double SeasonalTempOffset { get; init; }
    public MaiAnalysisResponse MaiTa5Canh { get; init; } = new();
    public MaiAnalysisResponse MaiHongDiep { get; init; } = new();
}
