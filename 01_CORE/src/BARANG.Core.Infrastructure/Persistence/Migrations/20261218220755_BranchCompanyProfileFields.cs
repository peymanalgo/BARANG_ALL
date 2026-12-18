using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BARANG.Core.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class BranchCompanyProfileFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "AddressLine",
                schema: "barang",
                table: "companies",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "City",
                schema: "barang",
                table: "companies",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "EconomicCode",
                schema: "barang",
                table: "companies",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PrimaryEmail",
                schema: "barang",
                table: "companies",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PrimaryPhone",
                schema: "barang",
                table: "companies",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Website",
                schema: "barang",
                table: "companies",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "AddressLine",
                schema: "barang",
                table: "branches",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "City",
                schema: "barang",
                table: "branches",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "ManagerPersonId",
                schema: "barang",
                table: "branches",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Phone",
                schema: "barang",
                table: "branches",
                type: "text",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "AddressLine",
                schema: "barang",
                table: "companies");

            migrationBuilder.DropColumn(
                name: "City",
                schema: "barang",
                table: "companies");

            migrationBuilder.DropColumn(
                name: "EconomicCode",
                schema: "barang",
                table: "companies");

            migrationBuilder.DropColumn(
                name: "PrimaryEmail",
                schema: "barang",
                table: "companies");

            migrationBuilder.DropColumn(
                name: "PrimaryPhone",
                schema: "barang",
                table: "companies");

            migrationBuilder.DropColumn(
                name: "Website",
                schema: "barang",
                table: "companies");

            migrationBuilder.DropColumn(
                name: "AddressLine",
                schema: "barang",
                table: "branches");

            migrationBuilder.DropColumn(
                name: "City",
                schema: "barang",
                table: "branches");

            migrationBuilder.DropColumn(
                name: "ManagerPersonId",
                schema: "barang",
                table: "branches");

            migrationBuilder.DropColumn(
                name: "Phone",
                schema: "barang",
                table: "branches");
        }
    }
}
