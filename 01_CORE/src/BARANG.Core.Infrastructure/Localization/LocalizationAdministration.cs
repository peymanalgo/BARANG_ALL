using BARANG.Core.Application.Localization;
using BARANG.Core.Domain.Common;
using BARANG.Core.Domain.Localization;
using BARANG.Core.Application.Abstractions.Transactions;
using BARANG.Core.Domain.Organization;
using BARANG.Core.Infrastructure.Context;
using BARANG.Core.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace BARANG.Core.Infrastructure.Localization;

// مدیریت رجیستری زبان‌ها + گزارش پوشش ترجمه + backfill.
// هر تغییر رجیستری، CultureCatalog استاتیک (لایه Domain) را هم به‌روزرسانی می‌کند تا
// اعتبارسنجی موجودیت‌ها بلافاصله زبان جدید را بشناسند.
public sealed class LocalizationAdministration(CoreDbContext db, TimeProvider time, IMemoryCache cache, CompanyContext companies, ITransactionExecutor tx) : ILocalizationAdministration
{
    public async Task<Result<IReadOnlyList<CultureView>>> ListCulturesAsync(CancellationToken ct)
    {
        List<SystemCulture> rows = await db.SystemCultures.AsNoTracking().OrderBy(x => x.DisplayOrder).ToListAsync(ct);
        return Result.Success<IReadOnlyList<CultureView>>(rows.Select(View).ToList());
    }

    public async Task<Result> SetCultureEnabledAsync(string code, bool enabled, CancellationToken ct)
    {
        SystemCulture? row = await db.SystemCultures.SingleOrDefaultAsync(x => x.Code == code, ct);
        if (row is null) return Result.Failure(LocalizationErrors.CultureNotFound);
        if (!enabled && row.IsDefault) return Result.Failure(LocalizationErrors.DefaultCannotBeDisabled);
        row.SetEnabled(enabled, time.GetUtcNow());
        await db.SaveChangesAsync(ct);
        await ReconfigureAsync(ct);
        return Result.Success();
    }

    public async Task<Result> SetCultureDefaultAsync(string code, CancellationToken ct)
    {
        SystemCulture? row = await db.SystemCultures.SingleOrDefaultAsync(x => x.Code == code, ct);
        if (row is null) return Result.Failure(LocalizationErrors.CultureNotFound);
        List<SystemCulture> rows = await db.SystemCultures.ToListAsync(ct);
        foreach (SystemCulture other in rows.Where(x => x.IsDefault)) other.ClearDefault(time.GetUtcNow());
        row.SetDefault(time.GetUtcNow());
        await db.SaveChangesAsync(ct);
        await ReconfigureAsync(ct);
        return Result.Success();
    }

    public async Task<Result<TranslationCoverageView>> CoverageAsync(CancellationToken ct)
    {
        List<SystemCulture> cultures = await db.SystemCultures.AsNoTracking().OrderBy(x => x.DisplayOrder).ToListAsync(ct);
        var perType = await (from lv in db.LookupValues.AsNoTracking()
                             join lt in db.LookupTypes.AsNoTracking() on lv.LookupTypeId equals lt.Id
                             select new { TypeCode = lt.Code, TypeName = lt.DisplayName, ValueId = lv.Id, Cultures = db.LookupValueTranslations.AsNoTracking().Where(x => x.LookupValueId == lv.Id).Select(x => x.Culture).ToList() }).ToListAsync(ct);
        var rows = perType.GroupBy(x => new { x.TypeCode, x.TypeName, x.ValueId })
            .GroupBy(g => new { g.Key.TypeCode, g.Key.TypeName })
            .Select(g =>
            {
                Dictionary<string, int> per = cultures.Select(c => c.Code).ToDictionary(c => c, _ => 0);
                int total = g.Count();
                foreach (var valueGroup in g)
                    foreach (string culture in valueGroup.SelectMany(x => x.Cultures).Distinct())
                        per[culture] = per.TryGetValue(culture, out int current) ? current + 1 : 1;
                return new TranslationCoverageRow(g.Key.TypeCode, g.Key.TypeName, total, per);
            }).OrderBy(x => x.TypeCode).ToList();
        return Result.Success(new TranslationCoverageView(cultures.Select(View).ToList(), rows));
    }

