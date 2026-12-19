import React, { useEffect, useState } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, SHADOW, type TintName } from "../config/theme";
import { CULTURES } from "../i18n/types";
import { useI18n } from "../i18n/I18nContext";
import { useSite } from "../state/SiteContext";
import { useFeatures } from "../state/FeaturesContext";
import { useAuth } from "../state/AuthContext";
import { useCart } from "../state/CartContext";
import { AppText, Button, IconTile, type IconName } from "../ui/primitives";
import { useOpenLink } from "../ui/hooks";
import { useDirectionalIcons } from "../ui/rtl";
import { formatAmount, toLocaleDigits } from "../utils/format";
import { RowIcon, RowGroupTitle, Sheet, SheetRow } from "./Sheet";

const LOGO = require("../../assets/images/logo-wordmark-final.png");

function IconBtn({ name, label, onPress, children }: { name: IconName; label: string; onPress: () => void; children?: React.ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => ({ width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? COLORS.surface2 : "transparent" })}
    >
      <Ionicons name={name} size={23} color={COLORS.text} />
      {children}
    </Pressable>
  );
}

/** Count of drafts on the cart icon: hidden while the cart is empty, digits in the customer's script. */
function CartBadge({ count }: { count: number }) {
  const { culture } = useI18n();
  if (!count) return null;
  return (
    <View style={{ position: "absolute", top: 2, right: 2, minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: COLORS.surface }}>
      <AppText style={{ color: "#ffffff", fontSize: 10, fontWeight: "800", lineHeight: 12 }}>{count > 99 ? "99+" : toLocaleDigits(count, culture)}</AppText>
    </View>
  );
}

/** The picture that stands for a menu entry, picked from where it leads. */
function menuIcon(href: string, cta?: boolean): { name: IconName; tint: TintName } {
  if (cta || href.startsWith("/studio")) return { name: "brush", tint: "orange" };
  if (href === "/" || href === "") return { name: "home", tint: "blue" };
  if (href.startsWith("/catalog")) return { name: "grid", tint: "purple" };
  if (href.startsWith("/?section=features")) return { name: "print", tint: "teal" };
  if (/^\/blog(\/|$|\?)/.test(href)) return { name: "newspaper", tint: "rose" };
  if (/about/i.test(href)) return { name: "information-circle", tint: "amber" };
  if (/contact/i.test(href)) return { name: "chatbubble-ellipses", tint: "green" };
  return { name: "document-text", tint: "slate" };
}

/**
 * Storefront header: the wordmark (or the CMS logo) at the start, language, cart and the menu at the end.
 * The cart opens a short list of the drafts with a link to the cart page, like the B2C header dropdown.
 */
