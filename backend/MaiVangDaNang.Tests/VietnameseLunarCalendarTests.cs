using MaiVangDaNang.Api.Helpers;
using Xunit;

namespace MaiVangDaNang.Tests;

public sealed class VietnameseLunarCalendarTests
{
    [Theory]
    [InlineData(2027, 2, 6, 2027, "Mùng 1 Tết")]
    [InlineData(2027, 2, 5, 2027, "29 tháng Chạp")]
    [InlineData(2027, 1, 8, 2027, "01 tháng Chạp")]
    [InlineData(2027, 1, 7, 2027, "30 tháng 11")]
    public void FormatLunarDate_Handles29DayThangChap_Tet2027(
        int year, int month, int day, int tetYear, string expected)
    {
        var result = VietnameseLunarCalendar.FormatLunarDate(new DateOnly(year, month, day), tetYear);
        Assert.Equal(expected, result);
    }

    [Theory]
    [InlineData(2030, 2, 3, 2030, "Mùng 1 Tết")]
    [InlineData(2030, 2, 2, 2030, "30 tháng Chạp")]
    [InlineData(2030, 1, 4, 2030, "01 tháng Chạp")]
    public void FormatLunarDate_Handles30DayThangChap_Tet2030(
        int year, int month, int day, int tetYear, string expected)
    {
        var result = VietnameseLunarCalendar.FormatLunarDate(new DateOnly(year, month, day), tetYear);
        Assert.Equal(expected, result);
    }

    [Fact]
    public void GetSupportedTetYears_Returns2026Through2035()
    {
        var years = VietnameseLunarCalendar.GetSupportedTetYears();
        Assert.Equal(10, years.Count);
        Assert.Equal(2026, years[0].Year);
        Assert.Equal(2035, years[^1].Year);
    }

    [Fact]
    public void GetTetInfo_ThrowsForUnsupportedYear()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => VietnameseLunarCalendar.GetTetInfo(2025));
        Assert.Throws<ArgumentOutOfRangeException>(() => VietnameseLunarCalendar.GetTetInfo(2036));
    }
}
