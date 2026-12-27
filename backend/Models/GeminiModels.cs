namespace MaiVangDaNang.Api.Models;

public sealed class GeminiOptions
{
    public const string SectionName = "Gemini";

    public string ApiKey { get; set; } = string.Empty;
    public string Model { get; set; } = "gemini-3.5-flash-lite";
    public int TimeoutSeconds { get; set; } = 30;
}

public sealed class AiStatusResponse
{
    public bool IsServerKeyConfigured { get; init; }
    public string Model { get; init; } = string.Empty;
}

public sealed class AiExplanationResponse
{
    public string Headline { get; init; } = string.Empty;
    public List<string> WhyThisDate { get; init; } = [];
    public string WeatherImpact { get; init; } = string.Empty;
    public string VarietyAdvice { get; init; } = string.Empty;
    public List<string> CareChecklist { get; init; } = [];
    public string RiskLevel { get; init; } = "Low";
    public string Model { get; init; } = string.Empty;
    public bool FromCache { get; init; }
}

public sealed class GeminiServiceException : Exception
{
    public int StatusCode { get; }

    public GeminiServiceException(int statusCode, string message) : base(message)
    {
        StatusCode = statusCode;
    }
}
