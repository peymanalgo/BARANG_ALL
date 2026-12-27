using System.Globalization;
using System.Text.Json;
using BARANG.B2C.Web.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;

namespace BARANG.B2C.Web.Pages.Account;

[Authorize(Policy = "LoggedIn")]
public sealed class OrderModel(CoreApiClient core, BARANG.B2C.Web.Services.CustomerContext customers) : PageModel
{
    private async Task<Guid> CurrentCustomerId()
    {
        var c = await customers.CurrentAsync();
        return c is { } cv && cv.TryGetProperty("id", out var cid) && Guid.TryParse(cid.GetString(), out var cg) ? cg : Guid.Empty;
    }
    public Guid Id { get; private set; }
    public string? OrderNumber { get; private set; }
    public string OrderStatus { get; private set; } = "";
    public DateTimeOffset? SubmittedAt { get; private set; }
    public DateOnly? OrderDate { get; private set; }
    public DateOnly? RequestedDelivery { get; private set; }
    public long Version { get; private set; }
    public OrderAddressRow? ShippingAddress { get; private set; }
    public IReadOnlyList<ItemRow> Items { get; private set; } = [];
    public IReadOnlyList<ShipmentRow> Shipments { get; private set; } = [];
    public IReadOnlyList<TimelineRow> Timeline { get; private set; } = [];
    public JsonElement? Quote { get; private set; }
    public int Stage { get; private set; } = 1; // 1=ثبت, 2=ارسال, 3=تحویل; 0=لغو
    public bool Found { get; private set; }
    public string? Error { get; private set; }
    [BindProperty] public string? CancelText { get; set; }
    [BindProperty] public string? CancelReason { get; set; }
    public IReadOnlyList<(string Code, string Name)> CancelReasons { get; private set; } = [];
    public WalletPaymentInfo? WalletPayment { get; private set; }
    public string? Paid { get; private set; }
    public string? PayError { get; private set; }
    public IReadOnlyList<object> PickerDesigns { get; private set; } = [];

    public sealed record WalletPaymentInfo(string? OrderNumber, string OrderStatus, string CurrencyCode, decimal Total, decimal Paid, decimal Remaining, decimal WalletBalance, bool FullyPaid);


    public async Task<IActionResult> OnPostPayWalletAsync(Guid id)
    {
        long version = 0;
        JsonElement? order = await core.GetAsync($"api/v1/client/orders/{id}");
        if (order is JsonElement o && o.TryGetProperty("version", out JsonElement v) && v.ValueKind == JsonValueKind.Number && v.TryGetInt64(out long n)) version = n;
        (bool ok, string? problem) = await core.PostRawAsync($"api/v1/client/orders/{id}/pay-with-wallet", new { version });
        return RedirectToPage(new { id, paid = ok ? "1" : null, payerror = ok ? null : (problem ?? "wallet-failed") });
    }

    private IActionResult? ReauthGuard()
    {
        if (!core.SawUnauthorized) return null;
        return RedirectToPage("/Account/Login", new { returnUrl = $"/account/orders/{Id}" });
    }

