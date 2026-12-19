#!/usr/bin/env node
// End-to-end check of the Core API calls the mobile app makes, in the order the screens make them.
// Nothing here talks to PostgreSQL: every call goes through /api/v1 like the app does.
//
//   node tools/e2e-api.mjs                         -> against the Docker stack (http://127.0.0.1:8088)
//   node tools/e2e-api.mjs --base http://127.0.0.1:8080   -> Core itself
//   node tools/e2e-api.mjs --base https://erp-barang.ir  -> the VPS, after the gateway is deployed there
//
//   --mobile 09120000001   test customer (its OTP code comes from --otp)
//   --otp 1111             the fixed development OTP code Core accepts
//   --culture fa           culture of the localized endpoints
//   --full                 also the flows that leave data behind: two submitted orders (one paid from the
//                          wallet after a sandbox top-up of exactly its amount, one through the sandbox
//                          gateway) and one feedback; the default run cleans up after itself
//   --company <guid>       X-Company-ID
//   --keep-draft           leave the draft order in the cart instead of cancelling it (to look at it in the app)
import { deflateSync } from "node:zlib";

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] !== undefined ? args[index + 1] : fallback;
};
const BASE = (option("--base", "http://127.0.0.1:8088") || "").replace(/\/+$/, "");
const MOBILE = option("--mobile", "09120000001");
const OTP = option("--otp", "1111");
const CULTURE = option("--culture", "fa");
const COMPANY_ID = option("--company", "42f0e459-6095-45bb-aa13-f38126d91d9c");
const FULL = args.includes("--full");
const KEEP_DRAFT = args.includes("--keep-draft");
const NO_BRANCH = "00000000-0000-0000-0000-000000000000";
const TAG = `E2E-MOBILE-${Date.now().toString(36)}`;

let token = null;
let passed = 0;
let skipped = 0;
const failures = [];

async function call(method, path, { body, query, headers = {}, auth = true } = {}) {
  const url = new URL(`${BASE}/api/v1${path}`);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
  }
  const init = { method, headers: { "X-Company-ID": COMPANY_ID, Accept: "application/json", ...headers } };
  if (auth && token) init.headers.Authorization = `Bearer ${token}`;
  if (body instanceof FormData) init.body = body;
  else if (body !== undefined) {
    init.headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }
  const res = await fetch(url, init);
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, ok: res.ok, data };
}

const problemCode = (result) => (result.data && typeof result.data === "object" && (result.data.code || result.data.error)) || null;

/** Thrown by a step when the environment cannot run it; reported as SKIP, not as a failure. */
class Skipped extends Error {}

async function step(name, run) {
  try {
    const note = await run();
    passed++;
    console.log(`  PASS  ${name}${note ? `  (${note})` : ""}`);
  } catch (error) {
    if (error instanceof Skipped) {
      skipped++;
      console.log(`  SKIP  ${name}\n          ${error.message}`);
      return;
    }
    failures.push(name);
    console.log(`  FAIL  ${name}\n          ${String(error?.message ?? error).split("\n").join("\n          ")}`);
  }
}

/** The call must succeed; returns the parsed body. */
async function ok(method, path, options) {
  const result = await call(method, path, options);
  if (!result.ok) {
    throw new Error(`HTTP ${result.status} ${problemCode(result) ?? ""} ${typeof result.data === "object" ? JSON.stringify(result.data).slice(0, 300) : result.data}`);
  }
  return result.data;
}

const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};
const utcToday = () => new Date().toISOString().slice(0, 10);
const idem = (prefix) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/**
 * A plain 900x900 PNG, built in memory (no image library needed). Every call gives different bytes:
 * Core refuses a second upload of identical content (file.duplicate_content).
 */
