using BARANG.Core.Application.Extended;
using BARANG.Core.Application.Logistics;
using BARANG.Core.Domain.Common;
using BARANG.Core.Domain.Logistics;
using BARANG.Core.Domain.Orders;
using BARANG.Core.Domain.Organization;
using BARANG.Core.Infrastructure.Finance;
using Microsoft.EntityFrameworkCore;

namespace BARANG.Core.Infrastructure.Logistics;

// عملیات تکمیلی مرجوعی: مرسولات قابل مرجوع (فرم ثبت)، درخواست‌های مرجوعی مشتری، وضعیت بازرسی (پذیرش/اسکراپ) و خلاصهٔ گزارشی
public sealed partial class LogisticsAdministration
{
    private BARANG.Core.Application.Finance.IOnlinePaymentGateway Gateway => gateway;

    // مرسولات تحویل‌شده/برگشتی با اقلام و ماندهٔ قابل مرجوع هر قلم — منبع فرم ثبت مرجوعی
    public async Task<Result<IReadOnlyList<ReturnableShipmentView>>> ReturnableShipmentsAsync(string? search, int take, CancellationToken cancellationToken)
    {
        int limit = Math.Clamp(take <= 0 ? 10 : take, 1, 30);
        var shipments = db.Shipments.AsNoTracking().Where(x => x.CompanyId == Company && (x.Status == ShipmentStatus.Delivered || x.Status == ShipmentStatus.Returned));
        string? term = string.IsNullOrWhiteSpace(search) ? null : search.Trim();
        if (term is not null)
        {
            shipments = shipments.Where(x => EF.Functions.ILike(x.ShipmentNumber, "%" + term + "%")
                || db.Orders.Any(o => o.CompanyId == Company && o.Id == x.OrderId && o.OrderNumber != null && EF.Functions.ILike(o.OrderNumber, "%" + term + "%")));
        }
        List<Shipment> rows = await shipments.OrderByDescending(x => x.UpdatedAtUtc).Take(limit).ToListAsync(cancellationToken);
        if (rows.Count == 0) return Result.Success<IReadOnlyList<ReturnableShipmentView>>([]);
        Guid[] shipmentIds = rows.Select(x => x.Id).ToArray();
        Guid[] orderIds = rows.Select(x => x.OrderId).Distinct().ToArray();
        Dictionary<Guid, string> numbers = await db.Shipments.AsNoTracking().Where(x => shipmentIds.Contains(x.Id)).ToDictionaryAsync(x => x.Id, x => x.ShipmentNumber, cancellationToken);
        Dictionary<Guid, string> orderNumbers = await db.Orders.AsNoTracking().Where(o => orderIds.Contains(o.Id)).ToDictionaryAsync(o => o.Id, o => o.OrderNumber ?? "—", cancellationToken);
        var shipped = await (from sp in db.ShipmentPackages.AsNoTracking()
                             join p in db.PackageItems.AsNoTracking() on new { sp.CompanyId, sp.PackageId } equals new { p.CompanyId, p.PackageId }
                             where shipmentIds.Contains(sp.ShipmentId)
                             group p.Quantity by new { sp.ShipmentId, p.OrderItemId } into g
                             select new { g.Key.ShipmentId, g.Key.OrderItemId, Qty = g.Sum() }).ToListAsync(cancellationToken);
        var returned = await db.Set<ShipmentReturn>().AsNoTracking()
            .Where(x => x.CompanyId == Company && shipmentIds.Contains(x.ShipmentId))
            .GroupBy(x => new { x.ShipmentId, x.OrderItemId })
            .Select(g => new { g.Key.ShipmentId, g.Key.OrderItemId, Qty = g.Sum(x => x.Quantity) }).ToListAsync(cancellationToken);
        Guid[] allItemIds = shipped.Select(x => x.OrderItemId).Distinct().ToArray();
        Dictionary<Guid, (string Title, string Uom)> items = await db.OrderItems.AsNoTracking()
            .Where(x => allItemIds.Contains(x.Id))
            .ToDictionaryAsync(x => x.Id, x => (x.SnapshotProductName ?? x.SnapshotProductCode ?? "—", x.SnapshotUomCode ?? "pcs"), cancellationToken);
        List<ReturnableShipmentView> views = [];
        foreach (Shipment sh in rows)
        {
            List<ReturnableItemView> itemViews = [];
            foreach (var s in shipped.Where(x => x.ShipmentId == sh.Id))
            {
                decimal returnedQty = returned.FirstOrDefault(x => x.ShipmentId == sh.Id && x.OrderItemId == s.OrderItemId)?.Qty ?? 0m;
                decimal remaining = s.Qty - returnedQty;
                if (remaining <= 0) continue;
                (string title, string uom) = items.TryGetValue(s.OrderItemId, out var v) ? v : ("—", "pcs");
                itemViews.Add(new ReturnableItemView(s.OrderItemId, title, s.Qty, returnedQty, remaining, uom));
            }
            if (itemViews.Count > 0)
                views.Add(new ReturnableShipmentView(sh.Id, sh.OrderId, numbers.TryGetValue(sh.Id, out var n) ? n : "—",
                    orderNumbers.TryGetValue(sh.OrderId, out var on) ? on : "—", sh.Status.ToString(), sh.DeliveredAtUtc, itemViews));
        }
        return Result.Success<IReadOnlyList<ReturnableShipmentView>>(views);
    }

