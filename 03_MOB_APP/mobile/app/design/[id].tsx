import { View } from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { COLORS } from "@/config/theme";
import { CatalogApi } from "@/api";
import type { CatalogItem, ConceptItem } from "@/api";
import { useI18n } from "@/i18n/I18nContext";
import { useAsync } from "@/ui/hooks";
import { AppBar, AppImage, AppText, Button, Chip, ErrorState, Screen, ScreenLoader, ScrollBody } from "@/ui/primitives";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { DesignGrid } from "@/components/DesignCard";
import { SiteFooter } from "@/components/SiteFooter";
import { cleanDesignTitle } from "@/utils/format";

/** Design detail page, matching B2C Pages/Design.cshtml. */
export default function DesignScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { culture, tk, mapError } = useI18n();
  const router = useRouter();

  const { data, error, loading, reload } = useAsync(async () => {
    const item = await CatalogApi.item(id, culture);
    const similar: ConceptItem[] = item?.title ? await CatalogApi.conceptSearch(item.title, culture, 8).catch(() => []) : [];
    return { item, similar: similar.filter((x) => x.id !== id) };
  }, [id, culture]);

  if (loading) {
    return (
      <Screen>
        <AppBar title="" />
        <ScreenLoader />
      </Screen>
    );
  }
  if (error || !data?.item) {
    return (
      <Screen>
        <AppBar title={tk("Design")} />
        <ErrorState message={error ? mapError(error.code, error.status, error.detail ?? undefined) : tk("This design was not found.")} onRetry={error ? reload : undefined} />
        <Button variant="ghost" label={tk("Back to home")} onPress={() => router.replace("/")} style={{ alignSelf: "center" }} />
      </Screen>
    );
  }

  const { item, similar } = data;

  return (
    <Screen>
      <AppBar title={cleanDesignTitle(item.title, culture)} />
      <ScrollBody>
        <Breadcrumbs
          items={[
            { label: tk("Home"), onPress: () => router.push("/") },
            { label: tk("Catalog"), onPress: () => router.push("/catalog") },
            { label: cleanDesignTitle(item.title, culture) },
          ]}
        />

        <View style={{ borderRadius: 20, overflow: "hidden", backgroundColor: COLORS.surface2, marginTop: 8 }}>
          <AppImage uri={item.previewUrl ?? item.thumbnailUrl} style={{ width: "100%", aspectRatio: 1 }} contentFit="contain" />
        </View>
        <AppText variant="caption" style={{ marginTop: 8 }}>{tk("Watermarked preview — the original file is delivered with your order.")}</AppText>

        <View style={{ gap: 8, marginTop: 18 }}>
          <AppText variant="h1">{cleanDesignTitle(item.title, culture)}</AppText>
          {item.code ? <AppText variant="caption" style={{ textAlign: "left" }}>{item.code}</AppText> : null}
          {item.categoryName ? <Chip label={item.categoryName} /> : null}
          {item.description ? <AppText style={{ marginTop: 6 }}>{item.description}</AppText> : null}
          <AppText style={{ marginTop: 6 }}>{tk("Original watermark-free print-quality file is delivered.")}</AppText>
          <AppText>{tk("You can attach your own custom file.")}</AppText>
          <Button label={tk("Design your shirt with this")} onPress={() => router.navigate({ pathname: "/studio", params: { design: item.id } })} style={{ marginTop: 8 }} />
        </View>

        {similar.length > 0 ? (
          <View style={{ gap: 12, marginTop: 26 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <AppText variant="h2">{tk("Similar designs")}</AppText>
              <Chip label={tk("concept search")} />
            </View>
            <DesignGrid items={similar} culture={culture} showPrice={false} matchLabel={tk("match")} />
          </View>
        ) : null}
        <SiteFooter />
      </ScrollBody>
    </Screen>
  );
}
