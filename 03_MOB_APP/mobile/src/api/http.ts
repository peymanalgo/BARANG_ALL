import { SERVER_CONFIG, resolveBaseUrl, gatewayBaseUrl, ApiEndpointMode } from "../config/endpoints";
import { randomIdempotencyKey } from "../utils/format";
import { secureGet } from "../utils/storage";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface ApiError {
  status: number;
  code: string | null;
  title: string | null;
  detail: string | null;
  featureCode?: string | null;
  raw?: unknown;
}

export interface RequestOptions {
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  headers?: Record<string, string>;
  idempotent?: boolean;
  timeoutMs?: number;
  responseType?: "json" | "text" | "blob";
  token?: string | null;
  mode?: ApiEndpointMode;
}

const TOKEN_STORAGE_KEY = "barang.mobile.token";
const UNAUTHORIZED_LISTENERS = new Set<(err: ApiError) => void>();
let activeMode: ApiEndpointMode = SERVER_CONFIG.DEFAULT_MODE;
let customGatewayUrl: string | undefined;

export function setApiMode(mode: ApiEndpointMode, gatewayUrl?: string): void {
  activeMode = mode;
  customGatewayUrl = gatewayUrl;
}

export function getApiMode(): ApiEndpointMode {
  return activeMode;
}

/** Base URL the next request will be sent to ("" = same-origin gateway on web). */
export function currentBaseUrl(): string {
  return resolveBaseUrl(activeMode, customGatewayUrl);
}

export function onUnauthorized(listener: (err: ApiError) => void): () => void {
  UNAUTHORIZED_LISTENERS.add(listener);
  return () => UNAUTHORIZED_LISTENERS.delete(listener);
}

function buildQuery(query?: RequestOptions["query"]): string {
  if (!query) return "";
  const parts: string[] = [];
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  }
  return parts.length ? `?${parts.join("&")}` : "";
}

function makeApiError(status: number, payload: unknown, networkMessage?: string): ApiError {
  const record = (payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {});
  const errorString = typeof record.error === "string" ? record.error : null;
  return {
    status,
    code: (typeof record.code === "string" && record.code) || errorString || null,
    title: (typeof record.title === "string" && record.title) || errorString || networkMessage || null,
    detail:
      (typeof record.detail === "string" && record.detail) ||
      (typeof record.description === "string" && record.description) ||
      null,
    featureCode: typeof record.featureCode === "string" ? record.featureCode : null,
    raw: payload,
  };
}

