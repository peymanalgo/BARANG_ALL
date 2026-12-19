import React from "react";
import { Linking, Pressable, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "@/config/theme";
import type { Address, CatalogItem, FavoriteItem, OrderSummary } from "@/api";
import { isRtlCulture, type CultureCode } from "@/i18n/types";
import { AppImage, AppText, Button, Card, StatusChip } from "@/ui/primitives";
import { cleanDesignTitle, formatAmount, toLocaleDigits } from "@/utils/format";
import { formatAppDate } from "@/utils/jalali";
import { MiniTimeline, SectionHead } from "@/components/account/Dashboard";
import { orderStatusLabel } from "@/utils/orderStatus";

type T = (fa: string, en: string, ar?: string, es?: string) => string;
type Tk = (key: string) => string;

/** Hub status label: "Submitted" is short here, unlike the order page. */
function hubStatusLabel(status: string, tk: Tk): string {
  if (status === "Submitted") return tk("Submitted");
  return orderStatusLabel(status, tk);
}

/** B2C StepIndex: delivered = 4 steps, submitted = 2, cancelled = none, otherwise 1. */
function hubStep(status: string): number {
  if (status === "Delivered") return 4;
  if (status === "Submitted") return 2;
  if (status === "Cancelled") return 0;
  return 1;
}

export function FavoritesCard({ items, tk, culture, onAll, onBrowse, onOpen, onRemove }: {
  items: FavoriteItem[];
  tk: Tk;
  culture: CultureCode;
  onAll: () => void;
  onBrowse: () => void;
  onOpen: (artworkId: string) => void;
  onRemove: (artworkId: string) => void;
}) {
  return (
    <Card style={{ gap: 12 }}>
      <SectionHead title={tk("Favorite designs")} actionLabel={tk("All →")} onAction={onAll} />
      {items.length === 0 ? (
        <>
          <AppText variant="muted">{tk("No favorites yet.")}</AppText>
          <Button compact label={tk("Browse the design bank →")} onPress={onBrowse} />
        </>
      ) : (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {items.map((item) => {
            // The heart sits beside the card's press area, not inside it: a press inside a press would open
            // the design as well (react-native-web gives the press of a nested element to the enclosing one)
            const heartSide = isRtlCulture(culture) ? "left" : "right";
            return (
              <View key={item.artworkId} style={{ width: "47%", flexGrow: 1, borderRadius: 16, overflow: "hidden", backgroundColor: COLORS.surface2 }}>
                <Pressable accessibilityRole="button" onPress={() => onOpen(item.artworkId)}>
                  <AppImage uri={item.thumbnailUrl} style={{ width: "100%", height: 110 }} />
                  <View style={{ padding: 8, [heartSide === "left" ? "paddingLeft" : "paddingRight"]: 40 }}>
                    <AppText variant="caption" numberOfLines={1}>{cleanDesignTitle(item.title, culture)}</AppText>
                  </View>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tk("Remove favorite")}
                  hitSlop={8}
                  onPress={() => onRemove(item.artworkId)}
                  style={{ position: "absolute", bottom: 2, [heartSide]: 4, width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.surface }}
                >
                  <Ionicons name="heart" size={16} color={COLORS.err} />
                </Pressable>
              </View>
            );
          })}
        </View>
      )}
    </Card>
  );
}

