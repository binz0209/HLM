using MaiVangDaNang.Api.Models;

namespace MaiVangDaNang.Api.Services;

public interface IDefoliationCalculatorService
{
    Task<MaiAnalysisResponse> AnalyzeAsync(AnalyzeRequest request, CancellationToken cancellationToken = default);
    Task<MaiComparisonResponse> CompareAsync(CompareRequest request, CancellationToken cancellationToken = default);
}