    // درخواست‌های در انتظار تصمیم مشتری‌ها (اینباکس لجستیک)
    public async Task<Result<IReadOnlyList<CustomerReturnRequestView>>> PendingReturnRequestsAsync(CancellationToken cancellationToken)
    {
        var rows = await db.Set<CustomerReturnRequest>().AsNoTracking()
            .Where(x => x.CompanyId == Company && x.Status == CustomerReturnRequestStatus.Pending)
            .OrderBy(x => x.RequestedAtUtc).Take(100).ToListAsync(cancellationToken);
        Guid[] customerIds = rows.Select(x => x.CustomerId).Distinct().ToArray();
        Guid[] orderIds = rows.Select(x => x.OrderId).Distinct().ToArray();
        Guid[] itemIds = rows.Select(x => x.OrderItemId).Distinct().ToArray();
        Dictionary<Guid, string> customers = await db.Customers.AsNoTracking().Where(c => customerIds.Contains(c.Id)).ToDictionaryAsync(c => c.Id, c => c.DisplayName, cancellationToken);
        Dictionary<Guid, string> orders = await db.Orders.AsNoTracking().Where(o => orderIds.Contains(o.Id)).ToDictionaryAsync(o => o.Id, o => o.OrderNumber ?? "—", cancellationToken);
        Dictionary<Guid, string> items = await db.OrderItems.AsNoTracking().Where(x => itemIds.Contains(x.Id)).ToDictionaryAsync(x => x.Id, x => x.SnapshotProductName ?? x.SnapshotProductCode ?? "—", cancellationToken);
        List<CustomerReturnRequestView> views = rows.Select(x => new CustomerReturnRequestView(
            x.Id, x.CustomerId, customers.TryGetValue(x.CustomerId, out var cn) ? cn : "—",
            x.OrderId, orders.TryGetValue(x.OrderId, out var on) ? on : "—",
            x.OrderItemId, items.TryGetValue(x.OrderItemId, out var it) ? it : "—",
            x.Quantity, x.UomCode, x.ReasonCode, x.ReasonText, x.Status.ToString(), x.DecisionReason, x.RequestedAtUtc, x.DecidedAtUtc, x.Version)).ToList();
        return Result.Success<IReadOnlyList<CustomerReturnRequestView>>(views);
    }

