import React from "react";
import { Image, ImageStyle } from "expo-image";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, SHADOW, type TintName } from "../config/theme";
import { useI18n } from "../i18n/I18nContext";
import { useOpenLink } from "../ui/hooks";
import { AppText, IconTile, type IconName } from "../ui/primitives";
import { useSite } from "../state/SiteContext";
import { toLocaleDigits } from "../utils/format";

const LOGO = require("../../assets/images/logo-wordmark-final.png");

const SOCIAL = [
  { name: "Instagram", icon: "logo-instagram" as IconName, url: "https://instagram.com/peyrang.ir" },
  { name: "Telegram", icon: "paper-plane" as IconName, url: "https://t.me/peyrang_ir" },
  { name: "WhatsApp", icon: "logo-whatsapp" as IconName, url: "https://wa.me/989120000000" },
];

/** CMS placeholders of the footer ("Link 1" …) are not shown. */
const PLACEHOLDER_TITLE = /^(لینک|link)\s*\d+$/i;

function SocialRow({ onOpen }: { onOpen: (href: string) => void }) {
  return (
    <View style={{ flexDirection: "row", gap: 10 }}>
      {SOCIAL.map((social) => (
        <Pressable
          key={social.name}
          accessibilityRole="link"
          accessibilityLabel={social.name}
          onPress={() => onOpen(social.url)}
          hitSlop={6}
          style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.surface, opacity: pressed ? 0.6 : 1, ...SHADOW.card })}
        >
          <Ionicons name={social.icon} size={21} color={COLORS.text} />
        </Pressable>
      ))}
    </View>
  );
}

function FooterTile({ icon, tint, label, hint, onPress }: { icon: IconName; tint: TintName; label: string; hint?: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      style={({ pressed }) => ({ width: "48%", flexGrow: 1, flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: COLORS.surface, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 12, opacity: pressed ? 0.7 : 1, ...SHADOW.card })}
    >
      <IconTile name={icon} tint={tint} size={38} iconSize={19} />
      <View style={{ flex: 1 }}>
        <AppText numberOfLines={1} style={{ fontSize: 13.5, fontWeight: "700" }}>{label}</AppText>
        {hint ? <AppText variant="caption" numberOfLines={1}>{hint}</AppText> : null}
      </View>
    </Pressable>
  );
}

/**
 * Footer of the storefront screens, laid out for a phone: the wordmark with the slogan and the social networks,
 * the main destinations of the store as tiles, then the links and the licence pictures of the CMS footer and the
 * line of the brand. The desktop columns of B2C and its sample licence badges are not carried over.
 */
