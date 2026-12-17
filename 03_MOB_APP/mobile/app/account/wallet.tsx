import React, { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, RADIUS } from "@/config/theme";
import { CustomerApi, type WalletSummary, type WalletTopUp } from "@/api";
import { useI18n } from "@/i18n/I18nContext";
import { useAuth } from "@/state/AuthContext";
import { errorMessage, useAsync, useRequireAuth } from "@/ui/hooks";
import { AppText, Button, Card, InlineAlert, ErrorState, Field, Screen, ScreenLoader, StatusChip, useToast } from "@/ui/primitives";
import { AccountAppBar } from "@/components/AccountMenu";
import { formatMoney, normalizeDigits, toLocaleDigits } from "@/utils/format";
import { formatAppDateTime } from "@/utils/jalali";
import { friendlyWalletNote } from "@/utils/notifications";

const PRESETS = [100_000, 300_000, 500_000, 1_000_000];
const MIN_TOP_UP = 10_000;

function useReasonLabels() {
  const { t } = useI18n();
  return {
    reason: (code: string | null | undefined): string => {
      switch (code) {
        case "topup":
          return t("شارژ کیف پول", "Wallet top-up", "شحن المحفظة", "Recarga de billetera");
        case "manual_adjustment":
          return t("تنظیم دستی", "Manual adjustment", "تعديل يدوي", "Ajuste manual");
        case "purchase":
          return t("خرید", "Purchase", "شراء", "Compra");
        case "order_refund":
          return t("بازگشت وجه سفارش", "Order refund", "استرداد الطلب", "Reembolso del pedido");
        case "gift":
          return t("هدیه دعوت از دوستان", "Referral gift", "هدية الدعوة", "Regalo por recomendación");
        default:
          return code || "—";
      }
    },
    topUpStatus: (status: string | undefined): string => {
      switch (status) {
        case "Pending":
          return t("در انتظار پرداخت", "Pending", "قيد الدفع", "Pendiente");
        case "Paid":
          return t("پرداخت‌شده", "Paid", "مدفوع", "Pagado");
        case "Failed":
          return t("ناموفق", "Failed", "فاشل", "Fallido");
        case "Cancelled":
          return t("لغوشده", "Cancelled", "ملغى", "Cancelado");
        default:
          return status || "—";
      }
    },
  };
}

