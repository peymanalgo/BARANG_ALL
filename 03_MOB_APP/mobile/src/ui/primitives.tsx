import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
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
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView, SafeAreaViewProps, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router, useCanGoBack } from "expo-router";
import { COLORS, GRADIENT, RADIUS, SHADOW, TINT, type TintName } from "../config/theme";
import { useI18n } from "../i18n/I18nContext";
import { CultureCode } from "../i18n/types";
import { formatMoney, toLocaleDigits } from "../utils/format";
import { mediaUrl } from "../api";
import { useDirectionalIcons, useSides } from "./rtl";

export type IconName = keyof typeof Ionicons.glyphMap;

export function useUiFont(): string {
  const { isRtl } = useI18n();
  // On web the CSS family "BarangStore" switches between the Arabic and Latin subsets by unicode-range.
  return Platform.OS === "web" || isRtl ? "BarangStore" : "BarangStoreLatin";
}

/** Space a centred dialog keeps free on every side of the window (the padding of the view that centres it). */
export const DIALOG_MARGIN = 20;

/**
 * Height the scrolling body of a centred dialog may take. The body is capped here rather than the card: a card that
 * only has a maximum height is sized by its content on Android, and the body inside it never learns to scroll.
 * `room` is the height of the view that centres the card (it shrinks above the keyboard), `chromeHeight` what the
 * dialog spends on its own title bar and footer.
 */
export function dialogBodyMax(room: number, chromeHeight = 0): number {
  return Math.max(140, Math.round((room - DIALOG_MARGIN * 2) * 0.88) - chromeHeight);
}

type Variant = "h1" | "h2" | "h3" | "title" | "body" | "muted" | "caption" | "label";

const VARIANT: Record<Variant, { size: number; weight: TextStyle["fontWeight"]; color: string; lineHeight: number }> = {
  h1: { size: 26, weight: "800", color: COLORS.text, lineHeight: 37 },
  h2: { size: 20, weight: "800", color: COLORS.text, lineHeight: 29 },
  h3: { size: 16.5, weight: "700", color: COLORS.text, lineHeight: 24 },
  title: { size: 15.5, weight: "700", color: COLORS.text, lineHeight: 23 },
  body: { size: 15, weight: "400", color: COLORS.text, lineHeight: 24 },
  muted: { size: 13.5, weight: "400", color: COLORS.text2, lineHeight: 22 },
  caption: { size: 12, weight: "400", color: COLORS.muted, lineHeight: 18 },
  label: { size: 12.5, weight: "700", color: COLORS.text2, lineHeight: 18 },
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

/** Title of a section with the "see all" pill beside it; a trailing arrow of the action label becomes the pill's chevron. */
export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const icons = useDirectionalIcons();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
      <AppText variant="h2" numberOfLines={1} style={{ flex: 1 }}>
        {title}
      </AppText>
      {action && onAction ? (
        <Pressable
          accessibilityRole="link"
          onPress={onAction}
          hitSlop={6}
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 4, height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: COLORS.primarySoft, opacity: pressed ? 0.7 : 1 })}
        >
          <AppText style={{ fontSize: 13, fontWeight: "800", color: COLORS.primaryDark }}>{action.replace(/\s*[←→]\s*$/, "")}</AppText>
          <Ionicons name={icons.next} size={15} color={COLORS.primaryDark} />
        </Pressable>
      ) : null}
    </View>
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

/** A control that gives slightly under the finger and springs back. */
function usePressScale(to = 0.965) {
  const scale = useRef(new Animated.Value(1)).current;
  const native = Platform.OS !== "web";
  return {
    scale,
    onPressIn: () => Animated.spring(scale, { toValue: to, useNativeDriver: native, speed: 60, bounciness: 0 }).start(),
    onPressOut: () => Animated.spring(scale, { toValue: 1, useNativeDriver: native, speed: 28, bounciness: 5 }).start(),
  };
}

