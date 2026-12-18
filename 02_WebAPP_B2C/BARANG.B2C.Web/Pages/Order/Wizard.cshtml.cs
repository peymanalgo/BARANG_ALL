using System.Text.Json;
using BARANG.B2C.Web.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;
using Microsoft.AspNetCore.Antiforgery;

namespace BARANG.B2C.Web.Pages.Order;

// ÙˆÛŒØ²Ø§Ø±Ø¯ Ø¬Ø¯ÛŒØ¯ Ø³ÙØ§Ø±Ø´ (Û´ ÙØ§Ø²) â€” Ø±Ø§Ø¨Ø· Ú©Ø§Ù…Ù„Ø§Ù‹ Ø³Ù…Øª Ú©Ù„Ø§ÛŒÙ†Øª Ø§Ø³Øª Ùˆ Ø§ÛŒÙ† PageModel
// ÙÙ‚Ø· Ù†Ù‚Ø´ BFF Ø¯Ø§Ø±Ø¯: Ø¯Ø§Ø¯Ù‡ Ùˆ Ù‚ÛŒÙ…Øª Ùˆ Ø³ÙØ§Ø±Ø´ Ù‡Ù…Ù‡ Ø§Ø² Core Ù…ÛŒâ€ŒØ¢ÛŒÙ†Ø¯ØŒ Ù‡ÛŒÚ† Ú†ÛŒØ² Ø§ÛŒÙ†Ø¬Ø§
// Ù‡Ø§Ø±Ø¯Ú©Ø¯ Ù†ÛŒØ³Øª. Ø´Ø±ÙˆØ¹ Ø·Ø±Ø§Ø­ÛŒ ÙÙ‚Ø· Ø¨Ø±Ø§ÛŒ Ù…Ø´ØªØ±ÛŒ ÙˆØ§Ø±Ø¯Ø´Ø¯Ù‡ Ù…Ù…Ú©Ù† Ø§Ø³ØªØ› Ø¯Ø± ØºÛŒØ± Ø§ÛŒÙ† ØµÙˆØ±Øª
// Ù‡Ù…Ø§Ù† Ø§ÙˆÙ„ Ø¨Ù‡ ÙˆØ±ÙˆØ¯/Ø«Ø¨Øªâ€ŒÙ†Ø§Ù… Ù‡Ø¯Ø§ÛŒØª Ù…ÛŒâ€ŒØ´ÙˆØ¯ (Ùˆ Ø¨Ø¹Ø¯ Ø§Ø² ÙˆØ±ÙˆØ¯ Ø¨Ù‡ Ù‡Ù…Ø§Ù† ÙˆÛŒØ²Ø§Ø±Ø¯ Ø¨Ø±Ù…ÛŒâ€ŒÚ¯Ø±Ø¯Ø¯).
public sealed class WizardModel(CoreApiClient core, CustomerContext customers, SiteContext site, Microsoft.AspNetCore.Hosting.IWebHostEnvironment env, IConfiguration configuration) : PageModel
{
    public Guid? EntryDesignId { get; private set; }
    public bool IsAuthenticated { get; private set; }
    // Ù…ØªÙ†â€ŒÙ‡Ø§ÛŒ Â«Ø¯Ø±Ú¯Ø§Ù‡ Ù†Ù…Ø§ÛŒØ´ÛŒ/Ù†Ø³Ø®Ù‡ ØªØ³ØªÛŒÂ» ÙÙ‚Ø· Ø¯Ø± Ù…Ø­ÛŒØ· ØªÙˆØ³Ø¹Ù‡ Ù†Ù…Ø§ÛŒØ´ Ø¯Ø§Ø¯Ù‡ Ù…ÛŒâ€ŒØ´ÙˆÙ†Ø¯ (Ù…Ù…ÛŒØ²ÛŒ UI/UX)
    public bool DemoGateway { get; private set; } = false;
    // ÙÛŒÚ†Ø±Ù‡Ø§ÛŒ store ÙˆÛŒØ²Ø§Ø±Ø¯ (Ø®Ø·Ø§ = Ø±ÙˆØ´Ù†Ø› fail-open) â€” Ø®Ø§Ù…ÙˆØ´ Ø¨ÙˆØ¯Ù† = Ø¯Ú©Ù…Ù‡/Ø¨Ø®Ø´ Ù…ØªÙ†Ø§Ø¸Ø± Ø±Ù†Ø¯Ø± Ù†Ù…ÛŒâ€ŒØ´ÙˆØ¯
    public bool UploadEnabled { get; private set; } = true;
    public bool TextEnabled { get; private set; } = true;
    public bool GiftEnabled { get; private set; } = true;
    public bool AiDesignEnabled { get; private set; } = true;

    public async Task<IActionResult> OnGetAsync(Guid? design)
    {
        EntryDesignId = design;
        IsAuthenticated = User.Identity?.IsAuthenticated == true;
        DemoGateway = env.IsDevelopment();
        Task<bool> uploadFlag = site.FeatureEnabledAsync("wizard.upload");
        Task<bool> textFlag = site.FeatureEnabledAsync("wizard.text");
        Task<bool> giftFlag = site.FeatureEnabledAsync("wizard.gift");
        Task<bool> aiFlag = site.FeatureEnabledAsync("ai.design");
        await Task.WhenAll(uploadFlag, textFlag, giftFlag, aiFlag);
        UploadEnabled = uploadFlag.Result;
        TextEnabled = textFlag.Result;
        GiftEnabled = giftFlag.Result;
        AiDesignEnabled = aiFlag.Result;
        if (!IsAuthenticated)
        {
            // Ú¯ÛŒØª ÙˆØ±ÙˆØ¯ Ø¯Ø± Ø´Ø±ÙˆØ¹ Ø·Ø±Ø§Ø­ÛŒ: Ø·Ø±Ø­ ÙˆØ±ÙˆØ¯ÛŒ Ø±Ø§ Ù‡Ù… Ø¯Ø± returnUrl Ù†Ú¯Ù‡ Ù…ÛŒâ€ŒØ¯Ø§Ø±ÛŒÙ…
            string url = "/order/wizard" + (design is Guid id ? "?design=" + id : "");
            return Redirect("/account/login?returnUrl=" + Uri.EscapeDataString(url));
        }
        return Page();
    }

