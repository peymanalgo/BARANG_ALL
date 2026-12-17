import React from "react";
import { Image, type ImageLoadEventData } from "expo-image";
import { Text, View, type TextLayoutEvent, type TextStyle } from "react-native";
import { mediaUrl } from "@/api";
import { STAGE, type Box, type StageLayout } from "@/studio/layout";

interface Props {
  layout: StageLayout;
  /** Shirt photo of the active side (URL or bundled require asset), or null to draw a plain garment shape */
  shirtUri: string | number | null;
  fabricHex: string;
  designUri: string | null;
  text: string;
  fontFamily: string;
  fontWeight: number;
  textColor: string;
  /** Label of the print area, e.g. "A4 · 21×29.7 cm" (B2C shows it on the print rectangle) */
  frameLabel?: string;
  onDesignLoad?: (dims: { width: number; height: number }) => void;
  onTextLayout?: (lines: { width: number; height: number }[]) => void;
}

/**
 * The garment with its print area, design and overlay text; positions come from stageLayout().
 * A design whose natural size is not known yet fills the print area, so it loads and can be measured.
 */
export function Stage({ layout, shirtUri, fabricHex, designUri, text, fontFamily, fontWeight, textColor, frameLabel, onDesignLoad, onTextLayout }: Props) {
  const width = STAGE.w * layout.scale;
  const height = STAGE.h * layout.scale;
  const designBox: Box | null = layout.design ?? (designUri ? layout.print : null);

  const handleDesignLoad = (event: ImageLoadEventData) => {
    const source = event.source;
    if (source && source.width > 0 && source.height > 0) onDesignLoad?.({ width: source.width, height: source.height });
  };
  const handleTextLayout = (event: TextLayoutEvent) => {
    const lines = event.nativeEvent.lines ?? [];
    if (lines.length) onTextLayout?.(lines.map((line) => ({ width: line.width, height: line.height })));
  };

  return (
    <View style={{ width, height }}>
      {shirtUri !== null ? (
        <Image
          source={typeof shirtUri === "number" ? shirtUri : { uri: mediaUrl(shirtUri) ?? undefined }}
          style={{ position: "absolute", left: 0, top: 0, width, height }}
          contentFit="contain"
        />
      ) : (
        <View
          style={{
            position: "absolute",
            left: width * 0.07,
            top: height * 0.05,
            width: width * 0.86,
            height: height * 0.9,
            borderRadius: width * 0.2,
            backgroundColor: fabricHex,
          }}
        />
      )}
      <Frame box={layout.print} label={frameLabel} />

      {designBox && designUri ? (
        <Image
          source={{ uri: mediaUrl(designUri) ?? undefined }}
          style={{ position: "absolute", left: designBox.x, top: designBox.y, width: designBox.w, height: designBox.h }}
          contentFit="contain"
          onLoad={handleDesignLoad}
        />
      ) : null}

      {layout.text ? (
        <View
          pointerEvents="none"
          style={{ position: "absolute", left: layout.text.box.x, top: layout.text.box.y, width: layout.text.box.w, height: layout.text.box.h, alignItems: "center", justifyContent: "center" }}
        >
          <Text
            onTextLayout={handleTextLayout}
            style={{
              fontFamily,
              fontWeight: String(fontWeight) as TextStyle["fontWeight"],
              fontSize: layout.text.fontSize,
              lineHeight: layout.text.fontSize * layout.text.lineHeight,
              color: textColor,
              textAlign: "center",
            }}
          >
            {text}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function Frame({ box, label }: { box: Box; label?: string }) {
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: box.x, top: box.y, width: box.w, height: box.h, borderWidth: 1, borderStyle: "dashed", borderColor: "rgba(246,178,60,0.7)", borderRadius: 4 }}>
      {label ? (
        <Text style={{ position: "absolute", right: 0, bottom: -17, fontSize: 11, color: "rgba(238,242,250,0.9)", textShadowColor: "rgba(0,0,0,0.85)", textShadowRadius: 3 }}>{label}</Text>
      ) : null}
    </View>
  );
}
