using MaiVangDaNang.Api.Helpers;
using MaiVangDaNang.Api.Models;
using MaiVangDaNang.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace MaiVangDaNang.Api.Controllers;

[ApiController]
[Route("api/mai")]
public sealed class MaiController : ControllerBase
{
    private readonly IDefoliationCalculatorService _calculatorService;
    private readonly IGeminiExplanationService _geminiService;
    private readonly ILogger<MaiController> _logger;

    public MaiController(
        IDefoliationCalculatorService calculatorService,
        IGeminiExplanationService geminiService,
        ILogger<MaiController> logger)
    {
        _calculatorService = calculatorService;
        _geminiService = geminiService;
        _logger = logger;
    }

    [HttpGet("tet-years")]
    [ProducesResponseType(typeof(List<TetYearInfo>), StatusCodes.Status200OK)]
    public ActionResult<List<TetYearInfo>> GetTetYears()
    {
        return Ok(VietnameseLunarCalendar.GetSupportedTetYears());
    }

    [HttpGet("ai-status")]
    [ProducesResponseType(typeof(AiStatusResponse), StatusCodes.Status200OK)]
    public ActionResult<AiStatusResponse> GetAiStatus()
    {
        return Ok(_geminiService.GetStatus());
    }

    [HttpPost("analyze")]
    [ProducesResponseType(typeof(MaiAnalysisResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<MaiAnalysisResponse>> Analyze(
        [FromBody] AnalyzeRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            var result = await _calculatorService.AnalyzeAsync(request, cancellationToken);
            return Ok(result);
        }
        catch (ArgumentOutOfRangeException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (HttpRequestException ex)
        {
            _logger.LogError(ex, "Failed to reach Open-Meteo API.");
            var codeHint = ex.StatusCode.HasValue ? $" (HTTP {(int)ex.StatusCode.Value})" : string.Empty;
            return Problem(
                title: "Dịch vụ thời tiết Open-Meteo tạm thời không khả dụng",
                detail: $"Không thể kết nối Open-Meteo API{codeHint} để lấy dữ liệu thời tiết Đà Nẵng. Vui lòng thử lại sau.",
                statusCode: StatusCodes.Status503ServiceUnavailable);
        }
        catch (TaskCanceledException ex) when (!cancellationToken.IsCancellationRequested)
        {
            _logger.LogError(ex, "Open-Meteo API request timed out.");
            return Problem(
                title: "Dịch vụ thời tiết Open-Meteo tạm thời không khả dụng",
                detail: "Yêu cầu dữ liệu thời tiết Open-Meteo bị quá thời gian chờ. Vui lòng thử lại sau.",
                statusCode: StatusCodes.Status503ServiceUnavailable);
        }
        catch (InvalidOperationException ex)
        {
            _logger.LogError(ex, "Open-Meteo API returned invalid or empty data.");
            return Problem(
                title: "Dịch vụ thời tiết Open-Meteo tạm thời không khả dụng",
                detail: "Dữ liệu trả về từ Open-Meteo không hợp lệ hoặc đang thiếu dữ liệu. Vui lòng thử lại sau.",
                statusCode: StatusCodes.Status503ServiceUnavailable);
        }
    }

    [HttpPost("compare")]
    [ProducesResponseType(typeof(MaiComparisonResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<MaiComparisonResponse>> Compare(
        [FromBody] CompareRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            var result = await _calculatorService.CompareAsync(request, cancellationToken);
            return Ok(result);
        }
        catch (ArgumentOutOfRangeException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (HttpRequestException ex)
        {
            _logger.LogError(ex, "Failed to reach Open-Meteo API during compare.");
            var codeHint = ex.StatusCode.HasValue ? $" (HTTP {(int)ex.StatusCode.Value})" : string.Empty;
            return Problem(
                title: "Dịch vụ thời tiết Open-Meteo tạm thời không khả dụng",
                detail: $"Không thể kết nối Open-Meteo API{codeHint} để lấy dữ liệu thời tiết Đà Nẵng. Vui lòng thử lại sau.",
                statusCode: StatusCodes.Status503ServiceUnavailable);
        }
        catch (TaskCanceledException ex) when (!cancellationToken.IsCancellationRequested)
        {
            _logger.LogError(ex, "Open-Meteo API request timed out during compare.");
            return Problem(
                title: "Dịch vụ thời tiết Open-Meteo tạm thời không khả dụng",
                detail: "Yêu cầu dữ liệu thời tiết Open-Meteo bị quá thời gian chờ. Vui lòng thử lại sau.",
                statusCode: StatusCodes.Status503ServiceUnavailable);
        }
        catch (InvalidOperationException ex)
        {
            _logger.LogError(ex, "Open-Meteo API returned invalid or empty data during compare.");
            return Problem(
                title: "Dịch vụ thời tiết Open-Meteo tạm thời không khả dụng",
                detail: "Dữ liệu trả về từ Open-Meteo không hợp lệ hoặc đang thiếu dữ liệu. Vui lòng thử lại sau.",
                statusCode: StatusCodes.Status503ServiceUnavailable);
        }
    }

    [HttpPost("explain")]
    [ProducesResponseType(typeof(AiExplanationResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    [ProducesResponseType(StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<AiExplanationResponse>> Explain(
        [FromBody] AnalyzeRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            var analysis = await _calculatorService.AnalyzeAsync(request, cancellationToken);
            var headerApiKey = Request.Headers["X-Gemini-Api-Key"].FirstOrDefault();
            var explanation = await _geminiService.ExplainAsync(request, analysis, headerApiKey, cancellationToken);
            return Ok(explanation);
        }
        catch (ArgumentOutOfRangeException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (GeminiServiceException ex)
        {
            return Problem(
                title: "Không thể tạo phân tích Gemini AI",
                detail: ex.Message,
                statusCode: ex.StatusCode);
        }
        catch (HttpRequestException ex)
        {
            _logger.LogError(ex, "Failed to reach Open-Meteo API during explain.");
            var codeHint = ex.StatusCode.HasValue ? $" (HTTP {(int)ex.StatusCode.Value})" : string.Empty;
            return Problem(
                title: "Dịch vụ thời tiết Open-Meteo tạm thời không khả dụng",
                detail: $"Không thể kết nối Open-Meteo API{codeHint} để lấy dữ liệu thời tiết Đà Nẵng. Vui lòng thử lại sau.",
                statusCode: StatusCodes.Status503ServiceUnavailable);
        }
        catch (TaskCanceledException ex) when (!cancellationToken.IsCancellationRequested)
        {
            _logger.LogError(ex, "Open-Meteo API request timed out during explain.");
            return Problem(
                title: "Dịch vụ thời tiết Open-Meteo tạm thời không khả dụng",
                detail: "Yêu cầu dữ liệu thời tiết Open-Meteo bị quá thời gian chờ. Vui lòng thử lại sau.",
                statusCode: StatusCodes.Status503ServiceUnavailable);
        }
    }
}
