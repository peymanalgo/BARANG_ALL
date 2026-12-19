import React, { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { usePathname, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, SHADOW } from "../config/theme";
import type { CatalogItem, ConceptItem } from "../api";
import { CultureCode } from "../i18n/types";
import { useI18n } from "../i18n/I18nContext";
import { useFeatures } from "../state/FeaturesContext";
import { useAuth } from "../state/AuthContext";
import { useFavorites } from "../state/FavoritesContext";
import { useToast } from "../ui/primitives";
import { AppText, AppImage, Badge } from "@/ui/primitives";
import { useSides } from "../ui/rtl";
import { cleanDesignTitle, formatMoney, formatPercent } from "../utils/format";
import { errorMessage } from "../ui/hooks";

/** Semantic-match bar with its percentage, as on the B2C concept search results. */
export function ConceptMeter({ score, culture, matchLabel }: { score?: number; culture: CultureCode; matchLabel?: string }) {
  const { tk } = useI18n();
  const pct = Math.max(0, Math.min(100, Number(score) || 0));
  const color = pct <= 30 ? COLORS.matchLow : pct <= 70 ? COLORS.matchMid : COLORS.matchHigh;
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6, marginTop: 4 }} accessible accessibilityRole="progressbar" accessibilityLabel={tk("Concept match level")} accessibilityValue={{ now: pct, min: 0, max: 100 }}>
      <View style={{ flex: 1, minWidth: 40, height: 4, borderRadius: 2, backgroundColor: COLORS.surface2, overflow: "hidden" }}>
        <View style={{ height: 4, width: `${pct}%`, borderRadius: 2, backgroundColor: color }} />
      </View>
      <AppText variant="caption" bold>{matchLabel ? `${formatPercent(pct, culture)} ${matchLabel}` : formatPercent(pct, culture)}</AppText>
    </View>
  );
}

interface DesignCardProps {
  item: CatalogItem | ConceptItem;
  culture: CultureCode;
  /** Home shows the starting price; the catalog and design pages do not */
  showPrice?: boolean;
  /** Word after the match percentage on the design page ("74% match") */
  matchLabel?: string;
}

/** Catalog card shared by Home, Catalog and Design pages (image, cleaned title, price-from, favourite heart). */
export function DesignCard({ item, culture, showPrice = true, matchLabel }: DesignCardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { tk, mapError } = useI18n();
  const features = useFeatures();
  const { customerReady } = useAuth();
  const favorites = useFavorites();
  const toast = useToast();
  const sides = useSides();
  const [busy, setBusy] = useState(false);
  const isConcept = typeof (item as ConceptItem).score === "number";
  const fromPrice = (item as CatalogItem).fromPrice;
  // B2C shows the heart to every visitor; a visitor who is not signed in is sent to login and comes back here
  const showHeart = features.enabled("favorites");
  const favorited = favorites.isFavorite(item.id);

  const toggleFavorite = async () => {
    if (!customerReady) {
      router.push({ pathname: "/auth/login", params: { returnUrl: pathname } });
      return;
    }
    setBusy(true);
    try {
      await favorites.toggle(item.id);
    } catch (err) {
      toast.show(errorMessage(err, mapError), "error");
    } finally {
      setBusy(false);
    }
  };

  // The heart is a sibling of the card's press area, not a child of it: a press inside a press would open
  // the design page as well (react-native-web gives the press of a nested element to the enclosing one)
  return (
    <View style={{ flex: 1, minWidth: 150, backgroundColor: COLORS.surface, borderRadius: 22, overflow: "hidden", ...SHADOW.card }}>
      <Pressable accessibilityRole="button" onPress={() => router.push(`/design/${item.id}`)} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
        <View style={{ aspectRatio: 1, backgroundColor: COLORS.surface2 }}>
          <AppImage uri={item.thumbnailUrl} style={{ width: "100%", height: "100%" }} />
        </View>
        <View style={{ padding: 12, paddingBottom: 14, gap: 4 }}>
          <AppText numberOfLines={2} style={{ fontSize: 14.5, fontWeight: "700", lineHeight: 21, minHeight: 42 }}>
            {cleanDesignTitle(item.title, culture)}
          </AppText>
          {item.categoryName ? <AppText variant="caption" numberOfLines={1}>{item.categoryName}</AppText> : null}
          {isConcept ? <ConceptMeter score={(item as ConceptItem).score} culture={culture} matchLabel={matchLabel} /> : null}
          {!isConcept && showPrice && typeof fromPrice === "number" ? (
            <AppText style={{ fontSize: 14.5, color: COLORS.primaryDark, fontWeight: "800", marginTop: 2 }}>
              {tk("from")} {formatMoney(fromPrice, culture, (item as CatalogItem).currencyCode, tk("Toman"))}
            </AppText>
          ) : null}
        </View>
      </Pressable>
      {showHeart ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={favorited ? tk("Remove favorite") : tk("Add to favorites")}
          hitSlop={8}
          disabled={busy}
          onPress={() => void toggleFavorite()}
          style={{
            position: "absolute",
            top: 8,
            [sides.start]: 8,
            width: 34,
            height: 34,
            borderRadius: 17,
            backgroundColor: "rgba(255,255,255,0.96)",
            alignItems: "center",
            justifyContent: "center",
            shadowColor: "#3b2a1a",
            shadowOpacity: 0.16,
            shadowRadius: 8,
            shadowOffset: { width: 0, height: 3 },
            elevation: 4,
          }}
        >
          {busy ? <ActivityIndicator size="small" color={COLORS.primary} /> : <Ionicons name={favorited ? "heart" : "heart-outline"} size={19} color={favorited ? COLORS.err : COLORS.text} />}
        </Pressable>
      ) : null}
    </View>
  );
}

/** Two-column grid used by Home, Catalog and the Design page. */
export function DesignGrid({ items, culture, showPrice = true, matchLabel }: { items: (CatalogItem | ConceptItem)[]; culture: CultureCode; showPrice?: boolean; matchLabel?: string }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
      {items.map((item) => (
        <View key={item.id} style={{ width: "48%" }}>
          <DesignCard item={item} culture={culture} showPrice={showPrice} matchLabel={matchLabel} />
        </View>
      ))}
    </View>
  );
}
