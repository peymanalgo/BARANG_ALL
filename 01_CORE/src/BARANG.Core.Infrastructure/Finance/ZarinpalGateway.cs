using System.Net.Http.Json;
using System.Text.Json;
using BARANG.Core.Application.Finance;
using BARANG.Core.Domain.Common;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace BARANG.Core.Infrastructure.Finance;

// درگاه زرین‌پال (PG v4). مبلغ ورودی/خروجی ریال است؛ ضریب تبدیل از تومانِ سیستم
// با Payments:Zarinpal:AmountFactor کنترل می‌شود (پیش‌فرض ۱۰ = هر تومان ۱۰ ریال).
public sealed partial class ZarinpalGateway(HttpClient http, IConfiguration configuration, ILogger<ZarinpalGateway> logger) : IOnlinePaymentGateway
{
    public string Name => "zarinpal";
    private string MerchantId => configuration.GetValue<string>("Payments:Zarinpal:MerchantId", string.Empty);
    private bool Sandbox => configuration.GetValue<bool>("Payments:Zarinpal:Sandbox", true);
    private decimal AmountFactor => configuration.GetValue<decimal>("Payments:Zarinpal:AmountFactor", 10m);
    private string BaseUrl => Sandbox ? "https://sandbox.zarinpal.com/pg/v4/payment" : "https://api.zarinpal.com/pg/v4/payment";
    private string StartPayUrl => Sandbox ? "https://sandbox.zarinpal.com/pg/StartPay/" : "https://www.zarinpal.com/pg/StartPay/";

    public bool IsConfigured => !string.IsNullOrWhiteSpace(MerchantId);

    public async Task<Result<GatewayPaymentRequest>> CreatePaymentAsync(GatewayPaymentInput input, CancellationToken ct)
    {
        if (!IsConfigured) return Result.Failure<GatewayPaymentRequest>(GatewayPaymentErrors.Disabled);
        long amountRial = (long)Math.Round(input.Amount * AmountFactor, 0, MidpointRounding.AwayFromZero);
        if (amountRial <= 0) return Result.Failure<GatewayPaymentRequest>(GatewayPaymentErrors.NotRequired);
        var payload = new Dictionary<string, object?>
        {
            ["merchant_id"] = MerchantId,
            ["amount"] = amountRial,
            ["callback_url"] = input.CallbackUrl,
            ["description"] = input.Description.Length > 180 ? input.Description[..180] : input.Description,
            ["metadata"] = new { order_id = input.OrderId.ToString("N") },
        };
        try
        {
            using HttpResponseMessage response = await http.PostAsJsonAsync($"{BaseUrl}/request.json", payload, ct);
            response.EnsureSuccessStatusCode();
            JsonElement body = await response.Content.ReadFromJsonAsync<JsonElement>(ct);
            JsonElement data = body.GetProperty("data");
            int code = data.GetProperty("code").GetInt32();
            if (code != 100) return Result.Failure<GatewayPaymentRequest>(GatewayPaymentErrors.VerifyFailed);
            string authority = data.GetProperty("authority").GetString() ?? string.Empty;
            if (authority.Length == 0) return Result.Failure<GatewayPaymentRequest>(GatewayPaymentErrors.VerifyFailed);
            return Result.Success(new GatewayPaymentRequest(Name, authority, StartPayUrl + authority, amountRial));
        }
        catch (Exception ex) when (ex is HttpRequestException or JsonException or InvalidOperationException or TaskCanceledException)
        {
            LogGatewayFailure(ex, "request", input.OrderId.ToString("N"));
            return Result.Failure<GatewayPaymentRequest>(GatewayPaymentErrors.VerifyFailed);
        }
    }

