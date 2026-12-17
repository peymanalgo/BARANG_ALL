export type CultureCode = "fa" | "en" | "ar" | "es" | "de" | "nl" | "it" | "fr" | "pt";

export interface CultureInfo {
  code: CultureCode;
  nativeName: string;
  englishName: string;
  dir: "rtl" | "ltr";
  flag: string;
  calendar: "jalali" | "gregorian";
}

export const CULTURES: CultureInfo[] = [
  { code: "fa", nativeName: "فارسی", englishName: "Persian", dir: "rtl", flag: "🇮🇷", calendar: "jalali" },
  { code: "en", nativeName: "English", englishName: "English", dir: "ltr", flag: "🇬🇧", calendar: "gregorian" },
  { code: "ar", nativeName: "العربية", englishName: "Arabic", dir: "rtl", flag: "🇸🇦", calendar: "gregorian" },
  { code: "es", nativeName: "Español", englishName: "Spanish", dir: "ltr", flag: "🇪🇸", calendar: "gregorian" },
  { code: "de", nativeName: "Deutsch", englishName: "German", dir: "ltr", flag: "🇩🇪", calendar: "gregorian" },
  { code: "nl", nativeName: "Nederlands", englishName: "Dutch", dir: "ltr", flag: "🇳🇱", calendar: "gregorian" },
  { code: "it", nativeName: "Italiano", englishName: "Italian", dir: "ltr", flag: "🇮🇹", calendar: "gregorian" },
  { code: "fr", nativeName: "Français", englishName: "French", dir: "ltr", flag: "🇫🇷", calendar: "gregorian" },
  { code: "pt", nativeName: "Português", englishName: "Portuguese", dir: "ltr", flag: "🇵🇹", calendar: "gregorian" },
];

export function isRtlCulture(culture: CultureCode): boolean {
  return culture === "fa" || culture === "ar";
}

export function isCultureCode(value: unknown): value is CultureCode {
  return typeof value === "string" && CULTURES.some((culture) => culture.code === value);
}

export function getBrandName(culture: CultureCode): string {
  if (culture === "fa") return "پی‌رنگ";
  if (culture === "ar") return "بي‌رنگ";
  return "Peyrang";
}

export function getMascotName(culture: CultureCode): string {
  if (culture === "fa") return "پی‌رنگ خان";
  if (culture === "ar") return "بي‌رنگ خان";
  return "Peyrang Khan";
}
