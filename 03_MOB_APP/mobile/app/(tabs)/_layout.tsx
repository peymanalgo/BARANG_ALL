import { Tabs } from "expo-router";
import type { BottomTabBarProps } from "expo-router/tabs";
import { TabBar } from "../../src/components/TabBar";
import { useI18n } from "../../src/i18n/I18nContext";

export default function TabsLayout() {
  const { tk } = useI18n();
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props: BottomTabBarProps) => <TabBar {...props} />}
    >
      <Tabs.Screen name="index" options={{ title: tk("Home") }} />
      <Tabs.Screen name="catalog" options={{ title: tk("Designs") }} />
      <Tabs.Screen name="studio" options={{ title: tk("Design") }} />
      <Tabs.Screen name="orders" options={{ title: tk("Orders") }} />
      <Tabs.Screen name="account" options={{ title: tk("Account") }} />
    </Tabs>
  );
}
