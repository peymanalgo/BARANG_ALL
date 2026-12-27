using BARANG.Core.Application.Abstractions.Actors;
using BARANG.Core.Application.Abstractions.Companies;
using BARANG.Core.Application.Abstractions.Transactions;
using BARANG.Core.Application.Auditing;
using BARANG.Core.Application.Finance;
using BARANG.Core.Domain.Common;
using BARANG.Core.Domain.Logistics;
using BARANG.Core.Domain.Customers;
using BARANG.Core.Domain.Finance;
using BARANG.Core.Domain.Orders;
using BARANG.Core.Domain.Pricing;
using BARANG.Core.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace BARANG.Core.Infrastructure.Finance;
#pragma warning disable CA1725,CA1862
public sealed partial class FinanceAdministration(CoreDbContext db,ITransactionExecutor tx,ICompanyContext company,ICurrentActor actor,IAuditWriter audit,TimeProvider time,BARANG.Core.Application.Background.INotificationAdministration notifications, BARANG.Core.Application.Extended.IJournalAdministration journal):IFinanceAdministration
{
    private Guid Company=>company.RequireCompanyId();private Guid Actor=>Guid.TryParse(actor.Actor.UserId,out Guid id)?id:throw new InvalidOperationException("Authenticated user required.");private DateTimeOffset Now=>time.GetUtcNow();
    public Task<Result<IReadOnlyList<PaymentView>>> ListPaymentsAsync(Guid orderId,CancellationToken ct)=>tx.ExecuteAsync(async t=>await db.Orders.AnyAsync(x=>x.Id==orderId,t)?Result.Success<IReadOnlyList<PaymentView>>((await db.Payments.AsNoTracking().Where(x=>x.OrderId==orderId).OrderBy(x=>x.CreatedAtUtc).ThenBy(x=>x.Id).ToListAsync(t)).Select(View).ToArray()):Result.Failure<IReadOnlyList<PaymentView>>(FinanceErrors.NotFound),ct);
    public Task<Result<PaymentView>> RegisterPaymentAsync(Guid orderId,RegisterPaymentCommand c,CancellationToken ct)=>tx.ExecuteAsync(async t=>
    {
        Order? order=await db.Orders.SingleOrDefaultAsync(x=>x.Id==orderId,t);if(order is null)return Result.Failure<PaymentView>(FinanceErrors.NotFound);if(order.Status!=OrderStatus.Submitted)return Result.Failure<PaymentView>(FinanceErrors.OrderNotEligible);OrderPriceSnapshot? price=await Price(orderId,t);if(price is null)return Result.Failure<PaymentView>(FinanceErrors.PricingRequired);if(!string.Equals(price.CurrencyCode,c.CurrencyCode,StringComparison.OrdinalIgnoreCase))return Result.Failure<PaymentView>(FinanceErrors.CurrencyMismatch);
        string method=Payment.Normalize(c.PaymentMethodCode);bool methodActive=await db.LookupValues.AnyAsync(v=>v.Code==method&&v.IsActive&&db.LookupTypes.Any(lt=>lt.Id==v.LookupTypeId&&lt.Code=="payment.method"&&lt.IsActive),t);if(!methodActive)return Result.Failure<PaymentView>(FinanceErrors.PaymentMethodInactive);
        if(!string.IsNullOrWhiteSpace(c.ReferenceNumber)){Payment? duplicate=await db.Payments.SingleOrDefaultAsync(x=>x.ReferenceNumber==c.ReferenceNumber.Trim(),t);if(duplicate is not null)return duplicate.OrderId==orderId&&duplicate.RecordType==PaymentRecordType.Payment&&duplicate.Amount==Money.Round(c.Amount)&&duplicate.CurrencyCode==price.CurrencyCode?Result.Success(View(duplicate)):Result.Failure<PaymentView>(FinanceErrors.DuplicateReference);}
        Result<Payment> made=Payment.Register(Company,orderId,method,c.Amount,price.CurrencyCode,c.ReferenceNumber,c.PaidAtUtc,Actor,Now);if(made.IsFailure)return Result.Failure<PaymentView>(made.Error);db.Add(made.Value);
        string orderRef = orderId.ToString("N")[..Math.Min(16, orderId.ToString("N").Length)];
        var payLines = new System.Collections.Generic.List<BARANG.Core.Application.Extended.JournalLineInput> { new("1101", "صندوق/بانک", c.Amount, 0m), new("1201", "حساب‌های دریافتنی", 0m, c.Amount) };
        await journal.PostSystemEntryInsideTransactionAsync("finance.payment", made.Value.Id, "وصول وجه سفارش " + orderRef, payLines, t);
        return Result.Success(View(made.Value));
    },ct);
    public Task<Result<PaymentView>> ReversePaymentAsync(Guid orderId,Guid paymentId,ReversePaymentCommand c,CancellationToken ct)=>tx.ExecuteAsync(async t=>
    {
        Payment? original=await db.Payments.SingleOrDefaultAsync(x=>x.Id==paymentId&&x.OrderId==orderId,t);if(original is null)return Result.Failure<PaymentView>(FinanceErrors.NotFound);decimal reversed=await db.Payments.Where(x=>x.OriginalPaymentId==paymentId&&x.RecordType==PaymentRecordType.Reversal).SumAsync(x=>(decimal?)x.Amount,t)??0;if(reversed>=original.Amount)return Result.Failure<PaymentView>(FinanceErrors.AlreadyReversed);if(c.Amount>original.Amount-reversed)return Result.Failure<PaymentView>(FinanceErrors.InvalidData);if(!string.IsNullOrWhiteSpace(c.ReferenceNumber)){Payment? existing=await db.Payments.SingleOrDefaultAsync(x=>x.ReferenceNumber==c.ReferenceNumber.Trim(),t);if(existing is not null)return existing.OriginalPaymentId==paymentId&&existing.Amount==Money.Round(c.Amount)?Result.Success(View(existing)):Result.Failure<PaymentView>(FinanceErrors.DuplicateReference);}
        Result<Payment> made=Payment.Reverse(original,c.Amount,c.Reason,c.ReferenceNumber,Actor,Now);if(made.IsFailure)return Result.Failure<PaymentView>(made.Error);db.Add(made.Value);History(orderId,"PaymentReversed",made.Value.Id,c.Reason);Log("payment.reversed",made.Value.Id);return Result.Success(View(made.Value));
    },ct);
    public Task<Result<FinanceBalanceView>> GetBalanceAsync(Guid orderId,CancellationToken ct)=>tx.ExecuteAsync(async t=>{if(!await db.Orders.AnyAsync(x=>x.Id==orderId,t))return Result.Failure<FinanceBalanceView>(FinanceErrors.NotFound);OrderPriceSnapshot? price=await Price(orderId,t);if(price is null)return Result.Failure<FinanceBalanceView>(FinanceErrors.PricingRequired);return Result.Success(await Balance(price,t));},ct);
    public Task<Result<FinancialStateView>> GetFinancialStateAsync(Guid orderId,CancellationToken ct)=>tx.ExecuteAsync(async t=>{if(!await db.Orders.AnyAsync(x=>x.Id==orderId,t))return Result.Failure<FinancialStateView>(FinanceErrors.NotFound);OrderFinancialState? state=await db.OrderFinancialStates.AsNoTracking().SingleOrDefaultAsync(x=>x.OrderId==orderId,t);return Result.Success(state is null?new FinancialStateView(Guid.Empty,orderId,FinancialStatus.Pending,null,null,null,0,null):View(state));},ct);
    public Task<Result<FinancialStateView>> DecideAsync(Guid orderId,FinanceDecisionCommand c,CancellationToken ct)=>tx.ExecuteAsync(async t=>
    {
        Order? order=await db.Orders.SingleOrDefaultAsync(x=>x.Id==orderId,t);if(order is null)return Result.Failure<FinancialStateView>(FinanceErrors.NotFound);if(order.Status!=OrderStatus.Submitted)return Result.Failure<FinancialStateView>(FinanceErrors.OrderNotEligible);OrderPriceSnapshot? price=await Price(orderId,t);if(price is null)return Result.Failure<FinancialStateView>(FinanceErrors.PricingRequired);OrderFinancialState? state=await db.OrderFinancialStates.SingleOrDefaultAsync(x=>x.OrderId==orderId,t);long expected=c.Version;if(state is null){if(c.Version!=0)return Result.Failure<FinancialStateView>(FinanceErrors.Concurrency);state=OrderFinancialState.Create(Company,orderId,Now);db.Add(state);expected=state.Version;}// گیت پرداخت: تأیید مالی بدون تسویه کامل مبلغ سفارش مجاز نیست (سفارش‌های صفر-تومانی مجازند).
        if(c.TargetStatus==FinancialStatus.Approved&&price.FinalTotal>0){FinanceBalanceView bal=await Balance(price,t);if(bal.NetPaid<price.FinalTotal)return Result.Failure<FinancialStateView>(FinanceErrors.PaymentRequired);}Result r=state.Transition(c.TargetStatus,c.Reason,Actor,expected,Now,c.TargetStatus==FinancialStatus.Approved?price.Id:null);if(r.IsFailure)return Result.Failure<FinancialStateView>(r.Error);string eventType=c.TargetStatus switch{FinancialStatus.Approved=>"FinanceApproved",FinancialStatus.Rejected=>"FinanceRejected",FinancialStatus.Suspended=>"FinanceSuspended",_=>"FinancePending"};History(orderId,eventType,state.Id,c.Reason);Log(c.TargetStatus switch{FinancialStatus.Approved=>"finance.approved",FinancialStatus.Rejected=>"finance.rejected",FinancialStatus.Suspended=>"finance.suspended",_=>"finance.pending"},state.Id);await notifications.PublishBusinessEventInsideTransactionAsync(c.TargetStatus==FinancialStatus.Approved?"finance.approved":c.TargetStatus==FinancialStatus.Rejected?"finance.rejected":"finance.suspended",orderId.ToString("N"),"finance.decision",new{orderId,status=c.TargetStatus.ToString(),snapshotId=price.Id,reason=c.Reason},BARANG.Core.Domain.Security.SecurityPermissions.FinanceApprove,t);return Result.Success(View(state));
    },ct);
    public Task<Result<InvoiceView>> GenerateInvoiceAsync(Guid orderId,InvoiceType type,CancellationToken ct)=>tx.ExecuteAsync(async t=>
    {
        if(db.Database.IsNpgsql())await db.Database.ExecuteSqlInterpolatedAsync($"SELECT id FROM barang.orders WHERE company_id={Company} AND id={orderId} FOR UPDATE",t);Invoice? existing=await db.Invoices.AsNoTracking().SingleOrDefaultAsync(x=>x.OrderId==orderId&&x.InvoiceType==type,t);if(existing is not null)return Result.Success(await InvoiceView(existing,t));Order? order=await db.Orders.SingleOrDefaultAsync(x=>x.Id==orderId,t);if(order is null)return Result.Failure<InvoiceView>(FinanceErrors.NotFound);if(order.Status!=OrderStatus.Submitted)return Result.Failure<InvoiceView>(FinanceErrors.OrderNotEligible);OrderPriceSnapshot? price=await Price(orderId,t);if(price is null)return Result.Failure<InvoiceView>(FinanceErrors.PricingRequired);if(type==InvoiceType.Invoice){OrderFinancialState? state=await db.OrderFinancialStates.SingleOrDefaultAsync(x=>x.OrderId==orderId,t);if(state?.Status!=FinancialStatus.Approved)return Result.Failure<InvoiceView>(FinanceErrors.ApprovalRequired);if(state.ApprovedPriceSnapshotId!=price.Id)return Result.Failure<InvoiceView>(FinanceErrors.ApprovalSnapshotMismatch);}Customer customer=await db.Customers.SingleAsync(x=>x.Id==order.CustomerId,t);
        await using System.Data.Common.DbCommand command=db.Database.GetDbConnection().CreateCommand();command.CommandText="SELECT nextval('barang.invoice_number_seq')";command.Transaction=db.Database.CurrentTransaction!.GetDbTransaction();long sequence=Convert.ToInt64(await command.ExecuteScalarAsync(t),System.Globalization.CultureInfo.InvariantCulture);string number=$"{(type==InvoiceType.Proforma?"PRO":"INV")}-{Now.Year}-{sequence:0000000000}";Invoice invoice=Invoice.Create(Company,orderId,price.Id,number,type,Actor,Now);db.Add(invoice);db.Add(InvoiceSnapshot.Create(Company,invoice.Id,order.OrderNumber!,customer.CustomerCode,customer.DisplayName,price));
        if (type==InvoiceType.Invoice)
        {
            decimal net=price.Subtotal-price.DiscountTotal, tax=price.TaxTotal, total=price.FinalTotal;
            var lines=new System.Collections.Generic.List<BARANG.Core.Application.Extended.JournalLineInput>
            {
                new("1201","حساب‌های دریافتنی",total,0m),
                new("4101","درآمد فروش",0m,net),
                new("2201","مالیات بر ارزش افزوده",0m,tax),
            };
            await journal.PostSystemEntryInsideTransactionAsync("finance.invoice",invoice.Id,$"فاکتور فروش {number}",lines,t);
        }List<OrderItem> orderItems=await db.OrderItems.Where(x=>x.OrderId==orderId&&x.IsActive).OrderBy(x=>x.LineNumber).ToListAsync(t);Dictionary<Guid,OrderItemPriceSnapshot> itemPrices=await db.OrderItemPriceSnapshots.Where(x=>x.OrderPriceSnapshotId==price.Id).ToDictionaryAsync(x=>x.OrderItemId,t);foreach(OrderItem item in orderItems)db.Add(InvoiceItemSnapshot.Create(Company,invoice.Id,item.Id,item.LineNumber,item.SnapshotProductCode!,item.SnapshotProductName!,item.SnapshotVariantSku!,item.Quantity,itemPrices[item.Id]));History(orderId,"InvoiceGenerated",invoice.Id,number);Log("invoice.generated",invoice.Id);await notifications.PublishBusinessEventInsideTransactionAsync("finance.invoice.issued",invoice.Id.ToString("N"),"finance.invoice.issued",new{invoiceId=invoice.Id,orderId,priceSnapshotId=price.Id},BARANG.Core.Domain.Security.SecurityPermissions.InvoiceManage,t);return Result.Success(await InvoiceView(invoice,t));
    },ct);
    public Task<Result<IReadOnlyList<InvoiceView>>> ListInvoicesAsync(Guid orderId,CancellationToken ct)=>tx.ExecuteAsync(async t=>{if(!await db.Orders.AnyAsync(x=>x.Id==orderId,t))return Result.Failure<IReadOnlyList<InvoiceView>>(FinanceErrors.NotFound);List<InvoiceView> result=[];foreach(Invoice i in await db.Invoices.AsNoTracking().Where(x=>x.OrderId==orderId).OrderBy(x=>x.IssuedAtUtc).ToListAsync(t))result.Add(await InvoiceView(i,t));return Result.Success<IReadOnlyList<InvoiceView>>(result);},ct);
    public Task<Result<IReadOnlyList<FinanceHistoryView>>> HistoryAsync(Guid orderId,CancellationToken ct)=>tx.ExecuteAsync(async t=>await db.Orders.AnyAsync(x=>x.Id==orderId,t)?Result.Success<IReadOnlyList<FinanceHistoryView>>((await db.FinanceHistory.AsNoTracking().Where(x=>x.OrderId==orderId).OrderBy(x=>x.OccurredAtUtc).ThenBy(x=>x.Id).ToListAsync(t)).Select(x=>new FinanceHistoryView(x.Id,x.EventType,x.OccurredAtUtc,x.ActorUserId,x.RelatedEntityId,x.Summary)).ToArray()):Result.Failure<IReadOnlyList<FinanceHistoryView>>(FinanceErrors.NotFound),ct);
    // از OrderAdministration.CancelAsync داخل تراکنش لغو صدا زده می‌شود: برای پرداخت‌های درگاهیِ
    // سفارش لغوشده، معکوس‌سازی کامل ثبت می‌کند تا مانده سفارش صفر و دفاتر هم‌راستا شوند (یک‌بار per payment).
    internal static async Task<Result<decimal>> ReverseOrderGatewayPaymentsInsideTransactionAsync(CoreDbContext db, Guid orderId, Guid actor, DateTimeOffset now)
    {
        List<Payment> gatewayPayments = await db.Payments.AsNoTracking()
            .Where(x => x.OrderId == orderId && (x.PaymentMethodCode == "gateway-mock" || x.PaymentMethodCode == "zarinpal") && x.RecordType == PaymentRecordType.Payment)
            .ToListAsync();
        decimal total = 0m;
        foreach (Payment original in gatewayPayments)
        {
            decimal reversed = await db.Payments.AsNoTracking().Where(x => x.OriginalPaymentId == original.Id && x.RecordType == PaymentRecordType.Reversal).SumAsync(x => (decimal?)x.Amount) ?? 0m;
            decimal refundable = original.Amount - reversed;
            if (refundable <= 0) continue;
            Result<Payment> made = Payment.Reverse(original, refundable, "order_cancelled", $"cancel-refund:{orderId:N}:{original.Id:N}", actor, now);
            if (made.IsFailure) return Result.Failure<decimal>(made.Error);
            db.Add(made.Value);
            total += refundable;
        }
        return Result.Success(total);
    }