async function parseResponse(res: Response, responseType: RequestOptions["responseType"]): Promise<unknown> {
  if (responseType === "blob") return res.blob();
  if (responseType === "text") return res.text();
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function executeOnce(
  method: HttpMethod,
  path: string,
  options: RequestOptions,
  baseUrl: string,
  extraHeaders: Record<string, string> = {}
): Promise<{ status: number; data: unknown; ok: boolean }> {
  const isForm = typeof FormData !== "undefined" && options.body instanceof FormData;
  const headers: Record<string, string> = {
    "X-Company-ID": SERVER_CONFIG.COMPANY_ID,
    Accept: "application/json",
    ...extraHeaders,
    ...options.headers,
  };

  const token = options.token !== undefined ? options.token : await secureGet(TOKEN_STORAGE_KEY);
  if (token) headers.Authorization = `Bearer ${token}`;

  let body: BodyInit | undefined;
  if (options.body !== undefined && options.body !== null) {
    if (isForm) {
      body = options.body as FormData;
    } else if (typeof options.body === "string") {
      body = options.body;
      if (!headers["Content-Type"]) headers["Content-Type"] = "application/json";
    } else {
      body = JSON.stringify(options.body);
      headers["Content-Type"] = headers["Content-Type"] || "application/json";
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 30000);
  try {
    const res = await fetch(`${baseUrl}/api/v1${path}${buildQuery(options.query)}`, {
      method,
      headers,
      body,
      signal: controller.signal,
    });
    const data = await parseResponse(res, options.responseType);
    return { status: res.status, data, ok: res.ok };
  } finally {
    clearTimeout(timer);
  }
}

function isApiError(value: unknown): value is ApiError {
  return typeof value === "object" && value !== null && "status" in value && "raw" in value;
}

function isRetryableStatus(status: number): boolean {
  return status === 502 || status === 503 || status === 504;
}

function toNetworkError(caught: unknown): ApiError {
  const name = (caught as { name?: string } | null)?.name;
  return makeApiError(0, null, name === "AbortError" ? "Request timed out" : ((caught as Error)?.message || "Network error"));
}

/** A failover attempt must answer quickly or not at all: an unreachable address must not hold the request for the full timeout. */
const FAILOVER_TIMEOUT_MS = 12000;
/** After a successful failover the working address is tried first for this long, so a dead primary is not hit by every request. */
const STICKY_MS = 5 * 60 * 1000;

let preferred: { mode: ApiEndpointMode; base: string; until: number } | null = null;

/**
 * The other addresses a request may travel by, in order of preference (none for the local Core).
 * The VPS is reached by its domain first; the static IP is the second way in when the domain does not
 * resolve or is filtered. On native the IP only completes the TLS handshake once the VPS certificate
 * covers it, so the gateway address is kept as a third way where it differs from the domain.
 */
function failoverBases(mode: ApiEndpointMode): string[] {
  if (mode === "local") return [];
  const gateway = gatewayBaseUrl(customGatewayUrl);
  const list = mode === "gateway" ? [SERVER_CONFIG.ERP_PRIMARY_URL, SERVER_CONFIG.ERP_FALLBACK_IP_URL] : [SERVER_CONFIG.ERP_FALLBACK_IP_URL, gateway];
  return list.filter((base, index) => base !== "" && list.indexOf(base) === index);
}

/**
 * A request is repeated on another address only when a repeat cannot do anything twice:
 * reads, and writes that carry an Idempotency-Key (Core answers a repeated key with the first result).
 */
function safeToReplay(method: HttpMethod, options: RequestOptions): boolean {
  return method === "GET" || Boolean(options.headers?.["Idempotency-Key"]);
}

/**
 * The address a write that cannot be repeated travels by. A read of the same path goes first: it changes nothing on
 * the server, and an address that answers it — with any status — can take the write. Otherwise the first write after
 * a quiet while went to the first address of the build, which cannot complete its handshake on phones, and the
 * customer saw a network error (the sign-in code, for example).
 */
async function firstAnsweringBase(path: string, bases: string[], extraHeaders: Record<string, string>): Promise<string | null> {
  for (const base of bases) {
    try {
      await executeOnce("GET", path, { timeoutMs: FAILOVER_TIMEOUT_MS, token: null }, base, extraHeaders);
      return base;
    } catch {
      // Nothing came back from this address at all: the next one is asked
    }
  }
  return null;
}

async function request<T>(method: HttpMethod, path: string, requestOptions: RequestOptions = {}): Promise<T> {
  const mode = requestOptions.mode ?? activeMode;
  const configuredBase = resolveBaseUrl(mode, customGatewayUrl);
  const extraHeaders: Record<string, string> =
    mode === "local" && isGatewayBase(configuredBase) ? { "X-Upstream-Mode": "local" } : {};

  // One key per user-initiated call, shared by every transport attempt, so Core can dedupe a retry
  const options: RequestOptions =
    requestOptions.idempotent && !requestOptions.headers?.["Idempotency-Key"]
      ? { ...requestOptions, headers: { ...requestOptions.headers, "Idempotency-Key": randomIdempotencyKey("mob") } }
      : requestOptions;

  const now = Date.now();
  const sticky = preferred && preferred.mode === mode && preferred.until > now ? preferred.base : null;
  let startBase = sticky !== null && failoverBases(mode).includes(sticky) ? sticky : configuredBase;
  let alternates = [configuredBase, ...failoverBases(mode)].filter((base, index, list) => base !== startBase && list.indexOf(base) === index);

  if (!safeToReplay(method, options) && sticky === null && alternates.length > 0) {
    const base = await firstAnsweringBase(path, [startBase, ...alternates], extraHeaders);
    if (base !== null) {
      preferred = { mode, base, until: now + STICKY_MS };
      if (base !== startBase) {
        startBase = base;
        alternates = [];
      }
    }
  }

  const notifyUnauthorized = (err: ApiError) => {
    if (err.status === 401) UNAUTHORIZED_LISTENERS.forEach((listener) => listener(err));
  };

  try {
    const first = await executeOnce(method, path, options, startBase, extraHeaders);
    if (startBase !== configuredBase) preferred = { mode, base: startBase, until: now + STICKY_MS };
    if (first.ok) return first.data as T;
    const err = makeApiError(first.status, first.data);
    notifyUnauthorized(err);
    throw err;
  } catch (caught) {
    const original = isApiError(caught) ? caught : toNetworkError(caught);
    // Only a missing answer (network failure, or an edge/bad-gateway status) is worth another address
    const transportFailure = !isApiError(caught) || isRetryableStatus(caught.status);
    if (!transportFailure || !safeToReplay(method, options) || alternates.length === 0) throw original;

    let lastError = original;
    for (const base of alternates) {
      try {
        const attempt = await executeOnce(method, path, { ...options, timeoutMs: Math.min(options.timeoutMs ?? 30000, FAILOVER_TIMEOUT_MS) }, base, extraHeaders);
        if (attempt.ok) {
          preferred = { mode, base, until: Date.now() + STICKY_MS };
          return attempt.data as T;
        }
        lastError = makeApiError(attempt.status, attempt.data);
        notifyUnauthorized(lastError);
        // The server itself answered: this address works and the problem is the request, not the route
        if (!isRetryableStatus(attempt.status)) break;
      } catch (attemptCaught) {
        lastError = toNetworkError(attemptCaught);
      }
    }
    throw lastError;
  }
}

function isGatewayBase(base: string): boolean {
  // An empty base means same-origin, which only exists on web and is always the gateway there.
  return base === "" || base === gatewayBaseUrl(customGatewayUrl);
}

export const api = {
  get: <T>(path: string, query?: RequestOptions["query"], options?: Omit<RequestOptions, "query">) =>
    request<T>("GET", path, { ...options, query }),
  post: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, "body">) =>
    request<T>("POST", path, { ...options, body }),
  put: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, "body">) =>
    request<T>("PUT", path, { ...options, body }),
  del: <T>(path: string, options?: RequestOptions) => request<T>("DELETE", path, options),
};
