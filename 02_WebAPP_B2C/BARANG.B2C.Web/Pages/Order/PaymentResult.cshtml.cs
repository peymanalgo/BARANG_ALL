using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;

namespace BARANG.B2C.Web.Pages.Order;

// صفحهٔ بازگشت از درگاه پرداخت (کال‌بک Core API پس از verify به اینجا ریدایرکت می‌کند).
public sealed class PaymentResultModel : PageModel
{
    public string Status { get; private set; } = "failed";

    public IActionResult OnGet(string? status)
    {
        Status = string.Equals(status, "ok", StringComparison.OrdinalIgnoreCase) ? "ok" : "failed";
        return Page();
    }
}