    public Task<Result<InvoiceView>> IssueCreditNoteIfInvoicedAsync(Guid orderId, CancellationToken ct) => tx.ExecuteAsync(async t => await IssueCreditNoteCoreAsync(db, orderId, Company, Actor, Now, notifications, t), ct);

    // سند اعتباری (CreditNote) برای سفارش لغوشده‌ای که فاکتور رسمی دارد — از CancelAsync (داخل تراکنش) هم صدا زده می‌شود؛ یک‌بار per order
    internal static async Task<Result<InvoiceView>> IssueCreditNoteCoreAsync(CoreDbContext db, Guid company, Guid orderId, Guid actor, DateTimeOffset now, BARANG.Core.Application.Background.INotificationAdministration notifications, CancellationToken t)
    {
        bool invoiced = await db.Invoices.AsNoTracking().AnyAsync(x => x.OrderId == orderId && x.InvoiceType == InvoiceType.Invoice, t);
        if (!invoiced) return Result.Failure<InvoiceView>(FinanceErrors.NotFound);
        Invoice? existing = await db.Invoices.AsNoTracking().SingleOrDefaultAsync(x => x.OrderId == orderId && x.InvoiceType == InvoiceType.CreditNote && x.ShipmentReturnId == null, t);
        if (existing is not null) return Result.Failure<InvoiceView>(FinanceErrors.InvalidData); // سند اعتباریِ لغو قبلاً صادر شده؛ سندهای مرجوعی قلمی ShipmentReturnId دارند
        Order? order = await db.Orders.AsNoTracking().SingleOrDefaultAsync(x => x.Id == orderId, t);
        if (order is null || order.Status != OrderStatus.Cancelled) return Result.Failure<InvoiceView>(FinanceErrors.OrderNotEligible);
        OrderPriceSnapshot? price = await db.OrderPriceSnapshots.AsNoTracking().SingleOrDefaultAsync(x => x.OrderId == orderId && x.IsCurrent && x.IsFinalized, t);
        if (price is null) return Result.Failure<InvoiceView>(FinanceErrors.PricingRequired);
        Customer customer = await db.Customers.SingleAsync(x => x.Id == order.CustomerId, t);
        await using System.Data.Common.DbCommand command = db.Database.GetDbConnection().CreateCommand();
        command.CommandText = "SELECT nextval('barang.invoice_number_seq')";
        command.Transaction = db.Database.CurrentTransaction!.GetDbTransaction();
        long sequence = Convert.ToInt64(await command.ExecuteScalarAsync(t), System.Globalization.CultureInfo.InvariantCulture);
        string number = "CN-" + now.Year + "-" + sequence.ToString("D10", System.Globalization.CultureInfo.InvariantCulture);
        Invoice note = Invoice.Create(company, orderId, price.Id, number, InvoiceType.CreditNote, actor, now);
        db.Add(note);
        db.Add(InvoiceSnapshot.Create(company, note.Id, order.OrderNumber!, customer.CustomerCode, customer.DisplayName, price));
        List<OrderItem> orderItems = await db.OrderItems.Where(x => x.OrderId == orderId && x.IsActive).OrderBy(x => x.LineNumber).ToListAsync(t);
        Dictionary<Guid, OrderItemPriceSnapshot> itemPrices = await db.OrderItemPriceSnapshots.Where(x => x.OrderPriceSnapshotId == price.Id).ToDictionaryAsync(x => x.OrderItemId, t);
        foreach (OrderItem item in orderItems) db.Add(InvoiceItemSnapshot.Create(company, note.Id, item.Id, item.LineNumber, item.SnapshotProductCode!, item.SnapshotProductName!, item.SnapshotVariantSku!, item.Quantity, itemPrices[item.Id]));
        db.FinanceHistory.Add(FinanceHistory.Create(company, orderId, "CreditNoteIssued", actor, now, note.Id, number));
        await notifications.PublishBusinessEventInsideTransactionAsync("finance.credit_note.issued", note.Id.ToString("N"), "finance.credit_note.issued", new { invoiceId = note.Id, orderId, number }, BARANG.Core.Domain.Security.SecurityPermissions.InvoiceManage, t);
        return Result.Success(new InvoiceView(note.Id, note.OrderId, note.InvoiceNumber, note.InvoiceType, note.Status, note.IssuedAtUtc, order.OrderNumber!, customer.CustomerCode, customer.DisplayName, price.CurrencyCode, price.Subtotal, price.DiscountTotal, price.TaxTotal, price.FinalTotal, Array.Empty<InvoiceItemView>()));
    }

