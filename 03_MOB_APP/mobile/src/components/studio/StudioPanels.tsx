import React, { useEffect, useState } from "react";
import { ActivityIndicator, Animated, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TextStyle, useWindowDimensions, View } from "react-native";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../../config/theme";
import { ENGLISH_STUDIO_FONTS, PERSIAN_STUDIO_FONTS } from "../../config/studioFonts";
import { AiApi, CatalogApi, mediaUrl } from "../../api";
import type { AuditResponse, ConceptItem, WizardConfig } from "../../api";
import { CultureCode } from "../../i18n/types";
import { useI18n } from "../../i18n/I18nContext";
import { errorMessage } from "../../ui/hooks";
import { DIALOG_MARGIN, dialogBodyMax } from "../../ui/primitives";
import { cleanDesignTitle, formatMoney, formatPercent, toLocaleDigits } from "../../utils/format";
import { fabricHex, TEXT_COLORS, TEXT_SIZE, type Dims, type PrintOrientation, type TextPos } from "../../studio/layout";

// Dark surfaces of the B2C wizard
const C = {
  panel: COLORS.studioPanel,
  panel2: COLORS.studioPanel2,
  ink: COLORS.studioInk,
  sub: COLORS.studioSub,
  acc: COLORS.studioAcc,
  ok: COLORS.studioOk,
  bad: COLORS.studioBad,
  border: COLORS.studioBorder,
};
const ACCENT_SOFT = "rgba(246,178,60,0.14)";
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

const inputStyle: TextStyle = {
  backgroundColor: C.panel2,
  borderWidth: 1,
  borderColor: C.border,
  borderRadius: 10,
  color: C.ink,
  paddingHorizontal: 12,
  paddingVertical: 10,
  minHeight: 44,
  fontSize: 14.5,
};

type IconName = keyof typeof Ionicons.glyphMap;

/** Centred dialog in the studio theme: the B2C popovers become dialogs in the middle of the phone screen. */
export function StudioSheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const { tk } = useI18n();
  const scale = React.useRef(new Animated.Value(1)).current;
  const { height: windowHeight } = useWindowDimensions();
  // The height the centring view has left above the keyboard; the whole window until it has been laid out
  const [room, setRoom] = useState(windowHeight);
  const [titleHeight, setTitleHeight] = useState(0);
  const bodyMax = dialogBodyMax(room, titleHeight);
  // The body gets the lesser of its content and the cap as an exact height: with only a maximum, Android measures
  // the content no taller than the body and the body then has nothing to scroll
  const [contentHeight, setContentHeight] = useState(0);
  React.useEffect(() => {
    if (!visible) return;
    scale.setValue(0.93);
    Animated.spring(scale, { toValue: 1, useNativeDriver: Platform.OS !== "web", friction: 8, tension: 70 }).start();
  }, [visible, scale]);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={StyleSheet.absoluteFill}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(3,6,12,0.66)" }]} onPress={onClose} accessibilityLabel={tk("Close")} />
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <View onLayout={(event) => setRoom(event.nativeEvent.layout.height)} style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: DIALOG_MARGIN }}>
          <Animated.View
            style={{
              width: "100%",
              maxWidth: 460,
              transform: [{ scale }],
              shadowColor: "#000000",
              shadowOpacity: 0.4,
              shadowRadius: 24,
              shadowOffset: { width: 0, height: 12 },
              elevation: 24,
            }}
          >
            <View style={{ borderRadius: 24, borderWidth: 1, borderColor: "rgba(255,255,255,0.12)", backgroundColor: C.panel, overflow: "hidden" }}>
            <View onLayout={(event) => setTitleHeight(event.nativeEvent.layout.height)} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 16, paddingHorizontal: 16, paddingBottom: 8 }}>
              <Text style={{ color: C.ink, fontSize: 17, fontWeight: "800", flex: 1 }}>{title}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tk("Close")}
                onPress={onClose}
                hitSlop={10}
                style={({ pressed }) => ({ width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: C.panel2, opacity: pressed ? 0.6 : 1 })}
              >
                <Ionicons name="close" size={19} color={C.ink} />
              </Pressable>
            </View>
            <ScrollView
              showsVerticalScrollIndicator={false}
              onContentSizeChange={(_, height) => setContentHeight(height)}
              style={contentHeight > 0 ? { height: Math.min(contentHeight, bodyMax) } : { maxHeight: bodyMax }}
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 18, gap: 8 }}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>
            </View>
          </Animated.View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

