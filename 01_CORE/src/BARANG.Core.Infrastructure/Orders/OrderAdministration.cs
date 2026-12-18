using BARANG.Core.Application.Abstractions.Actors;
using BARANG.Core.Application.Abstractions.Companies;
using BARANG.Core.Application.Abstractions.Transactions;
using BARANG.Core.Application.Auditing;
using BARANG.Core.Application.Orders;
using BARANG.Core.Domain.Catalog;
using BARANG.Core.Domain.Common;
using BARANG.Core.Domain.Customers;
using BARANG.Core.Domain.Orders;
using BARANG.Core.Domain.BusinessAnalysis;
using BARANG.Core.Infrastructure.Persistence;
using BARANG.Core.Application.Pricing;
using BARANG.Core.Application.Workflow;
using BARANG.Core.Infrastructure.Inventory;
using BARANG.Core.Infrastructure.Finance;
using BARANG.Core.Infrastructure.Production;
using Microsoft.Extensions.Configuration;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using BARANG.Core.Domain.Finance;
using BARANG.Core.Domain.Pricing;
using BARANG.Core.Application.Customers;
using AddressCommand = BARANG.Core.Application.Orders.AddressCommand;

namespace BARANG.Core.Infrastructure.Orders;
#pragma warning disable CA1725

public sealed class OrderAdministration(CoreDbContext db, ITransactionExecutor tx, ICompanyContext company, ICurrentActor actor, IAuditWriter audit, TimeProvider time, IOrderPricingEngine pricing, IWorkflowDefinitionRuntime workflow, InventoryAdministration inventory, BARANG.Core.Application.Background.INotificationAdministration notifications, Microsoft.Extensions.Configuration.IConfiguration configuration, System.Collections.Generic.IEnumerable<BARANG.Core.Application.Finance.IOnlinePaymentGateway> paymentGateways) : IOrderAdministration
{
    private readonly int? referralRewardCap = configuration.GetValue<int?>("Wallet:ReferralRewardMaxPerReferrer");
    private Guid Company => company.RequireCompanyId(); private Guid Actor => Guid.TryParse(actor.Actor.UserId, out Guid id) ? id : throw new InvalidOperationException("Authenticated user required."); private DateTimeOffset Now => time.GetUtcNow();

