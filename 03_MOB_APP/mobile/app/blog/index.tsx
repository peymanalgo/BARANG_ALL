import { useEffect } from "react";
import { Pressable, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { COLORS, RADIUS } from "@/config/theme";
import { useI18n } from "@/i18n/I18nContext";
import { useFeatures } from "@/state/FeaturesContext";
import { four, useSite } from "@/state/SiteContext";
import { useAsync } from "@/ui/hooks";
import { AppBar, AppImage, AppText, Button, Card, EmptyState, ErrorState, IconTile, Screen, ScreenLoader, ScrollBody } from "@/ui/primitives";
import { useDirectionalIcons } from "@/ui/rtl";
import { SiteFooter } from "@/components/SiteFooter";
import { formatAmount } from "@/utils/format";
import { formatAppDate } from "@/utils/jalali";

const PAGE_SIZE = 12;
const EXCERPT_LENGTH = 140;

/** Blog index (B2C Pages/Blog.cshtml): count, cards, and "Older posts" while more pages exist. */
export default function BlogIndexScreen() {
  const { culture, tk, mapError } = useI18n();
  const icons = useDirectionalIcons();
  const features = useFeatures();
  const site = useSite();
  const { page: pageParam } = useLocalSearchParams<{ page?: string }>();
  const page = Math.max(1, Number(pageParam) || 1);

  // The blog redirects home when its feature switch is off (same as B2C)
  useEffect(() => {
    if (features.loaded && !features.enabled("blog")) router.replace("/");
  }, [features]);

  const { data, error, loading, reload } = useAsync(() => site.blogList(page, PAGE_SIZE), [page, culture]);

  if (loading) return <Screen><AppBar title={tk("Peyrang blog")} /><ScreenLoader /></Screen>;

  return (
    <Screen>
      <AppBar title={tk("Peyrang blog")} />
      <ScrollBody>
        {error ? (
          <ErrorState message={mapError(error.code, error.status, error.detail ?? undefined)} onRetry={reload} />
        ) : !data || data.items.length === 0 ? (
          <>
            <AppText variant="h1">{tk("Peyrang blog")}</AppText>
            <AppText variant="muted" style={{ marginTop: 6 }}>{tk("Fresh posts coming soon 🌱")}</AppText>
            <EmptyState icon="leaf-outline" title={tk("No posts published yet.")} />
          </>
        ) : (
          <>
            <AppText variant="h1">{tk("Peyrang blog")}</AppText>
            <AppText variant="muted" style={{ marginTop: 6 }}>{tk("{0} posts").replace("{0}", formatAmount(data.totalCount, culture))}</AppText>
            <View style={{ gap: 14, marginTop: 14 }}>
              {data.items.map((post) => {
                const rawExcerpt = site.pick(four(post.excerptFa, post.excerptEn, post.excerptAr, post.excerptEs)) || post.excerptEn || "";
                const excerpt = rawExcerpt.length > EXCERPT_LENGTH ? `${rawExcerpt.slice(0, EXCERPT_LENGTH)}…` : rawExcerpt;
                return (
                  <Pressable
                    key={post.slug}
                    accessibilityRole="link"
                    onPress={() => router.push(`/blog/${encodeURIComponent(post.slug)}`)}
                    style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
                  >
                    <Card>
                      {post.thumbnailUrl ? (
                        <AppImage uri={post.thumbnailUrl} style={{ width: "100%", height: 160, borderRadius: RADIUS.md, marginBottom: 12 }} />
                      ) : (
                        <View style={{ width: "100%", height: 120, borderRadius: RADIUS.md, marginBottom: 12, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" }}>
                          <IconTile name="create-outline" tint="orange" size={62} iconSize={30} />
                        </View>
                      )}
                      <AppText variant="h3">{site.pick(four(post.titleFa, post.titleEn, post.titleAr, post.titleEs))}</AppText>
                      {excerpt ? <AppText variant="muted" style={{ marginTop: 4 }}>{excerpt}</AppText> : null}
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 10 }}>
                        {post.publishedAtUtc ? <AppText variant="caption">{formatAppDate(post.publishedAtUtc, culture)}</AppText> : null}
                        {post.author ? <AppText variant="caption">· {post.author}</AppText> : null}
                        {post.category ? <AppText variant="caption" style={{ color: COLORS.primaryDark }}>· {post.category}</AppText> : null}
                      </View>
                    </Card>
                  </Pressable>
                );
              })}
            </View>
            {page * PAGE_SIZE < data.totalCount ? (
              <View style={{ alignItems: "flex-start", marginTop: 18 }}>
                <Button compact variant="secondary" trailingIcon={icons.next} label={tk("Older posts")} onPress={() => router.push({ pathname: "/blog", params: { page: String(page + 1) } })} />
              </View>
            ) : null}
          </>
        )}
        <SiteFooter />
      </ScrollBody>
    </Screen>
  );
}
