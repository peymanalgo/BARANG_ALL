import React, { useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../../config/theme";
import type { Address, PricingPreview, WizardConfig } from "../../api";
import { CultureCode } from "../../i18n/types";
import { useI18n } from "../../i18n/I18nContext";
import { AppText, Button, useUiFont } from "../../ui/primitives";
import { formatMoney } from "../../utils/format";
import type { PayMethod } from "../../studio/checkout";

const C = {
  panel: COLORS.studioPanel,
  panel2: COLORS.studioPanel2,
  ink: COLORS.studioInk,
  sub: COLORS.studioSub,
  acc: COLORS.studioAcc,
  ok: COLORS.studioOk,
  bad: COLORS.studioBad,
  border: COLORS.studioBorder,
};
const ACCENT_SOFT = "rgba(246,178,60,0.14)";

const inputStyle = { backgroundColor: C.panel2, borderWidth: 1, borderColor: C.border, borderRadius: 10, color: C.ink, paddingHorizontal: 12, paddingVertical: 10, minHeight: 44, fontSize: 14.5 } as const;

function Caption({ children }: { children: React.ReactNode }) {
  return <Text style={{ color: C.sub, fontSize: 12.5, fontWeight: "700" }}>{children}</Text>;
}

function Card({ selected, onPress, children }: { selected?: boolean; onPress?: () => void; children: React.ReactNode }) {
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityState={onPress ? { selected: !!selected } : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={{ padding: 14, borderRadius: 12, borderWidth: 1, borderColor: selected ? C.acc : C.border, backgroundColor: selected ? ACCENT_SOFT : C.panel2, gap: 4 }}
    >
      {children}
    </Pressable>
  );
}

function Footer({ onBack, onContinue, backLabel, continueLabel, continueDisabled, busy }: { onBack: () => void; onContinue: () => void; backLabel: string; continueLabel: string; continueDisabled?: boolean; busy?: boolean }) {
  const font = useUiFont();
  return (
    <View style={{ flexDirection: "row", gap: 10, padding: 12, borderTopWidth: 1, borderTopColor: C.border, backgroundColor: C.panel }}>
      <Pressable accessibilityRole="button" onPress={onBack} style={{ flex: 1, minHeight: 48, borderRadius: 10, borderWidth: 1, borderColor: C.border, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ color: C.ink, fontFamily: font, fontWeight: "700" }}>{backLabel}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        disabled={continueDisabled || busy}
        onPress={onContinue}
        style={{ flex: 1.4, minHeight: 48, borderRadius: 10, backgroundColor: C.acc, alignItems: "center", justifyContent: "center", opacity: continueDisabled || busy ? 0.5 : 1 }}
      >
        {busy ? <ActivityIndicator color="#1c1917" /> : <Text style={{ color: "#1c1917", fontFamily: font, fontWeight: "800" }}>{continueLabel}</Text>}
      </Pressable>
    </View>
  );
}

// ───────────── Phase 2 ─────────────
export interface NewAddress {
  addressLine1: string;
  city: string;
  postalCode: string;
}
export interface GiftDetails {
  name: string;
  phone: string;
  address: string;
  message: string;
}
export interface ShippingChoice {
  packagingTypeCode: string | null;
  addressId: string | null;
  newAddress: NewAddress | null;
  gift: GiftDetails | null;
}
const EMPTY_NEW_ADDRESS: NewAddress = { addressLine1: "", city: "", postalCode: "" };
const EMPTY_GIFT: GiftDetails = { name: "", phone: "", address: "", message: "" };

/** One line of an address, the way the B2C wizard lists it: province, city, district, lines, postal code. */
export function wizardAddressLine(a: Address): string {
  return [a.provinceCode, a.cityCode, a.district, a.addressLine1, a.addressLine2, a.postalCode].filter((part) => part && part.trim()).join("، ");
}

export function ShippingPhase({ config, addresses, giftEnabled, value, onChange, onBack, onContinue, culture }: {
  config: WizardConfig | null;
  addresses: Address[];
  giftEnabled: boolean;
  value: ShippingChoice;
  onChange: (next: Partial<ShippingChoice>) => void;
  onBack: () => void;
  onContinue: () => void;
  culture: CultureCode;
}) {
  const { tk, culture: lang } = useI18n();
  const usingNew = value.newAddress !== null;
  const newAddress = value.newAddress ?? EMPTY_NEW_ADDRESS;
  const gift = value.gift ?? EMPTY_GIFT;

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.studioBg1 }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: 28 }} showsVerticalScrollIndicator={false}>
        <AppText variant="h2" color={C.ink}>{tk("Packaging & shipping")}</AppText>
        <AppText color={C.sub}>{tk("Pick the packaging method and the recipient address.")}</AppText>
        <Text style={{ color: C.sub, fontSize: 14 }}>
          {"🚚 "}
          {tk("Shipping time:")}
          {" "}
          <Text style={{ color: "#ffd98a", fontWeight: "700" }}>{tk("3–5 business days")}</Text>
        </Text>

        <View style={{ gap: 10 }}>
          <Caption>{tk("Packaging method")}</Caption>
          {(config?.packaging ?? []).map((option) => (
            <Card key={option.code} selected={value.packagingTypeCode === option.code} onPress={() => onChange({ packagingTypeCode: option.code })}>
              <Text style={{ color: C.ink, fontWeight: "700" }}>{option.name}</Text>
              <Text style={{ color: C.sub, fontSize: 12.5 }}>{option.code === "GIFT" || option.code === "gift" ? tk("Gift recipient details") : tk("Packaging method")}</Text>
              {option.price && option.price > 0 ? (
                <Text style={{ color: C.acc, fontWeight: "700" }}>{`+${formatMoney(option.price, lang, config?.currencyCode, tk("Toman"))}`}</Text>
              ) : (
                <Text style={{ color: "#8ff0c4", fontWeight: "700" }}>{tk("Free")}</Text>
              )}
            </Card>
          ))}
        </View>

        <View style={{ gap: 10 }}>
          <Caption>{tk("Delivery address")}</Caption>
          {addresses.map((address) => (
            <Card key={address.id} selected={!usingNew && value.addressId === address.id} onPress={() => onChange({ addressId: address.id, newAddress: null })}>
              <Text style={{ color: C.ink, fontWeight: "700" }}>{`📍 ${address.title || address.addressLine1}`}</Text>
              {wizardAddressLine(address) ? <Text style={{ color: C.sub, fontSize: 13 }} numberOfLines={2}>{wizardAddressLine(address)}</Text> : null}
            </Card>
          ))}
          <Card selected={usingNew} onPress={() => onChange({ newAddress: newAddress, addressId: null })}>
            <Text style={{ color: usingNew ? C.acc : C.ink, fontWeight: "700" }}>{tk("＋ New address")}</Text>
            <Text style={{ color: C.sub, fontSize: 12.5 }}>{tk("Register a new address for this order")}</Text>
          </Card>
          {usingNew ? (
            <View style={{ gap: 10 }}>
              <TextInput value={newAddress.addressLine1} onChangeText={(addressLine1) => onChange({ newAddress: { ...newAddress, addressLine1 } })} placeholder={tk("Full address")} placeholderTextColor={C.sub} style={inputStyle} />
              <TextInput value={newAddress.city} onChangeText={(city) => onChange({ newAddress: { ...newAddress, city } })} placeholder={tk("City")} placeholderTextColor={C.sub} style={inputStyle} />
              <TextInput value={newAddress.postalCode} onChangeText={(postalCode) => onChange({ newAddress: { ...newAddress, postalCode } })} placeholder={tk("Postal code")} placeholderTextColor={C.sub} style={inputStyle} keyboardType="number-pad" />
            </View>
          ) : null}
        </View>

        {giftEnabled ? (
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Switch value={value.gift !== null} onValueChange={(on) => onChange({ gift: on ? gift : null })} trackColor={{ true: C.acc }} thumbColor={C.ink} accessibilityLabel={tk("Send to someone else (gift)")} />
              <Text style={{ color: C.ink, fontWeight: "700", flex: 1 }}>{`🎁 ${tk("Send to someone else (gift)")}`}</Text>
            </View>
            {value.gift !== null ? (
              <View style={{ gap: 10 }}>
                <Caption>{tk("Gift recipient details")}</Caption>
                <TextInput value={gift.name} onChangeText={(name) => onChange({ gift: { ...gift, name } })} placeholder={tk("Recipient name")} placeholderTextColor={C.sub} style={inputStyle} />
                <TextInput value={gift.phone} onChangeText={(phone) => onChange({ gift: { ...gift, phone } })} placeholder={tk("Recipient phone")} placeholderTextColor={C.sub} style={[inputStyle, { textAlign: "left" }]} keyboardType="phone-pad" />
                <TextInput value={gift.address} onChangeText={(address) => onChange({ gift: { ...gift, address } })} placeholder={tk("Recipient address")} placeholderTextColor={C.sub} style={inputStyle} />
                <TextInput value={gift.message} onChangeText={(message) => onChange({ gift: { ...gift, message } })} placeholder={tk("Occasion message (printed on the gift card) ✨")} placeholderTextColor={C.sub} style={[inputStyle, { minHeight: 80 }]} multiline />
              </View>
            ) : null}
          </View>
        ) : null}

        {!value.packagingTypeCode ? <Text style={{ color: C.acc, fontWeight: "700" }}>{tk("Pick a packaging method first")}</Text> : null}
      </ScrollView>
      <Footer
        backLabel={tk("← Back to designing")}
        continueLabel={tk("Continue — review →")}
        onBack={onBack}
        onContinue={onContinue}
        continueDisabled={!value.packagingTypeCode}
      />
    </View>
  );
}

