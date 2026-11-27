using System.Collections.Concurrent;
using System.Text.Json;

namespace BARANG.B2C.Web.Services;

// لایه ترجمهٔ UI برای زبان‌های جدید (de/nl/it/fr/pt) — کلید = متن انگلیسی منبع، مقدار = ترجمه.
// فایل‌های JSON در پوشه Translations بارگذاری و در حافظه کش می‌شوند.
// T() در صفحات، به این کلاس delegate می‌کند تا ترجمهٔ واقعی برگرداند.
public static class CultureTexts
{
    private static readonly ConcurrentDictionary<string, ConcurrentDictionary<string, string>> _texts = new();
    private static bool _loaded;
    private static readonly object _lock = new();

    public static void EnsureLoaded()
    {
        if (_loaded) return;
        lock (_lock)
        {
            if (_loaded) return;
            foreach (var lang in new[] { "de", "nl", "it", "fr", "pt" })
            {
                var path = Path.Combine(AppContext.BaseDirectory, "Translations", lang + ".json");
                if (!File.Exists(path)) continue;
                try
                {
                    var json = File.ReadAllText(path);
                    var dict = JsonSerializer.Deserialize<Dictionary<string, string>>(json);
                    if (dict is not null)
                        _texts[lang] = new ConcurrentDictionary<string, string>(dict);
                }
                catch { /* فایل خراب — نادیده گرفته می‌شود */ }
            }
            _loaded = true;
        }
    }

    /// <summary>ترجمهٔ متن انگلیسی به زبان هدف؛ null اگر موجود نباشد.</summary>
    public static string? Get(string culture, string source)
    {
        EnsureLoaded();
        return _texts.TryGetValue(culture, out var dict) && dict.TryGetValue(source, out var v) ? v : null;
    }
}