    // â”€â”€ Ù¾ÛŒÚ©Ø±Ø¨Ù†Ø¯ÛŒ ÙˆÛŒØ²Ø§Ø±Ø¯: Ù…Ø­ØµÙˆÙ„Ø§Øª/Ù‚ÛŒÙ…Øª/Ø§Ù†Ø¯Ø§Ø²Ù‡ Ú†Ø§Ù¾/Ø¨Ø³ØªÙ‡â€ŒØ¨Ù†Ø¯ÛŒ Ø§Ø² Core â”€â”€
    public async Task<IActionResult> OnGetConfigAsync()
    {
        JsonElement? config = await core.GetAsync($"api/v1/public/wizard/config?culture={Culture()}");
        return new JsonResult(config);
    }

    // â”€â”€ Ø¬Ø³ØªØ¬ÙˆÛŒ Ù…ÙÙ‡ÙˆÙ…ÛŒ Ø·Ø±Ø­â€ŒÙ‡Ø§ (Ø¨Ø¯ÙˆÙ† Ø¹Ø¨Ø§Ø±Øª: Ø¬Ø¯ÛŒØ¯ØªØ±ÛŒÙ†â€ŒÙ‡Ø§ÛŒ Ú©Ø§ØªØ§Ù„ÙˆÚ¯ Ø¹Ù…ÙˆÙ…ÛŒ) â”€â”€
    public async Task<IActionResult> OnGetConceptAsync(string q, int limit = 24)
    {
        int size = Math.Clamp(limit, 1, 60);
        string term = (q ?? "").Trim();
        if (term.Length == 0)
        {
            JsonElement? page = await core.GetAsync($"api/v1/public/catalog?page=1&pageSize={size}&culture={Culture()}");
            if (page is JsonElement p && p.ValueKind == JsonValueKind.Object && p.TryGetProperty("items", out JsonElement items) && items.ValueKind == JsonValueKind.Array)
                return new JsonResult(items);
            return new JsonResult(Array.Empty<object>());
        }
        JsonElement? result = await core.GetAsync($"api/v1/public/catalog/concept-search?q={Uri.EscapeDataString(term)}&limit={size}&culture={Culture()}");
        return new JsonResult(result);
    }

    // â”€â”€ Ø¬Ø²Ø¦ÛŒØ§Øª ÛŒÚ© Ø·Ø±Ø­ (ÙˆØ±ÙˆØ¯ Ø§Ø² ØµÙØ­Ù‡ Ù†Ù…Ø§ÛŒØ´ Ø·Ø±Ø­) â”€â”€
    public async Task<IActionResult> OnGetDesignAsync(Guid id)
    {
        JsonElement? result = await core.GetAsync($"api/v1/public/catalog/{id}?culture={Culture()}");
        return new JsonResult(result);
    }

    // â”€â”€ Ù¾ÛŒØ´â€ŒÙØ§Ú©ØªÙˆØ± Ù„Ø­Ø¸Ù‡â€ŒØ§ÛŒ (Ø³Ù…Øª Ø³Ø±ÙˆØ± Ù…Ø­Ø§Ø³Ø¨Ù‡ Ù…ÛŒâ€ŒØ´ÙˆØ¯) â”€â”€
    [IgnoreAntiforgeryToken]
    public async Task<IActionResult> OnPostQuoteAsync([FromBody] JsonElement body)
    {
        (bool ok, JsonElement? value, string? problem) = await core.PostRawWithBodyAsync("api/v1/public/wizard/quote", body);
        return new JsonResult(new { ok, quote = value, problem });
    }

    // â”€â”€ Ø¢Ø¯Ø±Ø³â€ŒÙ‡Ø§ÛŒ Ù…Ø´ØªØ±ÛŒ Ø¨Ø±Ø§ÛŒ ÙØ§Ø² Û² â”€â”€
    public async Task<IActionResult> OnGetAddressesAsync()
    {
        JsonElement? customer = await customers.CurrentAsync();
        if (customer is not JsonElement c || !c.TryGetProperty("id", out JsonElement cid))
            return new JsonResult(new { ok = false, problem = "auth" });
        JsonElement? addresses = await core.GetAsync($"api/v1/client/customers/{cid.GetString()}/addresses");
        if (addresses is not JsonElement list || list.ValueKind != JsonValueKind.Array)
            return new JsonResult(new { ok = false, problem = "unavailable" });
        var rows = list.EnumerateArray().Where(x => !x.TryGetProperty("isActive", out JsonElement act) || act.ValueKind != JsonValueKind.False).Select(x => new
        {
            id = Text(x, "id"),
            title = Text(x, "title"),
            line = string.Join("ØŒ ", new[] { Text(x, "province"), Text(x, "city"), Text(x, "district"), Text(x, "addressLine1"), Text(x, "addressLine2"), Text(x, "postalCode") }.Where(s => s.Length > 0)),
            isDefault = x.TryGetProperty("isDefault", out JsonElement d) && d.ValueKind == JsonValueKind.True,
        }).ToList();
        return new JsonResult(new { ok = true, addresses = rows });
    }

    // â”€â”€ Ù…ÙˆØ¬ÙˆØ¯ÛŒ Ú©ÛŒÙ Ù¾ÙˆÙ„ Ø¨Ø±Ø§ÛŒ ÙØ§Ø² Û´ â”€â”€
    // کاتالوگ خدمات جانبی فعال (تاریف‌های AdditionalService شرکت عمومی)
    public async Task<IActionResult> OnGetServicesAsync()
    {
        if (await customers.CurrentAsync() is not JsonElement cust)
            return new JsonResult(new { ok = false, problem = "auth" });
        JsonElement? catalog = await core.GetAsync("api/v1/client/service-catalog");
        return new JsonResult(new
        {
            ok = catalog is JsonElement w && w.ValueKind == JsonValueKind.Array,
            services = catalog is JsonElement arr && arr.ValueKind == JsonValueKind.Array
                ? arr.EnumerateArray().Select(x => new
                {
                    serviceCode = x.TryGetProperty("serviceCode", out JsonElement sc) ? sc.GetString() : null,
                    amount = x.TryGetProperty("amount", out JsonElement am) && am.ValueKind == JsonValueKind.Number ? am.GetDecimal() : 0m,
                    currencyCode = x.TryGetProperty("currencyCode", out JsonElement cc) ? cc.GetString() : null,
                }).ToList()
                : null,
        });
    }

    public async Task<IActionResult> OnGetWalletAsync()
    {
        JsonElement? customer = await customers.CurrentAsync();
        if (customer is not JsonElement c || !c.TryGetProperty("id", out JsonElement cid))
            return new JsonResult(new { ok = false, problem = "auth" });
        JsonElement? wallet = await core.GetAsync($"api/v1/client/customers/{cid.GetString()}/wallet");
        return new JsonResult(new
        {
            ok = wallet is JsonElement w && w.ValueKind == JsonValueKind.Object,
            balance = wallet is JsonElement wb && wb.TryGetProperty("balance", out JsonElement b) && b.ValueKind == JsonValueKind.Number && b.TryGetDecimal(out decimal amount) ? amount : 0m,
        });
    }

