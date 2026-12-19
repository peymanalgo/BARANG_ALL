/**
 * Print file and shirt mockup composition, with the exact geometry of the B2C wizard
 * (bankTextCompositeFile: 1240x1754, shirtMockupFile: 600x680).
 *
 * The layout is described by a platform-neutral `CompositeSpec`. Web draws it on a canvas; native
 * renders it with `CompositeView` and captures that view. Core rejects a file whose hash already
 * exists, so every generated image carries a tiny unique noise patch in its bottom corner.
 */
import { Platform } from "react-native";
import { szPx, textYFor, type Dims, type PrintOrientation, type TextPos } from "./layout";
import { canvasSafeUrl } from "../config/endpoints";
import type { UploadAsset } from "../api";

export interface CompositeText {
  value: string;
  fontFamily: string;
  fontWeight: number;
  color: string;
  cx: number;
  cy: number;
  /** Maximum line width */
  maxWidth: number;
  fontSize: number;
  lineHeight: number;
}

export interface CompositeImage {
  /** Remote/public URL string or bundled React Native asset ID (native only). */
  src: string | number;
  x: number;
  y: number;
  w: number;
  h: number;
  /** When true (shirt photo), failure to load skips the layer instead of failing the composite. */
  optional?: boolean;
}

export interface CompositeSpec {
  width: number;
  height: number;
  background: string;
  images: CompositeImage[];
  text: CompositeText | null;
  /** Random 2x2 patch in the bottom corner so each generated file has a unique hash */
  noise: boolean;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export interface TextInput {
  text: string;
  fontFamily: string;
  fontWeight: number;
  textColor: string;
  textSize: number;
  textPos: TextPos;
}

/** Design on white with the text at the chosen position: the print file of a bank design plus text. */
export function bankTextSpec(previewUrl: string, imageDims: Dims, printSize: string, text: TextInput, orientation: PrintOrientation = "portrait"): CompositeSpec {
  // The sheet is A4 at 150 dpi; turned to landscape, its sides swap
  const sheet = { width: 1240, height: 1754 };
  const width = orientation === "landscape" ? sheet.height : sheet.width;
  const height = orientation === "landscape" ? sheet.width : sheet.height;
  const maxW = width * 0.78;
  const maxH = height * 0.52;
  const scale = Math.min(maxW / imageDims.width, maxH / imageDims.height);
  const dw = imageDims.width * scale;
  const dh = imageDims.height * scale;
  const dx = (width - dw) / 2;
  const dy = height * 0.06;
  const ratioY = textYFor(printSize, text.textPos, imageDims, text.textSize, orientation);
  return {
    width,
    height,
    background: "#ffffff",
    images: [{ src: previewUrl, x: dx, y: dy, w: dw, h: dh }],
    text: {
      value: text.text,
      fontFamily: text.fontFamily,
      fontWeight: text.fontWeight,
      color: text.textColor,
      cx: dx + dw * clamp(0.5, 0.08, 0.92),
      cy: dy + dh * clamp(ratioY, 0.08, 0.92),
      maxWidth: dw * 0.9,
      fontSize: Math.max(48, Math.round((text.textSize / 100) * dw * 0.26)),
      lineHeight: 1.35,
    },
    noise: true,
  };
}

/** The shirt photo with the design placed in its print area, as previewed on the stage. */
export function mockupSpec(input: {
  shirtImage: string | number | null;
  fabricHex: string;
  printSize: string;
  orientation?: PrintOrientation;
  designSource: string | null;
  designDims: Dims | null;
  text: TextInput | null;
}): CompositeSpec {
  const width = 600;
  const height = 680;
  const S = szPx(input.printSize, input.orientation);
  const sc = width / 300;
  const px = S.w * sc;
  const py = S.h * sc;
  const px0 = (150 - S.w / 2) * sc;
  const py0 = 108 * sc;
  const images: CompositeImage[] = [];
  if (input.shirtImage) images.push({ src: input.shirtImage, x: 0, y: 0, w: width, h: height, optional: true });

  if (input.designDims && input.designSource) {
    const msc = Math.min(px / input.designDims.width, py / input.designDims.height);
    const dw = input.designDims.width * msc;
    const dh = input.designDims.height * msc;
    images.push({ src: input.designSource, x: px0 + (px - dw) / 2, y: py0 + (py - dh) / 2, w: dw, h: dh });
  }
  const text = input.text?.text.trim() ? input.text : null;
  const ratioY = text ? textYFor(input.printSize, text.textPos, input.designDims, text.textSize, input.orientation) : 0.5;

  return {
    width,
    height,
    background: input.fabricHex,
    images,
    text: text
      ? {
          value: text.text,
          fontFamily: text.fontFamily,
          fontWeight: text.fontWeight,
          color: text.textColor,
          cx: px0 + px * 0.5,
          cy: py0 + py * ratioY,
          maxWidth: px * 0.92,
          // sized on the short side, so turning the area leaves the text at the same size
          fontSize: Math.max(12, Math.round((text.textSize / 100) * Math.min(px, py) * 0.3)),
          lineHeight: 1.3,
        }
      : null,
    noise: true,
  };
}

/** [r, g, b, a] of the four noise pixels; alpha 8 keeps the patch nearly invisible. */
export function noisePatch(): [number, number, number, number][] {
  const channel = () => 200 + Math.floor(Math.random() * 56);
  return [0, 1, 2, 3].map(() => [channel(), channel(), channel(), 8]);
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new window.Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = canvasSafeUrl(src);
  });
}

