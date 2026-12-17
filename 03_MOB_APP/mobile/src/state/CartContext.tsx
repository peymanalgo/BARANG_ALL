import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { OrderApi, type OrderDetail } from "../api";
import { useAuth } from "./AuthContext";
import { cleanDesignTitle } from "../utils/format";

export interface CartPreview {
  orderId: string;
  title: string;
  amount: number;
}

interface CartContextValue {
  /** Number of the customer's Draft orders (each wizard approval is one cart line). */
  count: number;
  /** First four drafts (title and amount) for the header cart sheet, like B2C `Cart?handler=Summary` */
  previews: CartPreview[];
  previewsLoaded: boolean;
  refresh: () => Promise<void>;
  /** Loads the previews once; call it when the cart sheet opens */
  loadPreviews: () => Promise<void>;
}

const PREVIEW_LIMIT = 4;

/** Title of a draft: the design note of its first active item, else the product of the snapshot (B2C CartModel.DescribeItem). */
export function draftTitle(detail: OrderDetail): string {
  const active = detail.items?.find((item) => item.isActive !== false);
  const snap = active?.snapshot;
  let title = "";
  for (const part of (active?.notes ?? "").split(" | ")) {
    if (part.startsWith("طرح: ")) title = part.slice("طرح: ".length).trim();
    else if (part.startsWith("متن طرح: ")) title = `«${part.slice("متن طرح: ".length).trim()}»`;
  }
  return cleanDesignTitle(title) || title || (snap?.productName || snap?.productCode || "").trim() || "—";
}

export const CartContext = createContext<CartContextValue>({ count: 0, previews: [], previewsLoaded: false, refresh: async () => undefined, loadPreviews: async () => undefined });

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { customerId } = useAuth();
  const [count, setCount] = useState(0);
  const [previews, setPreviews] = useState<CartPreview[]>([]);
  const [previewsLoaded, setPreviewsLoaded] = useState(false);
  const previewRequest = useRef<Promise<void> | null>(null);

  const refresh = useCallback(async () => {
    setPreviews([]);
    setPreviewsLoaded(false);
    if (!customerId) {
      setCount(0);
      return;
    }
    try {
      const result = await OrderApi.list({ customerId, status: "Draft", page: 1, pageSize: 100 });
      setCount(Array.isArray(result?.items) ? result.items.filter((x) => x?.status === "Draft").length : 0);
    } catch {
      // Badge only; leave the previous value
    }
  }, [customerId]);

  const loadPreviews = useCallback(async () => {
    if (previewsLoaded || !customerId) return;
    if (previewRequest.current) return previewRequest.current;
    previewRequest.current = (async () => {
      try {
        const result = await OrderApi.list({ customerId, status: "Draft", page: 1, pageSize: PREVIEW_LIMIT });
        const drafts = (result?.items ?? []).filter((item) => item.status === "Draft").slice(0, PREVIEW_LIMIT);
        const next: CartPreview[] = [];
        for (const draft of drafts) {
          try {
            const detail = await OrderApi.get(draft.id);
            const preview = await OrderApi.pricingPreview(draft.id, detail.version).catch(() => null);
            next.push({ orderId: draft.id, title: draftTitle(detail), amount: preview?.finalTotal ?? 0 });
          } catch {
            // A draft that cannot be read is skipped, as in B2C
          }
        }
        setPreviews(next);
        setPreviewsLoaded(true);
      } catch {
        // The sheet simply stays empty; the cart page reports errors itself
      } finally {
        previewRequest.current = null;
      }
    })();
    return previewRequest.current;
  }, [customerId, previewsLoaded]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo<CartContextValue>(() => ({ count, previews, previewsLoaded, refresh, loadPreviews }), [count, previews, previewsLoaded, refresh, loadPreviews]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  return useContext(CartContext);
}
