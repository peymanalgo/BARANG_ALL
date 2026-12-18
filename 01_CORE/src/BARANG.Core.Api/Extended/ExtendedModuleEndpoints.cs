using BARANG.Core.Application.Abstractions.Companies;
using BARANG.Core.Domain.Common;
using BARANG.Core.Application.Extended;
using BARANG.Core.Domain.Extended;
using BARANG.Core.Domain.Security;
using BARANG.Core.Infrastructure.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;

namespace BARANG.Core.Api.Extended;

// اندپوینت‌های ماژول‌های فاز ۴ — نگهداری تجهیز، لایسنس/استفادهٔ طرح، AP خرید، دفتر روزنامه، HR، NCR
public static class ExtendedModuleEndpoints
{
    public static IEndpointRouteBuilder MapExtendedModuleEndpoints(this IEndpointRouteBuilder e)
    {
        // تجهیزات: نگهداری/کالیبراسیون
        var equipment = e.MapGroup("/api/v1/equipment/{equipmentId:guid}/maintenance").RequireAuthorization(SecurityPermissions.EquipmentRead);
        equipment.MapGet("/", async (Guid equipmentId, IEquipmentMaintenanceAdministration s, CancellationToken ct) => Map(await s.ListMaintenanceAsync(equipmentId, ct)));
        var equipmentManage = e.MapGroup("/api/v1/equipment/maintenance").RequireAuthorization(SecurityPermissions.EquipmentManage);
        equipmentManage.MapPost("/", async (CreateMaintenanceCommand c, IEquipmentMaintenanceAdministration s, CancellationToken ct) => Map(await s.CreateMaintenanceAsync(c, ct), true));
        equipmentManage.MapPost("/{logId:guid}/complete", async (Guid logId, CompleteMaintenanceCommand c, IEquipmentMaintenanceAdministration s, CancellationToken ct) => Map(await s.CompleteMaintenanceAsync(logId, c, ct)));

        // بانک طرح: لایسنس + گزارش استفاده
        var artwork = e.MapGroup("/api/v1/artworks/{artworkId:guid}").RequireAuthorization(SecurityPermissions.ArtworkRead);
        artwork.MapGet("/licenses", async (Guid artworkId, IArtworkLicenseAdministration s, CancellationToken ct) => Map(await s.ListLicensesAsync(artworkId, ct)));
        artwork.MapGet("/usage", async (Guid artworkId, IArtworkLicenseAdministration s, CancellationToken ct) => Map(await s.ArtworkUsageAsync(artworkId, ct)));
        var artworkManage = e.MapGroup("/api/v1/artworks/licenses").RequireAuthorization(SecurityPermissions.ArtworkManage);
        artworkManage.MapPost("/", async (CreateArtworkLicenseCommand c, IArtworkLicenseAdministration s, CancellationToken ct) => Map(await s.CreateLicenseAsync(c, ct), true));

        // خرید: فاکتور تأمین‌کننده (AP) + مرجوعی خرید
        var ap = e.MapGroup("/api/v1/purchasing/ap").RequireAuthorization(SecurityPermissions.PurchasingManage);
        ap.MapPost("/invoices", async (RegisterPurchaseInvoiceCommand c, IPurchasingApAdministration s, CancellationToken ct) => Map(await s.RegisterPurchaseInvoiceAsync(c, ct), true));
        ap.MapPost("/returns", async (CreatePurchaseReturnCommand c, IPurchasingApAdministration s, CancellationToken ct) => Map(await s.CreatePurchaseReturnAsync(c, ct), true));

        // حسابداری: دفتر روزنامه
        var journal = e.MapGroup("/api/v1/finance/journal").RequireAuthorization(SecurityPermissions.FinanceRead);
        journal.MapGet("/", async (int page, int pageSize, IJournalAdministration s, CancellationToken ct) => Map(await s.ListJournalAsync(page <= 0 ? 1 : page, pageSize is <= 0 or > 200 ? 50 : pageSize, ct)));
        var journalManage = e.MapGroup("/api/v1/finance/journal").RequireAuthorization(SecurityPermissions.FinanceApprove);
        journalManage.MapPost("/", async (PostJournalEntryCommand c, IJournalAdministration s, CancellationToken ct) => Map(await s.PostManualEntryAsync(c, ct), true));

        // منابع انسانی
        var hr = e.MapGroup("/api/v1/hr").RequireAuthorization(SecurityPermissions.OrganizationSettingsManage);
        hr.MapGet("/employees", async (bool? activeOnly, IHrAdministration s, CancellationToken ct) => Map(await s.ListEmployeesAsync(activeOnly ?? true, ct)));
        hr.MapPost("/employees", async (CreateEmployeeCommand c, IHrAdministration s, CancellationToken ct) => Map(await s.CreateEmployeeAsync(c, ct), true));
        hr.MapGet("/leaves", async (LeaveRequestStatus? status, IHrAdministration s, CancellationToken ct) => Map(await s.ListLeaveRequestsAsync(status, ct)));
        hr.MapPost("/leaves", async (CreateLeaveCommand c, IHrAdministration s, CancellationToken ct) => Map(await s.CreateLeaveAsync(c, ct), true));
        hr.MapPost("/leaves/{leaveId:guid}/decision", async (Guid leaveId, DecideLeaveCommand c, IHrAdministration s, CancellationToken ct) => Map(await s.DecideLeaveAsync(leaveId, c, ct), true));

        // کیفیت: NCR
        var ncr = e.MapGroup("/api/v1/quality/ncrs").RequireAuthorization(SecurityPermissions.QCRead);
        ncr.MapGet("/", async (bool? unresolvedOnly, IQcNcrAdministration s, CancellationToken ct) => Map(await s.ListNcrsAsync(unresolvedOnly ?? false, ct)));
        var ncrManage = e.MapGroup("/api/v1/quality/ncrs").RequireAuthorization(SecurityPermissions.QCManage);
        ncrManage.MapPost("/", async (CreateNcrCommand c, IQcNcrAdministration s, CancellationToken ct) => Map(await s.CreateNcrAsync(c, ct), true));
        ncrManage.MapPost("/{ncrId:guid}/resolve", async (Guid ncrId, ResolveNcrCommand c, IQcNcrAdministration s, CancellationToken ct) => Map(await s.ResolveNcrAsync(ncrId, c, ct)));

        return e;
    }

    private static IResult Map(Result r) => r.IsSuccess ? Results.NoContent() : Results.Problem(ProblemText(r.Error));
    private static IResult Map<T>(Result<T> r, bool created = false) => r.IsSuccess ? Results.Json(r.Value, statusCode: created ? 201 : 200) : Results.Problem(ProblemText(r.Error));
    private static object Problem(Error error) => new { code = error.Code, description = error.Description };
    private static string? ProblemText(Error error) => error.Code;
}