    // تصمیم روی درخواست مشتری: تأیید = ثبت مرجوعی واقعی (موجودی + بازپرداخت) با کلید idempotent مشتق از شناسهٔ درخواست
    public async Task<Result> DecideReturnRequestAsync(Guid requestId, DecideReturnRequestCommand command, CancellationToken cancellationToken) => await tx.ExecuteAsync(async t =>
    {
        CustomerReturnRequest? request = await db.Set<CustomerReturnRequest>().SingleOrDefaultAsync(x => x.CompanyId == Company && x.Id == requestId, t);
        if (request is null) return Result.Failure(LogisticsErrors.NotFound);
        if (request.Status != CustomerReturnRequestStatus.Pending) return Result.Failure(LogisticsErrors.InvalidTransition);
        if (request.Version != command.Version) return Result.Failure(LogisticsErrors.Concurrency);
        Guid? postedReturnId = null;
        if (command.Approve)
        {
            // مرسولهٔ تحویل‌شده/برگشتی سفارش که این قلم را با ماندهٔ کافی ارسال کرده است
            var shipments = await (from sh in db.Shipments.AsNoTracking()
                                   join sp in db.ShipmentPackages.AsNoTracking() on new { CompanyId = sh.CompanyId, Id = sh.Id } equals new { CompanyId = sp.CompanyId, Id = sp.ShipmentId }
                                   join p in db.PackageItems.AsNoTracking() on new { sp.CompanyId, sp.PackageId } equals new { p.CompanyId, p.PackageId }
                                   where sh.CompanyId == Company && sh.OrderId == request.OrderId
                                       && (sh.Status == ShipmentStatus.Delivered || sh.Status == ShipmentStatus.Returned)
                                       && p.OrderItemId == request.OrderItemId
                                   select sh).Distinct().OrderByDescending(x => x.DeliveredAtUtc).ToListAsync(t);
            Shipment? target = null;
            foreach (Shipment sh in shipments)
            {
                decimal shipped = await (from sp in db.ShipmentPackages.AsNoTracking()
                                         join p in db.PackageItems.AsNoTracking() on new { sp.CompanyId, sp.PackageId } equals new { p.CompanyId, p.PackageId }
                                         where sp.ShipmentId == sh.Id && p.OrderItemId == request.OrderItemId
                                         select p.Quantity).SumAsync(t);
                decimal returned = await db.Set<ShipmentReturn>().AsNoTracking().Where(x => x.ShipmentId == sh.Id && x.OrderItemId == request.OrderItemId).SumAsync(x => (decimal?)x.Quantity, t) ?? 0m;
                if (shipped - returned >= request.Quantity) { target = sh; break; }
            }
            if (target is null) return Result.Failure(Error.BusinessRule("logistics.return_request.no_capacity"));
            string refundMode = request.Kind == CustomerReturnKind.Exchange ? "Exchange" : (request.RefundToSource ? "GatewaySource" : "Wallet");
            Result<ShipmentReturnView> posted = await CreateReturnAsync(target.Id, new CreateShipmentReturnCommand(
                request.OrderItemId, request.Quantity, request.UomCode, request.ReasonCode, request.ReasonText, $"req:{requestId:N}", refundMode), cancellationToken);
            if (posted.IsSuccess) postedReturnId = posted.Value.Id;
            else return Result.Failure(Error.BusinessRule("logistics.return_request.post_failed"));
        }
        Result decided = request.Decide(command.Approve, Actor, command.DecisionReason, postedReturnId, Now);
        if (decided.IsFailure) return decided;
        await db.SaveChangesAsync(t);
        Log(command.Approve ? "logistics.return_request.approved" : "logistics.return_request.rejected", requestId);
        await notifications.PublishBusinessEventInsideTransactionAsync(
            command.Approve ? "logistics.return_request.approved" : "logistics.return_request.rejected",
            requestId.ToString("N"), command.Approve ? "logistics.return_request.approved" : "logistics.return_request.rejected",
            new { requestId, orderId = request.OrderId, customerId = request.CustomerId, reason = command.DecisionReason ?? "" },
            BARANG.Core.Domain.Security.SecurityPermissions.DeliveryManage, t);
        return Result.Success();
    }, cancellationToken);

