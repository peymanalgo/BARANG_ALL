using BARANG.Core.Domain.Common;
using BARANG.Core.Domain.Inventory;
using BARANG.Core.Application.Pagination;

namespace BARANG.Core.Application.Inventory;
public sealed record StockMovementCommand(Guid WarehouseId,Guid ProductVariantId,decimal Quantity,string Reference,string? ReasonCode,DateTimeOffset? OccurredAtUtc=null,string? UomCode=null);
public sealed record ReserveStockCommand(Guid OrderItemId,Guid WarehouseId,decimal Quantity,DateTimeOffset? ExpiresAtUtc,string IdempotencyKey,string? UomCode=null);
public sealed record ReserveOrderInventoryCommand(Guid OrderId,Guid WarehouseId,string IdempotencyKey,DateTimeOffset? ExpiresAtUtc=null);
public sealed record ReleaseReservationCommand(decimal Quantity,long Version);
public sealed record IssueReservationCommand(decimal Quantity,long Version,string Reference);
public sealed record IssueOrderItemCommand(Guid OrderItemId,decimal Quantity,string? UomCode=null);
public sealed record IssueOrderInventoryCommand(Guid OrderId,Guid WarehouseId,string Reference,IReadOnlyList<IssueOrderItemCommand> Items);
public sealed record AdjustOrderItemCommand(Guid OrderItemId,Guid ProductId,Guid ProductVariantId,Guid WarehouseId,decimal Quantity,string? UomCode=null);
public sealed record AdjustOrderInventoryCommand(Guid OrderId,long OrderVersion,string RequestKey,IReadOnlyList<AdjustOrderItemCommand> Items);
public sealed record ReturnStockCommand(Guid OriginalIssueTransactionId,decimal Quantity,string Reference,string? UomCode=null,string? Disposition=null);
public sealed record TransferCommand(Guid SourceWarehouseId,Guid DestinationWarehouseId,Guid ProductVariantId,decimal Quantity,string Reference);
public sealed record CompleteTransferCommand(long Version);
public sealed record PurchaseRequestItemCommand(Guid ProductVariantId,decimal Quantity,string? UomCode=null);
public sealed record CreatePurchaseRequestCommand(Guid WarehouseId,string Reason,Guid? SourceShortageId,IReadOnlyList<PurchaseRequestItemCommand> Items);
public sealed record PurchaseOrderItemCommand(Guid ProductVariantId,decimal Quantity,decimal UnitPurchasePrice,string? UomCode=null);
public sealed record CreatePurchaseOrderCommand(Guid SupplierId,Guid WarehouseId,string CurrencyCode,DateOnly? ExpectedDeliveryDate,IReadOnlyList<PurchaseOrderItemCommand> Items);
public sealed record PurchasingDecisionCommand(long Version,string? Reason=null);
public sealed record PurchaseReceiptCommand(Guid PurchaseOrderItemId,decimal Quantity,string Reference);
public sealed record ClosePurchaseOrderCommand(bool Cancel,string? Reason,long Version);
public sealed record StockBalanceView(Guid WarehouseId,Guid ProductVariantId,decimal OnHand,decimal Reserved,decimal Available,long Version);
public sealed record StockTransactionView(Guid Id,Guid WarehouseId,Guid ProductVariantId,StockTransactionType Type,decimal QuantityDelta,string UomCode,string SourceType,Guid? SourceId,string Reference,DateTimeOffset OccurredAtUtc);
public sealed record StockAdjustmentListView(Guid Id,Guid WarehouseId,string WarehouseCode,string WarehouseName,Guid ProductVariantId,string ProductCode,string ProductName,string Sku,StockTransactionType Type,decimal QuantityDelta,string UomCode,string? ReasonCode,string Reference,DateTimeOffset OccurredAtUtc,Guid ActorUserId);
public sealed record ReturnableIssueView(Guid TransactionId,Guid? OrderId,Guid? OrderItemId,Guid WarehouseId,Guid ProductVariantId,string UomCode,decimal IssuedQuantity,decimal ReturnedQuantity,decimal RemainingQuantity,string Reference,DateTimeOffset OccurredAtUtc);
public sealed record ReservationView(Guid Id,Guid OrderItemId,Guid WarehouseId,Guid ProductVariantId,string UomCode,decimal RequestedQuantity,decimal ReservedQuantity,decimal RemainingQuantity,ReservationStatus Status,DateTimeOffset? ExpiresAtUtc,long Version)
{
 public ReservationView(Guid id,Guid orderItemId,Guid warehouseId,Guid productVariantId,decimal requestedQuantity,decimal reservedQuantity,decimal remainingQuantity,ReservationStatus status,DateTimeOffset? expiresAtUtc,long version):this(id,orderItemId,warehouseId,productVariantId,"",requestedQuantity,reservedQuantity,remainingQuantity,status,expiresAtUtc,version){}
}
public sealed record ReserveStockResult(ReservationView? Reservation,Guid? ShortageId,decimal Available,decimal ShortageQuantity);
public sealed record OrderReservationShortage(Guid OrderItemId,Guid ProductVariantId,string UomCode,decimal RequiredQuantity,decimal AvailableQuantity,decimal ShortageQuantity);
public sealed record ReserveOrderInventoryResult(Guid OrderId,Guid WarehouseId,string IdempotencyKey,IReadOnlyList<ReservationView> Reservations,IReadOnlyList<OrderReservationShortage> Shortages);
public sealed record IssueOrderInventoryResult(Guid OrderId,Guid WarehouseId,string Reference,IReadOnlyList<ReservationView> Reservations,IReadOnlyList<StockTransactionView> Transactions);
public sealed record AdjustOrderInventoryResult(Guid OrderId,long OrderVersion,IReadOnlyList<ReservationView> Reservations);
public sealed record WarehouseResponsibilityView(Guid Id,Guid WarehouseId,Guid ApplicationUserId,string UserName,string DisplayName,bool IsActive,long Version);
public sealed record CreateWarehouseResponsibilityCommand(Guid WarehouseId,Guid ApplicationUserId);
public sealed record StockShortageView(Guid Id,Guid OrderItemId,Guid WarehouseId,Guid ProductVariantId,decimal RequiredQuantity,decimal AvailableQuantity,decimal ShortageQuantity,bool IsActive,DateTimeOffset CreatedAtUtc,long Version,ShortageProposalStatus ProposalStatus,Guid? PurchaseRequestId,DateTimeOffset? LastRecheckedAtUtc);
public sealed record TransferView(Guid Id,Guid SourceWarehouseId,Guid DestinationWarehouseId,Guid ProductVariantId,decimal Quantity,StockTransferStatus Status,long Version);
public sealed record PurchaseRequestView(Guid Id,Guid WarehouseId,string Reason,PurchaseRequestStatus Status,long Version,Guid? ApprovedByUserId=null,long? ApprovedVersion=null,DateTimeOffset? ApprovedAtUtc=null,string? ApprovalReason=null);
public sealed record PurchaseRequestListView(Guid Id,string RequestNumber,Guid WarehouseId,string WarehouseName,string Reason,int LineCount,PurchaseRequestStatus Status,DateTimeOffset CreatedAtUtc,long Version);
public sealed record PurchaseRequestItemView(Guid Id,Guid ProductVariantId,decimal RequestedQuantity,string UomCode);
public sealed record PurchaseRequestDetailView(Guid Id,string RequestNumber,Guid WarehouseId,string Reason,Guid? SourceShortageId,PurchaseRequestStatus Status,long Version,IReadOnlyList<PurchaseRequestItemView> Items);
public sealed record PurchaseOrderItemView(Guid Id,Guid ProductVariantId,string UomCode,decimal OrderedQuantity,decimal ReceivedQuantity,decimal UnitPurchasePrice)
{
 public PurchaseOrderItemView(Guid id,Guid productVariantId,decimal orderedQuantity,decimal receivedQuantity,decimal unitPurchasePrice):this(id,productVariantId,"",orderedQuantity,receivedQuantity,unitPurchasePrice){}
}
public sealed record PurchaseOrderView(Guid Id,string PurchaseOrderNumber,Guid SupplierId,Guid WarehouseId,string CurrencyCode,PurchaseOrderStatus Status,long Version,IReadOnlyList<PurchaseOrderItemView> Items,Guid? ApprovedByUserId=null,long? ApprovedVersion=null,DateTimeOffset? ApprovedAtUtc=null,string? ApprovalReason=null);
public interface IInventoryAdministration
{
 Task<Result<IReadOnlyList<StockBalanceView>>> BalancesAsync(Guid?warehouseId,Guid?variantId,CancellationToken cancellationToken);Task<Result<IReadOnlyList<StockTransactionView>>> TransactionsAsync(Guid?warehouseId,Guid?variantId,CancellationToken cancellationToken);Task<Result<PagedResult<StockAdjustmentListView>>> AdjustmentsAsync(string? search,Guid? warehouseId,int pageNumber,int pageSize,CancellationToken cancellationToken);Task<Result<IReadOnlyList<ReturnableIssueView>>> ReturnableIssuesAsync(CancellationToken cancellationToken);Task<Result<StockTransactionView>> ReceiveAsync(StockMovementCommand command,CancellationToken cancellationToken);Task<Result<StockTransactionView>> IssueAsync(StockMovementCommand command,StockTransactionType type,CancellationToken cancellationToken);Task<Result<StockTransactionView>> AdjustAsync(StockMovementCommand command,bool increase,CancellationToken cancellationToken);Task<Result<ReserveStockResult>> ReserveAsync(ReserveStockCommand command,CancellationToken cancellationToken);Task<Result<ReservationView>> ReleaseAsync(Guid id,ReleaseReservationCommand command,CancellationToken cancellationToken);Task<Result<ReservationView>> IssueReservedAsync(Guid id,IssueReservationCommand command,CancellationToken cancellationToken);Task<Result<int>> ExpireAsync(CancellationToken cancellationToken);Task<Result<TransferView>> TransferAsync(TransferCommand command,CancellationToken cancellationToken);Task<Result<TransferView>> CompleteTransferAsync(Guid id,CompleteTransferCommand command,CancellationToken cancellationToken);Task<Result<TransferView>> CancelTransferAsync(Guid id,long version,CancellationToken cancellationToken);
 Task<Result<IReadOnlyList<StockShortageView>>> ShortagesAsync(bool includeClosed,int limit,CancellationToken cancellationToken);Task<Result<IReadOnlyList<ReservationView>>> ReservationsAsync(bool includeClosed,int limit,CancellationToken cancellationToken);Task<Result<ReserveOrderInventoryResult>> ReserveOrderAsync(ReserveOrderInventoryCommand command,CancellationToken cancellationToken);Task<Result<IssueOrderInventoryResult>> IssueOrderAsync(IssueOrderInventoryCommand command,CancellationToken cancellationToken);Task<Result<AdjustOrderInventoryResult>> AdjustOrderAsync(AdjustOrderInventoryCommand command,CancellationToken cancellationToken);Task<Result<StockTransactionView>> ReturnAsync(ReturnStockCommand command,CancellationToken cancellationToken);Task<Result> ReleaseOrderReservationsInsideTransactionAsync(Guid orderId,CancellationToken cancellationToken);Task<Result<IReadOnlyList<WarehouseResponsibilityView>>> WarehouseResponsibilitiesAsync(Guid warehouseId,CancellationToken cancellationToken);Task<Result<WarehouseResponsibilityView>> AddWarehouseResponsibilityAsync(CreateWarehouseResponsibilityCommand command,CancellationToken cancellationToken);Task<Result> SetWarehouseResponsibilityActiveAsync(Guid id,bool active,long version,CancellationToken cancellationToken);
}
public interface IPurchasingAdministration
{
 Task<Result<PurchaseRequestView>> CreateRequestAsync(CreatePurchaseRequestCommand command,CancellationToken cancellationToken);Task<Result<IReadOnlyList<PurchaseRequestListView>>> ListRequestsAsync(CancellationToken cancellationToken);Task<Result<PurchaseRequestDetailView>> GetRequestAsync(Guid id,CancellationToken cancellationToken);Task<Result<PurchaseRequestView>> SubmitRequestAsync(Guid id,long version,CancellationToken cancellationToken);Task<Result<PurchaseRequestView>> DecideRequestAsync(Guid id,bool approve,PurchasingDecisionCommand command,CancellationToken cancellationToken);Task<Result<PurchaseOrderView>> CreateOrderAsync(CreatePurchaseOrderCommand command,CancellationToken cancellationToken);Task<Result<PurchaseOrderView>> SubmitOrderAsync(Guid id,long version,CancellationToken cancellationToken);Task<Result<PurchaseOrderView>> DecideOrderAsync(Guid id,bool approve,PurchasingDecisionCommand command,CancellationToken cancellationToken);Task<Result<PurchaseOrderView>> SendOrderAsync(Guid id,long version,CancellationToken cancellationToken);Task<Result<PurchaseOrderView>> ReceiveAsync(Guid id,PurchaseReceiptCommand command,CancellationToken cancellationToken);Task<Result<PurchaseOrderView>> CloseAsync(Guid id,ClosePurchaseOrderCommand command,CancellationToken cancellationToken);Task<Result<IReadOnlyList<PurchaseOrderView>>> ListOrdersAsync(CancellationToken cancellationToken);
}
