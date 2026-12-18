using BARANG.Core.Application.Orders;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Configuration;

namespace BARANG.Core.Api.Finance;

// کال‌بک عمومی درگاه پرداخت آنلاین. زرین‌پال کاربر را به همین مسیر برمی‌گرداند:
// verify سمت ما انجام می‌شود (مبلغ با رکورد Pending سنجیده می‌شود) و سپس مرورگر
// به URL نتیجهٔ سایت فروش (Payments:ReturnUrlOk/Failed) ریدایرکت می‌شود.
public static class GatewayCallbackEndpoints
{
    public static IEndpointRouteBuilder MapGatewayCallbackEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapGet("/api/v1/public/payments/{gateway}/callback", async (string gateway, HttpContext http,
            IOrderAdministration orders, IConfiguration configuration, CancellationToken ct) =>
        {
            string? authority = http.Request.Query["Authority"].FirstOrDefault()
                                ?? http.Request.Query["authority"].FirstOrDefault();
            string? status = http.Request.Query["Status"].FirstOrDefault()
                             ?? http.Request.Query["status"].FirstOrDefault();
            string okUrl = configuration.GetValue<string>("Payments:ReturnUrlOk", "/");
            string failedUrl = configuration.GetValue<string>("Payments:ReturnUrlFailed", "/");
            if (string.IsNullOrWhiteSpace(authority))
                return Results.Redirect(failedUrl);
            if (string.Equals(status, "NOK", StringComparison.OrdinalIgnoreCase))
                return Results.Redirect(failedUrl);
            var result = await orders.CompleteGatewayPaymentAsync(gateway, authority, null, ct);
            return result.IsSuccess ? Results.Redirect(okUrl) : Results.Redirect(failedUrl);
        })
        .RequireRateLimiting("login")
        .AllowAnonymous();
        return endpoints;
    }
}