    // â”€â”€ Ø³Ø§Ø®Øª Ø³ÙØ§Ø±Ø´ (ÙØ§Ø² Û³): Ù¾ÛŒØ´â€ŒÙ†Ù…Ø§ÛŒØ´ Ù‚ÛŒÙ…Øª Ù‚Ø·Ø¹ÛŒ Ø³Ù…Øª Ø³Ø±ÙˆØ± â”€â”€
    [IgnoreAntiforgeryToken]
    public async Task<IActionResult> OnPostCheckoutAsync()
    {
        JsonElement? customer = await customers.CurrentAsync();
        if (customer is not JsonElement c || !c.TryGetProperty("id", out JsonElement cid))
            return new JsonResult(new { ok = false, problem = "auth" });
        string customerId = cid.GetString() ?? "";

        JsonElement state;
        try
        {
            if (Request.HasFormContentType)
            {
                // Ø­Ø§Ù„Øª multipart: ÙØ§ÛŒÙ„ Ø·Ø±Ø­ Ø´Ø®ØµÛŒ + state Ø¨Ù‡â€ŒØµÙˆØ±Øª ÙÛŒÙ„Ø¯ Ù…ØªÙ†ÛŒ
                state = JsonDocument.Parse(Request.Form["state"].ToString()).RootElement;
            }
            else
            {
                using StreamReader reader = new(Request.Body);
                state = JsonDocument.Parse(await reader.ReadToEndAsync()).RootElement;
            }
        }
        catch (JsonException) { return new JsonResult(new { ok = false, problem = "invalid" }); }

        if (core.SawUnauthorized) return new JsonResult(new { ok = false, problem = "auth" });

        // Ø³ÙØ§Ø±Ø´ Ù‚Ø¨Ù„ÛŒ Ø¯ÛŒÚ¯Ø± Ú©Ù†Ø³Ù„ Ù†Ù…ÛŒâ€ŒØ´ÙˆØ¯: Ù‡Ø± checkout ÛŒÚ© Ù‚Ù„Ù… Ø³Ø¨Ø¯ Ø®Ø±ÛŒØ¯ (Draft) Ø§Ø³Øª
        // Ùˆ Ú©Ø§Ø±Ø¨Ø± Ù…ÛŒâ€ŒØªÙˆØ§Ù†Ø¯ Ú†Ù†Ø¯ Ù¾ÛŒØ´â€ŒÙ†ÙˆÛŒØ³ Ø¬Ù…Ø¹ Ú©Ù†Ø¯ Ùˆ Ø¯Ø± /cart ÛŒÚ©Ø¬Ø§ Ù¾Ø±Ø¯Ø§Ø®Øª Ú©Ù†Ø¯.

        string mode = Text(state, "mode");
        Guid variantId = Guid.TryParse(Text(state, "productVariantId"), out Guid v) ? v : Guid.Empty;
        string printSize = Text(state, "printSizeCode");
        string position = Text(state, "printPosition");
        int quantity = state.TryGetProperty("quantity", out JsonElement q) && q.ValueKind == JsonValueKind.Number && q.TryGetInt32(out int n) && n > 0 ? Math.Min(n, 9999) : 1;
        if (variantId == Guid.Empty || printSize.Length == 0) return new JsonResult(new { ok = false, problem = "invalid" });

        // Û±) ÙØ§ÛŒÙ„ Ø·Ø±Ø­ Ø´Ø®ØµÛŒ (Ø§Ú¯Ø± Ù…Ø³ÛŒØ± Ø¢Ù¾Ù„ÙˆØ¯ Ø§Ø³Øª) â€” Ù¾ÛŒØ´ Ø§Ø² Ù‡Ø± Ú†ÛŒØ² Ø¢Ù¾Ù„ÙˆØ¯ Ù…ÛŒâ€ŒØ´ÙˆØ¯
        string? fileVersionId = null;
        if (Request.HasFormContentType)
        {
            IFormFile? file = Request.Form.Files.GetFiles("file").FirstOrDefault();
            if (file is { Length: > 0 })
            {
                (bool upOk, JsonElement? up, string? upProblem) = await core.PostMultipartAsync(
                    "api/v1/client/files/upload", file.FileName, file.ContentType, file.OpenReadStream(), file.Length, $"wizard-{Guid.NewGuid():N}");
                if (upOk && up is JsonElement uv && uv.TryGetProperty("fileVersionId", out JsonElement fvid)) fileVersionId = fvid.GetString();
                else return new JsonResult(new { ok = false, problem = upProblem ?? "upload-failed" });
            }
            else return new JsonResult(new { ok = false, problem = "file-required" });
        }

        // Û±.Û±) Ù…Ø§Ú©Ø§Ù¾ ØªÛŒØ´Ø±Øª (Ù¾ÛŒØ´â€ŒÙ†Ù…Ø§ÛŒØ´ Ø·Ø±Ø­ Ø±ÙˆÛŒ Ù¾Ø§Ø±Ú†Ù‡ + Ù…Ø­Ù„ Ú†Ø§Ù¾) â€” Ø¯Ø± ÛŒØ§Ø¯Ø¯Ø§Ø´Øª Ù‚Ù„Ù… Ø«Ø¨Øª Ù…ÛŒâ€ŒØ´ÙˆØ¯
        // ØªØ§ Ø¯Ø± Ù‡Ù…Ù‡ Ú©Ø§Ø±ØªØ§Ø¨Ù„â€ŒÙ‡Ø§ÛŒ ERP Ø¹Ù„Ø§ÙˆÙ‡ Ø¨Ø± ÙØ§ÛŒÙ„ Ú†Ø§Ù¾ØŒ Ø®ÙˆØ¯Ù ØªÛŒØ´Ø±Øª Ùˆ Ù…Ø­Ù„ Ù‚Ø±Ø§Ø±Ú¯ÛŒØ±ÛŒ Ù‡Ù… Ø¯ÛŒØ¯Ù‡ Ø´ÙˆØ¯.
        string? mockupVersionId = null;
        if (Request.HasFormContentType)
        {
            IFormFile? mockup = Request.Form.Files.GetFiles("filePreview").FirstOrDefault();
            if (mockup is { Length: > 0 })
            {
                (bool mpOk, JsonElement? mp, string? _) = await core.PostMultipartAsync(
                    "api/v1/client/files/upload", mockup.FileName, mockup.ContentType, mockup.OpenReadStream(), mockup.Length, $"mockup-{Guid.NewGuid():N}");
                if (mpOk && mp is JsonElement mv && mv.TryGetProperty("fileVersionId", out JsonElement mvid)) mockupVersionId = mvid.GetString();
                // Ù…Ø§Ú©Ø§Ù¾ Ø§Ø®ØªÛŒØ§Ø±ÛŒ Ø§Ø³Øª â€” Ø®Ø·Ø§ Ù…Ø³ÛŒØ± Ø±Ø§ Ù‚Ø·Ø¹ Ù†Ù…ÛŒâ€ŒÚ©Ù†Ø¯
            }
        }

        // Û²) Ø·Ø±Ø­ Ø¨Ø§Ù†Ú©ÛŒ â†’ Ù†Ø³Ø®Ù‡ ÙØ¹Ù„ÛŒ Ø·Ø±Ø­ Ø¨Ø±Ø§ÛŒ Ø¹Ù…Ù„ÛŒØ§Øª Ú†Ø§Ù¾
        Guid? artworkVersionId = null;
        string designCode = Text(state, "designCode");
        if (mode == "bank" && Guid.TryParse(Text(state, "designId"), out Guid designId))
        {
            JsonElement? design = await core.GetAsync($"api/v1/public/catalog/{designId}");
            if (design is JsonElement d && d.TryGetProperty("artworkVersionId", out JsonElement av) && Guid.TryParse(av.GetString(), out Guid a)) artworkVersionId = a;
        }

        // Û³) Ø¢Ø¯Ø±Ø³ Ø§Ø±Ø³Ø§Ù„ (Ø§Ù†ØªØ®Ø§Ø¨ÛŒ ÛŒØ§ Ø¬Ø¯ÛŒØ¯) + Ù…Ø´Ø®ØµØ§Øª Ú¯ÛŒØ±Ù†Ø¯Ù‡ Ù‡Ø¯ÛŒÙ‡
        JsonElement? addresses = await core.GetAsync($"api/v1/client/customers/{customerId}/addresses");
        JsonElement? selected = null;
        bool isNewAddress = state.TryGetProperty("newAddress", out JsonElement na) && na.ValueKind == JsonValueKind.Object;
        if (isNewAddress)
        {
            string line = Text(na, "addressLine1");
            string city = Text(na, "city");
            string fullLine = city.Length > 0 ? city + "ØŒ " + line : line;
            (bool created, JsonElement? made, string? createProblem) = await core.PostRawWithBodyAsync($"api/v1/client/customers/{customerId}/addresses", new
            {
                addressTypeCode = "shipping",
                title = Text(na, "title") is { Length: > 0 } t ? t : (city.Length > 0 ? city : "Ù†Ø´Ø§Ù†ÛŒ ÙˆÛŒØ²Ø§Ø±Ø¯"),
                countryCode = "IR",
                cityCode = (string?)null,
                addressLine1 = fullLine,
                postalCode = Text(na, "postalCode"),
                isDefault = false,
                displayOrder = 1,
                version = 0,
            });
            if (created) addresses = await core.GetAsync($"api/v1/client/customers/{customerId}/addresses");
            else return new JsonResult(new { ok = false, problem = createProblem ?? "address-failed" });
        }
        if (addresses is JsonElement list2 && list2.ValueKind == JsonValueKind.Array)
        {
            string? wantedId = Text(state, "addressId");
            List<JsonElement> active = list2.EnumerateArray()
                .Where(x => !x.TryGetProperty("isActive", out JsonElement act) || act.ValueKind != JsonValueKind.False)
                .ToList();
            JsonElement match = isNewAddress
                ? active.FirstOrDefault(x => x.TryGetProperty("addressLine1", out JsonElement l1) && Text(na, "addressLine1").Length > 0 && (l1.GetString() ?? "").Contains(Text(na, "addressLine1")))
                : active.FirstOrDefault(x => x.TryGetProperty("id", out JsonElement xid) && xid.GetString() == wantedId);
            if (match.ValueKind == JsonValueKind.Object) selected = match;
            if (selected is null)
            {
                JsonElement fallback = active.FirstOrDefault(x => x.TryGetProperty("isDefault", out JsonElement df) && df.ValueKind == JsonValueKind.True);
                if (fallback.ValueKind == JsonValueKind.Object) selected = fallback;
            }
        }
        if (selected is null && !isNewAddress)
            return new JsonResult(new { ok = false, problem = "address-required" });
        // Ù…ÙˆØªÙˆØ± Ø³ÙØ§Ø±Ø´ Â«Ù†Ø§Ù… Ú¯ÛŒØ±Ù†Ø¯Ù‡Â» Ø±Ø§ Ø§Ø¬Ø¨Ø§Ø±ÛŒ Ù…ÛŒâ€ŒÚ©Ù†Ø¯Ø› Ø§Ø² Ù…Ø´Ø®ØµØ§Øª Ù…Ø´ØªØ±ÛŒ ØªÚ©Ù…ÛŒÙ„ Ù…ÛŒâ€ŒØ´ÙˆØ¯
        string customerName = string.Join(" ", new[] { Text(c, "firstName"), Text(c, "lastName") }.Where(x => x.Length > 0));
        if (customerName.Length == 0) customerName = User.Identity?.Name ?? "Ù…Ø´ØªØ±ÛŒ";
        string RecipientOf(JsonElement a) => Text(a, "recipientName") is { Length: > 0 } rn ? rn : customerName;
        string baseAddressLine = selected is JsonElement s ? Text(s, "addressLine1") : Text(na, "addressLine1");
        string? baseCity = selected is JsonElement s2 ? NullIfEmpty(Text(s2, "cityCode")) : NullIfEmpty(Text(na, "city"));
        string? basePostal = selected is JsonElement s3 ? NullIfEmpty(Text(s3, "postalCode")) : NullIfEmpty(Text(na, "postalCode"));
        string baseRecipient = selected is JsonElement s4 ? RecipientOf(s4) : customerName;
        string basePhone = selected is JsonElement s5 ? Text(s5, "recipientMobile") : "";
        object? shippingAddress = selected is JsonElement sv ? new
        {
            addressTypeCode = "shipping",
            title = Text(sv, "title"),
            countryCode = Text(sv, "countryCode") is { Length: > 0 } cc ? cc : "IR",
            provinceCode = Text(sv, "provinceCode"),
            cityCode = Text(sv, "cityCode"),
            district = Text(sv, "district"),
            addressLine1 = Text(sv, "addressLine1"),
            addressLine2 = Text(sv, "addressLine2"),
            postalCode = Text(sv, "postalCode"),
            recipientName = RecipientOf(sv),
            recipientMobile = Text(sv, "recipientMobile"),
            isDefault = false,
            displayOrder = 1,
            version = 0,
        } : new
        {
            addressTypeCode = "shipping",
            title = "Ù†Ø´Ø§Ù†ÛŒ ÙˆÛŒØ²Ø§Ø±Ø¯",
            countryCode = "IR",
            provinceCode = (string?)null,
            cityCode = baseCity,
            district = (string?)null,
            addressLine1 = Text(na, "addressLine1"),
            addressLine2 = (string?)null,
            postalCode = basePostal,
            recipientName = customerName,
            recipientMobile = basePhone,
            isDefault = false,
            displayOrder = 1,
            version = 0,
        };

        // Ú¯ÛŒØ±Ù†Ø¯Ù‡ Ù‡Ø¯ÛŒÙ‡: Ù†Ø§Ù…/Ø´Ù…Ø§Ø±Ù‡/Ù†Ø´Ø§Ù†ÛŒ Ø¬Ø§ÛŒÚ¯Ø²ÛŒÙ† Ø§Ø±Ø³Ø§Ù„ Ùˆ Ù¾ÛŒØ§Ù… Ø±ÙˆÛŒ Ú©Ø§Ø±Øª Ù‡Ø¯ÛŒÙ‡ â†’ ÛŒØ§Ø¯Ø¯Ø§Ø´Øª Ø³ÙØ§Ø±Ø´
        // ÙÛŒÚ†Ø± Â«Ø¨Ø³ØªÙ‡ Ù‡Ø¯ÛŒÙ‡Â» Ø®Ø§Ù…ÙˆØ´ Ø¨Ø§Ø´Ø¯ â†’ gift Ø§Ø² state Ø¨ÛŒâ€ŒØ§Ø«Ø± Ù…ÛŒâ€ŒØ´ÙˆØ¯ (BFF strip)
        bool giftEnabled = await site.FeatureEnabledAsync("wizard.gift");
        List<string> noteParts = [];
        if (giftEnabled && state.TryGetProperty("gift", out JsonElement gift) && gift.ValueKind == JsonValueKind.Object && Text(gift, "name").Length > 0)
        {
            string giftAddress = Text(gift, "address");
            shippingAddress = new
            {
                addressTypeCode = "shipping",
                title = "Ù‡Ø¯ÛŒÙ‡",
                countryCode = "IR",
                provinceCode = (string?)null,
                cityCode = baseCity,
                district = (string?)null,
                addressLine1 = giftAddress.Length > 0 ? giftAddress : baseAddressLine,
                addressLine2 = (string?)null,
                postalCode = basePostal,
                recipientName = Text(gift, "name"),
                recipientMobile = Text(gift, "phone"),
                isDefault = false,
                displayOrder = 1,
                version = 0,
            };
            noteParts.Add($"Ø§Ø±Ø³Ø§Ù„ Ø¨Ø±Ø§ÛŒ Ø¯ÛŒÚ¯Ø±Ø§Ù†: {Text(gift, "name")}");
            if (Text(gift, "message").Length > 0) noteParts.Add($"Ù¾ÛŒØ§Ù… Ú©Ø§Ø±Øª Ù‡Ø¯ÛŒÙ‡: {Text(gift, "message")}");
        }
        // Ù†Ø§Ù… Ù†Ù…Ø§ÛŒØ´ÛŒ Ø·Ø±Ø­ (Ù†Ù‡ Ú©Ø¯ ÙÙ†ÛŒ) â€” Ú©Ø¯ ABFA-... Ù‡Ø±Ú¯Ø² Ø¨Ù‡ Ù…Ø´ØªØ±ÛŒ Ù†Ù…Ø§ÛŒØ´ Ø¯Ø§Ø¯Ù‡ Ù†Ù…ÛŒâ€ŒØ´ÙˆØ¯
        string designTitle = Text(state, "designTitle");
        if (designTitle.Length > 0) noteParts.Add($"Ø·Ø±Ø­: {designTitle}");
        else if (designCode.Length > 0) noteParts.Add($"Ø·Ø±Ø­: {Text(state, "designShortTitle")}");
        if (Text(state, "shirtColorName").Length > 0) noteParts.Add($"Ø±Ù†Ú¯ ØªÛŒØ´Ø±Øª: {Text(state, "shirtColorName")}");
        if (!string.IsNullOrEmpty(mockupVersionId)) noteParts.Add($"mockup-fv:{mockupVersionId}");
        noteParts.Add("mockup-pos:" + position);
        if ((Text(state, "quantity") is { Length: > 0 } qTxt) && qTxt != "1") noteParts.Add($"ØªØ¹Ø¯Ø§Ø¯: {qTxt}");
        if (mode == "text")
        {
            noteParts.Add($"Ù…ØªÙ† Ø·Ø±Ø­: {Text(state, "text")}");
            noteParts.Add($"ÙÙˆÙ†Øª {Text(state, "font")} Â· Ø§Ù†Ø¯Ø§Ø²Ù‡ {Text(state, "textSize")}% Â· Ø±Ù†Ú¯ {Text(state, "textColor")}");
        }

        // Û´) Ø´Ø¹Ø¨Ù‡ Ø§Ø¬Ø±Ø§ (Ø§ÙˆÙ„ÛŒÙ† Ø´Ø¹Ø¨Ù‡ ÙØ¹Ø§Ù„)
        JsonElement? branches = await core.GetAsync("api/v1/client/branches");
        Guid branchId = Guid.Empty;
        if (branches is JsonElement br && br.ValueKind == JsonValueKind.Array)
        {
            foreach (JsonElement b in br.EnumerateArray())
            {
                if (b.TryGetProperty("id", out JsonElement bid) && Guid.TryParse(bid.GetString(), out Guid bg)) { branchId = bg; break; }
            }
        }

        // Ûµ) Ø³ÙØ§Ø±Ø´ Ù¾ÛŒØ´â€ŒÙ†ÙˆÛŒØ³ + Ù‚Ù„Ù… + Ø¹Ù…Ù„ÛŒØ§Øª Ú†Ø§Ù¾
        string idem = Guid.NewGuid().ToString("N");
        (bool draftOk, JsonElement? draft, string? draftProblem) = await core.PostRawWithBodyAsync("api/v1/client/orders/drafts", new
        {
            branchId,
            customerId,
            source = "Web",
            orderDate = DateTimeOffset.UtcNow.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture),
            shippingAddress,
        }, idem);
        if (!draftOk || draft is not JsonElement d2 || !d2.TryGetProperty("id", out JsonElement oid))
            return new JsonResult(new { ok = false, problem = draftProblem ?? "draft-failed" });
        Guid orderId = oid.GetGuid();
        long version = await VersionAsync(orderId);

