import React, { useEffect, useState } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, RADIUS } from "../config/theme";
import { CULTURES } from "../i18n/types";
import { useI18n } from "../i18n/I18nContext";
import { useSite } from "../state/SiteContext";
import { useFeatures } from "../state/FeaturesContext";
import { useAuth } from "../state/AuthContext";
import { useCart } from "../state/CartContext";
import { AppText, Button, useUiFont } from "../ui/primitives";
import { useOpenLink } from "../ui/hooks";
import { useSides } from "../ui/rtl";
import { formatAmount, toLocaleDigits } from "../utils/format";
import { Sheet, SheetRow } from "./Sheet";

const LOGO = require("../../assets/images/logo-wordmark-final.png");

function IconBtn({ name, label, onPress, children }: { name: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; children?: React.ReactNode }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={6} style={{ width: 40, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" }}>
      <Ionicons name={name} size={22} color={COLORS.text} />
      {children}
    </Pressable>
  );
}

/** Count of drafts on the cart icon: hidden while the cart is empty, digits in the customer's script. */
function CartBadge({ count }: { count: number }) {
  const { culture } = useI18n();
  const sides = useSides();
  const font = useUiFont();
  if (!count) return null;
  return (
    <View
      style={{
        position: "absolute",
        top: 2,
        [sides.start === "right" ? "left" : "right"]: 0,
        minWidth: 17,
        height: 17,
        paddingHorizontal: 4,
        borderRadius: 9,
        backgroundColor: COLORS.primary,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <AppText style={{ fontFamily: font, color: "#ffffff", fontSize: 10.5, fontWeight: "700", lineHeight: 13 }}>
        {count > 99 ? "99+" : toLocaleDigits(count, culture)}
      </AppText>
    </View>
  );
}

/**
 * Storefront header of the B2C layout: menu, wordmark (or the CMS logo), language, cart, orders, account.
 * The cart opens a short list of the drafts with a link to the cart page, like the B2C header dropdown.
 */
export function StoreHeader() {
  const { culture, t, tk, setCulture } = useI18n();
  const site = useSite();
  const features = useFeatures();
  const { signedIn } = useAuth();
  const cart = useCart();
  const openLink = useOpenLink();
  const { width } = useWindowDimensions();
  const [menuOpen, setMenuOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);

  useEffect(() => {
    if (cartOpen) void cart.loadPreviews();
  }, [cartOpen, cart.loadPreviews]);

  // B2C drops the blog entries of the CMS menu while the blog feature is off
  const blogOn = !features.loaded || features.enabled("blog");
  const cmsMenu = site.menuLinks.filter((link) => blogOn || !/^\/blog(\/|$|\?)/.test(link.href));
  const menu =
    cmsMenu.length > 0
      ? cmsMenu
      : [
          { title: tk("Home"), href: "/" },
          { title: tk("Start designing"), href: "/studio?new=1", cta: true },
          { title: tk("Designs"), href: "/catalog" },
          { title: tk("Printing"), href: "/?section=features" },
          { title: tk("About"), href: "/page/about" },
          { title: tk("Contact"), href: "/page/contact" },
          ...(blogOn ? [{ title: tk("Blog"), href: "/blog" }] : []),
        ];

  return (
    <>
      <View style={{ backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border, paddingHorizontal: 8, height: 60, flexDirection: "row", alignItems: "center", gap: 2 }}>
        <IconBtn name="menu" label={tk("Menu")} onPress={() => setMenuOpen(true)} />
        <Pressable accessibilityRole="link" accessibilityLabel={site.brandName} onPress={() => router.push("/")} style={{ flex: 1, minWidth: 0, alignItems: "center", justifyContent: "center" }}>
          <Image source={site.settings?.logoUrl ? { uri: site.settings.logoUrl } : LOGO} style={{ height: 36, width: "100%", maxWidth: 150 }} contentFit="contain" />
        </Pressable>
        <IconBtn name="language" label={tk("Language")} onPress={() => setLangOpen(true)} />
        <IconBtn name="bag-outline" label={tk("Cart")} onPress={() => (signedIn ? setCartOpen(true) : router.push("/cart"))}>
          <CartBadge count={cart.count} />
        </IconBtn>
        <IconBtn name="receipt-outline" label={tk("My orders")} onPress={() => router.push("/account/orders")} />
        <IconBtn
          name={signedIn ? "person" : "person-outline"}
          label={tk("Account")}
          onPress={() => router.push(signedIn ? "/account" : { pathname: "/auth/login", params: { returnUrl: "/account" } })}
        />
        {!signedIn && width >= 560 ? <Button compact label={tk("Sign in")} onPress={() => router.push("/auth/login")} style={{ marginStart: 6 }} /> : null}
      </View>

      <Sheet visible={langOpen} onClose={() => setLangOpen(false)} title={t("انتخاب زبان", "Select language", "اختر اللغة", "Elegir idioma")}>
        {CULTURES.map((c) => (
          <SheetRow
            key={c.code}
            icon={<AppText style={{ fontSize: 20 }}>{c.flag}</AppText>}
            label={c.nativeName}
            selected={c.code === culture}
            onPress={() => {
              setLangOpen(false);
              void setCulture(c.code);
            }}
            trailing={c.code === culture ? <Ionicons name="checkmark-circle" size={20} color={COLORS.primary} /> : undefined}
          />
        ))}
      </Sheet>

      <Sheet
        visible={cartOpen}
        onClose={() => setCartOpen(false)}
        title={tk("Cart")}
        footer={
          <Button
            label={tk("View cart")}
            onPress={() => {
              setCartOpen(false);
              router.push("/cart");
            }}
          />
        }
      >
        {cart.previews.length === 0 ? (
          <AppText variant="muted" style={{ paddingVertical: 10 }}>
            {cart.previewsLoaded ? t("سبد خرید خالی است", "Your cart is empty", "سلتك فارغة", "Tu carrito está vacío") : tk("Loading…")}
          </AppText>
        ) : (
          cart.previews.map((preview) => (
            <View key={preview.orderId} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 }}>
              <AppText style={{ flex: 1 }} numberOfLines={1}>
                {preview.title}
              </AppText>
              <AppText bold>
                {formatAmount(preview.amount, culture)} {tk("Toman")}
              </AppText>
            </View>
          ))
        )}
      </Sheet>

      <Sheet visible={menuOpen} onClose={() => setMenuOpen(false)} title={tk("Main menu")}>
        {menu.map((entry, index) => (
          <Pressable
            key={`${entry.href}-${index}`}
            accessibilityRole="link"
            onPress={() => {
              setMenuOpen(false);
              openLink(entry.href);
            }}
            style={({ pressed }) => ({
              minHeight: 48,
              borderRadius: RADIUS.md,
              paddingHorizontal: 12,
              justifyContent: "center",
              backgroundColor: entry.cta ? COLORS.primarySoft : pressed ? COLORS.surface2 : "transparent",
            })}
          >
            <AppText bold={entry.cta} color={entry.cta ? COLORS.primaryDark : COLORS.text}>
              {entry.title}
            </AppText>
          </Pressable>
        ))}
      </Sheet>
    </>
  );
}