/** Rounded square in a pastel tint with the icon of a menu row, a shortcut or an empty state in its colour. */
export function IconTile({ name, tint = "orange", size = 44, iconSize, color }: { name: IconName; tint?: TintName; size?: number; iconSize?: number; color?: string }) {
  const tone = TINT[tint];
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.34, backgroundColor: tone.soft, alignItems: "center", justifyContent: "center" }}>
      <Ionicons name={name} size={iconSize ?? Math.round(size * 0.5)} color={color ?? tone.strong} />
    </View>
  );
}

// ───────────── Buttons ─────────────
type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "dark";

const BUTTON: Record<ButtonVariant, { bg: string; fg: string; border: string }> = {
  primary: { bg: COLORS.primary, fg: "#ffffff", border: COLORS.primary },
  secondary: { bg: COLORS.surface, fg: COLORS.text, border: "transparent" },
  ghost: { bg: "transparent", fg: COLORS.primaryDark, border: "transparent" },
  danger: { bg: COLORS.err, fg: "#ffffff", border: COLORS.err },
  dark: { bg: COLORS.ink, fg: "#ffffff", border: COLORS.ink },
};

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  icon?: IconName;
  /** Icon placed after the label, for "Next →" style actions */
  trailingIcon?: IconName;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Button({ label, onPress, variant = "primary", loading, disabled, icon, trailingIcon, compact, style, testID }: ButtonProps) {
  const font = useUiFont();
  const spec = BUTTON[variant];
  const { scale, onPressIn, onPressOut } = usePressScale();
  const inactive = disabled || loading;
  const raised = !inactive && variant !== "ghost";
  const background = inactive
    ? variant === "ghost"
      ? "transparent"
      : COLORS.surface2
    : variant === "secondary"
      ? COLORS.surface
      : spec.bg;
  const ink = inactive ? COLORS.muted : spec.fg;
  return (
    // The scale animation lives on the wrapper: a plain Pressable would pass the animated value to the style as is
    <Animated.View style={[{ alignSelf: "stretch", transform: [{ scale }] }, compact && { alignSelf: "flex-start" }, style]}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: inactive, busy: loading }}
        disabled={inactive}
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        style={({ pressed }) => [
          {
            minHeight: compact ? 38 : 50,
            paddingHorizontal: compact ? 16 : 22,
            borderRadius: RADIUS.pill,
            backgroundColor: background,
            opacity: inactive ? 1 : pressed ? 0.88 : 1,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            alignSelf: "stretch",
            overflow: "hidden",
          },
          // The raised look is for the one main action of a screen; it eases off under the finger
          raised && variant === "primary" && SHADOW.button,
          raised && variant === "secondary" && SHADOW.card,
        ]}
      >
        {!inactive && (variant === "primary" || variant === "dark") ? (
          <LinearGradient colors={variant === "dark" ? GRADIENT.ink : GRADIENT.primary} start={{ x: 0.15, y: 0 }} end={{ x: 0.85, y: 1 }} style={StyleSheet.absoluteFill} />
        ) : null}
        {loading ? (
          <ActivityIndicator color={ink} />
        ) : icon ? (
          <Ionicons name={icon} size={19} color={ink} />
        ) : null}
        <Text style={{ fontFamily: font, color: ink, fontSize: compact ? 13.5 : 15.5, fontWeight: "700" }} numberOfLines={1}>
          {label}
        </Text>
        {loading ? null : trailingIcon ? <Ionicons name={trailingIcon} size={19} color={ink} /> : null}
      </Pressable>
    </Animated.View>
  );
}

// ───────────── Surfaces ─────────────
export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: 16, ...SHADOW.card }, style]}>{children}</View>;
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: 1, backgroundColor: COLORS.border }, style]} />;
}

