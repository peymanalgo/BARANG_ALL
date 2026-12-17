import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextProps,
  TextStyle,
  View,
  ViewStyle,
} from "react-native";
import { Image, ImageContentFit, ImageStyle } from "expo-image";
import { SafeAreaView, SafeAreaViewProps } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router, useCanGoBack } from "expo-router";
import { COLORS, RADIUS } from "../config/theme";
import { useI18n } from "../i18n/I18nContext";
import { CultureCode } from "../i18n/types";
import { formatMoney } from "../utils/format";
import { mediaUrl } from "../api";
import { useDirectionalIcons, useSides } from "./rtl";

export function useUiFont(): string {
  const { isRtl } = useI18n();
  // On web the CSS family "BarangStore" switches between the Arabic and Latin subsets by unicode-range.
  return Platform.OS === "web" || isRtl ? "BarangStore" : "BarangStoreLatin";
}

type Variant = "h1" | "h2" | "h3" | "title" | "body" | "muted" | "caption" | "label";

const VARIANT: Record<Variant, { size: number; weight: TextStyle["fontWeight"]; color: string; lineHeight: number }> = {
  h1: { size: 27, weight: "800", color: COLORS.text, lineHeight: 38 },
  h2: { size: 20, weight: "700", color: COLORS.text, lineHeight: 29 },
  h3: { size: 17, weight: "700", color: COLORS.text, lineHeight: 25 },
  title: { size: 16, weight: "600", color: COLORS.text, lineHeight: 24 },
  body: { size: 15.5, weight: "400", color: COLORS.text, lineHeight: 25 },
  muted: { size: 14, weight: "400", color: COLORS.text2, lineHeight: 22 },
  caption: { size: 12.5, weight: "400", color: COLORS.muted, lineHeight: 18 },
  label: { size: 13, weight: "600", color: COLORS.text2, lineHeight: 18 },
};

export interface AppTextProps extends TextProps {
  variant?: Variant;
  color?: string;
  bold?: boolean;
  center?: boolean;
}

export function AppText({ variant = "body", color, bold, center, style, ...rest }: AppTextProps) {
  const font = useUiFont();
  const spec = VARIANT[variant];
  return (
    <Text
      {...rest}
      style={[
        { fontFamily: font, fontSize: spec.size, fontWeight: bold ? "700" : spec.weight, color: color ?? spec.color, lineHeight: spec.lineHeight },
        center && { textAlign: "center" },
        style,
      ]}
    />
  );
}

export function PageTitle({ children, subtitle }: { children: React.ReactNode; subtitle?: React.ReactNode }) {
  return (
    <View style={{ gap: 4, marginBottom: 16 }}>
      <AppText variant="h1">{children}</AppText>
      {subtitle ? <AppText variant="muted">{subtitle}</AppText> : null}
    </View>
  );
}

// ───────────── Buttons ─────────────
type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "dark";

const BUTTON: Record<ButtonVariant, { bg: string; fg: string; border: string }> = {
  primary: { bg: COLORS.primary, fg: "#ffffff", border: COLORS.primary },
  secondary: { bg: COLORS.surface, fg: COLORS.text, border: COLORS.border },
  ghost: { bg: "transparent", fg: COLORS.primaryDark, border: "transparent" },
  danger: { bg: COLORS.err, fg: "#ffffff", border: COLORS.err },
  dark: { bg: COLORS.panelDark, fg: COLORS.panelCream, border: COLORS.panelDark },
};

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  /** Icon placed after the label, for "Next →" style actions */
  trailingIcon?: keyof typeof Ionicons.glyphMap;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Button({ label, onPress, variant = "primary", loading, disabled, icon, trailingIcon, compact, style, testID }: ButtonProps) {
  const font = useUiFont();
  const spec = BUTTON[variant];
  const inactive = disabled || loading;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: compact ? 36 : 48,
          paddingHorizontal: compact ? 14 : 20,
          borderRadius: RADIUS.md,
          borderWidth: 1,
          borderColor: spec.border,
          backgroundColor: spec.bg,
          opacity: inactive ? 0.55 : pressed ? 0.82 : 1,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          alignSelf: "stretch",
        },
        compact && { alignSelf: "flex-start" },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={spec.fg} />
      ) : (
        icon ? <Ionicons name={icon} size={18} color={spec.fg} /> : null
      )}
      <Text style={{ fontFamily: font, color: spec.fg, fontSize: 15.5, fontWeight: "700" }}>{label}</Text>
      {loading ? null : trailingIcon ? <Ionicons name={trailingIcon} size={18} color={spec.fg} /> : null}
    </Pressable>
  );
}

