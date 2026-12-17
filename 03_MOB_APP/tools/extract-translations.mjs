// Rebuilds mobile/src/i18n/b2c-bundle.json from the B2C web app:
//   1. every T("fa", "en", "ar"[, "es"]) call in the Razor pages  -> fa / en / ar / es
//   2. Translations/{de,nl,it,fr,pt}.json (keyed by the English source string) -> the other five
// Brand names and font names are proper nouns and are never translated.
//
// Usage: node tools/extract-translations.mjs [path-to-BARANG.B2C.Web]
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const b2cRoot = process.argv[2] || join(here, "..", "..", "02_WebAPP_B2C", "BARANG.B2C.Web");
const outFile = join(here, "..", "mobile", "src", "i18n", "b2c-bundle.json");
const EXTRA_LANGS = ["de", "nl", "it", "fr", "pt"];

if (!existsSync(join(b2cRoot, "Pages"))) {
  console.error(`B2C web app not found at ${b2cRoot}`);
  process.exit(1);
}

function walk(dir, list = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (["bin", "obj", "wwwroot"].includes(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, list);
    else if (/\.(cshtml|cs)$/.test(entry.name)) list.push(full);
  }
  return list;
}

const STR = '"((?:[^"\\\\]|\\\\.)*)"';
const T_CALL = new RegExp(`\\bT\\(\\s*${STR}\\s*,\\s*${STR}\\s*,\\s*${STR}(?:\\s*,\\s*${STR})?\\s*\\)`, "g");
const unescape = (s) => s.replace(/\\"/g, '"').replace(/\\n/g, "\n").replace(/\\\\/g, "\\");

const dict = new Map();
const stats = { files: 0, calls: 0, skipped: 0, fourArg: 0 };
for (const file of walk(b2cRoot)) {
  stats.files++;
  const text = readFileSync(file, "utf8");
  for (const m of text.matchAll(T_CALL)) {
    stats.calls++;
    // Kept verbatim: B2C looks the overlay languages up by the exact English text, spaces included
    const fa = unescape(m[1]);
    const en = unescape(m[2]);
    const ar = unescape(m[3]);
    const es = m[4] !== undefined ? unescape(m[4]) : "";
    if (!en.trim()) {
      stats.skipped++;
      continue;
    }
    if (es) stats.fourArg++;
    if (!dict.has(en)) dict.set(en, { fa: fa || en, en, ar: ar || en, es: es || en });
  }
}

const fromCalls = dict.size;
const missingPersian = [];
for (const lang of EXTRA_LANGS) {
  const file = join(b2cRoot, "Translations", `${lang}.json`);
  if (!existsSync(file)) {
    console.error(`Missing ${file}`);
    process.exit(1);
  }
  for (const [en, value] of Object.entries(JSON.parse(readFileSync(file, "utf8")))) {
    if (!dict.has(en)) {
      dict.set(en, { fa: en, en, ar: en, es: en });
      missingPersian.push(en);
    }
    dict.get(en)[lang] = value;
  }
}

const sorted = Object.fromEntries([...dict.entries()].sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(outFile, JSON.stringify(sorted, null, 2) + "\n", "utf8");

// Acceptance evidence: the bundle is only correct if Persian actually came through.
const values = [...dict.values()];
const persianKeys = values.filter((v) => v.fa !== v.en).length;
const persianScript = values.filter((v) => /[\u0600-\u06FF]/.test(v.fa)).length;
const arabicScript = values.filter((v) => /[\u0600-\u06FF]/.test(v.ar)).length;
console.log(`files scanned: ${stats.files} | T() calls: ${stats.calls} (4-arg: ${stats.fourArg}, skipped: ${stats.skipped})`);
console.log(`keys: ${dict.size} | from T() calls: ${fromCalls} | only in the 5 JSON files: ${missingPersian.length}`);
console.log(`Persian present: ${persianKeys} keys differ from English; ${persianScript} contain Persian script`);
console.log(`Arabic present: ${arabicScript} keys contain Arabic script`);
for (const lang of EXTRA_LANGS) {
  console.log(`${lang}: ${values.filter((v) => v[lang] && v[lang] !== v.en).length} translated`);
}
if (missingPersian.length) {
  console.log(`\nKeys with no Persian/Arabic/Spanish source (fall back to English):`);
  for (const key of missingPersian.slice(0, 40)) console.log(`  - ${key}`);
  if (missingPersian.length > 40) console.log(`  … and ${missingPersian.length - 40} more`);
}
const samples = ["Home", "Store assistant", "Featured designs", "Cart", "Run audit", "Something went wrong; try again."];
console.log("\nSamples:");
for (const key of samples) console.log(`  ${key} => fa: ${dict.get(key)?.fa ?? "(missing)"} | ar: ${dict.get(key)?.ar ?? "-"} | de: ${dict.get(key)?.de ?? "-"}`);
if (persianScript < 100) {
  console.error("\nFAILED: too few Persian strings extracted; the bundle is not usable.");
  process.exit(1);
}
