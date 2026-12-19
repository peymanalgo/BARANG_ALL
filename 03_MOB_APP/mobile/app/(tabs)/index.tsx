import React, { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { COLORS, GRADIENT, SHADOW, TINT, type TintName } from "@/config/theme";
import { CatalogApi } from "@/api";
import type { CatalogItem, CategoryItem } from "@/api";
import { CultureCode } from "@/i18n/types";
import { useI18n } from "@/i18n/I18nContext";
import { useSite } from "@/state/SiteContext";
import { useAsync } from "@/ui/hooks";
import { AppText, Button, CardSkeleton, ErrorState, IconTile, Screen, SearchButton, SearchField, SectionHeader, type IconName } from "@/ui/primitives";
import { DesignCard } from "@/components/DesignCard";
import { StoreHeader } from "@/components/StoreHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { formatAmount } from "@/utils/format";
import { rememberReferral } from "@/utils/referral";

const HERO = require("../../assets/images/hero-shirts.jpg");
const MASCOT = require("../../assets/images/pirang-khan.jpg");

// Values are B2C translation keys (tools/check-i18n-keys.mjs verifies each one).
const FEATURES: { icon: IconName; tint: TintName; title: string; text: string }[] = [
  { icon: "grid-outline", tint: "purple", title: "Diverse & unique designs", text: "Thousands from independent artists" },
  { icon: "print-outline", tint: "orange", title: "Durable DTF printing", text: "Colorfast inks & clean stitching" },
  { icon: "gift-outline", tint: "teal", title: "Chic & safe packaging", text: "Arrives neat & intact" },
  { icon: "navigate-outline", tint: "blue", title: "Live tracking to delivery", text: "Workshop to door, online" },
];

const WHY: { icon: IconName; tint: TintName; title: string; text: string }[] = [
  { icon: "grid-outline", tint: "purple", title: "Diverse & unique designs", text: "Fresh designs from independent artists every week." },
  { icon: "print-outline", tint: "orange", title: "Professional fabric printing", text: "DTF and silkscreen printing with high durability." },
  { icon: "navigate-outline", tint: "blue", title: "Live tracking to delivery", text: "Follow every stage here — from workshop to your door." },
];

const PROMISES = ["Guaranteed print quality", "Free cancellation before printing", "Responsive support"];

/** Same selection as B2C: two designs from each of the first six populated categories, else the latest twelve. */
async function loadHome(culture: CultureCode) {
  const categories: CategoryItem[] = (await CatalogApi.categories(culture)) ?? [];
  const featured: CatalogItem[] = [];
  for (const category of categories.filter((c) => (c.count ?? 0) > 0).slice(0, 6)) {
    const page = await CatalogApi.list({ page: 1, pageSize: 2, categoryCode: category.code, culture });
    featured.push(...(page?.items ?? []));
    if (featured.length >= 12) break;
  }
  if (featured.length === 0) {
    const page = await CatalogApi.list({ page: 1, pageSize: 12, culture });
    featured.push(...(page?.items ?? []));
  }
  return { categories, featured: featured.slice(0, 12) };
}

export default function HomeScreen() {
  const { culture, t, tk, mapError } = useI18n();
  const site = useSite();
  const router = useRouter();
  const { ref, section } = useLocalSearchParams<{ ref?: string; section?: string }>();
  const [query, setQuery] = useState("");
  const { data, error, loading, reload } = useAsync(() => loadHome(culture), [culture]);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const featuresY = useRef(0);

  useEffect(() => {
    void rememberReferral(ref);
  }, [ref]);

  const slogan = site.pick({ Fa: site.settings?.sloganFa, En: site.settings?.sloganEn, Ar: site.settings?.sloganAr, Es: site.settings?.sloganEs });
  const search = () => router.push({ pathname: "/catalog", params: { search: query.trim() } });

  return (
    <Screen>
      <StoreHeader />
      <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 36 }} showsVerticalScrollIndicator={false}>
        {/* The store photo carries the promise; the search floats over its lower edge */}
        <View style={{ marginHorizontal: 16 }}>
          <View style={{ height: 240, borderRadius: 26, overflow: "hidden", backgroundColor: COLORS.surface2, ...SHADOW.card }}>
            <Image source={HERO} style={{ width: "100%", height: "100%" }} contentFit="cover" accessibilityLabel={tk("Printed custom t-shirts on hangers, packaging and a shirt on the floor")} />
            <LinearGradient colors={["rgba(24,16,10,0)", "rgba(24,16,10,0.34)", "rgba(24,16,10,0.92)"]} locations={[0.2, 0.52, 1]} style={StyleSheet.absoluteFill} />
            <View style={{ position: "absolute", left: 18, right: 18, bottom: 56, gap: 4 }}>
              <AppText color="#ffffff" style={{ fontSize: 21, fontWeight: "800", lineHeight: 31, textShadowColor: "rgba(0,0,0,0.35)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 }}>
                {tk("Peyrang: pick a design and we print it!")}
              </AppText>
              <AppText color="rgba(255,255,255,0.94)" style={{ fontSize: 13.5, lineHeight: 20, textShadowColor: "rgba(0,0,0,0.35)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 }}>
                {tk("Pick any design and we'll print it in a few clicks!")}
              </AppText>
            </View>
          </View>
          <View style={{ marginTop: -27, paddingHorizontal: 10, flexDirection: "row", gap: 8 }}>
            <SearchField floating icon={false} value={query} onChangeText={setQuery} onSubmit={search} placeholder={tk("Concept-search thousands of designs...")} label={tk("Search")} />
            <SearchButton onPress={search} label={tk("Search")} />
          </View>
        </View>

        <View
          onLayout={(event) => {
            // "Printing" in the menu opens the home page at the feature cards
            featuresY.current = event.nativeEvent.layout.y;
            if (section === "features") scrollRef.current?.scrollTo({ y: Math.max(0, featuresY.current - 12), animated: false });
          }}
          style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 24, paddingHorizontal: 16 }}
        >
          {FEATURES.map((feature) => (
            <View key={feature.title} style={{ width: "48%", flexGrow: 1, backgroundColor: COLORS.surface, borderRadius: 22, paddingVertical: 16, paddingHorizontal: 12, alignItems: "center", gap: 8, ...SHADOW.card }}>
              <IconTile name={feature.icon} tint={feature.tint} size={50} iconSize={25} />
              <AppText center style={{ fontSize: 13.5, fontWeight: "700", lineHeight: 20 }}>
                {tk(feature.title)}
              </AppText>
              <AppText variant="caption" center style={{ lineHeight: 17 }}>
                {tk(feature.text)}
              </AppText>
            </View>
          ))}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 4 }} style={{ marginTop: 18 }}>
          <CategoryCard highlighted label={tk("Most popular")} onPress={() => router.push("/catalog")} />
          {data?.categories.map((category) => (
            <CategoryCard
              key={category.code}
              label={category.displayName}
              hint={`${formatAmount(Number(category.count ?? 0), culture)} ${tk("designs")}`}
              onPress={() => router.push({ pathname: "/catalog", params: { category: category.code } })}
            />
          ))}
        </ScrollView>

        <View style={{ marginTop: 22, paddingHorizontal: 16, gap: 14 }}>
          <SectionHeader title={tk("Featured designs")} action={tk("All designs →")} onAction={() => router.push("/catalog")} />
          {loading ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
              {[0, 1, 2, 3].map((i) => (
                <View key={i} style={{ width: "48%" }}>
                  <CardSkeleton />
                </View>
              ))}
            </View>
          ) : error ? (
            <ErrorState message={mapError(error.code, error.status, error.detail ?? undefined)} onRetry={reload} />
          ) : data && data.featured.length === 0 ? (
            <AppText variant="muted">{tk("No designs published yet.")}</AppText>
          ) : (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
              {data?.featured.map((item) => (
                <View key={item.id} style={{ width: "48%" }}>
                  <DesignCard item={item} culture={culture} />
                </View>
              ))}
            </View>
          )}
        </View>

        <View style={{ marginTop: 28, marginHorizontal: 16, borderRadius: 26, padding: 18, gap: 14, overflow: "hidden", ...SHADOW.card }}>
          <LinearGradient colors={GRADIENT.ink} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
            <Image source={MASCOT} style={{ width: 86, height: 86, borderRadius: 43, borderWidth: 3, borderColor: COLORS.primary }} contentFit="cover" accessibilityLabel={tk("Peyrang Khan")} />
            <View style={{ flex: 1, gap: 4 }}>
              <AppText style={{ color: "#ffb27a", fontSize: 12.5, fontWeight: "800" }}>{tk("Peyrang Khan says:")}</AppText>
              <AppText color="#ffffff" style={{ fontSize: 16, fontWeight: "700", lineHeight: 25 }}>
                {slogan || t("پی‌رنگ؛ طرح دلخواهت را انتخاب کن، ما چاپش می‌کنیم.", "Peyrang: pick a design and we print it!", "پی‌رنگ خان لديه التصاميم من أجلك!", "¡Peyrang Khan tiene los diseños para ti!")}
              </AppText>
            </View>
          </View>
          <AppText variant="caption" color="rgba(255,255,255,0.78)" center>
            {tk("Pick any design and we'll print it in a few clicks!")}
          </AppText>
          <Button label={tk("Start designing")} icon="brush-outline" onPress={() => router.navigate("/studio?new=1")} />
          <View style={{ gap: 9 }}>
            <AppText style={{ color: "rgba(255,255,255,0.72)", fontSize: 12.5, fontWeight: "800" }}>{tk("Our promise")}</AppText>
            {PROMISES.map((promise) => (
              <View key={promise} style={{ flexDirection: "row", gap: 9, alignItems: "center" }}>
                <Ionicons name="checkmark-circle" size={19} color={COLORS.ok} />
                <AppText color="rgba(255,255,255,0.92)" style={{ fontSize: 14 }}>
                  {tk(promise)}
                </AppText>
              </View>
            ))}
          </View>
        </View>

        <View style={{ marginTop: 14, marginHorizontal: 16, backgroundColor: COLORS.surface, borderRadius: 22, paddingVertical: 4, ...SHADOW.card }}>
          {WHY.map((item, index) => (
            <View key={item.title} style={{ flexDirection: "row", gap: 12, alignItems: "center", padding: 14, borderTopWidth: index ? 1 : 0, borderTopColor: COLORS.border }}>
              <IconTile name={item.icon} tint={item.tint} size={42} iconSize={21} />
              <View style={{ flex: 1, gap: 2 }}>
                <AppText style={{ fontSize: 14.5, fontWeight: "700" }}>{tk(item.title)}</AppText>
                <AppText variant="caption" style={{ lineHeight: 17 }}>
                  {tk(item.text)}
                </AppText>
              </View>
            </View>
          ))}
        </View>

        <SiteFooter style={{ paddingHorizontal: 16 }} />
      </ScrollView>
    </Screen>
  );
}

function CategoryCard({ label, hint, onPress, highlighted }: { label: string; hint?: string; onPress: () => void; highlighted?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({ minWidth: 112, alignItems: "center", paddingHorizontal: 18, paddingVertical: 10, borderRadius: 20, backgroundColor: highlighted ? COLORS.ink : COLORS.surface, opacity: pressed ? 0.75 : 1, gap: 1, ...(!highlighted && SHADOW.card) })}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
        {highlighted ? <Ionicons name="flash" size={14} color={TINT.amber.strong} /> : null}
        <AppText bold color={highlighted ? "#ffffff" : COLORS.text} numberOfLines={1} style={{ fontSize: 14 }}>
          {label}
        </AppText>
      </View>
      {hint ? <AppText numberOfLines={1} style={{ fontSize: 11.5, color: highlighted ? "rgba(255,255,255,0.62)" : COLORS.muted }}>
        {hint}
      </AppText> : null}
    </Pressable>
  );
}
