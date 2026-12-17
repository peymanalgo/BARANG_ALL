import React from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { COLORS, RADIUS } from "@/config/theme";
import { CustomerApi, type FavoriteItem } from "@/api";
import { useI18n } from "@/i18n/I18nContext";
import { useAuth } from "@/state/AuthContext";
import { useFavorites } from "@/state/FavoritesContext";
import { errorMessage, useAsync, useFeatureGate, useRequireAuth } from "@/ui/hooks";
import { AppImage, AppText, Button, EmptyState, ErrorState, Screen, ScreenLoader, ScrollBody, useToast } from "@/ui/primitives";
import { AccountAppBar } from "@/components/AccountMenu";
import { cleanDesignTitle } from "@/utils/format";
import { formatAppDate } from "@/utils/jalali";

/** Favourite designs, matching B2C Account/Favorites.cshtml: each card opens the design page. */
export default function FavoritesScreen() {
  const { culture, tk, mapError } = useI18n();
  const { customerId } = useAuth();
  // Favourites belong to the signed-in account; without a customer profile the page simply shows no favourites (B2C)
  const auth = useRequireAuth({ requireProfile: false });
  const favorites = useFavorites();
  const blocked = useFeatureGate("favorites");
  const toast = useToast();
  const router = useRouter();

  const list = useAsync(() => (customerId ? CustomerApi.favorites(customerId, culture) : Promise.resolve([] as FavoriteItem[])), [customerId, culture]);

  const remove = async (item: FavoriteItem) => {
    if (!customerId) return;
    try {
      await CustomerApi.removeFavorite(customerId, item.artworkId);
      await Promise.all([list.reload(), favorites.refresh()]);
    } catch (err) {
      toast.show(errorMessage(err, mapError), "error");
    }
  };

  if (blocked || !auth.ok) {
    return (
      <Screen>
        <AccountAppBar title={tk("Favorite designs")} />
        <ScreenLoader />
      </Screen>
    );
  }

  const items = list.data ?? [];

  return (
    <Screen>
      <AccountAppBar title={tk("Favorite designs")} />
      {list.loading ? (
        <ScreenLoader />
      ) : list.error ? (
        <ErrorState message={errorMessage(list.error, mapError)} onRetry={() => list.reload()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon="heart-outline"
          title={tk("No favorites yet")}
          hint={tk("Tap the heart in the catalog to save designs here.")}
          action={<Button label={tk("Browse designs")} onPress={() => router.push("/catalog")} />}
        />
      ) : (
        <ScrollBody contentStyle={{ gap: 12 }}>
          <AppText variant="muted">{tk("The designs you loved; one click to start an order.")}</AppText>
          {items.map((item) => (
            <View key={item.artworkId} style={{ flexDirection: "row", gap: 12, alignItems: "center", padding: 10, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface }}>
              {/* The card opens the design page, as the B2C favourites grid does */}
              <Pressable accessibilityRole="link" onPress={() => router.push(`/design/${item.artworkId}`)} style={{ flexDirection: "row", flex: 1, gap: 12, alignItems: "center" }}>
                <AppImage uri={item.thumbnailUrl} style={{ width: 72, height: 72, borderRadius: RADIUS.md }} />
                <View style={{ flex: 1, gap: 4 }}>
                  <AppText variant="title" numberOfLines={2}>{cleanDesignTitle(item.title, culture) || item.title}</AppText>
                  {item.createdAtUtc ? <AppText variant="caption">{formatAppDate(item.createdAtUtc, culture)}</AppText> : null}
                </View>
              </Pressable>
              <Button
                compact
                variant="ghost"
                icon="heart-dislike-outline"
                label={tk("Remove favorite")}
                onPress={() => void remove(item)}
              />
            </View>
          ))}
        </ScrollBody>
      )}
    </Screen>
  );
}
