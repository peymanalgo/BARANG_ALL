using BARANG.Core.Domain.Common;

namespace BARANG.Core.Application.Localization;

// رجیستری زبان‌ها و مدیریت ترجمهٔ خودکار دیتای پایه (LLM + Hangfire)
public sealed record CultureView(string Code, string NativeName, bool IsRtl, bool IsEnabled, bool IsDefault, int DisplayOrder);
public sealed record TranslationCoverageRow(string TypeCode, string TypeName, int TotalValues, IReadOnlyDictionary<string, int> TranslatedPerCulture);
public sealed record TranslationCoverageView(IReadOnlyList<CultureView> Cultures, IReadOnlyList<TranslationCoverageRow> Rows);

public interface ILookupTranslationDispatcher
{
    // بعد از Commit تراکنش فراخوانی می‌شود؛ Worker Hangfire ترجمه‌های خالی را پر می‌کند
    void EnqueueLookup(Guid valueId, Guid companyId, string? trigger);
    void EnqueueReference(string kind, Guid rowId, Guid companyId, string? trigger);
    void EnqueueDesignAuditRule(Guid ruleId, Guid companyId, string? trigger);
}

public interface ILocalizationAdministration
{
    Task<Result<IReadOnlyList<CultureView>>> ListCulturesAsync(CancellationToken ct);
    Task<Result> SetCultureEnabledAsync(string code, bool enabled, CancellationToken ct);
    Task<Result> SetCultureDefaultAsync(string code, CancellationToken ct);
    Task<Result<TranslationCoverageView>> CoverageAsync(CancellationToken ct);
    Task<Result<int>> BackfillAsync(CancellationToken ct);
}
