using System.Text;
using BARANG.Core.Application.Abstractions.Companies;
using BARANG.Core.Domain.Security;
using BARANG.Core.Infrastructure.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using System.Text.Json;
using BARANG.Core.Api.Extended; // MapExtendedModuleEndpoints namespace import chain

namespace BARANG.Core.Api.Reports;

// خروجی CSV (سازگار با اکسل فارسی: BOM + جداکنندهٔ ;) برای گریدهای اصلی.
// ذخیرهٔ مالی موجودی: هزینهٔ آخرین فاکتور خرید همان واریانت؛ بدون فاکتور = صفر (با ستون hasCost).
public static class CsvExportEndpoints
{
    private static readonly string[] OrderHeaders = ["OrderNumber", "Status", "Source", "CreatedAtUtc"];
    private static readonly string[] CustomerHeaders = ["CustomerCode", "DisplayName", "Status"];
    private static readonly string[] ProductHeaders = ["ProductCode", "Name", "Uom"];
    private static readonly string[] InventoryHeaders = ["Warehouse", "Sku", "OnHand", "Reserved", "UnitCost"];

    public static IEndpointRouteBuilder MapCsvExportEndpoints(this IEndpointRouteBuilder e)
    {
        var exports = e.MapGroup("/api/v1/export").RequireAuthorization(SecurityPermissions.AuditRead);
        exports.MapGet("/orders", async (CoreDbContext db, ICompanyContext company, CancellationToken ct) =>
            await CsvAsync(async () => await db.Orders.AsNoTracking().OrderByDescending(x => x.CreatedAtUtc).Take(5000)
                .Select(x => new[] { x.OrderNumber!, x.Status.ToString(), x.Source.ToString(), x.CreatedAtUtc.ToString("yyyy-MM-dd HH:mm", System.Globalization.CultureInfo.InvariantCulture) }).ToListAsync(ct),
                OrderHeaders, ct));
        exports.MapGet("/customers", async (CoreDbContext db, ICompanyContext company, CancellationToken ct) =>
            await CsvAsync(async () => await db.Set<Domain.Customers.Customer>().AsNoTracking().OrderBy(x => x.CustomerCode).Take(5000)
                .Select(x => new[] { x.CustomerCode, x.DisplayName, x.Status.ToString() }).ToListAsync(ct),
                CustomerHeaders, ct));
        exports.MapGet("/products", async (CoreDbContext db, ICompanyContext company, CancellationToken ct) =>
            await CsvAsync(async () => await db.Products.AsNoTracking().OrderBy(x => x.ProductCode).Take(5000)
                .Select(x => new[] { x.ProductCode, x.Name, x.UnitOfMeasureCode }).ToListAsync(ct),
                ProductHeaders, ct));
        exports.MapGet("/inventory", async (CoreDbContext db, ICompanyContext company, CancellationToken ct) =>
            await CsvAsync(async () =>
            {
                var balances = await (from b in db.StockBalances.AsNoTracking()
                                      join w in db.Warehouses.AsNoTracking() on b.WarehouseId equals w.Id
                                      join v in db.ProductVariants.AsNoTracking() on b.ProductVariantId equals v.Id
                                      select new { w.Code, v.Sku, b.OnHand, b.Reserved, b.ProductVariantId }).Take(5000).ToListAsync(ct);
                var costs = await db.Set<Domain.Extended.PurchaseInvoice>().AsNoTracking().Select(x => new { x.LinesJson }).ToListAsync(ct);
                decimal CostOf(Guid variantId)
                {
                    decimal? latest = null;
                    foreach (var invoice in costs)
                    {
                        try
                        {
                            using JsonDocument doc = JsonDocument.Parse(invoice.LinesJson);
                            foreach (var line in doc.RootElement.EnumerateArray())
                                if (line.TryGetProperty("productVariantId", out var pv) && pv.ValueKind == JsonValueKind.String && Guid.TryParse(pv.GetString(), out Guid vid) && vid == variantId
                                    && line.TryGetProperty("unitPrice", out var up) && up.ValueKind == JsonValueKind.Number)
                                    latest = up.GetDecimal();
                        }
                        catch (JsonException) { }
                    }
                    return latest ?? 0m;
                }
                return balances.Select(b => new[] { b.Code, b.Sku, b.OnHand.ToString("0.##", System.Globalization.CultureInfo.InvariantCulture), b.Reserved.ToString("0.##", System.Globalization.CultureInfo.InvariantCulture), CostOf(b.ProductVariantId).ToString("0.##", System.Globalization.CultureInfo.InvariantCulture) }).ToList();
            }, InventoryHeaders, ct));
        return e;
    }

    private static async Task<IResult> CsvAsync(Func<Task<List<string[]>>> query, string[] headers, CancellationToken ct)
    {
        List<string[]> rows = await query();
        StringBuilder csv = new("\uFEFF"); // BOM برای اکسل
        csv.AppendLine(string.Join(";", headers.Select(Escape)));
        foreach (string[] row in rows) csv.AppendLine(string.Join(";", row.Select(Escape)));
        return Results.Text(csv.ToString(), "text/csv; charset=utf-8", Encoding.UTF8);
    }

    private static string Escape(string value) => value is null ? string.Empty : value.Contains(';') || value.Contains('"') || value.Contains('\n') ? "\"" + value.Replace("\"", "\"\"") + "\"" : value;
}
