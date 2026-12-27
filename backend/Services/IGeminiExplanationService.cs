using MaiVangDaNang.Api.Models;

namespace MaiVangDaNang.Api.Services;

public interface IGeminiExplanationService
{
    AiStatusResponse GetStatus();

    Task<AiExplanationResponse> ExplainAsync(
        AnalyzeRequest request,
        MaiAnalysisResponse analysis,
        string? headerApiKey,
        CancellationToken cancellationToken = default);
}