    public Task<Result<OrderView>> CreateDraftAsync(CreateDraftCommand c, CancellationToken ct) => tx.ExecuteAsync(async t => { if (!await ValidHeader(c.BranchId, c.CustomerId, t)) return Result.Failure<OrderView>(OrderErrors.InvalidCustomer); if (c.ExternalReference is not null && await db.Orders.AnyAsync(x => x.Source == c.Source && x.ExternalReference == c.ExternalReference.Trim(), t)) return Result.Failure<OrderView>(OrderErrors.DuplicateExternalReference); Result<Order> r = Order.CreateDraft(Guid.NewGuid(), Company, c.BranchId, c.CustomerId, c.Source, c.ExternalReference, c.OrderDate, c.RequestedDeliveryDate, Actor, Now); if (r.IsFailure) return Result.Failure<OrderView>(r.Error); db.Orders.Add(r.Value); Timeline(r.Value, "DraftCreated"); Log("order.draft.created", r.Value.Id); // کپی خودکار نشانی پیش‌فرض فعال مشتری وقتی نشانی صریح ارسال نشده (سفارش تلفنی/B2B)
 if (c.ShippingAddress is null) { Domain.Customers.CustomerAddress? defAddr = await db.CustomerAddresses.AsNoTracking().SingleOrDefaultAsync(x => x.CustomerId == c.CustomerId && x.IsActive && x.IsDefault, t); if (defAddr is not null) c = c with { ShippingAddress = new AddressCommand(defAddr.Id, defAddr.RecipientName ?? "گیرنده", defAddr.RecipientPhone ?? defAddr.RecipientMobile, defAddr.CountryCode, defAddr.ProvinceCode, defAddr.CityCode, defAddr.District, defAddr.AddressLine1, defAddr.AddressLine2, defAddr.PostalCode) }; } if (c.ShippingAddress is not null) { Result<OrderAddressSnapshot> a = await BuildAddress(r.Value, c.ShippingAddress, t); if (a.IsFailure) return Result.Failure<OrderView>(a.Error); db.OrderAddressSnapshots.Add(a.Value); r.Value.AttachShipping(a.Value.Id, Now); } return Result.Success(await View(r.Value, t)); }, ct);
    public Task<Result<OrderView>> GetAsync(Guid id, CancellationToken ct) => tx.ExecuteAsync(async t => { Order? x = await db.Orders.AsNoTracking().SingleOrDefaultAsync(o => o.Id == id, t); return x is null ? Result.Failure<OrderView>(OrderErrors.NotFound) : Result.Success(await View(x, t, true)); }, ct);
    public Task<Result<OrderView>> EditDraftAsync(Guid id, EditDraftCommand c, CancellationToken ct) => tx.ExecuteAsync(async t => { Order? x = await db.Orders.SingleOrDefaultAsync(o => o.Id == id, t); if (x is null) return Result.Failure<OrderView>(OrderErrors.NotFound); if (x.Version != c.Version) return Result.Failure<OrderView>(OrderErrors.Concurrency); if (!await ValidHeader(c.BranchId, c.CustomerId, t)) return Result.Failure<OrderView>(OrderErrors.InvalidCustomer); Result r = x.EditDraft(c.BranchId, c.CustomerId, c.OrderDate, c.RequestedDeliveryDate, c.ExternalReference, Now); if (r.IsFailure) return Result.Failure<OrderView>(r.Error); Timeline(x, "HeaderUpdated"); Log("order.updated", id); return Result.Success(await View(x, t)); }, ct);
    public Task<Result<OrderView>> SetShippingAsync(Guid id, AddressCommand c, CancellationToken ct) => tx.ExecuteAsync(async t => { Order? o = await db.Orders.SingleOrDefaultAsync(x => x.Id == id, t); if (o is null) return Result.Failure<OrderView>(OrderErrors.NotFound); if (o.Status != OrderStatus.Draft) return Result.Failure<OrderView>(OrderErrors.NotDraft); OrderAddressSnapshot? a = await db.OrderAddressSnapshots.SingleOrDefaultAsync(x => x.OrderId == id, t); if (a is null) { Result<OrderAddressSnapshot> made = await BuildAddress(o, c, t); if (made.IsFailure) return Result.Failure<OrderView>(made.Error); a = made.Value; db.Add(a); o.AttachShipping(a.Id, Now); } else { if (a.Version != c.Version) return Result.Failure<OrderView>(OrderErrors.Concurrency); Result r = a.Update(c.RecipientName, c.RecipientPhone, c.CountryCode, c.Province, c.City, c.District, c.AddressLine1, c.AddressLine2, c.PostalCode, Now); if (r.IsFailure) return Result.Failure<OrderView>(r.Error); } Timeline(o, "ShippingAddressUpdated"); Log("order.updated", id); return Result.Success(await View(o, t)); }, ct);
    public Task<Result<OrderItemView>> AddItemAsync(Guid orderId, ItemCommand c, CancellationToken ct) => tx.ExecuteAsync(async t => { Order? o = await Draft(orderId, t); if (o is null) return Result.Failure<OrderItemView>(OrderErrors.NotDraft); if (!await ValidProduct(c.ProductId, c.ProductVariantId, t)) return Result.Failure<OrderItemView>(OrderErrors.InvalidVariant); int line = (await db.OrderItems.Where(x => x.OrderId == orderId).MaxAsync(x => (int?)x.LineNumber, t) ?? 0) + 1; Result<OrderItem> r = OrderItem.Create(Guid.NewGuid(), Company, orderId, line, c.ProductId, c.ProductVariantId, c.Quantity, c.Notes, Now); if (r.IsFailure) return Result.Failure<OrderItemView>(r.Error); db.Add(r.Value); Timeline(o, "ItemAdded", r.Value.Id); Log("order.item.added", r.Value.Id); return Result.Success(await ItemView(r.Value, t)); }, ct);
    public Task<Result<OrderItemView>> UpdateItemAsync(Guid orderId, Guid itemId, ItemCommand c, CancellationToken ct) => tx.ExecuteAsync(async t => { if (await Draft(orderId, t) is not Order o) return Result.Failure<OrderItemView>(OrderErrors.NotDraft); OrderItem? x = await db.OrderItems.SingleOrDefaultAsync(i => i.Id == itemId && i.OrderId == orderId, t); if (x is null) return Result.Failure<OrderItemView>(OrderErrors.NotFound); if (x.Version != c.Version) return Result.Failure<OrderItemView>(OrderErrors.Concurrency); if (x.ProductId != c.ProductId || x.ProductVariantId != c.ProductVariantId) return Result.Failure<OrderItemView>(OrderErrors.InvalidProduct); Result r = x.Update(c.Quantity, c.Notes, Now); if (r.IsFailure) return Result.Failure<OrderItemView>(r.Error); Timeline(o, "ItemUpdated", itemId); Log("order.item.updated", itemId); return Result.Success(await ItemView(x, t)); }, ct);
    public Task<Result> RemoveItemAsync(Guid orderId, Guid itemId, long version, CancellationToken ct) => tx.ExecuteAsync(async t => { if (await Draft(orderId, t) is not Order o) return Result.Failure(OrderErrors.NotDraft); OrderItem? x = await db.OrderItems.SingleOrDefaultAsync(i => i.Id == itemId && i.OrderId == orderId, t); if (x is null) return Result.Failure(OrderErrors.NotFound); if (x.Version != version) return Result.Failure(OrderErrors.Concurrency); x.Remove(Now); foreach (OrderPrintOperation p in await db.OrderPrintOperations.Where(p => p.OrderItemId == itemId && p.IsActive).ToListAsync(t)) p.Remove(Now); Timeline(o, "ItemRemoved", itemId); Log("order.item.removed", itemId); return Result.Success(); }, ct);
    public Task<Result<OrderPrintOperationView>> AddPrintAsync(Guid orderId, Guid itemId, PrintOperationCommand c, CancellationToken ct) => tx.ExecuteAsync(async t => { if (await Draft(orderId, t) is not Order o || !await db.OrderItems.AnyAsync(x => x.Id == itemId && x.OrderId == orderId && x.IsActive, t)) return Result.Failure<OrderPrintOperationView>(OrderErrors.NotDraft); if (!await ValidPrintMethod(c.PrintMethodCode, t)) return Result.Failure<OrderPrintOperationView>(OrderErrors.InvalidPrintMethod); Result refs = await ValidReferences(c.ArtworkVersionId, c.FileVersionId, t); if (refs.IsFailure) return Result.Failure<OrderPrintOperationView>(refs.Error); Result<OrderPrintOperation> r = OrderPrintOperation.Create(Guid.NewGuid(), Company, orderId, itemId, c.Sequence, c.PrintPositionCode, c.PrintMethodCode, c.Width, c.Height, c.ArtworkVersionId, c.FileVersionId, c.Notes, Now); if (r.IsFailure) return Result.Failure<OrderPrintOperationView>(r.Error); if (await db.OrderPrintOperations.AnyAsync(x => x.OrderItemId == itemId && x.Sequence == c.Sequence && x.IsActive, t)) return Result.Failure<OrderPrintOperationView>(OrderErrors.InvalidData); db.Add(r.Value); Timeline(o, "PrintOperationAdded", r.Value.Id); Log("order.print.added", r.Value.Id); return Result.Success(PrintView(r.Value)); }, ct);
    public Task<Result<OrderPrintOperationView>> UpdatePrintAsync(Guid orderId, Guid itemId, Guid operationId, PrintOperationCommand c, CancellationToken ct) => tx.ExecuteAsync(async t => { if (await Draft(orderId, t) is not Order o) return Result.Failure<OrderPrintOperationView>(OrderErrors.NotDraft); OrderPrintOperation? x = await db.OrderPrintOperations.SingleOrDefaultAsync(p => p.Id == operationId && p.OrderItemId == itemId, t); if (x is null) return Result.Failure<OrderPrintOperationView>(OrderErrors.NotFound); if (x.Version != c.Version) return Result.Failure<OrderPrintOperationView>(OrderErrors.Concurrency); if (!await ValidPrintMethod(c.PrintMethodCode, t)) return Result.Failure<OrderPrintOperationView>(OrderErrors.InvalidPrintMethod); Result refs = await ValidReferences(c.ArtworkVersionId, c.FileVersionId, t); if (refs.IsFailure) return Result.Failure<OrderPrintOperationView>(refs.Error); Result r = x.Update(c.Sequence, c.PrintPositionCode, c.PrintMethodCode, c.Width, c.Height, c.ArtworkVersionId, c.FileVersionId, c.Notes, Now); if (r.IsFailure) return Result.Failure<OrderPrintOperationView>(r.Error); Timeline(o, "PrintOperationUpdated", x.Id); Log("order.print.updated", x.Id); return Result.Success(PrintView(x)); }, ct);
    public Task<Result> RemovePrintAsync(Guid orderId, Guid itemId, Guid operationId, long version, CancellationToken ct) => tx.ExecuteAsync(async t => { if (await Draft(orderId, t) is not Order o) return Result.Failure(OrderErrors.NotDraft); OrderPrintOperation? x = await db.OrderPrintOperations.SingleOrDefaultAsync(p => p.Id == operationId && p.OrderItemId == itemId, t); if (x is null) return Result.Failure(OrderErrors.NotFound); if (x.Version != version) return Result.Failure(OrderErrors.Concurrency); x.Remove(Now); Timeline(o, "PrintOperationRemoved", x.Id); Log("order.print.removed", x.Id); return Result.Success(); }, ct);
    public Task<Result<IReadOnlyList<OrderValidationIssue>>> ValidateAsync(Guid id, CancellationToken ct) => tx.ExecuteAsync(async t => { Order? o = await db.Orders.AsNoTracking().SingleOrDefaultAsync(x => x.Id == id, t); if (o is null) return Result.Failure<IReadOnlyList<OrderValidationIssue>>(OrderErrors.NotFound); return Result.Success<IReadOnlyList<OrderValidationIssue>>(await Issues(o, t)); }, ct);
 public Task<Result<OrderView>> SubmitAsync(Guid id, long version, CancellationToken ct) => tx.ExecuteAsync(async t => { Order? o = await db.Orders.SingleOrDefaultAsync(x => x.Id == id, t); if (o is null) return Result.Failure<OrderView>(OrderErrors.NotFound); if (o.Status == OrderStatus.Submitted) return Result.Success(await View(o, t)); if (o.Version != version) return Result.Failure<OrderView>(OrderErrors.Concurrency); if (o.Status != OrderStatus.Draft) return Result.Failure<OrderView>(OrderErrors.InvalidTransition); IReadOnlyList<OrderValidationIssue> issues = await Issues(o, t); if (issues.Count > 0) return Result.Failure<OrderView>(OrderErrors.Incomplete); List<OrderItem> items = await db.OrderItems.Where(x => x.OrderId == id && x.IsActive).ToListAsync(t); foreach (OrderItem item in items) { Product p = await db.Products.SingleAsync(x => x.Id == item.ProductId, t); ProductVariant v = await db.ProductVariants.SingleAsync(x => x.Id == item.ProductVariantId, t); item.Freeze(p.ProductCode, p.Name, v.Sku, v.DisplayName, v.SizeCode, v.ColorCode, p.UnitOfMeasureCode, Now); ProductTechnicalProfile? pp=await db.ProductTechnicalProfiles.AsNoTracking().SingleOrDefaultAsync(x=>x.ProductId==p.Id&&x.ProductVariantId==null,t); ProductTechnicalProfile? vp=await db.ProductTechnicalProfiles.AsNoTracking().SingleOrDefaultAsync(x=>x.ProductId==p.Id&&x.ProductVariantId==v.Id,t); db.OrderItemTechnicalSnapshots.Add(OrderItemTechnicalSnapshot.Create(Company,item.Id,pp,vp,Now)); } Result<OrderPricingView> priced = await pricing.CalculateInsideTransactionAsync(o, true, null, t); if (priced.IsFailure) return Result.Failure<OrderView>(priced.Error); await using System.Data.Common.DbCommand command = db.Database.GetDbConnection().CreateCommand(); command.CommandText = "SELECT nextval('barang.order_number_seq')"; command.Transaction = db.Database.CurrentTransaction!.GetDbTransaction(); long seq = Convert.ToInt64(await command.ExecuteScalarAsync(t), System.Globalization.CultureInfo.InvariantCulture); string number = $"ORD-{Now.Year}-{seq:0000000000}"; Result r = o.Submit(number, Now); if (r.IsFailure) return Result.Failure<OrderView>(r.Error); Result<object> started=await workflow.StartInsideTransactionAsync(o.Id,t);if(started.IsFailure)return Result.Failure<OrderView>(started.Error); await notifications.PublishBusinessEventInsideTransactionAsync("order.submitted",o.Id.ToString("N"),"order.submitted",new{orderId=o.Id,orderNumber=number},"workflow.task.claim",t); Timeline(o, "Submitted"); Log("order.submitted", o.Id); Log("order.status.changed", o.Id); return Result.Success(await View(o, t)); }, ct);
    // هسته مشترک چک‌اوت (داخل تراکنش فراخوانی‌کننده): wallet یا gateway؛ برای PayAll چندسفارشی هم استفاده می‌شود
    private async Task<Result<OrderCheckoutView>> CheckoutCoreAsync(Guid id, bool wallet, long expectedVersion, CancellationToken t)
    { Order? o = await db.Orders.SingleOrDefaultAsync(x => x.Id == id, t); if (o is null) return Result.Failure<OrderCheckoutView>(OrderErrors.NotFound); if (expectedVersion >= 0 && o.Version != expectedVersion) return Result.Failure<OrderCheckoutView>(OrderErrors.Concurrency); if (o.Status == OrderStatus.Submitted) return Result.Failure<OrderCheckoutView>(WalletErrors.AlreadyPaid); if (o.Status != OrderStatus.Draft) return Result.Failure<OrderCheckoutView>(OrderErrors.InvalidTransition); IReadOnlyList<OrderValidationIssue> issues = await Issues(o, t); if (issues.Count > 0) return Result.Failure<OrderCheckoutView>(OrderErrors.Incomplete); List<OrderItem> items = await db.OrderItems.Where(x => x.OrderId == id && x.IsActive).ToListAsync(t); foreach (OrderItem item in items) { Product p = await db.Products.SingleAsync(x => x.Id == item.ProductId, t); ProductVariant v = await db.ProductVariants.SingleAsync(x => x.Id == item.ProductVariantId, t); item.Freeze(p.ProductCode, p.Name, v.Sku, v.DisplayName, v.SizeCode, v.ColorCode, p.UnitOfMeasureCode, Now); ProductTechnicalProfile? pp = await db.ProductTechnicalProfiles.AsNoTracking().SingleOrDefaultAsync(x => x.ProductId == p.Id && x.ProductVariantId == null, t); ProductTechnicalProfile? vp = await db.ProductTechnicalProfiles.AsNoTracking().SingleOrDefaultAsync(x => x.ProductId == p.Id && x.ProductVariantId == v.Id, t); db.OrderItemTechnicalSnapshots.Add(OrderItemTechnicalSnapshot.Create(Company, item.Id, pp, vp, Now)); } Result<OrderPricingView> priced = await pricing.CalculateInsideTransactionAsync(o, true, null, t); if (priced.IsFailure) return Result.Failure<OrderCheckoutView>(priced.Error); if (!priced.Value.IsFinalized) return Result.Failure<OrderCheckoutView>(WalletErrors.PricingRequired); await BARANG.Core.Infrastructure.Customers.WalletAdministration.LockCustomerAsync(db, o.CustomerId, t); decimal paid = await db.Payments.AsNoTracking().Where(x => x.OrderId == id && x.RecordType == PaymentRecordType.Payment).SumAsync(x => (decimal?)x.Amount, t) ?? 0m; decimal reversed = await db.Payments.AsNoTracking().Where(x => x.OrderId == id && x.RecordType == PaymentRecordType.Reversal).SumAsync(x => (decimal?)x.Amount, t) ?? 0m; decimal remaining = priced.Value.FinalTotal - (paid - reversed); if (remaining <= 0) { // سفارش صفر-تومانی یا پرداخت‌شده: بدون پرداخت جدید نهایی می‌شود
 OrderFinancialState? zstate = await db.OrderFinancialStates.SingleOrDefaultAsync(x => x.OrderId == id, t); if (zstate is null) { zstate = OrderFinancialState.Create(Company, id, Now); db.Add(zstate); } Result ztr = zstate.Transition(FinancialStatus.Approved, remaining < 0 ? "finalize: overpaid" : "finalize: zero-total order", Actor, zstate.Version, Now, priced.Value.Id); if (ztr.IsFailure) return Result.Failure<OrderCheckoutView>(ztr.Error); return await SubmitAndFinalizeAsync(o, priced.Value, items, t); } decimal balance = await BARANG.Core.Infrastructure.Customers.WalletAdministration.BalanceAsync(db, o.CustomerId, t); Payment payment; decimal balanceAfter; if (wallet) { if (balance < remaining) return Result.Failure<OrderCheckoutView>(WalletErrors.InsufficientBalance); Result<CustomerWalletTransaction> debit = CustomerWalletTransaction.Create(Guid.NewGuid(), Company, o.CustomerId, CustomerWalletDirection.Debit, remaining, WalletPolicy.CurrencyCode, WalletPolicy.ReasonPurchase, $"checkout:{id:N}", id, Now); if (debit.IsFailure) return Result.Failure<OrderCheckoutView>(debit.Error); db.Add(debit.Value); Result<Payment> walletPayment = Payment.Register(Company, id, WalletPolicy.PaymentMethodWallet, remaining, priced.Value.CurrencyCode, $"wallet:{Guid.NewGuid():N}", Now, Actor, Now); if (walletPayment.IsFailure) return Result.Failure<OrderCheckoutView>(walletPayment.Error); payment = walletPayment.Value; db.Add(payment); balanceAfter = balance - remaining; } else { Result<Payment> gatewayPayment = Payment.Register(Company, id, "gateway-mock", remaining, priced.Value.CurrencyCode, $"MOCK-{Guid.NewGuid():N}", Now, Actor, Now); if (gatewayPayment.IsFailure) return Result.Failure<OrderCheckoutView>(gatewayPayment.Error); payment = gatewayPayment.Value; db.Add(payment); balanceAfter = 0m; } OrderFinancialState? state = await db.OrderFinancialStates.SingleOrDefaultAsync(x => x.OrderId == id, t); if (state is null) { state = OrderFinancialState.Create(Company, id, Now); db.Add(state); } Result approvedState = state.Transition(FinancialStatus.Approved, wallet ? $"wallet payment {remaining:N0} {priced.Value.CurrencyCode}" : $"gateway (mock) payment {remaining:N0} {priced.Value.CurrencyCode}", Actor, state.Version, Now, priced.Value.Id); if (approvedState.IsFailure) return Result.Failure<OrderCheckoutView>(WalletErrors.OrderNotEligible); Result<OrderCheckoutView> submitted = await SubmitAndFinalizeAsync(o, priced.Value, items, t); if (submitted.IsFailure) return submitted; return Result.Success(new OrderCheckoutView(submitted.Value.Order, remaining, priced.Value.CurrencyCode, balanceAfter, payment.Id)); }

