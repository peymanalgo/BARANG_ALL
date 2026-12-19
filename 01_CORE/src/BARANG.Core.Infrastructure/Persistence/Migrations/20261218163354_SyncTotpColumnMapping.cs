using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BARANG.Core.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class SyncTotpColumnMapping : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // ریدایرن PascalCase به snake_case فقط وقتی ستون PascalCase از قبل موجود باشد (دیتابیس تازه مستقیم snake_case می‌سازد)
            migrationBuilder.Sql("""
                DO $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='barang' AND table_name='application_users' AND column_name='TotpSecret') THEN
                        ALTER TABLE barang.application_users RENAME COLUMN "TotpSecret" TO totp_secret;
                    END IF;
                    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='barang' AND table_name='application_users' AND column_name='TotpPendingSecret') THEN
                        ALTER TABLE barang.application_users RENAME COLUMN "TotpPendingSecret" TO totp_pending_secret;
                    END IF;
                    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='barang' AND table_name='application_users' AND column_name='TotpEnabled') THEN
                        ALTER TABLE barang.application_users RENAME COLUMN "TotpEnabled" TO totp_enabled;
                    END IF;
                END $$;
                ALTER TABLE barang.application_users ALTER COLUMN totp_secret TYPE varchar(64);
                ALTER TABLE barang.application_users ALTER COLUMN totp_pending_secret TYPE varchar(64);
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DO $$
                BEGIN
                    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='barang' AND table_name='application_users' AND column_name='TotpSecret')
                       AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='barang' AND table_name='application_users' AND column_name='totp_secret') THEN
                        ALTER TABLE barang.application_users RENAME COLUMN totp_secret TO "TotpSecret";
                    END IF;
                    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='barang' AND table_name='application_users' AND column_name='TotpPendingSecret')
                       AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='barang' AND table_name='application_users' AND column_name='totp_pending_secret') THEN
                        ALTER TABLE barang.application_users RENAME COLUMN totp_pending_secret TO "TotpPendingSecret";
                    END IF;
                    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='barang' AND table_name='application_users' AND column_name='TotpEnabled')
                       AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='barang' AND table_name='application_users' AND column_name='totp_enabled') THEN
                        ALTER TABLE barang.application_users RENAME COLUMN totp_enabled TO "TotpEnabled";
                    END IF;
                END $$;
                ALTER TABLE barang.application_users ALTER COLUMN "TotpSecret" TYPE text;
                ALTER TABLE barang.application_users ALTER COLUMN "TotpPendingSecret" TYPE text;
                """);
        }
    }
}
