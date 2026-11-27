using BARANG.Core.Application.Localization;
using BARANG.Core.Domain.Common;
using BARANG.Core.Domain.Security;
using Microsoft.AspNetCore.Mvc;

namespace BARANG.Core.Api.Localization;

// رجیستری زبان‌ها + مدیریت ترجمهٔ خودکار دیتای پایه
// خواندن فرهنگ‌ها: هر کاربر واردشده — مدیریت (فعال/پیش‌فرض/backfill/گزارش): lookup.manage
public static class LocalizationEndpoints
{
    public static IEndpointRouteBuilder MapLocalizationEndpoints(this IEndpointRouteBuilder endpoints)
    {
        RouteGroupBuilder g = endpoints.MapGroup("/api/v1/localization");
        g.MapGet("/cultures", async (ILocalizationAdministration s, CancellationToken ct) => Map<IReadOnlyList<CultureView>>(await s.ListCulturesAsync(ct))).RequireAuthorization();
        RouteGroupBuilder admin = g.MapGroup("").RequireAuthorization(SecurityPermissions.LookupManage);
        admin.MapGet("/translation-coverage", async (ILocalizationAdministration s, CancellationToken ct) => Map<TranslationCoverageView>(await s.CoverageAsync(ct)));
        admin.MapPost("/cultures/{code}/enabled", async (string code, SetCultureEnabledRequest r, ILocalizationAdministration s, CancellationToken ct) => Map(await s.SetCultureEnabledAsync(code, r.Enabled, ct)));
        admin.MapPost("/cultures/{code}/default", async (string code, ILocalizationAdministration s, CancellationToken ct) => Map(await s.SetCultureDefaultAsync(code, ct)));
        admin.MapPost("/backfill", async (ILocalizationAdministration s, CancellationToken ct) => Map<int>(await s.BackfillAsync(ct)));
        return endpoints;
    }

    public sealed record SetCultureEnabledRequest(bool Enabled);

    private static IResult Map(Result result) => result.IsSuccess ? Results.Json(new { ok = true }) : Results.Problem(statusCode: 400, detail: result.Error.Code);
    private static IResult Map<T>(Result<T> result) => result.IsSuccess
        ? Results.Json(result.Value)
        : Results.Problem(statusCode: 400, detail: result.Error.Code);
}
