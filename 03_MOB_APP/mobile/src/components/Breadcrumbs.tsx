import React from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../config/theme";
import { AppText } from "../ui/primitives";
import { useDirectionalIcons } from "../ui/rtl";

/** "Home › Catalog › …" line of the B2C inner pages; every item but the last is a link. */
export function Breadcrumbs({ items }: { items: { label: string; onPress?: () => void }[] }) {
  const icons = useDirectionalIcons();
  return (
    <View accessibilityRole="summary" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 4 }}>
      {items.map((item, index) => (
        <React.Fragment key={`${item.label}-${index}`}>
          {index > 0 ? <Ionicons name={icons.forward} size={13} color={COLORS.muted} /> : null}
          {item.onPress ? (
            <AppText variant="caption" bold color={COLORS.primaryDark} onPress={item.onPress}>
              {item.label}
            </AppText>
          ) : (
            <AppText variant="caption">{item.label}</AppText>
          )}
        </React.Fragment>
      ))}
    </View>
  );
}
