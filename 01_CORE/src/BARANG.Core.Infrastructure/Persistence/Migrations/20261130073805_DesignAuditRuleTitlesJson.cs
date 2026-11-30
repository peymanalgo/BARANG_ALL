using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BARANG.Core.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class DesignAuditRuleTitlesJson : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // ترتیب حیاتی: اول ستون jsonb، بعد انتقال داده از ۴ ستون قدیمی، بعد حذف آن‌ها
            migrationBuilder.AddColumn<string>(
                name: "titles",
                schema: "barang",
                table: "design_audit_rules",
                type: "jsonb",
                nullable: false,
                defaultValue: "{}");

            // انتقال عنوان‌های موجود؛ رشته‌های خالی به کلید تبدیل نمی‌شوند
            migrationBuilder.Sql("""
                UPDATE barang.design_audit_rules
                SET titles = jsonb_strip_nulls(jsonb_build_object(
                    'fa', NULLIF(title_fa, ''),
                    'en', NULLIF(title_en, ''),
                    'ar', NULLIF(title_ar, ''),
                    'es', NULLIF(title_es, '')));
                """);

            migrationBuilder.DropColumn(
                name: "title_ar",
                schema: "barang",
                table: "design_audit_rules");

            migrationBuilder.DropColumn(
                name: "title_en",
                schema: "barang",
                table: "design_audit_rules");

            migrationBuilder.DropColumn(
                name: "title_es",
                schema: "barang",
                table: "design_audit_rules");

            migrationBuilder.DropColumn(
                name: "title_fa",
                schema: "barang",
                table: "design_audit_rules");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "title_ar",
                schema: "barang",
                table: "design_audit_rules",
                type: "character varying(200)",
                maxLength: 200,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "title_en",
                schema: "barang",
                table: "design_audit_rules",
                type: "character varying(200)",
                maxLength: 200,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "title_es",
                schema: "barang",
                table: "design_audit_rules",
                type: "character varying(200)",
                maxLength: 200,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "title_fa",
                schema: "barang",
                table: "design_audit_rules",
                type: "character varying(200)",
                maxLength: 200,
                nullable: false,
                defaultValue: "");

            migrationBuilder.Sql("""
                UPDATE barang.design_audit_rules
                SET title_fa = COALESCE(titles->>'fa', ''),
                    title_en = COALESCE(titles->>'en', ''),
                    title_ar = COALESCE(titles->>'ar', ''),
                    title_es = COALESCE(titles->>'es', '');
                """);

            migrationBuilder.DropColumn(
                name: "titles",
                schema: "barang",
                table: "design_audit_rules");
        }
    }
}