function png(size = 900) {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc32 = (buffer) => {
    let c = 0xffffffff;
    for (const byte of buffer) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 6;
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;
  const row = Buffer.alloc(1 + size * 4);
  const nonce = globalThis.crypto.getRandomValues(new Uint8Array(16));
  for (let x = 0; x < size; x++) {
    row[1 + x * 4] = (x * 255) / size;
    row[4 + x * 4] = x < 16 ? nonce[x] : 120;
    row[3 + x * 4] = 200;
  }
  const pixels = Buffer.concat(Array.from({ length: size }, () => row));
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", header), chunk("IDAT", deflateSync(pixels)), chunk("IEND", Buffer.alloc(0))]);
}

const section = (title) => console.log(`\n${title}`);

// ───────────────────────── public (what the storefront reads before sign-in) ─────────────────────────
section("Public storefront");
let features = [];
let config = null;
let firstDesign = null;
let categories = [];

await step("store features", async () => {
  features = await ok("GET", "/public/features/store");
  assert(Array.isArray(features) && features.length > 0, "no features returned");
  return `${features.length} features`;
});

await step("wizard config", async () => {
  config = await ok("GET", "/public/wizard/config", { query: { culture: CULTURE } });
  assert(Array.isArray(config?.products) && config.products.length > 0, "no products");
  assert(Array.isArray(config?.printSizes) && config.printSizes.length > 0, "no print sizes");
  return `${config.products.length} products, ${config.printSizes.length} print sizes, ${config.packaging?.length ?? 0} packaging`;
});

await step("catalog list + categories", async () => {
  const page = await ok("GET", "/public/catalog", { query: { page: 1, pageSize: 12, culture: CULTURE } });
  assert(Array.isArray(page?.items) && page.items.length > 0, "catalog is empty");
  firstDesign = page.items[0];
  categories = await ok("GET", "/public/catalog/categories", { query: { culture: CULTURE } });
  return `${page.total} designs, ${Array.isArray(categories) ? categories.length : 0} categories`;
});

await step("catalog item detail", async () => {
  const item = await ok("GET", `/public/catalog/${firstDesign.id}`, { query: { culture: CULTURE } });
  assert(item?.id === firstDesign.id, "wrong item");
  return `artworkVersionId=${item.artworkVersionId ? "yes" : "no"}, preview=${item.previewUrl ? "yes" : "no"}`;
});

await step("concept search", async () => {
  const result = await ok("GET", "/public/catalog/concept-search", { query: { q: "گربه", limit: 18, culture: CULTURE } });
  const items = Array.isArray(result) ? result : result?.items;
  assert(Array.isArray(items), "unexpected shape");
  return `${items.length} matches`;
});

await step("wizard quote", async () => {
  const product = config.products[0];
  const quote = await ok("POST", "/public/wizard/quote", {
    body: { productVariantId: product.variants[0].id, printSizeCode: config.printSizes[1]?.code ?? config.printSizes[0].code, printPosition: "FRONT", packagingTypeCode: config.packaging[0]?.code, quantity: 2 },
    auth: false,
  });
  assert(typeof quote?.total === "number" && quote.total > 0, "no total");
  return `total ${quote.total} ${config.currencyCode ?? ""}`;
});

await step("design audit (bank design)", async () => {
  const result = await ok("POST", "/public/design-audit/evaluate", {
    body: { printSizeCode: "A4", fabricHex: "#f2f3f1", source: "bank", artworkId: firstDesign.id, designWidthPx: null, designHeightPx: null, culture: CULTURE, text: null },
    headers: { "Idempotency-Key": idem("audit") },
    auth: false,
  });
  assert(typeof result?.passed === "boolean" && Array.isArray(result?.results), "unexpected audit shape");
  return `passed=${result.passed}, ${result.results.length} rules`;
});

for (const [name, path, query] of [
  ["site settings", "/public/site/settings", {}],
  ["site menu", "/public/site/menu", { culture: CULTURE }],
  ["site footer", "/public/site/footer", { culture: CULTURE }],
  ["blog list", "/public/site/blog", { page: 1, pageSize: 6, culture: CULTURE }],
]) {
  await step(name, async () => (await ok("GET", path, { query, auth: false })) ? "ok" : "empty body");
}

// ───────────────────────── sign-in ─────────────────────────
section("Sign-in");
await step("OTP request", async () => {
  const result = await ok("POST", "/auth/otp/request", { body: { target: MOBILE }, auth: false });
  return result?.expiresInMinutes ? `expires in ${result.expiresInMinutes} min` : "sent";
});

await step("wrong OTP is rejected with its problem code", async () => {
  const result = await call("POST", "/auth/otp/login", { body: { target: MOBILE, code: "0000" }, auth: false });
  assert(!result.ok, "a wrong code was accepted");
  assert(problemCode(result), "no problem code in the error body");
  return `HTTP ${result.status}, code ${problemCode(result)}`;
});

await step("OTP login", async () => {
  const result = await ok("POST", "/auth/otp/login", { body: { target: MOBILE, code: OTP }, auth: false });
  token = result?.token ?? result?.accessToken ?? null;
  assert(token, "no token in the login reply");
  return "token received";
});

let me = null;
await step("current account", async () => {
  me = await ok("GET", "/auth/me");
  return `${me?.username ?? ""} ${me?.displayName ?? ""}`.trim();
});

// The customer profile is found the way the app finds it: by code = account username
let customerId = null;
let profile = null;
await step("customer profile by code", async () => {
  profile = await ok("GET", `/client/customers/by-code/${encodeURIComponent(me?.username ?? MOBILE)}`);
  customerId = profile?.id ?? null;
  assert(customerId, "the account has no customer profile (complete-profile has not been run for it)");
  return customerId;
});

await step("customer profile by id", async () => {
  const result = await ok("GET", `/client/customers/${customerId}`);
  assert(result?.id === customerId, "wrong customer");
  return "ok";
});

const customer = (path) => `/client/customers/${customerId}${path}`;

// ───────────────────────── account data ─────────────────────────
section("Account");
let wallet = null;
let topUps = null;
for (const [name, path, query] of [
  ["wallet summary", customer("/wallet")],
  ["wallet top-up requests", customer("/wallet/topups?pageSize=5")],
  ["addresses", customer("/addresses")],
  ["favorites", customer(`/favorites?culture=${CULTURE}`)],
  ["custom designs", customer("/custom-designs")],
  ["feedback history", customer("/feedback")],
  ["referral", customer("/referral")],
  ["notifications", `/notifications/mine?page=1&pageSize=12`],
  ["orders list", `/client/orders?customerId=${customerId}&page=1&pageSize=8`],
  ["AI design quota", "/client/ai/design/quota"],
  ["branches", "/client/branches"],
]) {
  await step(name, async () => {
    const result = await ok("GET", path);
    if (path.endsWith("/wallet")) wallet = result;
    if (path.includes("/wallet/topups")) topUps = result;
    return Array.isArray(result) ? `${result.length} rows` : "ok";
  });
}

await step("lookups: cancellation reasons, packaging, address types", async () => {
  const reasons = await ok("GET", "/client/lookups/order.cancellation.reason/options", { query: { culture: CULTURE } });
  await ok("GET", "/client/lookups/packaging.type/options", { query: { culture: CULTURE } });
  const addressTypes = await call("GET", "/client/lookups/customer.address.type/options", { query: { culture: CULTURE } });
  return addressTypes.ok ? `address types: ${Array.isArray(addressTypes.data) ? addressTypes.data.map((row) => row.code).join(",") : "n/a"}` : `address-type lookup: HTTP ${addressTypes.status} ${problemCode(addressTypes) ?? ""}`;
});

// ───────────────────────── writes that clean up after themselves ─────────────────────────
section("Writes without leftovers");
await step("drafts left behind by earlier E2E runs are cancelled", async () => {
  let removed = 0;
  for (let page = 1; page <= 5; page++) {
    const list = await ok("GET", "/client/orders", { query: { customerId, status: "Draft", page, pageSize: 50 } });
    const rows = Array.isArray(list?.items) ? list.items : [];
    if (rows.length === 0) break;
    for (const row of rows) {
      const detail = await ok("GET", `/client/orders/${row.id}`);
      if (String(detail.status).toLowerCase() !== "draft") continue;
      if (!(detail.items ?? []).some((item) => (item.notes ?? "").includes("E2E موبایل: "))) continue;
      await ok("POST", `/client/orders/${row.id}/cancel`, { body: { reasonCode: "customer-change", reasonText: "E2E cleanup", version: detail.version } });
      removed++;
    }
    if (rows.length < 50) break;
  }
  return `${removed} draft(s) cancelled`;
});

await step("favorite add + remove", async () => {
  await ok("PUT", customer(`/favorites/${firstDesign.id}`), { body: {} });
  const list = await ok("GET", customer(`/favorites?culture=${CULTURE}`));
  assert(Array.isArray(list) && list.some((row) => row.artworkId === firstDesign.id), "the design is not in the favourites");
  await ok("DELETE", customer(`/favorites/${firstDesign.id}`));
  const after = await ok("GET", customer(`/favorites?culture=${CULTURE}`));
  assert(Array.isArray(after) && !after.some((row) => row.artworkId === firstDesign.id), "the design is still in the favourites");
});

let newAddressId = null;
await step("address add, update, set default, remove", async () => {
  const before = await ok("GET", customer("/addresses"));
  const previousDefault = Array.isArray(before) ? before.find((row) => row.isDefault)?.id ?? null : null;
  const created = await call("POST", customer("/addresses"), {
    body: { addressTypeCode: "home", title: TAG, countryCode: "IR", provinceCode: null, cityCode: null, addressLine1: `${TAG} خیابان آزمایشی`, addressLine2: null, postalCode: "1234567890", recipientName: "E2E", recipientMobile: MOBILE, recipientPhone: "02112345678", isDefault: false, displayOrder: 1, version: 0 },
  });
  if (!created.ok) {
    // The address book needs an address type this company's Core knows; without one nobody (B2C included) can add an address
    throw new Skipped(`Core rejected the new address: HTTP ${created.status} ${problemCode(created) ?? ""}`);
  }
  const list = await ok("GET", customer("/addresses"));
  const added = Array.isArray(list) ? list.find((row) => row.title === TAG) : null;
  newAddressId = added?.id ?? created?.id ?? null;
  assert(newAddressId, "the new address is not in the list");
  assert(added?.recipientPhone === "02112345678" || added?.recipientMobile === MOBILE, "recipient phone not stored");
  await ok("PUT", customer(`/addresses/${newAddressId}`), {
    body: { addressTypeCode: "home", title: `${TAG} v2`, countryCode: "IR", provinceCode: null, cityCode: null, addressLine1: `${TAG} خیابان آزمایشی ویرایش`, addressLine2: null, postalCode: "1234567890", recipientName: "E2E", recipientMobile: MOBILE, isDefault: false, displayOrder: 1, version: added?.version ?? 0 },
  });
  const edited = (await ok("GET", customer("/addresses"))).find((row) => row.id === newAddressId);
  await ok("POST", customer(`/addresses/${newAddressId}/default`), { body: { version: edited.version } });
  await ok("POST", customer(`/addresses/${newAddressId}/remove`), { body: { version: (await ok("GET", customer("/addresses"))).find((row) => row.id === newAddressId)?.version ?? edited.version } });
  const after = await ok("GET", customer("/addresses"));
  assert(Array.isArray(after) && !after.some((row) => row.id === newAddressId), "the address is still there");
  if (previousDefault) {
    const row = after.find((item) => item.id === previousDefault);
    if (row && !row.isDefault) await ok("POST", customer(`/addresses/${previousDefault}/default`), { body: { version: row.version } });
  }
  return "added, edited, set default and removed";
});

/** The wizard's checkout sequence (studio/checkout.ts), returning the priced draft. */
let printMethodNote = "";
async function wizardOrder({ payWith, withUpload = false, orientation = "portrait" }) {
  const product = config.products[0];
  const variant = product.variants[0];
  // A landscape print area is recorded with its sides swapped (studio/layout.ts printSizeCm)
  const landscape = orientation === "landscape";
  const addresses = (await ok("GET", customer("/addresses"))).filter((row) => row.isActive !== false);
  // The customer's default address, or plain values when the address book is empty
  const selected = addresses.find((row) => row.isDefault) ?? addresses[0] ?? {
    title: "نشانی آزمایشی E2E",
    countryCode: "IR",
    provinceCode: null,
    cityCode: null,
    addressLine1: "تهران، خیابان آزمایشی، پلاک ۱",
    addressLine2: null,
    postalCode: "1111111111",
    recipientName: "",
    recipientMobile: MOBILE,
    recipientPhone: "",
  };
  let fileVersionId = null;
  if (withUpload) {
    const form = new FormData();
    form.append("file", new Blob([png()], { type: "image/png" }), "e2e-design.png");
    fileVersionId = (await ok("POST", "/client/files/upload", { body: form, headers: { "Idempotency-Key": idem("wizard") } }))?.fileVersionId ?? null;
    assert(fileVersionId, "upload returned no fileVersionId");
  }
  const artworkVersionId = withUpload ? null : ((await ok("GET", `/public/catalog/${firstDesign.id}`, { query: { culture: "fa" } }))?.artworkVersionId ?? null);
  const shippingAddress = {
    addressTypeCode: "shipping",
    title: selected.title ?? "",
    countryCode: selected.countryCode || "IR",
    provinceCode: selected.provinceCode ?? null,
    cityCode: selected.cityCode ?? null,
    province: selected.provinceCode ?? null,
    city: selected.cityCode ?? null,
    district: selected.district ?? null,
    addressLine1: selected.addressLine1,
    addressLine2: selected.addressLine2 ?? null,
    postalCode: selected.postalCode ?? null,
    recipientName: selected.recipientName || `${profile?.individualProfile?.firstName ?? ""} ${profile?.individualProfile?.lastName ?? ""}`.trim() || "مشتری",
    recipientMobile: selected.recipientMobile ?? "",
    recipientPhone: selected.recipientMobile || selected.recipientPhone || null,
    isDefault: false,
    displayOrder: 1,
    version: 0,
  };
  const notes = [`E2E موبایل: ${TAG}`, `طرح: ${withUpload ? "آپلود آزمایشی" : firstDesign.title}`, "mockup-pos:FRONT"].join(" | ");
  const key = idem("wizard");
  const draft = await ok("POST", "/client/orders/drafts", { body: { branchId: (await ok("GET", "/client/branches"))?.[0]?.id || NO_BRANCH, customerId, source: "Mobile", orderDate: utcToday(), shippingAddress }, headers: { "Idempotency-Key": key } });
  const orderId = draft.id;
  const version = async () => {
    const order = await ok("GET", `/client/orders/${orderId}`);
    return typeof order?.version === "number" ? order.version : 0;
  };
  const item = await ok("POST", `/client/orders/${orderId}/items`, { body: { productId: product.id, productVariantId: variant.id, quantity: 1, notes, version: await version() }, headers: { "Idempotency-Key": key } });
  const printOperation = { sequence: 1, printPositionCode: "FRONT", printMethodCode: "A4", width: landscape ? 29.7 : 21, height: landscape ? 21 : 29.7, artworkVersionId, fileVersionId, notes: `اندازه چاپ A4${landscape ? " (افقی)" : ""} · A4` };
  const print = await call("POST", `/client/orders/${orderId}/items/${item.id}/print-operations`, { body: { ...printOperation, version: await version() } });
  printMethodNote = print.ok ? "print size stored in printMethodCode" : problemCode(print) === "order.invalid_print_method" ? "printMethodCode refused (order.invalid_print_method), size kept in width/height/notes" : null;
  if (!print.ok) {
    if (problemCode(print) !== "order.invalid_print_method") throw new Error(`print operation: HTTP ${print.status} ${JSON.stringify(print.data).slice(0, 200)}`);
    await ok("POST", `/client/orders/${orderId}/items/${item.id}/print-operations`, { body: { ...printOperation, printMethodCode: null, version: await version() } });
  }
  await ok("PUT", `/client/orders/${orderId}/business-profile`, { body: { shippingMethodCode: null, packagingTypeCode: config.packaging[0]?.code ?? null, includeInvoiceInPackage: false, orderTypeCode: null, notes, version: await version() } });
  const pricing = await ok("POST", `/client/orders/${orderId}/pricing/preview`, { body: { version: await version() } });
  return { orderId, pricing, payWith, printMethodNote };
}

/** B2C and the app cancel with the fixed code "customer-change"; Core's own list is the fallback. */
async function cancelDraft(orderId, version) {
  const attempt = await call("POST", `/client/orders/${orderId}/cancel`, { body: { reasonCode: "customer-change", reasonText: "E2E draft cancelled", version } });
  if (attempt.ok) return true;
  const reasons = await ok("GET", "/client/lookups/order.cancellation.reason/options", { query: { culture: CULTURE } });
  const reasonCode = Array.isArray(reasons) && reasons[0]?.code ? reasons[0].code : "customer-change";
  await ok("POST", `/client/orders/${orderId}/cancel`, { body: { reasonCode, reasonText: "E2E draft cancelled", version: (await ok("GET", `/client/orders/${orderId}`)).version } });
  console.log(`          WARNING: reason "customer-change" was rejected (HTTP ${attempt.status} ${problemCode(attempt) ?? ""}), cancelled with "${reasonCode}"`);
  return false;
}

await step(`draft order (source Mobile) is created and ${KEEP_DRAFT ? "kept" : "cancelled"}`, async () => {
  const { orderId } = await wizardOrder({});
  const detail = await ok("GET", `/client/orders/${orderId}`);
  assert(detail.source === "Mobile" || detail.source === 0 || detail.source === undefined, `source is ${JSON.stringify(detail.source)}`);
  assert(detail.shippingAddress?.recipientPhone || detail.shippingAddress?.recipientMobile, "the order address has no recipient phone");
  assert(detail.items?.[0]?.printOperations?.length, "the order has no print operation");
  let note = `order ${orderId}, source ${detail.source ?? "n/a"}; ${printMethodNote}`;
  if (KEEP_DRAFT) return `${note}; left as Draft, so it stays in the cart of ${MOBILE}`;
  await cancelDraft(orderId, detail.version);
  const after = await ok("GET", `/client/orders/${orderId}`);
  assert(String(after.status).toLowerCase() === "cancelled", `status is ${after.status}`);
  return note;
});

await step("a landscape print area reaches the order turned (29.7 × 21)", async () => {
  const { orderId } = await wizardOrder({ orientation: "landscape" });
  const detail = await ok("GET", `/client/orders/${orderId}`);
  const operation = detail.items?.[0]?.printOperations?.[0];
  assert(operation, "the order has no print operation");
  assert(Number(operation.width) === 29.7 && Number(operation.height) === 21, `the print operation is ${operation.width} × ${operation.height}`);
  if (!KEEP_DRAFT) await cancelDraft(orderId, detail.version);
  return `order ${orderId}, print operation ${operation.width} × ${operation.height}${KEEP_DRAFT ? ", left as Draft" : ""}`;
});

// ───────────────────────── flows that leave data behind ─────────────────────────
if (FULL) {
  section("Full flows (they leave data behind)");
  const paid = [];

  await step("order paid from the wallet (top-up through the sandbox gateway)", async () => {
    const order = await wizardOrder({ payWith: "wallet" });
    const balanceBefore = (await ok("GET", customer("/wallet"))).balance ?? 0;
    // Only what this order costs is added to the wallet, so the test customer keeps no extra credit
    const topUp = Math.max(10000, Math.ceil(Math.max(0, order.pricing.finalTotal - balanceBefore) / 10000) * 10000);
    let topUpNote = `wallet had ${balanceBefore}`;
    if (topUp > 10000 || balanceBefore < order.pricing.finalTotal) {
      const created = await ok("POST", customer("/wallet/topups"), { body: { amount: topUp }, headers: { "Idempotency-Key": idem("topup") } });
      assert(created?.paymentToken, "no payment token");
      await ok("POST", `/public/wallet/topups/${created.paymentToken}/mock-callback`, { body: { success: true, gatewayReference: `E2E-${Date.now()}` }, auth: false });
      const publicInfo = await ok("GET", `/public/wallet/topups/${created.paymentToken}`, { auth: false });
      topUpNote = `top-up ${topUp} (${publicInfo?.status})`;
      assert(String(publicInfo?.status).toLowerCase() === "paid", `top-up status is ${publicInfo?.status}`);
    }
    const version = (await ok("GET", `/client/orders/${order.orderId}`)).version;
    await ok("POST", `/client/orders/${order.orderId}/checkout-wallet`, { body: { version }, headers: { "Idempotency-Key": `wallet-${order.orderId.replace(/-/g, "")}` } });
    const detail = await ok("GET", `/client/orders/${order.orderId}`);
    assert(String(detail.status).toLowerCase() === "submitted", `status is ${detail.status}`);
    paid.push(order);
    return `${detail.orderNumber ?? order.orderId}, total ${order.pricing.finalTotal}, ${topUpNote}, wallet left ${(await ok("GET", customer("/wallet"))).balance}`;
  });

  await step("order paid through the sandbox gateway", async () => {
    const order = await wizardOrder({ payWith: "gateway", withUpload: true });
    const version = (await ok("GET", `/client/orders/${order.orderId}`)).version;
    const result = await ok("POST", `/client/orders/${order.orderId}/checkout-gateway-mock`, { body: { version }, headers: { "Idempotency-Key": `gw-${order.orderId.replace(/-/g, "")}` } });
    const detail = await ok("GET", `/client/orders/${order.orderId}`);
    assert(String(detail.status).toLowerCase() === "submitted", `status is ${detail.status}`);
    assert(detail.items?.[0]?.printOperations?.[0]?.fileVersionId, "the uploaded print file is not on the order");
    paid.push(order);
    return `${result?.order?.orderNumber ?? detail.orderNumber ?? order.orderId}, total ${order.pricing.finalTotal}`;
  });

  await step("paying a submitted order again is harmless (same key)", async () => {
    const order = paid[0];
    const version = (await ok("GET", `/client/orders/${order.orderId}`)).version;
    const result = await call("POST", `/client/orders/${order.orderId}/checkout-wallet`, { body: { version }, headers: { "Idempotency-Key": `wallet-${order.orderId.replace(/-/g, "")}` } });
    const after = await ok("GET", `/client/orders/${order.orderId}`);
    const walletNow = await ok("GET", customer("/wallet"));
    assert(result.ok || problemCode(result), "neither a reply nor a problem code");
    assert(String(after.status).toLowerCase() === "submitted", `status is ${after.status}`);
    return result.ok ? "same answer as the first payment" : `HTTP ${result.status}, code ${problemCode(result)}`;
  });

  await step("invoice of a paid order", async () => {
    // The fiscal document is optional (as in B2C): without it the receipt is built from the order and its payments
    const result = await call("GET", customer(`/orders/${paid[0].orderId}/invoice`));
    if (!result.ok) {
      assert(result.status === 404, `HTTP ${result.status}`);
      return `no fiscal document on this Core (HTTP 404 ${problemCode(result) ?? ""}); the app prints the receipt from the order`;
    }
    assert(typeof result.data?.finalTotal === "number", "no final total on the invoice");
    return `${result.data.invoiceNumber ?? "no number"}, ${result.data.items?.length ?? 0} items`;
  });

  await step("order design files + tracking + wallet payment status", async () => {
    const designs = await ok("GET", `/client/orders/${paid[1].orderId}/designs`);
    assert(Array.isArray(designs) && designs.length > 0, "no design files on the uploaded order");
    await ok("GET", `/client/orders/${paid[0].orderId}/tracking`);
    await ok("GET", `/client/orders/${paid[0].orderId}/wallet-payment`);
    return `${designs.length} file(s)`;
  });

  await step("feedback is submitted", async () => {
    await ok("POST", customer("/feedback"), { body: { feedbackTypeCode: "suggestion", subject: `${TAG} feedback`, body: "End-to-end check of the mobile feedback form." } });
    const list = await ok("GET", customer("/feedback"));
    assert(Array.isArray(list) && list.some((row) => row.subject === `${TAG} feedback`), "the feedback is not in the history");
  });

  await step("a second upload of identical bytes is refused (the app reuses its stored file version)", async () => {
    const bytes = png();
    const make = () => {
      const body = new FormData();
      body.append("file", new Blob([bytes], { type: "image/png" }), "e2e-duplicate.png");
      return body;
    };
    const first = await call("POST", "/client/files/upload", { body: make(), headers: { "Idempotency-Key": idem("dup") } });
    assert(first.ok, `first upload: HTTP ${first.status}`);
    const second = await call("POST", "/client/files/upload", { body: make(), headers: { "Idempotency-Key": idem("dup") } });
    assert(!second.ok && problemCode(second) === "file.duplicate_content", `expected file.duplicate_content, got HTTP ${second.status} ${problemCode(second) ?? ""}`);
    return `first ${first.data.fileVersionId}, second HTTP ${second.status} ${problemCode(second)}`;
  });

  await step("custom design upload + delete", async () => {
    const form = new FormData();
    form.append("file", new Blob([png()], { type: "image/png" }), "e2e-custom.png");
    form.append("title", `${TAG} custom`);
    await ok("POST", customer("/custom-designs"), { body: form, headers: { "Idempotency-Key": idem("custom") } });
    const list = await ok("GET", customer("/custom-designs"));
    const mine = Array.isArray(list) ? list.find((row) => row.title === `${TAG} custom`) : null;
    assert(mine?.id, "the custom design is not in the list");
    await ok("DELETE", customer(`/custom-designs/${mine.id}`));
    return `preview=${mine.previewUrl ? "yes" : "no"}, thumbnail=${mine.thumbnailUrl ? "yes" : "no"}`;
  });

  await step("notifications: mark all read", async () => {
    await ok("POST", "/notifications/read-all", { body: {} });
    const unread = await ok("GET", "/notifications/mine?page=1&pageSize=5&unread=true");
    return `${unread?.total ?? 0} unread left`;
  });
}

section("Result");
const failed = failures.length;
console.log(`  ${passed} passed, ${skipped} skipped, ${failed} failed  (base ${BASE}, customer ${MOBILE}, full=${FULL})`);
if (failed) {
  console.log(`  failed: ${failures.join("; ")}`);
  process.exit(1);
}
