import React from "react";
import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, SHADOW, type TintName } from "@/config/theme";
import { AppText, IconTile, SectionHeader, type IconName } from "@/ui/primitives";
import { useDirectionalIcons } from "@/ui/rtl";

/** Card heading with the "All →" style action of the B2C dashboard. */
export function SectionHead({ title, actionLabel, onAction }: { title: string; actionLabel?: string; onAction?: () => void }) {
  return <SectionHeader title={title} action={actionLabel} onAction={onAction} />;
}

/** Four-dot progress of a mini order: placed, in production, shipped, delivered. */
export function MiniTimeline({ step, labels }: { step: number; labels: string[] }) {
  return (
    <View style={{ flexDirection: "row", marginTop: 10, gap: 4 }}>
      {labels.map((label, index) => {
        const done = index + 1 <= step;
        const current = index + 1 === step;
        return (
          <View key={label} style={{ flex: 1, alignItems: "center", gap: 5 }}>
            <View style={{ width: current ? 12 : 9, height: current ? 12 : 9, borderRadius: 6, backgroundColor: done ? COLORS.primary : COLORS.border, borderWidth: current ? 2 : 0, borderColor: COLORS.primarySoft }} />
            <AppText variant="caption" color={done ? COLORS.text : COLORS.muted} center numberOfLines={1} style={{ fontSize: 10.5 }}>
              {label}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

/** Full-width link tile with a pastel icon, a bold title and a short caption. */
export function QuickLink({ icon, tint = "orange", title, caption, onPress }: { icon?: IconName; tint?: TintName; title: string; caption: string; onPress: () => void }) {
  const icons = useDirectionalIcons();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: 20,
        backgroundColor: COLORS.surface,
        opacity: pressed ? 0.8 : 1,
        ...SHADOW.card,
      })}
    >
      {icon ? <IconTile name={icon} tint={tint} size={44} iconSize={22} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <AppText style={{ fontSize: 15, fontWeight: "700" }}>{title}</AppText>
        <AppText variant="caption" style={{ lineHeight: 17 }}>{caption}</AppText>
      </View>
      <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: COLORS.surface2, alignItems: "center", justifyContent: "center" }}>
        <Ionicons name={icons.next} size={16} color={COLORS.text2} />
      </View>
    </Pressable>
  );
}
