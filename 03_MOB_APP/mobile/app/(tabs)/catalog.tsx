import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { CatalogApi } from "@/api";
import type { CatalogItem, ConceptItem } from "@/api";
import { useI18n } from "@/i18n/I18nContext";
import { useFeatures } from "@/state/FeaturesContext";
import { useAsync } from "@/ui/hooks";
import { AppText, CardSkeleton, Chip, ErrorState, Pager, Screen, SearchButton, SearchField } from "@/ui/primitives";
import { DesignGrid } from "@/components/DesignCard";
import { StoreHeader } from "@/components/StoreHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { formatAmount } from "@/utils/format";

const PAGE_SIZE = 24;

function cleanParams(next: Record<string, string | undefined>): Record<string, string> {
  const clean: Record<string, string> = {};
  for (const [key, value] of Object.entries(next)) if (value) clean[key] = value;
  return clean;
}

interface CatalogData {
  items: CatalogItem[];
  total: number;
  concept: ConceptItem[];
  /** True once the concept search answered for the current term */
  conceptActive: boolean;
}

/** Design catalog with semantic search, matching B2C Pages/Catalog. */
export default function CatalogScreen() {
  const { culture, tk, t, mapError } = useI18n();
  const features = useFeatures();
  const params = useLocalSearchParams<{ search?: string; category?: string; page?: string }>();
  const page = Math.max(1, Number(params.page) || 1);
  const search = (typeof params.search === "string" ? params.search : "").trim();
  const category = typeof params.category === "string" ? params.category : "";
  const [text, setText] = useState(search);

  useEffect(() => setText(search), [search]);

  // Any search is a concept search; with the feature off the plain catalog search answers instead
  const conceptMode = search.length > 0 && features.enabled("concept.search");
  const wantsConcept = conceptMode && search.length >= 2;

  const { data, error, loading, reload } = useAsync<CatalogData>(async () => {
    const list = await CatalogApi.list({ page, pageSize: PAGE_SIZE, search: search || undefined, categoryCode: category || undefined, culture });
    const concept = wantsConcept ? await CatalogApi.conceptSearch(search, culture, 60) : [];
    return { items: (list?.items ?? []) as CatalogItem[], total: Number(list?.total ?? 0), concept: Array.isArray(concept) ? concept : [], conceptActive: wantsConcept && Array.isArray(concept) };
  }, [culture, page, search, category, wantsConcept]);

  const apply = (next: Record<string, string | undefined>) => router.replace({ pathname: "/catalog", params: cleanParams(next) });
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const count = (value: number) => formatAmount(value, culture);

  return (
    <Screen>
      <StoreHeader />
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 18, paddingBottom: 28, gap: 16 }}>
        <View style={{ gap: 2 }}>
          <AppText variant="h1">{tk("Design catalog")}</AppText>
          {data ? (
            <AppText variant="muted">
              {data.conceptActive
                ? t("{0} نتیجه مفهومی", "{0} concept matches", "{0} نتيجة مفاهيمية", "{0} coincidencias conceptuales").replace("{0}", count(data.concept.length))
                : t("{0} طرح آماده چاپ", "{0} print-ready designs", "{0} تصميم جاهز للطباعة", "{0} diseños listos para imprimir").replace("{0}", count(total))}
            </AppText>
          ) : null}
        </View>

        <View style={{ flexDirection: "row", gap: 8 }}>
          <SearchField icon={false} value={text} onChangeText={setText} onSubmit={() => apply({ search: text.trim() })} placeholder={tk("Concept search (semantic match)…")} label={tk("Concept search")} />
          <SearchButton onPress={() => apply({ search: text.trim() })} label={tk("Search")} />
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
        ) : !data ? null : data.conceptActive ? (
          <>
            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <AppText variant="h2">{tk("Concept search")}</AppText>
              <Chip label={tk("sorted by semantic match")} icon="sparkles-outline" />
            </View>
            {data.concept.length ? (
              <DesignGrid items={data.concept} culture={culture} showPrice={false} />
            ) : (
              <AppText variant="muted">{tk("No similar designs for this phrase.")}</AppText>
            )}
          </>
        ) : conceptMode ? (
          <AppText variant="muted">{tk("Type at least 2 characters for concept search.")}</AppText>
        ) : (
          <>
            {data.items.length ? (
              <DesignGrid items={data.items} culture={culture} showPrice={false} />
            ) : (
              <AppText variant="muted">{tk("No designs match your search.")}</AppText>
            )}
            <Pager
              page={page}
              totalPages={totalPages}
              culture={culture}
              previousLabel={tk("Previous")}
              nextLabel={tk("Next")}
              onPrevious={() => apply({ search, category, page: String(page - 1) })}
              onNext={() => apply({ search, category, page: String(page + 1) })}
            />
          </>
        )}
        <SiteFooter style={{ marginTop: -4 }} />
      </ScrollView>
    </Screen>
  );
}