export function SiteFooter({ style }: { style?: StyleProp<ViewStyle> }) {
  const { culture, t, tk } = useI18n();
  const site = useSite();
  const openLink = useOpenLink();
  const widgets = site.footerWidgets;
  const email = site.settings?.contactEmail || "salam@pirang.ir";
  const slogan =
    site.pick({ Fa: site.settings?.sloganFa, En: site.settings?.sloganEn, Ar: site.settings?.sloganAr, Es: site.settings?.sloganEs }) ||
    t("پی‌رنگ؛ طرح دلخواهت را انتخاب کن، ما چاپش می‌کنیم.", "Peyrang: pick a design and we print it!", "پی‌رنگ خان لديه التصاميم من أجلك!", "¡Peyrang Khan tiene los diseños para ti!");
  // The first text widget of the CMS is the description of the store; the ones after it are stray lines there
  const cmsText = widgets.find((widget) => widget.type === "text" && widget.text.trim())?.text.trim() || "";
  const description =
    cmsText ||
    t(
      "طرح‌های آماده چاپ روی پوشاک و هدایای تبلیغاتی؛ سفارش آنلاین، پیگیری تا تحویل.",
      "Ready-to-print designs for apparel and promotional gifts; order online, track until delivery.",
      "تصاميم جاهزة للطباعة على الملابس والهدايا الدعائية؛ اطلب عبر الإنترنت وتتبع حتى التسلم.",
      "Diseños listos para imprimir en prendas y regalos publicitarios; pide en línea y sigue hasta la entrega."
    );
  const waymarks: { icon: IconName; tint: TintName; label: string; hint?: string; href: string }[] = [
    { icon: "grid" as IconName, tint: "purple" as TintName, label: tk("All designs"), href: "/catalog" },
    { icon: "receipt" as IconName, tint: "blue" as TintName, label: tk("Track order"), href: "/account/orders" },
    { icon: "help-circle" as IconName, tint: "amber" as TintName, label: tk("FAQ"), href: "/faq" },
    { icon: "person" as IconName, tint: "green" as TintName, label: tk("My account"), href: "/account" },
    { icon: "information-circle" as IconName, tint: "teal" as TintName, label: tk("About Peyrang"), href: "/page/about" },
  ];
  // A number that is only zeros after its area code is the sample the site shipped with, not a line anybody answers
  const phone = site.contactPhone && !/0{4,}/.test(site.contactPhone) ? site.contactPhone : "";
  if (phone) waymarks.push({ icon: "call" as IconName, tint: "orange" as TintName, label: tk("Contact"), hint: phone, href: `tel:${String(phone).replace(/ /g, "")}` });
  waymarks.push({ icon: "mail" as IconName, tint: "rose" as TintName, label: phone ? tk("Email") : tk("Contact"), hint: email, href: `mailto:${email}` });

  // Links of the CMS footer that say something (no placeholders) and are not one of the tiles above
  const tileHrefs = new Set(waymarks.map((waymark) => waymark.href));
  const cmsLinks = widgets.filter((widget) => widget.type !== "image" && widget.href && widget.title.trim() && !PLACEHOLDER_TITLE.test(widget.title.trim()) && !tileHrefs.has(widget.href));
  const licences = widgets.filter((widget) => widget.type === "image" && widget.imageUrl);

  const open = (href: string | null | undefined) => {
    if (href) openLink(href);
  };

  return (
    <View style={[{ paddingTop: 30, gap: 20 }, style]}>
      <View style={{ alignSelf: "center", width: 44, height: 4, borderRadius: 2, backgroundColor: COLORS.border, marginBottom: -12 }} />
      <View style={{ alignItems: "center", gap: 10 }}>
        {/* The wordmark is drawn on white: it sits on a white tile instead of showing its own square on the cream page */}
        <View style={{ width: 150, height: 66, borderRadius: 22, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center", ...SHADOW.card }}>
          <Image source={LOGO} style={{ height: 36, width: 110 }} contentFit="contain" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
        </View>
        <AppText bold center style={{ fontSize: 14.5 }}>
          {slogan}
        </AppText>
        <AppText variant="caption" center style={{ maxWidth: 320, lineHeight: 19 }}>
          {description}
        </AppText>
        <View style={{ marginTop: 6 }}>
          <SocialRow onOpen={openLink} />
        </View>
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {waymarks.map((waymark) => (
          <FooterTile key={waymark.href} icon={waymark.icon} tint={waymark.tint} label={waymark.label} hint={waymark.hint} onPress={() => open(waymark.href)} />
        ))}
      </View>

      {cmsLinks.length ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6 }}>
          {cmsLinks.map((widget, index) => (
            <Pressable
              key={`${widget.href}-${index}`}
              accessibilityRole="link"
              onPress={() => open(widget.href)}
              hitSlop={4}
              style={({ pressed }) => ({ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: COLORS.surface, opacity: pressed ? 0.6 : 1, ...SHADOW.card })}
            >
              <AppText style={{ fontSize: 12.5, fontWeight: "600", color: COLORS.text2 }}>{widget.title}</AppText>
            </Pressable>
          ))}
        </View>
      ) : null}

      {licences.length ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 10 }}>
          {licences.map((widget, index) => (
            <Pressable key={index} accessibilityRole="link" onPress={() => open(widget.href)} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
              <Image source={{ uri: widget.imageUrl }} style={{ width: 64, height: 64, borderRadius: 14, backgroundColor: COLORS.surface2 } as StyleProp<ImageStyle>} contentFit="contain" />
            </Pressable>
          ))}
        </View>
      ) : null}

      <View style={{ alignItems: "center", paddingTop: 4, gap: 2 }}>
        <AppText variant="caption">{`© ${site.brandName} ${toLocaleDigits(new Date().getFullYear(), culture)}`}</AppText>
      </View>
    </View>
  );
}