    // وضعیت بازرسی مرجوعی: پذیرش (انتقال از انبار Returns به انبار فروش) یا اسکراپ (خروج از انبار Returns)
    public async Task<Result> SetReturnDispositionAsync(Guid returnId, ReturnDispositionCommand command, CancellationToken cancellationToken) => await tx.ExecuteAsync(async t =>
    {
        if (!Enum.TryParse<ShipmentReturnDisposition>(command.Disposition, true, out ShipmentReturnDisposition disposition)
            || disposition is ShipmentReturnDisposition.Pending)
            return Result.Failure(Error.Validation("logistics.return.disposition_invalid"));
        ShipmentReturn? r = await db.Set<ShipmentReturn>().SingleOrDefaultAsync(x => x.CompanyId == Company && x.Id == returnId, t);
        if (r is null) return Result.Failure(LogisticsErrors.NotFound);
        if (r.Version != command.Version) return Result.Failure(LogisticsErrors.Concurrency);
        Guid variantId = await (from ret in db.Set<ShipmentReturn>().AsNoTracking()
                                join oi in db.OrderItems.AsNoTracking() on new { C = ret.CompanyId, I = ret.OrderItemId } equals new { C = oi.CompanyId, I = oi.Id }
                                where ret.CompanyId == Company && ret.Id == returnId
                                select oi.ProductVariantId).FirstOrDefaultAsync(t);
        if (variantId == Guid.Empty) return Result.Failure(LogisticsErrors.Invalid);
        Guid returnsWarehouseId = r.ReturnsWarehouseId
            ?? await db.Warehouses.AsNoTracking().Where(x => x.CompanyId == Company && x.Type == WarehouseType.Returns && x.IsActive).Select(x => (Guid?)x.Id).FirstOrDefaultAsync(t)
            ?? Guid.Empty;
        if (returnsWarehouseId == Guid.Empty) return Result.Failure(Error.BusinessRule("inventory.warehouse.returns_missing"));
        var balance = await db.StockBalances.SingleOrDefaultAsync(x => x.CompanyId == Company && x.WarehouseId == returnsWarehouseId && x.ProductVariantId == variantId, t);
        if (balance is null) return Result.Failure(Error.NotFound("inventory.balance.not_found"));
        var item = await db.OrderItems.AsNoTracking().SingleOrDefaultAsync(x => x.CompanyId == Company && x.Id == r.OrderItemId, t);
        Result dispositionResult = r.SetDisposition(disposition, Now);
        if (dispositionResult.IsFailure) return dispositionResult;
        if (disposition == ShipmentReturnDisposition.Accepted)
        {
            Guid targetWarehouseId = command.TargetWarehouseId
                ?? await db.Warehouses.AsNoTracking().Where(x => x.CompanyId == Company && x.Type == WarehouseType.FinishedGoods && x.IsActive).Select(x => (Guid?)x.Id).FirstOrDefaultAsync(t)
                ?? Guid.Empty;
            if (targetWarehouseId == Guid.Empty) return Result.Failure(Error.BusinessRule("inventory.warehouse.target_missing"));
            balance.ApplyOnHand(-r.Quantity, false, Now);
            db.Add(Domain.Inventory.StockTransaction.Create(Company, returnsWarehouseId, variantId, Domain.Inventory.StockTransactionType.Issue, r.Quantity, item?.SnapshotUomCode ?? "pcs", "RMA_ACCEPT", returnId, $"rma-accept:{returnId:N}", "RMA_ACCEPT", Actor, Correlation, Now, Now).Value);
            var target = await db.StockBalances.SingleOrDefaultAsync(x => x.CompanyId == Company && x.WarehouseId == targetWarehouseId && x.ProductVariantId == variantId, t);
            if (target is null) { target = Domain.Inventory.StockBalance.Create(Company, targetWarehouseId, variantId, Now); db.Add(target); }
            target.ApplyOnHand(r.Quantity, false, Now);
            db.Add(Domain.Inventory.StockTransaction.Create(Company, targetWarehouseId, variantId, Domain.Inventory.StockTransactionType.Receipt, r.Quantity, item?.SnapshotUomCode ?? "pcs", "RMA_ACCEPT", returnId, $"rma-accept:{returnId:N}", "RMA_ACCEPT", Actor, Correlation, Now, Now).Value);
        }
        else
        {
            Guid scrapWarehouseId = await db.Warehouses.AsNoTracking().Where(x => x.CompanyId == Company && x.Type == WarehouseType.Scrap && x.IsActive).Select(x => (Guid?)x.Id).FirstOrDefaultAsync(t) ?? returnsWarehouseId;
            balance.ApplyOnHand(-r.Quantity, false, Now);
            db.Add(Domain.Inventory.StockTransaction.Create(Company, scrapWarehouseId, variantId, Domain.Inventory.StockTransactionType.Issue, r.Quantity, item?.SnapshotUomCode ?? "pcs", "RMA_SCRAP", returnId, $"rma-scrap:{returnId:N}", "RMA_SCRAP", Actor, Correlation, Now, Now).Value);
        }
        Log(disposition == ShipmentReturnDisposition.Accepted ? "logistics.return.accepted" : "logistics.return.scrapped", returnId);
        await db.SaveChangesAsync(t);
        return Result.Success();
    }, cancellationToken);