    public async Task<IActionResult> OnGetAsync(Guid id, string? error, string? paid, string? payerror, string? rr)
    {
        ViewData["CrSent"] = Request.Query["cr"].ToString()=="sent" ? "1" : "";
        ViewData["CrError"] = Request.Query["cr"].ToString() is { Length: > 0 } v && v != "sent" ? v : "";
        ViewData["RrSent"] = rr=="sent" ? "1" : "";
        ViewData["RrError"] = rr is { Length: > 0 } && rr != "sent" ? rr : "";
        Id = id;
        Error = error;
        Paid = paid;
        PayError = payerror;
        JsonElement? order = await core.GetAsync($"api/v1/client/orders/{id}");
        if (ReauthGuard() is { } r0) return r0;
        if (order is not JsonElement o || o.ValueKind != JsonValueKind.Object) return NotFound();
        Found = true;
        ParseOrder(o);
        // درخواست‌های مرجوعی قبلی این سفارش
        var rrList = await core.GetAsync($"api/v1/client/orders/{id}/return-requests?customerId=" + (await CurrentCustomerId()).ToString("N"));
        if (rrList is JsonElement rra && rra.ValueKind == JsonValueKind.Array)
        {
            ReturnRequestsList = rra.EnumerateArray().Select(x => (
                x.TryGetProperty("id", out var rid) && Guid.TryParse(rid.GetString(), out var rg) ? rg : Guid.Empty,
                x.TryGetProperty("status", out var st) ? st.GetString() ?? "" : "",
                x.TryGetProperty("decisionReason", out var dr) && dr.ValueKind == JsonValueKind.String ? dr.GetString() : null,
                x.TryGetProperty("productTitle", out var pt) ? pt.GetString() ?? "" : "",
                x.TryGetProperty("quantity", out var qt) && qt.ValueKind == JsonValueKind.Number ? qt.GetDecimal() : 0m)).ToList();
        }
        // گالری طرح/ماکاپ از endpoint کلاینت (توکن مشتری به endpoint کارمندی /orders/360 دسترسی ندارد)
        var g360 = await core.GetAsync($"api/v1/client/orders/{id}/designs");
        if (g360 is JsonElement g && g.ValueKind == JsonValueKind.Array)
        {
            var all = g.EnumerateArray().Select(x => new GalleryRow(
                x.TryGetProperty("sourceType", out var st) ? st.GetString() ?? "" : "",
                x.TryGetProperty("printPositionCode", out var pc) ? pc.GetString() : null,
                x.TryGetProperty("orderItemId", out var oi) ? oi.GetString() ?? "" : "",
                x.TryGetProperty("fileId", out var fi) && fi.TryGetGuid(out var fg) ? fg : Guid.Empty,
                x.TryGetProperty("fileVersionId", out var fv) && fv.ValueKind == JsonValueKind.String && Guid.TryParse(fv.GetString(), out var fvg) ? fvg : Guid.Empty,
                x.TryGetProperty("fileName", out var fn) ? fn.GetString() ?? "" : "",
                x.TryGetProperty("mediaType", out var mt) ? mt.GetString() ?? "" : ""
            )).ToList();
            DesignEntries = all.Where(x => x.SourceType != "Mockup").ToList();
            MockupEntries = all.Where(x => x.SourceType == "Mockup").ToList();
        }
        await LoadTrackingAsync();
        JsonElement? wp = await core.GetAsync($"api/v1/client/orders/{id}/wallet-payment");
        if (wp is JsonElement w && w.ValueKind == JsonValueKind.Object)
        {
            WalletPayment = new WalletPaymentInfo(
                w.TryGetProperty("orderNumber", out JsonElement won) ? won.GetString() : null,
                w.TryGetProperty("orderStatus", out JsonElement wst) ? wst.GetString() ?? "" : "",
                w.TryGetProperty("currencyCode", out JsonElement wcu) ? wcu.GetString() ?? "IRR" : "IRR",
                w.TryGetProperty("total", out JsonElement wto) && wto.ValueKind == JsonValueKind.Number && wto.TryGetDecimal(out decimal wtot) ? wtot : 0,
                w.TryGetProperty("paid", out JsonElement wpa) && wpa.ValueKind == JsonValueKind.Number && wpa.TryGetDecimal(out decimal wpd) ? wpd : 0,
                w.TryGetProperty("remaining", out JsonElement wre) && wre.ValueKind == JsonValueKind.Number && wre.TryGetDecimal(out decimal wre2) ? wre2 : 0,
                w.TryGetProperty("walletBalance", out JsonElement wba) && wba.ValueKind == JsonValueKind.Number && wba.TryGetDecimal(out decimal wbal) ? wbal : 0,
                w.TryGetProperty("fullyPaid", out JsonElement wfu) && wfu.ValueKind == JsonValueKind.True);
        }
        string brand = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName.ToLowerInvariant() switch { "en" => "Peyrang", "ar" => "بي‌رنگ", "es" => "Peyrang", _ => "پی‌رنگ" };
        ViewData["Title"] = $"{OrderNumber ?? "—"} · {brand}";
        return Page();
    }

