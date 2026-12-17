import React from "react";
import { Image } from "expo-image";
import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, RADIUS } from "../config/theme";
import { useI18n } from "../i18n/I18nContext";
import { useOpenLink } from "../ui/hooks";
import { AppText } from "../ui/primitives";
import { useSite, type FooterWidget } from "../state/SiteContext";
import { RichText } from "./RichText";
import { toLocaleDigits } from "../utils/format";

const LOGO = require("../../assets/images/logo-wordmark-final.png");

/** B2C shows these until real licence pictures are stored in the CMS (wwwroot/images/license-badge-N.svg). */
const SAMPLE_LICENCES = [
  { background: "#0f2b46", accent: "#f6b23c" },
  { background: "#123524", accent: "#8ff0c4" },
  { background: "#33130f", accent: "#f09a7a" },
  { background: "#221336", accent: "#c4a5ff" },
];

const SOCIAL = [
  { name: "Instagram", icon: "logo-instagram" as const, url: "https://instagram.com/peyrang.ir" },
  { name: "Telegram", icon: "paper-plane" as const, url: "https://t.me/peyrang_ir" },
  { name: "WhatsApp", icon: "logo-whatsapp" as const, url: "https://wa.me/989120000000" },
];

const COLUMN = { flexGrow: 1, flexBasis: "42%", minWidth: 150, gap: 10 } as const;

function FooterLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
      <AppText variant="body" color={COLORS.text2}>
        {label}
      </AppText>
    </Pressable>
  );
}

function SocialRow({ onOpen }: { onOpen: (href: string) => void }) {
  return (
    <View style={{ flexDirection: "row", gap: 12 }}>
      {SOCIAL.map((social) => (
        <Pressable
          key={social.name}
          accessibilityRole="link"
          accessibilityLabel={social.name}
          onPress={() => onOpen(social.url)}
          hitSlop={6}
          style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.surface2, opacity: pressed ? 0.6 : 1 })}
        >
          <Ionicons name={social.icon} size={20} color={COLORS.text} />
        </Pressable>
      ))}
    </View>
  );
}

function SampleLicenceBadge({ colours, index }: { colours: { background: string; accent: string }; index: number }) {
  const { culture, t } = useI18n();
  return (
    <View style={{ width: 76, height: 76, borderRadius: 10, borderWidth: 2, borderColor: colours.accent, backgroundColor: colours.background, alignItems: "center", justifyContent: "center", gap: 3 }}>
      <View style={{ width: 30, height: 30, borderRadius: 15, borderWidth: 2.5, borderColor: colours.accent, alignItems: "center", justifyContent: "center" }}>
        <Ionicons name="checkmark" size={19} color={colours.accent} />
      </View>
      <AppText variant="caption" bold color={colours.accent} numberOfLines={1} style={{ fontSize: 8.5 }}>
        {t("مجوز نمونه {0}", "Sample licence {0}", "مجوز نموذجي {0}", "Licencia de muestra {0}").replace("{0}", toLocaleDigits(index + 1, culture))}
      </AppText>
    </View>
  );
}

