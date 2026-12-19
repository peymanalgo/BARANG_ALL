/**
 * BARANG / Peyrang Theme V2 Design Tokens
 * Faithfully matches 02_WebAPP_B2C/BARANG.B2C.Web/wwwroot/css/{store,panel,wizard,ai-chat,gateway}.css
 */
export const COLORS = {
  // Storefront light warm theme
  primary: "#f97316",
  primaryDark: "#cf4a0e",
  primarySoft: "#fff1e6",
  bg: "#f7f2ea",
  surface: "#ffffff",
  surface2: "#f2ebe1",
  border: "#ece4d8",
  text: "#1c1713",
  text2: "#6b6158",
  muted: "#9c9286",
  ok: "#16a34a",
  okSoft: "#ecfdf5",
  err: "#dc2626",
  errSoft: "#fef2f2",
  warn: "#d97706",
  warnSoft: "#fffbeb",

  /** Deep warm ink for the few dark surfaces of the storefront (greeting card, mascot card, toasts). */
  ink: "#1f1a24",
  ink2: "#2d2633",
  /** Filled text inputs on white cards. */
  field: "#f5f0e8",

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
  aiFrom: "#ff9d3c",
  aiMid: "#f97316",
  aiTo: "#ef5e0c",
  aiOnline: "#34d399",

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

/** Brand gradients, light edge first (top-left on a control). */
export const GRADIENT = {
  /** Main call to action. */
  primary: ["#ffa14a", "#f97316", "#f0630d"],
  /** Wide surfaces: greeting card, hero card. */
  primarySoft: ["#ff8a3d", "#f2680f"],
  ink: ["#2b2433", "#1a1620"],
} as const;

export type TintName = "orange" | "green" | "blue" | "purple" | "rose" | "teal" | "amber" | "slate";

/** Pastel tile backgrounds with the colour of the icon and of a text placed on them. */
export const TINT: Record<TintName, { soft: string; strong: string; text: string }> = {
  orange: { soft: "#ffe8d6", strong: "#f97316", text: "#c2410c" },
  green: { soft: "#ddf3e5", strong: "#22a55e", text: "#15803d" },
  blue: { soft: "#ddeafb", strong: "#3b82f6", text: "#1d4ed8" },
  purple: { soft: "#ebe4fb", strong: "#8b5cf6", text: "#6d28d9" },
  rose: { soft: "#fde3ec", strong: "#ec4899", text: "#be185d" },
  teal: { soft: "#d8f3f1", strong: "#14b8a6", text: "#0f766e" },
  amber: { soft: "#fdefcc", strong: "#f59e0b", text: "#b45309" },
  slate: { soft: "#ecebf0", strong: "#6b7280", text: "#374151" },
};

export const RADIUS = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;

type Shadow = { shadowColor: string; shadowOpacity: number; shadowRadius: number; shadowOffset: { width: number; height: number }; elevation: number };

/** Soft depth for raised surfaces on the warm background: the iOS shadow and the Android elevation of the same look. */
export const SHADOW: Record<"card" | "button" | "floating" | "tabbar" | "header", Shadow> = {
  card: { shadowColor: "#7a5230", shadowOpacity: 0.09, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  button: { shadowColor: "#ea580c", shadowOpacity: 0.34, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 5 },
  floating: { shadowColor: "#3b2a1a", shadowOpacity: 0.2, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  tabbar: { shadowColor: "#3b2a1a", shadowOpacity: 0.1, shadowRadius: 20, shadowOffset: { width: 0, height: -4 }, elevation: 14 },
  header: { shadowColor: "#7a5230", shadowOpacity: 0.07, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
};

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
