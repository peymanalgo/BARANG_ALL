import React, { useEffect, useState } from "react";
import { Platform, Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../config/theme";
import { useI18n } from "../i18n/I18nContext";
import { AppText } from "../ui/primitives";

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DONE_KEY = "peyrang-install-done";
const IOS_HINT_KEY = "peyrang-ios-hint";

/**
 * Web build only (B2C store.js): the "Install" button offered by the browser, and on iOS Safari — which
 * has no such prompt — a one-time hint. Native installs are the app stores, so nothing renders there.
 */
export function PwaInstall() {
  const { t } = useI18n();
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [iosHint, setIosHint] = useState(false);

  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const nav = navigator as Navigator & { standalone?: boolean };
    if (window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true) return;

    const onPrompt = (event: Event) => {
      if (localStorage.getItem(DONE_KEY) === "1") return;
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    };
    const onInstalled = () => {
      localStorage.setItem(DONE_KEY, "1");
      setPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);

    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const dismiss = () => {
      setIosHint(false);
      localStorage.setItem(IOS_HINT_KEY, "1");
    };
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (isIos && !localStorage.getItem(IOS_HINT_KEY)) {
      setIosHint(true);
      timer = setTimeout(dismiss, 15000);
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      if (timer) clearTimeout(timer);
    };
  }, []);

  if (Platform.OS !== "web") return null;

  if (iosHint) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          setIosHint(false);
          localStorage.setItem(IOS_HINT_KEY, "1");
        }}
        style={{ position: "absolute", top: 72, left: 16, right: 16, padding: 12, borderRadius: 12, backgroundColor: "#1f2937", zIndex: 880 }}
      >
        <AppText color="#ffffff" style={{ fontSize: 13.5 }}>
          {t(
            "برای نصب اپ، در سافاری دکمه Share و سپس «Add to Home Screen» را بزنید.",
            "To install, tap the Share button in Safari, then “Add to Home Screen”.",
            "للتثبيت، اضغط زر المشاركة في سفاري ثم «أضف إلى الشاشة الرئيسية».",
            "Para instalar, toca el botón Compartir en Safari y luego «Añadir a pantalla de inicio»."
          )}
        </AppText>
      </Pressable>
    );
  }

  if (!prompt) return null;

  return (
    <View style={{ position: "absolute", bottom: 84, left: 0, right: 0, alignItems: "center", zIndex: 880, pointerEvents: "box-none" }}>
      <Pressable
        accessibilityRole="button"
        onPress={() => void (async () => {
          await prompt.prompt();
          await prompt.userChoice;
          setPrompt(null);
        })()}
        style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, paddingVertical: 11, borderRadius: 999, backgroundColor: COLORS.primary, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 6 }}
      >
        <Ionicons name="download-outline" size={18} color="#ffffff" />
        <AppText bold color="#ffffff">
          {t("نصب اپلیکیشن پی‌رنگ", "Install the Peyrang app", "ثبّت تطبيق پی‌رنگ", "Instalar la app de Peyrang")}
        </AppText>
      </Pressable>
    </View>
  );
}
