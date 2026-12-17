import { appStorageDelete, appStorageGet, appStorageSet } from "./storage";

/** B2C keeps the invitation in a 30-day `barang.ref` cookie; the app keeps the same window in storage. */
const REFERRAL_KEY = "barang.mobile.referral";
const REFERRAL_TTL_MS = 30 * 24 * 60 * 60 * 1000;

interface StoredReferral {
  code: string;
  savedAt: number;
}

export async function rememberReferral(rawCode: unknown): Promise<void> {
  if (typeof rawCode !== "string") return;
  const code = rawCode.trim().toUpperCase();
  if (code.length < 4 || code.length > 20) return;
  await appStorageSet(REFERRAL_KEY, JSON.stringify({ code, savedAt: Date.now() } satisfies StoredReferral));
}

/** The pending invitation code, or null when there is none or it has expired. */
export async function pendingReferral(): Promise<string | null> {
  try {
    const stored = JSON.parse((await appStorageGet(REFERRAL_KEY)) ?? "null") as StoredReferral | null;
    if (!stored?.code) return null;
    if (Date.now() - stored.savedAt > REFERRAL_TTL_MS) {
      await appStorageDelete(REFERRAL_KEY);
      return null;
    }
    return stored.code;
  } catch {
    return null;
  }
}

export async function clearReferral(): Promise<void> {
  await appStorageDelete(REFERRAL_KEY);
}
