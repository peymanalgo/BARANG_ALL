using System.Globalization;
using System.Security.Claims;
using System.Text.Json;
using BARANG.B2C.Web.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;

namespace BARANG.B2C.Web.Pages.Account;

public sealed record InvoiceItemRow(string ProductName, string VariantSku, decimal Quantity, decimal? LineTotal = null);
public sealed record InvoicePaymentRow(decimal Amount, string Method, DateTimeOffset PaidAtUtc);

// Print-friendly invoice built from the order + its payments.
[Authorize(Policy = "LoggedIn")]
public sealed class InvoicePrintModel(CoreApiClient core) : PageModel
{
    public Guid Id { get; private set; }
    public string? OrderNumber { get; private set; }
    public string? CustomerName { get; private set; }
    public decimal Total { get; private set; }
    public bool FullyPaid { get; private set; }
    public DateTimeOffset? CreatedAtUtc { get; private set; }
    public IReadOnlyList<InvoiceItemRow> Items { get; private set; } = [];
    public string? InvoiceNumber { get; private set; }
    public string? CurrencyCode { get; private set; }
    public decimal Subtotal { get; private set; }
    public decimal DiscountTotal { get; private set; }
    public decimal TaxTotal { get; private set; }
    public bool HasFiscalInvoice { get; private set; }

    public async Task<IActionResult> OnGetAsync(Guid id)
    {
        Id = id;
        JsonElement? order = await core.GetAsync($"api/v1/client/orders/{id}");
        if (order is not JsonElement o || o.ValueKind != JsonValueKind.Object) return NotFound();
        OrderNumber = o.TryGetProperty("orderNumber", out JsonElement num) ? num.GetString() : null;
        CreatedAtUtc = o.TryGetProperty("createdAtUtc", out JsonElement ca) && ca.ValueKind == JsonValueKind.String && DateTimeOffset.TryParse(ca.GetString(), CultureInfo.InvariantCulture, DateTimeStyles.None, out DateTimeOffset d) ? d : null;
        if (o.TryGetProperty("customer", out JsonElement cust) && cust.ValueKind == JsonValueKind.Object)
            CustomerName = cust.TryGetProperty("displayName", out JsonElement dn) ? dn.GetString() : null;
        else
            CustomerName = User.Identity?.Name;
        if (o.TryGetProperty("items", out JsonElement items) && items.ValueKind == JsonValueKind.Array)
        {
            Items = items.EnumerateArray()
                .Where(x => !x.TryGetProperty("isActive", out JsonElement act) || act.ValueKind != JsonValueKind.False)
                .Select(x => new InvoiceItemRow(
                    x.TryGetProperty("productName", out JsonElement pn) ? pn.GetString() ?? "—" : "—",
                    x.TryGetProperty("variantSku", out JsonElement vs) ? vs.GetString() ?? "" : "",
                    x.TryGetProperty("quantity", out JsonElement q) && q.ValueKind == JsonValueKind.Number && q.TryGetDecimal(out decimal qd) ? qd : 0)).ToList();
        }

        JsonElement? pay = await core.GetAsync($"api/v1/client/orders/{id}/wallet-payment");
        // فاکتور رسمی (INV- با تفکیک تخفیف/مالیات/قیمت خطی) — در نبودش رسید ساده نمایش داده می‌شود
        string? username = User.FindFirstValue("barang:username");
        if (!string.IsNullOrWhiteSpace(username))
        {
            JsonElement? me = await core.GetAsync($"api/v1/client/customers/by-code/{Uri.EscapeDataString(username)}");
            if (me is JsonElement mm && mm.TryGetProperty("id", out JsonElement mid) && Guid.TryParse(mid.GetString(), out Guid customerId))
            {
                JsonElement? fiscal = await core.GetAsync($"api/v1/client/customers/{customerId}/orders/{id}/invoice");
                if (fiscal is JsonElement fi && fi.ValueKind == JsonValueKind.Object)
                {
                    InvoiceNumber = fi.TryGetProperty("invoiceNumber", out JsonElement invN) ? invN.GetString() : null;
                    CurrencyCode = fi.TryGetProperty("currencyCode", out JsonElement cur) ? cur.GetString() : null;
                    Subtotal = fi.TryGetProperty("subtotal", out JsonElement sub) && sub.ValueKind == JsonValueKind.Number && sub.TryGetDecimal(out decimal sv) ? sv : 0;
                    DiscountTotal = fi.TryGetProperty("discountTotal", out JsonElement dsc) && dsc.ValueKind == JsonValueKind.Number && dsc.TryGetDecimal(out decimal dv) ? dv : 0;
                    TaxTotal = fi.TryGetProperty("taxTotal", out JsonElement tx) && tx.ValueKind == JsonValueKind.Number && tx.TryGetDecimal(out decimal tv) ? tv : 0;
                    Total = fi.TryGetProperty("finalTotal", out JsonElement ft) && ft.ValueKind == JsonValueKind.Number && ft.TryGetDecimal(out decimal fv) ? fv : Total;
                    HasFiscalInvoice = true;
                    if (fi.TryGetProperty("items", out JsonElement fItems) && fItems.ValueKind == JsonValueKind.Array)
                    {
                        var rows = new List<InvoiceItemRow>();
                        foreach (JsonElement x in fItems.EnumerateArray())
                        {
                            rows.Add(new InvoiceItemRow(
                                x.TryGetProperty("productName", out JsonElement pn2) ? pn2.GetString() ?? "—" : "—",
                                x.TryGetProperty("variantSku", out JsonElement vs2) ? vs2.GetString() ?? "" : "",
                                x.TryGetProperty("quantity", out JsonElement q2) && q2.ValueKind == JsonValueKind.Number && q2.TryGetDecimal(out decimal qd2) ? qd2 : 0,
                                x.TryGetProperty("finalTotal", out JsonElement lft) && lft.ValueKind == JsonValueKind.Number && lft.TryGetDecimal(out decimal lv) ? lv : null));
                        }
                        Items = rows;
                    }
                }
            }
        }
        if (pay is JsonElement w && w.ValueKind == JsonValueKind.Object)
        {
            Total = w.TryGetProperty("total", out JsonElement t) && t.ValueKind == JsonValueKind.Number && t.TryGetDecimal(out decimal tt) ? tt : 0;
            FullyPaid = w.TryGetProperty("fullyPaid", out JsonElement fp) && fp.ValueKind == JsonValueKind.True;
        }
        return Page();
    }
}
