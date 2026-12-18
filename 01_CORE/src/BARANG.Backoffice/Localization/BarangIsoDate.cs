using System.Globalization;
using System.Security;

namespace BARANG.Backoffice.Localization;

// قالب‌بندی رشته‌های ISO دریافتی از API بر اساس قانون سراسری سامانه:
// زبان فارسی → تاریخ شمسی جلالی؛ سایر زبان‌ها → میلادی.
public static class BarangIsoDate
{
    private static readonly PersianCalendar Persian = new();

    public static string FormatIso(string? iso, string? culture)
    {
        if (string.IsNullOrWhiteSpace(iso)) return "—";
        if (DateTimeOffset.TryParse(iso, CultureInfo.InvariantCulture, DateTimeStyles.None, out DateTimeOffset value))
            return Format(value, culture);
        if (DateOnly.TryParse(iso, CultureInfo.InvariantCulture, DateTimeStyles.None, out DateOnly date))
            return Format(date, culture);
        return iso;
    }

    public static string Format(DateTimeOffset value, string? culture)
    {
        DateOnly date = DateOnly.FromDateTime(value.UtcDateTime);
        (int year, int month, int day) = ToCalendar(date, culture);
        return $"{year:0000}/{month:00}/{day:00} {value.UtcDateTime:HH:mm}";
    }

    public static string Format(DateOnly value, string? culture)
    {
        (int year, int month, int day) = ToCalendar(value, culture);
        return $"{year:0000}/{month:00}/{day:00}";
    }

    private static (int Year, int Month, int Day) ToCalendar(DateOnly value, string? culture)
    {
        DateTime date = value.ToDateTime(TimeOnly.MinValue);
        return IsJalali(culture)
            ? (Persian.GetYear(date), Persian.GetMonth(date), Persian.GetDayOfMonth(date))
            : (date.Year, date.Month, date.Day);
    }

    private static bool IsJalali(string? culture)
    {
        string code = (culture ?? CultureInfo.CurrentUICulture.TwoLetterISOLanguageName).Split('-')[0].ToLowerInvariant();
        return code is "fa" or "fa-ir";
    }
}