function Seg<T extends string>({ options, value, onChange }: { options: { value: T; label: string; disabled?: boolean; glyph?: "portrait" | "landscape" }[]; value: T; onChange: (value: T) => void }) {
  return (
    <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            disabled={option.disabled}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => ({ paddingVertical: 9, paddingHorizontal: 14, borderRadius: 9, borderWidth: 1, borderColor: active ? C.acc : C.border, backgroundColor: active ? ACCENT_SOFT : C.panel2, opacity: option.disabled ? 0.4 : pressed ? 0.7 : 1, flexDirection: "row", alignItems: "center", gap: 8 })}
          >
            {option.glyph ? <OrientationGlyph shape={option.glyph} color={active ? C.acc : C.ink} /> : null}
            <Text style={{ color: active ? C.acc : C.ink, fontWeight: "700", fontSize: 13.5 }}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A small sheet outline: tall for portrait, wide for landscape. */
function OrientationGlyph({ shape, color }: { shape: "portrait" | "landscape"; color: string }) {
  return <View style={{ width: shape === "portrait" ? 10 : 14, height: shape === "portrait" ? 14 : 10, borderRadius: 2.5, borderWidth: 1.5, borderColor: color }} />;
}

function Caption({ children }: { children: React.ReactNode }) {
  return <Text style={{ color: C.sub, fontSize: 12.5, fontWeight: "700" }}>{children}</Text>;
}

function OutlineButton({ label, onPress, disabled, tone = "accent" }: { label: string; onPress: () => void; disabled?: boolean; tone?: "accent" | "ok" }) {
  const color = tone === "ok" ? C.ok : C.acc;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled} style={{ paddingVertical: 12, borderRadius: 10, borderWidth: 1, borderColor: color, alignItems: "center", opacity: disabled ? 0.6 : 1 }}>
      <Text style={{ color, fontWeight: "800" }}>{label}</Text>
    </Pressable>
  );
}

function SolidButton({ label, onPress, disabled, busy }: { label: string; onPress: () => void; disabled?: boolean; busy?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled || busy} style={{ paddingVertical: 13, borderRadius: 10, backgroundColor: C.acc, alignItems: "center", opacity: disabled || busy ? 0.6 : 1 }}>
      {busy ? <ActivityIndicator color="#1c1917" /> : <Text style={{ color: "#1c1917", fontWeight: "800" }}>{label}</Text>}
    </Pressable>
  );
}

function Stepper({ value, min, max, step, onChange, culture }: { value: number; min: number; max: number; step: number; onChange: (value: number) => void; culture: CultureCode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <StepButton icon="remove" onPress={() => onChange(Math.max(min, value - step))} />
      <Text style={{ color: C.ink, fontSize: 16, fontWeight: "700", minWidth: 44, textAlign: "center" }}>{toLocaleDigits(value, culture)}</Text>
      <StepButton icon="add" onPress={() => onChange(Math.min(max, value + step))} />
    </View>
  );
}

function StepButton({ icon, onPress }: { icon: "add" | "remove"; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: C.panel2, borderWidth: 1, borderColor: C.border, alignItems: "center", justifyContent: "center" }}>
      <Ionicons name={icon} size={18} color={C.ink} />
    </Pressable>
  );
}

// ───────────── Design bank ─────────────
/**
 * At most six designs per category, like the B2C bank. Rows without a category (concept search)
 * are keyed by their own id, so they are not all counted as one category.
 */
function capPerCategory(list: ConceptItem[], maxPerCategory: number): ConceptItem[] {
  const seen = new Map<string, number>();
  const kept: ConceptItem[] = [];
  for (const item of list) {
    const key = item.categoryName?.trim() || item.categoryCode || item.id;
    const count = seen.get(key) ?? 0;
    if (count >= maxPerCategory) continue;
    seen.set(key, count + 1);
    kept.push(item);
  }
  return kept;
}

