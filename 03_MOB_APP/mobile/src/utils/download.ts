/**
 * Files that need the bearer token. Web gets an object URL; native downloads into the app cache
 * and works with the file URI, so large print files never travel through the JS bridge as base64.
 */
import { Platform } from "react-native";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system/legacy";
import { secureGet } from "./storage";

export interface AuthorizedRequest {
  url: string;
  headers?: Record<string, string>;
  /** Adds the session bearer token to the headers. */
  authenticated?: boolean;
}

const TOKEN_STORAGE_KEY = "barang.mobile.token";
const cache = new Map<string, string>();

async function withSession(request: AuthorizedRequest): Promise<Record<string, string>> {
  const headers: Record<string, string> = { ...request.headers };
  if (request.authenticated) {
    const token = await secureGet(TOKEN_STORAGE_KEY);
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

const safeName = (fileName: string): string => fileName.replace(/[^\w.\-]+/g, "_") || "file";

/**
 * Makes the resource available as a local URI (object URL on web, cached file on native).
 * Results are kept for the lifetime of the app session.
 */
export async function loadAuthorizedFile(request: AuthorizedRequest, fileName: string): Promise<string | null> {
  const cached = cache.get(request.url);
  if (cached) return cached;
  const headers = await withSession(request);
  if (Platform.OS === "web") {
    const response = await fetch(request.url, { headers });
    if (!response.ok) return null;
    const url = URL.createObjectURL(await response.blob());
    cache.set(request.url, url);
    return url;
  }
  const target = `${FileSystem.cacheDirectory ?? ""}${safeName(fileName)}`;
  const result = await FileSystem.downloadAsync(request.url, target, { headers });
  if (result.status !== 200) return null;
  cache.set(request.url, result.uri);
  return result.uri;
}

/**
 * Hands a file to the customer: a browser download on web, the system share sheet on native
 * (save to Files, Drive, …), which is how a mobile app "downloads".
 */
export async function saveAuthorizedFile(request: AuthorizedRequest, fileName: string, mimeType: string): Promise<void> {
  const uri = await loadAuthorizedFile(request, fileName);
  if (!uri) throw new Error("download-failed");
  if (Platform.OS === "web") {
    const link = document.createElement("a");
    link.href = uri;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    return;
  }
  if (!(await Sharing.isAvailableAsync())) throw new Error("sharing-unavailable");
  await Sharing.shareAsync(uri, { mimeType, UTI: mimeType === "image/png" ? "public.png" : mimeType === "image/webp" ? "org.webmproject.webp" : "public.jpeg" });
}
