using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BARANG.Core.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddUserTotpColumns : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // روی دیتابیس تازه ستون‌های TOTP باید همین‌جا ساخته شوند؛ روی dev که از قبل دارند، idempotent می‌مانیم
            migrationBuilder.Sql("""
                ALTER TABLE barang.application_users ADD COLUMN IF NOT EXISTS totp_secret varchar(64);
                ALTER TABLE barang.application_users ADD COLUMN IF NOT EXISTS totp_pending_secret varchar(64);
                ALTER TABLE barang.application_users ADD COLUMN IF NOT EXISTS totp_enabled boolean;
                UPDATE barang.application_users SET totp_enabled = false WHERE totp_enabled IS NULL;
                ALTER TABLE barang.application_users ALTER COLUMN totp_enabled SET DEFAULT false;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                ALTER TABLE barang.application_users DROP COLUMN IF EXISTS totp_secret;
                ALTER TABLE barang.application_users DROP COLUMN IF EXISTS totp_pending_secret;
                ALTER TABLE barang.application_users DROP COLUMN IF EXISTS totp_enabled;
                """);
        }
    }
}
