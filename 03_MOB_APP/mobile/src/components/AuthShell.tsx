import React from "react";
import { TextStyle, View } from "react-native";
import { Image } from "expo-image";
import { COLORS, SHADOW } from "../config/theme";
import { AppText } from "../ui/primitives";

const LOGO = require("../../assets/images/logo-wordmark-final.png");

/** Kept for the sign-in and sign-up screens: their inputs take the filled style of every other form. */
export const AUTH_INPUT: TextStyle = {};

/** Heading of the sign-in and sign-up screens: the wordmark in a brand badge, then the form on a raised card. */
export function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <View style={{ alignItems: "center", paddingVertical: 8 }}>
        <View style={{ width: 116, height: 116, borderRadius: 58, backgroundColor: COLORS.primarySoft, alignItems: "center", justifyContent: "center" }}>
          <View style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: COLORS.surface, alignItems: "center", justifyContent: "center", ...SHADOW.card }}>
            <Image
              source={LOGO}
              style={{ height: 54, width: 76 }}
              contentFit="contain"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            />
          </View>
        </View>
      </View>
      <View style={{ gap: 16, padding: 18, backgroundColor: COLORS.surface, borderRadius: 24, ...SHADOW.card }}>
        <AppText variant="h3" center>
          {title}
        </AppText>
        {children}
      </View>
    </>
  );
}
