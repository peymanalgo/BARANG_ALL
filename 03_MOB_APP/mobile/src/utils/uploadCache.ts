import { Platform } from "react-native";
import { appStorageGet, appStorageSet } from "./storage";

interface UploadLike {
  uri: string;
  name?: string;
  type?: string;
}

/**
 * Core refuses a second upload of the very same bytes (file.duplicate_content) and does not tell which
 * stored version it already has. The app therefore remembers which uploaded content became which
 * file version, and reuses that version instead of uploading the same file again (for example when the
 * customer goes back from the review step and checks the same design out once more).
 */
const STORAGE_KEY = "barang.mobile.uploads";
const MAX_ENTRIES = 200;

const memory = new Map<string, string>();
let loaded = false;

async function load(): Promise<Map<string, string>> {
  if (loaded) return memory;
  loaded = true;
  try {
    const saved = JSON.parse((await appStorageGet(STORAGE_KEY)) ?? "{}") as Record<string, string>;
    for (const [key, value] of Object.entries(saved)) {
      if (typeof value === "string" && value) memory.set(key, value);
    }
  } catch {
    // A damaged cache starts empty
  }
  return memory;
}

async function save(): Promise<void> {
  while (memory.size > MAX_ENTRIES) {
    const oldest = memory.keys().next().value;
    if (oldest === undefined) break;
    memory.delete(oldest);
  }
  await appStorageSet(STORAGE_KEY, JSON.stringify(Object.fromEntries(memory)));
}

/** Identifies the content of a file as stably as the platform allows; null when it cannot be read. */
export async function uploadCacheKey(asset: UploadLike): Promise<string | null> {
  const uri = (asset.uri ?? "").trim();
  if (!uri) return null;
  if (Platform.OS === "web" && typeof crypto !== "undefined" && crypto.subtle) {
    try {
      const bytes = await (await fetch(uri)).arrayBuffer();
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      return `sha256:${Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
    } catch {
      // fall back to the address of the file
    }
  }
  // On a device the picker hands out a stable local address for the same image
  return `file:${asset.type ?? ""}:${asset.name ?? ""}:${uri}`;
}

export async function rememberedUpload(key: string | null): Promise<string | null> {
  if (!key) return null;
  return (await load()).get(key) ?? null;
}

export async function rememberUpload(key: string | null, fileVersionId: string): Promise<void> {
  if (!key || !fileVersionId) return;
  const cache = await load();
  cache.delete(key);
  cache.set(key, fileVersionId);
  await save();
}

export async function forgetUpload(key: string | null): Promise<void> {
  if (!key || !(await load()).delete(key)) return;
  await save();
}