    // پرداخت یکجای سرور-ساید (PayAll اتمیک): همه سفارش‌های داده‌شده در «یک تراکنش» تسویه می‌شوند؛
    // کیف‌پول اول و در صورت کسری، درگاه. شکست هر سفارش = بازگشت کل دسته.
    public Task<Result<IReadOnlyList<OrderCheckoutView>>> CheckoutBatchAsync(IReadOnlyList<Guid> orderIds, bool preferWallet, CancellationToken ct) => tx.ExecuteAsync(async t =>
    {
        if (orderIds.Count == 0) return Result.Failure<IReadOnlyList<OrderCheckoutView>>(OrderErrors.InvalidData);
        List<OrderCheckoutView> results = [];
        foreach (Guid id in orderIds)
        {
            Result<OrderCheckoutView> attempt = await CheckoutCoreAsync(id, preferWallet, -1, t);
            if (attempt.IsFailure && preferWallet && attempt.Error.Code == WalletErrors.InsufficientBalance.Code) attempt = await CheckoutCoreAsync(id, wallet: false, -1, t);
            if (attempt.IsFailure) return Result.Failure<IReadOnlyList<OrderCheckoutView>>(attempt.Error);
            results.Add(attempt.Value);
        }
        return Result.Success<IReadOnlyList<OrderCheckoutView>>(results);
    }, ct);

