// Unit checks for the pure utilities (Jalali calendar, formatting, validation, route mapping).
// The modules are transpiled in memory, so no test runner or build step is needed.
//
// Usage: node tools/test-utils.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const mobileRoot = join(here, "..", "mobile");
const ts = createRequire(join(mobileRoot, "package.json"))("typescript");

const cache = new Map();
function load(file) {
  if (cache.has(file)) return cache.get(file).exports;
  const module = { exports: {} };
  cache.set(file, module);
  const output = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const localRequire = (id) => (id.startsWith(".") ? load(resolve(dirname(file), `${id}.ts`)) : createRequire(join(mobileRoot, "package.json"))(id));
  new Function("module", "exports", "require", output)(module, module.exports, localRequire);
  return module.exports;
}

const jalali = load(join(mobileRoot, "src", "utils", "jalali.ts"));
const format = load(join(mobileRoot, "src", "utils", "format.ts"));
const validation = load(join(mobileRoot, "src", "utils", "validation.ts"));
const routes = load(join(mobileRoot, "src", "utils", "routes.ts"));

const iso = (parts) => `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
let passed = 0;
function check(name, actual, expected) {
  assert.deepStrictEqual(actual, expected, name);
  passed++;
}

// Jalali <-> Gregorian against known reference dates.
// Nowruz is the Tehran day of the March equinox when it falls before noon, otherwise the next day:
//   1403 -> 2024-03-20 (equinox 06:36 Tehran), 1404 -> 2025-03-21 (12:31), 1405 -> 2026-03-21 (18:16).
// 1403 is a leap year, so Esfand 1403 has 30 days and ends on 2025-03-20.
check("Nowruz 1403", iso(jalali.gregorianToJalali(2024, 3, 20)), "1403-01-01");
check("Nowruz 1404", iso(jalali.gregorianToJalali(2025, 3, 21)), "1404-01-01");
check("Nowruz 1405", iso(jalali.gregorianToJalali(2026, 3, 21)), "1405-01-01");
check("Esfand 29 of 1403", iso(jalali.gregorianToJalali(2025, 3, 19)), "1403-12-29");
check("1403 is a leap year", iso(jalali.gregorianToJalali(2025, 3, 20)), "1403-12-30");
check("Esfand 30 of 1403", iso(jalali.jalaliToGregorian(1403, 12, 30)), "2025-03-20");
check("1 Azar 1404", iso(jalali.gregorianToJalali(2025, 11, 22)), "1404-09-01");
check("2026-12-08 is 17 Azar 1405", iso(jalali.gregorianToJalali(2026, 12, 8)), "1405-09-17");
check("jalaliToGregorian 1405-09-17", iso(jalali.jalaliToGregorian(1405, 9, 17)), "2026-12-08");
check("1405 is not a leap year", jalali.jalaliMonthLength(1405, 12), 29);
const roundTrip = jalali.gregorianToJalali(1991, 8, 3);
check("round trip 1991-08-03", iso(jalali.jalaliToGregorian(roundTrip.year, roundTrip.month, roundTrip.day)), "1991-08-03");

// The B2C placeholder pair must map onto each other
check("B2C Jalali placeholder", jalali.parseUserDate("1370/05/12", "fa"), "1991-08-03");
check("B2C Gregorian placeholder", jalali.parseUserDate("1991/08/03", "en"), "1991-08-03");
check("Persian digits accepted", jalali.parseUserDate("۱۳۷۰/۰۵/۱۲", "fa"), "1991-08-03");
check("Arabic-Indic digits accepted", jalali.parseUserDate("١٣٧٠/٠٥/١٢", "fa"), "1991-08-03");
check("invalid Jalali month", jalali.parseUserDate("1370/13/01", "fa"), null);
check("day beyond Jalali month length", jalali.parseUserDate("1370/07/31", "fa"), null);
check("day beyond Gregorian month length", jalali.parseUserDate("1991/02/30", "en"), null);
check("garbage is rejected", jalali.parseUserDate("soon", "en"), null);
check("Jalali display", jalali.formatAppDate("2026-12-08T10:00:00Z", "fa"), "۱۴۰۵/۰۹/۱۷");
// B2C AppDate.Format: yyyy/MM/dd with Latin digits outside the Jalali calendar
check("Gregorian display", jalali.formatAppDate("2026-12-08T10:00:00Z", "en"), "2026/12/08");
check("bare order date is a calendar day", jalali.formatAppDate("2026-12-08", "en"), "2026/12/08");
check("today is not in the future", jalali.parseUserDate(jalali.formatInUserCalendar(new Date().toISOString(), "fa"), "fa") <= jalali.todayCanonical(), true);

// Formatting
check("Persian money", format.formatMoney(310000, "fa"), "۳۱۰٬۰۰۰ تومان");
check("English money", format.formatMoney(310000, "en"), "310,000 Toman");
check("negative money", format.formatMoney(-1500, "fa"), "-۱٬۵۰۰ تومان");
check("design title", format.cleanDesignTitle("چهره انتزاعی — طرح 1051111229"), "چهره انتزاعی · #1229");
check("design title without suffix is untouched", format.cleanDesignTitle("plain title"), "plain title");
check("idempotency key charset", /^[A-Za-z0-9-_.:]{8,64}$/.test(format.randomIdempotencyKey("mob")), true);

// Validation (same rules as B2C)
check("mobile with Persian digits", validation.isValidTarget("۰۹۱۲۱۲۳۴۵۶۷"), true);
check("mobile with spaces", validation.isValidTarget("0912 123 4567"), true);
check("email", validation.isValidTarget("name@example.com"), true);
check("short number rejected", validation.isValidTarget("12345"), false);
check("password policy ok", validation.passwordMeetsPolicy("Abcdefgh1"), true);
check("password without uppercase", validation.passwordMeetsPolicy("abcdefgh1"), false);
check("password too short", validation.passwordMeetsPolicy("Abc1"), false);
check("mask phone", validation.maskTarget("09121234567"), "0912***4567");
check("mask email", validation.maskTarget("salam@pirang.ir"), "s***@pirang.ir");

// Route mapping and return-URL safety
check("wizard maps to studio", routes.toAppRoute("/order/wizard?design=abc"), "/studio?design=abc");
check("broken B2C order route is repaired", routes.toAppRoute("/account/order/78f10752-6bda-4362-8ba0-5ee65490575c"), "/account/orders/78f10752-6bda-4362-8ba0-5ee65490575c");
check("non-GUID order segment is left alone", routes.toAppRoute("/account/order/123"), "/account/order/123");
check("B2C shirt link maps to the studio", routes.toAppRoute("/order/shirt/24488713-e9d7-455d-9c99-c3227e57cdc8"), "/studio?design=24488713-e9d7-455d-9c99-c3227e57cdc8");
check("catalog keeps query", routes.toAppRoute("/catalog?search=cat"), "/catalog?search=cat");
check("local return url accepted", routes.safeReturnUrl("/account/orders"), "/account/orders");
check("external return url rejected", routes.safeReturnUrl("https://evil.example"), null);
check("protocol-relative return url rejected", routes.safeReturnUrl("//evil.example"), null);
check("after sign-in without profile", routes.afterSignIn(false, "/cart"), { pathname: "/auth/complete-profile", params: { returnUrl: "/cart" } });
check("after sign-in with profile", routes.afterSignIn(true, "/cart"), { pathname: "/cart" });
check("after sign-in default", routes.afterSignIn(true, null), { pathname: "/account" });

// Design Studio v3.1 geometry (values below are worked out by hand from the B2C formulas)
const studio = load(join(mobileRoot, "src", "studio", "layout.ts"));
const near = (actual, expected, tolerance = 1e-6) => Math.abs(actual - expected) <= tolerance;

check("A4 stage size", studio.szPx("A4"), { w: 82, h: 116 });
check("unknown size falls back to A4", studio.szPx("B5"), { w: 82, h: 116 });
check("print size cm", studio.printSizeCm("A3"), { width: 30, height: 42 });
check("square design fits the area width", studio.designFit("A4", { width: 1000, height: 1000 }), { w: 82, h: 82 });
check("no design means no fit", studio.designFit("A4", null), null);
check("text without design: top", studio.textYFor("A4", "top", null, 100), 0.16);
check("text without design: bottom", studio.textYFor("A4", "bottom", null, 100), 0.82);
// square design 1000x1000 in A4: dh = 82, dy = 17; gap2cm = 2 * 116 / 29.7 = 7.808; half block = 82 * 0.3 * 1.7 / 2 = 20.91.
// The preferred position is above the area, so it is clamped to the 4% / 96% margins.
check("text above a tall design is clamped to 4%", studio.textYFor("A4", "top", { width: 1000, height: 1000 }, 100), 0.04);
check("text below a tall design is clamped to 96%", studio.textYFor("A4", "bottom", { width: 1000, height: 1000 }, 100), 0.96);
check("text on the design centre", studio.textYFor("A4", "middle", { width: 1000, height: 1000 }, 100), 0.5);
// wide design 2000x1000 in A4: dh = 41, dy = 37.5; top = (37.5 - 7.808 - 20.91) / 116
check("text keeps the 2 cm gap when it fits", near(studio.textYFor("A4", "top", { width: 2000, height: 1000 }, 100), 8.782 / 116, 1e-4), true);
check("stage font size", studio.stageFontSize(100), 19);
check("stage font size floor", studio.stageFontSize(10), 11);
const stage = studio.stageLayout({ printSize: "A4", sizeCode: "l", zoom: 1, designDims: null, text: "", textPos: "middle", textSize: 100 });
check("print box for size L", [stage.print.x, stage.print.y, stage.print.w, stage.print.h], [109, 108, 82, 116]);
const small = studio.stageLayout({ printSize: "A4", sizeCode: "s", zoom: 1.4, designDims: null, text: "hello", textPos: "top", textSize: 100 });
check("print box scales with shirt size and zoom", near(small.print.x, 109 * 0.82 * 1.4) && near(small.print.w, 82 * 0.82 * 1.4), true);
check("text block is horizontally centred", near(small.text.box.x + small.text.box.w / 2, small.print.x + small.print.w / 2), true);
check("audit rect", studio.auditTextRect("A4", 0.5, "#ffffff", { width: 41, height: 24.7 }, 100), { cxPct: 0.5, cyPct: 0.5, wPct: 0.5, hPct: 0.213, hex: "#ffffff" });

// Size codes as Core returns them on production are in lower case
check("lower-case code is a print size", studio.isPrintSize("a5"), true);
check("lower-case code is normalised", [studio.printSizeCodeOf(" a4 "), studio.printSizeCodeOf("A3"), studio.printSizeCodeOf("B5"), studio.printSizeCodeOf(null)], ["A4", "A3", null, null]);
check("lower-case stage size", studio.szPx("a3"), { w: 116, h: 164 });
check("print size of an operation written in lower case", studio.printSizeOf({ printMethodCode: "a4" }), "A4");

// Landscape: the sides of the print area swap, the text keeps its size
check("A4 landscape stage size", studio.szPx("A4", "landscape"), { w: 116, h: 82 });
check("A4 landscape cm", studio.printSizeCm("a4", "landscape"), { width: 29.7, height: 21 });
check("A5 landscape cm", studio.szCm("A5", "landscape"), { w: 21, h: 14 });
check("portrait is the default", [studio.szPx("A4"), studio.szCm("A4", "portrait")], [{ w: 82, h: 116 }, { w: 21, h: 29.7 }]);
check("square design fits the landscape area height", studio.designFit("A4", { width: 1000, height: 1000 }, "landscape"), { w: 82, h: 82 });
const wide = studio.stageLayout({ printSize: "A4", orientation: "landscape", sizeCode: "l", zoom: 1, designDims: null, text: "hello", textPos: "middle", textSize: 100 });
check("landscape print box", [wide.print.x, wide.print.y, wide.print.w, wide.print.h], [92, 108, 116, 82]);
const tall = studio.stageLayout({ printSize: "A4", sizeCode: "l", zoom: 1, designDims: null, text: "hello", textPos: "middle", textSize: 100 });
check("landscape text keeps the font size", wide.text.fontSize, tall.text.fontSize);
check("portrait line box", tall.text.box.w, 82 * 0.88);
check("landscape line box is wider", wide.text.box.w, 116 * 0.88);
check("landscape text without design: top", studio.textYFor("A4", "top", null, 100, "landscape"), 0.16);
// portrait design 1000x1000 in the landscape area: dh = 82, dy = 0; gap2cm = 2 * 82 / 21 = 7.81; half block = 82 * 0.3 * 1.7 / 2 = 20.91
check("landscape text below a tall design is clamped to 96%", studio.textYFor("A4", "bottom", { width: 1000, height: 1000 }, 100, "landscape"), 0.96);
const wideRect = studio.auditTextRect("A4", 0.5, "#ffffff", { width: 41, height: 24.7 }, 100, "landscape");
check("landscape audit rect is relative to the turned area", [near(wideRect.wPct, 0.353, 1e-3), near(wideRect.hPct, 0.301, 1e-3)], [true, true]);
check("print size of an operation recorded in landscape", studio.printSizeOf({ printMethodCode: null, width: 29.7, height: 21 }), "A4");

// Fabric colours from the B2C rules, in Persian (both yeh forms), Arabic and the later languages
check("black fabric", studio.fabricHex("\u0645\u0634\u06a9\u06cc", "BLACK"), "#1a1a1a");
check("white fabric from code", studio.fabricHex(null, "WHITE"), "#f2f3f1");
check("white fabric Persian", studio.fabricHex("\u0633\u0641\u06cc\u062f", null), "#f2f3f1");
check("white fabric Arabic yeh", studio.fabricHex("\u0633\u0641\u064a\u062f", null), "#f2f3f1");
check("white fabric Arabic", studio.fabricHex("\u0623\u0628\u064a\u0636", null), "#f2f3f1");
check("white fabric German", studio.fabricHex("Wei\u00df", null), "#f2f3f1");
check("blue fabric", studio.fabricHex("\u0622\u0628\u06cc", "BLUE"), "#3f6d9e");
check("unknown fabric colour", studio.fabricHex("plain", "OTHER"), "#9aa2ad");
check("tee photo for blue", studio.teeKey(null, "BLUE"), "blue");
check("tee photo for Persian black", studio.teeKey("\u0645\u0634\u06a9\u06cc", null), "black");
check("no tee photo for other colours", studio.teeKey("green", "GREEN"), null);
check("tee photo keys cover the bundled images", ["black", "white", "red", "blue"].every((k) => studio.teeKey(null, k.toUpperCase()) === k), true);

console.log(`utils: ${passed} checks passed`);