// ───────────── Phase 3 ─────────────
export interface ReviewRow {
  label: string;
  value: string;
}

export function ReviewPhase({ rows, pricing, currency, error, onBack, onApprove, busy, culture, preview }: {
  rows: ReviewRow[];
  pricing: PricingPreview | null;
  currency?: string;
  error: string | null;
  onBack: () => void;
  onApprove: () => void;
  busy: boolean;
  culture: CultureCode;
  /** The shirt with the design and text, as it will be printed */
  preview: React.ReactNode;
}) {
  const { tk } = useI18n();
  const [accepted, setAccepted] = useState(false);
  const money = (amount: number) => formatMoney(amount, culture, currency, tk("Toman"));

  // B2C price lines: the four totals that are not zero, then the discount as a negative number, then tax
  const priceRows: { label: string; amount: number }[] = [];
  if (pricing) {
    (
      [
        [tk("Product"), pricing.rawProductTotal],
        [tk("Printing"), pricing.printTotal],
        [tk("Packaging"), pricing.packagingTotal],
        [tk("Shipping"), pricing.shippingTotal],
      ] as const
    ).forEach(([label, amount]) => {
      if (typeof amount === "number" && amount !== 0) priceRows.push({ label, amount });
    });
    if (pricing.discountTotal > 0) priceRows.push({ label: tk("Discount"), amount: -pricing.discountTotal });
    if (pricing.taxTotal > 0) priceRows.push({ label: tk("Tax"), amount: pricing.taxTotal });
  }

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.studioBg1 }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 28 }} showsVerticalScrollIndicator={false}>
        <AppText variant="h2" color={C.ink}>{tk("Order review")}</AppText>
        <AppText color={C.sub}>{tk("Check everything, then proceed to payment.")}</AppText>
        {busy ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <ActivityIndicator color={C.acc} />
            <Text style={{ color: C.sub }}>{tk("Loading…")}</Text>
          </View>
        ) : null}
        {error ? <Text style={{ color: C.bad }}>{error}</Text> : null}
        {pricing ? (
          <>
            <View style={{ gap: 14, padding: 14, borderRadius: 12, backgroundColor: C.panel2 }}>
              <View style={{ alignItems: "center", paddingVertical: 6 }}>{preview}</View>
              <View style={{ gap: 8 }}>
                {rows.map((row) => (
                  <View key={row.label} style={{ flexDirection: "row", gap: 12 }}>
                    <Text style={{ color: C.sub, minWidth: 96 }}>{row.label}</Text>
                    <Text style={{ color: C.ink, fontWeight: "600", flex: 1 }}>{row.value}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={{ padding: 14, borderRadius: 12, backgroundColor: C.panel2, gap: 10 }}>
              <Caption>{tk("Price breakdown")}</Caption>
              {priceRows.map((row) => (
                <View key={row.label} style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Text style={{ color: C.sub }}>{row.label}</Text>
                  <Text style={{ color: C.ink, fontWeight: "600" }}>{row.amount === 0 ? tk("Free") : money(row.amount)}</Text>
                </View>
              ))}
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingTop: 10, borderTopWidth: 1, borderTopColor: C.border }}>
                <Text style={{ color: C.acc, fontWeight: "800" }}>{tk("Payable amount")}</Text>
                <Text style={{ color: C.acc, fontWeight: "800", fontSize: 18 }}>{money(pricing.finalTotal)}</Text>
              </View>
              <Text style={{ color: C.sub, fontSize: 12.5 }}>{tk("The final price is calculated and guaranteed by the system; it won't change after approval.")}</Text>
            </View>

            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: accepted }} onPress={() => setAccepted((v) => !v)} style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
              <Ionicons name={accepted ? "checkbox" : "square-outline"} size={22} color={accepted ? C.acc : C.sub} />
              <Text style={{ color: C.sub, flex: 1 }}>{tk("I accept the printing & return policy for custom-printed orders.")}</Text>
            </Pressable>
          </>
        ) : null}
      </ScrollView>
      <Footer backLabel={tk("← Back")} continueLabel={tk("Approve & continue to payment →")} onBack={onBack} onContinue={onApprove} continueDisabled={!pricing || !accepted} busy={busy} />
    </View>
  );
}