    // خلاصهٔ گزارشی مرجوعی (KPI صفحه)
    public async Task<Result<ReturnsSummaryView>> ReturnsSummaryAsync(CancellationToken cancellationToken)
    {
        var query = db.Set<ShipmentReturn>().AsNoTracking().Where(x => x.CompanyId == Company);
        long total = await query.LongCountAsync(cancellationToken);
        decimal refund = await query.SumAsync(x => (decimal?)x.RefundAmount, cancellationToken) ?? 0m;
        string? topReason = await query.GroupBy(x => x.ReasonCode).OrderByDescending(g => g.Count()).Select(g => g.Key).FirstOrDefaultAsync(cancellationToken);
        long pending = await db.Set<CustomerReturnRequest>().AsNoTracking().CountAsync(x => x.CompanyId == Company && x.Status == CustomerReturnRequestStatus.Pending, cancellationToken);
        return Result.Success(new ReturnsSummaryView(total, refund, topReason, pending));
    }

    // سند حسابداری بازپرداخت مرجوعی: بدهکار «برگشت از فروش» / بستانکار «کیف پول مشتریان» — داخل همان تراکنش؛ خطای ژورنال مرجوعی را نمی‌شکند
    private async Task PostReturnJournalAsync(Guid returnId, Guid orderId, decimal amount, CancellationToken t)
    {
        if (amount <= 0) return;
        try
        {
            List<JournalLineInput> lines =
            [
                new("4002", "برگشت از فروش", amount, 0m),
                new("2103", "کیف پول مشتریان", 0m, amount),
            ];
            await journal.PostSystemEntryInsideTransactionAsync("shipment_return", returnId, $"بازپرداخت مرجوعی سفارش {orderId:N}", lines, t);
        }
        catch (Exception)
        {
            Log("logistics.return.journal_failed", returnId);
        }
    }
}

public sealed partial class LogisticsAdministration
{
    // سیاست بازگشت کالا: حداکثر روزهای پس از تحویل که مشتری می‌تواند درخواست مرجوعی ثبت کند
    public const int ReturnWindowDays = 7;

