import React, { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "@/config/theme";
import { SiteApi } from "@/api";
import { useI18n } from "@/i18n/I18nContext";
import { useAsync } from "@/ui/hooks";
import { AppBar, AppText, Button, Card, Screen, ScreenLoader, ScrollBody } from "@/ui/primitives";
import { formatAmount } from "@/utils/format";

/** Sandbox bank gateway of the wallet top-up flow, matching B2C Payment/Mock.cshtml. */
export default function MockPaymentScreen() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  const { culture, tk, brandName } = useI18n();
  const router = useRouter();
  const [busy, setBusy] = useState<"pay" | "fail" | null>(null);
  const [result, setResult] = useState<"success" | "failed" | null>(null);

  const info = useAsync(async () => {
    if (!token) return null;
    return SiteApi.topUp(String(token));
  }, [token]);

  const submit = async (success: boolean) => {
    if (!token) return;
    setBusy(success ? "pay" : "fail");
    try {
      await SiteApi.topUpMockCallback(String(token), success, `MOCK-${Date.now()}`);
      setResult(success ? "success" : "failed");
    } catch {
      // B2C lands on the same page with result=failed when the callback is rejected
      setResult("failed");
    } finally {
      setBusy(null);
    }
  };

  const data = info.data;
  const status = (data?.status ?? "").toLowerCase();
  const backToWallet = <Button label={tk("Back to wallet")} onPress={() => router.replace("/account/wallet")} />;

  let body: React.ReactNode;
  if (info.loading) body = <ScreenLoader />;
  else if (info.error || !data) {
    body = (
      <Card style={{ gap: 8 }}>
        <AppText variant="h2">{tk("Transaction not found")}</AppText>
        <AppText variant="muted">{tk("The payment token is invalid or expired.")}</AppText>
      </Card>
    );
  } else if (result === "success") {
    body = (
      <Card style={{ gap: 10, borderColor: COLORS.ok }}>
        <Ionicons name="checkmark-circle" size={44} color={COLORS.ok} style={{ alignSelf: "center" }} />
        <AppText variant="h2" center>{tk("Payment completed successfully")}</AppText>
        <AppText center>{`${formatAmount(data.amount, culture)} ${tk("Toman was added to your wallet.")}`}</AppText>
        {backToWallet}
      </Card>
    );
  } else if (result === "failed") {
    body = (
      <Card style={{ gap: 10, borderColor: COLORS.err }}>
        <Ionicons name="close-circle" size={44} color={COLORS.err} style={{ alignSelf: "center" }} />
        <AppText variant="h2" center>{tk("Payment failed")}</AppText>
        <AppText center>{tk("Nothing was charged; you can try again.")}</AppText>
        {backToWallet}
      </Card>
    );
  } else if (status === "paid") {
    body = (
      <Card style={{ gap: 10, borderColor: COLORS.ok }}>
        <Ionicons name="checkmark-circle" size={44} color={COLORS.ok} style={{ alignSelf: "center" }} />
        <AppText variant="h2" center>{tk("This transaction was already paid")}</AppText>
        {backToWallet}
      </Card>
    );
  } else if (status && status !== "pending") {
    body = (
      <Card style={{ gap: 10 }}>
        <AppText variant="h2" center>{tk("This transaction is no longer payable")}</AppText>
        {backToWallet}
      </Card>
    );
  } else {
    body = (
      <Card style={{ gap: 14 }}>
        <Row label={tk("Merchant")} value={brandName} />
        <Row label={tk("Tracking number")} value={data.number || "—"} />
        <Row label={tk("Payable amount")} value={`${formatAmount(data.amount, culture)} ${tk("Toman")}`} strong />
        <Button label={tk("Pay successfully (test)")} loading={busy === "pay"} disabled={busy !== null} onPress={() => void submit(true)} />
        <Button variant="secondary" label={tk("Fail payment (test)")} loading={busy === "fail"} disabled={busy !== null} onPress={() => void submit(false)} />
        <AppText variant="caption">{tk("This page simulates a bank gateway; each button reports its result to the system exactly like the real one.")}</AppText>
      </Card>
    );
  }

  return (
    <Screen>
      <AppBar title={tk("Sandbox payment gateway")} />
      <ScrollBody contentStyle={{ gap: 16 }}>
        <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
          <Ionicons name="flash" size={26} color={COLORS.primary} />
          <View style={{ flex: 1 }}>
            <AppText variant="title">{tk("Internet payment gateway")}</AppText>
            <AppText variant="caption">{tk("Sandbox environment — Peyrang test gateway (mock; the real gateway will be connected later).")}</AppText>
          </View>
        </View>
        {body}
      </ScrollBody>
    </Screen>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
      <AppText variant="muted">{label}</AppText>
      <AppText variant={strong ? "h2" : "body"} bold={strong} color={strong ? COLORS.primaryDark : COLORS.text}>{value}</AppText>
    </View>
  );
}
