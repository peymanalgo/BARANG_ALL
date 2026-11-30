using System.Text.Json;
using BARANG.Core.Domain.Common; using BARANG.Core.Domain.Files;
using BARANG.Core.Domain.Localization; using BARANG.Core.Domain.Lookups;

namespace BARANG.Core.Domain.Security;

// قوانین ممیزی طراحی — در ERP تعریف می‌شوند و موتور ارزیابی، وضعیت طراحی سایت پی‌رنگ
// را به‌ازای هر قانون می‌سنجد (سبز/قرمز). انواع قانون: min_resolution (حداقل رزولوشن
// به‌تفکیک اندازه چاپ)، text_in_bounds (متن داخل ناحیه چاپ + حاشیه امن)، contrast
// (کنتراست متن با رنگ پارچه). پارامترها در ParamsJson (jsonb) نگهداری می‌شوند.
// عنوان‌ها مثل دیتای پایه ۹زبانه‌اند: فقط زبان پیش‌فرض اجباری؛ بقیهٔ فرهنگ‌ها اختیاری
// و توسط Worker ترجمهٔ ماشینی (TranslationWorker) پس از ذخیره پر می‌شوند.
public sealed class DesignAuditRule
{
    public const int TitleMaxLength = 200;
    private static readonly string[] Cultures = [.. CultureCatalog.EnabledOrdered];

    private DesignAuditRule() { }
    public Guid Id { get; private set; }
    public Guid CompanyId { get; private set; }
    public string Code { get; private set; } = string.Empty;
    public string RuleType { get; private set; } = string.Empty;
    public string TitlesJson { get; private set; } = "{}";
    public string ParamsJson { get; private set; } = "{}";
    public string? PrintSizeCode { get; private set; }
    public bool IsActive { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public long Version { get; private set; }

    public static readonly string[] RuleTypes = ["min_resolution", "text_in_bounds", "contrast"];

    public Dictionary<string, string> Titles()
    {
        try
        {
            return JsonSerializer.Deserialize<Dictionary<string, string>>(TitlesJson) ?? [];
        }
        catch { return []; }
    }

    // انتخاب عنوان برای نمایش: فرهنگ خواسته‌شده → پیش‌فرض → انگلیسی → عربی → هر موجود
    public string PickTitle(string? culture) =>
        LookupText.PickTranslation(Titles().Select(x => (x.Key, x.Value)), culture);

    public static Result<DesignAuditRule> Create(Guid id, Guid company, string code, string ruleType,
        IReadOnlyDictionary<string, string> titles, string paramsJson,
        string? printSizeCode, bool isActive, DateTimeOffset now)
    {
        if (id == Guid.Empty || company == Guid.Empty) return Result.Failure<DesignAuditRule>(SecurityErrors.InvalidIdentity);
        if (string.IsNullOrWhiteSpace(code) || code.Length > 60) return Result.Failure<DesignAuditRule>(FileErrors.InvalidData);
        if (!RuleTypes.Contains(ruleType)) return Result.Failure<DesignAuditRule>(FileErrors.InvalidData);
        Result<Dictionary<string, string>> normalized = NormalizeTitles(titles);
        if (normalized.IsFailure) return Result.Failure<DesignAuditRule>(normalized.Error);
        return Result.Success(new DesignAuditRule
        {
            Id = id, CompanyId = company, Code = code.Trim(), RuleType = ruleType,
            TitlesJson = JsonSerializer.Serialize(normalized.Value),
            ParamsJson = string.IsNullOrWhiteSpace(paramsJson) ? "{}" : paramsJson,
            PrintSizeCode = string.IsNullOrWhiteSpace(printSizeCode) ? null : printSizeCode.Trim().ToUpperInvariant(),
            IsActive = isActive, CreatedAtUtc = now, UpdatedAtUtc = now, Version = 1
        });
    }

    public Result Update(string ruleType, IReadOnlyDictionary<string, string> titles,
        string paramsJson, string? printSizeCode, bool isActive, DateTimeOffset now, long expectedVersion)
    {
        if (Version != expectedVersion) return Result.Failure(Error.Concurrency("core.database.concurrency_conflict"));
        if (!RuleTypes.Contains(ruleType)) return Result.Failure(FileErrors.InvalidData);
        Result<Dictionary<string, string>> normalized = NormalizeTitles(titles);
        if (normalized.IsFailure) return Result.Failure(normalized.Error);
        RuleType = ruleType; TitlesJson = JsonSerializer.Serialize(normalized.Value);
        ParamsJson = string.IsNullOrWhiteSpace(paramsJson) ? "{}" : paramsJson;
        PrintSizeCode = string.IsNullOrWhiteSpace(printSizeCode) ? null : printSizeCode.Trim().ToUpperInvariant();
        IsActive = isActive; UpdatedAtUtc = now; Version++;
        return Result.Success();
    }

    // فقط عنوان زبان پیش‌فرض اجباری؛ فرهنگ‌های ناشناخته رد می‌شوند (بقیه با ترجمهٔ ماشینی پر می‌شوند)
    private static Result<Dictionary<string, string>> NormalizeTitles(IReadOnlyDictionary<string, string>? titles)
    {
        if (titles is null || titles.Count == 0) return Result.Failure<Dictionary<string, string>>(FileErrors.InvalidData);
        string defaultCulture = CultureCatalog.DefaultCulture;
        if (!titles.TryGetValue(defaultCulture, out string? source) || string.IsNullOrWhiteSpace(source) || source.Trim().Length > TitleMaxLength)
            return Result.Failure<Dictionary<string, string>>(FileErrors.InvalidData);
        Dictionary<string, string> normalized = new(StringComparer.OrdinalIgnoreCase);
        foreach ((string culture, string value) in titles)
        {
            if (!Cultures.Contains(culture, StringComparer.OrdinalIgnoreCase) || string.IsNullOrWhiteSpace(value)) continue;
            if (value.Trim().Length > TitleMaxLength) return Result.Failure<Dictionary<string, string>>(FileErrors.InvalidData);
            normalized[culture.ToLowerInvariant()] = value.Trim();
        }
        return Result.Success(normalized);
    }
}
