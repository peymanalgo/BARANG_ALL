import React, { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "@/config/theme";
import { useI18n } from "@/i18n/I18nContext";
import { CULTURES } from "@/i18n/types";
import { useAuth } from "@/state/AuthContext";
import { useCart } from "@/state/CartContext";
import { useFeatures } from "@/state/FeaturesContext";
import { AppBar, AppText, Chip } from "@/ui/primitives";
import { useDirectionalIcons } from "@/ui/rtl";
import { RowGroupTitle, RowIcon, Sheet, SheetRow } from "@/components/Sheet";
import type { TintName } from "@/config/theme";

type IconName = keyof typeof Ionicons.glyphMap;

interface MenuEntry {
  icon: IconName;
  tint: TintName;
  label: string;
  route: string;
}

interface MenuGroup {
  label: string;
  items: MenuEntry[];
}

/** Title bar of every account screen: optional screen action, then the panel menu button. */
export function AccountAppBar({ title, right }: { title: string; right?: React.ReactNode }) {
  return <AppBar title={title} right={<>{right}<AccountMenuButton /></>} />;
}

function MenuLink({ entry, onPress }: { entry: MenuEntry; onPress: (route: string) => void }) {
  return <SheetRow onPress={() => onPress(entry.route)} icon={<RowIcon name={entry.icon} tint={entry.tint} />} label={entry.label} />;
}

/**
 * The account panel navigation of the B2C account layout (_AccountLayout.cshtml): user block,
 * grouped menu, back to store and sign out — offered as a centred dialog on every account screen.
 */
export function AccountMenuButton() {
  const { culture, tk, setCulture } = useI18n();
  const icons = useDirectionalIcons();
  const { user, customer, signOut } = useAuth();
  const { count } = useCart();
  const features = useFeatures();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);

  const displayName = customer?.displayName || user?.displayName || user?.username || "";
  const username = user?.username ?? "";
  const initial = displayName.trim().charAt(0).toUpperCase();

  const go = (route: string) => {
    setOpen(false);
    router.push(route);
  };

  const orders: MenuEntry[] = [
    { icon: "grid-outline", tint: "blue", label: tk("Dashboard"), route: "/account" },
    { icon: "receipt-outline", tint: "orange", label: tk("My orders"), route: "/account/orders" },
  ];
  if (features.enabled("favorites")) orders.push({ icon: "heart-outline", tint: "rose", label: tk("Favorites"), route: "/account/favorites" });
  if (features.enabled("custom.designs")) orders.push({ icon: "color-palette-outline", tint: "purple", label: tk("My custom designs"), route: "/account/custom-designs" });

  const mine: MenuEntry[] = [
    { icon: "location-outline", tint: "teal", label: tk("Addresses"), route: "/account/addresses" },
    { icon: "person-outline", tint: "green", label: tk("Account info"), route: "/account/profile" },
  ];
  if (features.enabled("feedback")) mine.push({ icon: "chatbox-ellipses-outline", tint: "amber", label: tk("Feedback"), route: "/account/feedback" });
  mine.push({ icon: "settings-outline", tint: "slate", label: tk("Settings"), route: "/account/settings" });

  const groups: MenuGroup[] = [
    { label: tk("Orders"), items: orders },
    { label: tk("Finance"), items: [{ icon: "wallet-outline", tint: "green", label: tk("Wallet & transactions"), route: "/account/wallet" }] },
    { label: tk("My account"), items: mine },
  ];

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tk("Panel menu")}
        onPress={() => setOpen(true)}
        hitSlop={8}
        style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? COLORS.surface2 : "transparent" })}
      >
        <Ionicons name="menu" size={24} color={COLORS.text} />
      </Pressable>

      <Sheet visible={open} onClose={() => setOpen(false)} title={tk("Panel menu")}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tk("Edit profile")}
          onPress={() => go("/account/profile")}
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 10, borderRadius: 18, backgroundColor: COLORS.ink })}
        >
          <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" }}>
            <AppText bold color="#ffffff" style={{ fontSize: 19 }}>{initial || "?"}</AppText>
          </View>
          <View style={{ flex: 1 }}>
            <AppText bold color="#ffffff">{displayName || tk("My account")}</AppText>
            {username ? <AppText style={{ fontSize: 12, color: "rgba(255,255,255,0.62)" }}>{`@${username}`}</AppText> : null}
          </View>
          <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="create-outline" size={17} color="#ffffff" />
          </View>
        </Pressable>

        <SheetRow
          onPress={() => go("/cart")}
          icon={<RowIcon name="bag-outline" tint="orange" />}
          label={tk("Cart")}
          trailing={
            count > 0 ? (
              <View style={{ minWidth: 24, height: 24, paddingHorizontal: 7, borderRadius: 12, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" }}>
                <AppText style={{ fontSize: 12.5, fontWeight: "800", color: COLORS.primaryDark }}>{count}</AppText>
              </View>
            ) : undefined
          }
        />
        <SheetRow
          onPress={() => setLanguageOpen((value) => !value)}
          icon={<RowIcon name="language" tint="blue" />}
          label={tk("Language")}
          trailing={<Ionicons name={languageOpen ? "chevron-up" : "chevron-down"} size={16} color={COLORS.muted} />}
        />
        {languageOpen ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, paddingVertical: 8, paddingHorizontal: 6 }}>
            {CULTURES.map((option) => (
              <Chip key={option.code} label={`${option.flag} ${option.nativeName}`} active={option.code === culture} onPress={() => void setCulture(option.code)} />
            ))}
          </View>
        ) : null}

        {groups.map((group) => (
          <View key={group.label}>
            <RowGroupTitle label={group.label} />
            {group.items.map((entry) => (
              <MenuLink key={entry.route} entry={entry} onPress={go} />
            ))}
          </View>
        ))}

        <RowGroupTitle label={tk("Store")} />
        <SheetRow onPress={() => go("/")} icon={<RowIcon name={icons.back} tint="slate" />} label={tk("Back to store")} />
        <SheetRow
          onPress={async () => {
            setOpen(false);
            await signOut();
            router.replace("/");
          }}
          danger
          icon={<RowIcon name="log-out-outline" tint="rose" />}
          label={tk("Sign out")}
        />
      </Sheet>
    </>
  );
}
