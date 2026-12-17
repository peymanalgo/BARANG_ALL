import React from "react";
import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, RADIUS } from "@/config/theme";
import { AppText } from "@/ui/primitives";
import { useDirectionalIcons } from "@/ui/rtl";

/** Card heading with the "All →" style action of the B2C dashboard. */
export function SectionHead({ title, actionLabel, onAction }: { title: string; actionLabel?: string; onAction?: () => void }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
      <AppText variant="h3" style={{ flex: 1 }}>
        {title}
      </AppText>
      {actionLabel && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={8}>
          <AppText variant="label" color={COLORS.primaryDark}>
            {actionLabel}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Four-dot progress of a mini order: placed, in production, shipped, delivered. */
export function MiniTimeline({ step, labels }: { step: number; labels: string[] }) {
  return (
    <View style={{ flexDirection: "row", marginTop: 8 }}>
      {labels.map((label, index) => {
        const done = index + 1 <= step;
        return (
          <View key={label} style={{ flex: 1, alignItems: "center", gap: 4 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: done ? COLORS.primary : COLORS.border }} />
            <AppText variant="caption" color={done ? COLORS.primaryDark : COLORS.muted} center numberOfLines={1}>
              {label}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

/** Full-width link tile with a bold title and a short caption. */
export function QuickLink({ title, caption, accent, onPress }: { title: string; caption: string; accent?: boolean; onPress: () => void }) {
  const icons = useDirectionalIcons();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 14,
        borderRadius: RADIUS.lg,
        borderWidth: 1,
        borderColor: accent ? COLORS.primary : COLORS.border,
        backgroundColor: pressed ? COLORS.surface2 : accent ? COLORS.primarySoft : COLORS.surface,
      })}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="title">{title}</AppText>
        <AppText variant="caption">{caption}</AppText>
      </View>
      <Ionicons name={icons.next} size={18} color={COLORS.muted} />
    </Pressable>
  );
}
