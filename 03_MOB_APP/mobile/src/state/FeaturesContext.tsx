import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { SiteApi } from "../api";

export type FeatureCode =
  | "ai.assistant"
  | "ai.design"
  | "blog"
  | "concept.search"
  | "custom.designs"
  | "favorites"
  | "feedback"
  | "notifications"
  | "referral"
  | "wizard.gift"
  | "wizard.text"
  | "wizard.upload";

interface FeaturesContextValue {
  loaded: boolean;
  enabled: (code: FeatureCode) => boolean;
}

const DEFAULT: FeaturesContextValue = { loaded: false, enabled: () => true };
const FeaturesContext = createContext<FeaturesContextValue>(DEFAULT);

/** Store feature switches; fail-open like B2C so a catalog outage never hides the storefront. */
export function FeaturesProvider({ children }: { children: React.ReactNode }) {
  const [flags, setFlags] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let cancelled = false;
    SiteApi.features()
      .then((list) => {
        if (cancelled || !Array.isArray(list)) return;
        const next: Record<string, boolean> = {};
        for (const item of list) if (item?.featureCode) next[item.featureCode] = item.isEnabled !== false;
        setFlags(next);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo<FeaturesContextValue>(
    () => ({ loaded: Object.keys(flags).length > 0, enabled: (code) => flags[code] !== false }),
    [flags]
  );
  return <FeaturesContext.Provider value={value}>{children}</FeaturesContext.Provider>;
}

export function useFeatures(): FeaturesContextValue {
  return useContext(FeaturesContext);
}
