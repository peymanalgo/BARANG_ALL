// Android and iOS render only TTF/OTF, while the B2C web fonts are WOFF2. This script pulls the
// same 40 typography families (all SIL OFL Google Fonts) from the @expo-google-fonts npm packages
// and copies exactly one TTF per family into mobile/assets/fonts. Provenance: npm registry.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, "..", "mobile", "assets", "fonts");
const tmpDir = join(process.env.TEMP || "/tmp", "barang-native-fonts");

const WEIGHT_FILE = { 400: "400Regular", 600: "600SemiBold", 700: "700Bold" };

// [family used by the app, npm slug, weight]
const FONTS = [
  ["BarangStore-Arabic", "noto-sans-arabic", 400],
  ["BarangStore-Arabic", "noto-sans-arabic", 700],
  ["BarangStore-Latin", "inter", 400],
  ["BarangStore-Latin", "inter", 700],
  ["WD Vazirmatn", "vazirmatn", 700],
  ["WD Lalezar", "lalezar", 400],
  ["WD Markazi Text", "markazi-text", 400],
  ["WD Amiri", "amiri", 400],
  ["WD Cairo", "cairo", 400],
  ["WD Tajawal", "tajawal", 400],
  ["WD Almarai", "almarai", 400],
  ["WD Noto Naskh", "noto-naskh-arabic", 400],
  ["WD Noto Kufi", "noto-kufi-arabic", 400],
  ["WD Nastaliq", "noto-nastaliq-urdu", 400],
  ["WD Scheherazade", "scheherazade-new", 400],
  ["WD Changa", "changa", 400],
  ["WD El Messiri", "el-messiri", 400],
  ["WD Reem Kufi", "reem-kufi", 400],
  ["WD Mada", "mada", 400],
  ["WD Aref Ruqaa", "aref-ruqaa", 400],
  ["WD Katibeh", "katibeh", 400],
  ["WD Gulzar", "gulzar", 400],
  ["WD Mirza", "mirza", 400],
  ["WD Kufam", "kufam", 400],
  ["WD Inter", "inter", 700],
  ["WD Oswald", "oswald", 700],
  ["WD Playfair Display", "playfair-display", 400],
  ["WD Roboto", "roboto", 700],
  ["WD Open Sans", "open-sans", 700],
  ["WD Lato", "lato", 700],
  ["WD Montserrat", "montserrat", 700],
  ["WD Poppins", "poppins", 600],
  ["WD Raleway", "raleway", 700],
  ["WD Nunito", "nunito", 700],
  ["WD Work Sans", "work-sans", 700],
  ["WD Rubik", "rubik", 700],
  ["WD Quicksand", "quicksand", 700],
  ["WD Merriweather", "merriweather", 400],
  ["WD PT Serif", "pt-serif", 400],
  ["WD EB Garamond", "eb-garamond", 400],
  ["WD Bebas Neue", "bebas-neue", 400],
  ["WD Anton", "anton", 400],
  ["WD Archivo Black", "archivo-black", 400],
  ["WD Pacifico", "pacifico", 400],
];

const slugs = [...new Set(FONTS.map(([, slug]) => slug))];
rmSync(tmpDir, { recursive: true, force: true });
mkdirSync(tmpDir, { recursive: true });
writeFileSync(join(tmpDir, "package.json"), JSON.stringify({ name: "barang-native-fonts", private: true }));
console.log(`Installing ${slugs.length} font packages into ${tmpDir} ...`);
execFileSync(process.execPath, [npmCli(), "install", "--no-audit", "--no-fund", "--ignore-scripts", "--no-save", ...slugs.map((s) => `@expo-google-fonts/${s}`)], {
  cwd: tmpDir,
  stdio: "inherit",
});

mkdirSync(outDir, { recursive: true });
const manifest = [];
const missing = [];
for (const [family, slug, weight] of FONTS) {
  const pkgDir = join(tmpDir, "node_modules", "@expo-google-fonts", slug);
  const files = existsSync(pkgDir) ? walk(pkgDir).filter((f) => f.endsWith(".ttf") && !/italic|slanted/i.test(f)) : [];
  const wanted = new RegExp(`_${WEIGHT_FILE[weight]}\\.ttf$`, "i");
  const byWeight = files.filter((f) => wanted.test(f));
  const source = byWeight[0] || files.find((f) => new RegExp(`_${weight}`).test(f));
  if (!source) {
    missing.push(`${family} (${slug} @${weight})`);
    continue;
  }
  const fileName = `${family.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${weight}.ttf`;
  copyFileSync(source, join(outDir, fileName));
  manifest.push({ family, file: fileName, weight, package: `@expo-google-fonts/${slug}` });
}
writeFileSync(join(outDir, "manifest.json"), JSON.stringify({ license: "SIL Open Font License 1.1", fonts: manifest }, null, 2));
rmSync(tmpDir, { recursive: true, force: true });
console.log(`\nCopied ${manifest.length} TTF files to ${outDir}`);
if (missing.length) {
  console.error(`MISSING ${missing.length}:\n  ${missing.join("\n  ")}`);
  process.exit(1);
}
execFileSync(process.execPath, [join(here, "gen-font-assets.mjs")], { stdio: "inherit" });

// On Windows `npm` is a .cmd shim that cannot be spawned without a shell, so run npm's CLI entry
// point with the current Node binary instead (no shell, arguments passed as an array).
function npmCli() {
  const cli = join(dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js");
  if (!existsSync(cli)) throw new Error(`npm CLI not found next to the Node binary (expected ${cli})`);
  return cli;
}

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]
  );
}
