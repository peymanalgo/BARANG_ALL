using BARANG.Core.Domain.Common;
using BARANG.Core.Domain.Pricing;

namespace BARANG.Core.Domain.Extended;

// ── فاز ۴: ماژول‌های تکمیلی — نگهداری تجهیز، لایسنس طرح، فاکتور تأمین‌کننده/AP،
// دفتر روزنامه حسابداری، منابع انسانی، عدم‌انطباق کیفیت. خطوط اسناد چندردیفی
// به‌پیروی از الگوی رایج سامانه (DesignAuditRule.TitlesJson و…) به‌صورت JSON ذخیره می‌شوند. ──

public enum MaintenanceLogType { Preventive, Repair, Calibration }
public sealed class EquipmentMaintenanceLog
{
    private EquipmentMaintenanceLog() { }
    public Guid Id { get; private set; }
    public Guid CompanyId { get; private set; }
    public Guid EquipmentId { get; private set; }
    public MaintenanceLogType LogType { get; private set; }
    public DateOnly? PlannedDate { get; private set; }
    public DateOnly? DoneDate { get; private set; }
    public decimal PartsCost { get; private set; }
    public decimal LaborCost { get; private set; }
    public Guid? PerformedByUserId { get; private set; }
    public string? Notes { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public long Version { get; private set; }

    public static Result<EquipmentMaintenanceLog> Create(Guid company, Guid equipment, MaintenanceLogType type, DateOnly? planned, DateOnly? done, decimal partsCost, decimal laborCost, Guid? performer, string? notes, DateTimeOffset now)
    {
        if (company == Guid.Empty || equipment == Guid.Empty || partsCost < 0 || laborCost < 0) return Result.Failure<EquipmentMaintenanceLog>(Error.Validation("equipment.invalid_data"));
        if (done is null && planned is null) return Result.Failure<EquipmentMaintenanceLog>(Error.Validation("equipment.maintenance_date_required"));
        return Result.Success(new EquipmentMaintenanceLog { Id = Guid.NewGuid(), CompanyId = company, EquipmentId = equipment, LogType = type, PlannedDate = planned, DoneDate = done, PartsCost = partsCost, LaborCost = laborCost, PerformedByUserId = performer, Notes = notes, CreatedAtUtc = now, UpdatedAtUtc = now, Version = 1 });
    }

    public Result Complete(DateOnly done, Guid? performer, string? notes, DateTimeOffset now)
    {
        if (DoneDate is not null) return Result.Failure(Error.BusinessRule("equipment.maintenance_already_done"));
        DoneDate = done; PerformedByUserId = performer; if (!string.IsNullOrWhiteSpace(notes)) Notes = notes; UpdatedAtUtc = now; Version++;
        return Result.Success();
    }
}

public sealed class ArtworkLicense
{
    private ArtworkLicense() { }
    public Guid Id { get; private set; }
    public Guid CompanyId { get; private set; }
    public Guid ArtworkId { get; private set; }
    public string Licensee { get; private set; } = string.Empty;
    public string LicenseCode { get; private set; } = string.Empty;
    public DateOnly ValidFrom { get; private set; }
    public DateOnly? ValidTo { get; private set; }
    public decimal RoyaltyPercent { get; private set; }
    public string? Notes { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public long Version { get; private set; }

    public static Result<ArtworkLicense> Create(Guid company, Guid artwork, string licensee, string code, DateOnly from, DateOnly? to, decimal royalty, string? notes, DateTimeOffset now)
    {
        if (company == Guid.Empty || artwork == Guid.Empty || string.IsNullOrWhiteSpace(licensee) || licensee.Length > 200 || string.IsNullOrWhiteSpace(code) || code.Length > 80) return Result.Failure<ArtworkLicense>(Error.Validation("artwork.license.invalid"));
        if (royalty < 0 || royalty > 100) return Result.Failure<ArtworkLicense>(Error.Validation("artwork.license.invalid_royalty"));
        if (to is not null && to < from) return Result.Failure<ArtworkLicense>(Error.Validation("artwork.license.invalid_range"));
        return Result.Success(new ArtworkLicense { Id = Guid.NewGuid(), CompanyId = company, ArtworkId = artwork, Licensee = licensee.Trim(), LicenseCode = code.Trim().ToUpperInvariant(), ValidFrom = from, ValidTo = to, RoyaltyPercent = royalty, Notes = notes, CreatedAtUtc = now, UpdatedAtUtc = now, Version = 1 });
    }
}

public sealed class PurchaseInvoice
{
    private PurchaseInvoice() { }
    public Guid Id { get; private set; }
    public Guid CompanyId { get; private set; }
    public Guid PurchaseOrderId { get; private set; }
    public string InvoiceNumber { get; private set; } = string.Empty;
    public decimal InvoiceTotal { get; private set; }
    public decimal OrderedTotal { get; private set; }
    public string CurrencyCode { get; private set; } = string.Empty;
    public string LinesJson { get; private set; } = "[]";
    public DateTimeOffset IssuedAtUtc { get; private set; }
    public Guid CreatedByUserId { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public long Version { get; private set; }

    public static Result<PurchaseInvoice> Create(Guid company, Guid po, string number, decimal total, decimal orderedTotal, string currency, string linesJson, Guid actor, DateTimeOffset now)
    {
        if (company == Guid.Empty || po == Guid.Empty || string.IsNullOrWhiteSpace(number) || number.Length > 80 || total <= 0 || currency?.Length != 3 || linesJson.Length > 16000) return Result.Failure<PurchaseInvoice>(Error.Validation("purchasing.invoice.invalid"));
        return Result.Success(new PurchaseInvoice { Id = Guid.NewGuid(), CompanyId = company, PurchaseOrderId = po, InvoiceNumber = number.Trim(), InvoiceTotal = total, OrderedTotal = orderedTotal, CurrencyCode = currency.ToUpperInvariant(), LinesJson = linesJson, IssuedAtUtc = now, CreatedByUserId = actor, CreatedAtUtc = now, Version = 1 });
    }
}

public sealed class PurchaseReturn
{
    private PurchaseReturn() { }
    public Guid Id { get; private set; }
    public Guid CompanyId { get; private set; }
    public Guid PurchaseOrderId { get; private set; }
    public string Reason { get; private set; } = string.Empty;
    public decimal TotalValue { get; private set; }
    public string LinesJson { get; private set; } = "[]";
    public Guid CreatedByUserId { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public long Version { get; private set; }

    public static Result<PurchaseReturn> Create(Guid company, Guid po, string reason, decimal totalValue, string linesJson, Guid actor, DateTimeOffset now)
    {
        if (company == Guid.Empty || po == Guid.Empty || string.IsNullOrWhiteSpace(reason) || reason.Length > 500 || totalValue < 0 || linesJson.Length > 16000) return Result.Failure<PurchaseReturn>(Error.Validation("purchasing.return.invalid"));
        return Result.Success(new PurchaseReturn { Id = Guid.NewGuid(), CompanyId = company, PurchaseOrderId = po, Reason = reason.Trim(), TotalValue = totalValue, LinesJson = linesJson, CreatedByUserId = actor, CreatedAtUtc = now, Version = 1 });
    }
}

public sealed class JournalEntry
{
    private JournalEntry() { }
    public Guid Id { get; private set; }
    public Guid CompanyId { get; private set; }
    public long EntryNumber { get; private set; }
    public DateTimeOffset EntryDateUtc { get; private set; }
    public string Description { get; private set; } = string.Empty;
    public string? SourceType { get; private set; }
    public Guid? SourceId { get; private set; }
    public decimal TotalDebit { get; private set; }
    public decimal TotalCredit { get; private set; }
    public string LinesJson { get; private set; } = "[]";
    public Guid CreatedByUserId { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public long Version { get; private set; }

    public static Result<JournalEntry> CreateManual(Guid company, long number, string description, string linesJson, decimal debit, decimal credit, Guid actor, DateTimeOffset now)
    {
        if (company == Guid.Empty || string.IsNullOrWhiteSpace(description) || description.Length > 400 || debit <= 0 || Money.Round(debit) != Money.Round(credit)) return Result.Failure<JournalEntry>(Error.Validation("accounting.entry_unbalanced"));
        return Result.Success(new JournalEntry { Id = Guid.NewGuid(), CompanyId = company, EntryNumber = number, EntryDateUtc = now, Description = description.Trim(), LinesJson = linesJson, TotalDebit = Money.Round(debit), TotalCredit = Money.Round(credit), CreatedByUserId = actor, CreatedAtUtc = now, Version = 1 });
    }

    public static Result<JournalEntry> CreateSystem(Guid company, long number, string sourceType, Guid sourceId, string description, string linesJson, decimal debit, decimal credit, Guid actor, DateTimeOffset now)
    {
        if (Money.Round(debit) != Money.Round(credit)) return Result.Failure<JournalEntry>(Error.Validation("accounting.entry_unbalanced"));
        return Result.Success(new JournalEntry { Id = Guid.NewGuid(), CompanyId = company, EntryNumber = number, EntryDateUtc = now, Description = description, SourceType = sourceType, SourceId = sourceId, LinesJson = linesJson, TotalDebit = Money.Round(debit), TotalCredit = Money.Round(credit), CreatedByUserId = actor, CreatedAtUtc = now, Version = 1 });
    }
}

public sealed class Employee
{
    private Employee() { }
    public Guid Id { get; private set; }
    public Guid CompanyId { get; private set; }
    public Guid PersonId { get; private set; }
    public string EmployeeCode { get; private set; } = string.Empty;
    public DateOnly HireDate { get; private set; }
    public DateOnly? TerminationDate { get; private set; }
    public bool IsActive { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public long Version { get; private set; }

    public static Result<Employee> Create(Guid company, Guid person, string code, DateOnly hireDate, DateTimeOffset now)
    {
        if (company == Guid.Empty || person == Guid.Empty || string.IsNullOrWhiteSpace(code) || code.Length > 40) return Result.Failure<Employee>(Error.Validation("hr.invalid_data"));
        return Result.Success(new Employee { Id = Guid.NewGuid(), CompanyId = company, PersonId = person, EmployeeCode = code.Trim().ToUpperInvariant(), HireDate = hireDate, IsActive = true, CreatedAtUtc = now, UpdatedAtUtc = now, Version = 1 });
    }

    public Result Terminate(DateOnly date, DateTimeOffset now) { if (!IsActive) return Result.Failure(Error.BusinessRule("hr.already_terminated")); if (date < HireDate) return Result.Failure(Error.Validation("hr.invalid_data")); TerminationDate = date; IsActive = false; UpdatedAtUtc = now; Version++; return Result.Success(); }
}

public enum LeaveRequestStatus { Pending, Approved, Rejected, Cancelled }
public sealed class LeaveRequest
{
    private LeaveRequest() { }
    public Guid Id { get; private set; }
    public Guid CompanyId { get; private set; }
    public Guid EmployeeId { get; private set; }
    public string LeaveTypeCode { get; private set; } = string.Empty;
    public DateOnly FromDate { get; private set; }
    public DateOnly ToDate { get; private set; }
    public LeaveRequestStatus Status { get; private set; }
    public Guid? DecidedByUserId { get; private set; }
    public DateTimeOffset? DecidedAtUtc { get; private set; }
    public string? DecisionReason { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public long Version { get; private set; }

    public static Result<LeaveRequest> Create(Guid company, Guid employee, string typeCode, DateOnly from, DateOnly to, DateTimeOffset now)
    {
        if (company == Guid.Empty || employee == Guid.Empty || string.IsNullOrWhiteSpace(typeCode) || typeCode.Length > 60 || to < from) return Result.Failure<LeaveRequest>(Error.Validation("hr.invalid_data"));
        return Result.Success(new LeaveRequest { Id = Guid.NewGuid(), CompanyId = company, EmployeeId = employee, LeaveTypeCode = typeCode.Trim().ToUpperInvariant(), FromDate = from, ToDate = to, Status = LeaveRequestStatus.Pending, CreatedAtUtc = now, Version = 1 });
    }

    public Result Decide(bool approve, Guid decider, string? reason, DateTimeOffset now)
    {
        if (Status != LeaveRequestStatus.Pending) return Result.Failure(Error.BusinessRule("hr.leave_already_decided"));
        Status = approve ? LeaveRequestStatus.Approved : LeaveRequestStatus.Rejected;
        DecidedByUserId = decider; DecidedAtUtc = now; DecisionReason = reason; Version++;
        return Result.Success();
    }
}

public sealed class QualityNonConformance
{
    private QualityNonConformance() { }
    public Guid Id { get; private set; }
    public Guid CompanyId { get; private set; }
    public Guid? InspectionId { get; private set; }
    public Guid OrderId { get; private set; }
    public string Title { get; private set; } = string.Empty;
    public string RootCause { get; private set; } = "";
    public string CorrectiveAction { get; private set; } = "";
    public bool IsResolved { get; private set; }
    public Guid CreatedByUserId { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset? ResolvedAtUtc { get; private set; }
    public long Version { get; private set; }

    public static Result<QualityNonConformance> Create(Guid company, Guid? inspection, Guid order, string title, Guid actor, DateTimeOffset now)
    {
        if (company == Guid.Empty || order == Guid.Empty || string.IsNullOrWhiteSpace(title) || title.Length > 300) return Result.Failure<QualityNonConformance>(Error.Validation("quality.ncr.invalid"));
        return Result.Success(new QualityNonConformance { Id = Guid.NewGuid(), CompanyId = company, InspectionId = inspection, OrderId = order, Title = title.Trim(), CreatedByUserId = actor, CreatedAtUtc = now, Version = 1 });
    }

    public Result Resolve(string rootCause, string correctiveAction, DateTimeOffset now)
    {
        if (IsResolved) return Result.Failure(Error.BusinessRule("quality.ncr_already_resolved"));
        RootCause = rootCause ?? ""; CorrectiveAction = correctiveAction ?? ""; IsResolved = true; ResolvedAtUtc = now; Version++;
        return Result.Success();
    }
}