    public Task<Result<OrderCheckoutView>> CheckoutWithWalletAsync(Guid id, long version, CancellationToken ct) => tx.ExecuteAsync(t => CheckoutCoreAsync(id, wallet: true, version, t), ct);
    public Task<Result<OrderCheckoutView>> CheckoutWithGatewayMockAsync(Guid id, long version, CancellationToken ct) => tx.ExecuteAsync(async t => { // درگاه ماک فقط با کانفیگ صریح فعال می‌شود؛ در تولید بدون درگاه واقعی، پرداخت بی‌پول ممکن نیست
 if (!configuration.GetValue<bool>("Payments:MockGateway:Enabled", false)) return Result.Failure<OrderCheckoutView>(BARANG.Core.Application.Finance.GatewayPaymentErrors.MockDisabled); return await CheckoutCoreAsync(id, wallet: false, version, t); }, ct);

    // پرداخت درگاه آنلاین واقعی: (۱) آغاز → رکورد Pending با authority و URL بازگشت؛
    // (۲) پس از verify سمت درگاه (خارج از تراکنش DB)، تسویه و ثبت نهایی سفارش.
    public Task<Result<BARANG.Core.Application.Finance.GatewayPaymentRequest>> StartGatewayCheckoutAsync(Guid id, long version, string gateway, CancellationToken ct) => tx.ExecuteAsync(async t =>
    {
        BARANG.Core.Application.Finance.IOnlinePaymentGateway? gw = paymentGateways.FirstOrDefault(x => x.Name == (string.IsNullOrWhiteSpace(gateway) ? "zarinpal" : gateway.Trim().ToLowerInvariant()));
        if (gw is null) return Result.Failure<BARANG.Core.Application.Finance.GatewayPaymentRequest>(BARANG.Core.Application.Finance.GatewayPaymentErrors.Disabled);
        Order? o = await db.Orders.SingleOrDefaultAsync(x => x.Id == id, t); if (o is null) return Result.Failure<BARANG.Core.Application.Finance.GatewayPaymentRequest>(OrderErrors.NotFound);
        if (version >= 0 && o.Version != version) return Result.Failure<BARANG.Core.Application.Finance.GatewayPaymentRequest>(OrderErrors.Concurrency);
        if (o.Status != OrderStatus.Draft) return Result.Failure<BARANG.Core.Application.Finance.GatewayPaymentRequest>(OrderErrors.InvalidTransition);
        if (await Issues(o, t) is { Count: > 0 }) return Result.Failure<BARANG.Core.Application.Finance.GatewayPaymentRequest>(OrderErrors.Incomplete);
        // رقابت چند-درخواست همزمان: پرداخت Pending بازِ همین سفارش مانع شروع دوباره است
        bool pendingOpen = await db.Payments.AsNoTracking().AnyAsync(x => x.OrderId == id && x.RecordType == PaymentRecordType.Payment && x.Status == PaymentStatus.Pending && x.PaymentMethodCode.StartsWith("gateway-"), t);
        if (pendingOpen) return Result.Failure<BARANG.Core.Application.Finance.GatewayPaymentRequest>(WalletErrors.AlreadyPaid);
        Result<OrderPricingView> priced = await pricing.CalculateInsideTransactionAsync(o, true, null, t);
        if (priced.IsFailure) return Result.Failure<BARANG.Core.Application.Finance.GatewayPaymentRequest>(priced.Error);
        if (!priced.Value.IsFinalized) return Result.Failure<BARANG.Core.Application.Finance.GatewayPaymentRequest>(WalletErrors.PricingRequired);
        decimal netPaid = await NetPaidAsync(id, t);
        decimal remaining = priced.Value.FinalTotal - netPaid;
        if (remaining <= 0) return Result.Failure<BARANG.Core.Application.Finance.GatewayPaymentRequest>(BARANG.Core.Application.Finance.GatewayPaymentErrors.NotRequired);
        string callback = configuration.GetValue<string>("Payments:GatewayCallbackUrl", string.Empty);
        if (string.IsNullOrWhiteSpace(callback)) return Result.Failure<BARANG.Core.Application.Finance.GatewayPaymentRequest>(BARANG.Core.Application.Finance.GatewayPaymentErrors.Disabled);
        Result<BARANG.Core.Application.Finance.GatewayPaymentRequest> request = await gw.CreatePaymentAsync(new BARANG.Core.Application.Finance.GatewayPaymentInput(id, remaining, priced.Value.CurrencyCode, callback, $"پرداخت سفارش {o.OrderNumber}"), t);
        if (request.IsFailure) return Result.Failure<BARANG.Core.Application.Finance.GatewayPaymentRequest>(request.Error);
        Result<Payment> pendingPayment = Payment.RegisterPending(Company, id, "gateway-" + gw.Name, remaining, priced.Value.CurrencyCode, request.Value.Authority, Actor, Now);
        if (pendingPayment.IsFailure) return Result.Failure<BARANG.Core.Application.Finance.GatewayPaymentRequest>(pendingPayment.Error);
        db.Add(pendingPayment.Value); Log("order.gateway.started", id);
        await db.SaveChangesAsync(t);
        return Result.Success(request.Value);
    }, ct);

