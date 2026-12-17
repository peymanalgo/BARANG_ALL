import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { COLORS } from "../config/theme";
import { useI18n } from "../i18n/I18nContext";
import { AppText, Button, useUiFont } from "../ui/primitives";

/** B2C `Pages/Error.cshtml`: say that something went wrong and offer the way back. */
export function FatalErrorScreen({ onRetry }: { onRetry?: () => Promise<void> | void }) {
  const { t, tk } = useI18n();
  const router = useRouter();
  const font = useUiFont();
  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg, alignItems: "center", justifyContent: "center", padding: 24, gap: 10 }}>
      <View style={{ width: "100%", maxWidth: 420, backgroundColor: COLORS.surface, borderRadius: 18, borderWidth: 1, borderColor: COLORS.border, padding: 22, gap: 10, alignItems: "center" }}>
        <AppText variant="h1" center style={{ fontFamily: font }}>
          {tk("Something went wrong")}
        </AppText>
        <AppText variant="muted" center>
          {tk("Please try again or return to the home page.")}
        </AppText>
        {onRetry ? <Button variant="secondary" label={tk("Try again")} onPress={() => void onRetry()} /> : null}
        <Button label={t("بازگشت به پی‌رنگ", "Back to Peyrang", "العودة إلى بي‌رنگ", "Volver a Peyrang")} onPress={() => router.replace("/")} />
      </View>
    </View>
  );
}
