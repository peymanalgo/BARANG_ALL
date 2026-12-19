import React, { useCallback, useState } from "react";
import { Pressable, Platform, RefreshControl, ScrollView, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "@/config/theme";
import { OrderApi, WizardApi, type OrderDetail } from "@/api";
import type { CultureCode } from "@/i18n/types";
import { useI18n } from "@/i18n/I18nContext";
import { useAuth } from "@/state/AuthContext";
import { useCart } from "@/state/CartContext";
import { errorMessage, isInsufficientBalance } from "@/ui/hooks";
import { AppBar, AppText, Button, Card, Divider, EmptyState, ErrorState, InlineAlert, Screen, ScreenLoader } from "@/ui/primitives";
import { StoreHeader } from "@/components/StoreHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Sheet } from "@/components/Sheet";
import { cleanDesignTitle, formatAmount, toLocaleDigits } from "@/utils/format";
import { printSizeOf } from "@/studio/layout";

const NO_TITLE = "—";
type PayMethod = "wallet" | "gateway";

interface CartRow {
  orderId: string;
  version: number;
  title: string;
  /** B2C meta line parts: product, variant, quantity (when above 1), print size, packaging */
  meta: string[];
  amount: number;
}

interface PayOutcome {
  /** Order number (or id) with how it was paid, e.g. "ORD-12 (wallet)" */
  paid: { orderId: string; label: string }[];
  cleaned: string[];
  /** Orders whose payment or cleanup failed, with the message to show */
  failed: { orderId: string; message: string }[];
}

/** Title and meta of a cart row, read from the draft's first active item (B2C CartModel.DescribeItem). */
function describeDraft(
  detail: OrderDetail,
  product: string,
  variant: string,
  packaging: string,
  tk: (key: string) => string,
  culture: CultureCode
): { title: string; meta: string[] } {
  const active = detail.items?.find((item) => item.isActive !== false);
  if (!active) return { title: NO_TITLE, meta: [] };
  const snap = active.snapshot;
  let title = "";
  for (const part of (active.notes ?? "").split(" | ")) {
    if (part.startsWith("طرح: ")) title = part.slice("طرح: ".length).trim();
    else if (part.startsWith("متن طرح: ")) title = `«${part.slice("متن طرح: ".length).trim()}»`;
  }
  if (!title) {
    // A draft that names neither its design nor its product is called by the product half of its variant
    title = product || variant.split(" - ")[0].trim() || NO_TITLE;
  }

  const meta: string[] = [];
  if (product) meta.push(product);
  if (variant) meta.push(variant);
  // Quantities are written in the digits of the language (Persian for fa/ar), like B2C Cart.cshtml
  if (active.quantity > 1) meta.push(`${tk("Qty: ")}${toLocaleDigits(active.quantity, culture)}`);
  const printOp = active.printOperations?.find((op) => op.isActive !== false);
  const printSize = printOp ? printSizeOf(printOp) : "";
  if (printSize) meta.push(`${tk("Print: ")}${printSize}`);
  if (packaging) meta.push(`${tk("Packaging: ")}${packaging}`);
  return { title: cleanDesignTitle(title, culture) || title, meta };
}

const hasActiveItem = (detail: OrderDetail | null): boolean => !!detail?.items?.some((item) => item.isActive !== false);

/** Shopping cart backed by the customer's Draft orders, matching B2C Pages/Cart. */
export default function CartScreen() {
  const { culture, tk, mapError } = useI18n();
  const { ready, signedIn, customerId, customerReady } = useAuth();
  const cart = useCart();
  const router = useRouter();

  const [rows, setRows] = useState<CartRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<CartRow | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [payMethod, setPayMethod] = useState<PayMethod | null>(null);
  const [outcome, setOutcome] = useState<PayOutcome | null>(null);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError(null);
      if (!signedIn || !customerId) {
        setRows([]);
        setLoading(false);
        setRefreshing(false);
        return;
      }
      try {
        // Product snapshot is filled at final submit; for drafts the names come from the wizard catalog
        const [draftRes, cfg] = await Promise.all([OrderApi.list({ customerId, status: "Draft", page: 1, pageSize: 100 }), WizardApi.config(culture).catch(() => null)]);
        const variants = new Map<string, { product: string; variant: string }>();
        const packagingNames = new Map<string, string>();
        for (const product of cfg?.products ?? []) {
          for (const variant of product.variants ?? []) {
            variants.set(variant.id, { product: (product.name || product.code || "").trim(), variant: (variant.displayName || [variant.sizeCode, variant.colorCode].filter(Boolean).join(" · ")).trim() });
          }
        }
        for (const option of cfg?.packaging ?? []) {
          if (option.code) packagingNames.set(option.code, option.name);
        }

        const next: CartRow[] = [];
        for (const draft of (draftRes?.items ?? []).filter((item) => item.status === "Draft")) {
          try {
            const detail = await OrderApi.get(draft.id);
            const active = detail.items?.find((item) => item.isActive !== false);
            const snap = active?.snapshot;
            let product = (snap?.productName || snap?.productCode || "").trim();
            let variant = (snap?.sizeCode && snap?.colorCode ? `${snap.sizeCode} · ${snap.colorCode}` : (snap?.variantDisplayName || snap?.variantSku || "")).trim();
            const catalog = active?.productVariantId ? variants.get(active.productVariantId) : undefined;
            if (catalog) {
              if (!product) product = catalog.product;
              if (!variant) variant = catalog.variant;
            }
            // A variant name that already contains the product name is shown alone
            if (product && variant.startsWith(product)) product = "";
            const [profile, preview] = await Promise.all([OrderApi.businessProfile(draft.id).catch(() => null), OrderApi.pricingPreview(draft.id, detail.version).catch(() => null)]);
            const packagingCode = profile?.packagingTypeCode ?? "";
            next.push({
              orderId: draft.id,
              version: detail.version,
              ...describeDraft(detail, product, variant, packagingNames.get(packagingCode) ?? packagingCode, tk, culture),
              amount: preview?.finalTotal ?? 0,
            });
          } catch {
            // A draft that cannot be read is skipped, as in B2C
          }
        }
        setRows(next);
      } catch (err) {
        setError(errorMessage(err, mapError));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [signedIn, customerId, culture, mapError, tk]
  );

  useFocusEffect(
    useCallback(() => {
      if (ready) void load();
    }, [ready, load])
  );

  const confirmRemove = async () => {
    if (!removing) return;
    setRemoveBusy(true);
    setRemoveError(null);
    try {
      const version = (await OrderApi.get(removing.orderId).catch(() => null))?.version ?? removing.version;
      await OrderApi.cancel(removing.orderId, "customer-change", "حذف از سبد خرید", version);
      setRemoving(null);
      setRows((current) => current.filter((row) => row.orderId !== removing.orderId));
      void cart.refresh();
    } catch (err) {
      setRemoveError(errorMessage(err, mapError));
    } finally {
      setRemoveBusy(false);
    }
  };

  /** Sequential per-draft checkout, oldest first, with wallet falling back to the gateway (B2C OnPostPayAllAsync). */
  const payAll = async (method: PayMethod) => {
    setPayMethod(method);
    const result: PayOutcome = { paid: [], cleaned: [], failed: [] };
    for (const row of [...rows].reverse()) {
      try {
        const detail = await OrderApi.get(row.orderId);
        if (!hasActiveItem(detail)) {
          // A draft without items (an unfinished wizard) cannot be paid; it is cleaned out of the cart
          try {
            await OrderApi.cancel(row.orderId, "customer-change", "پاک‌سازی پیش‌نویس خالی", detail.version);
            result.cleaned.push(row.orderId);
          } catch (err) {
            result.failed.push({ orderId: row.orderId, message: errorMessage(err, mapError) });
          }
          continue;
        }
        const paid = await checkoutOne(row.orderId, detail.version, method);
        result.paid.push({ orderId: row.orderId, label: `${paid.orderNumber ?? row.orderId} (${tk(paid.paidWith)})` });
      } catch (err) {
        result.failed.push({ orderId: row.orderId, message: errorMessage(err, mapError) });
      }
    }
    const settled = new Set([...result.paid.map((entry) => entry.orderId), ...result.cleaned]);
    setRows((current) => current.filter((row) => !settled.has(row.orderId)));
    setOutcome(result);
    setPayMethod(null);
    void cart.refresh();
  };

  /** Pays one draft. A wallet payment that cannot be covered continues through the gateway. */
  const checkoutOne = async (orderId: string, version: number, method: PayMethod): Promise<{ orderNumber: string | null; paidWith: PayMethod }> => {
    const number = (res: unknown) => ((res as { order?: { orderNumber?: string } } | null)?.order?.orderNumber ?? null);
    if (method === "wallet") {
      try {
        return { orderNumber: number(await OrderApi.checkoutWallet(orderId, version)), paidWith: "wallet" };
      } catch (err) {
        if (!isInsufficientBalance(err)) throw err;
        const fresh = (await OrderApi.get(orderId)).version;
        return { orderNumber: number(await OrderApi.checkoutGatewayMock(orderId, fresh)), paidWith: "gateway" };
      }
    }
    return { orderNumber: number(await OrderApi.checkoutGatewayMock(orderId, version)), paidWith: "gateway" };
  };

  const grandTotal = rows.reduce((sum, row) => sum + row.amount, 0);

  return (
    <Screen>
      {Platform.OS === "web" ? <StoreHeader /> : <AppBar title={tk("Cart")} right={<Button compact variant="secondary" icon="add" label={tk("Add new order")} onPress={() => router.navigate("/studio?new=1")} />} />}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(true); }} tintColor={COLORS.primary} />}
        showsVerticalScrollIndicator={false}
      >
        {Platform.OS === "web" ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
            <AppText variant="h1">{tk("Cart")}</AppText>
            <Button compact variant="secondary" icon="add" label={tk("Add new order")} onPress={() => router.navigate("/studio?new=1")} />
          </View>
        ) : null}

        {!ready ? (
          <ScreenLoader />
        ) : !signedIn || !customerReady ? (
          <EmptyState
            icon="cart-outline"
            title={tk("Sign in to your account to view the cart.")}
            action={!signedIn ? <Button label={tk("Sign in")} onPress={() => router.push("/auth/login?returnUrl=%2Fcart")} /> : <Button label={tk("Complete profile")} onPress={() => router.push("/auth/complete-profile?returnUrl=%2Fcart")} />}
          />
        ) : loading ? (
          <ScreenLoader />
        ) : error ? (
          <ErrorState message={error} onRetry={() => load()} />
        ) : (
          <>
            {rows.length === 0 ? (
              <EmptyState
                icon="cart-outline"
                title={outcome && outcome.failed.length === 0 ? tk("The cart was paid and is now empty ✅") : tk("Your cart is empty — order your next design from the wizard!")}
              />
            ) : (
              <>
                {rows.map((row) => (
                  <Card key={row.orderId} style={{ gap: 10 }}>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                      <View style={{ flex: 1, gap: 4 }}>
                        <AppText variant="title">{row.title}</AppText>
                        {row.meta.length ? <AppText variant="caption">{row.meta.join(" · ")}</AppText> : null}
                      </View>
                      <View style={{ alignItems: "flex-end" }}>
                        <AppText variant="title">{formatAmount(row.amount, culture)}</AppText>
                        <AppText variant="caption">{tk("Toman")}</AppText>
                      </View>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={tk("Remove from cart")}
                      disabled={payMethod !== null}
                      onPress={() => {
                        setRemoveError(null);
                        setRemoving(row);
                      }}
                      hitSlop={6}
                      style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start" }}
                    >
                      <Ionicons name="trash-outline" size={17} color={COLORS.err} />
                      <AppText variant="label" color={COLORS.err}>{tk("Remove")}</AppText>
                    </Pressable>
                  </Card>
                ))}

                {outcome ? (
                  <View style={{ gap: 4 }}>
                    {outcome.paid.length ? <InlineAlert kind="ok" message={`${tk("Paid — submitted orders:")} ${outcome.paid.map((entry) => entry.label).join(" · ")}`} /> : null}
                    {outcome.failed.length ? (
                      <InlineAlert kind="error" message={`${tk("These items were not paid and stay in the cart:")} ${outcome.failed.map((item) => item.message).join("، ")}`} />
                    ) : null}
                    {!outcome.paid.length && !outcome.failed.length ? <InlineAlert kind="error" message={tk("Payment failed")} /> : null}
                  </View>
                ) : null}

                <Card style={{ gap: 12 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <AppText variant="title">{tk("Cart total")}</AppText>
                <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6 }}>
                  <AppText variant="h2" color={COLORS.primaryDark}>{formatAmount(grandTotal, culture)}</AppText>
                  <AppText variant="caption">{tk("Toman")}</AppText>
                </View>
              </View>
              <Divider />
              <Button icon="card-outline" label={tk("Pay all (gateway)")} loading={payMethod === "gateway"} disabled={payMethod !== null} onPress={() => void payAll("gateway")} />
              <Button variant="secondary" icon="wallet-outline" label={tk("Pay all (wallet)")} loading={payMethod === "wallet"} disabled={payMethod !== null} onPress={() => void payAll("wallet")} />
                </Card>
              </>
            )}
          </>
        )}
        {/* The footer waits for the list: shown while the rows load it would sit under the title and jump down */}
        {ready && signedIn && customerReady && !loading && !error ? <SiteFooter /> : null}
      </ScrollView>

      <Sheet visible={removing !== null} onClose={() => !removeBusy && setRemoving(null)} title={tk("Remove from cart")}>
        <View style={{ gap: 14, paddingVertical: 8 }}>
          <AppText>{tk("Remove this item from the cart?")}</AppText>
          {removeError ? <InlineAlert kind="error" message={`${tk("Could not remove the item")} — ${removeError}`} /> : null}
          <Button variant="danger" label={tk("Remove")} loading={removeBusy} onPress={() => void confirmRemove()} />
          <Button variant="secondary" label={tk("Cancel")} disabled={removeBusy} onPress={() => setRemoving(null)} />
        </View>
      </Sheet>
    </Screen>
  );
}
