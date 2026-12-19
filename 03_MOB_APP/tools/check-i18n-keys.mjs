// Verifies that every user-facing string in the mobile sources is translated in all 9 languages.
//
// Scanned: tk("…") keys, inline t("fa", "en", "ar", "es") calls and the title/text property tables in app/.
// Reported: MISSING (no translation source at all), NO-PERSIAN, and every culture that would be shown the
// English text (NO-AR / NO-ES / EN-FALLBACK). Strings without a lowercase letter (acronyms, numbers,
// file formats) are the same in every language and are skipped.
//
// Usage: node tools/check-i18n-keys.mjs            -> report, exit 1 on any problem
//        node tools/check-i18n-keys.mjs --dump     -> also write tools/i18n-missing.json (English text -> missing cultures)
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const mobileRoot = join(here, "..", "mobile");
const ts = createRequire(join(mobileRoot, "package.json"))("typescript");

// The translation modules are transpiled in memory so the check uses the exact lookup the app performs
const cache = new Map();
function loadTs(file) {
  if (!/\.(ts|tsx|json)$/.test(file)) file += ".ts";
  if (cache.has(file)) return cache.get(file).exports;
  if (file.endsWith(".json")) {
    const value = JSON.parse(readFileSync(file, "utf8"));
    cache.set(file, { exports: value });
    return value;
  }
  const module = { exports: {} };
  cache.set(file, module);
  const output = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React },
  }).outputText;
  const localRequire = (id) =>
    id.startsWith(".")
      ? loadTs(resolveTs(dirname(file), id))
      : createRequire(join(mobileRoot, "package.json"))(id);
  new Function("module", "exports", "require", output)(module, module.exports, localRequire);
  return module.exports;
}
function resolveTs(dir, id) {
  for (const candidate of [join(dir, id), `${join(dir, id)}.ts`, `${join(dir, id)}.tsx`]) {
    if (existsSync(candidate) && /\.(ts|tsx|json)$/.test(candidate)) return candidate;
  }
  throw new Error(`Cannot resolve ${id} from ${dir}`);
}

const translations = loadTs(join(mobileRoot, "src", "i18n", "translations.ts"));
const CULTURES = ["fa", "ar", "es", "de", "nl", "it", "fr", "pt"];

function walk(dir, list = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", ".expo", "dist", "public"].includes(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, list);
    else if (/\.(ts|tsx)$/.test(entry.name)) list.push(full);
  }
  return list;
}

