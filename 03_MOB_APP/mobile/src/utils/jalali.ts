/**
 * Exact Jalali (Solar Hijri) <-> Gregorian calendar conversion and formatting.
 * Jalali is used exclusively for `fa`; Gregorian for all other 8 languages.
 */
import type { CultureCode } from "../i18n/types";
import { toLocaleDigits } from "./format";

export interface DateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

export const JALALI_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

export const JALALI_WEEKDAYS_SHORT = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

export const GREGORIAN_MONTHS: Record<string, string[]> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  ar: ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"],
  es: ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"],
  de: ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"],
  nl: ["Jan", "Feb", "Mrt", "Apr", "Mei", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dec"],
  it: ["Gen", "Feb", "Mar", "Apr", "Mag", "Giu", "Lug", "Ago", "Set", "Ott", "Nov", "Dic"],
  fr: ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"],
  pt: ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"],
};

function div(a: number, b: number): number {
  return Math.trunc(a / b);
}

function mod(a: number, b: number): number {
  return a - div(a, b) * b;
}

export function g2d(gy: number, gm: number, gd: number): number {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
    div(153 * mod(gm + 9, 12) + 2, 5) +
    gd -
    34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

export function d2g(jdn: number): DateParts {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const day = div(mod(i, 153), 5) + 1;
  const month = mod(div(i, 153), 12) + 1;
  const year = div(j, 1461) - 100100 + div(8 - month, 6);
  return { year, month, day };
}

function jalCal(jy: number): { leap: number; gy: number; march: number } {
  const breaks = [
    -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394,
    2456, 3178,
  ];
  const gy = jy + 621;
  let leapJ = -14;
  let jp = breaks[0];
  let jump = 0;

  for (let i = 1; i < breaks.length; i++) {
    const jm = breaks[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}

export function j2d(jy: number, jm: number, jd: number): number {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}

export function d2j(jdn: number): DateParts {
  const gy = d2g(jdn).year;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;
  let jm: number;
  let jd: number;
  if (k >= 0) {
    if (k <= 185) {
      jm = 1 + div(k, 31);
      jd = mod(k, 31) + 1;
      return { year: jy, month: jm, day: jd };
    } else {
      k -= 186;
    }
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  jm = 7 + div(k, 30);
  jd = mod(k, 30) + 1;
  return { year: jy, month: jm, day: jd };
}

export function gregorianToJalali(gy: number, gm: number, gd: number): DateParts {
  return d2j(g2d(gy, gm, gd));
}

export function jalaliToGregorian(jy: number, jm: number, jd: number): DateParts {
  return d2g(j2d(jy, jm, jd));
}

export function isJalaliLeapYear(jy: number): boolean {
  return jalCal(jy).leap === 0;
}

export function jalaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isJalaliLeapYear(jy) ? 30 : 29;
}

export function gregorianMonthLength(gy: number, gm: number): number {
  return new Date(gy, gm, 0).getDate();
}

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function toCanonicalIsoDate(g: DateParts): string {
  return `${g.year}-${pad2(g.month)}-${pad2(g.day)}`;
}

export function parseIsoDate(iso?: string | null): Date | null {
  if (!iso) return null;
  const text = iso.trim();
  // A bare date is that calendar day; a timestamp is shown in local time, like B2C AppDate.Format
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (dateOnly) return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
  const d = new Date(text);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatAppDate(iso: string | null | undefined, culture: CultureCode): string {
  const d = parseIsoDate(iso);
  if (!d) return "—";
  if (culture === "fa") {
    const j = gregorianToJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
    return toLocaleDigits(`${j.year}/${pad2(j.month)}/${pad2(j.day)}`, "fa");
  }
  // Every other culture gets the Gregorian date with Latin digits (B2C uses the invariant culture here)
  return `${d.getFullYear()}/${pad2(d.getMonth() + 1)}/${pad2(d.getDate())}`;
}

export function formatAppDateTime(iso: string | null | undefined, culture: CultureCode): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return formatAppDate(iso, culture);
  const datePart = formatAppDate(iso, culture);
  const timePart = toLocaleDigits(`${pad2(d.getHours())}:${pad2(d.getMinutes())}`, culture);
  return `${datePart} · ${timePart}`;
}

export function todayCanonical(): string {
  const now = new Date();
  return toCanonicalIsoDate({
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  });
}

export function jalaliToday(): DateParts {
  const now = new Date();
  return gregorianToJalali(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/** Year limits of the picker in the user's calendar (B2C datepicker.js: 1300–1500 Jalali, 1925–2100 Gregorian). */
export function calendarBounds(culture: CultureCode): { minYear: number; maxYear: number } {
  return culture === "fa" ? { minYear: 1300, maxYear: 1500 } : { minYear: 1925, maxYear: 2100 };
}

/**
 * Reads a date typed or picked as yyyy/mm/dd in the user's calendar (Jalali for `fa`, Gregorian
 * otherwise) and returns it as a Gregorian yyyy-MM-dd, or null when it is missing or impossible.
 */
export function parseUserDate(text: string, culture: CultureCode): string | null {
  const normalized = text.replace(/[۰-۹]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0)).replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660));
  const match = /^\s*(\d{3,4})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{1,2})\s*$/.exec(normalized);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (culture === "fa") {
    if (month < 1 || month > 12 || day < 1 || day > jalaliMonthLength(year, month)) return null;
    return toCanonicalIsoDate(jalaliToGregorian(year, month, day));
  }
  if (month < 1 || month > 12 || day < 1 || day > gregorianMonthLength(year, month)) return null;
  return toCanonicalIsoDate({ year, month, day });
}

export function formatInUserCalendar(iso: string | null | undefined, culture: CultureCode): string {
  const parsed = parseIsoDate(iso);
  if (!parsed) return "";
  const parts = culture === "fa" ? gregorianToJalali(parsed.getFullYear(), parsed.getMonth() + 1, parsed.getDate()) : { year: parsed.getFullYear(), month: parsed.getMonth() + 1, day: parsed.getDate() };
  return `${parts.year}/${pad2(parts.month)}/${pad2(parts.day)}`;
}

export const GREGORIAN_MONTH_NAMES: Record<string, string[]> = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  ar: ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"],
  es: ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"],
  de: ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"],
  nl: ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"],
  it: ["Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno", "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre"],
  fr: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"],
  pt: ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"],
};