    // درخواست تغییر سفارش از سمت مشتری — به کارتابل «درخواست‌های تغییر» بک‌آفیس می‌رود
    [BindProperty] public string? ChangeType { get; set; } = "SHIPPING_ADDRESS";
    [BindProperty] public string? ChangeReason { get; set; }
    [BindProperty] public string? ChangeRecipientName { get; set; }
    [BindProperty] public string? ChangeRecipientPhone { get; set; }
    [BindProperty] public string? ChangeAddressLine1 { get; set; }
    [BindProperty] public string? ChangeCity { get; set; }
    [BindProperty] public string? ChangeProvince { get; set; }
    [BindProperty] public string? ChangePostalCode { get; set; }
    [BindProperty] public string? ChangeDeliveryDate { get; set; }

    public async Task<IActionResult> OnPostChangeRequestAsync(Guid id)
    {
        string type = ChangeType is "REQUESTED_DELIVERY_DATE" ? "REQUESTED_DELIVERY_DATE" : "SHIPPING_ADDRESS";
        string changesJson = type == "REQUESTED_DELIVERY_DATE"
            ? System.Text.Json.JsonSerializer.Serialize(new { requestedDeliveryDate = ChangeDeliveryDate })
            : System.Text.Json.JsonSerializer.Serialize(new
            {
                recipientName = ChangeRecipientName ?? string.Empty,
                recipientPhone = ChangeRecipientPhone,
                countryCode = "IR",
                province = ChangeProvince,
                city = ChangeCity,
                addressLine1 = ChangeAddressLine1 ?? string.Empty,
                postalCode = ChangePostalCode
            });
        (bool ok, _, string? problem) = await core.PostRawWithBodyAsync($"api/v1/client/orders/{id}/change-requests",
            new { changeType = type, reason = string.IsNullOrWhiteSpace(ChangeReason) ? "درخواست تغییر از سمت مشتری" : ChangeReason.Trim(), requestedChangesJson = changesJson });
        return RedirectToPage(new { cr = ok ? "sent" : problem ?? "change-request-failed" });
    }

    [BindProperty] public Guid ReturnOrderItemId { get; set; }
    [BindProperty] public decimal ReturnQuantity { get; set; } = 1;
    [BindProperty] public string ReturnReasonCode { get; set; } = "";
    [BindProperty] public string? ReturnReasonText { get; set; }
    [BindProperty] public string ReturnKind { get; set; } = "Refund";
    [BindProperty] public bool RefundToSource { get; set; }

    // درخواست مرجوعی از سمت مشتری — سرور Core مالکیت سفارش، مهلت ۷ روزه از تحویل و سقف مقدار را کنترل می‌کند
    public async Task<IActionResult> OnPostReturnRequestAsync(Guid id)
    {
        var customerId = await CurrentCustomerId();
        if (customerId == Guid.Empty) return RedirectToPage(new { rr = "profile-required" });
        (bool ok, _, string? problem) = await core.PostRawWithBodyAsync($"api/v1/client/orders/{id}/return-requests",
            new { customerId, orderItemId = ReturnOrderItemId, quantity = ReturnQuantity, reasonCode = ReturnReasonCode, reasonText = ReturnReasonText ?? "", exchange = ReturnKind == "Exchange", refundToSource = ReturnKind == "Refund" && RefundToSource });
        return RedirectToPage(new { rr = ok ? "sent" : problem ?? "return-request-failed" });
    }