export function BankPanel({ culture, query, onQuery, selectedId, onPick }: { culture: CultureCode; query: string; onQuery: (value: string) => void; selectedId: string | null; onPick: (item: ConceptItem) => void }) {
  const { tk, mapError } = useI18n();
  const [items, setItems] = useState<ConceptItem[]>([]);
  const [matchCount, setMatchCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    // 380 ms debounce, as in the B2C bank; an empty query shows the latest designs
    const timer = setTimeout(() => {
      const search = query.trim();
      const request = search ? CatalogApi.conceptSearch(search, culture, 18) : CatalogApi.list({ page: 1, pageSize: 18, culture });
      request
        .then((result) => {
          if (cancelled) return;
          const list = Array.isArray(result) ? (result as ConceptItem[]) : ((result as { items?: ConceptItem[] }).items ?? []);
          setMatchCount(list.length);
          setItems(capPerCategory(list, 6));
        })
        .catch((err: unknown) => {
          if (!cancelled) setError(errorMessage(err, mapError));
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 380);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, culture, mapError]);

  const search = query.trim();
  const status = loading
    ? tk("Searching…")
    : error
      ? null
      : matchCount > 0
        ? `${toLocaleDigits(matchCount, culture)} ${tk("designs")} — ${search ? `«${search}»` : tk("From store")}`
        : tk("Nothing found; try a simpler keyword");

  return (
    <View style={{ gap: 12 }}>
      <TextInput value={query} onChangeText={onQuery} placeholder={tk("What are you looking for? e.g. space cat, mythical lion…")} placeholderTextColor={C.sub} style={inputStyle} accessibilityLabel={tk("concept search")} />
      {/* B2C status line: "12 designs — «query»", or "12 designs — From store" for the empty query */}
      <Text style={{ color: C.sub }} accessibilityLiveRegion="polite">{status ?? tk("Thousands of designs ready to search")}</Text>
      {error ? <Text style={{ color: C.bad }}>{error}</Text> : null}
      {loading ? <ActivityIndicator color={C.acc} style={{ paddingVertical: 20 }} /> : null}
      {!loading && !error && items.length === 0 ? <Text style={{ color: C.sub }}>{tk("Nothing found; try a simpler keyword")}</Text> : null}
      <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {items.map((item) => {
          const active = item.id === selectedId;
          const pct = Math.max(0, Math.min(100, Number(item.score) || 0));
          const meter = pct <= 30 ? C.sub : pct <= 70 ? C.acc : C.ok;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => onPick(item)}
              style={{ width: "47.8%", borderRadius: 12, overflow: "hidden", borderWidth: 2, borderColor: active ? C.acc : C.border, backgroundColor: C.panel2 }}
            >
              <Image source={{ uri: mediaUrl(item.thumbnailUrl ?? item.previewUrl ?? undefined) ?? "" }} style={{ width: "100%", aspectRatio: 1, backgroundColor: "#ffffff" }} contentFit="contain" />
              <View style={{ padding: 8, gap: 6 }}>
                <Text style={{ color: C.ink, fontSize: 12, fontWeight: "600" }} numberOfLines={2}>{cleanDesignTitle(item.title || item.code || "", culture)}</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <View style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.1)", overflow: "hidden" }}>
                    <View style={{ height: 5, width: `${pct}%`, backgroundColor: meter }} />
                  </View>
                  <Text style={{ color: meter, fontSize: 11, fontWeight: "800" }}>{formatPercent(pct, culture)}</Text>
                </View>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

// ───────────── Upload ─────────────
export interface PickedFile {
  uri: string;
  width: number;
  height: number;
  name?: string;
  type?: string;
}

/** Client-side quality hint by pixel width, as the B2C upload panel does. */
export function analyzeUpload(width: number): { percent: number; best: string; label: string } {
  if (width >= 1400) return { percent: 100, best: "A3", label: "Excellent — suitable for A3 too" };
  if (width >= 800) return { percent: 72, best: "A4", label: "Good — prints great up to A4" };
  return { percent: 42, best: "A5", label: "Low resolution — we suggest A5" };
}

export function UploadPanel({ file, dims, onPicked, onUseSize }: { file: PickedFile | null; dims: Dims | null; onPicked: (file: PickedFile) => void; onUseSize: (code: string) => void }) {
  const { tk, t, culture } = useI18n();
  const [error, setError] = useState<string | null>(null);
  // The verdict waits for the natural size of the loaded image: B2C measures the file before judging it
  const analysis = file && dims ? analyzeUpload(dims.width) : null;

  const pick = async () => {
    setError(null);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setError(t("دسترسی به گالری برای انتخاب طرح لازم است.", "Gallery access is needed to choose a design.", "يلزم الوصول إلى المعرض لاختيار تصميم.", "Se necesita acceso a la galería para elegir un diseño."));
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1 });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset?.uri) {
        setError(tk("No valid file was selected."));
        return;
      }
      if ((asset.fileSize ?? 0) > MAX_UPLOAD_BYTES) {
        setError(tk("PNG or JPG up to 15 MB — at least 800px for A4 prints, 1400px for A3. Transparent-background PNG works best."));
        return;
      }
      onPicked({ uri: asset.uri, width: asset.width ?? 0, height: asset.height ?? 0, name: asset.fileName ?? asset.uri.split("/").pop(), type: asset.mimeType ?? "image/png" });
    } catch {
      setError(tk("The upload failed; please try again."));
    }
  };

  return (
    <View style={{ gap: 12 }}>
      <View style={{ gap: 8, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: C.border, backgroundColor: C.panel2 }}>
        <Ionicons name="cloud-upload-outline" size={26} color={C.acc} />
        <Text style={{ color: C.ink, fontWeight: "800" }}>{tk("Drop your design file here")}</Text>
        <Text style={{ color: C.sub, fontSize: 12.5 }}>{tk("PNG or JPG up to 15 MB — at least 800px for A4 prints, 1400px for A3. Transparent-background PNG works best.")}</Text>
        <OutlineButton label={tk("Choose file")} onPress={() => void pick()} />
      </View>
      {file ? <Image source={{ uri: file.uri }} style={{ width: "100%", height: 180, borderRadius: 10, backgroundColor: "#ffffff" }} contentFit="contain" /> : null}
      {file && !analysis ? <ActivityIndicator color={C.acc} style={{ paddingVertical: 10 }} /> : null}
      {analysis ? (
        <View style={{ gap: 8, padding: 12, borderRadius: 10, backgroundColor: C.panel2 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Text style={{ fontSize: 20 }}>🔎</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: C.ink, fontWeight: "700" }}>{tk("Smart file analysis")}</Text>
              <Text style={{ color: C.ok, fontSize: 13 }}>{tk(analysis.label)}</Text>
            </View>
          </View>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.1)", overflow: "hidden" }}>
            <View style={{ height: 6, width: `${analysis.percent}%`, backgroundColor: C.ok }} />
          </View>
          <Text style={{ color: C.sub }}>{tk("Auto background removal")} <Text style={{ color: C.ok, fontWeight: "700" }}>{tk("Ready")}</Text></Text>
          <Text style={{ color: C.sub }}>{tk("Print optimization")} <Text style={{ color: C.ok, fontWeight: "700" }}>{tk("Active")}</Text></Text>
          <Text style={{ color: C.sub }}>{tk("Suggested max size")}: <Text style={{ color: C.acc, fontWeight: "700" }}>{analysis.best}</Text></Text>
          <Pressable accessibilityRole="button" onPress={() => onUseSize(analysis.best)} hitSlop={6}>
            <Text style={{ color: C.acc, fontWeight: "700" }}>{t("اعمال این سایز چاپ", "Use this print size", "استخدام مقاس الطباعة هذا", "Usar este tamaño de impresión")}</Text>
          </Pressable>
        </View>
      ) : null}
      {error ? <Text style={{ color: C.bad }}>{error}</Text> : null}
    </View>
  );
}