/** Wallet balance, top-up through the sandbox gateway, top-up history and the transaction list. */
export default function WalletScreen() {
  const { culture, tk, t, mapError } = useI18n();
  const { customerId, customerReady } = useAuth();
  useRequireAuth();
  const toast = useToast();
  const router = useRouter();
  const labels = useReasonLabels();
  const params = useLocalSearchParams<{ amount?: string; charged?: string; failed?: string }>();

  // Counted while useAsync itself is loading, so that the first focus below does not ask for the same data twice
  const loading = useRef(0);
  const track = async <T,>(request: () => Promise<T>): Promise<T> => {
    loading.current += 1;
    try {
      return await request();
    } finally {
      loading.current -= 1;
    }
  };
  const wallet = useAsync<WalletSummary | null>(() => (customerId ? track(() => CustomerApi.wallet(customerId)) : Promise.resolve(null)), [customerId]);
  const topUps = useAsync<WalletTopUp[] | null>(() => (customerId ? track(() => CustomerApi.topUps(customerId, 20)) : Promise.resolve(null)), [customerId]);

  const [amountInput, setAmountInput] = useState("");
  const [charging, setCharging] = useState(false);
  const [chargeError, setChargeError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [cancelling, setCancelling] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // A "top up the deficit" link from the order page prefills the amount
  useEffect(() => {
    if (typeof params.amount === "string" && /^\d+$/.test(params.amount)) {
      setAmountInput(toLocaleDigits(params.amount, culture));
    }
  }, [params.amount, culture]);

  // The sandbox gateway page returns here with its outcome in the query string
  useEffect(() => {
    if (params.charged === "1") setNotice({ kind: "ok", text: tk("Your wallet was topped up successfully.") });
    else if (params.failed === "1") setNotice({ kind: "error", text: tk("The payment failed; nothing was added to your wallet.") });
  }, [params.charged, params.failed, tk]);

  // The reloaders are stable; the result objects change after every load and would re-trigger the focus effect
  const reloadWallet = wallet.reload;
  const reloadTopUps = topUps.reload;
  const reload = useCallback(
    async (silent = false) => {
      setRefreshing(!silent);
      await Promise.all([reloadWallet(), reloadTopUps()]);
      setRefreshing(false);
    },
    [reloadWallet, reloadTopUps]
  );

  // The balance and the lists are asked for again whenever the customer comes back to this screen
  useFocusEffect(
    useCallback(() => {
      if (customerReady && loading.current === 0) void reload(true);
    }, [customerReady, reload])
  );

  const charge = async (presetAmount?: number) => {
    if (!customerId) return;
    setChargeError(null);
    setNotice(null);
    const amount = presetAmount ?? Number(normalizeDigits(amountInput).replace(/[^0-9]/g, ""));
    if (!Number.isFinite(amount) || amount <= 0) {
      setChargeError(tk("The top-up request failed; check the amount and retry."));
      return;
    }
    if (amount < MIN_TOP_UP) {
      setChargeError(tk("The minimum top-up amount is 10,000."));
      return;
    }
    // The B2C amount field moves in steps of 1,000
    if (amount % 1000 !== 0) {
      setChargeError(tk("Enter the amount as a multiple of 1,000 Toman."));
      return;
    }
    setCharging(true);
    try {
      const result = await CustomerApi.createTopUp(customerId, amount);
      const token = result?.paymentToken;
      if (!token) {
        setChargeError(tk("The top-up request failed; check the amount and retry."));
        return;
      }
      setAmountInput("");
      router.push(`/payment/mock/${encodeURIComponent(token)}`);
    } catch (err) {
      setChargeError(errorMessage(err, mapError));
    } finally {
      setCharging(false);
    }
  };

  const cancelTopUp = async (topUp: WalletTopUp) => {
    if (!customerId) return;
    setCancelling(topUp.id);
    try {
      await CustomerApi.cancelTopUp(customerId, topUp.id, topUp.version);
      await reload(true);
    } catch (err) {
      toast.show(errorMessage(err, mapError), "error");
    } finally {
      setCancelling(null);
    }
  };

  const balance = wallet.data?.balance ?? 0;
  const currency = wallet.data?.currencyCode;
  const transactions = wallet.data?.transactions ?? [];
  // One list of the top-up requests with their status; only a pending one can be cancelled (B2C Wallet.cshtml)
  const topUpRequests = topUps.data ?? [];
  const payAllLabel = t("پرداخت یکجای سبد خرید", "Cart pay-all", "دفع السلة دفعة واحدة", "Pago total del carrito");

  return (
    <Screen>
      <AccountAppBar title={tk("Wallet & transactions")} />
      {!customerReady ? (
        <ScreenLoader />
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void reload()} tintColor={COLORS.primary} />}
          showsVerticalScrollIndicator={false}
        >
          {notice ? <InlineAlert kind={notice.kind} message={notice.text} /> : null}

          {wallet.error ? (
            <ErrorState message={errorMessage(wallet.error, mapError)} onRetry={() => wallet.reload()} />
          ) : (
            <Card style={{ backgroundColor: COLORS.panelDark, borderColor: COLORS.panelDark, gap: 6 }}>
              <AppText variant="caption" color={COLORS.studioSub}>{tk("Current balance")}</AppText>
              <AppText variant="h1" color={COLORS.studioAcc}>{wallet.loading ? "…" : formatMoney(balance, culture, currency)}</AppText>
              <AppText variant="caption" color={COLORS.studioSub}>{tk("Your wallet credit for faster order payments.")}</AppText>
            </Card>
          )}

          <Card style={{ gap: 12 }}>
            <AppText variant="h3">{tk("Top up wallet")}</AppText>
            {chargeError ? <InlineAlert kind="error" message={chargeError} /> : null}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {PRESETS.map((preset) => (
                <Pressable
                  key={preset}
                  accessibilityRole="button"
                  accessibilityState={{ selected: Number(normalizeDigits(amountInput)) === preset }}
                  onPress={() => setAmountInput(toLocaleDigits(String(preset), culture))}
                  style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.primary, backgroundColor: COLORS.surface }}
                >
                  <AppText bold color={COLORS.primaryDark}>{formatMoney(preset, culture, currency)}</AppText>
                </Pressable>
              ))}
            </View>
            <Field
              label={tk("Amount (Toman)")}
              value={amountInput}
              onChangeText={setAmountInput}
              keyboardType="number-pad"
              placeholder={tk("The minimum top-up amount is 10,000.")}
            />
            <Button label={tk("Go to payment gateway")} icon="card-outline" loading={charging} onPress={() => void charge()} />
          </Card>

          {topUps.error ? (
            <ErrorState message={errorMessage(topUps.error, mapError)} onRetry={() => topUps.reload()} />
          ) : topUpRequests.length > 0 ? (
            <Card style={{ gap: 10 }}>
              <AppText variant="h3">{tk("Top-up requests")}</AppText>
              {topUpRequests.map((topUp) => (
                <View key={topUp.id} style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                  <StatusChip
                    status={topUp.status === "Paid" ? "delivered" : topUp.status === "Submitted" || topUp.status === "Pending" ? "submitted" : "cancelled"}
                    label={labels.topUpStatus(topUp.status)}
                  />
                  <View style={{ flex: 1, minWidth: 120 }}>
                    <AppText bold style={{ textAlign: "left" }}>{topUp.number || "—"}</AppText>
                    <AppText variant="caption">{formatAppDateTime(topUp.createdAtUtc, culture)}</AppText>
                  </View>
                  <AppText bold color={COLORS.ok}>{`+${formatMoney(topUp.amount, culture, currency)}`}</AppText>
                  {topUp.status === "Pending" ? (
                    <Button
                      compact
                      variant="ghost"
                      label={tk("Cancel")}
                      loading={cancelling === topUp.id}
                      disabled={cancelling !== null}
                      onPress={() => void cancelTopUp(topUp)}
                    />
                  ) : null}
                </View>
              ))}
            </Card>
          ) : null}

          <Card style={{ gap: 4 }}>
            <AppText variant="h3">{tk("Recent transactions")}</AppText>
            {transactions.length === 0 ? (
              <AppText variant="muted" style={{ paddingVertical: 10 }}>{tk("No transactions yet.")}</AppText>
            ) : (
              transactions.map((tx) => {
                const direction = (tx.direction || "").toLowerCase();
                const incoming = direction === "credit" || direction.includes("in");
                const note = friendlyWalletNote(tx.referenceNote, payAllLabel);
                return (
                  <View key={tx.id} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: COLORS.border }}>
                    <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: incoming ? COLORS.okSoft : COLORS.errSoft }}>
                      <Ionicons name={incoming ? "arrow-down" : "arrow-up"} size={18} color={incoming ? COLORS.ok : COLORS.err} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <AppText bold>{labels.reason(tx.reasonCode)}</AppText>
                      {note ? <AppText variant="caption" numberOfLines={1}>{note}</AppText> : null}
                      <AppText variant="caption">{formatAppDateTime(tx.createdAtUtc, culture)}</AppText>
                    </View>
                    <AppText bold color={incoming ? COLORS.ok : COLORS.text}>
                      {`${incoming ? "+" : "−"}${formatMoney(Math.abs(tx.amount), culture, currency)}`}
                    </AppText>
                  </View>
                );
              })
            )}
          </Card>
        </ScrollView>
      )}
    </Screen>
  );
}
