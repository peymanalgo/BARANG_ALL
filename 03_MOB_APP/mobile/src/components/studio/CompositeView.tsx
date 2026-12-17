import React, { useEffect, useState } from "react";
import { Image } from "expo-image";
import { Text, View, type TextStyle } from "react-native";
import type { CompositeSpec } from "@/studio/composite";
import { noisePatch } from "@/studio/composite";
import { mediaUrl } from "@/api";

interface Props {
  spec: CompositeSpec;
  /** Called once every image settled; false when any non-optional image failed to load. */
  onReady?: (ok: boolean) => void;
}

/** Room for up to this many wrapped lines, centred on the text anchor. */
const MAX_LINES = 12;

/**
 * Native counterpart of the canvas renderer: lays a CompositeSpec out at full size so it can be
 * captured inside a ViewShot wrapper. Images use the same URLs or bundled assets the stage shows.
 */
export function CompositeView({ spec, onReady }: Props) {
  const [settled, setSettled] = useState<boolean[]>(() => spec.images.map(() => false));
  const [failed, setFailed] = useState<boolean[]>(() => spec.images.map(() => false));
  const [noise] = useState(() => noisePatch()[0]);
  const reported = React.useRef(false);

  useEffect(() => {
    if (!onReady || reported.current) return;
    if (spec.images.length > 0 && !settled.every(Boolean)) return;
    reported.current = true;
    onReady(!failed.some((value, index) => value && !spec.images[index]?.optional));
  }, [settled, failed, spec.images, onReady]);

  const text = spec.text;

  return (
    <View style={{ width: spec.width, height: spec.height, backgroundColor: spec.background, overflow: "hidden" }}>
      {spec.images.map((layer, index) => (
        <Image
          key={`${String(layer.src)}-${index}`}
          source={typeof layer.src === "number" ? layer.src : { uri: mediaUrl(layer.src) ?? undefined }}
          style={{ position: "absolute", left: layer.x, top: layer.y, width: layer.w, height: layer.h }}
          contentFit="fill"
          onLoad={() => setSettled((prev) => prev.map((value, i) => (i === index ? true : value)))}
          onError={() => {
            setFailed((prev) => prev.map((value, i) => (i === index ? true : value)));
            setSettled((prev) => prev.map((value, i) => (i === index ? true : value)));
          }}
        />
      ))}
      {text ? (
        <View
          style={{
            position: "absolute",
            left: text.cx - text.maxWidth / 2,
            top: text.cy - (text.fontSize * text.lineHeight * MAX_LINES) / 2,
            width: text.maxWidth,
            height: text.fontSize * text.lineHeight * MAX_LINES,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text
            style={{
              fontFamily: text.fontFamily,
              fontWeight: String(text.fontWeight) as TextStyle["fontWeight"],
              fontSize: text.fontSize,
              lineHeight: text.fontSize * text.lineHeight,
              color: text.color,
              textAlign: "center",
            }}
          >
            {text.value}
          </Text>
        </View>
      ) : null}
      {spec.noise ? (
        <View style={{ position: "absolute", left: spec.width - 2, top: spec.height - 2, width: 2, height: 2, backgroundColor: `rgb(${noise[0]},${noise[1]},${noise[2]})`, opacity: noise[3] / 255 }} />
      ) : null}
    </View>
  );
}