    public async Task<Result<int>> BackfillAsync(CancellationToken ct)
    {
        List<SystemCulture> cultures = await db.SystemCultures.AsNoTracking().Where(x => x.IsEnabled).ToListAsync(ct);
        Guid[] companyIds = await db.Companies.AsNoTracking().Where(x => x.IsActive).Select(x => x.Id).ToArrayAsync(ct);
        // RLS: GUCها فقط داخل transactions.ExecuteAsync ست می‌شوند — باید داخل تراکنش کوئری بزنیم
        var values = new List<(Guid ValueId, Guid CompanyId, List<string> Cultures)>();
        foreach (Guid cid in companyIds)
        {
            using IDisposable scope = companies.BeginScope(cid);
            Result<List<(Guid ValueId, Guid CompanyId, List<string> Cultures)>> rows = await tx.ExecuteAsync(async token =>
            {
                await db.Database.ExecuteSqlInterpolatedAsync($"SELECT set_config('barang.company_id', {cid}::text, true);", token);
                var data = await (from lv in db.LookupValues.AsNoTracking()
                              join tr in db.LookupValueTranslations.AsNoTracking() on lv.Id equals tr.LookupValueId into translations
                              select new { ValueId = lv.Id, CompanyId = lv.CompanyId ?? cid, Cultures = translations.Select(x => x.Culture).ToList() }).ToListAsync(token);
                return Result.Success(data.Select(x => (x.ValueId, x.CompanyId, x.Cultures)).ToList());
            }, ct);
            if (rows.IsSuccess && rows.Value is not null)
                values.AddRange(rows.Value);
        }
        int queued = 0;
        foreach (var value in values.DistinctBy(v => v.ValueId))
        {
            if (cultures.All(c => value.Cultures.Contains(c.Code))) continue;
            Guid cid2 = value.CompanyId;
            Hangfire.BackgroundJob.Enqueue<TranslationWorker>(w => w.TranslateLookupValueAsync(value.ValueId, cid2, "backfill"));
            queued++;
            if (queued >= 20000) break;
        }
        
                // گسترش backfill به موجودیت‌های مرجع (برچسب طرح / نوع عیب) که ترجمهٔ ناقص دارند
                // گسترش backfill به موجودیت‌های مرجع (برچسب طرح / نوع عیب) با ترجمهٔ ناقص
                foreach (Guid cid in companyIds)
                {
                    using IDisposable scope2 = companies.BeginScope(cid);
                    await tx.ExecuteAsync(async token =>
                    {
                        await db.Database.ExecuteSqlInterpolatedAsync($"SELECT set_config('barang.company_id', {cid}::text, true);", token);
                        List<object> referenceRows = new();
                        referenceRows.AddRange(await db.ArtworkTags.ToListAsync(token));
                        referenceRows.AddRange(await db.DefectTypes.ToListAsync(token));
                        foreach (object row in referenceRows)
                        {
                            var entry = db.Entry(row);
                            Guid rowId = (Guid)entry.Property("Id").CurrentValue!;
                            var names = System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, string>>((string?)entry.Property("ReferenceNames").CurrentValue ?? "{}") ?? new();
                            if (names.Count == 0 || cultures.All(cc => names.ContainsKey(cc.Code))) continue;
                            Hangfire.BackgroundJob.Enqueue<TranslationWorker>(w => w.TranslateReferenceEntityAsync("reference", rowId, cid, "backfill"));
                            queued++;
                        }
                        return Result.Success();
                    }, ct);
                }
        return Result.Success(queued);
    }

    // رجیستری → CultureCatalog استاتیک لایه Domain
    private async Task ReconfigureAsync(CancellationToken ct)
    {
        List<SystemCulture> rows = await db.SystemCultures.AsNoTracking().ToListAsync(ct);
        cache.Remove("system-cultures");
        SystemCulture? def = rows.FirstOrDefault(x => x.IsDefault) ?? rows.FirstOrDefault(x => x.Code == "fa") ?? rows.FirstOrDefault();
        if (def is null) return;
        CultureCatalog.Configure(def.Code, rows.Where(x => x.IsEnabled).Select(x => x.Code));
    }

    private static CultureView View(SystemCulture row) => new(row.Code, row.NativeName, row.IsRtl, row.IsEnabled, row.IsDefault, row.DisplayOrder);
}

public static class LocalizationErrors
{
    public static Error CultureNotFound => Error.NotFound("localization.culture_not_found");
    public static Error DefaultCannotBeDisabled => Error.BusinessRule("localization.default_cannot_be_disabled");
}
