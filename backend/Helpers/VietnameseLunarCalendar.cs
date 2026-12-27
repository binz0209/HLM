using MaiVangDaNang.Api.Models;

namespace MaiVangDaNang.Api.Helpers;

/// <summary>
/// Lightweight UTC+7 lookup helper for Vietnamese Tet dates (2026-2035).
/// Intentionally avoids ChineseLunisolarCalendar (UTC+8).
/// </summary>
public static class VietnameseLunarCalendar
{
    private sealed record TetEntry(int Year, DateOnly SolarDate, string CanChi, int ChapDays, int Thang11Days);

    private static readonly Dictionary<int, TetEntry> TetTable = new()
    {
        [2026] = new(2026, new DateOnly(2026, 2, 17), "Bính Ngọ", 29, 30),
        [2027] = new(2027, new DateOnly(2027, 2, 6), "Đinh Mùi", 29, 30),
        [2028] = new(2028, new DateOnly(2028, 1, 26), "Mậu Thân", 29, 30),
        [2029] = new(2029, new DateOnly(2029, 2, 13), "Kỷ Dậu", 29, 30),
        [2030] = new(2030, new DateOnly(2030, 2, 3), "Canh Tuất", 30, 29),
        [2031] = new(2031, new DateOnly(2031, 1, 23), "Tân Hợi", 29, 30),
        [2032] = new(2032, new DateOnly(2032, 2, 11), "Nhâm Tý", 29, 30),
        [2033] = new(2033, new DateOnly(2033, 1, 31), "Quý Sửu", 30, 29),
        [2034] = new(2034, new DateOnly(2034, 2, 19), "Giáp Dần", 30, 29),
        [2035] = new(2035, new DateOnly(2035, 2, 8), "Ất Mão", 30, 29),
    };

    public static DateOnly GetVietnamToday()
    {
        var vnNow = DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(7));
        return DateOnly.FromDateTime(vnNow.Date);
    }

    public static List<TetYearInfo> GetSupportedTetYears()
    {
        return TetTable.Values
            .OrderBy(e => e.Year)
            .Select(ToTetYearInfo)
            .ToList();
    }

    public static TetYearInfo GetTetInfo(int year)
    {
        if (!TetTable.TryGetValue(year, out var entry))
        {
            throw new ArgumentOutOfRangeException(
                nameof(year),
                year,
                "Chỉ hỗ trợ năm Tết từ 2026 đến 2035.");
        }

        return ToTetYearInfo(entry);
    }

    public static string FormatLunarDate(DateOnly date, int targetTetYear)
    {
        if (!TetTable.TryGetValue(targetTetYear, out var entry))
        {
            throw new ArgumentOutOfRangeException(
                nameof(targetTetYear),
                targetTetYear,
                "Chỉ hỗ trợ năm Tết từ 2026 đến 2035.");
        }

        var diff = date.DayNumber - entry.SolarDate.DayNumber;

        if (diff == 0)
        {
            return "Mùng 1 Tết";
        }

        if (diff > 0)
        {
            var day = diff + 1;
            return day <= 10 ? $"Mùng {day} tháng Giêng" : $"{day} tháng Giêng";
        }

        var daysBefore = -diff;
        if (daysBefore <= entry.ChapDays)
        {
            var lunarDay = entry.ChapDays - daysBefore + 1;
            return $"{lunarDay:D2} tháng Chạp";
        }

        var daysIntoPrior = daysBefore - entry.ChapDays;
        if (daysIntoPrior <= entry.Thang11Days)
        {
            var lunarDay = entry.Thang11Days - daysIntoPrior + 1;
            return $"{lunarDay:D2} tháng 11";
        }

        var daysBefore11 = daysIntoPrior - entry.Thang11Days;
        var lunarDay10 = Math.Max(1, 30 - daysBefore11 + 1);
        return $"{lunarDay10:D2} tháng 10";
    }

    public static LunarDateDisplay ToLunarDisplay(DateOnly date, int targetTetYear)
    {
        var tetInfo = GetTetInfo(targetTetYear);
        var daysBeforeTet = tetInfo.SolarDate.DayNumber - date.DayNumber;

        return new LunarDateDisplay
        {
            SolarDate = date,
            SolarFormatted = date.ToString("dd/MM/yyyy"),
            LunarFormatted = FormatLunarDate(date, targetTetYear),
            DaysBeforeTet = daysBeforeTet
        };
    }

    private static TetYearInfo ToTetYearInfo(TetEntry entry) => new()
    {
        Year = entry.Year,
        CanChi = entry.CanChi,
        SolarDate = entry.SolarDate,
        DisplayLabel = $"{entry.Year} - {entry.CanChi}: {entry.SolarDate:dd/MM/yyyy}"
    };
}
