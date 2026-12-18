using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable
namespace BARANG.Core.Infrastructure.Persistence.Migrations;

/// <summary>ستون‌های TOTP دو-فاکتوری برای کاربران بک‌آفیس.</summary>
[Migration("20261218130000_AddUserTotp")]
public sealed class AddUserTotp : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("ALTER TABLE barang.application_users ADD COLUMN IF NOT EXISTS totp_enabled boolean NOT NULL DEFAULT false; ALTER TABLE barang.application_users ADD COLUMN IF NOT EXISTS totp_secret varchar(64) NULL; ALTER TABLE barang.application_users ADD COLUMN IF NOT EXISTS totp_pending_secret varchar(64) NULL;");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("ALTER TABLE barang.application_users DROP COLUMN IF EXISTS totp_enabled; ALTER TABLE barang.application_users DROP COLUMN IF EXISTS totp_secret; ALTER TABLE barang.application_users DROP COLUMN IF EXISTS totp_pending_secret;");
    }
}