/** Pill tag. Chosen one: dark with white text. Free one: white with a soft shadow, or a pastel tag with `tint`. */
export function Chip({ label, active, onPress, icon, tint }: { label: string; active?: boolean; onPress?: () => void; icon?: IconName; tint?: TintName }) {
  const font = useUiFont();
  const tag = !active && tint ? TINT[tint] : null;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityState={onPress ? { selected: !!active } : undefined}
      disabled={!onPress}
      style={({ pressed }) => ({
        alignSelf: "flex-start",
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: RADIUS.pill,
        backgroundColor: active ? COLORS.text : tag ? tag.soft : COLORS.surface,
        opacity: pressed ? 0.8 : 1,
        ...(!active && !tag && SHADOW.card),
      })}
    >
      {icon ? <Ionicons name={icon} size={15} color={active ? "#ffffff" : tag ? tag.text : COLORS.text2} /> : null}
      <Text style={{ fontFamily: font, fontSize: 13, fontWeight: "700", color: active ? "#ffffff" : tag ? tag.text : COLORS.text }}>{label}</Text>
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
  if (!message) return null;
  const tone = kind === "ok" ? { bg: COLORS.okSoft, fg: COLORS.ok, icon: "checkmark-circle" } : kind === "error" ? { bg: COLORS.errSoft, fg: COLORS.err, icon: "alert-circle" } : { bg: COLORS.primarySoft, fg: COLORS.primaryDark, icon: "information-circle" };
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8, backgroundColor: tone.bg, borderRadius: RADIUS.md, padding: 12 }}>
      <Ionicons name={tone.icon as IconName} size={18} color={tone.fg} style={{ marginTop: 2 }} />
      <AppText style={{ fontSize: 14, color: tone.fg, flex: 1, fontWeight: "600" }}>{message}</AppText>
    </View>
  );
}

/** Three dots in the brand colour that breathe in turn. */
export function DotsLoader({ color = COLORS.primary, size = 9 }: { color?: string; size?: number }) {
  const [dots] = useState(() => [new Animated.Value(0), new Animated.Value(0), new Animated.Value(0)]);
  React.useEffect(() => {
    const native = Platform.OS !== "web";
    const animations = dots.map((dot, index) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(index * 160),
          Animated.timing(dot, { toValue: 1, duration: 320, useNativeDriver: native }),
          Animated.timing(dot, { toValue: 0, duration: 320, useNativeDriver: native }),
          Animated.delay((dots.length - 1 - index) * 160),
        ])
      )
    );
    animations.forEach((animation) => animation.start());
    return () => animations.forEach((animation) => animation.stop());
  }, [dots]);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: size * 0.8 }}>
      {dots.map((dot, index) => (
        <Animated.View
          key={index}
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: color,
            opacity: dot.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }),
            transform: [{ scale: dot.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.15] }) }],
          }}
        />
      ))}
    </View>
  );
}

export function ScreenLoader({ label }: { label?: string }) {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 16 }}>
      <DotsLoader />
      {label ? <AppText variant="muted" center>{label}</AppText> : null}
    </View>
  );
}

export function EmptyState({ icon, tint, title, hint, action }: { icon?: IconName; tint?: TintName; title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <View style={{ alignItems: "center", paddingVertical: 40, paddingHorizontal: 24, gap: 8 }}>
      <View style={{ width: 92, height: 92, borderRadius: 46, backgroundColor: TINT[tint ?? "orange"].soft, alignItems: "center", justifyContent: "center", marginBottom: 6 }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center", ...SHADOW.card }}>
          <Ionicons name={icon ?? "cube-outline"} size={30} color={TINT[tint ?? "orange"].strong} />
        </View>
      </View>
      <AppText variant="h3" center>{title}</AppText>
      {hint ? <AppText variant="muted" center>{hint}</AppText> : null}
      {action ? <View style={{ marginTop: 10 }}>{action}</View> : null}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => Promise<void> | void }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  return (
    <EmptyState
      icon="alert-circle"
      tint="rose"
      title={t("خطا در دریافت اطلاعات", "Something went wrong", "تعذر جلب البيانات", "No se pudo cargar")}
      hint={message}
      action={
        onRetry ? (
          <Button
            compact
            variant="secondary"
            loading={busy}
            icon="refresh-outline"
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
        ) : null
      }
    />
  );
}

export function Skeleton({ width = "100%", height = 16, radius = RADIUS.sm, style }: { width?: number | string; height?: number; radius?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ width: width as number, height, borderRadius: radius, backgroundColor: COLORS.surface2 }, style]} />;
}

