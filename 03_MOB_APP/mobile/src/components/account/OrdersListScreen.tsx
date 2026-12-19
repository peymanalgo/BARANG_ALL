import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../../config/theme";
import { OrderApi, type OrderSummary } from "../../api";
import { useI18n } from "../../i18n/I18nContext";
import { useAuth } from "../../state/AuthContext";
import { errorMessage, useAsync, useRequireAuth } from "../../ui/hooks";
import { AppText, Button, Card, Chip, EmptyState, ErrorState, Pager, SearchButton, SearchField, Screen, ScreenLoader, ScrollBody, StatusChip } from "../../ui/primitives";
import { AccountAppBar } from "../AccountMenu";
import { useDirectionalIcons } from "../../ui/rtl";
import { formatAppDate } from "../../utils/jalali";
import { orderStatusShortLabel } from "../../utils/orderStatus";
import { toLocaleDigits } from "../../utils/format";

const PAGE_SIZE = 8;

/** Status tabs of the page; Draft is not among them because drafts are the cart and are never listed. */
type StatusFilter = "all" | "Submitted" | "Delivered" | "Cancelled";

/**
 * "My orders" of the customer panel (B2C Account/Orders.cshtml): search, status tabs and pages of eight.
 * Draft orders are the cart and are left out, exactly like the B2C page model.
 */
export function OrdersListScreen() {
  const { culture, tk, t, mapError } = useI18n();
  const { customerId, customerReady } = useAuth();
  useRequireAuth();
  const icons = useDirectionalIcons();
  const router = useRouter();

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("all");

  const orders = useAsync(async () => {
    if (!customerId) return { items: [] as OrderSummary[], total: 0 };
    const res = await OrderApi.list({
      customerId,
      page,
      pageSize: PAGE_SIZE,
      search: appliedSearch || undefined,
    });
    const raw = res?.items ?? [];
    const filtered = raw.filter((item) => item.status !== "Draft");
    const total = Math.max(0, (res?.totalCount ?? 0) - (raw.length - filtered.length));
    return { items: filtered, total };
  }, [customerId, page, appliedSearch]);

  const items = orders.data?.items ?? [];
  const total = orders.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  // The tabs only narrow the fetched page, without a round trip (B2C filters in the browser too)
  const visible = items.filter((item) => filter === "all" || item.status === filter);

  const applySearch = () => {
    setPage(1);
    setAppliedSearch(searchInput.trim());
  };

  const newOrder = <Button compact icon="brush-outline" label={tk("New order")} onPress={() => router.navigate("/studio?new=1")} />;

  return (
    <Screen>
      <AccountAppBar title={tk("My orders")} right={newOrder} />
      {!customerReady ? (
        <ScreenLoader />
      ) : (
        <ScrollBody contentStyle={{ gap: 12 }}>
          {orders.loading ? (
            <ScreenLoader />
          ) : orders.error ? (
            <ErrorState message={errorMessage(orders.error, mapError)} onRetry={() => orders.reload()} />
          ) : total === 0 && !appliedSearch ? (
            <EmptyState icon="receipt-outline" title={tk("You have no orders yet.")} action={newOrder} />
          ) : (
            <>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <SearchField
                  icon={false}
                  value={searchInput}
                  onChangeText={setSearchInput}
                  onSubmit={applySearch}
                  placeholder={t("جست‌وجوی شماره سفارش…", "Search order number…", "ابحث برقم الطلب…", "Buscar número de pedido…")}
                  label={tk("Search")}
                />
                <SearchButton onPress={applySearch} label={tk("Search")} />
              </View>

              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {([
                  ["all", tk("All")],
                  ["Submitted", tk("In progress")],
                  ["Delivered", tk("Delivered")],
                  ["Cancelled", tk("Cancelled")],
                ] as [StatusFilter, string][]).map(([value, label]) => (
                  <Chip key={value} label={label} active={filter === value} onPress={() => setFilter(value)} />
                ))}
              </View>

              {visible.length === 0 && orders.data ? (
                <AppText variant="muted" center style={{ paddingVertical: 18 }}>{tk("No orders match this filter.")}</AppText>
              ) : null}

              {visible.map((ord) => (
                <Pressable key={ord.id} accessibilityRole="link" onPress={() => router.push(`/account/orders/${ord.id}`)}>
                  {({ pressed }) => (
                    <Card style={{ flexDirection: "row", alignItems: "center", gap: 12, opacity: pressed ? 0.8 : 1 }}>
                      <View style={{ flex: 1, gap: 4 }}>
                        <AppText variant="title">{ord.orderNumber || "—"}</AppText>
                        <AppText variant="caption">{formatAppDate(ord.createdAtUtc ?? ord.orderDate, culture)}</AppText>
                      </View>
                      <StatusChip status={ord.status} label={orderStatusShortLabel(ord.status, tk)} />
                      <Ionicons name={icons.forward} size={18} color={COLORS.muted} />
                    </Card>
                  )}
                </Pressable>
              ))}

              {total > PAGE_SIZE ? (
                <Pager
                  page={page}
                  totalPages={totalPages}
                  culture={culture}
                  previousLabel={t("قبلی", "Previous", "السابق", "Anterior")}
                  nextLabel={t("بعدی", "Next", "التالي", "Siguiente")}
                  onPrevious={() => setPage((p) => Math.max(1, p - 1))}
                  onNext={() => setPage((p) => p + 1)}
                />
              ) : null}
            </>
          )}
        </ScrollBody>
      )}
    </Screen>
  );
}
