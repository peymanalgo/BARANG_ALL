import express, { Request, Response } from "express";
import cors from "cors";
import http from "node:http";
import https from "node:https";
import { URL } from "node:url";

const PORT = Number(process.env.PORT || 8090);
// Containers need 0.0.0.0 to be reached through their published port; started directly on a server the gateway binds
// to the loopback only (HOST=127.0.0.1), so the port is not open to the network
const HOST = process.env.HOST || "0.0.0.0";
const ERP_PRIMARY_URL = (process.env.ERP_PRIMARY_URL || "https://erp-barang.ir").replace(/\/+$/, "");
const ERP_FALLBACK_IP_URL = (process.env.ERP_FALLBACK_IP_URL || "https://94.184.41.49").replace(/\/+$/, "");
const LOCAL_CORE_API_URL = (process.env.LOCAL_CORE_API_URL || "http://host.docker.internal:8080").replace(/\/+$/, "");
// The company the deployment serves - reported by /health, and what the web build is built for. It is not sent
// to Core: a request without a session must not name a company, and a session carries its own.
const DEFAULT_COMPANY_ID = process.env.DEFAULT_COMPANY_ID || "42f0e459-6095-45bb-aa13-f38126d91d9c";
const API_TARGET_MODE = (process.env.API_TARGET_MODE || "auto").toLowerCase(); // auto | vps | vps-ip | local
const PROBE_PATH = "/api/v1/public/features/store";
const UPSTREAM_CACHE_TTL_MS = 15_000;
/** Base URL to fetch loopback media from when the gateway cannot reach 127.0.0.1 itself (e.g. "http://minio:9000"). Empty = as written in the URL. */
const MEDIA_SOURCE_BASE_URL = (process.env.MEDIA_SOURCE_BASE_URL || "").replace(/\/+$/, "");

const primaryHostname = new URL(ERP_PRIMARY_URL).hostname;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** "minio.example.ir", "minio.example.ir:9000" or "http://minio.example.ir:9000" -> "minio.example.ir"; anything else -> "" */
function parseHostName(entry: string): string {
  const withoutScheme = entry.trim().toLowerCase().replace(/^[a-z][a-z0-9+.-]*:\/\//, "");
  const host = withoutScheme.replace(/:\d+$/, "");
  return /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/.test(host) ? host : "";
}

function hostListFromEnv(name: string): string[] {
  const hosts: string[] = [];
  for (const entry of (process.env[name] || "").split(",")) {
    if (!entry.trim()) continue;
    const host = parseHostName(entry);
    if (host) hosts.push(host);
    else console.warn(`[barang-mobile-gateway] ${name}: "${entry.trim()}" is not a host name and is ignored`);
  }
  return hosts;
}

/**
 * Hosts whose /barang-public/ addresses in the answers of Core are served through /media-proxy instead. Core writes
 * the address of its object storage as configured (FileStorage:PublicEndpoint), by default its own loopback, which
 * no device can reach. A deployment that publishes MinIO under another address names it in MEDIA_REWRITE_HOSTS.
 */
const MEDIA_REWRITE_HOSTS = new Set(["127.0.0.1", "localhost", "host.docker.internal", ...hostListFromEnv("MEDIA_REWRITE_HOSTS")]);

/**
 * Hosts the media proxy may fetch from (GET, /barang-public/ only). Same-origin delivery keeps canvas compositing
 * in the web app untainted. Add further hosts through MEDIA_ALLOWED_HOSTS.
 */
const MEDIA_ALLOWED_HOSTS = new Set([
  ...MEDIA_REWRITE_HOSTS,
  primaryHostname,
  new URL(ERP_FALLBACK_IP_URL).hostname,
  ...hostListFromEnv("MEDIA_ALLOWED_HOSTS"),
]);


const httpAgent = new http.Agent({ keepAlive: true });
const httpsAgent = new https.Agent({ keepAlive: true });

function isIpHost(hostname: string): boolean {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname);
}