    public async Task<Result<OrderCheckoutView>> CompleteGatewayPaymentAsync(string gateway, string authority, string? referenceId, CancellationToken ct)
    {
        string name = string.IsNullOrWhiteSpace(gateway) ? "zarinpal" : gateway.Trim().ToLowerInvariant();
        BARANG.Core.Application.Finance.IOnlinePaymentGateway? gw = paymentGateways.FirstOrDefault(x => x.Name == name);
        if (gw is null) return Result.Failure<OrderCheckoutView>(BARANG.Core.Application.Finance.GatewayPaymentErrors.Disabled);
        Payment? pending = await db.Payments.AsNoTracking().SingleOrDefaultAsync(x => x.ReferenceNumber == authority && x.PaymentMethodCode == "gateway-" + name && x.Status == PaymentStatus.Pending, ct);
        if (pending is null)
        {
            // idempotency: تکمیل تکراری کال‌بک فقط نتیجهٔ موفق برمی‌گرداند
            Payment? done = await db.Payments.AsNoTracking().FirstOrDefaultAsync(x => x.ReferenceNumber != null && x.ReferenceNumber.StartsWith(authority) && x.PaymentMethodCode == "gateway-" + name && x.Status == PaymentStatus.Completed, ct);
            if (done is null) return Result.Failure<OrderCheckoutView>(BARANG.Core.Application.Finance.GatewayPaymentErrors.PaymentNotFound);
            Order? settled = await db.Orders.AsNoTracking().SingleOrDefaultAsync(x => x.Id == done.OrderId, ct);
            return settled is null ? Result.Failure<OrderCheckoutView>(OrderErrors.NotFound) : Result.Success(new OrderCheckoutView(await View(settled, ct), done.Amount, done.CurrencyCode, 0m, done.Id));
        }
        Result<BARANG.Core.Application.Finance.GatewayVerification> verification = await gw.VerifyAsync(authority, pending.Amount, ct);
        if (verification.IsFailure) return Result.Failure<OrderCheckoutView>(verification.Error);
        if (!verification.Value.Success) return Result.Failure<OrderCheckoutView>(BARANG.Core.Application.Finance.GatewayPaymentErrors.VerifyFailed);
        return await tx.ExecuteAsync(async t =>
        {
            Order? o = await db.Orders.SingleOrDefaultAsync(x => x.Id == pending.OrderId, t);
            if (o is null) return Result.Failure<OrderCheckoutView>(OrderErrors.NotFound);
            if (o.Status != OrderStatus.Draft) return Result.Failure<OrderCheckoutView>(OrderErrors.InvalidTransition);
            if (await Issues(o, t) is { Count: > 0 }) return Result.Failure<OrderCheckoutView>(OrderErrors.Incomplete);
            Payment tracked = await db.Payments.SingleAsync(x => x.Id == pending.Id, t);
            Result<OrderPricingView> priced = await pricing.CalculateInsideTransactionAsync(o, true, null, t);
            if (priced.IsFailure) return Result.Failure<OrderCheckoutView>(priced.Error);
            Guid? currentSnapshot = await CurrentFinalizedSnapshotIdAsync(pending.OrderId, t);
            if (priced.Value.Id != currentSnapshot || priced.Value.FinalTotal - await NetPaidAsync(pending.OrderId, t, tracked.Id) != pending.Amount)
                return Result.Failure<OrderCheckoutView>(BARANG.Core.Application.Finance.GatewayPaymentErrors.OrderChanged);
            if (tracked.MarkCompleted(referenceId, Now).IsFailure) return Result.Failure<OrderCheckoutView>(BARANG.Core.Application.Finance.GatewayPaymentErrors.VerifyFailed);
            List<OrderItem> items = await db.OrderItems.Where(x => x.OrderId == pending.OrderId && x.IsActive).ToListAsync(t);
            foreach (OrderItem item in items)
            {
                Product p = await db.Products.SingleAsync(x => x.Id == item.ProductId, t);
                ProductVariant v = await db.ProductVariants.SingleAsync(x => x.Id == item.ProductVariantId, t);
                item.Freeze(p.ProductCode, p.Name, v.Sku, v.DisplayName, v.SizeCode, v.ColorCode, p.UnitOfMeasureCode, Now);
                ProductTechnicalProfile? pp = await db.ProductTechnicalProfiles.AsNoTracking().SingleOrDefaultAsync(x => x.ProductId == p.Id && x.ProductVariantId == null, t);
                ProductTechnicalProfile? vp = await db.ProductTechnicalProfiles.AsNoTracking().SingleOrDefaultAsync(x => x.ProductId == p.Id && x.ProductVariantId == v.Id, t);
                db.OrderItemTechnicalSnapshots.Add(OrderItemTechnicalSnapshot.Create(Company, item.Id, pp, vp, Now));
            }
            OrderFinancialState? state = await db.OrderFinancialStates.SingleOrDefaultAsync(x => x.OrderId == pending.OrderId, t);
            if (state is null) { state = OrderFinancialState.Create(Company, pending.OrderId, Now); db.Add(state); }
            Result approved = state.Transition(FinancialStatus.Approved, $"درگاه {name} تأیید شد (ref {referenceId})", Actor, state.Version, Now, priced.Value.Id);
            if (approved.IsFailure) return Result.Failure<OrderCheckoutView>(approved.Error);
            Log("order.gateway.completed", pending.OrderId);
            return await SubmitAndFinalizeAsync(o, priced.Value, items, t);
        }, ct);
    }
    private async Task<decimal> NetPaidAsync(Guid orderId, CancellationToken t, Guid? excludePaymentId = null) { decimal paid = await db.Payments.AsNoTracking().Where(x => x.OrderId == orderId && x.RecordType == PaymentRecordType.Payment && (excludePaymentId == null || x.Id != excludePaymentId)).SumAsync(x => (decimal?)x.Amount, t) ?? 0m; decimal reversed = await db.Payments.AsNoTracking().Where(x => x.OrderId == orderId && x.RecordType == PaymentRecordType.Reversal).SumAsync(x => (decimal?)x.Amount, t) ?? 0m; return paid - reversed; }
    private async Task<Guid?> CurrentFinalizedSnapshotIdAsync(Guid orderId, CancellationToken t) => await db.OrderPriceSnapshots.AsNoTracking().Where(x => x.OrderId == orderId && x.IsCurrent && x.IsFinalized).Select(x => (Guid?)x.Id).SingleOrDefaultAsync(t);

    public Task<Result<OrderView>> AssignBranchAsync(Guid id, Guid branchId, CancellationToken ct) => tx.ExecuteAsync(async t => { Order? x = await db.Orders.SingleOrDefaultAsync(o => o.Id == id, t); if (x is null) return Result.Failure<OrderView>(OrderErrors.NotFound); if (!await db.Branches.AnyAsync(b => b.Id == branchId && b.IsActive, t)) return Result.Failure<OrderView>(OrderErrors.InvalidData); Result r = x.AssignBranch(branchId, Actor, Now); if (r.IsFailure) return Result.Failure<OrderView>(r.Error); Timeline(x, "BranchChanged"); Log("order.branch.changed", id); return Result.Success(await View(x, t)); }, ct);
    public Task<Result<OrderView>> CancelAsync(Guid id, CancelOrderCommand c, CancellationToken ct) => tx.ExecuteAsync(async t => { Order? o = await db.Orders.SingleOrDefaultAsync(x => x.Id == id, t); if (o is null) return Result.Failure<OrderView>(OrderErrors.NotFound); if (o.Version != c.Version) return Result.Failure<OrderView>(OrderErrors.Concurrency); // سیاست لغو مرحله‌ای: پس از شروع تولید یا ارسال مرسوله، لغو فقط با کد دلیل FORCE_CANCEL مجاز است
 bool productionStarted = await db.ProductionJobs.AsNoTracking().AnyAsync(x => x.OrderId == id && (x.Status == Domain.Production.ProductionJobStatus.InProgress || x.Status == Domain.Production.ProductionJobStatus.Completed || x.Status == Domain.Production.ProductionJobStatus.Suspended), t); bool shipmentDispatched = await db.Shipments.AsNoTracking().AnyAsync(x => x.OrderId == id && (x.Status == Domain.Logistics.ShipmentStatus.Shipped || x.Status == Domain.Logistics.ShipmentStatus.InTransit || x.Status == Domain.Logistics.ShipmentStatus.Delivered || x.Status == Domain.Logistics.ShipmentStatus.FailedDelivery || x.Status == Domain.Logistics.ShipmentStatus.Returned), t); if ((productionStarted || shipmentDispatched) && !string.Equals((c.ReasonCode ?? "").Trim(), "FORCE_CANCEL", StringComparison.OrdinalIgnoreCase)) return Result.Failure<OrderView>(OrderErrors.CancellationEscalationRequired); Result r = o.Cancel(c.ReasonCode!, c.ReasonText, Actor, Now); if (r.IsFailure) return Result.Failure<OrderView>(r.Error); Result released = await inventory.ReleaseOrderReservationsInsideTransactionAsync(id, t); if (released.IsFailure) return Result.Failure<OrderView>(released.Error); Result<decimal> walletRefund = await BARANG.Core.Infrastructure.Customers.WalletAdministration.RefundOrderWalletPaymentsInsideTransactionAsync(db, id, o.CustomerId, Now); if (walletRefund.IsFailure) return Result.Failure<OrderView>(walletRefund.Error); // بازگشت وجه پرداخت‌های درگاهی (معکوس‌سازی کامل) — سفارش لغوشده باید مانده صفر شود
 Result<decimal> gatewayReversal = await FinanceAdministration.ReverseOrderGatewayPaymentsInsideTransactionAsync(db, id, Actor, Now); if (gatewayReversal.IsFailure) return Result.Failure<OrderView>(gatewayReversal.Error); // توقف جلوه‌های عملیاتی: کارهای تولیدی و گردش کار سفارش لغوشده
 await ProductionAdministration.CancelOrderJobsInsideTransactionAsync(db, id, "order_cancelled", Now); Result wfCancel = await workflow.CancelOrderWorkflowInsideTransactionAsync(id, "order_cancelled", t); if (wfCancel.IsFailure) return Result.Failure<OrderView>(wfCancel.Error); // پس‌گرفتن پاداش معرفی اگر این سفارش «اولین خرید» محرک بوده
 await BARANG.Core.Infrastructure.Customers.ReferralAdministration.RevokeRewardIfOrderCancelledInsideTransactionAsync(db, id, o.CustomerId, Now); // سند اعتباری اگر فاکتور رسمی صادر شده باشد (best-effort)
 await FinanceAdministration.IssueCreditNoteCoreAsync(db, Company, id, Actor, Now, notifications, t); Timeline(o, "Cancelled"); Log("order.cancelled", o.Id); Log("order.status.changed", o.Id); return Result.Success(await View(o, t)); }, ct);
        // انتخاب خدمات جانبی سفارش (Draft): جایگزینی کامل ردیف‌ها؛ قیمت‌گذاری در چک‌اوت/محاسبه بعدی اعمال می‌شود
    public Task<Result<IReadOnlyList<OrderServiceSelectionView>>> ListServiceSelectionsAsync(Guid orderId, CancellationToken ct) => tx.ExecuteAsync(async t =>
    {
        List<OrderServiceSelection> rows = await db.Set<OrderServiceSelection>().AsNoTracking().Where(x => x.OrderId == orderId).OrderBy(x => x.CreatedAtUtc).ToListAsync(t);
        return Result.Success<IReadOnlyList<OrderServiceSelectionView>>(rows.Select(x => new OrderServiceSelectionView(x.Id, x.OrderItemId, x.ServiceCode, x.Quantity, x.Notes)).ToArray());
    }, ct);