// ───────────── Surfaces ─────────────
export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border, padding: 16 }, style]}>
      {children}
    </View>
  );
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: 1, backgroundColor: COLORS.border }, style]} />;
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  const font = useUiFont();
  return (
    <Pressable
      onPress={onPress}
      style={{
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: RADIUS.pill,
        backgroundColor: active ? COLORS.primary : COLORS.surface,
        borderWidth: 1,
        borderColor: active ? COLORS.primary : COLORS.border,
      }}
    >
      <Text style={{ fontFamily: font, fontSize: 13.5, fontWeight: "700", color: active ? "#ffffff" : COLORS.text }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Badge({ count }: { count: number }) {
  const font = useUiFont();
  const sides = useSides();
  if (!count) return null;
  return (
    <View
      style={{
        position: "absolute",
        top: -4,
        [sides.start]: -6,
        minWidth: 18,
        height: 18,
        paddingHorizontal: 5,
        borderRadius: 9,
        backgroundColor: COLORS.primary,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ fontFamily: font, color: "#ffffff", fontSize: 11, fontWeight: "700" }}>{count > 99 ? "99+" : count}</Text>
    </View>
  );
}

// ───────────── Feedback ─────────────
export function InlineAlert({ kind, message }: { kind: "ok" | "error" | "info"; message: string }) {
  const sides = useSides();
  if (!message) return null;
  const tone = kind === "ok" ? { bg: COLORS.okSoft, fg: COLORS.ok } : kind === "error" ? { bg: COLORS.errSoft, fg: COLORS.err } : { bg: COLORS.primarySoft, fg: COLORS.primaryDark };
  const accent = sides.start === "right" ? { borderRightWidth: 3, borderRightColor: tone.fg } : { borderLeftWidth: 3, borderLeftColor: tone.fg };
  return (
    <View style={{ backgroundColor: tone.bg, borderRadius: RADIUS.sm, padding: 12, ...accent }}>
      <AppText style={{ fontSize: 14 }}>{message}</AppText>
    </View>
  );
}

export function ScreenLoader({ label }: { label?: string }) {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 12 }}>
      <ActivityIndicator size="large" color={COLORS.primary} />
      {label ? <AppText variant="muted" center>{label}</AppText> : null}
    </View>
  );
}

export function EmptyState({ icon, title, hint, action }: { icon?: keyof typeof Ionicons.glyphMap; title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <View style={{ alignItems: "center", paddingVertical: 36, paddingHorizontal: 24, gap: 8 }}>
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: COLORS.surface2, alignItems: "center", justifyContent: "center" }}>
        <Ionicons name={icon ?? "cube-outline"} size={28} color={COLORS.muted} />
      </View>
      <AppText variant="title" center>{title}</AppText>
      {hint ? <AppText variant="muted" center>{hint}</AppText> : null}
      {action ? <View style={{ marginTop: 8 }}>{action}</View> : null}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => Promise<void> | void }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  return (
    <View style={{ alignItems: "center", paddingVertical: 32, paddingHorizontal: 24, gap: 10 }}>
      <Ionicons name="alert-circle-outline" size={40} color={COLORS.err} />
      <AppText variant="title" center>{t("خطا در دریافت اطلاعات", "Something went wrong", "تعذر جلب البيانات", "No se pudo cargar")}</AppText>
      <AppText variant="muted" center>{message}</AppText>
      {onRetry ? (
        <Button
          compact
          variant="secondary"
          loading={busy}
          label={t("تلاش دوباره", "Try again", "حاول مجدداً", "Reintentar")}
          onPress={async () => {
            setBusy(true);
            try {
              await onRetry();
            } finally {
              setBusy(false);
            }
          }}
        />
      ) : null}
    </View>
  );
}