function requestOptionsFor(targetUrl: string, method: string, headers: Record<string, string>, timeoutMs: number) {
  const parsed = new URL(targetUrl);
  const isHttps = parsed.protocol === "https:";
  const isIp = isIpHost(parsed.hostname);
  const reqHeaders: Record<string, string> = { ...headers };
  if (isIp) {
    // The certificate on the VPS is issued for the domain only (SAN: erp-barang.ir, www.erp-barang.ir),
    // so the IP connection must present the domain in SNI and Host to be verified, never by disabling TLS checks.
    reqHeaders.host = primaryHostname;
  }
  return {
    protocol: parsed.protocol,
    hostname: parsed.hostname,
    port: parsed.port || (isHttps ? 443 : 80),
    path: parsed.pathname + parsed.search,
    method,
    headers: reqHeaders,
    agent: isHttps ? httpsAgent : httpAgent,
    servername: isIp ? primaryHostname : undefined,
    timeout: timeoutMs,
  };
}

interface UpstreamResponse {
  statusCode: number;
  headers: http.IncomingHttpHeaders;
  body: Buffer;
}

function rawHttpRequest(
  targetUrl: string,
  method: string,
  headers: Record<string, string>,
  body?: Buffer,
  timeoutMs = 15000
): Promise<UpstreamResponse> {
  return new Promise((resolve, reject) => {
    const isHttps = targetUrl.startsWith("https:");
    const transport = isHttps ? https : http;
    const req = transport.request(requestOptionsFor(targetUrl, method, headers, timeoutMs), (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => chunks.push(chunk));
      res.on("end", () => {
        resolve({ statusCode: res.statusCode || 502, headers: res.headers, body: Buffer.concat(chunks) });
      });
    });
    req.on("timeout", () => req.destroy(new Error(`Upstream timeout after ${timeoutMs}ms`)));
    req.on("error", reject);
    if (body && body.length > 0) req.write(body);
    req.end();
  });
}

export interface ProbeResult {
  url: string;
  apiReady: boolean;
  statusCode: number;
  latencyMs: number;
  error?: string;
}