    private Task<OrderPriceSnapshot?> Price(Guid order,CancellationToken t)=>db.OrderPriceSnapshots.AsNoTracking().SingleOrDefaultAsync(x=>x.OrderId==order&&x.IsCurrent&&x.IsFinalized,t);
    private async Task<FinanceBalanceView> Balance(OrderPriceSnapshot p,CancellationToken t){decimal paid=await db.Payments.Where(x=>x.OrderId==p.OrderId&&x.RecordType==PaymentRecordType.Payment).SumAsync(x=>(decimal?)x.Amount,t)??0;decimal reversed=await db.Payments.Where(x=>x.OrderId==p.OrderId&&x.RecordType==PaymentRecordType.Reversal).SumAsync(x=>(decimal?)x.Amount,t)??0;decimal net=Money.Round(paid-reversed),remaining=Money.Round(Math.Max(0,p.FinalTotal-net)),over=Money.Round(Math.Max(0,net-p.FinalTotal));return new(p.OrderId,p.FinalTotal,paid,reversed,net,remaining,over,p.CurrencyCode);}
    private async Task<InvoiceView> InvoiceView(Invoice i,CancellationToken t){InvoiceSnapshot? s=await db.InvoiceSnapshots.AsNoTracking().SingleOrDefaultAsync(x=>x.InvoiceId==i.Id,t)??db.InvoiceSnapshots.Local.Single(x=>x.InvoiceId==i.Id);List<InvoiceItemSnapshot> items=await db.InvoiceItemSnapshots.AsNoTracking().Where(x=>x.InvoiceId==i.Id).OrderBy(x=>x.LineNumber).ToListAsync(t);items.AddRange(db.InvoiceItemSnapshots.Local.Where(x=>x.InvoiceId==i.Id&&!items.Any(y=>y.Id==x.Id)).OrderBy(x=>x.LineNumber));return new(i.Id,i.OrderId,i.InvoiceNumber,i.InvoiceType,i.Status,i.IssuedAtUtc,s.OrderNumber,s.CustomerCode,s.CustomerName,s.CurrencyCode,s.Subtotal,s.DiscountTotal,s.TaxTotal,s.FinalTotal,items.Select(x=>new InvoiceItemView(x.LineNumber,x.ProductCode,x.ProductName,x.VariantSku,x.Quantity,x.Subtotal,x.Discount,x.Tax,x.FinalTotal)).ToArray());}
    private void History(Guid order,string type,Guid related,string? summary)=>db.FinanceHistory.Add(FinanceHistory.Create(Company,order,type,Actor,Now,related,summary));private void Log(string action,Guid id)=>audit.Write(new(action,"finance",id.ToString(),ChangeKind:AuditChangeKind.Modified));private static PaymentView View(Payment x)=>new(x.Id,x.OrderId,x.RecordType,x.PaymentMethodCode,x.Amount,x.CurrencyCode,x.ReferenceNumber,x.PaidAtUtc,x.OriginalPaymentId,x.ReversalReason,x.Version);private static FinancialStateView View(OrderFinancialState x)=>new(x.Id,x.OrderId,x.Status,x.Reason,x.DecidedByUserId,x.DecidedAtUtc,x.Version,x.ApprovedPriceSnapshotId);
}
#pragma warning restore CA1725,CA1862

