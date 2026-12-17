// Runs the built gateway (dist/server.js) against stub upstreams and checks what the app relies on it for.
//   npm test        (builds first)
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import http from "node:http";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const gatewayDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const COMPANY_ID = "11111111-2222-3333-4444-555555555555";
const PUBLIC_BASE = "https://erp.example";

const IMAGES = {
  loopback: "http://127.0.0.1:9000/barang-public/a.png",
  configured: "http://minio.example.ir:9000/barang-public/b.png",
  configuredWithScheme: "http://minio2.example.ir/barang-public/c.png",
  stranger: "http://other.example/barang-public/d.png",
  outsideBucket: "http://127.0.0.1:9000/private/e.png",
};

function freePort() {
  return new Promise((resolve, reject) => {
    const socket = net.createServer();
    socket.once("error", reject);
    socket.listen(0, "127.0.0.1", () => {
      const { port } = socket.address();
      socket.close(() => resolve(port));
    });
  });
}

function listen(server, port) {
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
}

function readBody(request) {
  return new Promise((resolve) => {
    const chunks = [];
    request.on("data", (chunk) => chunks.push(chunk));
    request.on("end", () => resolve(Buffer.concat(chunks)));
  });
}

const json = (response, status, body) => {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(body));
};

let core;
let corePort;
let mediaPort;
let media;
let gatewayPort;
let gateway;
let gatewayOutput = "";

