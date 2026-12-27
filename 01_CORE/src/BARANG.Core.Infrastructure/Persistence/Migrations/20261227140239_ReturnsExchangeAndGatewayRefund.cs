using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BARANG.Core.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ReturnsExchangeAndGatewayRefund : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "refund_mode",
                schema: "barang",
                table: "shipment_returns",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<Guid>(
                name: "shipment_return_id",
                schema: "barang",
                table: "invoices",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "kind",
                schema: "barang",
                table: "customer_return_requests",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<bool>(
                name: "refund_to_source",
                schema: "barang",
                table: "customer_return_requests",
                type: "boolean",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "refund_mode",
                schema: "barang",
                table: "shipment_returns");

            migrationBuilder.DropColumn(
                name: "shipment_return_id",
                schema: "barang",
                table: "invoices");

            migrationBuilder.DropColumn(
                name: "kind",
                schema: "barang",
                table: "customer_return_requests");

            migrationBuilder.DropColumn(
                name: "refund_to_source",
                schema: "barang",
                table: "customer_return_requests");
        }
    }
}
