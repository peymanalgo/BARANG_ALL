namespace BARANG.Core.Domain.Localization;

// رجیستری فرهنگ‌های سیستم — منبع واحدِ «کدام زبان‌ها مجازند و پیش‌فرض کدام است».
// مقادیر در Startup از جدول system_cultures بارگذاری و با تغییر تنظیمات به‌روزرسانی می‌شود
// (CultureCatalog.Configure)؛ Domain لایه هیچ وابستگی به دیتابیس ندارد.
// افزودن زبان جدید = سطر جدید در system_cultures؛ هیچ کدی تغییر نمی‌کند.
public static class CultureCatalog
{
    private static HashSet<string> _enabled = new(["fa", "en", "ar", "es"], StringComparer.Ordinal);

    public static string DefaultCulture { get; private set; } = "fa";

    public static IReadOnlySet<string> Enabled => _enabled;

    public static IReadOnlyList<string> EnabledOrdered => _enabled.OrderBy(x => x == DefaultCulture ? 0 : 1).ThenBy(x => x, StringComparer.Ordinal).ToList();

    public static bool IsSupported(string? culture) => culture is not null && _enabled.Contains(culture);

    // فقط پیش‌فرض اجباری است؛ سایر زبان‌ها اختیاری با fallback — نصب انگلیسی‌زبان می‌تواند default=en باشد
    public static bool IsDefault(string? culture) => culture is not null && string.Equals(culture, DefaultCulture, StringComparison.Ordinal);

    public static void Configure(string defaultCulture, IEnumerable<string> enabled)
    {
        if (string.IsNullOrWhiteSpace(defaultCulture)) return;
        HashSet<string> set = new(enabled.Where(x => !string.IsNullOrWhiteSpace(x)).Select(x => x.Trim()), StringComparer.Ordinal);
        set.Add(defaultCulture.Trim());
        DefaultCulture = defaultCulture.Trim();
        _enabled = set;
    }
}
