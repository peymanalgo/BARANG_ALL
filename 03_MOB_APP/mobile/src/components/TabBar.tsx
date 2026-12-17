import React from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import type { BottomTabBarProps } from "expo-router/tabs";
import { COLORS } from "../config/theme";
import { useUiFont } from "../ui/primitives";

type IconName = keyof typeof Ionicons.glyphMap;

/** The five tabs of the B2C mobile layout: home, designs, design (raised centre button), orders, account. */
const ICONS: Record<string, { outline: IconName; solid: IconName }> = {
  index: { outline: "home-outline", solid: "home" },
  catalog: { outline: "grid-outline", solid: "grid" },
  studio: { outline: "brush-outline", solid: "brush" },
  orders: { outline: "receipt-outline", solid: "receipt" },
  account: { outline: "person-outline", solid: "person" },
};

export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const font = useUiFont();

  return (
    <View
      style={{
        flexDirection: "row",
        backgroundColor: COLORS.surface,
        borderTopWidth: 1,
        borderTopColor: COLORS.border,
        paddingTop: 6,
        paddingBottom: Math.max(insets.bottom, 8),
      }}
    >
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const icon = ICONS[route.name] ?? { outline: "circle-outline" as IconName, solid: "circle" as IconName };
        const label: string = descriptors[route.key]?.options?.title ?? route.name;
        const color = focused ? COLORS.primary : COLORS.muted;
        const isCta = route.name === "studio";

        return (
          <Pressable
            key={route.key}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: focused }}
            onPress={() => {
              const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              if (focused || event.defaultPrevented) return;
              // Entering the studio from another tab starts a fresh wizard, like the B2C "Start designing" links
              if (isCta) router.navigate("/studio?new=1");
              else navigateToTab(route.key);
            }}
            style={({ pressed }) => ({ flex: 1, alignItems: "center", justifyContent: "center", gap: 3, opacity: pressed ? 0.7 : 1 })}
          >
            {isCta ? (
              <View
                style={{
                  marginTop: -26,
                  width: 54,
                  height: 54,
                  borderRadius: 27,
                  backgroundColor: COLORS.primary,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 4,
                  borderColor: COLORS.surface,
                }}
              >
                <Ionicons name="brush" size={24} color="#ffffff" />
              </View>
            ) : (
              <Ionicons name={focused ? icon.solid : icon.outline} size={22} color={color} />
            )}
            <Text style={{ fontFamily: font, fontSize: 11, fontWeight: focused ? "700" : "500", color }} numberOfLines={1}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
