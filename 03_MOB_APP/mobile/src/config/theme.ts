/**
 * BARANG / Peyrang Theme V2 Design Tokens
 * Faithfully matches 02_WebAPP_B2C/BARANG.B2C.Web/wwwroot/css/{store,panel,wizard,ai-chat,gateway}.css
 */
export const COLORS = {
  // Storefront light warm theme
  primary: "#f97316",
  primaryDark: "#ea580c",
  primarySoft: "#fff3ea",
  bg: "#faf7f2",
  surface: "#ffffff",
  surface2: "#f5efe6",
  border: "#eae2d6",
  text: "#191512",
  text2: "#6b6257",
  muted: "#9a9184",
  ok: "#16a34a",
  okSoft: "#ecfdf5",
  err: "#dc2626",
  errSoft: "#fef2f2",
  warn: "#d97706",
  warnSoft: "#fffbeb",

  // Account panel dark/cream theme
  panelDark: "#191920",
  panelDark2: "#22222b",
  panelOrange: "#ff7a1a",
  panelCream: "#f7f2e9",
  panelInk: "#26232e",
  panelMuted: "#8a8794",
  panelBorder: "#ebe4d7",
  walletFrom: "#20150a",
  walletTo: "#3a2412",
  walletAccent: "#ffb066",

  // Design Studio v3.1 dark theme
  studioBg1: "#0b0f18",
  studioBg2: "#101725",
  studioPanel: "#141c2b",
  studioPanel2: "#1a2436",
  studioInk: "#eef2fa",
  studioSub: "#94a1b8",
  studioAcc: "#f6b23c",
  studioAcc2: "#8b5cf6",
  studioOk: "#34d399",
  studioBad: "#f87171",
  studioBorder: "rgba(255,255,255,0.10)",

  // AI Assistant
  aiFrom: "#fb923c",
  aiMid: "#f97316",
  aiTo: "#ea580c",
  aiOnline: "#4ade80",

  // Gateway
  gwFrom: "#10243e",
  gwMid: "#16345c",
  gwTo: "#1d4272",
  gwPay: "#128a43",
  gwFail: "#b91c1c",

  // Concept match meters
  matchLow: "#e03e2f",
  matchMid: "#f5a524",
  matchHigh: "#30a46c",

  // Status chips
  statusSubmitted: "#f97316",
  statusDelivered: "#16a34a",
  statusCancelled: "#dc2626",
  statusShipped: "#92600a",
  statusInTransit: "#0e7490",
  statusFailed: "#c2410c",
  statusReturned: "#6d28d9",
  statusDraft: "#64748b",
} as const;

export const RADIUS = {
  sm: 9,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const FONT_FAMILY = {
  regular: "BarangStore",
  studioDefault: "WD Vazirmatn",
} as const;

export const STUDIO_TEXT_COLORS = [
  "#1c1917",
  "#ffffff",
  "#f6b23c",
  "#e11d48",
  "#2563eb",
  "#16a34a",
  "#8b5cf6",
  "#e879f9",
] as const;

export const SHIRT_COLOR_HEX: Record<string, string> = {
  WHITE: "#f2f3f1",
  BLACK: "#1a1a1a",
  CREAM: "#e8ddc8",
  RED: "#8e2323",
  BLUE: "#3f6d9e",
  GREEN: "#2d5a3d",
  YELLOW: "#dfb545",
  ORANGE: "#d97b3f",
  GRAY: "#8a8f98",
  PINK: "#d98ba3",
  PURPLE: "#6d5a9e",
};

export function shirtColorToHex(codeOrName?: string | null): string {
  if (!codeOrName) return "#1a1a1a";
  const upper = codeOrName.toUpperCase();
  for (const [k, hex] of Object.entries(SHIRT_COLOR_HEX)) {
    if (upper.includes(k)) return hex;
  }
  if (codeOrName.includes("مشکی") || codeOrName.includes("سیاه")) return "#1a1a1a";
  if (codeOrName.includes("سفید")) return "#f2f3f1";
  if (codeOrName.includes("قرمز")) return "#8e2323";
  if (codeOrName.includes("آبی")) return "#3f6d9e";
  return "#9aa2ad";
}
