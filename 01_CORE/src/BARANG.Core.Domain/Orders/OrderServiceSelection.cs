using BARANG.Core.Domain.Common;

namespace BARANG.Core.Domain.Orders;

// خدمات جانبیِ انتخابی روی سفارش (جدول order_service_selections) — موتور قیمت‌گذاری
// فقط همین ردیف‌ها را با تاریف AdditionalService قیمت می‌دهد؛ هیچ خدمتی خودکار تحمیل نمی‌شود.
public sealed class OrderServiceSelection
{
    private OrderServiceSelection() { }
    public Guid Id { get; private set; }
    public Guid CompanyId { get; private set; }
    public Guid OrderId { get; private set; }
    public Guid? OrderItemId { get; private set; }
    public string ServiceCode { get; private set; } = string.Empty;
    public decimal Quantity { get; private set; }
    public string? Notes { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public long Version { get; private set; }

    public static Result<OrderServiceSelection> Create(Guid company, Guid order, Guid? item, string serviceCode, decimal quantity, string? notes, DateTimeOffset now)
    {
        string? code = OrderText.Code(serviceCode, 80);
        if (company == Guid.Empty || order == Guid.Empty || code is null || quantity <= 0m) return Result.Failure<OrderServiceSelection>(OrderErrors.InvalidData);
        return Result.Success(new OrderServiceSelection { Id = Guid.NewGuid(), CompanyId = company, OrderId = order, OrderItemId = item, ServiceCode = code, Quantity = quantity, Notes = notes, CreatedAtUtc = now, UpdatedAtUtc = now, Version = 1 });
    }
}