const files = [join(mobileRoot, "app"), join(mobileRoot, "src")].flatMap((dir) => walk(dir));
const STR = `(?:"((?:[^"\\\\]|\\\\.)*)"|'((?:[^'\\\\]|\\\\.)*)')`;
const TK_CALL = new RegExp(`\\btk\\(\\s*${STR}`, "g");
const T_OBJECT = /\b(?:title|text):\s*"((?:[^"\\]|\\.)+)"/g;
// t(fa, en[, ar[, es]]) — up to four comma separated string literals
const T_CALL = new RegExp(`\\bt\\(\\s*${STR}\\s*,\\s*${STR}(?:\\s*,\\s*${STR})?(?:\\s*,\\s*${STR})?\\s*\\)`, "g");
const unescape = (value) => (value === undefined ? undefined : value.replace(/\\"/g, '"'));

/** usage: { en, places, inline?: { fa, ar, es } } */
const used = new Map();
// viaTk marks a key that is looked up without call-site translations somewhere (tk("…") or a string table)
const add = (en, place, inline, viaTk = false) => {
  const entry = used.get(en) ?? { en, places: [], inline: null, viaTk: false };
  entry.places.push(place);
  if (inline && !entry.inline) entry.inline = inline;
  if (viaTk) entry.viaTk = true;
  used.set(en, entry);
};

for (const file of files) {
  const text = readFileSync(file, "utf8");
  const rel = relative(mobileRoot, file).replace(/\\/g, "/");
  for (const m of text.matchAll(TK_CALL)) add(unescape(m[1] ?? m[2]), `${rel} (tk)`, undefined, true);
  for (const m of text.matchAll(T_CALL)) {
    const [fa, en, ar, es] = [m[1], m[3], m[5], m[7]].map(unescape);
    add(en, `${rel} (t)`, { fa: fa.replace(/\\"/g, '"'), ar, es });
  }
  // The title/text property scan is for the string tables declared in route files (FEATURES, WHY, QUESTIONS, ...)
  if (/^app\//.test(rel)) {
    for (const m of text.matchAll(T_OBJECT)) add(m[1], `${rel} (title/text property)`);
  }
}

// Keys reached through a variable (tk(line), tk(SHIPMENT[code]), t(NOTICE.fa, ...)) are invisible to the regexes,
// so the string tables of every file with such a call are read from the syntax tree: the values of `const X = {…}`
// and `const X = […]` are keys, except the properties that hold codes and the objects shaped { fa, en, ar, es }.
const DYNAMIC_LOOKUP = /\b(?:tk|t|lookup)\(\s*[A-Za-z_(]/;
const CODE_PROPS = new Set(["code", "icon", "key", "name", "id", "value", "pathname", "url", "uri", "href", "source", "family", "color", "tint", "side", "field", "path", "type", "unit", "lang", "culture", "method", "kind", "style", "weight", "align"]);
const isText = (node) => ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node);
const propName = (prop) =>
  ts.isIdentifier(prop.name) ? prop.name.text : ts.isStringLiteral(prop.name) ? prop.name.text : null;

for (const file of files) {
  const text = readFileSync(file, "utf8");
  if (!DYNAMIC_LOOKUP.test(text)) continue;
  const rel = relative(mobileRoot, file).replace(/\\/g, "/");
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);

  const collectObject = (obj) => {
    const props = obj.properties.filter(ts.isPropertyAssignment);
    const member = (wanted) => {
      const prop = props.find((p) => propName(p) === wanted);
      return prop && isText(prop.initializer) ? prop.initializer.text : undefined;
    };
    const fa = member("fa");
    if (fa !== undefined && member("en") !== undefined) {
      add(member("en"), `${rel} (inline table)`, { fa, ar: member("ar"), es: member("es") });
      return;
    }
    for (const prop of props) {
      const name = propName(prop);
      if (name && !CODE_PROPS.has(name) && isText(prop.initializer)) add(prop.initializer.text, `${rel} (table)`, undefined, true);
    }
  };
  const collect = (init) => {
    if (ts.isObjectLiteralExpression(init)) collectObject(init);
    else if (ts.isArrayLiteralExpression(init)) {
      for (const element of init.elements) {
        if (ts.isObjectLiteralExpression(element)) collectObject(element);
        else if (isText(element)) add(element.text, `${rel} (table)`, undefined, true);
      }
    }
  };
  const visit = (node) => {
    if (ts.isJsxAttribute(node)) return; // style/testID/handler values never reach the screen as text
    const table = ts.isVariableDeclaration(node)
      ? node.initializer
      : ts.isReturnStatement(node)
        ? node.expression
        : undefined;
    if (table) collect(table);
    ts.forEachChild(node, visit);
  };
  visit(source);
}

const needsTranslation = (value) => /[a-z]/.test(value);
const problems = [];
const missing = {};
let complete = 0;
let checked = 0;

// A key read through tk() cannot see the translations given to t() at another call site
for (const { en, places, inline: declared, viaTk } of used.values()) {
  const inline = viaTk ? null : declared;
  if (!needsTranslation(en)) continue;
  checked++;
  const lacking = [];
  for (const culture of CULTURES) {
    if (culture === "fa" && !inline) {
      if (!translations.EXTRA_DICT?.[en] && !translations.BUNDLE?.[en] && !translations.OVERLAY?.[en]) {
        problems.push(`MISSING    ${JSON.stringify(en)}  <- ${places[0]}`);
      } else if (translations.lookup("fa", en) === null) {
        problems.push(`NO-PERSIAN ${JSON.stringify(en)}  <- ${places[0]}`);
      }
      if (translations.lookup("fa", en) === null) lacking.push("fa");
      continue;
    }
    if (translations.lookup(culture, en, inline ? inline : undefined) === null) lacking.push(culture);
  }
  if (lacking.length) missing[en] = lacking;
  else complete++;

  if (inline && lacking.includes("fa")) problems.push(`NO-FA      ${JSON.stringify(en)}  <- ${places[0]}`);
  if (lacking.includes("ar")) problems.push(`NO-AR      ${JSON.stringify(en)}  <- ${places[0]}`);
  if (lacking.includes("es")) problems.push(`NO-ES      ${JSON.stringify(en)}  <- ${places[0]}`);
  if (lacking.some((culture) => ["de", "nl", "it", "fr", "pt"].includes(culture))) {
    problems.push(`EN-FALLBACK [${lacking.join(",")}] ${JSON.stringify(en)}  <- ${places[0]}`);
  }
}

console.log(
  `files scanned: ${files.length} | distinct strings: ${used.size} | translated: ${checked} | complete in 8 non-English cultures: ${complete} | problems: ${problems.length}`
);
for (const line of problems.sort()) console.log("  " + line);
if (process.argv.includes("--dump")) {
  writeFileSync(join(here, "i18n-missing.json"), JSON.stringify(missing, null, 2) + "\n");
  console.log(`wrote tools/i18n-missing.json (${Object.keys(missing).length} strings)`);
}
if (problems.length) process.exit(1);
