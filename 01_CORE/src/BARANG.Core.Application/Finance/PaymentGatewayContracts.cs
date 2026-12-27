using BARANG.Core.Domain.Common;

namespace BARANG.Core.Application.Finance;

// درگاه پرداخت آنلاین واقعی (زرین‌پال و مشابه). قرارداد مستقل از درگاه:
// CreatePayment مبلغ را ریال می‌گیرد (واحد درگاه) و Authority/URL بازگشتی می‌دهد؛
// Verify پاسخ درگاه را با مبلغ می‌سنجد و کد پیگیری برمی‌گرداند.
public sealed record GatewayRefundReceipt(string Gateway, string? Reference, decimal Amount, string Status);

public interface IOnlinePaymentGateway
{
    string Name { get; }
    Task<Result<GatewayPaymentRequest>> CreatePaymentAsync(GatewayPaymentInput input, CancellationToken ct);
    Task<Result<GatewayVerification>> VerifyAsync(string authority, decimal amount, CancellationToken ct);
    Task<Result<GatewayRefundReceipt>> RefundAsync(string paymentReference, decimal amount, CancellationToken ct);
}

public sealed record GatewayPaymentInput(Guid OrderId, decimal Amount, string CurrencyCode, string CallbackUrl, string Description);

public sealed record GatewayPaymentRequest(string Gateway, string Authority, string RedirectUrl, decimal AmountRial);

public sealed record GatewayVerification(bool Success, bool AlreadyVerified, string? ReferenceId, string? ErrorCode);

public static class GatewayPaymentErrors
{
    public static Error Disabled => Error.BusinessRule("payments.gateway.not_configured", "درگاه پرداخت آنلاین پیکربندی نشده است.");
    public static Error MockDisabled => Error.BusinessRule("payments.mock.disabled", "پرداخت آزمایشی درگاه در این محیط غیرفعال است.");
    public static Error NotRequired => Error.BusinessRule("payments.not_required", "این سفارش مبلغ پرداختی ندارد.");
    public static Error PaymentNotFound => Error.NotFound("payments.payment_not_found");
    public static Error AmountMismatch => Error.BusinessRule("payments.amount_mismatch", "مبلغ تأییدشدهٔ درگاه با مبلغ سفارش هم‌خوان نیست.");
    public static Error VerifyFailed => Error.BusinessRule("payments.verify_failed", "تأیید پرداخت در درگاه ناموفق بود.");
    public static Error OrderChanged => Error.BusinessRule("payments.order_changed", "سفارش پس از شروع پرداخت تغییر کرده است؛ لطفاً دوباره پرداخت را آغاز کنید.");
}
