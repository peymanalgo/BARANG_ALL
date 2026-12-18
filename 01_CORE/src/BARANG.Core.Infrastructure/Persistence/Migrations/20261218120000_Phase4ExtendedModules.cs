using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable
namespace BARANG.Core.Infrastructure.Persistence.Migrations;

/// <summary>جدول‌های ماژول‌های فاز ۴: نگهداری تجهیز، لایسنس طرح، فاکتور/مرجوعی خرید، دفتر روزنامه، منابع انسانی، NCR کیفیت.</summary>
[Migration("20261218120000_Phase4ExtendedModules")]
public sealed class Phase4ExtendedModules : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(@"CREATE TABLE IF NOT EXISTS barang.equipment_maintenance_logs (
            id uuid PRIMARY KEY,
            company_id uuid NOT NULL REFERENCES barang.companies(id) ON DELETE RESTRICT,
            equipment_id uuid NOT NULL,
            log_type varchar(20) NOT NULL,
            planned_date date NULL,
            done_date date NULL,
            parts_cost numeric(18,2) NOT NULL DEFAULT 0,
            labor_cost numeric(18,2) NOT NULL DEFAULT 0,
            performed_by_user_id uuid NULL,
            notes varchar(1000) NULL,
            created_at_utc timestamptz NOT NULL,
            updated_at_utc timestamptz NOT NULL,
            version bigint NOT NULL,
            CONSTRAINT ak_equipment_maintenance_logs_company_id_id UNIQUE (company_id, id)
        );
        CREATE INDEX IF NOT EXISTS ix_equipment_maintenance_equipment_id ON barang.equipment_maintenance_logs (company_id, equipment_id);");

        migrationBuilder.Sql(@"CREATE TABLE IF NOT EXISTS barang.artwork_licenses (
            id uuid PRIMARY KEY,
            company_id uuid NOT NULL REFERENCES barang.companies(id) ON DELETE RESTRICT,
            artwork_id uuid NOT NULL,
            licensee varchar(200) NOT NULL,
            license_code varchar(80) NOT NULL,
            valid_from date NOT NULL,
            valid_to date NULL,
            royalty_percent numeric(5,2) NOT NULL DEFAULT 0,
            notes varchar(1000) NULL,
            created_at_utc timestamptz NOT NULL,
            updated_at_utc timestamptz NOT NULL,
            version bigint NOT NULL,
            CONSTRAINT ak_artwork_licenses_company_id_id UNIQUE (company_id, id)
        );
        CREATE INDEX IF NOT EXISTS ix_artwork_licenses_artwork_id ON barang.artwork_licenses (company_id, artwork_id);");

        migrationBuilder.Sql(@"CREATE TABLE IF NOT EXISTS barang.purchase_invoices (
            id uuid PRIMARY KEY,
            company_id uuid NOT NULL REFERENCES barang.companies(id) ON DELETE RESTRICT,
            purchase_order_id uuid NOT NULL,
            invoice_number varchar(80) NOT NULL,
            invoice_total numeric(18,2) NOT NULL,
            ordered_total numeric(18,2) NOT NULL DEFAULT 0,
            currency_code char(3) NOT NULL,
            lines_json jsonb NOT NULL DEFAULT '[]',
            issued_at_utc timestamptz NOT NULL,
            created_by_user_id uuid NOT NULL,
            created_at_utc timestamptz NOT NULL,
            updated_at_utc timestamptz NOT NULL,
            version bigint NOT NULL,
            CONSTRAINT ak_purchase_invoices_company_id_id UNIQUE (company_id, id),
            CONSTRAINT uq_purchase_invoices_number UNIQUE (company_id, invoice_number)
        );");

        migrationBuilder.Sql(@"CREATE TABLE IF NOT EXISTS barang.purchase_returns (
            id uuid PRIMARY KEY,
            company_id uuid NOT NULL REFERENCES barang.companies(id) ON DELETE RESTRICT,
            purchase_order_id uuid NOT NULL,
            reason varchar(500) NOT NULL,
            total_value numeric(18,2) NOT NULL DEFAULT 0,
            lines_json jsonb NOT NULL DEFAULT '[]',
            created_by_user_id uuid NOT NULL,
            created_at_utc timestamptz NOT NULL,
            updated_at_utc timestamptz NOT NULL,
            version bigint NOT NULL,
            CONSTRAINT ak_purchase_returns_company_id_id UNIQUE (company_id, id)
        );
        CREATE INDEX IF NOT EXISTS ix_purchase_returns_po_id ON barang.purchase_returns (company_id, purchase_order_id);");

        migrationBuilder.Sql(@"CREATE SEQUENCE IF NOT EXISTS barang.journal_entry_seq START 1;
        CREATE TABLE IF NOT EXISTS barang.journal_entries (
            id uuid PRIMARY KEY,
            company_id uuid NOT NULL REFERENCES barang.companies(id) ON DELETE RESTRICT,
            entry_number bigint NOT NULL,
            entry_date_utc timestamptz NOT NULL,
            description varchar(400) NOT NULL,
            source_type varchar(60) NULL,
            source_id uuid NULL,
            total_debit numeric(18,2) NOT NULL,
            total_credit numeric(18,2) NOT NULL,
            lines_json jsonb NOT NULL DEFAULT '[]',
            created_by_user_id uuid NOT NULL,
            created_at_utc timestamptz NOT NULL,
            updated_at_utc timestamptz NOT NULL,
            version bigint NOT NULL,
            CONSTRAINT ak_journal_entries_company_id_id UNIQUE (company_id, id),
            CONSTRAINT uq_journal_entries_number UNIQUE (company_id, entry_number)
        );
        CREATE INDEX IF NOT EXISTS ix_journal_entries_source ON barang.journal_entries (company_id, source_type, source_id);");

        migrationBuilder.Sql(@"CREATE TABLE IF NOT EXISTS barang.employees (
            id uuid PRIMARY KEY,
            company_id uuid NOT NULL REFERENCES barang.companies(id) ON DELETE RESTRICT,
            person_id uuid NOT NULL,
            employee_code varchar(40) NOT NULL,
            hire_date date NOT NULL,
            termination_date date NULL,
            is_active boolean NOT NULL DEFAULT true,
            created_at_utc timestamptz NOT NULL,
            updated_at_utc timestamptz NOT NULL,
            version bigint NOT NULL,
            CONSTRAINT ak_employees_company_id_id UNIQUE (company_id, id),
            CONSTRAINT uq_employees_code UNIQUE (company_id, employee_code)
        );");

        migrationBuilder.Sql(@"CREATE TABLE IF NOT EXISTS barang.leave_requests (
            company_id uuid NOT NULL REFERENCES barang.companies(id) ON DELETE RESTRICT,
            id uuid NOT NULL,
            employee_id uuid NOT NULL,
            leave_type_code varchar(60) NOT NULL,
            from_date date NOT NULL,
            to_date date NOT NULL,
            status varchar(20) NOT NULL,
            decided_by_user_id uuid NULL,
            decided_at_utc timestamptz NULL,
            decision_reason varchar(500) NULL,
            created_at_utc timestamptz NOT NULL,
            version bigint NOT NULL,
            CONSTRAINT pk_leave_requests PRIMARY KEY (company_id, id)
        );");

        migrationBuilder.Sql(@"CREATE TABLE IF NOT EXISTS barang.quality_ncrs (
            company_id uuid NOT NULL REFERENCES barang.companies(id) ON DELETE RESTRICT,
            id uuid NOT NULL,
            inspection_id uuid NULL,
            order_id uuid NOT NULL,
            title varchar(300) NOT NULL,
            root_cause varchar(2000) NOT NULL DEFAULT '',
            corrective_action varchar(2000) NOT NULL DEFAULT '',
            is_resolved boolean NOT NULL DEFAULT false,
            created_by_user_id uuid NOT NULL,
            created_at_utc timestamptz NOT NULL,
            resolved_at_utc timestamptz NULL,
            version bigint NOT NULL,
            CONSTRAINT pk_quality_ncrs PRIMARY KEY (company_id, id)
        );
        CREATE INDEX IF NOT EXISTS ix_quality_ncrs_order_id ON barang.quality_ncrs (company_id, order_id);");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("DROP TABLE IF EXISTS barang.quality_ncrs; DROP TABLE IF EXISTS barang.leave_requests; DROP TABLE IF EXISTS barang.employees; DROP TABLE IF EXISTS barang.journal_entries; DROP SEQUENCE IF EXISTS barang.journal_entry_seq; DROP TABLE IF EXISTS barang.purchase_returns; DROP TABLE IF EXISTS barang.purchase_invoices; DROP TABLE IF EXISTS barang.artwork_licenses; DROP TABLE IF EXISTS barang.equipment_maintenance_logs;");
    }
}
