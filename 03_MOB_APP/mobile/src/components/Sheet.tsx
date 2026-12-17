import React from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { COLORS, RADIUS } from "../config/theme";
import { useI18n } from "../i18n/I18nContext";
import { AppText } from "../ui/primitives";

/** Bottom sheet used for language selection and the store menu. `footer` stays visible below the scrolling rows. */
export function Sheet({ visible, onClose, title, footer, children }: { visible: boolean; onClose: () => void; title?: string; footer?: React.ReactNode; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const { tk } = useI18n();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(25,21,18,0.45)" }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={tk("Close")} />
        <View
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            maxHeight: "84%",
            backgroundColor: COLORS.surface,
            borderTopLeftRadius: 22,
            borderTopRightRadius: 22,
            paddingHorizontal: 16,
            paddingTop: 10,
            paddingBottom: insets.bottom + 16,
          }}
        >
          <View style={{ alignSelf: "center", width: 44, height: 4, borderRadius: 2, backgroundColor: COLORS.border, marginBottom: 12 }} />
          {title ? <AppText variant="h3" style={{ marginBottom: 12 }}>{title}</AppText> : null}
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 4 }}>
            {children}
          </ScrollView>
          {footer ? <View style={{ paddingTop: 12 }}>{footer}</View> : null}
        </View>
      </View>
    </Modal>
  );
}

export function SheetRow({ icon, label, selected, onPress, trailing }: { icon?: React.ReactNode; label: string; selected?: boolean; onPress: () => void; trailing?: React.ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        minHeight: 48,
        paddingHorizontal: 12,
        borderRadius: RADIUS.md,
        backgroundColor: selected ? COLORS.primarySoft : pressed ? COLORS.surface2 : "transparent",
      })}
    >
      {icon}
      <AppText style={{ flex: 1, fontWeight: selected ? "700" : "400" }} color={selected ? COLORS.primaryDark : COLORS.text}>
        {label}
      </AppText>
      {trailing}
    </Pressable>
  );
}