    public Task<Result<IReadOnlyList<OrderServiceSelectionView>>> SetServiceSelectionsAsync(Guid orderId, SetOrderServiceSelectionsCommand c, CancellationToken ct) => tx.ExecuteAsync(async t =>
    {
        Order? order = await db.Orders.SingleOrDefaultAsync(x => x.Id == orderId, t);
        if (order is null) return Result.Failure<IReadOnlyList<OrderServiceSelectionView>>(OrderErrors.NotFound);
        if (order.Status != OrderStatus.Draft) return Result.Failure<IReadOnlyList<OrderServiceSelectionView>>(OrderErrors.InvalidTransition);
        if (order.Version != c.Version) return Result.Failure<IReadOnlyList<OrderServiceSelectionView>>(OrderErrors.Concurrency);
        List<OrderServiceSelection> existing = await db.Set<OrderServiceSelection>().Where(x => x.OrderId == orderId).ToListAsync(t);
        db.RemoveRange(existing);
        foreach (ServiceSelectionInput input in c.Selections)
        {
            Result<OrderServiceSelection> made = OrderServiceSelection.Create(Company, orderId, input.OrderItemId, input.ServiceCode, input.Quantity, input.Notes, Now);
            if (made.IsFailure) return Result.Failure<IReadOnlyList<OrderServiceSelectionView>>(made.Error);
            db.Add(made.Value);
        }
        Log("order.service_selections.set", orderId);
        List<OrderServiceSelection> rows = await db.Set<OrderServiceSelection>().AsNoTracking().Where(x => x.OrderId == orderId).OrderBy(x => x.CreatedAtUtc).ToListAsync(t);
        return Result.Success<IReadOnlyList<OrderServiceSelectionView>>(rows.Select(x => new OrderServiceSelectionView(x.Id, x.OrderItemId, x.ServiceCode, x.Quantity, x.Notes)).ToArray());
    }, ct);
public Task<Result<OrderChangeRequestView>> CreateChangeRequestAsync(Guid id, ChangeRequestCommand c, CancellationToken ct) => tx.ExecuteAsync(async t => { Order? o = await db.Orders.SingleOrDefaultAsync(x => x.Id == id, t); if (o is null) return Result.Failure<OrderChangeRequestView>(OrderErrors.NotFound); if (o.Status != OrderStatus.Submitted) return Result.Failure<OrderChangeRequestView>(OrderErrors.InvalidTransition); Result<OrderChangeRequest> r = OrderChangeRequest.Create(Company, id, Actor, c.ChangeType, c.Reason, c.RequestedChangesJson, Now); if (r.IsFailure) return Result.Failure<OrderChangeRequestView>(r.Error); db.Add(r.Value); Timeline(o, "ChangeRequested", r.Value.Id); Log("order.change_request.created", r.Value.Id); return Result.Success(ChangeView(r.Value)); }, ct);

    // صندوق درخواست‌های تغییر: فهرست در انتظار تصمیم
    public Task<Result<IReadOnlyList<OrderChangeRequestView>>> PendingChangeRequestsAsync(CancellationToken ct) => tx.ExecuteAsync(async t =>
    {
        List<OrderChangeRequest> rows = await db.Set<OrderChangeRequest>().AsNoTracking().Where(x => x.Status == OrderChangeRequestStatus.Pending).OrderBy(x => x.RequestedAtUtc).ToListAsync(t);
        return Result.Success<IReadOnlyList<OrderChangeRequestView>>(rows.Select(x => new OrderChangeRequestView(x.Id, x.OrderId, x.ChangeType, x.Reason, x.RequestedChangesJson, x.Status, x.Version)).ToArray());
    }, ct);