    public async Task<IActionResult> OnPostCancelAsync(Guid id)
    {
        long version = await CurrentVersionAsync(id);
        (bool ok, _, string? problem) = await core.PostRawWithBodyAsync($"api/v1/client/orders/{id}/cancel",
            new { reasonCode = string.IsNullOrWhiteSpace(CancelReason) ? "customer-change" : CancelReason.Trim(), reasonText = string.IsNullOrWhiteSpace(CancelText) ? null : CancelText.Trim(), version });
        return RedirectToPage(new { error = ok ? null : problem ?? "cancel-failed" });
    }

    private void ParseOrder(JsonElement o)
    {
        OrderNumber = o.TryGetProperty("orderNumber", out JsonElement num) ? num.GetString() : null;
        OrderStatus = o.TryGetProperty("status", out JsonElement st) ? st.GetString() ?? "" : "";
        Stage = OrderStatus switch
        {
            "Delivered" => 3,
            "Submitted" => 2,
            "Draft" => 1,
            _ => 1
        };
        Version = o.TryGetProperty("version", out JsonElement v) && v.ValueKind == JsonValueKind.Number && v.TryGetInt64(out long n) ? n : 0;
        OrderDate = ParseDateOnly(o.TryGetProperty("orderDate", out JsonElement od) ? od.GetString() : null);
        RequestedDelivery = ParseDateOnly(o.TryGetProperty("requestedDeliveryDate", out JsonElement rd) ? rd.GetString() : null);
        SubmittedAt = ParseDateTime(o.TryGetProperty("submittedAtUtc", out JsonElement sa) ? sa.GetString() : null);
        if (o.TryGetProperty("shippingAddress", out JsonElement ad) && ad.ValueKind == JsonValueKind.Object)
        {
            ShippingAddress = new OrderAddressRow(
                Prop(ad, "recipientName"),
                Prop(ad, "recipientMobile").Length > 0 ? Prop(ad, "recipientMobile") : Prop(ad, "recipientPhone"),
                string.Join("، ", new[] { Prop(ad, "province"), Prop(ad, "city"), Prop(ad, "district"), Prop(ad, "addressLine1"), Prop(ad, "addressLine2") }.Where(s => s.Length > 0)),
                Prop(ad, "postalCode"));
        }
        if (o.TryGetProperty("items", out JsonElement items) && items.ValueKind == JsonValueKind.Array)
        {
            Items = items.EnumerateArray().Where(x => !x.TryGetProperty("isActive", out JsonElement act) || act.ValueKind != JsonValueKind.False)
                .Select(x =>
                {
                    JsonElement snap = x.TryGetProperty("snapshot", out JsonElement sn) && sn.ValueKind == JsonValueKind.Object ? sn : default;
                    List<PrintOpRow> ops = [];
                    if (x.TryGetProperty("printOperations", out JsonElement pos) && pos.ValueKind == JsonValueKind.Array)
                    {
                        ops = pos.EnumerateArray()
                            .Where(p => !p.TryGetProperty("isActive", out JsonElement pact) || pact.ValueKind != JsonValueKind.False)
                            .Select(p => new PrintOpRow(
                                p.TryGetProperty("printPositionCode", out JsonElement pc) ? pc.GetString() ?? "" : "",
                                p.TryGetProperty("printMethodCode", out JsonElement pm) ? pm.GetString() : null,
                                p.TryGetProperty("width", out JsonElement w) && w.ValueKind == JsonValueKind.Number ? w.GetDecimal() : null,
                                p.TryGetProperty("height", out JsonElement h) && h.ValueKind == JsonValueKind.Number ? h.GetDecimal() : null,
                                p.TryGetProperty("notes", out JsonElement pn) ? pn.GetString() : null)).ToList();
                    }
                    return new ItemRow(
                        x.TryGetProperty("id", out JsonElement iid) ? iid.GetString() ?? "" : "",
                        x.TryGetProperty("lineNumber", out JsonElement ln) && ln.ValueKind == JsonValueKind.Number && ln.TryGetInt32(out int line) ? line : 0,
                        Prop(snap, "productName").Length > 0 ? Prop(snap, "productName") : Prop(snap, "productCode"),
                        Prop(snap, "variantDisplayName").Length > 0 ? Prop(snap, "variantDisplayName") : Prop(snap, "variantSku"),
                        Prop(snap, "sizeCode"), Prop(snap, "colorCode"), Prop(snap, "uomCode"),
                        x.TryGetProperty("quantity", out JsonElement q) && q.ValueKind == JsonValueKind.Number ? q.GetDecimal() : 0,
                        x.TryGetProperty("notes", out JsonElement no) ? no.GetString() : null,
                        ops);
                }).ToList();
        }
    }

