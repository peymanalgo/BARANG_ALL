/** Status word of the order list (B2C Orders.cshtml StatusLabel); the order page uses the longer orderStatusLabel. */
export function orderStatusShortLabel(status: string | null | undefined, tk: (key: string) => string): string {
  const code = (status ?? "").trim();
  switch (code) {
    case "Draft":
      return tk("Draft");
    case "Submitted":
      return tk("Submitted");
    case "Cancelled":
      return tk("Cancelled");
    case "Delivered":
      return tk("Delivered");
    default:
      return code || "—";
  }
}

export function orderStatusLabel(status: string | null | undefined, tk: (key: string) => string): string {
  const code = (status ?? "").trim();
  switch (code) {
    case "Draft":
      return tk("Draft");
    case "Submitted":
      return tk("Submitted — in progress");
    case "Cancelled":
      return tk("Cancelled");
    case "Delivered":
      return tk("Delivered");
    default:
      return code || "—";
  }
}

const SHIPMENT: Record<string, string> = {
  Ready: "Ready to ship",
  Shipped: "Shipped",
  InTransit: "In transit",
  Delivered: "Delivered",
  FailedDelivery: "Failed delivery",
  Returned: "Returned",
};

export function shipmentLabel(status: string | null | undefined, tk: (key: string) => string): string {
  const code = (status ?? "").trim();
  return SHIPMENT[code] ? tk(SHIPMENT[code]) : code || "—";
}

const EVENT: Record<string, string> = {
  Submitted: "Order submitted",
  Cancelled: "Order cancelled",
  StatusChanged: "Status updated",
};

export function timelineEventLabel(eventType: string | null | undefined, tk: (key: string) => string): string {
  const code = (eventType ?? "").trim();
  return EVENT[code] ? tk(EVENT[code]) : code || "—";
}

const POSITION: Record<string, string> = { FRONT: "Front", BACK: "Back", SLEEVE: "Sleeve", OTHER: "Other" };

export function positionLabel(position: string | null | undefined, tk: (key: string) => string): string {
  const code = (position ?? "").trim().toUpperCase();
  return POSITION[code] ? tk(POSITION[code]) : code || "—";
}

const COLOR: Record<string, string> = {
  RED: "Red",
  BLUE: "Blue",
  BLACK: "Black",
  WHITE: "White",
  GREEN: "Green",
  YELLOW: "Yellow",
  ORANGE: "Orange",
  GRAY: "Gray",
  GREY: "Gray",
  PINK: "Pink",
  PURPLE: "Purple",
  CREAM: "Cream",
};

/** Human colour name from the English code, so the raw code never reaches the customer. */
export function colorName(code: string | null | undefined, tk: (key: string) => string): string {
  const upper = (code ?? "").trim().toUpperCase();
  if (!upper) return "";
  return COLOR[upper] ? tk(COLOR[upper]) : code ?? "";
}

/** Unit of measure: the English "PCS" is shown in the customer's language. */
export function uomLabel(uom: string | null | undefined, tk: (key: string) => string): string {
  const upper = (uom ?? "").trim().toUpperCase();
  return !upper || upper === "PCS" || upper === "PC" || upper === "EA" ? tk("pcs") : uom ?? "";
}

const QUOTE_ROW: Record<string, string> = {
  rawproducttotal: "Product",
  producttotal: "Product",
  printtotal: "Printing",
  packagingtotal: "Packaging",
  shippingtotal: "Shipping",
  discounttotal: "Discount",
  taxtotal: "Tax",
  subtotal: "Subtotal",
  finaltotal: "Final total",
};

export interface QuoteLine {
  label: string;
  amount: number;
}

/** Print size of the print operation a design file belongs to, in centimetres ("21 × 29.7"), when recorded. */
export function designPrintCm<T extends { printOperations?: { printPositionCode?: string; width?: number; height?: number; isActive?: boolean }[] }>(item: T | undefined, position: string | null | undefined): { width: number; height: number } | null {
  const wanted = (position ?? "").toUpperCase();
  const ops = (item?.printOperations ?? []).filter((op) => op.isActive !== false);
  const op = ops.find((candidate) => (candidate.printPositionCode ?? "").toUpperCase() === wanted) ?? ops[0];
  return op?.width && op?.height ? { width: op.width, height: op.height } : null;
}

/** Message for a failed cancellation, by the problem code Core returns (B2C Order.cshtml error block). */
export function cancelErrorMessage(code: string | null | undefined, tk: (key: string) => string): string {
  switch ((code ?? "").trim()) {
    case "order.concurrency_conflict":
    case "core.database.concurrency_conflict":
      return tk("Order changed concurrently; try again.");
    case "order.invalid_transition":
    case "order.not_draft":
      return tk("This order can no longer be cancelled.");
    case "order.cancellation_reason_required":
      return tk("Cancellation reason is required.");
    default:
      return `${tk("Operation failed; try again.")} (${code})`;
  }
}

/** Message for a failed wallet payment of an order (B2C Order.cshtml PayError block). */
export function walletPayErrorMessage(code: string | null | undefined, tk: (key: string) => string): string {
  return code === "wallet.insufficient_balance" ? tk("Your wallet balance is not enough for this order.") : tk("Payment failed; try again.");
}

/**
 * Splits a server price preview into the lines B2C lists (non-zero amounts) and the total
 * (the final-total-like figure, shown as "Total").
 */
export function quoteLines(
  quote: Record<string, unknown> | null | undefined,
  tk: (key: string) => string
): { lines: QuoteLine[]; total: QuoteLine | null } {
  const lines: QuoteLine[] = [];
  let total: QuoteLine | null = null;
  for (const [name, value] of Object.entries(quote ?? {})) {
    if (typeof value !== "number" || !Number.isFinite(value)) continue;
    const lower = name.toLowerCase();
    if (lower === "total" || lower === "totalamount" || lower === "grandtotal" || lower === "finaltotal") {
      total = { label: tk("Total"), amount: value };
    } else if (value !== 0) {
      const key = QUOTE_ROW[lower];
      lines.push({ label: key ? tk(key) : name, amount: value });
    }
  }
  return { lines, total };
}
