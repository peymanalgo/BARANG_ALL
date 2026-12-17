import React from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { AppText } from "../ui/primitives";
import { useDirectionalIcons } from "../ui/rtl";

/** "Home › Catalog › …" line of the B2C inner pages; every item but the last is a link. */
export function Breadcrumbs({ items }: { items: { label: string; onPress?: () => void }[] }) {
  const icons = useDirectionalIcons();
  return (
    <View accessibilityRole="summary" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 4 }}>
      {items.map((item, index) => (
        <React.Fragment key={`${item.label}-${index}`}>
          {index > 0 ? <Ionicons name={icons.forward} size={13} color="#9a948c" /> : null}
          {item.onPress ? (
            <AppText variant="caption" color="#2563eb" style={{ textDecorationLine: "underline" }} onPress={item.onPress}>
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