// ───────────── AI design ─────────────
interface AiNotice {
  text: string;
  kind: "info" | "ok" | "bad";
}

export function AiPanel({ onUse }: { onUse: (imageUrl: string) => void }) {
  const { culture, tk, t, mapError } = useI18n();
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [image, setImage] = useState<string | null>(null);
  const [notice, setNotice] = useState<AiNotice | null>(null);
  const [quota, setQuota] = useState<{ remaining: number; limit: number } | null>(null);

  useEffect(() => {
    AiApi.designQuota()
      .then((q) => setQuota({ remaining: q.remaining ?? Math.max(0, (q.quotaLimit ?? 0) - (q.quotaUsed ?? 0)), limit: q.quotaLimit ?? 0 }))
      .catch(() => undefined);
  }, []);

  const quotaLabel = quota
    ? quota.remaining > 0
      ? tk("{n} of {m} prompts remaining").replace("{n}", toLocaleDigits(quota.remaining, culture)).replace("{m}", toLocaleDigits(quota.limit, culture))
      : tk("Today's quota is used up")
    : "—";

  const generate = async () => {
    if (busy) return;
    setImage(null);
    if (!prompt.trim()) {
      setNotice({ text: tk("Write a prompt first"), kind: "info" });
      return;
    }
    setBusy(true);
    setNotice({ text: tk("Designing…"), kind: "info" });
    try {
      const result = await AiApi.design(prompt.trim(), culture);
      if (result?.ok && result.imageUrl) {
        setImage(result.imageUrl);
        // Core words its replies (ready / not configured / provider failure) in the customer's language
        setNotice(result.message ? { text: result.message, kind: "ok" } : null);
        setQuota({ remaining: result.remaining ?? Math.max(0, (result.quotaLimit ?? 0) - (result.quotaUsed ?? 0)), limit: result.quotaLimit ?? quota?.limit ?? 0 });
      } else if (result?.quotaExceeded) {
        setNotice({ text: result.message || tk("Today's quota is used up"), kind: "bad" });
        setQuota({ remaining: 0, limit: result.quotaLimit ?? quota?.limit ?? 0 });
      } else {
        // A failed reply reports quotaUsed = 0, which says nothing about the real usage: the quota line stays as it was
        setNotice({ text: result?.message || result?.error || tk("Design generation failed; try again"), kind: "bad" });
      }
    } catch (err) {
      setNotice({ text: errorMessage(err, mapError), kind: "bad" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Text style={{ fontSize: 18 }}>✨</Text>
        <View style={{ flex: 1 }}>
          <Text style={{ color: C.ink, fontWeight: "800", fontSize: 16 }}>{tk("AI design")}</Text>
          <Text style={{ color: C.sub, fontSize: 12.5 }}>{tk("What should be printed on your t-shirt?")}</Text>
        </View>
      </View>
      <Caption>{tk("Design prompt")}</Caption>
      <TextInput value={prompt} onChangeText={setPrompt} multiline placeholder={tk("e.g. a space cat wearing an astronaut helmet, comic style, transparent background…")} placeholderTextColor={C.sub} style={[inputStyle, { minHeight: 96, paddingTop: 12 }]} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Text style={{ color: quota && quota.remaining > 0 ? C.acc : C.bad, fontWeight: "700", flex: 1 }} accessibilityLiveRegion="polite">{quotaLabel}</Text>
        <SolidButton label={busy ? tk("Designing…") : tk("Generate ✨")} onPress={() => void generate()} busy={busy} />
      </View>
      {notice ? <Text style={{ color: notice.kind === "ok" ? C.ok : notice.kind === "bad" ? C.bad : C.acc, fontWeight: "600" }} accessibilityLiveRegion="polite">{notice.text}</Text> : null}
      {image ? (
        <>
          <Image source={{ uri: mediaUrl(image) ?? undefined }} style={{ width: "100%", height: 220, borderRadius: 10, backgroundColor: "#ffffff" }} contentFit="contain" />
          <OutlineButton tone="ok" label={`👕 ${tk("Use on t-shirt")}`} onPress={() => onUse(image)} />
        </>
      ) : null}
      <Text style={{ color: C.sub, fontSize: 12 }}>
        {t("طرح تولیدشده برای پیش‌نمایش نمایش داده می‌شود و هنگام ثبت سفارش به‌عنوان فایل طرح شما آپلود می‌شود.", "The generated design is shown as a preview and is uploaded as your design file when the order is placed.", "يُعرض التصميم المولد للمعاينة ويُرفع كملف تصميمك عند تقديم الطلب.", "El diseño generado se muestra como vista previa y se sube como tu archivo al hacer el pedido.")}
      </Text>
    </View>
  );
}

// ───────────── Text & typography ─────────────
export interface TextSettings {
  text: string;
  textPos: TextPos;
  font: string;
  textColor: string;
  textSize: number;
  /** A turned print area is wider than it is tall; the text itself stays upright and keeps its size */
  printOrientation?: PrintOrientation;
}

/** Colour names of the eight text colours, for the accessibility label (B2C COLOR_ARIA_I18N). */
const COLOR_NAMES: Record<string, string[]> = {
  fa: ["مشکی", "سفید", "نارنجی", "قرمز", "آبی", "سبز", "بنفش", "صورتی"],
  ar: ["أسود", "أبيض", "برتقالي", "أحمر", "أزرق", "أخضر", "بنفسجي", "وردي"],
  en: ["Black", "White", "Orange", "Red", "Blue", "Green", "Purple", "Pink"],
  es: ["Negro", "Blanco", "Naranja", "Rojo", "Azul", "Verde", "Morado", "Rosa"],
};

export function TextPanel({ settings, onChange }: { settings: TextSettings; onChange: (next: Partial<TextSettings>) => void }) {
  const { tk, culture } = useI18n();
  const [fontSheet, setFontSheet] = useState(false);
  const font = [...PERSIAN_STUDIO_FONTS, ...ENGLISH_STUDIO_FONTS].find((f) => f.family === settings.font);
  // Choosing a position, colour or font while the text is empty puts the sample text on the shirt (B2C)
  const withSample = (patch: Partial<TextSettings>) => (settings.text.trim() ? onChange(patch) : onChange({ ...patch, text: tk("Peyrang Khan") }));

  return (
    <View style={{ gap: 12 }}>
      <TextInput
        value={settings.text}
        onChangeText={(text) => onChange({ text })}
        multiline
        placeholder={tk("e.g. Peyrang Khan has the designs for you!")}
        placeholderTextColor={C.sub}
        style={[inputStyle, { minHeight: 84, paddingTop: 12, fontFamily: settings.font, fontSize: 17 }]}
      />

      <Caption>{tk("Font")}</Caption>
      <Pressable accessibilityRole="button" onPress={() => setFontSheet(true)} style={[inputStyle, { justifyContent: "center" }]}>
        <Text style={{ color: C.ink, fontFamily: settings.font, fontSize: 17 }}>{font?.label ?? settings.font}</Text>
      </Pressable>

      <Caption>{tk("Text color")}</Caption>
      <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
        {TEXT_COLORS.map((color, index) => (
          <Pressable
            key={color}
            accessibilityRole="button"
            accessibilityLabel={`${tk("Text color")} — ${COLOR_NAMES[culture]?.[index] ?? color}`}
            accessibilityState={{ selected: settings.textColor === color }}
            onPress={() => withSample({ textColor: color })}
            style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: color, borderWidth: settings.textColor === color ? 3 : 1, borderColor: settings.textColor === color ? C.acc : "rgba(0,0,0,0.25)" }}
          />
        ))}
      </View>

      <Caption>{tk("Text position")}</Caption>
      <Seg<TextPos> value={settings.textPos} onChange={(textPos) => withSample({ textPos })} options={[{ value: "top", label: tk("Top") }, { value: "middle", label: tk("Middle") }, { value: "bottom", label: tk("Bottom") }]} />

      <Caption>{tk("Print area orientation")}</Caption>
      <Seg<PrintOrientation>
        value={settings.printOrientation === "landscape" ? "landscape" : "portrait"}
        onChange={(printOrientation) => onChange({ printOrientation })}
        options={[
          { value: "portrait", label: tk("Portrait"), glyph: "portrait" },
          { value: "landscape", label: tk("Landscape"), glyph: "landscape" },
        ]}
      />
      <Text style={{ color: C.sub, fontSize: 12.5 }}>{tk("Portrait or landscape: the print area turns, the text stays upright.")}</Text>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Caption>{tk("Text size")}</Caption>
        <Stepper value={settings.textSize} min={TEXT_SIZE.min} max={TEXT_SIZE.max} step={1} onChange={(textSize) => onChange({ textSize })} culture={culture} />
      </View>

      <StudioSheet visible={fontSheet} onClose={() => setFontSheet(false)} title={tk("Font")}>
        <GroupTitle label={tk("Persian fonts")} />
        {PERSIAN_STUDIO_FONTS.map((option) => (
          <FontRow key={option.family} label={option.label} family={option.family} active={option.family === settings.font} onPress={() => { withSample({ font: option.family }); setFontSheet(false); }} />
        ))}
        <GroupTitle label={tk("English fonts")} />
        {ENGLISH_STUDIO_FONTS.map((option) => (
          <FontRow key={option.family} label={option.label} family={option.family} active={option.family === settings.font} onPress={() => { withSample({ font: option.family }); setFontSheet(false); }} />
        ))}
      </StudioSheet>
    </View>
  );
}

function GroupTitle({ label }: { label: string }) {
  return <Text style={{ color: C.sub, fontWeight: "800", fontSize: 12.5, paddingTop: 14 }}>{label}</Text>;
}

function FontRow({ label, family, active, onPress }: { label: string; family: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 11, paddingHorizontal: 12, borderRadius: 9, backgroundColor: active ? ACCENT_SOFT : "transparent" }}>
      <Text style={{ color: active ? C.acc : C.ink, fontFamily: family, fontSize: 17, flex: 1 }}>{label}</Text>
      {active ? <Ionicons name="checkmark-circle" size={20} color={C.acc} /> : null}
    </Pressable>
  );
}