        (bool itemOk, JsonElement? item, string? itemProblem) = await core.PostRawWithBodyAsync($"api/v1/client/orders/{orderId}/items", new
        {
            productId = Text(state, "productId") is { Length: > 0 } pid && Guid.TryParse(pid, out Guid p) ? (Guid?)p : null,
            productVariantId = variantId,
            quantity,
            notes = string.Join(" | ", noteParts),
            version,
        }, idem);
        if (!itemOk) { await CancelAsync(orderId); return new JsonResult(new { ok = false, problem = itemProblem ?? "item-failed" }); }
        Guid itemId = item is JsonElement it && it.TryGetProperty("id", out JsonElement iid) ? iid.GetGuid() : Guid.Empty;
        version = await VersionAsync(orderId);

        decimal width = PrintSizeCm(printSize, out decimal height);
        if (string.Equals(Text(state, "printOrientation"), "landscape", StringComparison.OrdinalIgnoreCase)) (width, height) = (height, width);
        (bool printOk, JsonElement? _, string? printProblem) = await core.PostRawWithBodyAsync($"api/v1/client/orders/{orderId}/items/{itemId}/print-operations", new
        {
            sequence = 1,
            printPositionCode = position,
            printMethodCode = printSize,
            width,
            height,
            artworkVersionId,
            fileVersionId,
            notes = $"Ø§Ù†Ø¯Ø§Ø²Ù‡ Ú†Ø§Ù¾ {printSize} Â· {Text(state, "printSizeName")}",
            version,
        });
        if (!printOk) { await CancelAsync(orderId); return new JsonResult(new { ok = false, problem = printProblem ?? "print-failed" }); }
        version = await VersionAsync(orderId);

