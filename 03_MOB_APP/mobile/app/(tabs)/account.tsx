import React, { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { Image } from "expo-image";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { COLORS, RADIUS } from "@/config/theme";
import { CatalogApi, CustomerApi, NotificationApi, OrderApi, type Address, type CatalogItem, type FavoriteItem, type NotificationItem, type OrderSummary } from "@/api";
import { useI18n } from "@/i18n/I18nContext";
import { useAuth } from "@/state/AuthContext";
import { useFeatures } from "@/state/FeaturesContext";
import { errorMessage } from "@/ui/hooks";
import { AppText, Button, Card, EmptyState, ErrorState, Screen, ScreenLoader, useToast } from "@/ui/primitives";
import { StoreHeader } from "@/components/StoreHeader";
import { AccountMenuButton } from "@/components/AccountMenu";
import { QuickLink } from "@/components/account/Dashboard";
import { AddressesCard, FavoritesCard, InviteCard, LatestOrdersCard, SpecialPicksCard } from "@/components/account/DashboardSections";
import { formatAmount, toLocaleDigits } from "@/utils/format";
import { formatAppDate } from "@/utils/jalali";
import { isUnreadNotification, localizeNotification } from "@/utils/notifications";
import { rememberReferral } from "@/utils/referral";

const MASCOT = require("../../assets/images/pirang-khan.jpg");

interface DashboardData {
  walletBalance: number;
  walletCurrency?: string;
  inProgress: number;
  delivered: number;
  recentOrders: OrderSummary[];
  favorites: FavoriteItem[];
  notifications: NotificationItem[];
  referral: { code: string; invitedCount: number; totalEarned: number } | null;
  offers: CatalogItem[];
  addresses: Address[];
}

/** Pick `count` random designs from the first catalog page, like the B2C "Special picks" block. */
function pickRandom(items: CatalogItem[], count: number): CatalogItem[] {
  const pool = [...items];
  const picked: CatalogItem[] = [];
  while (pool.length && picked.length < count) {
    picked.push(...pool.splice(Math.floor(Math.random() * pool.length), 1));
  }
  return picked;
}

/** Customer dashboard, matching B2C Account/Index.cshtml section by section. */
export default function AccountHubScreen() {
  const { culture, tk, t, mapError } = useI18n();
  const { ready, signedIn, user, customer, customerId, customerReady, signOut } = useAuth();
  const features = useFeatures();
  const toast = useToast();
  const router = useRouter();
  const params = useLocalSearchParams<{ ref?: string }>();

  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const load = useCallback(
    async (silent = false) => {
      if (!signedIn || !customerId) {
        setLoading(false);
        return;
      }
      if (!silent) setLoading(true);
      setError(null);
      try {
        const [addresses, ordersRes, favorites, wallet, notifsRes, catalogRes, referral] = await Promise.all([
          CustomerApi.addresses(customerId),
          OrderApi.list({ customerId, page: 1, pageSize: 100 }),
          CustomerApi.favorites(customerId, culture),
          CustomerApi.wallet(customerId),
          NotificationApi.mine(1, 5),
          CatalogApi.list({ page: 1, pageSize: 8, culture }),
          CustomerApi.referral(customerId).catch(() => null),
        ]);
        const orders = ordersRes?.items ?? [];
        const inProgress = orders.filter((order) => order.status !== "Draft" && order.status !== "Cancelled" && order.status !== "Delivered").length;
        const notifications = notifsRes?.items ?? [];
        setData({
          walletBalance: wallet?.balance ?? 0,
          walletCurrency: wallet?.currencyCode,
          inProgress,
          delivered: orders.filter((order) => order.status === "Delivered").length,
          recentOrders: orders.slice(0, 5),
          favorites: favorites ?? [],
          notifications,
          referral: referral?.code ? { code: referral.code, invitedCount: referral.invitedCount ?? 0, totalEarned: referral.totalEarned ?? 0 } : null,
          offers: pickRandom(catalogRes?.items ?? [], 4),
          // The stat counts every active address; the card lists the first two (B2C Index.cshtml.cs:107)
          addresses: (addresses ?? []).filter((address) => address.isActive !== false),
        });
      } catch (err) {
        setError(errorMessage(err, mapError));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [signedIn, customerId, culture, mapError]
  );

  useFocusEffect(
    useCallback(() => {
      if (!ready) return;
      if (typeof params.ref === "string" && params.ref.trim()) void rememberReferral(params.ref);
      void load();
    }, [ready, params.ref, load])
  );

  const unread = (data?.notifications ?? []).filter((item) => isUnreadNotification(item.status)).length;

  const markAllRead = async () => {
    setMarkingAll(true);
    try {
      await NotificationApi.markAllRead();
      await load(true);
    } catch (err) {
      toast.show(errorMessage(err, mapError), "error");
    } finally {
      setMarkingAll(false);
    }
  };

  const removeFavorite = async (artworkId: string) => {
    if (!customerId) return;
    try {
      await CustomerApi.removeFavorite(customerId, artworkId);
      await load(true);
    } catch (err) {
      toast.show(errorMessage(err, mapError), "error");
    }
  };

  const displayName = customer?.displayName || user?.displayName || user?.username || "";

  if (!ready) {
    return (
      <Screen>
        <StoreHeader />
        <ScreenLoader />
      </Screen>
    );
  }
  if (!signedIn) {
    return (
      <Screen>
        <StoreHeader />
        <EmptyState
          icon="person-circle-outline"
          title={tk("My account")}
          hint={tk("No account yet?")}
          action={
            <View style={{ gap: 10, minWidth: 220 }}>
              <Button label={tk("Sign in")} onPress={() => router.push("/auth/login?returnUrl=%2Faccount")} />
              <Button variant="secondary" label={tk("Sign up")} onPress={() => router.push("/auth/register?returnUrl=%2Faccount")} />
            </View>
          }
        />
      </Screen>
    );
  }
  if (!customerReady) {
    return (
      <Screen>
        <StoreHeader />
        <Card style={{ margin: 16, gap: 10 }}>
          <AppText variant="h2">{tk("Complete your profile")}</AppText>
          <AppText variant="muted">{tk("To order and add addresses, your profile information must be completed.")}</AppText>
          <Button label={tk("Complete profile")} onPress={() => router.push("/auth/complete-profile")} />
        </Card>
      </Screen>
    );
  }

  const stepLabels = [tk("Placed"), tk("In production"), tk("Shipped"), tk("Delivered")];
  const currency = data?.walletCurrency;

  return (
    <Screen>
      <StoreHeader />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(true); }} tintColor={COLORS.primary} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero */}
        <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          <View style={{ flex: 1, gap: 8 }}>
            <AppText variant="h1">{`${tk("Hi")} ${displayName} 👋`}</AppText>
            <AppText variant="muted">{tk("Welcome to the world of special designs and t-shirts!")}</AppText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              <Button label={tk("New order")} onPress={() => router.navigate("/studio?new=1")} />
              <Button variant="secondary" label={tk("Browse designs")} onPress={() => router.push("/catalog")} />
            </View>
          </View>
          <Image source={MASCOT} style={{ width: 96, height: 120, borderRadius: 16 }} contentFit="cover" accessibilityElementsHidden importantForAccessibility="no" />
        </View>

        {loading && !data ? (
          <ScreenLoader />
        ) : error && !data ? (
          <ErrorState message={error} onRetry={() => load()} />
        ) : data ? (
          <>
            {/* Stats */}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              <Stat value={formatAmount(data.walletBalance, culture)} label={tk("Wallet credit (Toman)")} onPress={() => router.push("/account/wallet")} />
              <Stat value={toLocaleDigits(data.inProgress, culture)} label={tk("In progress")} onPress={() => router.push("/account/orders")} />
              <Stat value={toLocaleDigits(data.delivered, culture)} label={tk("Delivered orders")} onPress={() => router.push("/account/orders")} />
              {features.enabled("favorites") ? <Stat value={toLocaleDigits(data.favorites.length, culture)} label={tk("Favorites")} onPress={() => router.push("/account/favorites")} /> : null}
              <Stat value={toLocaleDigits(data.addresses.length, culture)} label={tk("Saved addresses")} onPress={() => router.push("/account/addresses")} />
            </View>

            {/* Left column of the dashboard grid */}
            {features.enabled("favorites") ? (
              <FavoritesCard
                items={data.favorites.slice(0, 4)}
                tk={tk}
                culture={culture}
                onAll={() => router.push("/account/favorites")}
                onBrowse={() => router.push("/catalog")}
                onOpen={(artworkId) => router.push(`/design/${artworkId}`)}
                onRemove={(artworkId) => void removeFavorite(artworkId)}
              />
            ) : null}
            <LatestOrdersCard orders={data.recentOrders} tk={tk} culture={culture} onAll={() => router.push("/account/orders")} onOpen={(orderId) => router.push(`/account/orders/${orderId}`)} />

            {/* Side column */}
            {features.enabled("referral") && data.referral ? (
              <InviteCard
                code={data.referral.code}
                invitedCount={data.referral.invitedCount}
                earned={data.referral.totalEarned}
                culture={culture}
                tk={tk}
                t={t}
                onCopied={() => toast.show(tk("Copied"), "ok")}
              />
            ) : null}

            <Card style={{ gap: 10 }}>
              <AppText variant="h3">{tk("My wallet")}</AppText>
              <AppText variant="h2">{`${formatAmount(data.walletBalance, culture)} ${tk("Toman")}`}</AppText>
              <Button variant="secondary" compact label={tk("Transactions")} onPress={() => router.push("/account/wallet")} />
            </Card>

            <QuickLink title={tk("Quick order")} caption={tk("Pick a design and order in minutes.")} onPress={() => router.push("/catalog")} />
            {features.enabled("custom.designs") ? (
              <QuickLink title={tk("Custom design")} caption={tk("Upload your own design.")} onPress={() => router.push("/account/custom-designs")} />
            ) : null}
            <QuickLink title={tk("Need help?")} caption={tk("Ask a question or share a suggestion.")} accent onPress={() => router.push("/account/feedback")} />

            {features.enabled("notifications") && data.notifications.length > 0 ? (
              <Card style={{ gap: 10 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                  <AppText variant="h3" style={{ flex: 1 }}>{tk("Notifications")}</AppText>
                  <Pressable accessibilityRole="button" disabled={markingAll} onPress={() => void markAllRead()} hitSlop={6}>
                    <AppText variant="label" color={COLORS.primaryDark}>{tk("Mark all read")}</AppText>
                  </Pressable>
                </View>
                {data.notifications.slice(0, 3).map((item) => (
                  <View key={item.id} style={{ flexDirection: "row", gap: 8 }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 7, backgroundColor: isUnreadNotification(item.status) ? COLORS.primary : COLORS.border }} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <AppText bold={isUnreadNotification(item.status)}>{localizeNotification(item.templateCode, item.payload, tk)}</AppText>
                      <AppText variant="caption">{formatAppDate(item.createdAtUtc, culture)}</AppText>
                    </View>
                  </View>
                ))}
                <Pressable accessibilityRole="button" onPress={() => router.push("/account/notifications")} hitSlop={6}>
                  <AppText variant="label" color={COLORS.primaryDark}>{tk("All notifications →")}</AppText>
                </Pressable>
              </Card>
            ) : null}

            {/* Bottom row */}
            <SpecialPicksCard items={data.offers} tk={tk} culture={culture} onAll={() => router.push("/catalog")} onOpen={(itemId) => router.navigate(`/studio?design=${itemId}`)} />
            {features.enabled("custom.designs") ? (
              <Pressable accessibilityRole="button" onPress={() => router.push("/account/custom-designs")} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: RADIUS.lg, borderStyle: "dashed", borderWidth: 1, borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft }}>
                <AppText variant="h2" color={COLORS.primaryDark}>+</AppText>
                <View style={{ flex: 1, gap: 2 }}>
                  <AppText variant="title">{tk("Add new design")}</AppText>
                  <AppText variant="caption">{tk("Upload your custom design")}</AppText>
                </View>
              </Pressable>
            ) : null}
            <AddressesCard addresses={data.addresses.slice(0, 2)} tk={tk} onManage={() => router.push("/account/addresses")} />
          </>
        ) : null}

        <Button variant="secondary" icon="log-out-outline" label={tk("Sign out")} onPress={() => void signOut().then(() => router.replace("/"))} />
      </ScrollView>
    </Screen>
  );
}

function Stat({ value, label, onPress }: { value: string; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({ flexBasis: "47%", flexGrow: 1, padding: 14, gap: 4, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, backgroundColor: pressed ? COLORS.surface2 : COLORS.surface })}
    >
      <AppText variant="h2" color={COLORS.primaryDark}>{value}</AppText>
      <AppText variant="caption">{label}</AppText>
    </Pressable>
  );
}
