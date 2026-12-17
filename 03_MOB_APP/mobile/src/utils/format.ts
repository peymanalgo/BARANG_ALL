import type { CultureCode } from "../i18n/types";

const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

export function normalizeDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660));
}

export function toLocaleDigits(input: string | number, culture: CultureCode): string {
  const s = String(input);
  if (culture === "fa" || culture === "ar") {
    return s.replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
  }
  return s;
}

/** Grouped integer amount in the customer's digits, without a unit (B2C Display.Money): 1234567 -> "۱٬۲۳۴٬۵۶۷". */
export function formatAmount(amount: number | null | undefined, culture: CultureCode): string {
  const rounded = Math.round(Number(amount ?? 0));
  const sep = culture === "fa" || culture === "ar" ? "٬" : ",";
  const grouped = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  return toLocaleDigits(rounded < 0 ? `-${grouped}` : grouped, culture);
}

export function formatMoney(
  amount: number | null | undefined,
  culture: CultureCode,
  currencyCode = "IRT",
  /** Translated "Toman" (Spanish writes "tomán"); when omitted the default spelling of the culture is used */
  tomanUnit?: string
): string {
  const localized = formatAmount(amount, culture);

  if (currencyCode === "IRT" || !currencyCode) {
    const unit = tomanUnit || (culture === "fa" || culture === "ar" ? "تومان" : "Toman");
    return `${localized} ${unit}`;
  }
  return `${localized} ${currencyCode}`;
}

export function formatPercent(value: number, culture: CultureCode): string {
  const n = Math.round(value);
  return culture === "fa" || culture === "ar"
    ? `${toLocaleDigits(n, culture)}٪`
    : `${n}%`;
}

/**
 * Matches B2C Display.Title: "name — طرح 18742651" -> "name · #2651"
 * (the number in the customer's digits when a culture is given).
 */
export function cleanDesignTitle(raw: string | null | undefined, culture?: CultureCode): string {
  if (!raw) return "";
  return raw.replace(/\s*[—–-]\s*طرح\s*(\d{4,})$/u, (_m, digits: string) => {
    const shortId = `#${digits.slice(-4)}`;
    return ` · ${culture ? toLocaleDigits(shortId, culture) : shortId}`;
  });
}

const TECHNICAL_DESIGN_CODE = /[A-Z]{2,}-[A-Z]{2,}-\d{6,}/g;

/** B2C Display.FriendlyNotes: technical design codes inside free text become the label "طرح #1234". */
export function friendlyNotes(notes: string | null | undefined, culture: CultureCode): string {
  if (!notes) return "";
  return notes.replace(TECHNICAL_DESIGN_CODE, (code) => `طرح ${toLocaleDigits(`#${code.replace(/\D/g, "").slice(-4)}`, culture)}`);
}

/** B2C masks a national ID as 123•••4567: the first three and the last four digits stay visible. */
export function maskNationalId(nid?: string | null): string {
  const digits = (nid ?? "").replace(/\D/g, "");
  if (digits.length < 7) return nid || "—";
  return `${digits.slice(0, 3)}•••${digits.slice(-4)}`;
}

export function randomIdempotencyKey(prefix: string): string {
  const rnd = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rnd}`.replace(/[^A-Za-z0-9-_.:]/g, "").slice(0, 64);
}

export function parseOrderDesignSummary(notes?: string | null, fallback?: string): string {
  if (!notes) return fallback || "";
  const m = /(?:طرح|Design)\s*:\s*([^\n|]+)/i.exec(notes);
  return m?.[1]?.trim() || fallback || "";
}
