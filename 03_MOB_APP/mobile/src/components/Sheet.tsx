import React, { useEffect, useRef, useState } from "react";
import { Animated, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS, RADIUS } from "../config/theme";
import { useI18n } from "../i18n/I18nContext";
import { AppText, DIALOG_MARGIN, dialogBodyMax, IconTile, type IconName } from "../ui/primitives";
import type { TintName } from "../config/theme";

const SPRING = { friction: 8, tension: 70 };

/**
 * Centred dialog used for the store menu, the language list, confirmations and short forms: title bar with a close
 * button, the content, and `footer` (the actions) that stays visible below the scrolling content.
 * It opens in the middle of the screen, also above the keyboard, and never grows past 88% of the room.
 */
export function Sheet({ visible, onClose, title, footer, children }: { visible: boolean; onClose: () => void; title?: string; footer?: React.ReactNode; children: React.ReactNode }) {
  const { tk } = useI18n();
  const scale = useRef(new Animated.Value(1)).current;
  const { height: windowHeight } = useWindowDimensions();
  // The height the centring view has left above the keyboard; the whole window until it has been laid out
  const [room, setRoom] = useState(windowHeight);
  const [titleHeight, setTitleHeight] = useState(0);
  const [footerHeight, setFooterHeight] = useState(0);
  const bodyMax = dialogBodyMax(room, titleHeight + footerHeight);
  // The body gets the lesser of its content and the cap as an exact height: with only a maximum, Android measures
  // the content no taller than the body and the body then has nothing to scroll
  const [contentHeight, setContentHeight] = useState(0);
  useEffect(() => {
    if (!visible) return;
    // The dialog grows into place under the fade of the window
    scale.setValue(0.9);
    Animated.spring(scale, { toValue: 1, useNativeDriver: Platform.OS !== "web", ...SPRING }).start();
  }, [visible, scale]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={StyleSheet.absoluteFill}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(28,23,19,0.52)" }]} onPress={onClose} accessibilityLabel={tk("Close")} />
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <View onLayout={(event) => setRoom(event.nativeEvent.layout.height)} style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: DIALOG_MARGIN }}>
            {/* Android does not clip a raised child inside a rounded edge, so the shadow sits on the outer view and the clip on the inner one */}
            <Animated.View style={{ width: "100%", maxWidth: 440, transform: [{ scale }], shadowColor: "#1c1208", shadowOpacity: 0.3, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 24 }}>
              <View style={{ borderRadius: 26, overflow: "hidden", backgroundColor: COLORS.surface }}>
                {title ? (
                  <View onLayout={(event) => setTitleHeight(event.nativeEvent.layout.height)} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 18, paddingHorizontal: 20, paddingBottom: 10 }}>
                    <AppText variant="h2" numberOfLines={2} style={{ flex: 1 }}>{title}</AppText>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={tk("Close")}
                      onPress={onClose}
                      hitSlop={8}
                      style={({ pressed }) => ({ width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: COLORS.surface2, opacity: pressed ? 0.6 : 1 })}
                    >
                      <Ionicons name="close" size={19} color={COLORS.text} />
                    </Pressable>
                  </View>
                ) : null}
                <ScrollView
                  showsVerticalScrollIndicator={contentHeight > bodyMax}
                  onContentSizeChange={(_, height) => setContentHeight(height)}
                  style={contentHeight > 0 ? { height: Math.min(contentHeight, bodyMax) } : { maxHeight: bodyMax }}
                  contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 8, paddingTop: title ? 0 : 18 }}
                >
                  {children}
                </ScrollView>
                {footer ? (
                  <View onLayout={(event) => setFooterHeight(event.nativeEvent.layout.height)} style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 16 }}>
                    {footer}
                  </View>
                ) : null}
              </View>
            </Animated.View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

/** Icon in a pastel tile at the start of a dialog row. */
export function RowIcon({ name, tint = "slate" }: { name: IconName; tint?: TintName }) {
  return <IconTile name={name} tint={tint} size={38} iconSize={19} />;
}

export function SheetRow({ icon, label, sublabel, selected, onPress, trailing, danger }: { icon?: React.ReactNode; label: string; sublabel?: string; selected?: boolean; onPress: () => void; trailing?: React.ReactNode; danger?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        minHeight: 52,
        paddingHorizontal: 8,
        paddingVertical: 8,
        borderRadius: RADIUS.md,
        backgroundColor: selected ? COLORS.primarySoft : pressed ? COLORS.surface2 : "transparent",
      })}
    >
      {icon}
      <View style={{ flex: 1 }}>
        <AppText style={{ fontWeight: selected ? "700" : "500", color: danger ? COLORS.err : COLORS.text }} numberOfLines={2}>
          {label}
        </AppText>
        {sublabel ? <AppText variant="caption" numberOfLines={1}>{sublabel}</AppText> : null}
      </View>
      {trailing}
    </Pressable>
  );
}

/** Small caption above a group of dialog rows. */
export function RowGroupTitle({ label }: { label: string }) {
  return <AppText variant="caption" bold style={{ paddingTop: 14, paddingBottom: 4, paddingHorizontal: 8 }}>{label}</AppText>;
}
