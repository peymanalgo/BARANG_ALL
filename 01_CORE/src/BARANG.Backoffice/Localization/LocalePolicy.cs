namespace BARANG.Backoffice.Localization;

public sealed record LocaleDefinition(string Code, string Direction, string DateCalendar);

public static class LocalePolicy
{
    public const string FontStylesheetUrl = "fonts/barang-fonts.css";
    public static readonly IReadOnlyList<string> Supported = ["fa", "en", "ar", "es", "de", "nl", "it", "fr", "pt"];
    public static LocaleDefinition Resolve(string? code) => code?.Split('-')[0].ToLowerInvariant() switch
    {
        "en" => new("en", "ltr", "Gregorian"),
        "ar" => new("ar", "rtl", "Gregorian"),
        "es" => new("es", "ltr", "Gregorian"),
        "de" => new("de", "ltr", "Gregorian"),
        "nl" => new("nl", "ltr", "Gregorian"),
        "it" => new("it", "ltr", "Gregorian"),
        "fr" => new("fr", "ltr", "Gregorian"),
        "pt" => new("pt", "ltr", "Gregorian"),
        _ => new("fa", "rtl", "Jalali")
    };
}
