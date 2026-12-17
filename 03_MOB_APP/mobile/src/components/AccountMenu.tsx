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
import { AppBar, AppText, Button } from "@/ui/primitives";
import { useDirectionalIcons } from "@/ui/rtl";
import { Sheet, SheetRow } from "@/components/Sheet";

type IconName = keyof typeof Ionicons.glyphMap;

interface MenuEntry {
  icon: IconName;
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

function MenuGroupTitle({ label }: { label: string }) {
  return <AppText variant="caption" bold style={{ paddingTop: 12, paddingBottom: 4 }}>{label}</AppText>;
}

function MenuLink({ entry, onPress }: { entry: MenuEntry; onPress: (route: string) => void }) {
  return (
    <SheetRow
      onPress={() => onPress(entry.route)}
      icon={<Ionicons name={entry.icon} size={20} color={COLORS.text2} />}
      label={entry.label}
    />
  );
}

/**
 * The account panel navigation of the B2C account layout (_AccountLayout.cshtml): user block,
 * grouped menu, back to store and sign out — offered as a sheet on every account screen.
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
    { icon: "grid-outline", label: tk("Dashboard"), route: "/account" },
    { icon: "receipt-outline", label: tk("My orders"), route: "/account/orders" },
  ];
  if (features.enabled("favorites")) orders.push({ icon: "heart-outline", label: tk("Favorites"), route: "/account/favorites" });
  if (features.enabled("custom.designs")) orders.push({ icon: "color-palette-outline", label: tk("My custom designs"), route: "/account/custom-designs" });

  const mine: MenuEntry[] = [
    { icon: "location-outline", label: tk("Addresses"), route: "/account/addresses" },
    { icon: "person-outline", label: tk("Account info"), route: "/account/profile" },
  ];
  if (features.enabled("feedback")) mine.push({ icon: "chatbox-ellipses-outline", label: tk("Feedback"), route: "/account/feedback" });
  mine.push({ icon: "settings-outline", label: tk("Settings"), route: "/account/settings" });

  const groups: MenuGroup[] = [
    { label: tk("Orders"), items: orders },
    { label: tk("Finance"), items: [{ icon: "wallet-outline", label: tk("Wallet & transactions"), route: "/account/wallet" }] },
    { label: tk("My account"), items: mine },
  ];

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tk("Panel menu")}
        onPress={() => setOpen(true)}
        hitSlop={8}
        style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" }}
      >
        <Ionicons name="menu" size={24} color={COLORS.text} />
      </Pressable>

      <Sheet visible={open} onClose={() => setOpen(false)} title={tk("Panel menu")}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tk("Edit profile")}
          onPress={() => go("/account/profile")}
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 10, borderRadius: 12, backgroundColor: pressed ? COLORS.surface2 : "transparent" })}
        >
          <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" }}>
            <AppText bold color="#ffffff">{initial}</AppText>
          </View>
          <View style={{ flex: 1 }}>
            <AppText bold>{displayName}</AppText>
            {username ? <AppText variant="caption">{`@${username}`}</AppText> : null}
          </View>
          <Ionicons name="create-outline" size={20} color={COLORS.text2} />
        </Pressable>

        <SheetRow
          onPress={() => go("/cart")}
          icon={<Ionicons name="bag-outline" size={20} color={COLORS.text2} />}
          label={tk("Cart")}
          trailing={count > 0 ? <AppText variant="caption" bold color={COLORS.primaryDark}>{count}</AppText> : undefined}
        />
        <SheetRow
          onPress={() => setLanguageOpen((value) => !value)}
          icon={<Ionicons name="language" size={20} color={COLORS.text2} />}
          label={tk("Language")}
          trailing={<Ionicons name={languageOpen ? "chevron-up" : "chevron-down"} size={18} color={COLORS.muted} />}
        />
        {languageOpen ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 4, paddingVertical: 6 }}>
            {CULTURES.map((option) => (
              <Button
                key={option.code}
                compact
                variant={option.code === culture ? "primary" : "secondary"}
                label={`${option.flag} ${option.nativeName}`}
                disabled={option.code === culture}
                onPress={() => void setCulture(option.code)}
              />
            ))}
          </ScrollView>
        ) : null}

        {groups.map((group) => (
          <View key={group.label}>
            <MenuGroupTitle label={group.label} />
            {group.items.map((entry) => (
              <MenuLink key={entry.route} entry={entry} onPress={go} />
            ))}
          </View>
        ))}

        <SheetRow onPress={() => go("/")} icon={<Ionicons name={icons.back} size={20} color={COLORS.text2} />} label={tk("Back to store")} />
        <SheetRow
          onPress={async () => {
            setOpen(false);
            await signOut();
            router.replace("/");
          }}
          icon={<Ionicons name="log-out-outline" size={20} color={COLORS.err} />}
          label={tk("Sign out")}
        />
      </Sheet>
    </>
  );
}
