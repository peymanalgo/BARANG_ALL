import Constants from "expo-constants";
import { Platform } from "react-native";

/**
 * `gateway` — through the Mobile BFF (same-origin on web, EXPO_PUBLIC_GATEWAY_URL on native). The gateway
 *             owns the secure domain -> static-IP failover for the web build.
 * `vps`     — direct HTTPS to the ERP domain (native). The VPS certificate has no IP SAN, so the static
 *             IP is a working second address on native only once the certificate covers it.
 * `local`   — local Core API (native emulator dev); on web this is routed through the gateway.
 */
export type ApiEndpointMode = "gateway" | "vps" | "local";

const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, string | undefined>;

function firstConfigured(...values: (string | undefined)[]): string {
  return (values.find((v) => typeof v === "string" && v.trim() !== "") || "").replace(/\/+$/, "");
}

export const SERVER_CONFIG = {
  /** Primary VPS ERP domain serving BARANG Core API */
  ERP_PRIMARY_URL: firstConfigured(process.env.EXPO_PUBLIC_ERP_PRIMARY_URL, extra.erpPrimaryUrl, "https://erp-barang.ir"),

  /** Static IP of the same VPS: the second address when the domain does not answer (see http.ts failoverBases) */
  ERP_FALLBACK_IP_URL: firstConfigured(process.env.EXPO_PUBLIC_ERP_FALLBACK_IP_URL, extra.erpFallbackIpUrl, "https://94.184.41.49"),

  /** Docker Mobile BFF / API Gateway. Empty = same-origin (web). */
  GATEWAY_URL: firstConfigured(process.env.EXPO_PUBLIC_GATEWAY_URL, extra.gatewayUrl),

  LOCAL_CORE_URL: firstConfigured(process.env.EXPO_PUBLIC_LOCAL_CORE_URL, extra.localCoreUrl, "http://10.0.2.2:8080"),

  /** BARANG Iran company context (X-Company-ID) */
  COMPANY_ID: process.env.EXPO_PUBLIC_COMPANY_ID || extra.companyId || "42f0e459-6095-45bb-aa13-f38126d91d9c",

  DEFAULT_MODE: (process.env.EXPO_PUBLIC_API_MODE || extra.apiMode || (Platform.OS === "web" ? "gateway" : "vps")) as ApiEndpointMode,
};

export function gatewayBaseUrl(customGateway?: string): string {
  return (customGateway ?? SERVER_CONFIG.GATEWAY_URL).replace(/\/+$/, "");
}

export function resolveBaseUrl(mode: ApiEndpointMode, customGateway?: string): string {
  if (mode === "vps") return SERVER_CONFIG.ERP_PRIMARY_URL;
  if (mode === "local") {
    return Platform.OS === "web" ? gatewayBaseUrl(customGateway) : SERVER_CONFIG.LOCAL_CORE_URL;
  }
  return gatewayBaseUrl(customGateway);
}

const LOOPBACK_MEDIA =
  /^https?:\/\/(?:127\.0\.0\.1|localhost|host\.docker\.internal)(?::\d{1,5})?\/barang-public\//i;

/** Absolute-izes relative URLs and routes MinIO loopback media through the gateway proxy on web. */
export function resolveMediaUrl(url: string | null | undefined, baseUrl: string): string | null {
  if (!url) return null;
  if (/^(data|blob|file):/i.test(url)) return url;
  if (url.startsWith("/")) return baseUrl ? `${baseUrl}${url}` : url;
  if (Platform.OS === "web" && LOOPBACK_MEDIA.test(url)) {
    return `${baseUrl}/media-proxy?u=${encodeURIComponent(url)}`;
  }
  return url;
}

/**
 * URL for drawing an image on a web canvas. A canvas that reads a cross-origin image without CORS
 * headers becomes tainted and cannot be exported, so such images go through the same-origin media proxy.
 */
export function canvasSafeUrl(url: string): string {
  if (Platform.OS !== "web" || typeof window === "undefined" || /^(data|blob):/i.test(url)) return url;
  try {
    const target = new URL(url, window.location.href);
    if (target.origin === window.location.origin) return url;
    return `${gatewayBaseUrl()}/media-proxy?u=${encodeURIComponent(url)}`;
  } catch {
    return url;
  }
}