public sealed partial class FinanceAdministration
{
    // برگشتِ جزئیِ وجهِ پرداخت‌شده از درگاه: رکوردهای Reversal به‌ازای پرداخت‌های درگاهی قدیمی‌تر تا سقفِ مبلغ
    public static async Task<Result<(decimal Total, IReadOnlyList<(string Method, string? Reference, decimal Amount)> Reversed)>> ReverseGatewayPaymentsPartialInsideTransactionAsync(CoreDbContext db, Guid orderId, decimal amount, string reasonRef, Guid actor, DateTimeOffset now, CancellationToken t)
    {
        List<Payment> gatewayPayments = await db.Payments.AsNoTracking()
            .Where(x => x.OrderId == orderId && (x.PaymentMethodCode == "gateway-mock" || x.PaymentMethodCode == "zarinpal") && x.RecordType == PaymentRecordType.Payment)
            .OrderBy(x => x.PaidAtUtc).ToListAsync(t);
        decimal remaining = amount;
        List<(string, string?, decimal)> reversed = [];
        foreach (Payment original in gatewayPayments)
        {
            if (remaining <= 0) break;
            decimal already = await db.Payments.AsNoTracking().Where(x => x.OriginalPaymentId == original.Id && x.RecordType == PaymentRecordType.Reversal).SumAsync(x => (decimal?)x.Amount, t) ?? 0m;
            decimal refundable = original.Amount - already;
            if (refundable <= 0) continue;
            decimal take = Math.Min(refundable, remaining);
            Result<Payment> made = Payment.Reverse(original, take, "customer_return", $"{reasonRef}:{original.Id:N}", actor, now);
            if (made.IsFailure) continue;
            db.Add(made.Value);
            reversed.Add((original.PaymentMethodCode, original.ReferenceNumber, take));
            remaining -= take;
        }
        return Result.Success((amount - remaining, (IReadOnlyList<(string Method, string? Reference, decimal Amount)>)reversed));
    }