// ───────────── Phase 4 ─────────────
export function PaymentPhase({ total, currency, walletBalance, onBack, onGateway, onWallet, busy, method, culture, summary, demo }: {
  total: number;
  currency?: string | undefined;
  walletBalance: number | null;
  onBack: () => void;
  onGateway: () => void;
  onWallet: () => void;
  busy: boolean;
  method: PayMethod | null;
  culture: CultureCode;
  /** Short chips of what is being ordered: design, product, size, quantity */
  summary: string[];
  /** Development build: B2C labels the sandbox gateway as a demo only in the development environment */
  demo: boolean;
}) {
  const { tk } = useI18n();
  return (
    <View style={{ flex: 1, backgroundColor: COLORS.studioBg1 }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 28 }} showsVerticalScrollIndicator={false}>
        <AppText variant="h2" color={C.ink}>{tk("Payment & submit")}</AppText>
        <AppText color={C.sub}>
          {demo ? tk("Pick a payment method — in this version the demo gateway always succeeds.") : tk("Pick a payment method and finish your order.")}
        </AppText>

        <View style={{ gap: 10, padding: 14, borderRadius: 12, backgroundColor: C.panel2 }}>
          <Caption>{tk("Order summary")}</Caption>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {summary.map((chip) => (
              <View key={chip} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: 1, borderColor: C.border, backgroundColor: C.panel }}>
                <Text style={{ color: C.sub, fontSize: 12 }}>{chip}</Text>
              </View>
            ))}
          </View>
          <Text style={{ color: C.ink, fontSize: 30, fontWeight: "900", textAlign: "center", paddingVertical: 6 }}>{formatMoney(total, culture, currency)}</Text>
          <Text style={{ color: C.sub, textAlign: "center" }}>{`${tk("Toman")} — ${tk("Payable amount")}`}</Text>
          <Text style={{ color: C.sub, fontSize: 12.5, textAlign: "center" }}>{tk("Shipping is already included in this total.")}</Text>
        </View>

        <Card onPress={onGateway}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Text style={{ fontSize: 22 }}>🏦</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: C.ink, fontWeight: "700" }}>{tk("Bank payment gateway")}</Text>
              <Text style={{ color: C.sub, fontSize: 12.5 }}>
                {demo ? tk("Redirects to the demo gateway (always succeeds in this version)") : tk("Secure online payment with a bank card")}
              </Text>
            </View>
            {busy && method === "gateway" ? <ActivityIndicator color={C.acc} /> : null}
          </View>
        </Card>
        <Card onPress={onWallet}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Text style={{ fontSize: 22 }}>👛</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: C.ink, fontWeight: "700" }}>{tk("Wallet")}</Text>
              <Text style={{ color: C.sub, fontSize: 12.5 }}>{tk("Pay from your wallet balance")}</Text>
              <Text style={{ color: C.ok, fontWeight: "700", fontSize: 13 }}>
                {walletBalance !== null ? `${tk("Balance")}: ${formatMoney(walletBalance, culture, currency, tk("Toman"))}` : "—"}
              </Text>
            </View>
            {busy && method === "wallet" ? <ActivityIndicator color={C.acc} /> : null}
          </View>
        </Card>
      </ScrollView>
      <View style={{ padding: 12, borderTopWidth: 1, borderTopColor: C.border, backgroundColor: C.panel }}>
        <Button variant="secondary" label={tk("← Back to review")} onPress={onBack} />
      </View>
    </View>
  );
}