function wrapLines(ctx: CanvasRenderingContext2D, value: string, maxWidth: number): string[] {
  const words = value.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  lines.push(line);
  return lines;
}

/**
 * Web only: draws the spec on a canvas and returns a PNG blob, or null when it cannot be produced.
 * The first image may be a shirt photo that is allowed to be missing; any other image (the design
 * itself) must load, otherwise no file is made rather than a print file without its design.
 */
export async function renderCompositeBlob(spec: CompositeSpec): Promise<Blob | null> {
  if (Platform.OS !== "web" || typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = spec.width;
  canvas.height = spec.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  if (spec.text) {
    try {
      await document.fonts.load(`${spec.text.fontWeight} 48px "${spec.text.fontFamily}"`);
    } catch {
      // Fall back to the next family in the stack
    }
  }
  ctx.fillStyle = spec.background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const layer of spec.images) {
    const image = typeof layer.src === "string" ? await loadImage(layer.src) : null;
    if (!image) {
      if (layer.optional) continue;
      return null;
    }
    ctx.drawImage(image, layer.x, layer.y, layer.w, layer.h);
  }
  if (spec.text) {
    const text = spec.text;
    ctx.fillStyle = text.color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `${text.fontWeight} ${text.fontSize}px "${text.fontFamily}", "WD Vazirmatn", Tahoma, sans-serif`;
    const lines = wrapLines(ctx, text.value, text.maxWidth);
    const lineHeight = text.fontSize * text.lineHeight;
    const y0 = text.cy - ((lines.length - 1) * lineHeight) / 2;
    lines.forEach((line, i) => ctx.fillText(line, text.cx, y0 + i * lineHeight));
  }
  if (spec.noise) {
    const patch = ctx.createImageData(2, 2);
    noisePatch().forEach((pixel, i) => patch.data.set(pixel, i * 4));
    ctx.putImageData(patch, canvas.width - 2, canvas.height - 2);
  }
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), "image/png"));
}

/** Turns a native capture (file URI) or a web blob into the asset shape used by the upload API. */
export function compositeAsset(captured: { uri: string } | Blob | null, name: string): UploadAsset | null {
  if (!captured) return null;
  if (captured instanceof Blob) return { uri: URL.createObjectURL(captured), name, type: "image/png" };
  return { uri: captured.uri, name, type: "image/png" };
}
