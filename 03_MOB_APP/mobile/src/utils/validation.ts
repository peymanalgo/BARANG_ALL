import { normalizeDigits } from "./format";

// Same rules as the B2C login/register pages
export const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const MOBILE_PATTERN = /^0\d{10}$/;

/** Folds Persian/Arabic digits to Latin and drops spaces and hyphens, as stored for the account. */
export function normalizeTarget(value: string): string {
  return normalizeDigits(value).replace(/ /g, "").replace(/-/g, "").trim();
}

export function isValidTarget(value: string): boolean {
  return EMAIL_PATTERN.test(value) || MOBILE_PATTERN.test(normalizeTarget(value));
}

export function isValidMobile(value: string): boolean {
  return MOBILE_PATTERN.test(normalizeTarget(value));
}

export function maskTarget(value: string): string {
  const at = value.indexOf("@");
  if (at > 0) {
    const local = value.slice(0, at);
    return `${local.slice(0, 1)}***${value.slice(at)}`;
  }
  if (value.length >= 8) return `${value.slice(0, 4)}***${value.slice(-4)}`;
  return `${value.slice(0, 1)}***`;
}

export function passwordMeetsPolicy(password: string): boolean {
  return password.length >= 9 && /[A-Z]/.test(password) && /[a-z]/.test(password) && /\d/.test(password);
}