/** Placeholder with the same footprint as a design card while a grid is loading. */
export function CardSkeleton() {
  return (
    <View style={{ flex: 1, minWidth: 150, borderRadius: RADIUS.lg, backgroundColor: COLORS.surface, overflow: "hidden", ...SHADOW.card }}>
      <View style={{ aspectRatio: 1, backgroundColor: COLORS.surface2 }} />
      <View style={{ padding: 12, gap: 8 }}>
        <Skeleton width="86%" height={14} />
        <Skeleton width="46%" height={12} />
      </View>
    </View>
  );
}

// ───────────── Search ─────────────
/** Pill-shaped store search with a clear button while there is text and an orange ring while it is in use. `icon` is off when the round SearchButton already stands beside the field. */
export function SearchField({ value, onChangeText, onSubmit, placeholder, label, floating = false, autoFocus = false, icon = true }: { value: string; onChangeText: (text: string) => void; onSubmit?: () => void; placeholder?: string; label: string; floating?: boolean; autoFocus?: boolean; icon?: boolean }) {
  const font = useUiFont();
  const { tk } = useI18n();
  const [focused, setFocused] = useState(false);
  return (
    <View
      style={{
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        height: 54,
        paddingHorizontal: 16,
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.pill,
        borderWidth: focused ? 2 : 0,
        borderColor: COLORS.primary,
        ...(floating ? SHADOW.floating : SHADOW.card),
      }}
    >
      {icon ? <Ionicons name="search" size={21} color={focused ? COLORS.primary : COLORS.text2} /> : null}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmit}
        returnKeyType="search"
        placeholder={placeholder}
        placeholderTextColor={COLORS.muted}
        accessibilityLabel={label}
        autoFocus={autoFocus}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{ flex: 1, height: "100%", paddingVertical: 0, fontFamily: font, fontSize: 15, color: COLORS.text }}
      />
      {value.length > 0 ? (
        <Pressable accessibilityRole="button" accessibilityLabel={tk("Clear")} onPress={() => onChangeText("")} hitSlop={8} style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: COLORS.surface2, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="close" size={16} color={COLORS.text2} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** The round orange button that starts the search beside a SearchField. */
export function SearchButton({ onPress, label }: { onPress: () => void; label: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({ width: 54, height: 54, borderRadius: 27, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center", overflow: "hidden", opacity: pressed ? 0.85 : 1, ...SHADOW.button })}
    >
      <LinearGradient colors={GRADIENT.primary} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
      <Ionicons name="search" size={23} color="#ffffff" />
    </Pressable>
  );
}

/** Page switcher of a list: a round button on each side of the page counter, greyed out where there is no page. */
export function Pager({ page, totalPages, onPrevious, onNext, previousLabel, nextLabel, culture }: { page: number; totalPages: number; onPrevious: () => void; onNext: () => void; previousLabel: string; nextLabel: string; culture: CultureCode }) {
  const icons = useDirectionalIcons();
  const side = (name: IconName, label: string, enabled: boolean, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !enabled }}
      disabled={!enabled}
      onPress={onPress}
      style={({ pressed }) => ({ width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.surface, opacity: !enabled ? 0.35 : pressed ? 0.7 : 1, ...SHADOW.card })}
    >
      <Ionicons name={name} size={21} color={COLORS.text} />
    </Pressable>
  );
  if (totalPages <= 1) return null;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 14, paddingTop: 8 }}>
      {side(icons.previous, previousLabel, page > 1, onPrevious)}
      <View style={{ height: 38, minWidth: 64, paddingHorizontal: 16, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.surface, ...SHADOW.card }}>
        <AppText bold>{`${toLocaleDigits(page, culture)} / ${toLocaleDigits(totalPages, culture)}`}</AppText>
      </View>
      {side(icons.next, nextLabel, page < totalPages, onNext)}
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
    <View style={{ minHeight: 56, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 6 }}>
      {canBack ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          hitSlop={6}
          style={({ pressed }) => ({ width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: dark ? "rgba(255,255,255,0.1)" : COLORS.surface, opacity: pressed ? 0.7 : 1, ...(!dark && SHADOW.card) })}
        >
          <Ionicons name={icons.back} size={22} color={fg} />
        </Pressable>
      ) : null}
      <View style={{ flex: 1 }}>
        <AppText variant="h3" numberOfLines={1} color={fg}>{title}</AppText>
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
  /** Icon inside the field, before the text. */
  icon?: IconName;
}

