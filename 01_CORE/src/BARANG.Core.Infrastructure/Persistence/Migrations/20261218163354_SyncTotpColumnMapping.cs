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
            migrationBuilder.RenameColumn(
                name: "TotpSecret",
                schema: "barang",
                table: "application_users",
                newName: "totp_secret");

            migrationBuilder.RenameColumn(
                name: "TotpPendingSecret",
                schema: "barang",
                table: "application_users",
                newName: "totp_pending_secret");

            migrationBuilder.RenameColumn(
                name: "TotpEnabled",
                schema: "barang",
                table: "application_users",
                newName: "totp_enabled");

            migrationBuilder.AlterColumn<string>(
                name: "totp_secret",
                schema: "barang",
                table: "application_users",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "text",
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "totp_pending_secret",
                schema: "barang",
                table: "application_users",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "text",
                oldNullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.RenameColumn(
                name: "totp_secret",
                schema: "barang",
                table: "application_users",
                newName: "TotpSecret");

            migrationBuilder.RenameColumn(
                name: "totp_pending_secret",
                schema: "barang",
                table: "application_users",
                newName: "TotpPendingSecret");

            migrationBuilder.RenameColumn(
                name: "totp_enabled",
                schema: "barang",
                table: "application_users",
                newName: "TotpEnabled");

            migrationBuilder.AlterColumn<string>(
                name: "TotpSecret",
                schema: "barang",
                table: "application_users",
                type: "text",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(64)",
                oldMaxLength: 64,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "TotpPendingSecret",
                schema: "barang",
                table: "application_users",
                type: "text",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(64)",
                oldMaxLength: 64,
                oldNullable: true);
        }
    }
}
