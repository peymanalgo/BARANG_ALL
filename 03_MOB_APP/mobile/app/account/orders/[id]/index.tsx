import React, { useEffect, useState } from "react";
import { Modal, Platform, Pressable, ScrollView, Share, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import * as Clipboard from "expo-clipboard";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "@/config/theme";
import {
  authorizedFileRequest,
  CustomerApi,
  LookupApi,
  OrderApi,
  type LookupOption,
  type OrderDesignFile,
  type OrderDetail,
  type OrderItem,
  type PricingPreview,
  type TrackingInfo,
  type WalletPaymentStatus,
} from "@/api";
import { useI18n } from "@/i18n/I18nContext";
import { useAuth } from "@/state/AuthContext";
import { errorMessage, useAsync, useRequireAuth } from "@/ui/hooks";
import { AppText, Button, Card, Chip, ErrorState, Field, InlineAlert, Screen, ScreenLoader, ScrollBody, useToast } from "@/ui/primitives";
import { AccountAppBar } from "@/components/AccountMenu";
import { Sheet } from "@/components/Sheet";
import { AuthenticatedImage } from "@/components/AuthenticatedImage";
import { AmountRow, StatusPill, Stepper, Tag } from "@/components/account/OrderWidgets";
import { formatAmount, friendlyNotes, toLocaleDigits } from "@/utils/format";
import { formatAppDate, formatAppDateTime } from "@/utils/jalali";
import { printSizeOf } from "@/studio/layout";
import {
  cancelErrorMessage,
  colorName,
  designPrintCm,
  orderStatusLabel,
  positionLabel,
  quoteLines,
  shipmentLabel,
  timelineEventLabel,
  uomLabel,
  walletPayErrorMessage,
} from "@/utils/orderStatus";
import { saveAuthorizedFile, loadAuthorizedFile } from "@/utils/download";

interface LoadedOrder {
  order: OrderDetail;
  tracking: TrackingInfo | null;
  wallet: WalletPaymentStatus | null;
  quote: PricingPreview | null;
  designs: OrderDesignFile[];
  reasons: LookupOption[];
}

const isMockup = (file: OrderDesignFile): boolean => file.sourceType === "Mockup";
const codeOf = (err: unknown): string => ((err as { code?: string | null } | null)?.code ?? "").toString();

/** Order tracking page, laid out like B2C Account/Order.cshtml. */
export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { culture, tk, t, brandName, mapError } = useI18n();
  const { customerId, customerReady } = useAuth();
  useRequireAuth();
  const toast = useToast();
  const router = useRouter();
  const orderId = typeof id === "string" ? id : "";

  const [paying, setPaying] = useState(false);
  const [paidNotice, setPaidNotice] = useState(false);
  const [payErrorCode, setPayErrorCode] = useState<string | null>(null);
  const [toppingUp, setToppingUp] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("customer-change");
  const [cancelText, setCancelText] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [cancelErrorCode, setCancelErrorCode] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);

  const loaded = useAsync<LoadedOrder | null>(async () => {
    if (!orderId) return null;
    const order = await OrderApi.get(orderId);
    const [tracking, wallet, quote, designs, reasons] = await Promise.all([
      OrderApi.tracking(orderId).catch(() => null),
      OrderApi.walletPayment(orderId).catch(() => null),
      OrderApi.pricingPreview(orderId, order.version).catch(() => null),
      OrderApi.designs(orderId).catch(() => [] as OrderDesignFile[]),
      LookupApi.cancellationReasons(culture).catch(() => [] as LookupOption[]),
    ]);
    return { order, tracking, wallet, quote, designs: designs ?? [], reasons: reasons ?? [] };
  }, [orderId, culture]);

  // The reason list arrives with the order; the form opens on its first option, like a <select>
  useEffect(() => {
    const first = loaded.data?.reasons?.[0]?.code;
    if (first) setCancelReason(first);
  }, [loaded.data?.reasons]);

  const copy = async (value: string) => {
    await Clipboard.setStringAsync(value);
    toast.show(tk("Copied"), "ok");
  };

  const openLightbox = async (file: OrderDesignFile) => {
    const uri = await loadAuthorizedFile(await authorizedFileRequest(orderId, file.fileVersionId, { kind: "full" }), `${file.fileVersionId}-full`);
    if (uri) setLightbox(uri);
  };

  const downloadDesign = async (file: OrderDesignFile) => {
    setDownloading(file.fileVersionId);
    try {
      const name = file.fileName || `design-${file.fileVersionId.slice(0, 8)}.png`;
      await saveAuthorizedFile(await authorizedFileRequest(orderId, file.fileVersionId, { kind: "full" }), name, file.mediaType || "image/png");
    } catch (err) {
      toast.show(errorMessage(err, mapError), "error");
    } finally {
      setDownloading(null);
    }
  };

  const payRemaining = async () => {
    setPaying(true);
    setPaidNotice(false);
    setPayErrorCode(null);
    try {
      const fresh = await OrderApi.get(orderId);
      await OrderApi.payRemainingWithWallet(orderId, fresh.version);
      setPaidNotice(true);
      await loaded.reload();
    } catch (err) {
      setPayErrorCode(codeOf(err) || "payment-failed");
    } finally {
      setPaying(false);
    }
  };

  // Charges exactly the missing amount and opens the sandbox gateway, like the B2C inline charge form
  const topUpDeficit = async () => {
    if (!customerId || !loaded.data?.wallet) return;
    setToppingUp(true);
    try {
      const { remaining, walletBalance } = loaded.data.wallet;
      const result = await CustomerApi.createTopUp(customerId, Math.ceil(remaining - walletBalance));
      if (result?.paymentToken) router.push(`/payment/mock/${encodeURIComponent(result.paymentToken)}`);
      else setPayErrorCode("topup-failed");
    } catch (err) {
      toast.show(errorMessage(err, mapError), "error");
    } finally {
      setToppingUp(false);
    }
  };

  const submitCancel = async () => {
    setCancelling(true);
    setCancelErrorCode(null);
    try {
      const fresh = await OrderApi.get(orderId);
      await OrderApi.cancel(orderId, cancelReason.trim() || "customer-change", cancelText.trim(), fresh.version);
      setCancelOpen(false);
      setCancelText("");
      await loaded.reload();
    } catch (err) {
      setCancelErrorCode(codeOf(err) || "cancel-failed");
    } finally {
      setCancelling(false);
    }
  };

  // Browsers print the page; native apps hand the receipt to the system share sheet
  const printReceipt = async () => {
    const data = loaded.data;
    if (!data) return;
    if (Platform.OS === "web") {
      window.print();
      return;
    }
    const total = data.quote?.finalTotal ?? data.wallet?.total ?? 0;
    await Share.share({
      message: [
        `${brandName} — ${tk("Order")} ${data.order.orderNumber ?? ""}`,
        `${tk("Order date")}: ${formatAppDate(data.order.orderDate, culture)}`,
        `${tk("Total")}: ${formatAmount(total, culture)}`,
      ].join("\n"),
    });
  };

  const data = loaded.data;
  const order = data?.order;
  const status = order?.status ?? "";
  const wallet = data?.wallet ?? null;
  const items = (order?.items ?? []).filter((item) => item.isActive !== false) as OrderItem[];
  const designs = (data?.designs ?? []).filter((file) => !isMockup(file));
  const mockups = (data?.designs ?? []).filter(isMockup);
  const previewFiles = designs.length > 0 ? designs : mockups;
  const stage = status === "Delivered" ? 3 : status === "Submitted" ? 2 : 1;
  const cancellable = status === "Draft" || status === "Submitted";
  const paidOrder = (wallet && wallet.paid > 0) || paidNotice;
  const money = (value: number | null | undefined) => (value === null || value === undefined ? "—" : formatAmount(value, culture));
  const summary = quoteLines(data?.quote as unknown as Record<string, unknown> | null, tk);
  const when = (iso?: string | null) => (iso ? formatAppDateTime(iso, culture) : "—");

  if (!customerReady || loaded.loading) {
    return (
      <Screen>
        <AccountAppBar title={tk("Order")} />
        <ScreenLoader />
      </Screen>
    );
  }
  if (!data || !order) {
    return (
      <Screen>
        <AccountAppBar title={tk("Order")} />
        {loaded.error ? <ErrorState message={errorMessage(loaded.error, mapError)} onRetry={() => loaded.reload()} /> : <AppText variant="muted" center>{tk("Order not found.")}</AppText>}
      </Screen>
    );
  }

  const payLabel = t("پرداخت {0} تومانی از کیف پول", "Pay {0} Toman from wallet", "دفع {0} تومان من المحفظة", "Pagar {0} tomans desde el monedero");
  const topUpLabel = t("شارژ {0} تومان", "Top up {0} Toman", "شحن {0} تومان", "Recargar {0} tomans");

  return (
    <Screen>
      <AccountAppBar title={`${tk("Order")} ${order.orderNumber ?? "—"}`} />
      <ScrollBody contentStyle={{ gap: 14 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <View style={{ flex: 1, gap: 4, minWidth: 180 }}>
            <AppText variant="body">{`${tk("Order date")}: ${formatAppDate(order.orderDate, culture)}`}</AppText>
            <AppText variant="caption">{`${tk("Submitted: ")}${when(order.submittedAtUtc)}`}</AppText>
          </View>
          <StatusPill status={status} label={orderStatusLabel(status, tk)} />
        </View>
        {order.orderNumber ? (
          <Pressable accessibilityRole="button" onPress={() => void copy(order.orderNumber ?? "")} hitSlop={8} style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start" }}>
            <Ionicons name="copy-outline" size={16} color={COLORS.primaryDark} />
            <AppText variant="label" color={COLORS.primaryDark}>{tk("Copy number")}</AppText>
          </Pressable>
        ) : null}

        {previewFiles.length > 0 ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
            <Card style={{ flexBasis: "47%", flexGrow: 1, gap: 10 }}>
              <AppText variant="h3">{tk("Preview on t-shirt")}</AppText>
              {previewFiles.map((file) => (
                <View key={`preview-${file.fileVersionId}`} style={{ gap: 4 }}>
                  <AuthenticatedImage orderId={orderId} fileVersionId={file.fileVersionId} variant={designs.length > 0 ? "composite" : "full"} style={{ width: "100%", height: 150, borderRadius: 10 }} />
                  <AppText variant="caption">{`${tk("Print")} ${positionLabel(file.printPositionCode, tk)}`}</AppText>
                </View>
              ))}
            </Card>
            {designs.length > 0 ? (
              <Card style={{ flexBasis: "47%", flexGrow: 1, gap: 12 }}>
                <AppText variant="h3">{tk("Ordered design")}</AppText>
                {designs.map((file) => {
                  const item = items.find((candidate) => !file.orderItemId || candidate.id === file.orderItemId);
                  const cm = designPrintCm(item, file.printPositionCode);
                  return (
                    <View key={file.fileVersionId} style={{ gap: 8 }}>
                      <Pressable accessibilityRole="button" accessibilityLabel={tk("View design large")} onPress={() => void openLightbox(file)}>
                        <AuthenticatedImage orderId={orderId} fileVersionId={file.fileVersionId} variant="thumb" style={{ width: "100%", height: 150, borderRadius: 10 }} />
                      </Pressable>
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                        {file.fileName ? <Tag text={file.fileName} /> : null}
                        <Tag text={positionLabel(file.printPositionCode, tk)} />
                        {cm ? <Tag text={`${tk("Print size")}: ${toLocaleDigits(cm.width, culture)} × ${toLocaleDigits(cm.height, culture)} cm`} /> : null}
                      </View>
                      <Button variant="secondary" compact icon="download-outline" label={tk("Download design")} loading={downloading === file.fileVersionId} onPress={() => void downloadDesign(file)} />
                    </View>
                  );
                })}
              </Card>
            ) : null}
          </View>
        ) : null}

        {paidNotice ? <InlineAlert kind="ok" message={`✓ ${tk("Wallet payment completed successfully.")}`} /> : null}
        {payErrorCode ? (
          <View style={{ gap: 6 }}>
            <InlineAlert kind="error" message={walletPayErrorMessage(payErrorCode, tk)} />
            <Button variant="ghost" compact label={tk("Top up wallet")} onPress={() => router.push("/account/wallet")} />
          </View>
        ) : null}

        {wallet && status !== "Cancelled" && status !== "Draft" ? (
          <Card style={{ gap: 10 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <AppText variant="h3">{tk("Payment status")}</AppText>
              <StatusPill status={wallet.fullyPaid ? "Delivered" : "Submitted"} label={wallet.fullyPaid ? tk("Paid") : tk("Unpaid")} />
            </View>
            <AmountRow label={tk("Total")} value={money(wallet.total)} />
            <AmountRow label={tk("Paid")} value={money(wallet.paid)} />
            {!wallet.fullyPaid ? <AmountRow label={tk("Remaining")} value={money(wallet.remaining)} /> : null}
            {!wallet.fullyPaid && status === "Submitted" ? (
              <View style={{ gap: 10, paddingTop: 6, borderTopWidth: 1, borderTopColor: COLORS.border }}>
                <Button variant="ghost" compact label={tk("Invoice")} onPress={() => router.push(`/account/orders/${orderId}/invoice`)} />
                <Button
                  label={payLabel.replace("{0}", money(wallet.remaining))}
                  icon="wallet-outline"
                  loading={paying}
                  disabled={toppingUp || wallet.walletBalance < wallet.remaining}
                  onPress={() => void payRemaining()}
                />
                {wallet.walletBalance < wallet.remaining ? (
                  <View style={{ gap: 8 }}>
                    <AppText variant="caption">{tk("Insufficient balance; top up the deficit:")}</AppText>
                    <Button label={topUpLabel.replace("{0}", money(wallet.remaining - wallet.walletBalance))} loading={toppingUp} disabled={paying} onPress={() => void topUpDeficit()} />
                  </View>
                ) : null}
              </View>
            ) : null}
          </Card>
        ) : null}

        {status === "Draft" ? (
          <Card style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10, backgroundColor: COLORS.okSoft, borderColor: COLORS.ok }}>
            <AppText style={{ flex: 1, minWidth: 160 }}>{tk("This order is a draft; it is not submitted yet.")}</AppText>
            <Button compact label={tk("Add another design to this order")} onPress={() => router.navigate("/studio?new=1")} />
          </Card>
        ) : null}

        {status === "Cancelled" ? (
          <InlineAlert kind="error" message={`✕ ${tk("This order was cancelled.")}`} />
        ) : (
          <Card style={{ gap: 10 }}>
            <Stepper stage={stage} labels={[tk("Placed"), tk("In production"), tk("Shipped"), tk("Delivered")]} culture={culture} />
            <AppText variant="caption">{`⏱ ${tk("Estimated delivery: 3–5 business days after print approval.")}`}</AppText>
          </Card>
        )}

        {cancelErrorCode ? <InlineAlert kind="error" message={cancelErrorMessage(cancelErrorCode, tk)} /> : null}

        <Card style={{ gap: 12 }}>
          <AppText variant="h3">{tk("Order items")}</AppText>
          {items.length === 0 ? <AppText variant="muted">{tk("No items.")}</AppText> : null}
          {items.map((item, index) => {
            const snap = item.snapshot;
            const size = (snap?.sizeCode ?? "").trim();
            const variant = (snap?.variantDisplayName || snap?.variantSku || "").trim();
            const specs = [variant && variant.toLowerCase() !== size.toLowerCase() ? variant : "", size, colorName(snap?.colorCode, tk)].filter(Boolean);
            const ops = (item.printOperations ?? []).filter((op) => op.isActive !== false);
            return (
              <View key={item.id} style={{ gap: 4, paddingTop: index > 0 ? 10 : 0, borderTopWidth: index > 0 ? 1 : 0, borderTopColor: COLORS.border }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <AppText variant="title" style={{ flex: 1 }}>{snap?.productName || snap?.productCode || item.productName || "—"}</AppText>
                  <Tag text={`${toLocaleDigits(item.quantity, culture)} ${uomLabel(snap?.uomCode, tk)}`} />
                </View>
                {specs.length > 0 ? <AppText variant="muted">{specs.join(" · ")}</AppText> : null}
                {item.notes ? <AppText variant="caption">{friendlyNotes(item.notes, culture)}</AppText> : null}
                {ops.length > 0 ? (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {ops.map((op, opIndex) => {
                      // The size is the code B2C stores, or the A-size matching the recorded centimetres; a real print method is shown beside it
                      const method = (op.printMethodCode ?? "").trim();
                      const size = /^A[345]$/i.test(method) ? method.toUpperCase() : printSizeOf({ ...op, printMethodCode: null });
                      return (
                        <Tag
                          key={op.id ?? opIndex}
                          text={[positionLabel(op.printPositionCode, tk), op.width && op.height ? `${toLocaleDigits(op.width, culture)}×${toLocaleDigits(op.height, culture)} cm` : "", size, /^A[345]$/i.test(method) ? "" : method].filter(Boolean).join(" · ")}
                        />
                      );
                    })}
                  </View>
                ) : null}
              </View>
            );
          })}
        </Card>

        {order.shippingAddress ? (
          <Card style={{ gap: 4 }}>
            <AppText variant="h3">{tk("Shipping address")}</AppText>
            <AppText bold>{order.shippingAddress.recipientName || "—"}</AppText>
            <AppText variant="caption">{order.shippingAddress.recipientMobile || order.shippingAddress.recipientPhone || ""}</AppText>
            <AppText variant="muted">
              {[order.shippingAddress.province, order.shippingAddress.city, order.shippingAddress.district, order.shippingAddress.addressLine1, order.shippingAddress.addressLine2].filter(Boolean).join("، ")}
            </AppText>
            {order.shippingAddress.postalCode ? <AppText variant="caption">{order.shippingAddress.postalCode}</AppText> : null}
          </Card>
        ) : null}

        {data.tracking?.shipments?.length ? (
          <Card style={{ gap: 12 }}>
            <AppText variant="h3">{tk("Shipments")}</AppText>
            {data.tracking.shipments.map((shipment, index) => (
              <View key={shipment.shipmentNumber ?? index} style={{ gap: 4, paddingTop: index > 0 ? 10 : 0, borderTopWidth: index > 0 ? 1 : 0, borderTopColor: COLORS.border }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <AppText bold>{shipment.shipmentNumber || "—"}</AppText>
                  <StatusPill status={shipment.status ?? ""} label={shipmentLabel(shipment.status, tk)} />
                </View>
                <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                  <AppText variant="caption">{`${tk("Carrier")}: ${shipment.carrierCode || "—"} · ${tk("Tracking")}: ${shipment.trackingCode || "—"}`}</AppText>
                  {shipment.trackingCode ? (
                    <Pressable accessibilityRole="button" onPress={() => void copy(shipment.trackingCode ?? "")} hitSlop={6}>
                      <AppText variant="label" color={COLORS.primaryDark}>{tk("Copy")}</AppText>
                    </Pressable>
                  ) : null}
                </View>
                <AppText variant="caption">{`${tk("Shipped")}: ${when(shipment.shippedAtUtc)} · ${tk("Delivered")}: ${when(shipment.deliveredAtUtc)}`}</AppText>
              </View>
            ))}
          </Card>
        ) : null}

        <Card style={{ gap: 8 }}>
          <AppText variant="h3">{tk("Price summary")}</AppText>
          {summary.lines.length === 0 && !summary.total ? (
            wallet ? (
              <>
                <AmountRow label={tk("Order amount")} value={money(wallet.total)} bold />
                <AmountRow label={tk("Paid")} value={money(wallet.paid)} />
                {!wallet.fullyPaid ? <AmountRow label={tk("Remaining")} value={money(wallet.remaining)} /> : null}
              </>
            ) : (
              <AppText variant="caption">{tk("The detailed price appears here once production tariffs are applied.")}</AppText>
            )
          ) : (
            <>
              {summary.lines.map((line) => (
                <AmountRow key={line.label} label={line.label} value={money(line.amount)} />
              ))}
              {summary.total ? <AmountRow label={summary.total.label} value={money(summary.total.amount)} bold /> : null}
            </>
          )}
        </Card>

        {cancellable ? (
          <Card style={{ gap: 10 }}>
            <AppText variant="h3">{tk("Cancel order")}</AppText>
            {paidOrder ? <AppText variant="caption">{tk("This order is paid. Cancelling refunds the full amount to your wallet within 2–3 business days; cancellation is not possible once printing starts.")}</AppText> : null}
            <Button variant="danger" label={tk("Cancel this order")} onPress={() => { setCancelErrorCode(null); setCancelOpen(true); }} />
          </Card>
        ) : null}

        {data.tracking?.events?.length ? (
          <Card style={{ gap: 10 }}>
            <AppText variant="h3">{tk("Timeline")}</AppText>
            {[...data.tracking.events]
              .sort((a, b) => Date.parse(b.occurredAtUtc) - Date.parse(a.occurredAtUtc))
              .map((event, index) => (
                <View key={`${event.type}-${event.occurredAtUtc}-${index}`} style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}>
                  <AppText style={{ flex: 1 }}>{timelineEventLabel(event.type, tk)}</AppText>
                  <AppText variant="caption">{when(event.occurredAtUtc)}</AppText>
                </View>
              ))}
          </Card>
        ) : null}

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          <Button variant="secondary" compact icon="print-outline" label={tk("Print receipt")} onPress={() => void printReceipt()} />
          <Button variant="ghost" compact label={tk("Back to orders")} onPress={() => router.push("/account/orders")} />
        </View>
      </ScrollBody>

      <Sheet visible={cancelOpen} onClose={() => !cancelling && setCancelOpen(false)} title={tk("Cancel order")}>
        <View style={{ gap: 12, paddingVertical: 6 }}>
          {cancelErrorCode ? <InlineAlert kind="error" message={cancelErrorMessage(cancelErrorCode, tk)} /> : null}
          {paidOrder ? <InlineAlert kind="info" message={tk("Cancel this paid order? The amount refunds to your wallet.")} /> : null}
          {data.reasons.length > 0 ? (
            <View style={{ gap: 8 }}>
              <AppText variant="label">{tk("Reason")}</AppText>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {data.reasons.map((reason) => (
                  <Chip key={reason.code} label={reason.displayName} active={reason.code === cancelReason} onPress={() => setCancelReason(reason.code)} />
                ))}
              </ScrollView>
            </View>
          ) : null}
          <Field label={tk("Details (optional)")} value={cancelText} onChangeText={setCancelText} />
          <Button variant="danger" label={tk("Cancel this order")} loading={cancelling} onPress={() => void submitCancel()} />
        </View>
      </Sheet>

      <Modal visible={lightbox !== null} transparent animationType="fade" onRequestClose={() => setLightbox(null)}>
        <Pressable accessibilityRole="button" accessibilityLabel={tk("Close")} style={styles.lightbox} onPress={() => setLightbox(null)}>
          <Image source={{ uri: lightbox ?? "" }} style={{ width: "100%", height: "82%" }} contentFit="contain" />
        </Pressable>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  lightbox: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.9)", alignItems: "center", justifyContent: "center", padding: 16 },
});
