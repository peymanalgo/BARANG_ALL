import React from "react";
import { Image, type ImageLoadEventData } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text, View, type TextLayoutEvent, type TextStyle } from "react-native";
import { mediaUrl } from "@/api";
import { useI18n } from "@/i18n/I18nContext";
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
  /** Takes the design off the shirt; the button sits beside the design's top end corner */
  onRemoveDesign?: () => void;
  onDesignLoad?: (dims: { width: number; height: number }) => void;
  onTextLayout?: (lines: { width: number; height: number }[]) => void;
}

// The remove button keeps its size whatever the zoom; it is a control, not part of the print
const REMOVE = { size: 30, gap: 6, margin: 4, hitSlop: 7 };

/**
 * The garment with its print area, design and overlay text; positions come from stageLayout().
 * A design whose natural size is not known yet fills the print area, so it loads and can be measured.
 */
export function Stage({ layout, shirtUri, fabricHex, designUri, text, fontFamily, fontWeight, textColor, frameLabel, onRemoveDesign, onDesignLoad, onTextLayout }: Props) {
  const { isRtl, tk } = useI18n();
  const width = STAGE.w * layout.scale;
  const height = STAGE.h * layout.scale;
  const designBox: Box | null = layout.design ?? (designUri ? layout.print : null);
  // Beside the top end corner: never over the design, and clear of the text above and below it.
  // The offset is given from the right edge, the one side that means the same on web and in the RTL layout of native.
  const removeRight = designBox
    ? Math.max(REMOVE.margin, Math.min(width - REMOVE.size - REMOVE.margin, isRtl ? width - designBox.x + REMOVE.gap : width - designBox.x - designBox.w - REMOVE.gap - REMOVE.size))
    : 0;
  const removeTop = designBox ? Math.max(REMOVE.margin, Math.min(height - REMOVE.size - REMOVE.margin, designBox.y)) : 0;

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

      {designBox && designUri && onRemoveDesign ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tk("Remove design")}
          onPress={onRemoveDesign}
          hitSlop={REMOVE.hitSlop}
          android_ripple={{ color: "rgba(255,255,255,0.28)" }}
          style={{
            position: "absolute",
            right: removeRight,
            top: removeTop,
            width: REMOVE.size,
            height: REMOVE.size,
            borderRadius: REMOVE.size / 2,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#ef4444",
            borderWidth: 2,
            borderColor: "rgba(255,255,255,0.92)",
            elevation: 5,
            shadowColor: "#000",
            shadowOpacity: 0.35,
            shadowRadius: 5,
            shadowOffset: { width: 0, height: 3 },
          }}
        >
          <Ionicons name="trash" size={15} color="#ffffff" />
        </Pressable>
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
      {/* One centred line just under the frame; it may run past the narrow A5 frame on both sides */}
      {label ? (
        <Text numberOfLines={1} style={{ position: "absolute", left: -40, right: -40, bottom: -19, fontSize: 11, color: "rgba(238,242,250,0.9)", textAlign: "center", textShadowColor: "rgba(0,0,0,0.85)", textShadowRadius: 3 }}>{label}</Text>
      ) : null}
    </View>
  );
}
