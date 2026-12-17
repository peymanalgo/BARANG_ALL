import { router, useLocalSearchParams } from "expo-router";
import { useI18n } from "@/i18n/I18nContext";
import { useSite } from "@/state/SiteContext";
import { useAsync } from "@/ui/hooks";
import { AppBar, AppImage, AppText, Button, ErrorState, Screen, ScreenLoader, ScrollBody } from "@/ui/primitives";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { RichText } from "@/components/RichText";
import { SiteFooter } from "@/components/SiteFooter";

/** CMS page (`/page/{slug}`), B2C Pages/CmsPage.cshtml: about, contact and any page edited in the ERP site editor. */
export default function CmsPageScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { culture, tk } = useI18n();
  const site = useSite();

  const { data, error, loading, reload } = useAsync(async () => {
    const page = await site.page(slug);
    if (!page) throw new Error("not-found");
    return page;
  }, [slug, culture]);

  if (loading) return <Screen><AppBar title={data?.title ?? ""} /><ScreenLoader /></Screen>;

  return (
    <Screen>
      <AppBar title={data?.title ?? tk("Error")} />
      <ScrollBody>
        {error || !data ? (
          <>
            <AppText variant="h1">{tk("Page not found")}</AppText>
            <Button compact variant="ghost" label={`← ${tk("Back to home")}`} onPress={() => router.replace("/")} style={{ alignSelf: "flex-start", marginTop: 8 }} />
          </>
        ) : (
          <>
            <Breadcrumbs items={[{ label: tk("Home"), onPress: () => router.push("/") }, { label: data.title }]} />
            {data.coverUrl ? <AppImage uri={data.coverUrl} style={{ width: "100%", height: 210, borderRadius: 16, marginTop: 12 }} /> : null}
            <AppText variant="h1" style={{ marginTop: 16 }}>{data.title}</AppText>
            <RichText html={data.body} style={{ marginTop: 6 }} />
          </>
        )}
        <SiteFooter />
      </ScrollBody>
    </Screen>
  );
}