before(async () => {
  corePort = await freePort();
  mediaPort = await freePort();
  gatewayPort = await freePort();

  // Stands in for the Core API: answers the paths of the tests and reports the request it received.
  core = http.createServer(async (request, response) => {
    // As Core outside development (CompanyContextMiddleware): a request that names a company (X-Company-ID)
    // without a session is refused; public endpoints answer for the public company of the deployment instead.
    if (request.headers["x-company-id"] && !request.headers.authorization) {
      return json(response, 401, { status: 401, code: "security.authentication.required", title: "Authentication required" });
    }
    const body = await readBody(request);
    const received = { method: request.method, url: request.url, headers: request.headers, body: body.toString("utf8") };
    const route = request.url.split("?")[0];
    if (route === "/api/v1/public/features/store") return json(response, 200, { ok: true });
    if (route === "/api/v1/echo") return json(response, 200, received);
    if (route === "/api/v1/public/catalog") return json(response, 200, { images: Object.values(IMAGES) });
    if (route === "/api/v1/ratelimited") {
      response.writeHead(429, { "Content-Type": "application/problem+json", "Retry-After": "30" });
      return response.end(JSON.stringify({ code: "rate_limited" }));
    }
    if (route === "/api/v1/file") {
      response.writeHead(200, {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": 'attachment; filename="a.pdf"',
        "X-Correlation-ID": "corr-1",
      });
      return response.end(Buffer.from("%PDF-1.4 stub", "latin1"));
    }
    response.writeHead(404);
    response.end();
  });
  await listen(core, corePort);

  // Stands in for the object storage behind Core's public endpoint.
  media = http.createServer((request, response) => {
    if (/^\/barang-public\/[abc]\.png$/.test(request.url)) {
      response.writeHead(200, { "Content-Type": "image/png" });
      return response.end(Buffer.from(`png:${request.url}`));
    }
    response.writeHead(404);
    response.end("missing");
  });
  await listen(media, mediaPort);

  gateway = spawn(process.execPath, ["dist/server.js"], {
    cwd: gatewayDir,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      PORT: String(gatewayPort),
      HOST: "127.0.0.1",
      API_TARGET_MODE: "local",
      LOCAL_CORE_API_URL: `http://127.0.0.1:${corePort}`,
      DEFAULT_COMPANY_ID: COMPANY_ID,
      PUBLIC_GATEWAY_BASE_URL: PUBLIC_BASE,
      MEDIA_SOURCE_BASE_URL: `http://127.0.0.1:${mediaPort}`,
      MEDIA_REWRITE_HOSTS: "minio.example.ir, http://minio2.example.ir:9001, not a host!",
      MEDIA_ALLOWED_HOSTS: "",
    },
  });
  gateway.stdout.on("data", (chunk) => (gatewayOutput += chunk));
  gateway.stderr.on("data", (chunk) => (gatewayOutput += chunk));

  const base = `http://127.0.0.1:${gatewayPort}`;
  for (let attempt = 0; attempt < 50; attempt++) {
    try {
      const response = await fetch(`${base}/healthz`, { signal: AbortSignal.timeout(1000) });
      if (response.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`gateway did not start:\n${gatewayOutput}`);
});

after(() => {
  gateway?.kill();
  // The gateway keeps its connections to Core alive; close() alone would wait for them
  core?.closeAllConnections();
  core?.close();
  media?.closeAllConnections();
  media?.close();
});

const base = () => `http://127.0.0.1:${gatewayPort}`;
const proxied = (url) => `${PUBLIC_BASE}/media-proxy?u=${encodeURIComponent(url)}`;

test("reports liveness at once and its upstream", async () => {
  const live = await (await fetch(`${base()}/healthz`)).json();
  assert.equal(live.status, "ok");
  const health = await (await fetch(`${base()}/health`)).json();
  assert.equal(health.mode, "local");
  assert.equal(health.activeUpstream, `http://127.0.0.1:${corePort}`);
  assert.equal(health.defaultCompanyId, COMPANY_ID);
});

test("serves storage addresses of the answers through the media proxy - loopback and configured hosts", async () => {
  const catalog = await (await fetch(`${base()}/api/v1/public/catalog`)).json();
  const expected = {
    loopback: proxied(IMAGES.loopback),
    configured: proxied(IMAGES.configured),
    configuredWithScheme: proxied(IMAGES.configuredWithScheme),
    stranger: IMAGES.stranger,
    outsideBucket: IMAGES.outsideBucket,
  };
  assert.deepEqual(catalog.images, Object.values(expected));
  assert.match(gatewayOutput, /MEDIA_REWRITE_HOSTS: "not a host!" is not a host name/);
});

test("fetches media from the configured source and refuses what it is not allowed to", async () => {
  const image = await fetch(`${base()}/media-proxy?u=${encodeURIComponent(IMAGES.loopback)}`);
  assert.equal(image.status, 200);
  assert.equal(image.headers.get("content-type"), "image/png");
  assert.equal(await image.text(), `png:/barang-public/a.png`);

  const configured = await fetch(`${base()}/media-proxy?u=${encodeURIComponent(IMAGES.configured)}`);
  assert.equal(configured.status, 200);

  for (const refused of [IMAGES.stranger, IMAGES.outsideBucket, "ftp://127.0.0.1/barang-public/a.png", "not a url"]) {
    const response = await fetch(`${base()}/media-proxy?u=${encodeURIComponent(refused)}`);
    assert.equal(response.status, 400, refused);
    assert.equal((await response.json()).code, "media.invalid_url");
  }
});

test("lets requests without a session through: no company is named for them", async () => {
  // The app sends X-Company-ID on every request; Core outside development refuses it without a session
  const withHeader = await fetch(`${base()}/api/v1/public/catalog`, { headers: { "X-Company-ID": COMPANY_ID } });
  assert.equal(withHeader.status, 200);
  assert.equal((await withHeader.json()).images.length, Object.keys(IMAGES).length);

  const plain = await (await fetch(`${base()}/api/v1/echo`)).json();
  assert.equal(plain.headers["x-company-id"], undefined);
});

test("names the company of the client only for a request with a session", async () => {
  const signedIn = await (
    await fetch(`${base()}/api/v1/echo`, {
      headers: { "X-Company-ID": COMPANY_ID, Authorization: "Bearer token-1", "Idempotency-Key": "key-1", "Accept-Language": "fa" },
    })
  ).json();
  assert.equal(signedIn.headers["x-company-id"], COMPANY_ID);
  assert.equal(signedIn.headers.authorization, "Bearer token-1");
  assert.equal(signedIn.headers["idempotency-key"], "key-1");
  assert.equal(signedIn.headers["accept-language"], "fa");

  // Nothing is added on behalf of the deployment: Core reads the company of a session from its token
  const withoutCompany = await (await fetch(`${base()}/api/v1/echo`, { headers: { Authorization: "Bearer token-1" } })).json();
  assert.equal(withoutCompany.headers["x-company-id"], undefined);
});

test("probes Core without naming a company", async () => {
  const status = await (await fetch(`${base()}/gateway/status`)).json();
  assert.equal(status.probes.localCore.apiReady, true);
  assert.equal(status.activeUpstream, `http://127.0.0.1:${corePort}`);
});

test("carries the body byte-for-byte and keeps the path and query", async () => {
  const payload = JSON.stringify({ note: "طرح دلخواه", size: 12.5 });
  const echo = await (
    await fetch(`${base()}/api/v1/echo?culture=fa&page=2`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
    })
  ).json();
  assert.equal(echo.method, "POST");
  assert.equal(echo.url, "/api/v1/echo?culture=fa&page=2");
  assert.equal(echo.body, payload);
  assert.equal(echo.headers["content-length"], String(Buffer.byteLength(payload)));
});

test("keeps the status and the headers of the answers that are not JSON", async () => {
  const limited = await fetch(`${base()}/api/v1/ratelimited`);
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get("retry-after"), "30");
  assert.equal(limited.headers.get("x-gateway-upstream"), "local-core");

  const file = await fetch(`${base()}/api/v1/file`);
  assert.equal(file.status, 200);
  assert.equal(file.headers.get("content-type"), "application/octet-stream");
  assert.equal(file.headers.get("content-disposition"), 'attachment; filename="a.pdf"');
  assert.equal(file.headers.get("x-correlation-id"), "corr-1");
  assert.equal(await file.text(), "%PDF-1.4 stub");
});

test("answers 502 with a code when Core cannot be reached", async () => {
  core.closeAllConnections();
  await new Promise((resolve) => core.close(resolve));
  const response = await fetch(`${base()}/api/v1/echo`);
  assert.equal(response.status, 502);
  assert.equal((await response.json()).code, "gateway.upstream_unreachable");
});