    // ثبت درخواست مرجوعی از سمت مشتری (B2C/موبایل): مالکیت سفارش، مهلت ۷ روزه از تحویل و سقف درخواست‌های معلق چک می‌شود
    public async Task<Result<CustomerReturnRequestView>> CreateCustomerReturnRequestAsync(Guid orderId, CreateCustomerReturnRequestCommand command, CancellationToken cancellationToken) => await tx.ExecuteAsync(async t =>
    {
        if (command.CustomerId == Guid.Empty || command.OrderItemId == Guid.Empty || command.Quantity <= 0) return Result.Failure<CustomerReturnRequestView>(LogisticsErrors.Invalid);
        Order? order = await db.Orders.AsNoTracking().SingleOrDefaultAsync(x => x.CompanyId == Company && x.Id == orderId, t);
        if (order is null || order.CustomerId != command.CustomerId) return Result.Failure<CustomerReturnRequestView>(LogisticsErrors.NotFound);
        OrderItem? item = await db.OrderItems.AsNoTracking().SingleOrDefaultAsync(x => x.CompanyId == Company && x.Id == command.OrderItemId && x.OrderId == orderId && x.IsActive, t);
        if (item is null) return Result.Failure<CustomerReturnRequestView>(LogisticsErrors.Invalid);
        DateTimeOffset? deliveredAt = await db.Shipments.AsNoTracking()
            .Where(x => x.CompanyId == Company && x.OrderId == orderId && x.DeliveredAtUtc != null)
            .OrderByDescending(x => x.DeliveredAtUtc).Select(x => (DateTimeOffset?)x.DeliveredAtUtc).FirstOrDefaultAsync(t);
        if (deliveredAt is null) return Result.Failure<CustomerReturnRequestView>(Error.BusinessRule("logistics.return_request.not_delivered"));
        if (Now - deliveredAt.Value > TimeSpan.FromDays(ReturnWindowDays))
            return Result.Failure<CustomerReturnRequestView>(Error.BusinessRule("logistics.return_request.window_expired"));
        bool duplicatePending = await db.Set<CustomerReturnRequest>().AsNoTracking().AnyAsync(x => x.CompanyId == Company && x.OrderItemId == command.OrderItemId && x.Status == CustomerReturnRequestStatus.Pending, t);
        if (duplicatePending) return Result.Failure<CustomerReturnRequestView>(Error.Conflict("logistics.return_request.duplicate_pending"));
        decimal shipped = await (from sp in db.ShipmentPackages.AsNoTracking()
                                 join sh in db.Shipments.AsNoTracking() on new { CompanyId = sp.CompanyId, Id = sp.ShipmentId } equals new { CompanyId = sh.CompanyId, Id = sh.Id }
                                 join p in db.PackageItems.AsNoTracking() on new { sp.CompanyId, sp.PackageId } equals new { p.CompanyId, p.PackageId }
                                 where sh.OrderId == orderId && p.OrderItemId == command.OrderItemId
                                 select p.Quantity).SumAsync(t);
        decimal alreadyReturned = await db.Set<ShipmentReturn>().AsNoTracking().Where(x => x.OrderId == orderId && x.OrderItemId == command.OrderItemId).SumAsync(x => (decimal?)x.Quantity, t) ?? 0m;
        decimal pendingQty = await db.Set<CustomerReturnRequest>().AsNoTracking().Where(x => x.OrderItemId == command.OrderItemId && x.Status == CustomerReturnRequestStatus.Pending).SumAsync(x => (decimal?)x.Quantity, t) ?? 0m;
        if (command.Quantity + alreadyReturned + pendingQty > shipped) return Result.Failure<CustomerReturnRequestView>(LogisticsErrors.OverPackaged);
        Result<CustomerReturnRequest> made = CustomerReturnRequest.Create(Company, command.CustomerId, orderId, command.OrderItemId, command.Quantity, item.SnapshotUomCode ?? "pcs", command.ReasonCode, command.ReasonText, Actor, Now, command.Exchange, command.RefundToSource);
        if (made.IsFailure) return Result.Failure<CustomerReturnRequestView>(made.Error);
        db.Set<CustomerReturnRequest>().Add(made.Value);
        await db.SaveChangesAsync(t);
        Log("logistics.return_request.created", made.Value.Id);
        await notifications.PublishBusinessEventInsideTransactionAsync("logistics.return_request.created", made.Value.Id.ToString("N"), "logistics.return_request.created",
            new { requestId = made.Value.Id, orderId, customerId = command.CustomerId, quantity = command.Quantity, reasonCode = command.ReasonCode },
            BARANG.Core.Domain.Security.SecurityPermissions.DeliveryManage, t);
        string customerName = await db.Customers.AsNoTracking().Where(x => x.Id == command.CustomerId).Select(x => x.DisplayName).FirstOrDefaultAsync(t) ?? "—";
        return Result.Success(new CustomerReturnRequestView(made.Value.Id, command.CustomerId, customerName, orderId, order.OrderNumber ?? "—", command.OrderItemId, item.SnapshotProductName ?? item.SnapshotProductCode ?? "—", command.Quantity, made.Value.UomCode, command.ReasonCode, command.ReasonText, made.Value.Status.ToString(), null, made.Value.RequestedAtUtc, null, made.Value.Version));
    }, cancellationToken);