    public async Task<Result<GatewayVerification>> VerifyAsync(string authority, decimal amount, CancellationToken ct)
    {
        if (!IsConfigured) return Result.Failure<GatewayVerification>(GatewayPaymentErrors.Disabled);
        long amountRial = (long)Math.Round(amount * AmountFactor, 0, MidpointRounding.AwayFromZero);
        var payload = new Dictionary<string, object?>
        {
            ["merchant_id"] = MerchantId,
            ["amount"] = amountRial,
            ["authority"] = authority,
        };
        try
        {
            using HttpResponseMessage response = await http.PostAsJsonAsync($"{BaseUrl}/verify.json", payload, ct);
            response.EnsureSuccessStatusCode();
            JsonElement body = await response.Content.ReadFromJsonAsync<JsonElement>(ct);
            JsonElement? data = body.TryGetProperty("data", out JsonElement d) && d.ValueKind == JsonValueKind.Object ? d : null;
            int code = data is JsonElement dd && dd.TryGetProperty("code", out JsonElement cd) && cd.ValueKind == JsonValueKind.Number && cd.TryGetInt32(out int cc) ? cc : 0;
            long? refId = data is JsonElement de && de.TryGetProperty("ref_id", out JsonElement rd) && rd.ValueKind == JsonValueKind.Number && rd.TryGetInt64(out long rr) ? rr : null;
            // ۱۰۰ = پرداخت موفق؛ ۱۰۱ = قبلاً تأییدشده (idempotent)
            if (code == 100 || code == 101)
                return Result.Success(new GatewayVerification(true, code == 101, refId?.ToString(System.Globalization.CultureInfo.InvariantCulture), null));
            return Result.Success(new GatewayVerification(false, false, null, $"zarinpal.code.{code}"));
        }
        catch (Exception ex) when (ex is HttpRequestException or JsonException or InvalidOperationException or TaskCanceledException)
        {
            LogGatewayFailure(ex, "verify", authority);
            return Result.Failure<GatewayVerification>(GatewayPaymentErrors.VerifyFailed);
        }
    }

    public decimal ToRial(decimal toman) => toman * AmountFactor;
    [Microsoft.Extensions.Logging.LoggerMessage(Level = Microsoft.Extensions.Logging.LogLevel.Warning, Message = "zarinpal {Operation} failed for {Authority}")]
    private partial void LogGatewayFailure(System.Exception ex, string operation, string authority);

    // استرداد وجه (reverse) — مسیر v4؛ در سندباکس ممکن است پشتیبانی نشود و خطا به‌صورت Result برگردد
    public async Task<Result<GatewayRefundReceipt>> RefundAsync(string paymentReference, decimal amount, CancellationToken ct)
    {
        if (!IsConfigured || string.IsNullOrWhiteSpace(paymentReference))
            return Result.Failure<GatewayRefundReceipt>(Error.Validation("finance.gateway.not_configured"));
        try
        {
            using HttpResponseMessage response = await http.PostAsJsonAsync(BaseUrl + "/reverse", new
            {
                merchant_id = MerchantId,
                authority = paymentReference,
                amount = (long)(amount * AmountFactor)
            }, ct);
            string payload = await response.Content.ReadAsStringAsync(ct);
            bool ok = (int)response.StatusCode >= 200 && (int)response.StatusCode < 300 && payload.Contains("\"code\":100", StringComparison.Ordinal);
            LogRefundResult((int)response.StatusCode, paymentReference, payload);
            return ok
                ? Result.Success(new GatewayRefundReceipt(Name, paymentReference, amount, "Reversed"))
                : Result.Failure<GatewayRefundReceipt>(Error.BusinessRule("finance.gateway.refund_rejected"));
        }
        catch (Exception ex)
        {
            LogGatewayFailure(ex, "reverse", paymentReference);
            return Result.Failure<GatewayRefundReceipt>(Error.Unexpected("finance.gateway.refund_failed"));
        }
    }

    [Microsoft.Extensions.Logging.LoggerMessage(Level = Microsoft.Extensions.Logging.LogLevel.Information, Message = "zarinpal reverse status {Status} for {Reference}: {Payload}")]
    private partial void LogRefundResult(int status, string reference, string payload);

}
