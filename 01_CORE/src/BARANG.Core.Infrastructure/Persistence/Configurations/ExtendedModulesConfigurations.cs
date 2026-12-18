using BARANG.Core.Domain.Extended;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace BARANG.Core.Infrastructure.Persistence.Configurations;

// نگاشت ماژول‌های فاز ۴ — الگوی مشترک ستون‌های پایه با OrderConfig
internal sealed class EquipmentMaintenanceLogConfiguration : IEntityTypeConfiguration<EquipmentMaintenanceLog>
{
    public void Configure(EntityTypeBuilder<EquipmentMaintenanceLog> b)
    {
        OrderConfig.Company(b, "equipment_maintenance_logs");
        OrderConfig.Mutable(b);
        b.Property(x => x.EquipmentId).HasColumnName("equipment_id");
        b.Property(x => x.LogType).HasColumnName("log_type").HasConversion<string>().HasMaxLength(20);
        b.Property(x => x.PlannedDate).HasColumnName("planned_date");
        b.Property(x => x.DoneDate).HasColumnName("done_date");
        b.Property(x => x.PartsCost).HasColumnName("parts_cost").HasPrecision(18, 2);
        b.Property(x => x.LaborCost).HasColumnName("labor_cost").HasPrecision(18, 2);
        b.Property(x => x.PerformedByUserId).HasColumnName("performed_by_user_id");
        b.Property(x => x.Notes).HasColumnName("notes").HasMaxLength(1000);
        b.HasIndex(x => new { x.CompanyId, x.EquipmentId }).HasDatabaseName("ix_equipment_maintenance_equipment_id");
    }
}

internal sealed class ArtworkLicenseConfiguration : IEntityTypeConfiguration<ArtworkLicense>
{
    public void Configure(EntityTypeBuilder<ArtworkLicense> b)
    {
        OrderConfig.Company(b, "artwork_licenses");
        OrderConfig.Mutable(b);
        b.Property(x => x.ArtworkId).HasColumnName("artwork_id");
        b.Property(x => x.Licensee).HasColumnName("licensee").HasMaxLength(200);
        b.Property(x => x.LicenseCode).HasColumnName("license_code").HasMaxLength(80);
        b.Property(x => x.ValidFrom).HasColumnName("valid_from");
        b.Property(x => x.ValidTo).HasColumnName("valid_to");
        b.Property(x => x.RoyaltyPercent).HasColumnName("royalty_percent").HasPrecision(5, 2);
        b.Property(x => x.Notes).HasColumnName("notes").HasMaxLength(1000);
        b.HasIndex(x => new { x.CompanyId, x.ArtworkId }).HasDatabaseName("ix_artwork_licenses_artwork_id");
    }
}

internal sealed class PurchaseInvoiceConfiguration : IEntityTypeConfiguration<PurchaseInvoice>
{
    public void Configure(EntityTypeBuilder<PurchaseInvoice> b)
    {
        OrderConfig.Company(b, "purchase_invoices");
        OrderConfig.Mutable(b);
        b.Property(x => x.PurchaseOrderId).HasColumnName("purchase_order_id");
        b.Property(x => x.InvoiceNumber).HasColumnName("invoice_number").HasMaxLength(80);
        b.Property(x => x.InvoiceTotal).HasColumnName("invoice_total").HasPrecision(18, 2);
        b.Property(x => x.OrderedTotal).HasColumnName("ordered_total").HasPrecision(18, 2);
        b.Property(x => x.CurrencyCode).HasColumnName("currency_code").HasMaxLength(3).IsFixedLength();
        b.Property(x => x.LinesJson).HasColumnName("lines_json");
        b.Property(x => x.IssuedAtUtc).HasColumnName("issued_at_utc");
        b.Property(x => x.CreatedByUserId).HasColumnName("created_by_user_id");
        b.HasIndex(x => new { x.CompanyId, x.InvoiceNumber }).IsUnique().HasDatabaseName("uq_purchase_invoices_number");
    }
}

internal sealed class PurchaseReturnConfiguration : IEntityTypeConfiguration<PurchaseReturn>
{
    public void Configure(EntityTypeBuilder<PurchaseReturn> b)
    {
        OrderConfig.Company(b, "purchase_returns");
        OrderConfig.Mutable(b);
        b.Property(x => x.PurchaseOrderId).HasColumnName("purchase_order_id");
        b.Property(x => x.Reason).HasColumnName("reason").HasMaxLength(500);
        b.Property(x => x.TotalValue).HasColumnName("total_value").HasPrecision(18, 2);
        b.Property(x => x.LinesJson).HasColumnName("lines_json");
        b.Property(x => x.CreatedByUserId).HasColumnName("created_by_user_id");
        b.HasIndex(x => new { x.CompanyId, x.PurchaseOrderId }).HasDatabaseName("ix_purchase_returns_po_id");
    }
}

