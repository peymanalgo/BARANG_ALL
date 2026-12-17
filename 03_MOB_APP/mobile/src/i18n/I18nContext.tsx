import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { I18nManager, Platform } from "react-native";
import * as Updates from "expo-updates";
import { appStorageGet, appStorageSet } from "../utils/storage";
import { CultureCode, CULTURES, getBrandName, getMascotName, isRtlCulture } from "./types";
import { translateInline, translateKey } from "./translations";
import { mapProblemCodeToMessage } from "./errorMessages";

const CULTURE_STORAGE_KEY = "barang.mobile.culture";

interface I18nContextValue {
  culture: CultureCode;
  isRtl: boolean;
  dir: "rtl" | "ltr";
  brandName: string;
  mascotName: string;
  /** False only on native while the saved culture is being restored. */
  ready: boolean;
  setCulture: (next: CultureCode) => Promise<void>;
  t: (fa: string, en: string, ar?: string, es?: string) => string;
  tk: (enKey: string, faFallback?: string) => string;
  mapError: (code?: string | null, status?: number, fallback?: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function isCulture(value: string | null): value is CultureCode {
  return !!value && CULTURES.some((c) => c.code === value);
}

function initialCulture(): CultureCode | null {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    const saved = window.localStorage.getItem(CULTURE_STORAGE_KEY);
    return isCulture(saved) ? saved : "fa";
  }
  return null; // secure/async storage is asynchronous on native
}

/**
 * react-native-web compiles logical style props to fixed physical sides and its I18nManager is a
 * no-op, so on web direction comes from <html dir>. On native it comes from I18nManager, which must
 * be set before the first layout.
 */
function applyNativeDirection(rtl: boolean) {
  I18nManager.allowRTL(true);
  if (I18nManager.isRTL !== rtl) I18nManager.forceRTL(rtl);
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [culture, setCultureState] = useState<CultureCode | null>(initialCulture);

  useEffect(() => {
    if (culture) return;
    let cancelled = false;
    (async () => {
      const saved = await appStorageGet(CULTURE_STORAGE_KEY);
      if (cancelled) return;
      const next: CultureCode = isCulture(saved) ? saved : "fa";
      applyNativeDirection(isRtlCulture(next));
      setCultureState(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [culture]);

  const setCulture = useCallback(async (next: CultureCode) => {
    await appStorageSet(CULTURE_STORAGE_KEY, next);
    if (Platform.OS === "web") {
      setCultureState(next);
      return;
    }
    const rtlChanged = isRtlCulture(next) !== isRtlCulture((culture ?? "fa") as CultureCode);
    applyNativeDirection(isRtlCulture(next));
    if (rtlChanged) {
      // Layout direction is read once per root layout, so a direction change needs a reload
      await Updates.reloadAsync();
      return;
    }
    setCultureState(next);
  }, [culture]);

  const active: CultureCode = culture ?? "fa";
  const ready = culture !== null;

  const value = useMemo<I18nContextValue>(() => {
    const rtl = isRtlCulture(active);
    const t = (fa: string, en: string, ar?: string, es?: string) => translateInline(active, fa, en, ar, es);
    return {
      culture: active,
      isRtl: rtl,
      dir: rtl ? "rtl" : "ltr",
      brandName: getBrandName(active),
      mascotName: getMascotName(active),
      ready,
      setCulture,
      t,
      tk: (enKey: string, faFallback?: string) => translateKey(active, enKey, faFallback),
      mapError: (code?: string | null, status?: number, fallback?: string) =>
        mapProblemCodeToMessage(code, status, active, fallback),
    };
  }, [active, ready, setCulture]);

  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    document.documentElement.lang = active;
    document.documentElement.dir = value.dir;
    document.title = `${value.brandName} — ${value.t("فروشگاه طرح‌های چاپی", "Print-ready designs store", "متجر التصاميم الجاهزة للطباعة", "Tienda de diseños listos para imprimir")}`;
  }, [active, value.dir, value.brandName]);

  if (!ready) return null;

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
