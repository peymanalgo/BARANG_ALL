using System.Text.Json;
using BARANG.Core.Application.Abstractions.Actors;
using BARANG.Core.Application.Abstractions.Companies;
using BARANG.Core.Application.Abstractions.Transactions;
using BARANG.Core.Application.Auditing;
using BARANG.Core.Application.Extended;
using BARANG.Core.Domain.Common;
using BARANG.Core.Domain.Extended;
using BARANG.Core.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace BARANG.Core.Infrastructure.Extended;

// سرویس یکپارچهٔ ماژول‌های فاز ۴ — نگهداری تجهیز، لایسنس طرح، AP خرید، دفتر روزنامه، HR، NCR
public sealed class ExtendedModulesAdministration(
    CoreDbContext db,
    ITransactionExecutor tx,
    ICompanyContext company,
    ICurrentActor actor,
    IAuditWriter audit,
    TimeProvider time) :
    IEquipmentMaintenanceAdministration,
    IArtworkLicenseAdministration,
    IPurchasingApAdministration,
    IJournalAdministration,
    IHrAdministration,
    IQcNcrAdministration
{
    private Guid Company => company.RequireCompanyId();
    private Guid Actor => Guid.TryParse(actor.Actor.UserId, out Guid id) ? id : Guid.Empty;
    private DateTimeOffset Now => time.GetUtcNow();
    private void Log(string action, Guid id) => audit.Write(new(action, "extended", id.ToString(), ChangeKind: AuditChangeKind.Added));

    // ── نگهداری/کالیبراسیون تجهیز ──
    public Task<Result<IReadOnlyList<MaintenanceLogView>>> ListMaintenanceAsync(Guid equipmentId, CancellationToken ct) => tx.ExecuteAsync(async t =>
    {
        List<EquipmentMaintenanceLog> rows = await db.Set<EquipmentMaintenanceLog>().AsNoTracking().Where(x => x.EquipmentId == equipmentId).OrderByDescending(x => x.CreatedAtUtc).ToListAsync(t);
        return Result.Success<IReadOnlyList<MaintenanceLogView>>(rows.Select(View).ToArray());
    }, ct);

    public Task<Result<MaintenanceLogView>> CreateMaintenanceAsync(CreateMaintenanceCommand c, CancellationToken ct) => tx.ExecuteAsync(async t =>
    {
        Result<EquipmentMaintenanceLog> made = EquipmentMaintenanceLog.Create(Company, c.EquipmentId, c.LogType, c.PlannedDate, c.DoneDate, c.PartsCost, c.LaborCost, Actor, c.Notes, Now);
        if (made.IsFailure) return Result.Failure<MaintenanceLogView>(made.Error);
        db.Add(made.Value); Log("equipment.maintenance.created", made.Value.Id);
        await db.SaveChangesAsync(t);
        return Result.Success(View(made.Value));
    }, ct);

    public Task<Result<MaintenanceLogView>> CompleteMaintenanceAsync(Guid logId, CompleteMaintenanceCommand c, CancellationToken ct) => tx.ExecuteAsync(async t =>
    {
        EquipmentMaintenanceLog? log = await db.Set<EquipmentMaintenanceLog>().SingleOrDefaultAsync(x => x.Id == logId, t);
        if (log is null) return Result.Failure<MaintenanceLogView>(Error.NotFound("equipment.maintenance_not_found"));
        if (log.Version != c.Version) return Result.Failure<MaintenanceLogView>(Error.Concurrency("equipment.maintenance_concurrency"));
        Result done = log.Complete(c.DoneDate, Actor, c.Notes, Now);
        if (done.IsFailure) return Result.Failure<MaintenanceLogView>(done.Error);
        Log("equipment.maintenance.completed", logId);
        await db.SaveChangesAsync(t);
        return Result.Success(View(log));
    }, ct);

    private static MaintenanceLogView View(EquipmentMaintenanceLog x) => new(x.Id, x.EquipmentId, x.LogType.ToString(), x.PlannedDate, x.DoneDate, x.PartsCost, x.LaborCost, x.Notes, x.Version);

    // ── لایسنس طرح + گزارش استفاده ──
    public Task<Result<IReadOnlyList<ArtworkLicenseView>>> ListLicensesAsync(Guid artworkId, CancellationToken ct) => tx.ExecuteAsync(async t =>
    {
        List<ArtworkLicense> rows = await db.Set<ArtworkLicense>().AsNoTracking().Where(x => x.ArtworkId == artworkId).OrderByDescending(x => x.CreatedAtUtc).ToListAsync(t);
        return Result.Success<IReadOnlyList<ArtworkLicenseView>>(rows.Select(x => new ArtworkLicenseView(x.Id, x.ArtworkId, x.Licensee, x.LicenseCode, x.ValidFrom, x.ValidTo, x.RoyaltyPercent, x.Notes, x.Version)).ToArray());
    }, ct);

    public Task<Result<ArtworkLicenseView>> CreateLicenseAsync(CreateArtworkLicenseCommand c, CancellationToken ct) => tx.ExecuteAsync(async t =>
    {
        Result<ArtworkLicense> made = ArtworkLicense.Create(Company, c.ArtworkId, c.Licensee, c.LicenseCode, c.ValidFrom, c.ValidTo, c.RoyaltyPercent, c.Notes, Now);
        if (made.IsFailure) return Result.Failure<ArtworkLicenseView>(made.Error);
        db.Add(made.Value); Log("artwork.license.created", made.Value.Id);
        await db.SaveChangesAsync(t);
        return Result.Success(new ArtworkLicenseView(made.Value.Id, made.Value.ArtworkId, made.Value.Licensee, made.Value.LicenseCode, made.Value.ValidFrom, made.Value.ValidTo, made.Value.RoyaltyPercent, made.Value.Notes, made.Value.Version));
    }, ct);

    public Task<Result<IReadOnlyList<ArtworkUsageView>>> ArtworkUsageAsync(Guid artworkId, CancellationToken ct) => tx.ExecuteAsync(async t =>
    {
        // استفادهٔ طرح: عملیات چاپی که نسخهٔ این طرح را مصرف کرده‌اند → سفارش‌هایشان
        var rows = await (from op in db.Set<Domain.Orders.OrderPrintOperation>().AsNoTracking()
                          join item in db.OrderItems.AsNoTracking() on op.OrderItemId equals item.Id
                          join order in db.Orders.AsNoTracking() on item.OrderId equals order.Id
                          join version in db.ArtworkVersions.AsNoTracking() on op.ArtworkVersionId equals version.Id
                          where version.ArtworkId == artworkId
                          select new { OrderId = order.Id, order.OrderNumber, order.OrderDate, op.ArtworkVersionId })
                          .Distinct()
                          .OrderByDescending(x => x.OrderDate)
                          .Take(200).ToListAsync(t);
        return Result.Success<IReadOnlyList<ArtworkUsageView>>(rows.Select(x => new ArtworkUsageView(x.OrderId, x.OrderNumber, x.OrderDate, x.ArtworkVersionId ?? Guid.Empty)).ToArray());
    }, ct);

    // ── فاکتور تأمین‌کننده (AP) با تطبیق قیمت PO + مرجوعی خرید ──
    public Task<Result<PurchaseInvoiceView>> RegisterPurchaseInvoiceAsync(RegisterPurchaseInvoiceCommand c, CancellationToken ct) => tx.ExecuteAsync(async t =>
    {
        if (await db.Set<PurchaseInvoice>().AnyAsync(x => x.InvoiceNumber == c.InvoiceNumber.Trim(), t))
            return Result.Failure<PurchaseInvoiceView>(Error.BusinessRule("purchasing.invoice.duplicate"));
        decimal ordered = Math.Round(await PurchasingOrderTotalAsync(c.PurchaseOrderId, t), 2);
        decimal variance = ordered <= 0m ? 0m : Math.Abs(c.InvoiceTotal - ordered) / ordered * 100m;
        decimal tolerance = 5m; // تلورانس اختلاف فاکتور با سفارش خرید: ۵٪ (بیشتر = رد؛ باید تایید دستی شود)
        if (ordered > 0m && variance > tolerance) return Result.Failure<PurchaseInvoiceView>(Error.BusinessRule("purchasing.invoice.price_variance", $"اختلاف فاکتور با سفارش خرید {variance:N1}% است (سقف {tolerance:N0}%)"));
        Result<PurchaseInvoice> made = PurchaseInvoice.Create(Company, c.PurchaseOrderId, c.InvoiceNumber, c.InvoiceTotal, ordered, c.CurrencyCode, JsonSerializer.Serialize(c.Lines ?? []), Actor, Now);
        if (made.IsFailure) return Result.Failure<PurchaseInvoiceView>(made.Error);
        db.Add(made.Value); Log("purchasing.invoice.registered", made.Value.Id);
        await db.SaveChangesAsync(t);
        return Result.Success(new PurchaseInvoiceView(made.Value.Id, made.Value.PurchaseOrderId, made.Value.InvoiceNumber, made.Value.InvoiceTotal, made.Value.OrderedTotal, made.Value.CurrencyCode, made.Value.LinesJson));
    }, ct);

    public Task<Result<PurchaseReturnView>> CreatePurchaseReturnAsync(CreatePurchaseReturnCommand c, CancellationToken ct) => tx.ExecuteAsync(async t =>
    {
        Result<PurchaseReturn> made = PurchaseReturn.Create(Company, c.PurchaseOrderId, c.Reason, c.TotalValue, JsonSerializer.Serialize(c.Lines ?? []), Actor, Now);
        if (made.IsFailure) return Result.Failure<PurchaseReturnView>(made.Error);
        db.Add(made.Value); Log("purchasing.return.created", made.Value.Id);
        await db.SaveChangesAsync(t);
        return Result.Success(new PurchaseReturnView(made.Value.Id, made.Value.PurchaseOrderId, made.Value.Reason, made.Value.TotalValue, made.Value.LinesJson));
    }, ct);

    private async Task<decimal> PurchasingOrderTotalAsync(Guid poId, CancellationToken t)
    {
        var items = await db.Set<Domain.Inventory.PurchaseOrderItem>().AsNoTracking().Where(x => x.PurchaseOrderId == poId).Select(x => new { x.UnitPurchasePrice, x.OrderedQuantity }).ToListAsync(t);
        return Math.Round(items.Sum(x => x.UnitPurchasePrice * x.OrderedQuantity), 2);
    }
// ── دفتر روزنامه حسابداری ──
    // کدینگ حداقلی ثابت: 1101 صندوق/بانک، 1201 حساب‌های دریافتنی، 2101 حساب‌های پرداختنی، 2102 پیش‌دریافت مشتری، 4101 درآمد فروش، 2201 مالیات بر ارزش افزوده، 5101 برگشت فروش
    public Task<Result<JournalEntryView>> PostManualEntryAsync(PostJournalEntryCommand c, CancellationToken ct) => tx.ExecuteAsync(async t =>
    {
        decimal debit = c.Lines.Sum(x => x.Debit), credit = c.Lines.Sum(x => x.Credit);
        if (debit <= 0 || Math.Round(debit, 2) != Math.Round(credit, 2)) return Result.Failure<JournalEntryView>(Error.Validation("accounting.entry_unbalanced"));
        long number = await NextJournalNumberAsync(t);
        Result<JournalEntry> made = JournalEntry.CreateManual(Company, number, c.Description, JsonSerializer.Serialize(c.Lines), debit, credit, Actor, Now);
        if (made.IsFailure) return Result.Failure<JournalEntryView>(made.Error);
        db.Add(made.Value); Log("accounting.entry.posted", made.Value.Id);
        await db.SaveChangesAsync(t);
        return Result.Success(View(made.Value));
    }, ct);

    public Task<Result<IReadOnlyList<JournalEntryView>>> ListJournalAsync(int page, int pageSize, CancellationToken ct) => tx.ExecuteAsync(async t =>
    {
        List<JournalEntry> rows = await db.Set<JournalEntry>().AsNoTracking().OrderByDescending(x => x.EntryNumber).Skip(Math.Max(0, page - 1) * pageSize).Take(pageSize).ToListAsync(t);
        return Result.Success<IReadOnlyList<JournalEntryView>>(rows.Select(View).ToArray());
    }, ct);

    private async Task<long> NextJournalNumberAsync(CancellationToken t)
    {
        await using var command = db.Database.GetDbConnection().CreateCommand();
        command.CommandText = "SELECT nextval('barang.journal_entry_seq')";
        command.Transaction = db.Database.CurrentTransaction?.GetDbTransaction();
        long seq = Convert.ToInt64(await command.ExecuteScalarAsync(t), System.Globalization.CultureInfo.InvariantCulture);
        return seq;
    }

    private static JournalEntryView View(JournalEntry x) => new(x.Id, x.EntryNumber, x.EntryDateUtc, x.Description, x.SourceType, x.SourceId, x.TotalDebit, x.TotalCredit, x.LinesJson);

    // ثبت خودکار سند دوسویه (هوک مالی) — از FinanceAdministration صدا زده می‌شود
    public async Task PostSystemEntryInsideTransactionAsync(string sourceType, Guid sourceId, string description, IReadOnlyList<JournalLineInput> lines, CancellationToken ct)
    {
        decimal debit = lines.Sum(x => x.Debit), credit = lines.Sum(x => x.Credit);
        if (Math.Round(debit, 2) != Math.Round(credit, 2) || debit <= 0) return;
        if (await db.Set<JournalEntry>().AnyAsync(x => x.SourceType == sourceType && x.SourceId == sourceId, ct)) return; // idempotent
        long number = await NextJournalNumberAsync(ct);
        Result<JournalEntry> made = JournalEntry.CreateSystem(Company, number, sourceType, sourceId, description, JsonSerializer.Serialize(lines), debit, credit, Actor, Now);
        if (made.IsFailure) return;
        db.Add(made.Value);
    }

    // ── منابع انسانی حداقلی ──
    public Task<Result<IReadOnlyList<EmployeeView>>> ListEmployeesAsync(bool activeOnly, CancellationToken ct) => tx.ExecuteAsync(async t =>
    {
        List<Employee> rows = await db.Set<Employee>().AsNoTracking().Where(x => !activeOnly || x.IsActive).OrderBy(x => x.EmployeeCode).ToListAsync(t);
        return Result.Success<IReadOnlyList<EmployeeView>>(rows.Select(x => new EmployeeView(x.Id, x.PersonId, x.EmployeeCode, x.HireDate, x.TerminationDate, x.IsActive, x.Version)).ToArray());
    }, ct);

    public Task<Result<EmployeeView>> CreateEmployeeAsync(CreateEmployeeCommand c, CancellationToken ct) => tx.ExecuteAsync(async t =>
    {
        string normalizedCode = c.EmployeeCode.Trim().ToUpperInvariant();
        if (await db.Set<Employee>().AnyAsync(x => x.EmployeeCode == normalizedCode, t))
            return Result.Failure<EmployeeView>(Error.BusinessRule("hr.duplicate_code"));
        Result<Employee> made = Employee.Create(Company, c.PersonId, c.EmployeeCode, c.HireDate, Now);
        if (made.IsFailure) return Result.Failure<EmployeeView>(made.Error);
        db.Add(made.Value); Log("hr.employee.created", made.Value.Id);
        await db.SaveChangesAsync(t);
        return Result.Success(new EmployeeView(made.Value.Id, made.Value.PersonId, made.Value.EmployeeCode, made.Value.HireDate, made.Value.TerminationDate, made.Value.IsActive, made.Value.Version));
    }, ct);

    public Task<Result<IReadOnlyList<LeaveRequestView>>> ListLeaveRequestsAsync(LeaveRequestStatus? status, CancellationToken ct) => tx.ExecuteAsync(async t =>
    {
        var query = db.Set<LeaveRequest>().AsNoTracking().OrderByDescending(x => x.CreatedAtUtc).AsQueryable();
        if (status is not null) query = query.Where(x => x.Status == status);
        List<LeaveRequest> rows = await query.Take(200).ToListAsync(t);
        return Result.Success<IReadOnlyList<LeaveRequestView>>(rows.Select(x => new LeaveRequestView(x.Id, x.EmployeeId, x.LeaveTypeCode, x.FromDate, x.ToDate, x.Status.ToString(), x.Version)).ToArray());
    }, ct);

    public Task<Result<LeaveRequestView>> CreateLeaveAsync(CreateLeaveCommand c, CancellationToken ct) => tx.ExecuteAsync(async t =>
    {
        Result<LeaveRequest> made = LeaveRequest.Create(Company, c.EmployeeId, c.LeaveTypeCode, c.FromDate, c.ToDate, Now);
        if (made.IsFailure) return Result.Failure<LeaveRequestView>(made.Error);
        db.Add(made.Value); Log("hr.leave.created", made.Value.Id);
        await db.SaveChangesAsync(t);
        return Result.Success(new LeaveRequestView(made.Value.Id, made.Value.EmployeeId, made.Value.LeaveTypeCode, made.Value.FromDate, made.Value.ToDate, made.Value.Status.ToString(), made.Value.Version));
    }, ct);

    public Task<Result<LeaveRequestView>> DecideLeaveAsync(Guid leaveId, DecideLeaveCommand c, CancellationToken ct) => tx.ExecuteAsync(async t =>
    {
        LeaveRequest? leave = await db.Set<LeaveRequest>().SingleOrDefaultAsync(x => x.Id == leaveId, t);
        if (leave is null) return Result.Failure<LeaveRequestView>(Error.NotFound("hr.leave_not_found"));
        if (leave.Version != c.Version) return Result.Failure<LeaveRequestView>(Error.Concurrency("hr.leave_concurrency"));
        Result decided = leave.Decide(c.Approve, Actor, c.Reason, Now);
        if (decided.IsFailure) return Result.Failure<LeaveRequestView>(decided.Error);
        Log("hr.leave.decided", leaveId);
        await db.SaveChangesAsync(t);
        return Result.Success(new LeaveRequestView(leave.Id, leave.EmployeeId, leave.LeaveTypeCode, leave.FromDate, leave.ToDate, leave.Status.ToString(), leave.Version));
    }, ct);

    // ── عدم‌انطباق کیفیت (NCR) ──
    public Task<Result<IReadOnlyList<NcrView>>> ListNcrsAsync(bool unresolvedOnly, CancellationToken ct) => tx.ExecuteAsync(async t =>
    {
        var query = db.Set<QualityNonConformance>().AsNoTracking().OrderByDescending(x => x.CreatedAtUtc).AsQueryable();
        if (unresolvedOnly) query = query.Where(x => !x.IsResolved);
        List<QualityNonConformance> rows = await query.Take(200).ToListAsync(t);
        return Result.Success<IReadOnlyList<NcrView>>(rows.Select(x => new NcrView(x.Id, x.InspectionId, x.OrderId, x.Title, x.RootCause, x.CorrectiveAction, x.IsResolved, x.CreatedAtUtc, x.ResolvedAtUtc, x.Version)).ToArray());
    }, ct);

    public Task<Result<NcrView>> CreateNcrAsync(CreateNcrCommand c, CancellationToken ct) => tx.ExecuteAsync(async t =>
    {
        Result<QualityNonConformance> made = QualityNonConformance.Create(Company, c.InspectionId, c.OrderId, c.Title, Actor, Now);
        if (made.IsFailure) return Result.Failure<NcrView>(made.Error);
        db.Add(made.Value); Log("quality.ncr.created", made.Value.Id);
        await db.SaveChangesAsync(t);
        return Result.Success(new NcrView(made.Value.Id, made.Value.InspectionId, made.Value.OrderId, made.Value.Title, made.Value.RootCause, made.Value.CorrectiveAction, made.Value.IsResolved, made.Value.CreatedAtUtc, made.Value.ResolvedAtUtc, made.Value.Version));
    }, ct);

    public Task<Result<NcrView>> ResolveNcrAsync(Guid ncrId, ResolveNcrCommand c, CancellationToken ct) => tx.ExecuteAsync(async t =>
    {
        QualityNonConformance? ncr = await db.Set<QualityNonConformance>().SingleOrDefaultAsync(x => x.Id == ncrId, t);
        if (ncr is null) return Result.Failure<NcrView>(Error.NotFound("quality.ncr_not_found"));
        if (ncr.Version != c.Version) return Result.Failure<NcrView>(Error.Concurrency("quality.ncr_concurrency"));
        Result resolved = ncr.Resolve(c.RootCause, c.CorrectiveAction, Now);
        if (resolved.IsFailure) return Result.Failure<NcrView>(resolved.Error);
        Log("quality.ncr.resolved", ncrId);
        await db.SaveChangesAsync(t);
        return Result.Success(new NcrView(ncr.Id, ncr.InspectionId, ncr.OrderId, ncr.Title, ncr.RootCause, ncr.CorrectiveAction, ncr.IsResolved, ncr.CreatedAtUtc, ncr.ResolvedAtUtc, ncr.Version));
    }, ct);
}
