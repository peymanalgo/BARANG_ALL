using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable
namespace BARANG.Core.Infrastructure.Persistence.Migrations;

/// <summary>SLA: FK اسکیلیشن به جدول مرده حذف + ستون due_at_utc برای تسک‌های موتور فعال.</summary>
[Migration("20261218090000_FixSlaEscalationAndRuntimeDueDate")]
public sealed class FixSlaEscalationAndRuntimeDueDate : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        // حذف پویا هر FK روی human_task_id (نامش بین محیط‌ها ثابت نیست)
        migrationBuilder.Sql(@"DO $$
        DECLARE con text;
        BEGIN
          FOR con IN
            SELECT c.conname FROM pg_constraint c
            JOIN pg_class t ON t.oid = c.conrelid
            JOIN pg_attribute a ON a.attrelid = t.oid AND a.attname = 'human_task_id'
            WHERE t.relnamespace = 'barang'::regnamespace AND t.relname = 'workflow_escalations'
              AND c.contype = 'f' AND a.attnum = ANY(c.conkey)
          LOOP
            EXECUTE format('ALTER TABLE barang.workflow_escalations DROP CONSTRAINT %I', con);
          END LOOP;
        END $$;");
        migrationBuilder.Sql("ALTER TABLE barang.workflow_runtime_tasks ADD COLUMN IF NOT EXISTS due_at_utc timestamptz;");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("ALTER TABLE barang.workflow_runtime_tasks DROP COLUMN IF EXISTS due_at_utc;");
    }
}
