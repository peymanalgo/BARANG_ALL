import React from "react";
import { View } from "react-native";
import { COLORS } from "@/config/theme";
import type { CultureCode } from "@/i18n/types";
import { AppText, StatusChip } from "@/ui/primitives";
import { toLocaleDigits } from "@/utils/format";

export function StatusPill({ status, label }: { status: string; label: string }) {
  return <StatusChip status={status.toLowerCase()} label={label} />;
}

/** Small outlined label used for print positions, sizes and units on the order page. */
export function Tag({ text }: { text: string }) {
  return (
    <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface2, alignSelf: "flex-start" }}>
      <AppText variant="caption">{text}</AppText>
    </View>
  );
}

export function AmountRow({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
      <AppText variant={bold ? "title" : "muted"}>{label}</AppText>
      <AppText bold={bold} color={bold ? COLORS.primaryDark : COLORS.text}>{value}</AppText>
    </View>
  );
}

/** Four-step progress of the B2C order page: placed, in production, shipped, delivered. */
export function Stepper({ stage, labels, culture }: { stage: number; labels: string[]; culture: CultureCode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
      {labels.map((label, index) => {
        const step = index + 1;
        const done = stage >= step;
        const isNext = !done && stage + 1 === step;
        const tint = done ? COLORS.primary : isNext ? COLORS.primaryDark : COLORS.muted;
        return (
          <View key={label} style={{ flex: 1, alignItems: "center", gap: 6 }}>
            {index > 0 ? <View style={{ position: "absolute", top: 13, [culture === "fa" || culture === "ar" ? "right" : "left"]: 0, width: "50%", height: 2, backgroundColor: done ? COLORS.primary : COLORS.border }} /> : null}
            <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: tint, backgroundColor: done ? COLORS.primary : COLORS.surface, zIndex: 1 }}>
              <AppText style={{ fontSize: 12.5, fontWeight: "800", color: done ? "#ffffff" : tint }}>
                {stage > step ? "✓" : toLocaleDigits(step, culture)}
              </AppText>
            </View>
            <AppText variant="caption" bold={done || isNext} color={done || isNext ? COLORS.primaryDark : COLORS.muted} center numberOfLines={2}>
              {label}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}
