using BARANG.Core.Application.Abstractions.Companies;
using BARANG.Core.Domain.Security;
using BARANG.Core.Infrastructure.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace BARANG.Core.Api.Customers;

// بینش مشتری: صورت‌حساب یکپارچه (فاکتور/پرداخت/کیف‌پول) + تشخیص رکوردهای تکراری
public static class CustomerInsightEndpoints
{
    public static IEndpointRouteBuilder MapCustomerInsightEndpoints(this IEndpointRouteBuilder e)
    {
        var read = e.MapGroup("/api/v1/customers").RequireAuthorization(SecurityPermissions.CustomerRead);
        read.MapGet("/{id:guid}/statement", async (Guid id, CoreDbContext db, ICompanyContext company, CancellationToken ct) =>
        {
            Guid companyId = company.RequireCompanyId();
            var invoices = await db.Invoices.AsNoTracking().Where(x => x.CompanyId == companyId).Join(db.InvoiceSnapshots.AsNoTracking().Where(x => x.CompanyId == companyId),
                i => new { i.CompanyId, InvoiceId = i.Id }, s => new { s.CompanyId, s.InvoiceId }, (i, s) => new { i.InvoiceNumber, i.InvoiceType, i.IssuedAtUtc, s.FinalTotal, s.CurrencyCode })
                .ToListAsync(ct);
            var payments = await db.Payments.AsNoTracking().Where(x => x.CompanyId == companyId).Join(db.Orders.AsNoTracking().Where(o => o.CustomerId == id),
                p => p.OrderId, o => o.Id, (p, o) => new { p.PaidAtUtc, p.Amount, p.CurrencyCode, o.OrderNumber }).ToListAsync(ct);
            var wallet = await db.CustomerWalletTransactions.AsNoTracking().Where(x => x.CustomerId == id && x.CompanyId == companyId)
                .Select(x => new { x.CreatedAtUtc, x.Direction, x.Amount, x.CurrencyCode, x.ReasonCode }).ToListAsync(ct);
            var rows = new List<object>(invoices.Count + payments.Count + wallet.Count);
            rows.AddRange(invoices.Select(x => (object)new { date = x.IssuedAtUtc, kind = "invoice", number = x.InvoiceNumber, type = x.InvoiceType.ToString(), amount = x.FinalTotal, currency = x.CurrencyCode }));
            rows.AddRange(payments.Select(x => (object)new { date = x.PaidAtUtc, kind = "payment", number = x.OrderNumber, type = "payment", amount = x.Amount, currency = x.CurrencyCode }));
            rows.AddRange(wallet.Select(x => (object)new { date = x.CreatedAtUtc, kind = "wallet", number = x.ReasonCode, type = x.Direction, amount = x.Amount, currency = x.CurrencyCode }));
            var statement = rows.OrderBy(x => (DateTimeOffset)x.GetType().GetProperty("date")!.GetValue(x)!).ToList();
            return Results.Ok(statement);
        });

        read.MapGet("/duplicates", async (CoreDbContext db, ICompanyContext company, CancellationToken ct) =>
        {
            Guid companyId = company.RequireCompanyId();
            var groups = await db.Set<Domain.Customers.Customer>().AsNoTracking().Where(x => x.CompanyId == companyId)
                .GroupBy(x => x.DisplayName)
                .Where(g => g.Count() > 1)
                .Select(g => new { key = g.Key, count = g.Count(), ids = g.Select(x => x.Id).ToList(), names = g.Select(x => x.DisplayName).ToList() })
                .ToListAsync(ct);
            return Results.Ok(groups);
        });
        return e;
    }
}
