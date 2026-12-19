import React, { useRef } from "react";
import { Animated, Platform, Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import type { BottomTabBarProps } from "expo-router/tabs";
import { COLORS, GRADIENT, SHADOW } from "../config/theme";
import { useUiFont } from "../ui/primitives";

type IconName = keyof typeof Ionicons.glyphMap;

/** The five tabs of the storefront: home, designs, the design studio (the orange capsule), orders, account. */
const ICONS: Record<string, { outline: IconName; solid: IconName }> = {
  index: { outline: "home-outline", solid: "home" },
  catalog: { outline: "grid-outline", solid: "grid" },
  orders: { outline: "receipt-outline", solid: "receipt" },
  account: { outline: "person-outline", solid: "person" },
};

const IDLE = "#a59b8f";

export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const font = useUiFont();
  const scale = useRef(new Animated.Value(1)).current;
  const native = Platform.OS !== "web";

  return (
    <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: COLORS.surface, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 10), ...SHADOW.tabbar }}>
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const label: string = descriptors[route.key]?.options?.title ?? route.name;
        const isCta = route.name === "studio";

        if (isCta) {
          return (
            <View key={route.key} style={{ flex: 1.25, alignItems: "center" }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ selected: focused }}
                onPressIn={() => Animated.spring(scale, { toValue: 0.94, useNativeDriver: native, speed: 60, bounciness: 0 }).start()}
                onPressOut={() => Animated.spring(scale, { toValue: 1, useNativeDriver: native, speed: 30, bounciness: 6 }).start()}
                onPress={() => {
                  const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
                  if (focused || event.defaultPrevented) return;
                  // Entering the studio from another tab starts a fresh wizard, like the B2C "Start designing" links
                  router.navigate("/studio?new=1");
                }}
                style={{ borderRadius: 24 }}
              >
                <Animated.View style={{ transform: [{ scale }] }}>
                  <View style={{ height: 48, paddingHorizontal: 20, borderRadius: 24, backgroundColor: COLORS.primary, overflow: "hidden", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, ...SHADOW.button }}>
                    <LinearGradient colors={GRADIENT.primary} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0 }} />
                    <Ionicons name="brush" size={20} color="#ffffff" />
                    <Text style={{ fontFamily: font, color: "#ffffff", fontSize: 14.5, fontWeight: "800" }} numberOfLines={1}>
                      {label}
                    </Text>
                  </View>
                </Animated.View>
              </Pressable>
            </View>
          );
        }

        const icon = ICONS[route.name] ?? { outline: "circle-outline" as IconName, solid: "circle" as IconName };
        const color = focused ? COLORS.text : IDLE;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: focused }}
            onPress={() => {
              const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              if (focused || event.defaultPrevented) return;
              navigateToTab(route.key);
            }}
            style={({ pressed }) => ({ flex: 1, height: 50, alignItems: "center", justifyContent: "center", gap: 2, opacity: pressed ? 0.65 : 1 })}
          >
            <View style={{ width: 52, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: focused ? COLORS.primarySoft : "transparent" }}>
              <Ionicons name={focused ? icon.solid : icon.outline} size={22} color={color} />
            </View>
            <Text style={{ fontFamily: font, fontSize: 10.5, fontWeight: focused ? "800" : "600", color }} numberOfLines={1}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