/**
 * The gateway page of the B2C wizard. Core only has the sandbox checkout, so the dialog is the mock bank
 * page in every environment; only its wording differs (demo in development, neutral in production).
 */
export function GatewayDialog({ visible, amount, currency, culture, demo, onClose, onPay }: {
  visible: boolean;
  amount: number;
  currency?: string;
  culture: CultureCode;
  demo: boolean;
  onClose: () => void;
  onPay: () => Promise<void>;
}) {
  const { tk } = useI18n();
  const [busy, setBusy] = useState(false);
  const pay = async () => {
    setBusy(true);
    try {
      await onPay();
    } finally {
      setBusy(false);
    }
  };
  const rows: [string, string][] = [
    ["Card", "6104 **** **** 3394"],
    ["Holder", "PEYRANG KHAN"],
    ["OTP", "••••"],
  ];
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => { if (!busy) onClose(); }} statusBarTranslucent>
      <View style={StyleSheet.absoluteFill}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(3,6,12,0.7)" }]} onPress={() => { if (!busy) onClose(); }} accessibilityLabel={tk("Close")} />
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 20 }}>
          <View style={{ width: "100%", maxWidth: 420, borderRadius: 24, borderWidth: 1, borderColor: "rgba(255,255,255,0.12)", padding: 20, gap: 14, backgroundColor: COLORS.studioPanel, shadowColor: "#000000", shadowOpacity: 0.4, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 24 }}>
            <AppText variant="h2" color={C.ink} center>{demo ? `ZARINPAL-DEMO GATEWAY · ${tk("DEMO GATEWAY")}` : tk("Secure payment gateway")}</AppText>
            <AppText variant="h1" color={C.acc} center>{formatMoney(amount, culture, currency, tk("Toman"))}</AppText>
            <AppText color={C.sub} center style={{ fontSize: 13 }}>{tk("Peyrang Khan print order payment")}</AppText>
            <View style={{ gap: 8, padding: 14, borderRadius: 14, backgroundColor: C.panel2, borderWidth: 1, borderColor: C.border, direction: "ltr" }}>
              {rows.map(([name, value]) => (
                <View key={name} style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Text style={{ color: C.sub }}>{name}</Text>
                  <Text style={{ color: C.ink, fontWeight: "700" }}>{value}</Text>
                </View>
              ))}
            </View>
            <Button label={tk("Pay")} icon="lock-closed-outline" loading={busy} onPress={() => void pay()} />
            <Button variant="ghost" label={tk("Cancel")} disabled={busy} onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function DoneView({ orderNumber, orderId, total, currency, paidWith, culture, onNewOrder }: {
  orderNumber: string | null;
  orderId: string;
  total: number;
  currency?: string;
  paidWith: PayMethod;
  culture: CultureCode;
  onNewOrder: () => void;
}) {
  const { tk } = useI18n();
  const router = useRouter();
  return (
    <View style={{ flex: 1, backgroundColor: COLORS.studioBg1, padding: 16, gap: 16, justifyContent: "center" }}>
      <Ionicons name="checkmark-circle" size={64} color={C.ok} style={{ alignSelf: "center" }} />
      <AppText variant="h1" color={C.ink} center>{tk("Your order is submitted!")}</AppText>
      <View style={{ gap: 6, padding: 14, borderRadius: 12, backgroundColor: C.panel2 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text style={{ color: C.sub }}>{tk("Order number")}</Text>
          <Text style={{ color: C.ink, fontWeight: "700" }}>{orderNumber ?? orderId}</Text>
        </View>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text style={{ color: C.sub }}>{tk("Final total")}</Text>
          <Text style={{ color: C.acc, fontWeight: "800" }}>{formatMoney(total, culture, currency, tk("Toman"))}</Text>
        </View>
      </View>
      <AppText color={C.ok} center bold>{paidWith === "wallet" ? tk("paid from your wallet") : tk("paid via gateway")}</AppText>
      <AppText color={C.sub} center>{tk("Status: paid & submitted ✅ — the order enters production and is trackable in your panel.")}</AppText>
      <Button label={`📍 ${tk("Track order")}`} onPress={() => router.push(`/account/orders/${orderId}`)} />
      <Button variant="secondary" label={tk("🛒 New order")} onPress={onNewOrder} />
    </View>
  );
}
