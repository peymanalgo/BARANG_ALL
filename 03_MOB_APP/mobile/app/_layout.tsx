import { useEffect } from "react";
import { Stack, usePathname } from "expo-router";
import type { ErrorBoundaryProps } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Platform, View } from "react-native";
import { COLORS } from "../src/config/theme";
import { useAppFonts } from "../src/config/fontAssets";
import { I18nProvider } from "../src/i18n/I18nContext";
import { AuthProvider } from "../src/state/AuthContext";
import { FavoritesProvider } from "../src/state/FavoritesContext";
import { FeaturesProvider } from "../src/state/FeaturesContext";
import { SiteProvider } from "../src/state/SiteContext";
import { CartProvider } from "../src/state/CartContext";
import { ToastProvider } from "../src/ui/primitives";
import { AiAssistant } from "../src/components/AiAssistant";
import { FatalErrorScreen } from "../src/components/FatalErrorScreen";
import { PwaInstall } from "../src/components/PwaInstall";

/** A screen that threw while rendering. It is mounted outside the providers below, so it brings its own translations. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  // The screen is replaced, so this is the only place the cause reaches the console
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <I18nProvider>
      <FatalErrorScreen onRetry={retry} />
    </I18nProvider>
  );
}

/** The studio is the one dark screen; its status bar needs light icons. */
function StatusBarStyle() {
  const pathname = usePathname();
  return <StatusBar style={pathname === "/studio" ? "light" : "dark"} />;
}

export default function RootLayout() {
  const fontsReady = useAppFonts();
  const booting = Platform.OS !== "web" && !fontsReady;

  return (
    <I18nProvider>
      <AuthProvider>
        <FavoritesProvider>
          <FeaturesProvider>
            <SiteProvider>
              <CartProvider>
                <ToastProvider>
                  {booting ? (
                    <View style={{ flex: 1, backgroundColor: COLORS.bg }} />
                  ) : (
                    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
                      <Stack
                        screenOptions={{
                          headerShown: false,
                          contentStyle: { backgroundColor: COLORS.bg },
                        }}
                      />
                      <StatusBarStyle />
                      <AiAssistant />
                      <PwaInstall />
                    </View>
                  )}
                </ToastProvider>
              </CartProvider>
            </SiteProvider>
          </FeaturesProvider>
        </FavoritesProvider>
      </AuthProvider>
    </I18nProvider>
  );
}
