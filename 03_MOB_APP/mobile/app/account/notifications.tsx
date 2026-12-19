import React, { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { COLORS } from "@/config/theme";
import { NotificationApi, type NotificationItem } from "@/api";
import { useI18n } from "@/i18n/I18nContext";
import { isRtlCulture } from "@/i18n/types";
import { errorMessage, useFeatureGate, useRequireAuth } from "@/ui/hooks";
import { AppText, Button, Card, Chip, EmptyState, ErrorState, Screen, ScreenLoader, useToast } from "@/ui/primitives";
import { AccountAppBar } from "@/components/AccountMenu";
import { formatAppDateTime } from "@/utils/jalali";
import { categoryLabel, isUnreadNotification, localizeNotification } from "@/utils/notifications";

const PAGE_SIZE = 12;

/** Paged notification inbox with an unread filter, matching B2C Account/Notifications.cshtml.cs. */
export default function NotificationsScreen() {
  const { tk, culture, mapError } = useI18n();
  // Notifications belong to the signed-in account; no customer profile is needed (B2C)
  const auth = useRequireAuth({ requireProfile: false });
  const blocked = useFeatureGate("notifications");
  const toast = useToast();

  const [items, setItems] = useState<NotificationItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError(null);
      try {
        const res = await NotificationApi.mine(page, PAGE_SIZE, unreadOnly || undefined);
        setItems(res?.items ?? []);
        setTotal(res?.total ?? 0);
      } catch (err) {
        setError(errorMessage(err, mapError));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [page, unreadOnly, mapError]
  );

  // Page and filter changes are picked up because `load` changes with them
  useFocusEffect(
    useCallback(() => {
      if (auth.ok) void load();
    }, [auth.ok, load])
  );

  const markRead = async (item: NotificationItem) => {
    if (!isUnreadNotification(item.status)) return;
    setBusyId(item.id);
    try {
      await NotificationApi.markRead(item.id, item.version);
      await load(true);
    } catch (err) {
      toast.show(errorMessage(err, mapError), "error");
    } finally {
      setBusyId(null);
    }
  };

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

  if (blocked || !auth.ok) {
    return (
      <Screen>
        <AccountAppBar title={tk("My notifications")} />
        <ScreenLoader />
      </Screen>
    );
  }

  const hasPrev = page > 1;
  const hasNext = page * PAGE_SIZE < total;
  const backArrow = isRtlCulture(culture) ? "→" : "←";
  const forwardArrow = isRtlCulture(culture) ? "←" : "→";

  return (
    <Screen>
      <AccountAppBar
        title={tk("My notifications")}
        right={<Button compact variant="secondary" icon="checkmark-done-outline" label={tk("Mark all read")} loading={markingAll} onPress={() => void markAllRead()} />}
      />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(true); }} tintColor={COLORS.primary} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Chip label={tk("All")} active={!unreadOnly} onPress={() => { setPage(1); setUnreadOnly(false); }} />
          <Chip label={tk("Unread only")} active={unreadOnly} onPress={() => { setPage(1); setUnreadOnly(true); }} />
        </View>

        {loading ? (
          <ScreenLoader />
        ) : error ? (
          <ErrorState message={error} onRetry={() => load()} />
        ) : items.length === 0 ? (
          <EmptyState icon="notifications-outline" title={tk("No notifications found.")} />
        ) : (
          <>
            {items.map((item) => {
              const unread = isUnreadNotification(item.status);
              return (
                <Card key={item.id} style={{ flexDirection: "row", gap: 10, alignItems: "center", borderColor: unread ? COLORS.primary : COLORS.border }}>
                  <View style={{ flex: 1, flexDirection: "row", gap: 10 }}>
                    {unread ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: COLORS.primary, marginTop: 7 }} /> : <View style={{ width: 9 }} />}
                    <View style={{ flex: 1, gap: 4 }}>
                      <AppText bold={unread}>{localizeNotification(item.templateCode, item.payload, tk)}</AppText>
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                        {item.category ? <AppText variant="caption">{categoryLabel(item.category, tk)}</AppText> : null}
                        <AppText variant="caption">{formatAppDateTime(item.createdAtUtc, culture)}</AppText>
                      </View>
                    </View>
                  </View>
                  {unread ? <Button compact variant="ghost" label={tk("Read")} loading={busyId === item.id} onPress={() => void markRead(item)} /> : null}
                </Card>
              );
            })}

            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingTop: 6 }}>
              {hasPrev ? <Button compact variant="secondary" label={`${backArrow} ${tk("Previous")}`} onPress={() => setPage((p) => Math.max(1, p - 1))} /> : <View style={{ flex: 1 }} />}
              <AppText variant="caption">{`${page} / ${Math.max(1, Math.ceil(total / PAGE_SIZE))}`}</AppText>
              {hasNext ? <Button compact variant="secondary" label={`${tk("Next")} ${forwardArrow}`} onPress={() => setPage((p) => p + 1)} /> : <View style={{ flex: 1 }} />}
            </View>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}
