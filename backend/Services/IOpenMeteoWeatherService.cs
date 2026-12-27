using MaiVangDaNang.Api.Models;

namespace MaiVangDaNang.Api.Services;

public interface IOpenMeteoWeatherService
{
    Task<WeatherDataset> GetDaNangWeatherDatasetAsync(CancellationToken cancellationToken = default);
}