async function probeTarget(baseUrl: string): Promise<ProbeResult> {
  const started = Date.now();
  try {
    // No company named: Core would refuse the probe outside development, and the route is public anyway
    const res = await rawHttpRequest(`${baseUrl}${PROBE_PATH}`, "GET", { accept: "application/json" }, undefined, 4000);
    const contentType = String(res.headers["content-type"] || "");
    return {
      url: baseUrl,
      apiReady: res.statusCode === 200 && contentType.includes("application/json"),
      statusCode: res.statusCode,
      latencyMs: Date.now() - started,
    };
  } catch (err) {
    return {
      url: baseUrl,
      apiReady: false,
      statusCode: 0,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

let cachedUpstream: { url: string; source: string; checkedAt: number } | null = null;

function remember(url: string, source: string) {
  cachedUpstream = { url, source, checkedAt: Date.now() };
  return cachedUpstream;
}

async function resolveUpstream(overrideMode?: string): Promise<{ url: string; source: string }> {
  const mode = (overrideMode || API_TARGET_MODE).toLowerCase();
  if (mode === "vps") return { url: ERP_PRIMARY_URL, source: "vps-primary" };
  if (mode === "vps-ip") return { url: ERP_FALLBACK_IP_URL, source: "vps-ip" };
  if (mode === "local") return { url: LOCAL_CORE_API_URL, source: "local-core" };

  if (cachedUpstream && Date.now() - cachedUpstream.checkedAt < UPSTREAM_CACHE_TTL_MS) {
    return { url: cachedUpstream.url, source: cachedUpstream.source };
  }
  if ((await probeTarget(ERP_PRIMARY_URL)).apiReady) return remember(ERP_PRIMARY_URL, "vps-primary");
  if ((await probeTarget(ERP_FALLBACK_IP_URL)).apiReady) return remember(ERP_FALLBACK_IP_URL, "vps-ip");
  if ((await probeTarget(LOCAL_CORE_API_URL)).apiReady) return remember(LOCAL_CORE_API_URL, "local-core");
  // Remember the negative answer too, otherwise every request would pay for three failed probes
  return remember(ERP_PRIMARY_URL, "vps-primary-unconfirmed");
}

const MEDIA_URL_PATTERN = new RegExp(
  `https?://(?:${[...MEDIA_REWRITE_HOSTS].map(escapeRegExp).join("|")})(?::\\d{1,5})?/barang-public/[^"\\\\\\s)]+`,
  "g"
);

const app = express();
app.set("trust proxy", 1);
app.use(
  cors({
    origin: true,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Authorization",
      "Content-Type",
      "X-Company-ID",
      "Idempotency-Key",
      "X-Correlation-ID",
      "X-Upstream-Mode",
      "Accept",
      "Accept-Language",
    ],
  })
);
// Raw body so JSON and multipart/form-data reach Core byte-for-byte
app.use("/api", express.raw({ type: "*/*", limit: "25mb" }));

function publicBaseFor(req: Request): string {
  const configured = (process.env.PUBLIC_GATEWAY_BASE_URL || "").replace(/\/+$/, "");
  if (configured) return configured;
  return `${req.protocol}://${req.get("host")}`;
}

/** Rewrites object-storage addresses (unreachable from devices) to this gateway's same-origin media proxy. */
function rewriteLoopbackMedia(raw: string, publicBase: string): string {
  return raw.replace(MEDIA_URL_PATTERN, (match) => {
    const proxied = `${publicBase}/media-proxy?u=${encodeURIComponent(match)}`;
    return JSON.stringify(proxied).slice(1, -1);
  });
}

/** Liveness for the container health check: answers at once and never waits for an upstream probe. */
app.get("/healthz", (_req: Request, res: Response) => {
  res.json({ status: "ok", service: "barang-mobile-gateway", mode: API_TARGET_MODE, timestampUtc: new Date().toISOString() });
});

app.get("/health", async (_req: Request, res: Response) => {
  const active = await resolveUpstream();
  res.json({
    status: "healthy",
    service: "barang-mobile-gateway",
    mode: API_TARGET_MODE,
    activeUpstream: active.url,
    activeSource: active.source,
    defaultCompanyId: DEFAULT_COMPANY_ID,
    timestampUtc: new Date().toISOString(),
  });
});

app.get("/gateway/status", async (_req: Request, res: Response) => {
  const probes = {
    vpsPrimary: await probeTarget(ERP_PRIMARY_URL),
    vpsFallbackIp: await probeTarget(ERP_FALLBACK_IP_URL),
    localCore: await probeTarget(LOCAL_CORE_API_URL),
  };
  const active = await resolveUpstream();
  res.json({ mode: API_TARGET_MODE, activeUpstream: active.url, activeSource: active.source, probes });
});

app.get("/media-proxy", async (req: Request, res: Response) => {
  const raw = String(req.query.u || "");
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    res.status(400).json({ code: "media.invalid_url", title: "Malformed media URL" });
    return;
  }
  const isAllowed = MEDIA_ALLOWED_HOSTS.has(parsed.hostname.toLowerCase());
  if ((parsed.protocol !== "http:" && parsed.protocol !== "https:") || !isAllowed || !parsed.pathname.startsWith("/barang-public/")) {
    res.status(400).json({ code: "media.invalid_url", title: "Media URL host or path is not allowed" });
    return;
  }

  try {
    // Core addresses its object storage as 127.0.0.1:<port>; inside a container that is the container
    // itself, so a deployment can name the address the storage is really reachable at.
    const source = MEDIA_SOURCE_BASE_URL
      ? `${MEDIA_SOURCE_BASE_URL}${parsed.pathname}${parsed.search}`
      : parsed.toString();
    const upstream = await rawHttpRequest(source, "GET", { accept: "*/*" }, undefined, 15000);
    if (!upstream.headers["content-type"]) res.status(502).json({ code: "media.proxy_error", title: "Unexpected media response" });
    else {
      res.status(upstream.statusCode);
      res.setHeader("Content-Type", String(upstream.headers["content-type"]));
      res.setHeader("Cache-Control", "public, max-age=86400");
      res.send(upstream.body);
    }
  } catch (err) {
    res.status(502).json({
      code: "media.proxy_error",
      title: "Unable to fetch media asset",
      detail: err instanceof Error ? err.message : String(err),
    });
  }
});

/** Response headers of Core that matter to the app beside the content type (a file download's name, a 429's retry time). */
const FORWARDED_RESPONSE_HEADERS = ["content-disposition", "content-language", "etag", "last-modified", "retry-after"];

function sendUpstream(res: Response, upstream: UpstreamResponse, source: string, publicBase: string) {
  const contentType = String(upstream.headers["content-type"] || "");
  res.status(upstream.statusCode);
  if (contentType) res.setHeader("Content-Type", contentType);
  res.setHeader("X-Gateway-Upstream", source);
  for (const name of FORWARDED_RESPONSE_HEADERS) {
    const value = upstream.headers[name];
    if (value) res.setHeader(name, Array.isArray(value) ? value.join(", ") : String(value));
  }
  const correlationId = upstream.headers["x-correlation-id"];
  if (correlationId) res.setHeader("X-Correlation-ID", String(correlationId));
  if (contentType.includes("application/json")) {
    res.send(rewriteLoopbackMedia(upstream.body.toString("utf8"), publicBase));
  } else {
    res.send(upstream.body);
  }
}

app.all("/api/*", async (req: Request, res: Response) => {
  const overrideMode = req.header("x-upstream-mode") || undefined;
  const active = await resolveUpstream(overrideMode);
  const forwardHeaders: Record<string, string> = {};

  for (const key of ["authorization", "content-type", "idempotency-key", "x-correlation-id", "accept", "accept-language"]) {
    const val = req.header(key);
    if (val) forwardHeaders[key] = val;
  }
  // Core outside development refuses a request that names a company without a session (401): public endpoints
  // answer for the public company of the deployment, a customer belongs to the company of the token. The app sends
  // the header with every request, so it is passed on only next to a session.
  const companyId = req.header("x-company-id");
  if (companyId && forwardHeaders.authorization) forwardHeaders["x-company-id"] = companyId;

  const rawBody = Buffer.isBuffer(req.body) ? req.body : undefined;
  if (rawBody && rawBody.length > 0) forwardHeaders["content-length"] = String(rawBody.length);

  const forward = (baseUrl: string) => rawHttpRequest(`${baseUrl}${req.originalUrl}`, req.method, forwardHeaders, rawBody, 30000);
  const publicBase = publicBaseFor(req);
  const canFailOverToIp = active.url === ERP_PRIMARY_URL;
  // A dropped connection gives no way to know whether Core applied a write, so only requests Core can
  // dedupe (safe methods, or any method carrying an Idempotency-Key) are replayed on the second path.
  const replayable = req.method === "GET" || req.method === "HEAD" || Boolean(forwardHeaders["idempotency-key"]);

  try {
    const upstream = await forward(active.url);
    // 502/503/504 come from the edge, meaning Core never saw the request
    if (canFailOverToIp && isBadGateway(upstream.statusCode)) {
      sendUpstream(res, await forward(ERP_FALLBACK_IP_URL), "vps-ip", publicBase);
      return;
    }
    sendUpstream(res, upstream, active.source, publicBase);
  } catch (err) {
    if (canFailOverToIp && replayable) {
      try {
        sendUpstream(res, await forward(ERP_FALLBACK_IP_URL), "vps-ip", publicBase);
        return;
      } catch {
        // Report the primary failure below
      }
    }
    res.status(502).json({
      code: "gateway.upstream_unreachable",
      title: "Unable to reach BARANG Core API",
      detail: err instanceof Error ? err.message : String(err),
      upstream: active.url,
    });
  }
});

function isBadGateway(status: number): boolean {
  return status === 502 || status === 503 || status === 504;
}

app.listen(PORT, HOST, () => {
  console.log(
    `[barang-mobile-gateway] listening on ${HOST}:${PORT} | mode=${API_TARGET_MODE} | primary=${ERP_PRIMARY_URL} | ip=${ERP_FALLBACK_IP_URL} | local=${LOCAL_CORE_API_URL}`
  );
});
