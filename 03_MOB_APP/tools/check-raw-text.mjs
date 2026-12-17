// Finds user-visible text that is written directly in English instead of going through tk()/t().
//
// A translation dictionary cannot help text that never reaches it, so this reads the JSX of app/ and src/
// and reports:
//   JSX-TEXT   literal text inside a JSX element                 <Text>Something went wrong</Text>
//   JSX-ATTR   a literal label/placeholder/title/...              placeholder="Search designs..."
//   JSX-EXPR   a string or template with words in a {…}          {" · "}{count}{" designs"}
// Only JSX content counts (routes, storage keys and test ids built in plain code are never shown). A value
// is text when it has two consecutive lowercase letters; brands, formats and acronyms (PEYRANG, PNG, JPG)
// are written the same way in every language.
//
// Usage: node tools/check-raw-text.mjs     -> report, exit 1 on any finding
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const mobileRoot = join(here, "..", "mobile");
const ts = createRequire(join(mobileRoot, "package.json"))("typescript");

const TEXT_ATTRS = new Set(["label", "placeholder", "title", "subtitle", "hint", "description", "message", "text", "accessibilityLabel", "accessibilityHint", "accessibilityRoleDescription", "aria-label", "ariaLabel"]);
const LOWERCASE = /[a-z]{2,}/;
/** Values that are identical in every language although they contain lowercase letters. */
const NOT_TEXT = (value) =>
  /^(\/|https?:|\?|&|#|-|\.|rgb\()/i.test(value) || // routes, URLs, colors, file extensions
  /^(cm|mm|px|kg|WhatsApp|Telegram|name@example\.com)$/i.test(value.trim());
const hasWords = (value) => LOWERCASE.test(value) && !NOT_TEXT(value);
const findings = [];

function walk(dir, list = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", ".expo", "dist", "public"].includes(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, list);
    else if (/\.tsx$/.test(entry.name)) list.push(full);
  }
  return list;
}

/** String parts of a template literal or of `a + " text"`, so `${n} designs` and `n + " designs"` are both seen. */
function wordsIn(node) {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return [node.text];
  if (ts.isTemplateExpression(node)) return [node.head.text, ...node.templateSpans.map((span) => span.literal.text)];
  if (ts.isParenthesizedExpression(node)) return wordsIn(node.expression);
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) return [...wordsIn(node.left), ...wordsIn(node.right)];
  return [];
}

const files = [join(mobileRoot, "app"), join(mobileRoot, "src")].flatMap((dir) => walk(dir));
for (const file of files) {
  const rel = relative(mobileRoot, file).replace(/\\/g, "/");
  const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const line = (node) => source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
  const report = (kind, node, text) => findings.push(`${kind.padEnd(9)} ${rel}:${line(node)}  ${JSON.stringify(text.trim().slice(0, 90))}`);

  const visit = (node) => {
    if (ts.isJsxAttribute(node)) {
      // Only text attributes are inspected; style, testID and event handlers never reach the screen as text.
      if (TEXT_ATTRS.has(node.name.getText(source)) && node.initializer) {
        for (const part of wordsIn(ts.isJsxExpression(node.initializer) ? node.initializer.expression : node.initializer)) {
          if (hasWords(part)) report("JSX-ATTR", node, part);
        }
      }
      return;
    }
    if (ts.isJsxText(node) && hasWords(node.text)) report("JSX-TEXT", node, node.text);
    else if (ts.isJsxExpression(node) && node.expression) {
      for (const part of wordsIn(node.expression)) if (hasWords(part)) report("JSX-EXPR", node, part);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
}

console.log(`files scanned: ${files.length} | findings: ${findings.length}`);
for (const line of findings.sort()) console.log("  " + line);
process.exit(findings.length ? 1 : 0);
