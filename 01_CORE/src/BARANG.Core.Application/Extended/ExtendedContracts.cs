using BARANG.Core.Domain.Common;
using BARANG.Core.Domain.Extended;

namespace BARANG.Core.Application.Extended;

// قراردادهای ماژول‌های فاز ۴
public sealed record MaintenanceLogView(Guid Id, Guid EquipmentId, string LogType, DateOnly? PlannedDate, DateOnly? DoneDate, decimal PartsCost, decimal LaborCost, string? Notes, long Version);
public sealed record CreateMaintenanceCommand(Guid EquipmentId, MaintenanceLogType LogType, DateOnly? PlannedDate, DateOnly? DoneDate, decimal PartsCost, decimal LaborCost, string? Notes);
public sealed record CompleteMaintenanceCommand(DateOnly DoneDate, string? Notes, long Version);

public interface IEquipmentMaintenanceAdministration
{
    Task<Result<IReadOnlyList<MaintenanceLogView>>> ListMaintenanceAsync(Guid equipmentId, CancellationToken ct);
    Task<Result<MaintenanceLogView>> CreateMaintenanceAsync(CreateMaintenanceCommand c, CancellationToken ct);
    Task<Result<MaintenanceLogView>> CompleteMaintenanceAsync(Guid logId, CompleteMaintenanceCommand c, CancellationToken ct);
}

public sealed record ArtworkLicenseView(Guid Id, Guid ArtworkId, string Licensee, string LicenseCode, DateOnly ValidFrom, DateOnly? ValidTo, decimal RoyaltyPercent, string? Notes, long Version);
public sealed record CreateArtworkLicenseCommand(Guid ArtworkId, string Licensee, string LicenseCode, DateOnly ValidFrom, DateOnly? ValidTo, decimal RoyaltyPercent, string? Notes);
public sealed record ArtworkUsageView(Guid OrderId, string OrderNumber, DateOnly OrderDate, Guid ArtworkVersionId);

public interface IArtworkLicenseAdministration
{
    Task<Result<IReadOnlyList<ArtworkLicenseView>>> ListLicensesAsync(Guid artworkId, CancellationToken ct);
    Task<Result<ArtworkLicenseView>> CreateLicenseAsync(CreateArtworkLicenseCommand c, CancellationToken ct);
    Task<Result<IReadOnlyList<ArtworkUsageView>>> ArtworkUsageAsync(Guid artworkId, CancellationToken ct);
}

public sealed record PurchaseInvoiceView(Guid Id, Guid PurchaseOrderId, string InvoiceNumber, decimal InvoiceTotal, decimal OrderedTotal, string CurrencyCode, string LinesJson);
public sealed record RegisterPurchaseInvoiceCommand(Guid PurchaseOrderId, string InvoiceNumber, decimal InvoiceTotal, string CurrencyCode, IReadOnlyList<PurchaseInvoiceLineInput>? Lines);
public sealed record PurchaseInvoiceLineInput(string ProductCode, decimal Quantity, decimal UnitPrice);
public sealed record PurchaseReturnView(Guid Id, Guid PurchaseOrderId, string Reason, decimal TotalValue, string LinesJson);
public sealed record CreatePurchaseReturnCommand(Guid PurchaseOrderId, string Reason, decimal TotalValue, IReadOnlyList<PurchaseInvoiceLineInput>? Lines);

public interface IPurchasingApAdministration
{
    Task<Result<PurchaseInvoiceView>> RegisterPurchaseInvoiceAsync(RegisterPurchaseInvoiceCommand c, CancellationToken ct);
    Task<Result<PurchaseReturnView>> CreatePurchaseReturnAsync(CreatePurchaseReturnCommand c, CancellationToken ct);
}

public sealed record JournalLineInput(string AccountCode, string AccountName, decimal Debit, decimal Credit);
public sealed record JournalEntryView(Guid Id, long EntryNumber, DateTimeOffset EntryDateUtc, string Description, string? SourceType, Guid? SourceId, decimal TotalDebit, decimal TotalCredit, string LinesJson);
public sealed record PostJournalEntryCommand(string Description, IReadOnlyList<JournalLineInput> Lines);

public interface IJournalAdministration
{
    Task<Result<JournalEntryView>> PostManualEntryAsync(PostJournalEntryCommand c, CancellationToken ct);
    Task<Result<IReadOnlyList<JournalEntryView>>> ListJournalAsync(int page, int pageSize, CancellationToken ct);
    Task PostSystemEntryInsideTransactionAsync(string sourceType, Guid sourceId, string description, IReadOnlyList<JournalLineInput> lines, CancellationToken ct);
}

public sealed record EmployeeView(Guid Id, Guid PersonId, string EmployeeCode, DateOnly HireDate, DateOnly? TerminationDate, bool IsActive, long Version);
public sealed record CreateEmployeeCommand(Guid PersonId, string EmployeeCode, DateOnly HireDate);
public sealed record LeaveRequestView(Guid Id, Guid EmployeeId, string LeaveTypeCode, DateOnly FromDate, DateOnly ToDate, string Status, long Version);
public sealed record CreateLeaveCommand(Guid EmployeeId, string LeaveTypeCode, DateOnly FromDate, DateOnly ToDate);
public sealed record DecideLeaveCommand(bool Approve, string? Reason, long Version);

public interface IHrAdministration
{
    Task<Result<IReadOnlyList<EmployeeView>>> ListEmployeesAsync(bool activeOnly, CancellationToken ct);
    Task<Result<EmployeeView>> CreateEmployeeAsync(CreateEmployeeCommand c, CancellationToken ct);
    Task<Result<IReadOnlyList<LeaveRequestView>>> ListLeaveRequestsAsync(LeaveRequestStatus? status, CancellationToken ct);
    Task<Result<LeaveRequestView>> CreateLeaveAsync(CreateLeaveCommand c, CancellationToken ct);
    Task<Result<LeaveRequestView>> DecideLeaveAsync(Guid leaveId, DecideLeaveCommand c, CancellationToken ct);
}

public sealed record NcrView(Guid Id, Guid? InspectionId, Guid OrderId, string Title, string RootCause, string CorrectiveAction, bool IsResolved, DateTimeOffset CreatedAtUtc, DateTimeOffset? ResolvedAtUtc, long Version);
public sealed record CreateNcrCommand(Guid? InspectionId, Guid OrderId, string Title);
public sealed record ResolveNcrCommand(string RootCause, string CorrectiveAction, long Version);

public interface IQcNcrAdministration
{
    Task<Result<IReadOnlyList<NcrView>>> ListNcrsAsync(bool unresolvedOnly, CancellationToken ct);
    Task<Result<NcrView>> CreateNcrAsync(CreateNcrCommand c, CancellationToken ct);
    Task<Result<NcrView>> ResolveNcrAsync(Guid ncrId, ResolveNcrCommand c, CancellationToken ct);
}