    // سند اعتباریِ رسمی برای یک مرجوعیِ قلمی — یک سند به‌ازای هر مرجوعی (ShipmentReturnId روی فاکتور)
    internal static async Task<Result<InvoiceView>> IssueCreditNoteForReturnCoreAsync(CoreDbContext db, Guid company, Guid returnId, Guid actor, DateTimeOffset now, CancellationToken t)
    {
        ShipmentReturn? r = await db.Set<ShipmentReturn>().AsNoTracking().SingleOrDefaultAsync(x => x.CompanyId == company && x.Id == returnId, t);
        if (r is null) return Result.Failure<InvoiceView>(FinanceErrors.NotFound);
        if (r.RefundAmount <= 0) return Result.Failure<InvoiceView>(FinanceErrors.PricingRequired);
        bool already = await db.Invoices.AsNoTracking().AnyAsync(x => x.CompanyId == company && x.ShipmentReturnId == returnId && x.InvoiceType == InvoiceType.CreditNote, t);
        if (already) return Result.Failure<InvoiceView>(FinanceErrors.InvalidData);
        Order? order = await db.Orders.AsNoTracking().SingleOrDefaultAsync(x => x.CompanyId == company && x.Id == r.OrderId, t);
        if (order is null) return Result.Failure<InvoiceView>(FinanceErrors.NotFound);
        bool invoiced = await db.Invoices.AsNoTracking().AnyAsync(x => x.OrderId == r.OrderId && x.InvoiceType == InvoiceType.Invoice, t);
        if (!invoiced) return Result.Failure<InvoiceView>(FinanceErrors.NotFound);
        OrderPriceSnapshot? price = await db.OrderPriceSnapshots.AsNoTracking().SingleOrDefaultAsync(x => x.OrderId == r.OrderId && x.IsCurrent && x.IsFinalized, t);
        if (price is null) return Result.Failure<InvoiceView>(FinanceErrors.PricingRequired);
        Customer customer = await db.Customers.AsNoTracking().SingleAsync(x => x.Id == order.CustomerId, t);
        await using System.Data.Common.DbCommand command = db.Database.GetDbConnection().CreateCommand();
        command.CommandText = "SELECT nextval('barang.invoice_number_seq')";
        command.Transaction = db.Database.CurrentTransaction!.GetDbTransaction();
        long sequence = Convert.ToInt64(await command.ExecuteScalarAsync(t), System.Globalization.CultureInfo.InvariantCulture);
        string number = "CN-" + now.Year + "-" + sequence.ToString("D10", System.Globalization.CultureInfo.InvariantCulture);
        Invoice note = Invoice.Create(company, r.OrderId, price.Id, number, InvoiceType.CreditNote, actor, now, returnId);
        db.Add(note);
        db.Add(InvoiceSnapshot.CreateForAmount(company, note.Id, order.OrderNumber!, customer.CustomerCode, customer.DisplayName, price, r.RefundAmount));
        await db.SaveChangesAsync(t);
        return Result.Success(new InvoiceView(note.Id, note.OrderId, note.InvoiceNumber, note.InvoiceType, note.Status, note.IssuedAtUtc, order.OrderNumber!, customer.CustomerCode, customer.DisplayName, price.CurrencyCode, r.RefundAmount, 0m, 0m, r.RefundAmount, []));
    }
}