    public Task<Result<OrderChangeRequestView>> DecideChangeRequestAsync(Guid requestId, DecideChangeRequestCommand c, CancellationToken ct) => tx.ExecuteAsync(async t =>
    {
        OrderChangeRequest? request = await db.Set<OrderChangeRequest>().SingleOrDefaultAsync(x => x.Id == requestId, t);
        if (request is null) return Result.Failure<OrderChangeRequestView>(OrderErrors.NotFound);
        if (request.Version != c.Version) return Result.Failure<OrderChangeRequestView>(OrderErrors.Concurrency);
        Order? order = await db.Orders.SingleOrDefaultAsync(x => x.Id == request.OrderId, t);
        if (order is null) return Result.Failure<OrderChangeRequestView>(OrderErrors.NotFound);
        string applied = string.Empty;
        if (c.Approve)
        {
            // اعمال خودکار تغییرهای قابل‌اعمال: نشانی ارسال و تاریخ تحویل
            using System.Text.Json.JsonDocument doc = System.Text.Json.JsonDocument.Parse(request.RequestedChangesJson == "{}" ? "{}" : request.RequestedChangesJson);
            switch (request.ChangeType)
            {
                case "REQUESTED_DELIVERY_DATE":
                    if (doc.RootElement.TryGetProperty("requestedDeliveryDate", out System.Text.Json.JsonElement dd) && System.DateOnly.TryParse(dd.GetString(), out DateOnly date))
                    { Result revised = order.ReviseRequestedDeliveryDate(date, Now); if (revised.IsFailure) return Result.Failure<OrderChangeRequestView>(revised.Error); applied = $"delivery={date:yyyy-MM-dd}"; }
                    break;
                case "SHIPPING_ADDRESS":
                    {
                        OrderAddressSnapshot? snapshot = await db.OrderAddressSnapshots.SingleOrDefaultAsync(x => x.OrderId == order.Id, t);
                        if (snapshot is null) break;
                        string S(string name) => doc.RootElement.TryGetProperty(name, out System.Text.Json.JsonElement el) && el.ValueKind == System.Text.Json.JsonValueKind.String ? el.GetString() ?? string.Empty : string.Empty;
                        string? SN(string name) => S(name).Length == 0 ? null : S(name);
                        Result updated = snapshot.Update(S("recipientName"), SN("recipientPhone"), S("countryCode"), SN("province"), SN("city"), SN("district"), S("addressLine1"), SN("addressLine2"), SN("postalCode"), Now);
                        if (updated.IsFailure) return Result.Failure<OrderChangeRequestView>(updated.Error);
                        applied = "address updated";
                        break;
                    }
                default:
                    // انواع پیچیده (قلم/چاپ/ارجاع) فقط تصمیم‌گیری ثبت می‌کنند؛ ویرایش جزئیات در صفحهٔ سفارش انجام می‌شود
                    applied = "decision recorded";
                    break;
            }
        }
        Result decided = request.Decide(c.Approve, Actor, c.ResolutionReason, Now);
        if (decided.IsFailure) return Result.Failure<OrderChangeRequestView>(decided.Error);
        Timeline(order, c.Approve ? "ChangeRequestApproved" : "ChangeRequestRejected", request.Id);
        Log("order.change_request.decided", request.Id);
        await notifications.PublishBusinessEventInsideTransactionAsync("order.change_request.decided", request.Id.ToString("N"), "order.change_request", new { requestId = request.Id, orderId = order.Id, approved = c.Approve, changeType = request.ChangeType, applied }, "workflow.task.claim", t);
        return Result.Success(new OrderChangeRequestView(request.Id, request.OrderId, request.ChangeType, request.Reason, request.RequestedChangesJson, request.Status, request.Version));
    }, ct);
    public Task<Result<IReadOnlyList<OrderTimelineView>>> TimelineAsync(Guid id, CancellationToken ct) => tx.ExecuteAsync(async t => await db.Orders.AnyAsync(x => x.Id == id, t) ? Result.Success<IReadOnlyList<OrderTimelineView>>((await db.OrderTimelineEvents.AsNoTracking().Where(x => x.OrderId == id).OrderBy(x => x.OccurredAtUtc).ThenBy(x => x.Id).ToListAsync(t)).Select(TimelineView).ToArray()) : Result.Failure<IReadOnlyList<OrderTimelineView>>(OrderErrors.NotFound), ct);
    public Task<Result<Page<OrderSummaryView>>> SearchAsync(OrderSearchQuery q, CancellationToken ct) => tx.ExecuteAsync(async t => { if (q.Page < 1 || q.PageSize is < 1 or > 100) return Result.Failure<Page<OrderSummaryView>>(OrderErrors.InvalidData); IQueryable<Order> query = db.Orders.AsNoTracking();
// جستجوی متنی واحد: بک‌آفیس همان عبارت را به‌عنوان orderNumber و customerSearch می‌فرستد؛
// در این حالت باید «یا» شوند وگرنه جستجو با شماره سفارش همیشه خالی برمی‌گشت (ORD-2026-0000000081).
string? combined = string.IsNullOrWhiteSpace(q.OrderNumber) ? null : q.OrderNumber.Trim();
if (!string.IsNullOrEmpty(combined) && combined.Equals(string.IsNullOrWhiteSpace(q.CustomerSearch) ? null : q.CustomerSearch.Trim(), StringComparison.Ordinal))
    query = query.Where(o => (o.OrderNumber != null && EF.Functions.ILike(o.OrderNumber, $"%{combined}%")) || db.Customers.Any(c => c.Id == o.CustomerId && (EF.Functions.ILike(c.CustomerCode, $"%{combined}%") || EF.Functions.ILike(c.DisplayName, $"%{combined}%"))));
else
{
    if (!string.IsNullOrWhiteSpace(q.OrderNumber)) query = query.Where(x => x.OrderNumber != null && EF.Functions.ILike(x.OrderNumber, $"%{q.OrderNumber.Trim()}%"));
    if (!string.IsNullOrWhiteSpace(q.CustomerSearch)) { string s = q.CustomerSearch.Trim(); query = query.Where(o => db.Customers.Any(c => c.Id == o.CustomerId && (EF.Functions.ILike(c.CustomerCode, $"%{s}%") || EF.Functions.ILike(c.DisplayName, $"%{s}%")))); }
}
if (q.CustomerId is not null) query = query.Where(x => x.CustomerId == q.CustomerId); if (q.Status is not null) query = query.Where(x => x.Status == q.Status); if (q.BranchId is not null) query = query.Where(x => x.BranchId == q.BranchId); if (q.Source is not null) query = query.Where(x => x.Source == q.Source); if (q.OrderDateFrom is not null) query = query.Where(x => x.OrderDate >= q.OrderDateFrom); if (q.OrderDateTo is not null) query = query.Where(x => x.OrderDate <= q.OrderDateTo); if (q.SubmittedFrom is not null) query = query.Where(x => x.SubmittedAtUtc >= q.SubmittedFrom); if (q.SubmittedTo is not null) query = query.Where(x => x.SubmittedAtUtc <= q.SubmittedTo); if (!string.IsNullOrWhiteSpace(q.ExternalReference)) query = query.Where(x => x.ExternalReference != null && EF.Functions.ILike(x.ExternalReference, $"%{q.ExternalReference.Trim()}%")); long total = await query.LongCountAsync(t); var rows = await query.OrderByDescending(x => x.CreatedAtUtc).ThenByDescending(x => x.Id).Skip((q.Page - 1) * q.PageSize).Take(q.PageSize).ToListAsync(t); Dictionary<Guid, Customer> customers = await db.Customers.AsNoTracking().Where(x => rows.Select(r => r.CustomerId).Contains(x.Id)).ToDictionaryAsync(x => x.Id, t); return Result.Success(new Page<OrderSummaryView>(rows.Select(x => new OrderSummaryView(x.Id, x.OrderNumber, x.CustomerId, customers[x.CustomerId].CustomerCode, customers[x.CustomerId].DisplayName, x.BranchId, x.Status, x.Source, x.OrderDate, x.CreatedAtUtc, x.Version)).ToArray(), q.Page, q.PageSize, total)); }, ct);
    private async Task<bool> ValidHeader(Guid branch, Guid customer, CancellationToken t) => await db.Branches.AnyAsync(x => x.Id == branch && x.IsActive, t) && await db.Customers.AnyAsync(x => x.Id == customer && x.Status == CustomerStatus.Active, t); private async Task<bool> ValidProduct(Guid product, Guid variant, CancellationToken t) => await db.Products.AnyAsync(x => x.Id == product && x.IsActive, t) && await db.ProductVariants.AnyAsync(x => x.Id == variant && x.ProductId == product && x.IsActive, t); private Task<Order?> Draft(Guid id, CancellationToken t) => db.Orders.SingleOrDefaultAsync(x => x.Id == id && x.Status == OrderStatus.Draft, t);
    private async Task<bool> ValidPrintMethod(string? code, CancellationToken t) { if (string.IsNullOrWhiteSpace(code)) return true; string normalized = code.Trim().ToLowerInvariant(); return await db.LookupTypes.AnyAsync(type => type.Code == "print.method" && type.IsActive && (type.CompanyId == null || type.CompanyId == Company) && db.LookupValues.Any(value => value.LookupTypeId == type.Id && value.Code == normalized && value.IsActive && (value.CompanyId == null || value.CompanyId == Company)), t); }
    private async Task<Result> ValidReferences(Guid? a, Guid? f, CancellationToken t) { if (a is not null && !await db.ArtworkVersions.AnyAsync(x => x.Id == a, t)) return Result.Failure(OrderErrors.InvalidArtworkVersion); if (f is not null && !await db.FileVersions.AnyAsync(x => x.Id == f && !x.IsArchived, t)) return Result.Failure(OrderErrors.InvalidFileVersion); return Result.Success(); }
    private async Task<Result<OrderAddressSnapshot>> BuildAddress(Order o, AddressCommand c, CancellationToken t) { if (c.SourceCustomerAddressId is not null && !await db.CustomerAddresses.AnyAsync(x => x.Id == c.SourceCustomerAddressId && x.CustomerId == o.CustomerId && x.IsActive, t)) return Result.Failure<OrderAddressSnapshot>(OrderErrors.InvalidShippingAddress); return OrderAddressSnapshot.Create(Guid.NewGuid(), Company, o.Id, c.SourceCustomerAddressId, c.RecipientName, c.RecipientPhone, c.CountryCode, c.Province, c.City, c.District, c.AddressLine1, c.AddressLine2, c.PostalCode, Now); }
    private async Task<IReadOnlyList<OrderValidationIssue>> Issues(Order o, CancellationToken t) { List<OrderValidationIssue> x = []; if (o.Status != OrderStatus.Draft) x.Add(new("order.not_draft")); if (!await ValidHeader(o.BranchId, o.CustomerId, t)) x.Add(new("order.invalid_customer", "customerId")); List<OrderItem> items = await db.OrderItems.AsNoTracking().Where(i => i.OrderId == o.Id && i.IsActive).ToListAsync(t); if (items.Count == 0) x.Add(new("order.item_required", "items")); if (!await db.OrderAddressSnapshots.AsNoTracking().AnyAsync(a => a.OrderId == o.Id, t)) x.Add(new("order.address_required", "shippingAddress")); foreach (OrderItem i in items) if (!await ValidProduct(i.ProductId, i.ProductVariantId, t)) x.Add(new("order.invalid_product", $"items[{i.LineNumber}]")); return x; }
    private void Timeline(Order o, string type, Guid? related = null) => db.OrderTimelineEvents.Add(OrderTimelineEvent.Create(Company, o.Id, type, Actor, Now, null, related)); private void Log(string action, Guid id) => audit.Write(new(action, "order", id.ToString(), ChangeKind: AuditChangeKind.Modified));
    private async Task<OrderView> View(Order o, CancellationToken t, bool noTrack = false) { IQueryable<OrderItem> iq = db.OrderItems.Where(x => x.OrderId == o.Id); IQueryable<OrderPrintOperation> pq = db.OrderPrintOperations.Where(x => x.OrderId == o.Id); if (noTrack) { iq = iq.AsNoTracking(); pq = pq.AsNoTracking(); } List<OrderPrintOperation> prints = await pq.OrderBy(x => x.Sequence).ToListAsync(t); List<OrderItemView> items = []; foreach (OrderItem i in await iq.OrderBy(x => x.LineNumber).ToListAsync(t)) items.Add(ToItem(i, prints.Where(p => p.OrderItemId == i.Id).Select(PrintView).ToArray())); OrderAddressSnapshot? a = await db.OrderAddressSnapshots.AsNoTracking().SingleOrDefaultAsync(x => x.OrderId == o.Id, t); return new(o.Id, o.BranchId, o.CustomerId, o.OrderNumber, o.Source, o.ExternalReference, o.Status, o.OrderDate, o.RequestedDeliveryDate, o.SubmittedAtUtc, o.CancelledAtUtc, o.CancellationReasonCode, o.CancellationReasonText, o.Version, a is null ? null : AddressView(a), items); }
    private async Task<OrderItemView> ItemView(OrderItem i, CancellationToken t) => ToItem(i, (await db.OrderPrintOperations.AsNoTracking().Where(x => x.OrderItemId == i.Id).OrderBy(x => x.Sequence).ToListAsync(t)).Select(PrintView).ToArray()); private static OrderItemView ToItem(OrderItem x, IReadOnlyList<OrderPrintOperationView> p) => new(x.Id, x.LineNumber, x.ProductId, x.ProductVariantId, x.Quantity, x.Notes, x.IsActive, new(x.SnapshotProductCode, x.SnapshotProductName, x.SnapshotVariantSku, x.SnapshotVariantDisplayName, x.SnapshotSizeCode, x.SnapshotColorCode, x.SnapshotUomCode), x.Version, p); private static OrderPrintOperationView PrintView(OrderPrintOperation x) => new(x.Id, x.OrderItemId, x.Sequence, x.PrintPositionCode, x.PrintMethodCode, x.Width, x.Height, x.ArtworkVersionId, x.FileVersionId, x.Notes, x.IsActive, x.Version); private static OrderAddressView AddressView(OrderAddressSnapshot x) => new(x.Id, x.SourceCustomerAddressId, x.RecipientName, x.RecipientPhone, x.CountryCode, x.Province, x.City, x.District, x.AddressLine1, x.AddressLine2, x.PostalCode, x.Version); private static OrderTimelineView TimelineView(OrderTimelineEvent x) => new(x.Id, x.EventType, x.OccurredAtUtc, x.ActorUserId, x.Summary, x.RelatedEntityId); private static OrderChangeRequestView ChangeView(OrderChangeRequest x) => new(x.Id, x.OrderId, x.ChangeType, x.Reason, x.RequestedChangesJson, x.Status, x.Version);