    private async Task LoadTrackingAsync()
    {
        JsonElement? result = await core.GetAsync($"api/v1/client/orders/{Id}/tracking");
        if (result is JsonElement x && x.ValueKind == JsonValueKind.Object)
        {
            if (x.TryGetProperty("shipments", out JsonElement sh) && sh.ValueKind == JsonValueKind.Array)
            {
                Shipments = sh.EnumerateArray().Select(s => new ShipmentRow(
                    s.TryGetProperty("shipmentNumber", out JsonElement sn) ? sn.GetString() ?? "" : "",
                    s.TryGetProperty("carrierCode", out JsonElement cc) ? cc.GetString() ?? "" : "",
                    s.TryGetProperty("trackingCode", out JsonElement tc) ? tc.GetString() : null,
                    s.TryGetProperty("status", out JsonElement ss) ? ss.GetString() ?? "" : "",
                    ParseDateTime(s.TryGetProperty("shippedAtUtc", out JsonElement sd) ? sd.GetString() : null),
                    ParseDateTime(s.TryGetProperty("deliveredAtUtc", out JsonElement dd) ? dd.GetString() : null))).ToList();
            }
            if (x.TryGetProperty("events", out JsonElement ev) && ev.ValueKind == JsonValueKind.Array)
            {
                Timeline = ev.EnumerateArray().Select(e => new TimelineRow(
                    e.TryGetProperty("type", out JsonElement ty) ? ty.GetString() ?? "" : "",
                    ParseDateTime(e.TryGetProperty("occurredAtUtc", out JsonElement oa) ? oa.GetString() : null)))
                    .OrderByDescending(e => e.At).ToList();
            }
        }
        JsonElement? reasons = await core.GetAsync("api/v1/client/lookups/order.cancellation.reason/options?culture=" + CultureInfo.CurrentUICulture.TwoLetterISOLanguageName);
        if (reasons is JsonElement rr && rr.ValueKind == JsonValueKind.Array)
        {
            CancelReasons = rr.EnumerateArray().Select(x => (
                x.TryGetProperty("code", out JsonElement rc) ? rc.GetString() ?? "" : "",
                x.TryGetProperty("displayName", out JsonElement rn) ? (rn.GetString() ?? "") : "")).Where(x => x.Item1.Length > 0).ToList();
        }

        Quote = (await core.PostRawWithBodyAsync($"api/v1/client/orders/{Id}/pricing/preview", new { version = Version })).Value;
    }

    private async Task<long> CurrentVersionAsync(Guid orderId)
    {
        JsonElement? order = await core.GetAsync($"api/v1/client/orders/{orderId}");
        return order is JsonElement o && o.TryGetProperty("version", out JsonElement v) && v.ValueKind == JsonValueKind.Number && v.TryGetInt64(out long n) ? n : 0;
    }

