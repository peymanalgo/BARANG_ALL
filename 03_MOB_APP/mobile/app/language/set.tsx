import React, { useEffect } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useI18n } from "@/i18n/I18nContext";
import { isCultureCode } from "@/i18n/types";
import { Screen, ScreenLoader } from "@/ui/primitives";
import { safeReturnUrl } from "@/utils/routes";

/**
 * Same contract as B2C /language/set: switches the store language and returns the caller
 * to `returnUrl` (the page it was on). Unknown cultures are ignored, as in B2C.
 */
export default function LanguageSetScreen() {
  const { culture, setCulture } = useI18n();
  const params = useLocalSearchParams<{ culture?: string; returnUrl?: string }>();
  const router = useRouter();

  // Acts once per link, exactly like the B2C page
  useEffect(() => {
    (async () => {
      if (isCultureCode(params.culture) && params.culture !== culture) await setCulture(params.culture);
      router.replace(safeReturnUrl(typeof params.returnUrl === "string" ? params.returnUrl : null) ?? "/");
    })();
  }, []);

  return (
    <Screen>
      <ScreenLoader />
    </Screen>
  );
}