        // Û¶) Ù¾Ø±ÙˆÙØ§ÛŒÙ„ Ú©Ø³Ø¨â€ŒÙˆÚ©Ø§Ø±ÛŒ Ø³ÙØ§Ø±Ø´: Ù†ÙˆØ¹ Ø¨Ø³ØªÙ‡â€ŒØ¨Ù†Ø¯ÛŒ + ÛŒØ§Ø¯Ø¯Ø§Ø´Øªâ€ŒÙ‡Ø§
        await core.PutRawAsync($"api/v1/client/orders/{orderId}/business-profile", new
        {
            shippingMethodCode = (string?)null,
            packagingTypeCode = Text(state, "packagingTypeCode") is { Length: > 0 } pk ? pk : null,
            includeInvoiceInPackage = false,
            orderTypeCode = (string?)null,
            notes = string.Join(" | ", noteParts),
            version,
        });

        // Û·) Ù‚ÛŒÙ…Øªâ€ŒÚ¯Ø°Ø§Ø±ÛŒ Ø³Ø±ÙˆØ± (Ù‡Ù…Ø§Ù† Ø¹Ø¯Ø¯ÛŒ Ú©Ù‡ Ø¯Ø± Ù¾Ø±Ø¯Ø§Ø®Øª Ù‚Ø·Ø¹ÛŒ Ù…ÛŒâ€ŒØ´ÙˆØ¯)
        version = await VersionAsync(orderId);
        (bool priceOk, JsonElement? pricing, string? priceProblem) = await core.PostRawWithBodyAsync($"api/v1/client/orders/{orderId}/pricing/preview", new { version });
        if (!priceOk) { await CancelAsync(orderId); return new JsonResult(new { ok = false, problem = priceProblem ?? "pricing-failed" }); }