export function Skeleton({ width = "100%", height = 16, radius = RADIUS.sm, style }: { width?: number | string; height?: number; radius?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ width: width as number, height, borderRadius: radius, backgroundColor: COLORS.surface2 }, style]} />;
}

/** Placeholder with the same footprint as a design card while a grid is loading. */
export function CardSkeleton() {
  return (
    <View style={{ flex: 1, minWidth: 150, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface, overflow: "hidden" }}>
      <View style={{ aspectRatio: 1, backgroundColor: COLORS.surface2 }} />
      <View style={{ padding: 12, gap: 8 }}>
        <Skeleton width="86%" height={14} />
        <Skeleton width="46%" height={12} />
      </View>
    </View>
  );
}

// ───────────── Layout ─────────────
export function Screen({ children, edges = ["top"], style }: { children: React.ReactNode; edges?: SafeAreaViewProps["edges"]; style?: StyleProp<ViewStyle> }) {
  return (
    <SafeAreaView edges={edges} style={[{ flex: 1, backgroundColor: COLORS.bg }, style]}>
      {children}
    </SafeAreaView>
  );
}

/** The scrolling part of a screen; put a fixed AppBar above it. */
export function ScrollBody({ children, contentStyle, keyboard = false }: { children: React.ReactNode; contentStyle?: StyleProp<ViewStyle>; keyboard?: boolean }) {
  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={[{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 40, flexGrow: 1 }, contentStyle]}
      keyboardShouldPersistTaps={keyboard ? "always" : "handled"}
      keyboardDismissMode="on-drag"
      alwaysBounceVertical={false}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );
}

export function AppBar({ title, right, back = true, dark = false }: { title: string; right?: React.ReactNode; back?: boolean; dark?: boolean }) {
  const icons = useDirectionalIcons();
  const fg = dark ? COLORS.panelCream : COLORS.text;
  const navigationCanGoBack = useCanGoBack();
  const canBack = back && navigationCanGoBack;
  return (
    <View style={{ minHeight: 52, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12 }}>
      {canBack ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          hitSlop={10}
          style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" }}
        >
          <Ionicons name={icons.back} size={24} color={fg} />
        </Pressable>
      ) : null}
      <View style={{ flex: 1 }}>
        <AppText variant="title" numberOfLines={1} color={fg}>{title}</AppText>
      </View>
      {right}
    </View>
  );
}

// ───────────── Forms ─────────────
export interface FieldProps extends Omit<TextInputProps, "style"> {
  label?: string;
  hint?: string;
  error?: string;
  style?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
}

export function Field({ label, hint, error, style, inputStyle, ...input }: FieldProps) {
  const font = useUiFont();
  const sides = useSides();
  return (
    <View style={[{ gap: 6 }, style]}>
      {label ? <AppText variant="label">{label}</AppText> : null}
      <TextInput
        placeholderTextColor={COLORS.muted}
        {...input}
        style={[
          {
            fontFamily: font,
            fontSize: 15.5,
            color: COLORS.text,
            backgroundColor: COLORS.surface,
            borderWidth: 1,
            borderColor: error ? COLORS.err : COLORS.border,
            borderRadius: RADIUS.md,
            paddingHorizontal: 14,
            paddingVertical: Platform.OS === "web" ? 10 : 12,
            minHeight: 48,
            ...sides.textAlignStart,
          },
          input.multiline && { minHeight: 96, paddingTop: 12, textAlignVertical: "top" },
          inputStyle,
        ]}
      />
      {error ? <AppText variant="caption" color={COLORS.err}>{error}</AppText> : hint ? <AppText variant="caption">{hint}</AppText> : null}
    </View>
  );
}