export function StoreHeader() {
  const { culture, t, tk, setCulture } = useI18n();
  const icons = useDirectionalIcons();
  const site = useSite();
  const features = useFeatures();
  const { signedIn, user, customer } = useAuth();
  const cart = useCart();
  const openLink = useOpenLink();
  const { width } = useWindowDimensions();
  const [menuOpen, setMenuOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);

  useEffect(() => {
    // Every opening reads the drafts again, so the list and the count on the icon never disagree with the cart page
    if (cartOpen) {
      void cart.refresh();
      void cart.loadPreviews();
    }
  }, [cartOpen, cart.refresh, cart.loadPreviews]);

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
  const displayName = customer?.displayName || user?.displayName || user?.username || "";

  const accountRow = signedIn ? { title: tk("My account"), href: "/account" } : { title: tk("Sign in"), href: "/auth/login?returnUrl=%2Faccount" };

  return (
    <>
      <View style={{ backgroundColor: COLORS.surface, height: 60, flexDirection: "row", alignItems: "center", paddingHorizontal: 8, ...SHADOW.header }}>
        <Pressable accessibilityRole="link" accessibilityLabel={site.brandName} onPress={() => router.push("/")} style={{ flex: 1, minWidth: 0, height: "100%", alignItems: "flex-start", justifyContent: "center", paddingHorizontal: 8 }}>
          <Image source={site.settings?.logoUrl ? { uri: site.settings.logoUrl } : LOGO} style={{ height: 34, width: "100%", maxWidth: 150 }} contentFit="contain" />
        </Pressable>
        <IconBtn name="language" label={tk("Language")} onPress={() => setLangOpen(true)} />
        <IconBtn name="bag-outline" label={tk("Cart")} onPress={() => (signedIn ? setCartOpen(true) : router.push("/cart"))}>
          <CartBadge count={cart.count} />
        </IconBtn>
        <IconBtn name="menu" label={tk("Menu")} onPress={() => setMenuOpen(true)} />
        {!signedIn && width >= 560 ? <Button compact label={tk("Sign in")} onPress={() => router.push("/auth/login")} style={{ marginStart: 6 }} /> : null}
      </View>

      <Sheet visible={langOpen} onClose={() => setLangOpen(false)} title={t("انتخاب زبان", "Select language", "اختر اللغة", "Elegir idioma")}>
        {CULTURES.map((c) => (
          <SheetRow
            key={c.code}
            icon={<IconTile name="globe-outline" tint={c.code === culture ? "orange" : "slate"} size={38} iconSize={19} />}
            label={`${c.flag}  ${c.nativeName}`}
            selected={c.code === culture}
            onPress={() => {
              setLangOpen(false);
              void setCulture(c.code);
            }}
            trailing={c.code === culture ? <Ionicons name="checkmark-circle" size={22} color={COLORS.primary} /> : undefined}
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
            icon="bag-handle-outline"
            onPress={() => {
              setCartOpen(false);
              router.push("/cart");
            }}
          />
        }
      >
        {cart.previews.length === 0 ? (
          <AppText variant="muted" center style={{ paddingVertical: 22 }}>
            {cart.previewsLoaded ? t("سبد خرید خالی است", "Your cart is empty", "سلتك فارغة", "Tu carrito está vacío") : tk("Loading…")}
          </AppText>
        ) : (
          cart.previews.map((preview) => (
            <View key={preview.orderId} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, paddingHorizontal: 8 }}>
              <IconTile name="shirt-outline" tint="orange" size={38} iconSize={18} />
              <AppText style={{ flex: 1 }} numberOfLines={1}>
                {preview.title}
              </AppText>
              <AppText bold color={COLORS.primaryDark}>
                {formatAmount(preview.amount, culture)} {tk("Toman")}
              </AppText>
            </View>
          ))
        )}
      </Sheet>

      <Sheet visible={menuOpen} onClose={() => setMenuOpen(false)} title={tk("Main menu")}>
        {menu.map((entry, index) => {
          const picture = menuIcon(entry.href, entry.cta);
          return (
            <SheetRow
              key={`${entry.href}-${index}`}
              icon={<RowIcon name={picture.name} tint={picture.tint} />}
              label={entry.title}
              onPress={() => {
                setMenuOpen(false);
                openLink(entry.href);
              }}
            />
          );
        })}
        <RowGroupTitle label={tk("My account")} />
        <SheetRow
          icon={<RowIcon name="receipt-outline" tint="blue" />}
          label={tk("My orders")}
          onPress={() => {
            setMenuOpen(false);
            router.push("/account/orders");
          }}
        />
        <SheetRow
          icon={<RowIcon name={signedIn ? "person" : "log-in-outline"} tint={signedIn ? "green" : "slate"} />}
          label={accountRow.title}
          sublabel={signedIn && displayName ? displayName : undefined}
          onPress={() => {
            setMenuOpen(false);
            openLink(accountRow.href);
          }}
        />
        <SheetRow
          icon={<RowIcon name="language" tint="teal" />}
          label={tk("Language")}
          onPress={() => {
            setMenuOpen(false);
            setLangOpen(true);
          }}
          trailing={<Ionicons name={icons.next} size={16} color={COLORS.muted} />}
        />
      </Sheet>
    </>
  );
}