export function LatestOrdersCard({ orders, tk, culture, onAll, onOpen }: { orders: OrderSummary[]; tk: Tk; culture: CultureCode; onAll: () => void; onOpen: (orderId: string) => void }) {
  const labels = [tk("Placed"), tk("In production"), tk("Shipped"), tk("Delivered")];
  return (
    <Card style={{ gap: 12 }}>
      <SectionHead title={tk("Latest orders")} actionLabel={tk("All →")} onAction={onAll} />
      {orders.length === 0 ? (
        <AppText variant="muted">{tk("No orders yet.")}</AppText>
      ) : (
        orders.map((order) => {
          const step = hubStep(order.status);
          return (
            <Pressable key={order.id} accessibilityRole="button" onPress={() => onOpen(order.id)} style={{ gap: 2, paddingTop: 8, borderTopWidth: 1, borderTopColor: COLORS.border }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <AppText bold>{order.orderNumber || "—"}</AppText>
                <StatusChip status={order.status.toLowerCase()} label={hubStatusLabel(order.status, tk)} />
              </View>
              <AppText variant="caption">{formatAppDate(order.orderDate || order.createdAtUtc, culture)}</AppText>
              {step > 0 ? <MiniTimeline step={step} labels={labels} /> : null}
            </Pressable>
          );
        })
      )}
    </Card>
  );
}

export function InviteCard({ code, invitedCount, earned, culture, tk, t, onCopied }: {
  code: string;
  invitedCount: number;
  earned: number;
  culture: CultureCode;
  tk: Tk;
  t: T;
  onCopied: () => void;
}) {
  const link = `https://peyrang.ir/?ref=${code}`;
  const copy = async () => {
    // A copied text must be a complete link to be usable in any app
    await Clipboard.setStringAsync(link);
    onCopied();
  };
  const text = t("طرح‌های پی‌رنگ را ببین!", "Check out Peyrang prints!", "شاهد تصاميم بي‌رنگ!", "¡Mira los diseños de Peyrang!");
  const open = (url: string) => void Linking.openURL(url);
  return (
    <Card style={{ gap: 10, backgroundColor: COLORS.primarySoft }}>
      <AppText variant="h3">{tk("Invite friends")}</AppText>
      <AppText variant="muted">{tk("Share your invite code; earn gift credit on their first purchase.")}</AppText>
      <Pressable accessibilityRole="button" accessibilityLabel={tk("Copy")} onPress={() => void copy()} style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 12, borderRadius: 999, backgroundColor: COLORS.primary }}>
        <AppText variant="h2" color="#ffffff">{code}</AppText>
        <Ionicons name="copy-outline" size={20} color="#ffffff" />
      </Pressable>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="WhatsApp" onPress={() => open(`https://wa.me/?text=${encodeURIComponent(`${text}?ref=${code}\nhttps://peyrang.ir/%3Fref%3D${code}`)}`)} hitSlop={8} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.okSoft, opacity: pressed ? 0.7 : 1 })}>
          <Ionicons name="logo-whatsapp" size={24} color={COLORS.ok} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Telegram" onPress={() => open(`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`)} hitSlop={8} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "#ffffff", opacity: pressed ? 0.7 : 1 })}>
          <Ionicons name="paper-plane-outline" size={22} color={COLORS.primaryDark} />
        </Pressable>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        <AppText variant="caption">{t("{0} نفر دعوت شده", "{0} invited", "{0} مدعو", "{0} invitados").replace("{0}", toLocaleDigits(invitedCount, culture))}</AppText>
        <AppText variant="caption">{t("{0} تومان هدیه", "{0} Toman earned", "{0} تومان مكافأة", "{0} tomán ganados").replace("{0}", formatAmount(earned, culture))}</AppText>
      </View>
    </Card>
  );
}

export function SpecialPicksCard({ items, tk, culture, onAll, onOpen }: { items: CatalogItem[]; tk: Tk; culture: CultureCode; onAll: () => void; onOpen: (itemId: string) => void }) {
  return (
    <Card style={{ gap: 12 }}>
      <SectionHead title={tk("Special picks")} actionLabel={tk("All designs →")} onAction={onAll} />
      {items.length === 0 ? (
        <AppText variant="muted">{tk("No designs to show.")}</AppText>
      ) : (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {items.map((item) => (
            <Pressable key={item.id} accessibilityRole="button" onPress={() => onOpen(item.id)} style={{ width: "47%", flexGrow: 1, borderRadius: 16, overflow: "hidden", backgroundColor: COLORS.surface2 }}>
              <AppImage uri={item.thumbnailUrl} style={{ width: "100%", height: 120 }} />
              <AppText variant="caption" numberOfLines={1} style={{ padding: 8 }}>{cleanDesignTitle(item.title, culture)}</AppText>
            </Pressable>
          ))}
        </View>
      )}
    </Card>
  );
}

export function AddressesCard({ addresses, tk, onManage }: { addresses: Address[]; tk: Tk; onManage: () => void }) {
  return (
    <Card style={{ gap: 12 }}>
      <SectionHead title={tk("My addresses")} actionLabel={tk("Manage →")} onAction={onManage} />
      {addresses.length === 0 ? (
        <AppText variant="muted">{tk("No addresses yet.")}</AppText>
      ) : (
        addresses.map((address) => (
          <View key={address.id} style={{ gap: 4 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
              <AppText bold>{address.title || addressTypeLabel(address.addressTypeCode, tk)}</AppText>
              <AppText variant="caption">{addressTypeLabel(address.addressTypeCode, tk)}</AppText>
              {address.isDefault ? <AppText variant="caption" bold color={COLORS.primaryDark}>{tk("Default")}</AppText> : null}
            </View>
            <AppText variant="muted">{[address.cityCode, address.addressLine1].filter(Boolean).join(" — ")}</AppText>
          </View>
        ))
      )}
    </Card>
  );
}

export function addressTypeLabel(code: string | null | undefined, tk: Tk): string {
  switch ((code ?? "").toLowerCase()) {
    case "home":
      return tk("Home");
    case "work":
      return tk("Work");
    case "billing":
      return tk("Billing");
    case "shipping":
      return tk("Shipping");
    case "warehouse":
      return tk("Warehouse");
    default:
      return tk("Other");
  }
}