    private static string Prop(JsonElement x, string name) => x.ValueKind == JsonValueKind.Object && x.TryGetProperty(name, out JsonElement p) && p.ValueKind == JsonValueKind.String ? p.GetString() ?? "" : "";
    private static DateOnly? ParseDateOnly(string? iso) => DateOnly.TryParse(iso, CultureInfo.InvariantCulture, DateTimeStyles.None, out DateOnly d) ? d : null;
    private static DateTimeOffset? ParseDateTime(string? iso) => DateTimeOffset.TryParse(iso, CultureInfo.InvariantCulture, DateTimeStyles.None, out DateTimeOffset d) ? d : null;

    // Jalali + Persian digits for fa, Gregorian otherwise (shared AppDate policy)
    public string DateText(DateTimeOffset? at) => at is DateTimeOffset d ? AppDate.FormatDateTime(d) : "—";
    public string DateText(DateOnly? d) => d is DateOnly v ? AppDate.Format(v) : "—";

    public sealed record OrderAddressRow(string RecipientName, string RecipientMobile, string Line, string PostalCode);
    public sealed record PrintOpRow(string Position, string? Method, decimal? Width, decimal? Height, string? Notes);
    public sealed record ItemRow(string Id, int Line, string Product, string Variant, string Size, string Color, string Uom, decimal Quantity, string? Notes, IReadOnlyList<PrintOpRow> PrintOperations);
    public sealed record ShipmentRow(string Number, string Carrier, string? TrackingCode, string Status, DateTimeOffset? ShippedAt, DateTimeOffset? DeliveredAt);
    public sealed record TimelineRow(string Type, DateTimeOffset? At);
    public sealed record GalleryRow(string SourceType, string? Position, string OrderItemId, Guid FileId, Guid FileVersionId, string FileName, string MediaType);

    public IReadOnlyList<GalleryRow> DesignEntries { get; private set; } = [];
    public IReadOnlyList<(Guid Id, string Status, string? DecisionReason, string ItemName, decimal Quantity)> ReturnRequestsList { get; private set; } = [];
    public IReadOnlyList<(string Code, string Name)> ReturnReasons { get; private set; } =
    [
        ("DAMAGED", "کالای آسیب‌دیده"), ("WRONG_ITEM", "کالای اشتباه"), ("QUALITY", "کیفیت نامطلوب"),
        ("INCOMPLETE", "ناقص/فاقد قطعه"), ("CUSTOMER_REMORSE", "انصراف مشتری"), ("LATE_DELIVERY", "تحویل دیرهنگام")
    ];
    public IReadOnlyList<GalleryRow> MockupEntries { get; private set; } = [];

    // پروکسی فایل طرح/ماکاپ — مشتری فقط به فایل‌های سفارش خودش دسترسی دارد
    public async Task<IActionResult> OnGetDesignFileAsync(Guid id, Guid fileVersionId, string? kind)
    {
        string path = kind == "thumb"
            ? $"api/v1/client/orders/{id}/designs/{fileVersionId}?kind=thumb"
            : $"api/v1/client/orders/{id}/designs/{fileVersionId}";
        var result = await core.GetFileAsync(path);
        if (result is null || result.Value.Content is null || result.Value.Content.Length == 0) return NotFound();
        return File(result.Value.Content, result.Value.ContentType, result.Value.FileName);
    }

    // پیش‌نمایش «طرح روی تیشرت» — سرور ترکیب عکس تی‌شرت هم‌رنگ + طرح را می‌سازد
    // و اگر کامپوزیت ذخیره‌شدهٔ ویزارد معتبر باشد همان را برمی‌گرداند
    public async Task<IActionResult> OnGetCompositeAsync(Guid id, Guid fileVersionId, string? kind)
    {
        string path = $"api/v1/client/orders/{id}/designs/{fileVersionId}/composite" + (string.IsNullOrWhiteSpace(kind) ? "" : $"?kind={kind}");
        var result = await core.GetFileAsync(path);
        if (result is null || result.Value.Content is null || result.Value.Content.Length == 0) return NotFound();
        return File(result.Value.Content, result.Value.ContentType, result.Value.FileName);
    }
}