// ───────────── Media ─────────────
export function AppImage({ uri, style, contentFit = "cover", testID }: { uri?: string | null; style?: StyleProp<ImageStyle>; contentFit?: ImageContentFit; testID?: string }) {
  const source = mediaUrl(uri);
  if (!source) return <View style={[{ backgroundColor: COLORS.surface2 }, style as StyleProp<ViewStyle>]} />;
  return <Image testID={testID} source={{ uri: source }} style={style} contentFit={contentFit} recyclingKey={source} />;
}

export function Price({ amount, culture, currency, bold, style }: { amount: number | null | undefined; culture: CultureCode; currency?: string; bold?: boolean; style?: StyleProp<TextStyle> }) {
  return (
    <AppText variant={bold ? "title" : "body"} bold={bold} style={style}>
      {formatMoney(amount, culture, currency)}
    </AppText>
  );
}

// ───────────── Status chips ─────────────
const STATUS_COLOR: Record<string, string> = {
  submitted: COLORS.statusSubmitted,
  delivered: COLORS.statusDelivered,
  cancelled: COLORS.statusCancelled,
  shipped: COLORS.statusShipped,
  intransit: COLORS.statusInTransit,
  faileddelivery: COLORS.statusFailed,
  returned: COLORS.statusReturned,
  draft: COLORS.statusDraft,
};

export function StatusChip({ status, label }: { status: string; label: string }) {
  const font = useUiFont();
  const color = STATUS_COLOR[status.toLowerCase()] ?? COLORS.text2;
  return (
    <View style={{ alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.pill, backgroundColor: `${color}1f`, borderWidth: 1, borderColor: `${color}55` }}>
      <Text style={{ fontFamily: font, fontSize: 12.5, fontWeight: "700", color }}>{label}</Text>
    </View>
  );
}

// ───────────── Toast ─────────────
interface ToastApi {
  show: (message: string, kind?: "ok" | "error") => void;
}
const ToastContext = createContext<ToastApi>({ show: () => undefined });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<{ message: string; kind: "ok" | "error"; id: number } | null>(null);
  const show = useCallback((message: string, kind: "ok" | "error" = "ok") => {
    setToast({ message, kind, id: Date.now() });
  }, []);
  const value = useMemo(() => ({ show }), [show]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast ? <ToastView key={toast.id} message={toast.message} kind={toast.kind} onDone={() => setToast(null)} /> : null}
    </ToastContext.Provider>
  );
}

function ToastView({ message, kind, onDone }: { message: string; kind: "ok" | "error"; onDone: () => void }) {
  const font = useUiFont();
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  React.useEffect(() => {
    const timer = setTimeout(() => doneRef.current(), 3200);
    return () => clearTimeout(timer);
  }, []);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { justifyContent: "flex-start", alignItems: "center", paddingTop: 12, zIndex: 1000 }]}>
      <View
        style={{
          maxWidth: "92%",
          flexDirection: "row",
          gap: 8,
          alignItems: "center",
          backgroundColor: kind === "ok" ? COLORS.panelDark : COLORS.err,
          paddingHorizontal: 16,
          paddingVertical: 11,
          borderRadius: RADIUS.md,
          shadowColor: "#000",
          shadowOpacity: 0.2,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 4 },
          elevation: 8,
        }}
      >
        <Ionicons name={kind === "ok" ? "checkmark-circle" : "alert-circle"} size={18} color="#ffffff" />
        <Text style={{ fontFamily: font, color: "#ffffff", fontSize: 14, fontWeight: "600", flexShrink: 1 }}>{message}</Text>
      </View>
    </View>
  );
}

export function useToast(): ToastApi {
  return useContext(ToastContext);
}
