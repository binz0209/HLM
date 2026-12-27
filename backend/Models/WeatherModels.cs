using System.Text.Json.Serialization;

namespace MaiVangDaNang.Api.Models;

public sealed class DailyWeatherPoint
{
    public DateOnly Date { get; init; }
    public double TMax { get; init; }
    public double TMin { get; init; }
    public double Precipitation { get; init; }
    public double SunshineHours { get; init; }
    public string Source { get; init; } = "Historical";
}

public sealed class OpenMeteoDailyResponse
{
    [JsonPropertyName("daily")]
    public OpenMeteoDailyData? Daily { get; set; }
}

public sealed class OpenMeteoDailyData
{
    [JsonPropertyName("time")]
    public string[] Time { get; set; } = [];

    [JsonPropertyName("temperature_2m_max")]
    public double?[] Temperature2mMax { get; set; } = [];

    [JsonPropertyName("temperature_2m_min")]
    public double?[] Temperature2mMin { get; set; } = [];

    [JsonPropertyName("precipitation_sum")]
    public double?[] PrecipitationSum { get; set; } = [];

    [JsonPropertyName("sunshine_duration")]
    public double?[] SunshineDuration { get; set; } = [];
}

public sealed class WeatherDataset
{
    public Dictionary<DateOnly, DailyWeatherPoint> ForecastAndObserved { get; init; } = new();
    public Dictionary<DateOnly, DailyWeatherPoint> HistoricalArchive { get; init; } = new();
    public DateOnly TodayVietnam { get; init; }
    public DateOnly ArchiveEndDate { get; init; }
}