/** Site-wide footer of the storefront (B2C Pages/Shared/_Layout.cshtml): the CMS columns, or the static columns when the CMS has none. */
export function SiteFooter({ style }: { style?: object }) {
  const { culture, t, tk } = useI18n();
  const site = useSite();
  const openLink = useOpenLink();
  const widgets = site.footerWidgets;
  const email = site.settings?.contactEmail || "salam@pirang.ir";
  const slogan =
    site.pick({ Fa: site.settings?.sloganFa, En: site.settings?.sloganEn, Ar: site.settings?.sloganAr, Es: site.settings?.sloganEs }) ||
    t("پی‌رنگ؛ طرح دلخواهت را انتخاب کن، ما چاپش می‌کنیم.", "Peyrang: pick a design and we print it!", "پی‌رنگ خان لديه التصاميم من أجلك!", "¡Peyrang Khan tiene los diseños para ti!");
  const hasLicencePictures = widgets.some((widget) => widget.type === "image");

  const renderWidget = (widget: FooterWidget, key: number) => {
    if (widget.type === "text") {
      return (
        <AppText key={key} variant="body" color={COLORS.text2}>
          {widget.text}
        </AppText>
      );
    }
    if (widget.type === "html") return <RichText key={key} html={widget.html} />;
    if (widget.href) return <FooterLink key={key} label={widget.title || widget.href} onPress={() => openLink(widget.href)} />;
    return null;
  };

  return (
    <View style={[{ borderTopWidth: 1, borderTopColor: COLORS.border, marginTop: 26, paddingTop: 22, gap: 18 }, style]}>
      {widgets.length > 0 ? (
        <>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 22 }}>
            {[1, 2, 3, 4].map((column) => {
              const pictures = widgets.filter((widget) => widget.column === column && widget.type === "image");
              const others = widgets.filter((widget) => widget.column === column && widget.type !== "image");
              const samples = pictures.length === 0 && column === 4 && !hasLicencePictures ? SAMPLE_LICENCES : [];
              if (pictures.length === 0 && others.length === 0 && samples.length === 0) return null;
              return (
                <View key={column} style={COLUMN}>
                  {pictures.length > 0 ? (
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                      {pictures.map((widget, index) => (
                        <Pressable key={index} accessibilityRole="link" onPress={() => openLink(widget.href)} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
                          <Image source={{ uri: widget.imageUrl }} style={{ width: 76, height: 76, borderRadius: RADIUS.md, backgroundColor: COLORS.surface2 }} contentFit="contain" />
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                  {samples.length > 0 ? (
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                      {samples.map((colours, index) => (
                        <Pressable key={index} accessibilityRole="link" onPress={() => openLink("/page/about")} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
                          <SampleLicenceBadge colours={colours} index={index} />
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                  {others.map(renderWidget)}
                </View>
              );
            })}
          </View>
          <SocialRow onOpen={openLink} />
        </>
      ) : (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 22 }}>
          <View style={{ flexGrow: 2, flexBasis: "100%", gap: 10 }}>
            <Image source={LOGO} style={{ height: 30, width: 130 }} contentFit="contain" />
            <AppText variant="body" color={COLORS.text2}>
              {t(
                "طرح‌های آماده چاپ روی پوشاک و هدایای تبلیغاتی؛ سفارش آنلاین، پیگیری تا تحویل.",
                "Ready-to-print designs for apparel and promotional gifts; order online, track until delivery.",
                "تصاميم جاهزة للطباعة على الملابس والهدايا الدعائية؛ اطلب عبر الإنترنت وتتبع حتى التسليم.",
                "Diseños listos para imprimir en prendas y regalos publicitarios; pide en línea y sigue hasta la entrega."
              )}
            </AppText>
            <AppText variant="body" bold>
              {slogan}
            </AppText>
          </View>
          <View style={COLUMN}>
            <AppText variant="h3">{tk("Store")}</AppText>
            <FooterLink label={tk("All designs")} onPress={() => openLink("/catalog")} />
            <FooterLink label={tk("Track order")} onPress={() => openLink("/account/orders")} />
            <FooterLink label={tk("FAQ")} onPress={() => openLink("/faq")} />
            {site.contactPhone ? <FooterLink label={site.contactPhone} onPress={() => openLink(`tel:${String(site.contactPhone).replace(/ /g, "")}`)} /> : null}
            <FooterLink label={tk("My account")} onPress={() => openLink("/account")} />
          </View>
          <View style={COLUMN}>
            <AppText variant="h3">{tk("Contact")}</AppText>
            <FooterLink label={email} onPress={() => openLink(`mailto:${email}`)} />
            <FooterLink label={tk("About Peyrang")} onPress={() => openLink("/page/about")} />
            <SocialRow onOpen={openLink} />
          </View>
        </View>
      )}
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8, borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 14 }}>
        <AppText variant="caption" color={COLORS.text2}>{`© ${site.brandName} ${toLocaleDigits(new Date().getFullYear(), culture)}`}</AppText>
        <AppText variant="caption" color={COLORS.muted} style={{ textAlign: "left" }}>
          PEYRANG · B2C
        </AppText>
      </View>
    </View>
  );
}
