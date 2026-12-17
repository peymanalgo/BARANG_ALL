import React, { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, TextInput, View } from "react-native";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, RADIUS } from "@/config/theme";
import { CatalogApi } from "@/api";
import type { CatalogItem, CategoryItem } from "@/api";
import { CultureCode } from "@/i18n/types";
import { useI18n } from "@/i18n/I18nContext";
import { useSite } from "@/state/SiteContext";
import { useAsync } from "@/ui/hooks";
import { AppText, Button, CardSkeleton, ErrorState, useUiFont } from "@/ui/primitives";
import { DesignCard } from "@/components/DesignCard";
import { StoreHeader } from "@/components/StoreHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { formatAmount } from "@/utils/format";
import { rememberReferral } from "@/utils/referral";

const HERO = require("../../assets/images/hero-shirts.jpg");
const MASCOT = require("../../assets/images/pirang-khan.jpg");

// Values are B2C translation keys (tools/check-i18n-keys.mjs verifies each one).
const FEATURES = [
  { icon: "grid-outline" as const, title: "Diverse & unique designs", text: "Thousands from independent artists" },
  { icon: "print-outline" as const, title: "Durable DTF printing", text: "Colorfast inks & clean stitching" },
  { icon: "gift-outline" as const, title: "Chic & safe packaging", text: "Arrives neat & intact" },
  { icon: "navigate-outline" as const, title: "Live tracking to delivery", text: "Workshop to door, online" },
];

const WHY = [
  { title: "Diverse & unique designs", text: "Fresh designs from independent artists every week." },
  { title: "Professional fabric printing", text: "DTF and silkscreen printing with high durability." },
  { title: "Live tracking to delivery", text: "Follow every stage here — from workshop to your door." },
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
  const font = useUiFont();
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
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <StoreHeader />
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 32, gap: 22 }}
        showsVerticalScrollIndicator={false}
      >
        {/* B2C hero: the photo with the search field; the store title is only the image's accessible name */}
        <View style={{ borderRadius: 20, overflow: "hidden", backgroundColor: COLORS.surface2 }}>
          <Image source={HERO} style={{ width: "100%", height: 190 }} contentFit="cover" accessibilityLabel={tk("Printed custom t-shirts on hangers, packaging and a shirt on the floor")} />
          <View style={{ padding: 14, backgroundColor: COLORS.surface, gap: 10 }}>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TextInput
                value={query}
                onChangeText={setQuery}
                onSubmitEditing={search}
                returnKeyType="search"
                placeholder={tk("Concept-search thousands of designs...")}
                placeholderTextColor={COLORS.muted}
                accessibilityLabel={tk("Search")}
                style={{ flex: 1, minHeight: 48, fontFamily: font, fontSize: 15, color: COLORS.text, backgroundColor: COLORS.bg, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, paddingHorizontal: 14 }}
              />
              <Pressable
                accessibilityRole="button"
                onPress={search}
                style={{ minHeight: 48, paddingHorizontal: 18, borderRadius: RADIUS.md, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" }}
              >
                <AppText color="#ffffff" bold>{tk("Search")}</AppText>
              </Pressable>
            </View>
          </View>
        </View>

        <View
          onLayout={(event) => {
            // "Printing" in the menu opens the home page at the feature cards
            featuresY.current = event.nativeEvent.layout.y;
            if (section === "features") scrollRef.current?.scrollTo({ y: Math.max(0, featuresY.current - 12), animated: false });
          }}
          style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}
        >
          {FEATURES.map((feature) => (
            <View key={feature.title} style={{ width: "48%", flexGrow: 1, backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border, padding: 14, gap: 6 }}>
              <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center", marginBottom: 2 }}>
                <Ionicons name={feature.icon} size={21} color={COLORS.primary} />
              </View>
              <AppText variant="title" bold>{tk(feature.title)}</AppText>
              <AppText variant="caption">{tk(feature.text)}</AppText>
            </View>
          ))}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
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

        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <AppText variant="h2">{tk("Featured designs")}</AppText>
            <Pressable accessibilityRole="link" onPress={() => router.push("/catalog")} hitSlop={8}>
              <AppText color={COLORS.primaryDark} bold>{tk("All designs →")}</AppText>
            </Pressable>
          </View>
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

        <View style={{ borderRadius: 20, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, padding: 16, gap: 10 }}>
          <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
            <Image source={MASCOT} style={{ width: 104, height: 104, borderRadius: 18 }} contentFit="cover" accessibilityLabel={tk("Peyrang Khan")} />
            <View style={{ flex: 1, gap: 6 }}>
              <AppText variant="title" bold>{tk("Peyrang Khan says:")}</AppText>
              <AppText>{slogan || tk("Peyrang: pick a design and we print it!")}</AppText>
            </View>
          </View>
          <Button label={tk("Start designing")} onPress={() => router.navigate("/studio?new=1")} />
          <AppText variant="muted">{tk("Pick any design and we'll print it in a few clicks!")}</AppText>
          <AppText variant="label">{tk("Our promise")}</AppText>
          {PROMISES.map((promise) => (
            <View key={promise} style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
              <Ionicons name="checkmark-circle" size={17} color={COLORS.ok} />
              <AppText style={{ fontSize: 14 }}>{tk(promise)}</AppText>
            </View>
          ))}
        </View>

        <View style={{ gap: 14 }}>
          {WHY.map((item) => (
            <View key={item.title} style={{ gap: 4 }}>
              <AppText variant="h3">{tk(item.title)}</AppText>
              <AppText variant="muted">{tk(item.text)}</AppText>
            </View>
          ))}
        </View>
        <SiteFooter />
      </ScrollView>
    </View>
  );
}

function CategoryCard({ label, hint, onPress, highlighted }: { label: string; hint?: string; onPress: () => void; highlighted?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={{ minWidth: 128, paddingHorizontal: 16, paddingVertical: 12, borderRadius: RADIUS.md, borderWidth: 1, borderColor: highlighted ? COLORS.primary : COLORS.border, backgroundColor: highlighted ? COLORS.primarySoft : COLORS.surface, gap: 2 }}
    >
      <AppText bold color={highlighted ? COLORS.primaryDark : COLORS.text} numberOfLines={1}>{label}</AppText>
      {hint ? <AppText variant="caption" numberOfLines={1}>{hint}</AppText> : null}
    </Pressable>
  );
}
