import { useMemo } from "react";
import { TextStyle, ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useI18n } from "../i18n/I18nContext";

type IconName = keyof typeof Ionicons.glyphMap;

/**
 * Layout stays direction-neutral wherever possible: `flexDirection: "row"`, `gap`, `flex-start` and
 * the default text alignment all mirror automatically (CSS `direction` on web, I18nManager on native).
 * Only deliberately asymmetric styling needs these helpers, because react-native-web pins logical
 * style props to the physical left side and does not follow the document direction.
 */
export interface SideStyles {
  isRtl: boolean;
  /** Physical inline-start side ("right" for fa/ar). */
  start: "left" | "right";
  end: "left" | "right";
  marginStart: (value: number) => ViewStyle;
  marginEnd: (value: number) => ViewStyle;
  paddingStart: (value: number) => ViewStyle;
  paddingEnd: (value: number) => ViewStyle;
  textAlignStart: TextStyle;
}

export function useSides(): SideStyles {
  const { isRtl } = useI18n();
  return useMemo<SideStyles>(() => {
    const s = isRtl ? "marginRight" : "marginLeft";
    const e = isRtl ? "marginLeft" : "marginRight";
    const ps = isRtl ? "paddingRight" : "paddingLeft";
    const pe = isRtl ? "paddingLeft" : "paddingRight";
    return {
      isRtl,
      start: isRtl ? "right" : "left",
      end: isRtl ? "left" : "right",
      marginStart: (value) => ({ [s]: value }) as ViewStyle,
      marginEnd: (value) => ({ [e]: value }) as ViewStyle,
      paddingStart: (value) => ({ [ps]: value }) as ViewStyle,
      paddingEnd: (value) => ({ [pe]: value }) as ViewStyle,
      textAlignStart: { textAlign: isRtl ? "right" : "left" },
    };
  }, [isRtl]);
}

/** Chevron/arrow icon names that point toward the inline start and end. */
export function useDirectionalIcons() {
  const { isRtl } = useI18n();
  return useMemo(
    () => ({
      forward: (isRtl ? "arrow-back" : "arrow-forward") as IconName,
      back: (isRtl ? "arrow-forward" : "arrow-back") as IconName,
      // Ionicons names its side chevrons back/forward: there is no chevron-left or chevron-right
      next: (isRtl ? "chevron-back" : "chevron-forward") as IconName,
      previous: (isRtl ? "chevron-forward" : "chevron-back") as IconName,
    }),
    [isRtl]
  );
}
