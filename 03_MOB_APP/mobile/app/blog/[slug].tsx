import { useEffect } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useI18n } from "@/i18n/I18nContext";
import { useFeatures } from "@/state/FeaturesContext";
import { four, useSite } from "@/state/SiteContext";
import { useAsync } from "@/ui/hooks";
import { AppBar, AppImage, AppText, Button, Screen, ScreenLoader, ScrollBody } from "@/ui/primitives";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { RichText } from "@/components/RichText";
import { SiteFooter } from "@/components/SiteFooter";
import { formatAppDate } from "@/utils/jalali";

/** Blog post (B2C Pages/BlogPost.cshtml): breadcrumbs, title, cover, date and the HTML body. */
export default function BlogPostScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { culture, tk } = useI18n();
  const features = useFeatures();
  const site = useSite();

  // The blog redirects home when its feature switch is off (same as B2C)
  useEffect(() => {
    if (features.loaded && !features.enabled("blog")) router.replace("/");
  }, [features]);

  const { data, loading } = useAsync(async () => {
    const post = await site.blogPost(slug);
    if (!post) return null;
    return post;
  }, [slug, culture]);

  if (loading) return <Screen><AppBar title={tk("Blog")} /><ScreenLoader /></Screen>;

  if (!data) {
    return (
      <Screen>
        <AppBar title={tk("Blog")} />
        <ScrollBody>
          <AppText variant="h1">{tk("Post not found")}</AppText>
          <Button compact variant="ghost" label={`← ${tk("Back to blog")}`} onPress={() => router.replace("/blog")} style={{ alignSelf: "flex-start", marginTop: 8 }} />
          <SiteFooter />
        </ScrollBody>
      </Screen>
    );
  }

  // The detail endpoint already answers in the current culture; the four title columns are the list's
  const title = data.title || site.pick(four(data.titleFa, data.titleEn, data.titleAr, data.titleEs));

  return (
    <Screen>
      <AppBar title={title || tk("Blog")} />
      <ScrollBody>
        <Breadcrumbs
          items={[
            { label: tk("Home"), onPress: () => router.push("/") },
            { label: tk("Blog"), onPress: () => router.push("/blog") },
            { label: title },
          ]}
        />
        <View style={{ gap: 10, marginTop: 16 }}>
          <AppText variant="h1">{title}</AppText>
          {data.thumbnailUrl ? <AppImage uri={data.thumbnailUrl} style={{ width: "100%", height: 210, borderRadius: 16 }} /> : null}
          {data.publishedAtUtc ? <AppText variant="caption">{formatAppDate(data.publishedAtUtc, culture)}</AppText> : null}
        </View>
        <RichText html={data.body} style={{ marginTop: 6 }} />
        <SiteFooter />
      </ScrollBody>
    </Screen>
  );
}
