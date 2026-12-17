import React, { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, RADIUS } from "@/config/theme";
import { CustomerApi, type CustomDesignItem, type UploadAsset } from "@/api";
import { useI18n } from "@/i18n/I18nContext";
import { useAuth } from "@/state/AuthContext";
import { errorMessage, useFeatureGate, useRequireAuth } from "@/ui/hooks";
import { AppImage, AppText, Button, Card, EmptyState, ErrorState, Field, InlineAlert, Screen, ScreenLoader } from "@/ui/primitives";
import { AccountAppBar } from "@/components/AccountMenu";
import { Sheet } from "@/components/Sheet";
import { cleanDesignTitle } from "@/utils/format";
import { formatAppDate } from "@/utils/jalali";

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export default function CustomDesignsScreen() {
  const { culture, tk, t, mapError } = useI18n();
  const { customerId } = useAuth();
  // B2C: "Create your customer profile first" — here the customer is taken there directly
  const auth = useRequireAuth();
  const blocked = useFeatureGate("custom.designs");

  const [items, setItems] = useState<CustomDesignItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<UploadAsset | null>(null);
  const [title, setTitle] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState<CustomDesignItem | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const load = useCallback(
    async (silent = false) => {
      if (!customerId) return;
      if (!silent) setLoading(true);
      setError(null);
      try {
        const list = await CustomerApi.customDesigns(customerId);
        setItems(Array.isArray(list) ? list : []);
      } catch (err) {
        setError(errorMessage(err, mapError));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [customerId, mapError]
  );

  React.useEffect(() => {
    if (auth.ok) void load();
  }, [auth.ok, load]);

  const pick = async () => {
    setFormError(null);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setFormError(t("دسترسی به گالری برای انتخاب طرح لازم است.", "Gallery access is needed to choose a design.", "يلزم الوصول إلى المعرض لاختيار تصميم.", "Se necesita acceso a la galería para elegir un diseño."));
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1, allowsMultipleSelection: false });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset?.uri) {
        setFormError(tk("No valid file was selected."));
        return;
      }
      if (asset.fileSize && asset.fileSize > MAX_UPLOAD_BYTES) {
        setFormError(tk("The upload failed; please try again."));
        return;
      }
      const type = asset.mimeType ?? (/\.(jpe?g)$/i.test(asset.fileName ?? "") ? "image/jpeg" : /\.webp$/i.test(asset.fileName ?? "") ? "image/webp" : "image/png");
      setPicked({ uri: asset.uri, name: asset.fileName ?? asset.uri.split("/").pop(), type });
    } catch {
      setFormError(tk("The upload failed; please try again."));
    }
  };

  const upload = async () => {
    if (!customerId) return;
    setFormError(null);
    if (!title.trim()) {
      setFormError(tk("The design title is required."));
      return;
    }
    if (!picked) {
      setFormError(tk("No valid file was selected."));
      return;
    }
    setUploading(true);
    try {
      await CustomerApi.uploadCustomDesign(customerId, picked, title.trim());
      setTitle("");
      setPicked(null);
      await load(true);
    } catch (err) {
      setFormError(errorMessage(err, mapError));
    } finally {
      setUploading(false);
    }
  };

  const confirmDelete = async () => {
    if (!customerId || !deleting) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      await CustomerApi.deleteCustomDesign(customerId, deleting.id);
      setDeleting(null);
      await load(true);
    } catch (err) {
      setDeleteError(errorMessage(err, mapError));
    } finally {
      setDeleteBusy(false);
    }
  };

  if (blocked || !auth.ok) {
    return (
      <Screen>
        <AccountAppBar title={tk("My custom designs")} />
        <ScreenLoader />
      </Screen>
    );
  }

  return (
    <Screen>
      <AccountAppBar title={tk("My custom designs")} />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(true); }} tintColor={COLORS.primary} />}
        showsVerticalScrollIndicator={false}
      >
        <AppText variant="muted">{tk("Upload your own designs and print them on a t-shirt whenever you like.")}</AppText>

        <Card style={{ gap: 12 }}>
          <AppText variant="h3">{tk("Upload your custom design")}</AppText>
          {formError ? <InlineAlert kind="error" message={formError} /> : null}
          <Button variant="secondary" icon="image-outline" label={tk("Choose design file (PNG/JPG)")} onPress={() => void pick()} />
          {picked ? (
            <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
              <Image source={{ uri: picked.uri }} style={{ width: 64, height: 64, borderRadius: RADIUS.sm, backgroundColor: COLORS.surface2 }} contentFit="contain" />
              <AppText variant="caption" style={{ flex: 1 }} numberOfLines={2}>{picked.name || picked.uri.split("/").pop()}</AppText>
              <Pressable accessibilityRole="button" accessibilityLabel={tk("Remove")} onPress={() => setPicked(null)} hitSlop={8}>
                <Ionicons name="close-circle" size={22} color={COLORS.muted} />
              </Pressable>
            </View>
          ) : null}
          <Field label={tk("Design title")} value={title} onChangeText={setTitle} placeholder={tk("e.g. Peyrang Khan has the designs for you!")} maxLength={120} />
          <AppText variant="caption">
            {tk("PNG/JPG/WEBP up to 15 MB — at least 800px wide for A4 prints, 1400px for A3. Transparent-background PNG works best.")}
          </AppText>
          <Button
            label={tk("Upload design")}
            loading={uploading}
            onPress={() => void upload()}
          />
        </Card>

        {loading ? (
          <ScreenLoader />
        ) : error ? (
          <ErrorState message={error} onRetry={() => load()} />
        ) : items.length === 0 ? (
          <EmptyState icon="color-palette-outline" title={tk("No custom designs yet")} hint={tk("Upload your first design with the form above.")} />
        ) : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
            {items.map((item) => (
              <View key={item.id} style={{ width: "47%", flexGrow: 1, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface, overflow: "hidden" }}>
                <AppImage uri={item.previewUrl ?? item.thumbnailUrl} style={{ width: "100%", height: 150, backgroundColor: COLORS.surface2 }} contentFit="contain" />
                <View style={{ padding: 10, gap: 6 }}>
                  <AppText variant="label" numberOfLines={1}>{cleanDesignTitle(item.title) || item.title}</AppText>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <AppText variant="caption">{formatAppDate(item.createdAtUtc, culture)}</AppText>
                    <Pressable accessibilityRole="button" accessibilityLabel={tk("Delete")} onPress={() => { setDeleteError(null); setDeleting(item); }} hitSlop={8}>
                      <Ionicons name="trash-outline" size={20} color={COLORS.err} />
                    </Pressable>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <Sheet visible={deleting !== null} onClose={() => !deleteBusy && setDeleting(null)} title={tk("Delete")}>
        <View style={{ gap: 14, paddingVertical: 8 }}>
          <AppText>{tk("Delete this design?")}</AppText>
          <AppText variant="muted" bold>{deleting?.title}</AppText>
          {deleteError ? <InlineAlert kind="error" message={deleteError} /> : null}
          <Button variant="danger" label={tk("Delete")} loading={deleteBusy} onPress={() => void confirmDelete()} />
          <Button variant="secondary" label={t("انصراف", "Cancel", "إلغاء", "Cancelar")} disabled={deleteBusy} onPress={() => setDeleting(null)} />
        </View>
      </Sheet>
    </Screen>
  );
}