    // فهرست درخواست‌های مرجوعی یک سفارش از دید مشتری
    public async Task<Result<IReadOnlyList<CustomerReturnRequestView>>> ListCustomerReturnRequestsAsync(Guid orderId, Guid customerId, CancellationToken cancellationToken)
    {
        bool owns = await db.Orders.AsNoTracking().AnyAsync(x => x.CompanyId == Company && x.Id == orderId && x.CustomerId == customerId, cancellationToken);
        if (!owns) return Result.Failure<IReadOnlyList<CustomerReturnRequestView>>(LogisticsErrors.NotFound);
        var rows = await db.Set<CustomerReturnRequest>().AsNoTracking().Where(x => x.CompanyId == Company && x.OrderId == orderId).OrderByDescending(x => x.RequestedAtUtc).ToListAsync(cancellationToken);
        Guid[] itemIds = rows.Select(x => x.OrderItemId).Distinct().ToArray();
        Dictionary<Guid, string> items = await db.OrderItems.AsNoTracking().Where(x => itemIds.Contains(x.Id)).ToDictionaryAsync(x => x.Id, x => x.SnapshotProductName ?? x.SnapshotProductCode ?? "—", cancellationToken);
        List<CustomerReturnRequestView> views = rows.Select(x => new CustomerReturnRequestView(x.Id, customerId, "—", orderId, "—", x.OrderItemId, items.TryGetValue(x.OrderItemId, out var it) ? it : "—", x.Quantity, x.UomCode, x.ReasonCode, x.ReasonText, x.Status.ToString(), x.DecisionReason, x.RequestedAtUtc, x.DecidedAtUtc, x.Version)).ToList();
        return Result.Success<IReadOnlyList<CustomerReturnRequestView>>(views);
    }
}

public sealed partial class LogisticsAdministration
{
    // تسویهٔ بازپرداخت مرجوعی: تبضید → اعتبار جایگزین؛ RefundToSource → برگشت به درگاه + مابقی کیف پول؛ پیش‌فرض → کیف پول
    // در برگشتِ کاملِ کل سفارش، هزینهٔ ارسالِ اسنپ‌شات هم به بازپرداخت اضافه می‌شود
    private async Task<decimal> SettleReturnRefundInsideTransactionAsync(ShipmentReturn r, Guid orderId, OrderItem item, string? refundMode, CancellationToken t)
    {
        decimal itemShare = 0m;
        var itemPrice = await (from its in db.OrderItemPriceSnapshots.AsNoTracking()
                               join os in db.OrderPriceSnapshots.AsNoTracking() on new { C = its.CompanyId, S = its.OrderPriceSnapshotId } equals new { C = os.CompanyId, S = os.Id }
                               where its.OrderItemId == r.OrderItemId && os.IsCurrent && os.IsFinalized
                               select (decimal?)its.FinalTotal).FirstOrDefaultAsync(t);
        var itemQty = await db.OrderItems.AsNoTracking().Where(x => x.Id == r.OrderItemId).Select(x => (decimal?)x.Quantity).FirstOrDefaultAsync(t);
        if (itemPrice is { } && itemQty is { } && itemQty > 0) itemShare = System.Math.Round(itemPrice.Value * r.Quantity / itemQty.Value, 0);

        decimal shippingShare = 0m;
        if (await OrderFullyReturnedAfterAsync(orderId, r, t))
        {
            var shipping = await (from os in db.OrderPriceSnapshots.AsNoTracking()
                                  where os.CompanyId == Company && os.OrderId == orderId && os.IsCurrent && os.IsFinalized
                                  select (decimal?)os.ShippingTotal).FirstOrDefaultAsync(t);
            shippingShare = shipping ?? 0m;
        }
        decimal total = itemShare + shippingShare;
        if (total <= 0) return 0m;

        string mode = string.IsNullOrWhiteSpace(refundMode) ? "Wallet" : refundMode;
        if (mode == "Exchange")
        {
            Result<Domain.Customers.CustomerWalletTransaction> credit = Domain.Customers.CustomerWalletTransaction.Create(
                Guid.NewGuid(), Company, await CustomerOfOrderAsync(orderId, t), Domain.Customers.CustomerWalletDirection.Credit, total,
                BARANG.Core.Application.Customers.WalletPolicy.CurrencyCode, "exchange_credit", $"rma:{r.Id:N}", orderId, Now);
            if (credit.IsFailure) { Log("logistics.return.refund_failed", r.Id); return 0m; }
            db.Add(credit.Value);
            Log("logistics.return.exchange_credit", r.Id);
            return total;
        }
        if (mode == "GatewaySource")
        {
            var reversalResult = await FinanceAdministration.ReverseGatewayPaymentsPartialInsideTransactionAsync(db, orderId, total, $"rma:{r.Id:N}", Actor, Now, t);
            decimal refundedViaGateway = reversalResult.IsSuccess ? reversalResult.Value.Total : 0m;
            var reversedList = reversalResult.IsSuccess ? reversalResult.Value.Reversed : [];
            foreach (var (method, reference, amount) in reversedList)
            {
                if (method != "zarinpal" || string.IsNullOrWhiteSpace(reference)) continue;
                try
                {
                    var receipt = await Gateway.RefundAsync(reference, amount, t);
                    Log(receipt.IsSuccess ? "logistics.return.gateway_refunded" : "logistics.return.gateway_refund_http_failed", r.Id);
                }
                catch (Exception) { Log("logistics.return.gateway_refund_http_failed", r.Id); }
            }
            decimal remainder = total - refundedViaGateway;
            if (remainder > 0)
            {
                Result<Domain.Customers.CustomerWalletTransaction> rest = Domain.Customers.CustomerWalletTransaction.Create(
                    Guid.NewGuid(), Company, await CustomerOfOrderAsync(orderId, t), Domain.Customers.CustomerWalletDirection.Credit, remainder,
                    BARANG.Core.Application.Customers.WalletPolicy.CurrencyCode, "rma_refund", $"rma:{r.Id:N}", orderId, Now);
                if (rest.IsSuccess) db.Add(rest.Value);
            }
            return total;
        }
        Result<Domain.Customers.CustomerWalletTransaction> wallet = Domain.Customers.CustomerWalletTransaction.Create(
            Guid.NewGuid(), Company, await CustomerOfOrderAsync(orderId, t), Domain.Customers.CustomerWalletDirection.Credit, total,
            BARANG.Core.Application.Customers.WalletPolicy.CurrencyCode, "rma_refund", $"rma:{r.Id:N}", orderId, Now);
        if (wallet.IsFailure) { Log("logistics.return.refund_failed", r.Id); return 0m; }
        db.Add(wallet.Value);
        return total;
    }

