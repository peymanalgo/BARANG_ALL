/**
 * Geometry of the BARANG Design Studio v3.1, ported from B2C wwwroot/js/wizard.js.
 * The stage is a 300 x 340 coordinate space; the print area starts 8 cm (108 units) below the collar
 * and keeps the A-series proportions. Text has exactly three positions (above / on / below the design),
 * always centred, with a true 2 cm gap measured from the edge of the text block.
 * The print area can be turned to landscape: its sides swap, the text stays upright and keeps its size.
 */
export type PrintSizeCode = "A3" | "A4" | "A5";
export type PrintOrientation = "portrait" | "landscape";
export type TextPos = "top" | "middle" | "bottom";
export type StudioMode = "bank" | "upload";
export type PrintSide = "FRONT" | "BACK";
export type TeeKey = "blue" | "white" | "red" | "black";

export interface Size {
  w: number;
  h: number;
}

export interface Dims {
  width: number;
  height: number;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Physical print sizes in cm */
export const SZ: Record<PrintSizeCode, Size> = { A3: { w: 30, h: 42 }, A4: { w: 21, h: 29.7 }, A5: { w: 14, h: 21 } };
/** The same sizes in stage units */
export const SZPX: Record<PrintSizeCode, Size> = { A3: { w: 116, h: 164 }, A4: { w: 82, h: 116 }, A5: { w: 56, h: 79 } };
export const COLLAR_TOP = 108;
export const STAGE: Size = { w: 300, h: 340 };
export const SIZE_SCALE: Record<string, number> = { s: 0.82, m: 0.9, l: 1, xl: 1.08, xxl: 1.16 };
export const ZOOM_LEVELS = [1, 1.4, 1.8];
export const DEFAULT_FONT = "WD Vazirmatn";
export const DEFAULT_TEXT_COLOR = "#1c1917";
export const TEXT_SIZE = { min: 55, max: 150, default: 100 };
export const TEXT_COLORS = ["#1c1917", "#ffffff", "#f6b23c", "#e11d48", "#2563eb", "#16a34a", "#8b5cf6", "#e879f9"];

/** The size code as the geometry knows it, or null. Core returns the codes in lower case (a4) on some deployments. */
export function printSizeCodeOf(code: string | null | undefined): PrintSizeCode | null {
  const upper = String(code ?? "").trim().toUpperCase();
  return upper === "A3" || upper === "A4" || upper === "A5" ? upper : null;
}

export function isPrintSize(code: string | null | undefined): code is PrintSizeCode {
  return printSizeCodeOf(code) !== null;
}

function turned(size: Size, orientation: PrintOrientation | undefined): Size {
  return orientation === "landscape" ? { w: size.h, h: size.w } : size;
}

/** Stage units of the print area; landscape swaps the sides. */
export function szPx(code: string | null | undefined, orientation?: PrintOrientation): Size {
  return turned(SZPX[printSizeCodeOf(code) ?? "A4"], orientation);
}

/** Centimetres of the print area; landscape swaps the sides. */
export function szCm(code: string | null | undefined, orientation?: PrintOrientation): Size {
  return turned(SZ[printSizeCodeOf(code) ?? "A4"], orientation);
}

/** Print dimensions in cm recorded on the order's print operation (default A4, portrait). */
export function printSizeCm(code: string | null | undefined, orientation?: PrintOrientation): Dims {
  const size = szCm(code, orientation);
  return { width: size.w, height: size.h };
}

/**
 * Print size shown for a recorded operation. B2C writes the size code (A3/A4/A5) into printMethodCode;
 * when Core did not accept it there, the size is read back from the recorded centimetres (either orientation).
 * Anything else in printMethodCode (a real print method) is shown as it is.
 */
export function printSizeOf(op: { printMethodCode?: string | null; width?: number | null; height?: number | null }): string {
  const code = (op.printMethodCode ?? "").trim();
  const known = printSizeCodeOf(code);
  if (known) return known;
  const width = Number(op.width);
  const height = Number(op.height);
  if (width > 0 && height > 0) {
    const near = (a: number, b: number) => Math.abs(a - b) <= 0.6;
    const match = (["A3", "A4", "A5"] as const).find((size) => {
      const cm = SZ[size];
      return (near(cm.w, width) && near(cm.h, height)) || (near(cm.h, width) && near(cm.w, height));
    });
    if (match) return match;
  }
  return code;
}

export function hasDims(dims: Dims | null | undefined): dims is Dims {
  return !!dims && dims.width >= 1 && dims.height >= 1;
}

/** Size of the design fitted (contain) into the print area, in stage units. */
export function designFit(code: string, dims: Dims | null | undefined, orientation?: PrintOrientation): Size | null {
  if (!hasDims(dims)) return null;
  const S = szPx(code, orientation);
  const scale = Math.min(S.w / dims.width, S.h / dims.height);
  return { w: dims.width * scale, h: dims.height * scale };
}

/**
 * Vertical centre of the text block as a ratio of the print-area height (0..1).
 * With a design: 2 cm above the design edge, on its centre, or 2 cm below it.
 */
export function textYFor(code: string, pos: TextPos, dims: Dims | null | undefined, textSize: number, orientation?: PrintOrientation): number {
  if (!hasDims(dims)) return pos === "top" ? 0.16 : pos === "bottom" ? 0.82 : 0.5;
  const S = szPx(code, orientation);
  const C = szCm(code, orientation);
  const scale = Math.min(S.w / dims.width, S.h / dims.height);
  const dh = Math.min(S.h, Math.max(12, dims.height * scale));
  const dy = (S.h - dh) / 2;
  const gap2cm = 2 * (S.h / C.h);
  // half the text block (line-box of a Persian font is ~1.7x the font size), so the gap is edge to edge;
  // measured on the short side, because turning the area does not change the text
  const halfBlock = (textSize / 100) * Math.min(S.w, S.h) * 0.3 * 1.7 * 0.5;
  const designTop = dy;
  const designBottom = dy + dh;
  // The 4% / 96% margins are ratios of the print height. B2C applies them to the pixel value before
  // dividing, which pins both "above" and "below" to the top edge whenever the design fills the area.
  if (pos === "top") return Math.max(0.04, Math.min(designTop - gap2cm - halfBlock, designTop - halfBlock) / S.h);
  if (pos === "bottom") return Math.min(0.96, Math.max(designBottom + gap2cm + halfBlock, designBottom + halfBlock) / S.h);
  return (dy + dh / 2) / S.h;
}

/** Stage font size of the overlay text (px at 1x). */
export function stageFontSize(textSize: number): number {
  return Math.max(11, Math.round((textSize / 100) * 19));
}

export interface StageLayout {
  /** garment scale = shirt-size factor x zoom */
  scale: number;
  print: Box;
  design: Box | null;
  text: { box: Box; fontSize: number; lineHeight: number; ratioY: number } | null;
}

/** Everything the stage needs to draw one side, in stage units already multiplied by `scale`. */
export function stageLayout(input: {
  printSize: string;
  orientation?: PrintOrientation;
  sizeCode: string | null | undefined;
  zoom: number;
  designDims: Dims | null | undefined;
  text: string;
  textPos: TextPos;
  textSize: number;
}): StageLayout {
  const scale = (SIZE_SCALE[String(input.sizeCode ?? "").trim().toLowerCase()] ?? 1) * input.zoom;
  const S = szPx(input.printSize, input.orientation);
  const print: Box = { x: (150 - S.w / 2) * scale, y: COLLAR_TOP * scale, w: S.w * scale, h: S.h * scale };
  const fit = designFit(input.printSize, input.designDims, input.orientation);
  const design: Box | null = fit
    ? { x: print.x + (print.w - fit.w * scale) / 2, y: print.y + (print.h - fit.h * scale) / 2, w: fit.w * scale, h: fit.h * scale }
    : null;
  if (!input.text.trim()) return { scale, print, design, text: null };
  // The font does not depend on the area: turning the area only widens (or narrows) the line box
  const fontSize = stageFontSize(input.textSize) * scale;
  const lineHeight = 1.3;
  const ratioY = textYFor(input.printSize, input.textPos, input.designDims, input.textSize, input.orientation);
  const boxW = print.w * 0.88;
  const boxH = fontSize * lineHeight * 3;
  const cx = print.x + print.w * 0.5;
  const cy = print.y + print.h * ratioY;
  return { scale, print, design, text: { box: { x: cx - boxW / 2, y: cy - boxH / 2, w: boxW, h: boxH }, fontSize, lineHeight, ratioY } };
}

export interface AuditTextRect {
  cxPct: number;
  cyPct: number;
  wPct: number;
  hPct: number;
  hex: string;
}

/**
 * Text rectangle for the design audit, relative to the print area. `measured` is the laid-out text
 * block in stage units (width x height); before it is known the block is estimated.
 */
export function auditTextRect(code: string, ratioY: number, hex: string, measured?: Dims | null, textSize?: number, orientation?: PrintOrientation): AuditTextRect {
  const S = szPx(code, orientation);
  const estimate: Dims = { width: S.w * 0.88, height: stageFontSize(textSize ?? TEXT_SIZE.default) * 1.3 };
  const block = hasDims(measured) ? (measured as Dims) : estimate;
  const round = (n: number) => Number(n.toFixed(3));
  return { cxPct: 0.5, cyPct: round(ratioY), wPct: round(block.width / S.w), hPct: round(block.height / S.h), hex };
}

// Colour words of B2C (fa/ar/en/es) followed by the five later store languages. The Persian and
// Arabic words are the B2C patterns written as code points so both yeh forms stay distinct.
const WHITE = "\\u0633\\u0641\\u06cc\\u062f|\\u0633\\u0641\\u064a\\u062f|\\u0623\\u0628\\u064a\\u0636|white|blanco|weiss|wei\\u00df|blanc|bianco|branco|wit";
const BLACK = "\\u0645\\u0634\\u06a9\\u06cc|\\u0633\\u06cc\\u0627\\u0647|\\u0623\\u0633\\u0648\\u062f|black|negro|schwarz|noir|nero|preto|zwart";
const CREAM = "\\u0634\\u06cc\\u0631\\u06cc|\\u06a9\\u0631\\u0645|cream|beige|crema";
const RED = "\\u0642\\u0631\\u0645\\u0632|\\u0632\\u0631\\u0634\\u06a9\\u06cc|\\u0623\\u062d\\u0645\\u0631|red|crimson|burgundy|rojo|rot|rouge|rosso|vermelho|rood";
const BLUE = "\\u0622\\u0628\\u06cc|\\u0623\\u0632\\u0631\\u0642|blue|azul|blau|bleu|blu|blauw";
const GREEN = "\\u0633\\u0628\\u0632|\\u0623\\u062e\\u0636\\u0631|green|verde|gruen|vert|groen";
const YELLOW = "\\u0632\\u0631\\u062f|\\u0623\\u0635\\u0641\\u0631|yellow|amarillo|gelb|jaune|giallo|amarelo|geel";
const ORANGE = "\\u0646\\u0627\\u0631\\u0646\\u062c\\u06cc|\\u0628\\u0631\\u062a\\u0642\\u0627\\u0644\\u064a|orange|naranja|arancio|laranja|oranje";
const GRAY = "\\u062e\\u0627\\u06a9\\u0633\\u062a\\u0631\\u06cc|\\u0637\\u0648\\u0633\\u06cc|\\u0631\\u0645\\u0627\\u062f\\u064a|gray|grey|gris|grau|grigio|grijs";
const PINK = "\\u0635\\u0648\\u0631\\u062a\\u06cc|\\u0648\\u0631\\u062f\\u064a|pink|rosa|rose|roze";
const PURPLE = "\\u0628\\u0646\\u0641\\u0634|\\u0628\\u0646\\u0641\\u0633\\u062c\\u064a|purple|violet|morado|lila|viola|paars";
const rule = (words: string) => new RegExp(words, "i");

const HEX_RULES: [RegExp, string][] = [
  [rule(WHITE), "#f2f3f1"],
  [rule(BLACK), "#1a1a1a"],
  [rule(CREAM), "#e8ddc8"],
  [rule(RED), "#8e2323"],
  [rule(BLUE), "#3f6d9e"],
  [rule(GREEN), "#2d5a3d"],
  [rule(YELLOW), "#dfb545"],
  [rule(ORANGE), "#d97b3f"],
  [rule(GRAY), "#8a8f98"],
  [rule(PINK), "#d98ba3"],
  [rule(PURPLE), "#6d5a9e"],
];

/** Fabric colour used by the audit's contrast rules, from the shirt colour name or code. */
export function fabricHex(colorName: string | null | undefined, colorCode: string | null | undefined): string {
  const text = `${colorName ?? ""} ${colorCode ?? ""}`;
  for (const [pattern, hex] of HEX_RULES) if (pattern.test(text)) return hex;
  return "#9aa2ad";
}

/** Colour family of the bundled shirt photos; null means no matching photo exists. */
export function teeKey(colorName: string | null | undefined, colorCode: string | null | undefined): TeeKey | null {
  const text = `${colorName ?? ""} ${colorCode ?? ""}`;
  if (rule(BLUE).test(text)) return "blue";
  if (rule(WHITE).test(text)) return "white";
  if (rule(RED).test(text)) return "red";
  if (rule(BLACK).test(text)) return "black";
  return null;
}