// ───────────── Product ─────────────
export interface ProductSettings {
  productId: string | null;
  productVariantId: string | null;
  colorCode: string | null;
  quantity: number;
}

const SIZE_ORDER = ["S", "M", "L", "XL", "XXL"];

/** B2C qtyMax: never above the stock of the variant, never above 999. */
export function maxQuantity(stock: number | null | undefined): number {
  return stock != null && stock > 0 ? Math.min(stock, 999) : 999;
}

export function ProductPanel({ config, settings, onChange }: { config: WizardConfig | null; settings: ProductSettings; onChange: (next: Partial<ProductSettings>) => void }) {
  const { tk, culture } = useI18n();
  const product = config?.products.find((p) => p.id === settings.productId) ?? config?.products[0] ?? null;
  const variant = product?.variants.find((v) => v.id === settings.productVariantId) ?? product?.variants[0] ?? null;

  // The colour belongs to the product (each product is one shirt colour), so only its size is chosen here;
  // a size is matched in the current colour first, then among the ones in stock
  const choose = (nextProduct: typeof product, sizeCode: string) => {
    if (!nextProduct) return;
    const ofSize = nextProduct.variants.filter((v) => (v.sizeCode || "").toUpperCase() === sizeCode.toUpperCase());
    const inStock = (v: { stock?: number | null }) => v.stock == null || v.stock > 0;
    const match =
      ofSize.find((v) => v.colorCode === settings.colorCode && inStock(v)) ??
      ofSize.find((v) => v.colorCode === settings.colorCode) ??
      ofSize.find(inStock) ??
      ofSize[0] ??
      nextProduct.variants.find(inStock) ??
      nextProduct.variants[0];
    onChange({ productId: nextProduct.id, productVariantId: match?.id ?? null, colorCode: match?.colorCode ?? settings.colorCode });
  };

  // Sizes are the ones the product comes in, smallest first (B2C renderSizes)
  const variants = product?.variants ?? [];
  const sizes = [...new Set(variants.map((v) => (v.sizeCode || "").trim()).filter(Boolean))].sort((a, b) => {
    const ia = SIZE_ORDER.indexOf(a.toUpperCase());
    const ib = SIZE_ORDER.indexOf(b.toUpperCase());
    if (ia >= 0 && ib >= 0) return ia - ib;
    if (ia >= 0) return -1;
    if (ib >= 0) return 1;
    return a.localeCompare(b);
  });
  const sizedVariant = (size: string) =>
    variants.find((v) => (v.sizeCode || "").toUpperCase() === size.toUpperCase() && v.colorCode === variant?.colorCode) ?? variants.find((v) => (v.sizeCode || "").toUpperCase() === size.toUpperCase()) ?? null;
  const stockOf = (size: string): number | null => sizedVariant(size)?.stock ?? null;

  return (
    <View style={{ gap: 14 }}>
      <Caption>{tk("Product type")}</Caption>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {(config?.products ?? []).map((option) => {
          const active = option.id === product?.id;
          const prices = option.variants.map((v) => v.price).filter((price): price is number => typeof price === "number");
          const price = option.salesPrice ?? (prices.length ? Math.min(...prices) : null);
          const colorCode = option.variants[0]?.colorCode ?? "";
          const dot = fabricHex(config?.colors.find((c) => c.code.toUpperCase() === colorCode.toUpperCase())?.name ?? null, colorCode);
          return (
            <Pressable key={option.id} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => choose(option, variant?.sizeCode ?? "L")} style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: active ? C.acc : C.border, backgroundColor: active ? ACCENT_SOFT : C.panel2, minWidth: 120, gap: 4 }}>
              <Text style={{ color: active ? C.acc : C.ink, fontWeight: "700" }}>{option.name}</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: dot, borderWidth: 1, borderColor: "rgba(255,255,255,0.35)" }} />
                <Text style={{ color: C.sub, fontSize: 12 }}>{price != null ? formatMoney(price, culture, config?.currencyCode, tk("Toman")) : "—"}</Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>

      <Caption>{tk("Shirt size")}</Caption>
      <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
        {sizes.map((size) => {
          const active = variant?.sizeCode === size;
          const stock = stockOf(size);
          const inStock = stock == null || stock > 0;
          const stockText = stock == null ? "" : stock > 0 ? `${tk("Stock")}: ${toLocaleDigits(stock, culture)} ${tk("pcs")}` : tk("Out of stock");
          return (
            <Pressable
              key={size}
              accessibilityRole="button"
              accessibilityLabel={stockText ? `${size} — ${stockText}` : size}
              accessibilityState={{ selected: active, disabled: !inStock }}
              disabled={!inStock}
              onPress={() => choose(product, size)}
              style={{ minWidth: 60, paddingVertical: 10, borderRadius: 9, borderWidth: 1, alignItems: "center", borderColor: active ? C.acc : C.border, backgroundColor: active ? ACCENT_SOFT : C.panel2, opacity: inStock ? 1 : 0.45 }}
            >
              <Text style={{ color: active ? C.acc : C.ink, fontWeight: "800" }}>{size}</Text>
              {stock != null ? <Text style={{ color: C.sub, fontSize: 10.5 }}>{stock > 0 ? `${toLocaleDigits(stock, culture)} ${tk("pcs")}` : tk("Out of stock")}</Text> : null}
            </Pressable>
          );
        })}
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Caption>{tk("Quantity")}</Caption>
        <Stepper value={settings.quantity} min={1} max={maxQuantity(variant?.stock)} step={1} onChange={(quantity) => onChange({ quantity })} culture={culture} />
      </View>
    </View>
  );
}