    // آیا پس از این مرجوعی، همهٔ اقلام سفارش به‌طور کامل برگشته‌اند؟
    private async Task<bool> OrderFullyReturnedAfterAsync(Guid orderId, ShipmentReturn current, CancellationToken t)
    {
        var items = await db.OrderItems.AsNoTracking().Where(x => x.CompanyId == Company && x.OrderId == orderId && x.IsActive).Select(x => new { x.Id, x.Quantity }).ToListAsync(t);
        foreach (var it in items)
        {
            decimal shipped = await (from sp in db.ShipmentPackages.AsNoTracking()
                                     join p in db.PackageItems.AsNoTracking() on new { C = sp.CompanyId, P = sp.PackageId } equals new { C = p.CompanyId, P = p.PackageId }
                                     join sh in db.Shipments.AsNoTracking() on sp.ShipmentId equals sh.Id
                                     where sh.CompanyId == Company && sh.OrderId == orderId && p.OrderItemId == it.Id
                                     select p.Quantity).SumAsync(t);
            decimal returned = await db.Set<ShipmentReturn>().AsNoTracking().Where(x => x.OrderId == orderId && x.OrderItemId == it.Id).SumAsync(x => (decimal?)x.Quantity, t) ?? 0m;
            decimal effective = it.Id == current.OrderItemId ? returned : returned;
            if (shipped > 0 && effective < shipped) return false;
        }
        return items.Count > 0;
    }

    private async Task<Guid> CustomerOfOrderAsync(Guid orderId, CancellationToken t) => await db.Orders.AsNoTracking().Where(x => x.CompanyId == Company && x.Id == orderId).Select(x => x.CustomerId).FirstOrDefaultAsync(t);
}