    // نهایی‌سازی مشترک چک‌اوت: شماره‌گذاری، ثبت، شروع گردش کار، اعلان، پاداش معرفی و کسر RAWTEE
    private async Task<Result<OrderCheckoutView>> SubmitAndFinalizeAsync(Order o, OrderPricingView priced, List<OrderItem> items, CancellationToken t)
    {
        await using System.Data.Common.DbCommand command = db.Database.GetDbConnection().CreateCommand();
        command.CommandText = "SELECT nextval('barang.order_number_seq')";
        command.Transaction = db.Database.CurrentTransaction!.GetDbTransaction();
        long seq = Convert.ToInt64(await command.ExecuteScalarAsync(t), System.Globalization.CultureInfo.InvariantCulture);
        string number = "ORD-" + Now.Year + "-" + seq.ToString("D10", System.Globalization.CultureInfo.InvariantCulture);
        Result r = o.Submit(number, Now);
        if (r.IsFailure) return Result.Failure<OrderCheckoutView>(r.Error);
        Result<object> started = await workflow.StartInsideTransactionAsync(o.Id, t);
        if (started.IsFailure) return Result.Failure<OrderCheckoutView>(started.Error);
        await notifications.PublishBusinessEventInsideTransactionAsync("order.submitted", o.Id.ToString("N"), "order.submitted", new { orderId = o.Id, orderNumber = number }, "workflow.task.claim", t);
        await BARANG.Core.Infrastructure.Customers.ReferralAdministration.RewardFirstPaymentInsideTransactionAsync(db, o.CustomerId, o.Id, Now, referralRewardCap);
        await IssueRawTeeStockAsync(o, items, number, t);
        Timeline(o, "Submitted"); Log("order.submitted", o.Id); Log("order.status.changed", o.Id);
        return Result.Success(new OrderCheckoutView(await View(o, t), 0m, priced.CurrencyCode, 0m, Guid.Empty));
    }

    // پس از پرداخت موفق: کسر موجودی تیشرت خام از «انبار موجودی تیشرت خام» (کد RAWTEE).
    // اقلامی که موجودی ثبت‌شده کافی ندارند بدون کسر ادامه می‌یابند (سفارش B2C به‌خاطر انبار بلوکه نمی‌شود).
    private async Task IssueRawTeeStockAsync(Domain.Orders.Order o, List<Domain.Orders.OrderItem> items, string number, CancellationToken t)
    {
        Domain.Organization.Warehouse? wh = await db.Warehouses.AsNoTracking().SingleOrDefaultAsync(x => x.CompanyId == Company && x.Code == "RAWTEE", t);
        if (wh is null) return;
        foreach (Domain.Orders.OrderItem item in items)
        {
            Domain.Inventory.StockBalance? b = await db.StockBalances.SingleOrDefaultAsync(x => x.CompanyId == Company && x.WarehouseId == wh.Id && x.ProductVariantId == item.ProductVariantId, t);
            decimal available = b?.Available ?? 0m;
            if (b is null || available < item.Quantity)
            {
                // کمبود موجودی چک‌اوت B2C بی‌سروصدا رد نمی‌شود: رکورد کسری + اعلان انبارداری (سفارش همچنان بلوکه نمی‌شود)
                Domain.Inventory.StockShortage? shortage = await db.StockShortages.SingleOrDefaultAsync(x => x.OrderItemId == item.Id && x.WarehouseId == wh.Id && x.IsActive, t);
                if (shortage is null)
                {
                    shortage = Domain.Inventory.StockShortage.Create(Company, item.Id, wh.Id, item.ProductVariantId, item.Quantity, available, Now);
                    db.Add(shortage);
                    await notifications.PublishBusinessEventInsideTransactionAsync("inventory.shortage.created", shortage.Id.ToString("N"), "inventory.shortage", new { shortageId = shortage.Id, orderItemId = item.Id, warehouseId = wh.Id, available, missing = item.Quantity - available }, BARANG.Core.Domain.Security.SecurityPermissions.InventoryManage, t);
                }
                else shortage.Refresh(available, Now);
                continue;
            }
            if (b.Reserve(item.Quantity, Now).IsFailure || b.Consume(item.Quantity, Now).IsFailure) continue;
            Result<Domain.Inventory.StockTransaction> made = Domain.Inventory.StockTransaction.Create(Company, wh.Id, item.ProductVariantId, Domain.Inventory.StockTransactionType.Issue, -item.Quantity, item.SnapshotUomCode ?? "pcs", "WAREHOUSE_ISSUE", item.Id, $"b2c:{number}:{item.Id:N}", "ORDER_ISSUE", Actor, o.Id.ToString("N").Substring(0, 16), Now, Now);
            if (made.IsSuccess) db.Add(made.Value);
        }
        Log("order.rawtee.issued", o.Id);
    }
}
#pragma warning restore CA1725