internal sealed class JournalEntryConfiguration : IEntityTypeConfiguration<JournalEntry>
{
    public void Configure(EntityTypeBuilder<JournalEntry> b)
    {
        OrderConfig.Company(b, "journal_entries");
        OrderConfig.Mutable(b);
        b.Property(x => x.EntryNumber).HasColumnName("entry_number");
        b.Property(x => x.EntryDateUtc).HasColumnName("entry_date_utc");
        b.Property(x => x.Description).HasColumnName("description").HasMaxLength(400);
        b.Property(x => x.SourceType).HasColumnName("source_type").HasMaxLength(60);
        b.Property(x => x.SourceId).HasColumnName("source_id");
        b.Property(x => x.TotalDebit).HasColumnName("total_debit").HasPrecision(18, 2);
        b.Property(x => x.TotalCredit).HasColumnName("total_credit").HasPrecision(18, 2);
        b.Property(x => x.LinesJson).HasColumnName("lines_json");
        b.Property(x => x.CreatedByUserId).HasColumnName("created_by_user_id");
        b.HasIndex(x => new { x.CompanyId, x.EntryNumber }).IsUnique().HasDatabaseName("uq_journal_entries_number");
        b.HasIndex(x => new { x.CompanyId, x.SourceType, x.SourceId }).HasDatabaseName("ix_journal_entries_source");
    }
}

internal sealed class EmployeeConfiguration : IEntityTypeConfiguration<Employee>
{
    public void Configure(EntityTypeBuilder<Employee> b)
    {
        OrderConfig.Company(b, "employees");
        OrderConfig.Mutable(b);
        b.Property(x => x.PersonId).HasColumnName("person_id");
        b.Property(x => x.EmployeeCode).HasColumnName("employee_code").HasMaxLength(40);
        b.Property(x => x.HireDate).HasColumnName("hire_date");
        b.Property(x => x.TerminationDate).HasColumnName("termination_date");
        b.Property(x => x.IsActive).HasColumnName("is_active");
        b.HasIndex(x => new { x.CompanyId, x.EmployeeCode }).IsUnique().HasDatabaseName("uq_employees_code");
    }
}

internal sealed class LeaveRequestConfiguration : IEntityTypeConfiguration<LeaveRequest>
{
    public void Configure(EntityTypeBuilder<LeaveRequest> b)
    {
        OrderConfig.Company(b, "leave_requests");
        b.Property(x => x.EmployeeId).HasColumnName("employee_id");
        b.Property(x => x.LeaveTypeCode).HasColumnName("leave_type_code").HasMaxLength(60);
        b.Property(x => x.FromDate).HasColumnName("from_date");
        b.Property(x => x.ToDate).HasColumnName("to_date");
        b.Property(x => x.Status).HasColumnName("status").HasConversion<string>().HasMaxLength(20);
        b.Property(x => x.DecidedByUserId).HasColumnName("decided_by_user_id");
        b.Property(x => x.DecidedAtUtc).HasColumnName("decided_at_utc");
        b.Property(x => x.DecisionReason).HasColumnName("decision_reason").HasMaxLength(500);
        b.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc");
        b.Property(x => x.Version).HasColumnName("version").IsConcurrencyToken();
        b.HasKey(x => new { x.CompanyId, x.Id });
    }
}

internal sealed class QualityNonConformanceConfiguration : IEntityTypeConfiguration<QualityNonConformance>
{
    public void Configure(EntityTypeBuilder<QualityNonConformance> b)
    {
        OrderConfig.Company(b, "quality_ncrs");
        b.Property(x => x.InspectionId).HasColumnName("inspection_id");
        b.Property(x => x.OrderId).HasColumnName("order_id");
        b.Property(x => x.Title).HasColumnName("title").HasMaxLength(300);
        b.Property(x => x.RootCause).HasColumnName("root_cause").HasMaxLength(2000);
        b.Property(x => x.CorrectiveAction).HasColumnName("corrective_action").HasMaxLength(2000);
        b.Property(x => x.IsResolved).HasColumnName("is_resolved");
        b.Property(x => x.CreatedByUserId).HasColumnName("created_by_user_id");
        b.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc");
        b.Property(x => x.ResolvedAtUtc).HasColumnName("resolved_at_utc");
        b.Property(x => x.Version).HasColumnName("version").IsConcurrencyToken();
        b.HasKey(x => new { x.CompanyId, x.Id });
        b.HasIndex(x => new { x.CompanyId, x.OrderId }).HasDatabaseName("ix_quality_ncrs_order_id");
    }
}
