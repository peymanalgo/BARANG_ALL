import React, { useEffect, useState } from "react";
import { ActivityIndicator, StyleProp, View, ViewStyle } from "react-native";
import { Image, ImageStyle } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../config/theme";
import { authorizedFileRequest } from "../api";
import { loadAuthorizedFile } from "../utils/download";

interface Props {
  orderId: string;
  fileVersionId: string;
  /** "composite" shows the server-rendered shirt preview instead of the raw design file */
  variant?: "thumb" | "full" | "composite";
  style?: StyleProp<ImageStyle>;
}

const placeholderStyle = (style?: StyleProp<ImageStyle>): StyleProp<ViewStyle> => [style as StyleProp<ViewStyle>];

/** Order design files need the bearer token, so they are loaded through an authenticated request. */
export function AuthenticatedImage({ orderId, fileVersionId, variant = "thumb", style }: Props) {
  const [uri, setUri] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setUri(null);
    setFailed(false);
    const load = async (kind: NonNullable<Props["variant"]>) =>
      loadAuthorizedFile(
        await authorizedFileRequest(orderId, fileVersionId, { kind: kind === "composite" ? "full" : kind, composite: kind === "composite" }),
        `${fileVersionId}-${kind}`
      );
    (async () => {
      // The shirt preview is assembled by the server; when it cannot be built, the design itself is shown
      const loaded = (await load(variant)) ?? (variant === "composite" ? await load("full") : null);
      if (!cancelled) {
        setUri(loaded);
        setFailed(!loaded);
      }
    })().catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [orderId, fileVersionId, variant]);

  if (!uri) {
    return (
      <View style={[{ backgroundColor: COLORS.surface2, alignItems: "center", justifyContent: "center" }, placeholderStyle(style)]}>
        {failed ? <Ionicons name="image-outline" size={24} color={COLORS.muted} /> : <ActivityIndicator color={COLORS.muted} />}
      </View>
    );
  }
  return <Image source={{ uri }} style={style} contentFit="contain" recyclingKey={uri} />;
}
