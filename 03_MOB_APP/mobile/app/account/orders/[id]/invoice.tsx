import React from "react";
import { Platform, Share, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { COLORS } from "@/config/theme";
import { CustomerApi, OrderApi, type Invoice, type OrderDetail, type WalletPaymentStatus } from "@/api";
import { useI18n } from "@/i18n/I18nContext";
import { useAuth } from "@/state/AuthContext";
import { errorMessage, useAsync, useRequireAuth } from "@/ui/hooks";
import { AppText, Button, Card, Divider, ErrorState, Screen, ScreenLoader, ScrollBody } from "@/ui/primitives";
import { AccountAppBar } from "@/components/AccountMenu";
import { formatAmount } from "@/utils/format";
import { formatAppDateTime } from "@/utils/jalali";

interface InvoiceData {
  order: OrderDetail;
  payment: WalletPaymentStatus | null;
  fiscal: Invoice | null;
}

/** Order invoice / receipt, matching B2C Account/InvoicePrint.cshtml. */
export default function OrderInvoiceScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { culture, tk, t, brandName, mapError } = useI18n();
  const { customerId, user, customerReady } = useAuth();
  useRequireAuth();
  const orderId = typeof id === "string" ? id : "";

  const loaded = useAsync<InvoiceData | null>(async () => {
    if (!orderId) return null;
    const [order, payment, fiscal] = await Promise.all([
      OrderApi.get(orderId),
      OrderApi.walletPayment(orderId).catch(() => null),
      customerId ? CustomerApi.invoice(customerId, orderId).catch(() => null) : Promise.resolve(null),
    ]);
    return { order, payment, fiscal };
  }, [orderId, customerId]);

  const data = loaded.data;
  const fiscal = data?.fiscal ?? null;
  const total = data?.payment?.total ?? fiscal?.finalTotal ?? 0;
  const fullyPaid = data?.payment?.fullyPaid ?? false;
  const customerName = data?.order.customer?.displayName || user?.displayName || "—";
  const money = (value: number | null | undefined) => (value === null || value === undefined ? "—" : formatAmount(value, culture));
  // B2C reads the product name and SKU from the order item; the fiscal invoice replaces them when issued
  const rows = fiscal?.items?.length
    ? fiscal.items.map((item) => ({ name: item.productName || "—", sku: item.variantSku || "", quantity: item.quantity }))
    : (data?.order.items ?? [])
        .filter((item) => item.isActive !== false)
        .map((item) => ({ name: item.productName || "—", sku: item.variantSku || "", quantity: item.quantity }));

  // Browsers print to PDF; native apps hand the invoice text to the system share sheet
  const printOrShare = async () => {
    if (Platform.OS === "web") {
      window.print();
      return;
    }
    const lines = [
      `${brandName} — ${tk("Order invoice")}`,
      `${tk("Order")}: ${data?.order.orderNumber || orderId}`,
      `${tk("Customer")}: ${customerName}`,
      ...(rows ?? []).map((row) => `${row.name} · ${row.sku} · ${row.quantity}`),
      `${tk("Total")}: ${money(total)} ${tk("Toman")}`,
    ];
    await Share.share({ message: lines.join("\n") });
  };

  return (
    <Screen>
      <AccountAppBar title={tk("Order invoice")} />
      {!customerReady || loaded.loading ? (
        <ScreenLoader />
      ) : loaded.error || !data ? (
        <ErrorState message={errorMessage(loaded.error, mapError)} onRetry={() => loaded.reload()} />
      ) : (
        <ScrollBody>
          <Card style={{ gap: 16 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", gap: 10, paddingBottom: 14, borderBottomWidth: 3, borderBottomColor: COLORS.primary }}>
              <View>
                <AppText variant="h2" color={COLORS.primaryDark}>{brandName}</AppText>
                <AppText>{tk("Order invoice")}</AppText>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <AppText bold>{data.order.orderNumber || "—"}</AppText>
                {data.order.createdAtUtc ? <AppText variant="caption">{formatAppDateTime(data.order.createdAtUtc, culture)}</AppText> : null}
              </View>
            </View>

            <View style={{ flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
              <AppText variant="muted">{`${tk("Customer")}: `}<AppText bold>{customerName}</AppText></AppText>
              <AppText variant="muted">{`${tk("Payment")}: `}<AppText bold>{fullyPaid ? tk("Paid") : tk("Unpaid")}</AppText></AppText>
            </View>

            <View style={{ gap: 0 }}>
              <View style={{ flexDirection: "row", backgroundColor: COLORS.primarySoft, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 6 }}>
                <AppText variant="label" style={{ flex: 2 }}>{tk("Item")}</AppText>
                <AppText variant="label" style={{ flex: 2 }}>{tk("Variant")}</AppText>
                <AppText variant="label" style={{ flex: 1 }}>{tk("Qty")}</AppText>
              </View>
              {rows.map((row, index) => (
                <View key={`${row.sku}-${index}`} style={{ flexDirection: "row", paddingVertical: 9, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: COLORS.border }}>
                  <AppText style={{ flex: 2 }}>{row.name}</AppText>
                  <AppText style={{ flex: 2 }}>{row.sku}</AppText>
                  <AppText style={{ flex: 1 }}>{formatAmount(row.quantity, culture)}</AppText>
                </View>
              ))}
            </View>

            <Divider />
            <View style={{ gap: 6 }}>
              {fiscal ? (
                <>
                  <TotalRow label={`${tk("Subtotal")}:`} value={money(fiscal.subtotal)} />
                  {fiscal.discountTotal > 0 ? <TotalRow label={`${tk("Discount")}:`} value={`−${money(fiscal.discountTotal)}`} /> : null}
                  {fiscal.taxTotal > 0 ? <TotalRow label={`${tk("VAT")}:`} value={money(fiscal.taxTotal)} /> : null}
                </>
              ) : null}
              <View style={{ flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: 8 }}>
                <AppText>{`${tk("Total")}:`}</AppText>
                <AppText variant="h2" color={COLORS.ok}>{`${money(total)} ${tk("Toman")}`}</AppText>
              </View>
            </View>
          </Card>
          <Button icon="print-outline" label={tk("Print / Save PDF")} onPress={() => void printOrShare()} />
        </ScrollBody>
      )}
    </Screen>
  );
}

function TotalRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: 8 }}>
      <AppText variant="muted">{label}</AppText>
      <AppText bold>{value}</AppText>
    </View>
  );
}
