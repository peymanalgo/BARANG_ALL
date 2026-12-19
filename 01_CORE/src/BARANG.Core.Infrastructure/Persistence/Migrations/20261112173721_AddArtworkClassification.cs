using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BARANG.Core.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddArtworkClassification : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // ستون‌های کلاسیفیکیشن artwork ممکن است از مایگریشن 20260919100000_IntegrateArtworkReferenceData از قبل موجود باشند؛ idempotent می‌نویسیم
            string[] columns = ["audience_id", "license_id", "style_id", "subcategory_id", "theme_id", "type_id", "usage_id"];
            foreach (string column in columns)
                migrationBuilder.Sql($"ALTER TABLE barang.artworks ADD COLUMN IF NOT EXISTS {column} uuid;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            string[] columns = ["audience_id", "license_id", "style_id", "subcategory_id", "theme_id", "type_id", "usage_id"];
            foreach (string column in columns)
                migrationBuilder.Sql($"ALTER TABLE barang.artworks DROP COLUMN IF EXISTS {column};");
        }
    }
}