        return new JsonResult(new { ok = true, orderId, pricing, designCode });
    }

    // â”€â”€ Ø·Ø±Ø§Ø­ÛŒ Ø¨Ø§ Ù‡ÙˆØ´ Ù…ØµÙ†ÙˆØ¹ÛŒ: Ù¾Ø±Ø§Ù…Ù¾Øª Ù…Ø´ØªØ±ÛŒ â†’ ØªØµÙˆÛŒØ± (Ø³Ù‡Ù…ÛŒÙ‡ Ûµ Ù¾Ø±Ø§Ù…Ù¾Øª/Û²Û´Ø³Ø§Ø¹Øª Ø¯Ø± Core Ú©Ù†ØªØ±Ù„ Ù…ÛŒâ€ŒØ´ÙˆØ¯) â”€â”€
    [IgnoreAntiforgeryToken]
    public async Task<IActionResult> OnPostAiDesignAsync([FromBody] JsonElement body)
    {
        string prompt = Text(body, "prompt").Trim();
        if (prompt.Length == 0) return new JsonResult(new { ok = false, problem = "prompt-required" });
        if (core.SawUnauthorized) return new JsonResult(new { ok = false, problem = "auth" });
        (bool ok, JsonElement? value, string? problem) = await core.PostRawWithBodyAsync("api/v1/client/ai/design", new
        {
            prompt,
            culture = System.Globalization.CultureInfo.CurrentUICulture.TwoLetterISOLanguageName,
        });
        if (ok && value is JsonElement reply)
        {
            // Ù‚Ø±Ø§Ø±Ø¯Ø§Ø¯ Core: {ok, quotaExceeded, imageUrl, quotaUsed, quotaLimit, remaining, message, error}
            return new JsonResult(reply);
        }
        if (core.SawUnauthorized) return new JsonResult(new { ok = false, problem = "auth" });
        // Ø®Ø·Ø§ÛŒ HTTP Ø®Ø§Ù… Core (403 Ø¯Ø³ØªØ±Ø³ÛŒ/400 Ø§Ø¹ØªØ¨Ø§Ø±Ø³Ù†Ø¬ÛŒ) â€” Ù¾ÛŒØ§Ù… Ú†Ù‡Ø§Ø±Ø²Ø¨Ø§Ù†Ù‡ Ø³Ù…Øª Ú©Ù„Ø§ÛŒÙ†Øª Ø¨Ø§ problem Ù†Ù…Ø§ÛŒØ´ Ø¯Ø§Ø¯Ù‡ Ù…ÛŒâ€ŒØ´ÙˆØ¯
        return new JsonResult(new { ok = false, problem = problem ?? "ai-design-failed", problemCode = problem });
    }

    // â”€â”€ Ø³Ù‡Ù…ÛŒÙ‡ Ø·Ø±Ø§Ø­ÛŒ AI Ø¨Ø±Ø§ÛŒ Ù†Ù…Ø§ÛŒØ´ Ø¯Ø± Ù¾Ø§Ù¾â€ŒØ¢Ù¾ (Ø¨Ø¯ÙˆÙ† Ù…ØµØ±Ù Ù¾Ø±Ø§Ù…Ù¾Øª) â”€â”€
    public async Task<IActionResult> OnGetAiQuotaAsync()
    {
        JsonElement? quota = await core.GetAsync("api/v1/client/ai/design/quota");
        return new JsonResult(quota is JsonElement q ? q : new { ok = false });
    }

    // â”€â”€ Ù…Ù…ÛŒØ²ÛŒ Ø·Ø±Ø§Ø­ÛŒ: ÙˆØ¶Ø¹ÛŒØª Ø·Ø±Ø§Ø­ÛŒ Ú©Ø§Ø±Ø¨Ø± Ø¨Ù‡ Ù…ÙˆØªÙˆØ± Ù‚ÙˆØ§Ù†ÛŒÙ† Ù…Ù…ÛŒØ²ÛŒ ERP Ø§Ø±Ø³Ø§Ù„ Ù…ÛŒâ€ŒØ´ÙˆØ¯ â”€â”€
    // Ù‚ÙˆØ§Ù†ÛŒÙ† Ø§Ø² Â«Ù‚ÙˆØ§Ù†ÛŒÙ† Ù…Ù…ÛŒØ²ÛŒÂ» Ø¯Ø± Ù…Ø¯ÛŒØ±ÛŒØª Ø³ÛŒØ³ØªÙ… ERP Ù…ÛŒâ€ŒØ¢ÛŒÙ†Ø¯Ø› Ù†ØªÛŒØ¬Ù‡ rule-by-rule Ø¨Ø±Ù…ÛŒâ€ŒÚ¯Ø±Ø¯Ø¯.
    [IgnoreAntiforgeryToken]
    public async Task<IActionResult> OnPostAuditAsync([FromBody] JsonElement body)
    {
        if (core.SawUnauthorized) return new JsonResult(new { ok = false, problem = "auth" });
        string culture = Culture();
        object payload = new
        {
            printSizeCode = Text(body, "printSizeCode"),
            fabricHex = Text(body, "fabricHex"),
            source = Text(body, "source"),
            artworkId = Guid.TryParse(Text(body, "artworkId"), out Guid aid) ? (Guid?)aid : null,
            designWidthPx = body.TryGetProperty("designWidthPx", out JsonElement w) && w.ValueKind == JsonValueKind.Number && w.TryGetInt32(out int ww) ? ww : 0,
            designHeightPx = body.TryGetProperty("designHeightPx", out JsonElement h) && h.ValueKind == JsonValueKind.Number && h.TryGetInt32(out int hh) ? hh : 0,
            culture,
            text = body.TryGetProperty("text", out JsonElement t) && t.ValueKind == JsonValueKind.Object ? t : (JsonElement?)null,
        };
        (bool ok, JsonElement? value, string? problem) = await core.PostRawWithBodyAsync("api/v1/public/design-audit/evaluate", payload, $"audit-{Guid.NewGuid():N}");
        if (!ok) return new JsonResult(new { ok = false, problem = problem ?? "audit-failed" });
        return new JsonResult(new { ok = true, result = value });
    }

    // â”€â”€ Ù¾Ø±Ø¯Ø§Ø®Øª (ÙØ§Ø² Û´): Ú©ÛŒÙ Ù¾ÙˆÙ„ ÙˆØ§Ù‚Ø¹ÛŒØ› Ø¯Ø±Ú¯Ø§Ù‡ ÙØ¹Ù„Ø§Ù‹ Ù…Ø§Ú©Ù Ù‡Ù…ÛŒØ´Ù‡â€ŒÙ…ÙˆÙÙ‚ â”€â”€
    [IgnoreAntiforgeryToken]
    public async Task<IActionResult> OnPostPayAsync([FromBody] JsonElement body)
    {
        if (!Guid.TryParse(Text(body, "orderId"), out Guid orderId) || orderId == Guid.Empty)
            return new JsonResult(new { ok = false, problem = "invalid" });
        string method = Text(body, "method") == "wallet" ? "wallet" : "gateway";

        // کنترل سمت سرور ممیزی طرح پیش از پرداخت (مورد ۳۸): با پیکربندی DesignAudit:EnforceAtCheckout
        if (configuration.GetValue("DesignAudit:EnforceAtCheckout", true))
        {
            string audArtwork = Text(body, "artworkId");
            if (audArtwork.Length > 0)
            {
                object auditPayload = new
                {
                    printSizeCode = Text(body, "printSizeCode"),
                    fabricHex = Text(body, "fabricHex"),
                    source = Text(body, "source"),
                    artworkId = Guid.TryParse(audArtwork, out Guid audId) ? (Guid?)audId : null,
                    designWidthPx = body.TryGetProperty("designWidthPx", out JsonElement aw) && aw.ValueKind == JsonValueKind.Number && aw.TryGetInt32(out int aww) ? aww : 0,
                    designHeightPx = body.TryGetProperty("designHeightPx", out JsonElement ah) && ah.ValueKind == JsonValueKind.Number && ah.TryGetInt32(out int ahh) ? ahh : 0,
                    culture = Culture(),
                    text = body.TryGetProperty("text", out JsonElement at) && at.ValueKind == JsonValueKind.Object ? at : (JsonElement?)null,
                };
                (bool audOk, JsonElement? audValue, string? audProblem) = await core.PostRawWithBodyAsync("api/v1/public/design-audit/evaluate", auditPayload, $"audit-enforce-{orderId:N}");
                bool passed = audOk && audValue is JsonElement av && av.TryGetProperty("passed", out JsonElement pv) && pv.ValueKind == JsonValueKind.True;
                if (audOk && !passed) return new JsonResult(new { ok = false, problem = "audit-failed", audit = audValue! });
                if (!audOk) return new JsonResult(new { ok = false, problem = audProblem ?? "audit-failed" });
            }
        }
        long version = await VersionAsync(orderId);

        // انتخاب خدمات جانبی مشتری (PUT کامل = جایگزینی) پیش از محاسبهٔ نهایی پرداخت
        if (body.TryGetProperty("services", out JsonElement svcEl) && svcEl.ValueKind == JsonValueKind.Array)
        {
            var selections = svcEl.EnumerateArray().Select(s => new
            {
                orderItemId = (Guid?)null,
                serviceCode = s.ValueKind == JsonValueKind.String ? s.GetString() : (s.TryGetProperty("serviceCode", out JsonElement sc) ? sc.GetString() : null),
                quantity = 1m,
                notes = (string?)null,
            }).ToList();
            (bool svcOk, _, string? svcProblem) = await core.PutRawWithBodyAsync($"api/v1/client/orders/{orderId}/service-selections", new { selections, version });
            if (!svcOk) return new JsonResult(new { ok = false, problem = svcProblem ?? "service-selection-failed" });
            version = await VersionAsync(orderId);
        }

        if (method == "wallet")
        {
            (bool ok, JsonElement? value, string? problem) = await core.PostRawWithBodyAsync($"api/v1/client/orders/{orderId}/checkout-wallet", new { version }, $"wallet-{orderId:N}");
            if (ok) return new JsonResult(new { ok = true, paidWith = "wallet", order = value });
            if (problem is not null && problem.Contains("insufficient", StringComparison.OrdinalIgnoreCase))
            {
                // Ù…ÙˆØ¬ÙˆØ¯ÛŒ Ú©Ø§ÙÛŒ Ù†ÛŒØ³Øª â†’ Ù‡Ù…Ø§Ù† Ù…Ø³ÛŒØ± Ø¯Ø±Ú¯Ø§Ù‡ Ù…Ø§Ú© Ø§Ø¯Ø§Ù…Ù‡ Ù…ÛŒâ€ŒØ¯Ù‡Ø¯ (Ø¯Ø± Ø§ÛŒÙ† Ù†Ø³Ø®Ù‡ Ù‡Ù…ÛŒØ´Ù‡ Ù…ÙˆÙÙ‚)
                (bool reqOk2, JsonElement? reqValue2, string? _) = await core.PostRawWithBodyAsync($"api/v1/client/orders/{orderId}/checkout-gateway-request", new { version = await VersionAsync(orderId), gateway = "zarinpal" }, $"gwr-{orderId:N}");
                if (reqOk2 && reqValue2 is JsonElement rv2 && rv2.TryGetProperty("redirectUrl", out JsonElement ru2) && ru2.ValueKind == JsonValueKind.String)
                    return new JsonResult(new { ok = true, redirect = ru2.GetString(), paidWith = "gateway-redirect" });
                (bool mockOk, JsonElement? mockValue, string? _) = await core.PostRawWithBodyAsync($"api/v1/client/orders/{orderId}/checkout-gateway-mock", new { version = await VersionAsync(orderId) }, $"gw-{orderId:N}");
                if (mockOk) return new JsonResult(new { ok = true, paidWith = "gateway", order = mockValue });
            }
            return new JsonResult(new { ok = false, problem = problem ?? "payment-failed" });
        }

        // درگاه واقعی: ابتدا رکورد Pending و URL درگاه می‌گیریم؛ کاربر به درگاه می‌رود و
        // پس از کال‌بک Core API به صفحهٔ نتیجه برمی‌گردد. در dev با MockGateway فعال، ماک جواب می‌دهد.
        (bool reqOk, JsonElement? reqValue, string? reqProblem) = await core.PostRawWithBodyAsync($"api/v1/client/orders/{orderId}/checkout-gateway-request", new { version, gateway = "zarinpal" }, $"gwr-{orderId:N}");
        if (reqOk && reqValue is JsonElement rv && rv.TryGetProperty("redirectUrl", out JsonElement ru) && ru.ValueKind == JsonValueKind.String)
            return new JsonResult(new { ok = true, redirect = ru.GetString(), paidWith = "gateway-redirect" });
        (bool gwOk, JsonElement? gwValue, string? gwProblem) = await core.PostRawWithBodyAsync($"api/v1/client/orders/{orderId}/checkout-gateway-mock", new { version = await VersionAsync(orderId) }, $"gw-{orderId:N}");
        return gwOk
            ? new JsonResult(new { ok = true, paidWith = "gateway", order = gwValue })
            : new JsonResult(new { ok = false, problem = reqProblem ?? gwProblem ?? "payment-failed" });
    }

    private async Task CancelAsync(Guid orderId)
    {
        long v = await VersionAsync(orderId);
        await core.PostRawAsync($"api/v1/client/orders/{orderId}/cancel", new { reasonCode = "customer-change", reasonText = "ÙˆÛŒØ²Ø§Ø±Ø¯ Ù†Ø§ØªÙ…Ø§Ù…", version = v });
    }

    private async Task<long> VersionAsync(Guid orderId)
    {
        JsonElement? order = await core.GetAsync($"api/v1/client/orders/{orderId}");
        return order is JsonElement o && o.TryGetProperty("version", out JsonElement v) && v.ValueKind == JsonValueKind.Number && v.TryGetInt64(out long n) ? n : 0;
    }

    // Ø§Ø¨Ø¹Ø§Ø¯ Ø³Ø§Ù†ØªÛŒâ€ŒÙ…ØªØ±ÛŒ Ø§Ø³ØªØ§Ù†Ø¯Ø§Ø±Ø¯ Ú©Ø§ØºØ° A-series Ø¨Ø±Ø§ÛŒ Ø¹Ù…Ù„ÛŒØ§Øª Ú†Ø§Ù¾ (Ù‚ÛŒÙ…Øª Ø§Ø² ØªØ¹Ø±ÙÙ‡ Ø³Ø±ÙˆØ± Ù…ÛŒâ€ŒØ¢ÛŒØ¯ØŒ Ø§ÛŒÙ† ÙÙ‚Ø· Ø§Ø¨Ø¹Ø§Ø¯ ÙÛŒØ²ÛŒÚ©ÛŒ Ø§Ø³Øª)
    private static decimal PrintSizeCm(string code, out decimal height) => code.ToUpperInvariant() switch
    {
        "A3" => Parse("30", out height, "42"),
        "A4" => Parse("21", out height, "29.7"),
        "A5" => Parse("14", out height, "21"),
        _ => Parse("21", out height, "29.7"),
    };
    private static decimal Parse(string w, out decimal height, string h)
    {
        height = decimal.Parse(h, System.Globalization.CultureInfo.InvariantCulture);
        return decimal.Parse(w, System.Globalization.CultureInfo.InvariantCulture);
    }

    private static string Text(JsonElement x, string name) => x.ValueKind == JsonValueKind.Object && x.TryGetProperty(name, out JsonElement p) && p.ValueKind == JsonValueKind.String ? p.GetString() ?? "" : "";
    private static string? NullIfEmpty(string value) => value.Length == 0 ? null : value;
    private string Culture() => System.Globalization.CultureInfo.CurrentUICulture.TwoLetterISOLanguageName;
}