export function Field({ label, hint, error, style, inputStyle, icon, onFocus, onBlur, ...input }: FieldProps) {
  const font = useUiFont();
  const sides = useSides();
  const [focused, setFocused] = useState(false);
  return (
    <View style={[{ gap: 6 }, style]}>
      {label ? <AppText variant="label">{label}</AppText> : null}
      <View
        style={{
          flexDirection: "row",
          alignItems: icon ? "center" : "stretch",
          gap: 8,
          minHeight: 50,
          backgroundColor: COLORS.field,
          borderWidth: 1.5,
          borderColor: error ? COLORS.err : focused ? COLORS.primary : "transparent",
          borderRadius: RADIUS.md,
          paddingHorizontal: 14,
          overflow: "hidden",
        }}
      >
        {icon ? <Ionicons name={icon} size={19} color={error ? COLORS.err : COLORS.text2} /> : null}
        <TextInput
          placeholderTextColor={COLORS.muted}
          {...input}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[
            {
              flex: 1,
              fontFamily: font,
              fontSize: 15.5,
              color: COLORS.text,
              paddingVertical: Platform.OS === "web" ? 11 : 13,
              ...sides.textAlignStart,
            },
            input.multiline && { minHeight: 96, paddingTop: 12, textAlignVertical: "top" },
            inputStyle,
          ]}
        />
      </View>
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
    <View style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.pill, backgroundColor: `${color}1a`, borderWidth: 1, borderColor: `${color}40` }}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} />
      <Text style={{ fontFamily: font, fontSize: 12, fontWeight: "700", color }}>{label}</Text>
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
  const insets = useSafeAreaInsets();
  const sides = useSides();
  const progress = useRef(new Animated.Value(0)).current;
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  React.useEffect(() => {
    const timer = setTimeout(() => doneRef.current(), 3200);
    Animated.timing(progress, { toValue: 1, duration: 260, useNativeDriver: Platform.OS !== "web" }).start();
    return () => clearTimeout(timer);
  }, [progress]);
  const tint = kind === "ok" ? COLORS.ok : COLORS.err;
  return (
    // Below the status bar: the overlay covers the whole screen, cut-outs included
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { justifyContent: "flex-start", alignItems: "center", paddingTop: insets.top + 10, zIndex: 1000 }]}>
      <Animated.View
        style={{
          maxWidth: "92%",
          transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [-14, 0] }) }, { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }],
          opacity: progress,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            gap: 9,
            alignItems: "center",
            backgroundColor: COLORS.ink,
            paddingVertical: 7,
            borderRadius: RADIUS.pill,
            ...sides.paddingStart(7),
            ...sides.paddingEnd(16),
            shadowColor: "#000000",
            shadowOpacity: 0.26,
            shadowRadius: 14,
            shadowOffset: { width: 0, height: 6 },
            elevation: 10,
          }}
        >
          <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: tint, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name={kind === "ok" ? "checkmark" : "close"} size={17} color="#ffffff" />
          </View>
          <Text style={{ fontFamily: font, color: "#ffffff", fontSize: 14, fontWeight: "600", flexShrink: 1 }}>{message}</Text>
        </View>
      </Animated.View>
    </View>
  );
}

export function useToast(): ToastApi {
  return useContext(ToastContext);
}