// ───────────── Layers / Info / Audit ─────────────
export function LayersPanel({ hasDesign, hasText, designTitle, text, onRemoveDesign, onRemoveText }: { hasDesign: boolean; hasText: boolean; designTitle: string; text: string; onRemoveDesign: () => void; onRemoveText: () => void }) {
  const { tk } = useI18n();
  if (!hasDesign && !hasText) return <Text style={{ color: C.sub }}>{tk("No layers on the shirt yet.")}</Text>;
  return (
    <View style={{ gap: 10 }}>
      {hasDesign ? <LayerRow icon="image-outline" label={`${tk("Design")}: ${designTitle}`} onRemove={onRemoveDesign} /> : null}
      {hasText ? <LayerRow icon="text-outline" label={`${tk("Text")}: «${text.slice(0, 12)}»`} onRemove={onRemoveText} /> : null}
    </View>
  );
}

function LayerRow({ icon, label, onRemove }: { icon: IconName; label: string; onRemove: () => void }) {
  const { tk } = useI18n();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 10, backgroundColor: C.panel2 }}>
      <Ionicons name={icon} size={18} color={C.acc} />
      <Text style={{ color: C.ink, flex: 1, fontWeight: "600" }} numberOfLines={1}>{label}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={tk("Remove")} onPress={onRemove} hitSlop={8}>
        <Ionicons name="trash-outline" size={18} color={C.bad} />
      </Pressable>
    </View>
  );
}

