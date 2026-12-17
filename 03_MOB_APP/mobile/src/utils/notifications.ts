/**
 * Localises Core notification template codes and sanitises wallet reference notes
 * with the same rules as B2C (`NotificationText.cs` and `WalletModel.FriendlyNote`).
 */

function extractOrderNumber(payload: string | Record<string, unknown> | null | undefined): string {
  if (!payload) return "";
  let parsed: Record<string, unknown> | null = null;
  if (typeof payload === "string") {
    try {
      const obj = JSON.parse(payload);
      if (obj && typeof obj === "object") parsed = obj as Record<string, unknown>;
    } catch {
      return "";
    }
  } else {
    parsed = payload;
  }
  if (!parsed) return "";
  const nested = parsed.payload && typeof parsed.payload === "object" ? (parsed.payload as Record<string, unknown>) : null;
  for (const root of [parsed, nested]) {
    if (!root) continue;
    for (const key of ["orderNumber", "OrderNumber", "shipmentNumber", "ShipmentNumber"]) {
      const val = root[key];
      if (typeof val === "string" && val.trim()) return val.trim();
    }
  }
  return "";
}

const TEMPLATES: Record<string, string> = {
  "order.submitted": "Order {0} was submitted and entered production.",
  "order.cancelled": "Order {0} was cancelled.",
  "order.status.changed": "The status of order {0} was updated.",
  "shipment.dispatched": "The shipment for order {0} was handed to the carrier.",
  "shipment.delivered": "Order {0} was delivered.",
  "order.price.approval_requested": "Your order price is awaiting approval.",
  "workflow.task.assigned": "A new task was registered for your order.",
};

export function localizeNotification(
  templateCode: string | null | undefined,
  payload: string | Record<string, unknown> | null | undefined,
  tk: (key: string) => string
): string {
  const code = (templateCode ?? "").trim();
  const arg = extractOrderNumber(payload);
  const templateKey = TEMPLATES[code];
  if (templateKey) return tk(templateKey).replace("{0}", arg);
  return code || tk("Notification");
}

export function isUnreadNotification(status?: string | null): boolean {
  const normalized = (status ?? "").toLowerCase();
  return normalized !== "read" && normalized !== "readatutc";
}

const NOTIFICATION_CATEGORIES: Record<string, string> = {
  order: "Order",
  logistics: "Logistics",
  quality: "Quality",
  production: "Production",
  account: "Account",
  system: "System",
};

export function categoryLabel(category: string | null | undefined, tk: (key: string) => string): string {
  const key = NOTIFICATION_CATEGORIES[(category ?? "").toLowerCase()];
  return key ? tk(key) : category || "";
}

/** Strips raw internal references (`checkout:...`, `topup:...`) like B2C `WalletEntry.FriendlyNote`. */
export function friendlyWalletNote(
  referenceNote: string | null | undefined,
  payAllLabel: string
): string | null {
  if (!referenceNote) return null;
  const lower = referenceNote.toLowerCase();
  if (lower.startsWith("checkout:") || lower.startsWith("topup:")) return null;
  if (lower.startsWith("payall:")) return referenceNote.includes("ORD-") ? referenceNote : payAllLabel;
  if (!referenceNote.includes(":")) return referenceNote;
  return null;
}