export function InfoPanel() {
  const { tk } = useI18n();
  const LINES = [
    "Three print sizes: A5 · A4 · A3 — the print area is marked on the stage.",
    "Printing is applied to the front or the back of the shirt only.",
    "Print file: a bank design without text = the original artwork; upload, AI or text = a composite image sent to production with your order.",
  ];
  return (
    <View style={{ gap: 10 }}>
      {LINES.map((line) => (
        <Text key={line} style={{ color: C.sub, fontSize: 13.5, lineHeight: 21 }}>
          {"• "}
          {tk(line)}
        </Text>
      ))}
      <Text style={{ color: C.sub, fontSize: 13.5, lineHeight: 21 }}>
        {"🚚 "}
        {tk("Shipping time:")}
        {" "}
        <Text style={{ color: C.acc, fontWeight: "700" }}>{tk("3–5 business days")}</Text>
      </Text>
    </View>
  );
}

export type AuditStatus = "pending" | "running" | "passed" | "failed" | "empty";

export function AuditPanel({ status, result, onRun, onFix }: { status: AuditStatus; result: AuditResponse | null; onRun: () => void; onFix: (code: string) => void }) {
  const { tk, t, culture } = useI18n();
  const rules = result?.results ?? [];
  const badCount = rules.filter((rule) => !rule.passed).length;
  const tone = status === "passed" ? C.ok : status === "failed" ? C.bad : C.sub;
  // B2C pill: "Not checked" / "Audit passed" / "Design has issues (n)"
  const heading =
    status === "running" ? tk("Loading…")
    : status === "passed" ? tk("Audit passed")
    : status === "failed" ? `${tk("Design has issues")} (${toLocaleDigits(badCount, culture)})`
    : tk("Not checked");
  const hint =
    status === "passed" ? tk("All print rules passed.")
    : status === "failed" ? tk("Fix the red rules; you cannot continue until they pass.")
    : tk("Run the audit or press continue — print rules will be checked.");
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
        <View style={{ width: 38, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: `${tone}22` }}>
          <Ionicons name="shield-checkmark-outline" size={20} color={tone} />
        </View>
        <View style={{ flex: 1, minWidth: 150, gap: 2 }}>
          <Text style={{ color: tone, fontWeight: "800", fontSize: 15 }}>{heading}</Text>
          <Text style={{ color: C.sub, fontSize: 12 }}>{hint}</Text>
        </View>
        <OutlineButton label={tk("Run audit")} onPress={onRun} disabled={status === "running"} />
      </View>

      {status === "passed" ? (
        <View style={{ padding: 12, borderRadius: 10, backgroundColor: "rgba(52,211,153,0.12)" }}>
          <Text style={{ color: C.ok, fontWeight: "700" }}>{tk("✅ Audit passed successfully — your design is approved for printing")}</Text>
        </View>
      ) : null}
      {status === "failed" ? (
        <View style={{ padding: 12, borderRadius: 10, backgroundColor: "rgba(248,113,113,0.12)" }}>
          <Text style={{ color: C.bad, fontWeight: "700" }}>{`${tk("❌ Audit failed — fix the red issues first")} (${toLocaleDigits(badCount, culture)})`}</Text>
        </View>
      ) : null}

      {status === "empty" ? <Text style={{ color: C.sub }}>{tk("Prepare a design or text first, then audit.")}</Text> : null}
      {rules.map((rule) => (
        <View key={rule.code} style={{ padding: 12, borderRadius: 10, backgroundColor: C.panel2, gap: 4 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Ionicons name={rule.passed ? "checkmark-circle" : "close-circle"} size={18} color={rule.passed ? C.ok : C.bad} />
            <Text style={{ color: rule.passed ? C.ink : C.bad, fontWeight: "700", flex: 1 }}>{rule.title}</Text>
          </View>
          <Text style={{ color: C.sub, fontSize: 13 }}>{rule.message}</Text>
          {!rule.passed && rule.fixHint ? (
            <Pressable accessibilityRole="button" onPress={() => onFix(rule.code)} hitSlop={6}>
              <Text style={{ color: C.acc, fontWeight: "800" }}>{`${t("رفع", "Fix", "إصلاح", "Corregir")} · ${rule.fixHint}`}</Text>
            </Pressable>
          ) : null}
        </View>
      ))}

      <Text style={{ color: C.sub, fontSize: 12 }}>{`⚡ ${tk("Continue runs the audit automatically; red blocks the next step.")}`}</Text>
    </View>
  );
}
