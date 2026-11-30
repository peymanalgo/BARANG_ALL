// مولد فونت‌های سلکتور متن و تایپوگرافی — دانلود + تولید CSS و manifest
// حداقل ۲۰ فونت فارسی و ۲۰ انگلیسی (همه OFL/آزاد از fontsource)
// خروجی: wwwroot/fonts/*.woff2 ، wwwroot/css/wizard-fonts.css ، wwwroot/fonts/wd-fonts.json
const fs = require("fs");
const path = require("path");
const ROOT = "D:/00_BARANG/02_WebAPP_B2C/BARANG.B2C.Web/wwwroot";
const FDIR = path.join(ROOT, "fonts");
const CDN = "https://cdn.jsdelivr.net/npm/@fontsource";
const AR_RANGE = "U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0897-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC";

// [fontsourceId, weight, faLabel, latinLabel]
const FA = [
  ["vazirmatn", 700, "وزیرمتن", "Vazirmatn"],
  ["lalezar", 400, "لاله‌زار", "Lalezar"],
  ["markazi-text", 400, "مرکزی", "Markazi Text"],
  ["amiri", 400, "امیری", "Amiri"],
  ["cairo", 400, "قاهره", "Cairo"],
  ["tajawal", 400, "تجول", "Tajawal"],
  ["almarai", 400, "المراعی", "Almarai"],
  ["noto-naskh-arabic", 400, "نسخ نوتو", "Noto Naskh"],
  ["noto-kufi-arabic", 400, "کوفی نوتو", "Noto Kufi"],
  ["noto-nastaliq-urdu", 400, "نستعلیق نوتو", "Nastaliq"],
  ["scheherazade-new", 400, "شهرزاد", "Scheherazade"],
  ["changa", 400, "چنگا", "Changa"],
  ["el-messiri", 400, "المسیری", "El Messiri"],
  ["reem-kufi", 400, "ریم کوفی", "Reem Kufi"],
  ["mada", 400, "مدا", "Mada"],
  ["aref-ruqaa", 400, "عارف رقعه", "Aref Ruqaa"],
  ["katibeh", 400, "کتیبه", "Katibeh"],
  ["gulzar", 400, "گلزار", "Gulzar"],
  ["mirza", 400, "میرزا", "Mirza"],
  ["kufam", 400, "کوفام", "Kufam"],
];
const EN = [
  ["inter", 700, "Inter"],
  ["oswald", 700, "Oswald"],
  ["playfair-display", 400, "Playfair Display"],
  ["roboto", 700, "Roboto"],
  ["open-sans", 700, "Open Sans"],
  ["lato", 700, "Lato"],
  ["montserrat", 700, "Montserrat"],
  ["poppins", 600, "Poppins"],
  ["raleway", 700, "Raleway"],
  ["nunito", 700, "Nunito"],
  ["work-sans", 700, "Work Sans"],
  ["rubik", 700, "Rubik"],
  ["quicksand", 700, "Quicksand"],
  ["merriweather", 400, "Merriweather"],
  ["pt-serif", 400, "PT Serif"],
  ["eb-garamond", 400, "EB Garamond"],
  ["bebas-neue", 400, "Bebas Neue"],
  ["anton", 400, "Anton"],
  ["archivo-black", 400, "Archivo Black"],
  ["pacifico", 400, "Pacifico"],
];

const isWoff2 = (buf) => buf.length > 4 && buf.slice(0, 4).toString("ascii") === "wOF2";
async function dl(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error("HTTP " + r.status);
  const b = Buffer.from(await r.arrayBuffer());
  if (!isWoff2(b)) throw new Error("not woff2");
  return b;
}
const slug = (id) => "wd-" + id.replace(/^noto-/, "noto-") + "";

(async () => {
  fs.mkdirSync(FDIR, { recursive: true });
  const manifest = [];
  const css = [];
  let okFa = 0, okEn = 0, failed = [];
  for (const [id, w, fa, latin] of FA) {
    try {
      const ar = await dl(`${CDN}/${id}@5/files/${id}-arabic-${w}-normal.woff2`);
      fs.writeFileSync(path.join(FDIR, `wd-${id}-arabic.woff2`), ar);
      const la = await dl(`${CDN}/${id}@5/files/${id}-latin-${w}-normal.woff2`);
      fs.writeFileSync(path.join(FDIR, `wd-${id}-latin.woff2`), la);
      const fam = "WD " + latin;
      css.push(`@font-face{font-family:'${fam}';src:url('../fonts/wd-${id}-latin.woff2') format('woff2');font-weight:${w};font-display:swap}`);
      css.push(`@font-face{font-family:'${fam}';src:url('../fonts/wd-${id}-arabic.woff2') format('woff2');font-weight:${w};unicode-range:${AR_RANGE}}`);
      manifest.push({ family: fam, label: `${fa} — ${latin}`, group: "fa", weight: w });
      okFa++;
    } catch (e) { failed.push(id + " (fa): " + e.message); }
  }
  for (const [id, w, latin] of EN) {
    try {
      const la = await dl(`${CDN}/${id}@5/files/${id}-latin-${w}-normal.woff2`);
      fs.writeFileSync(path.join(FDIR, `wd-${id}.woff2`), la);
      const fam = "WD " + latin;
      css.push(`@font-face{font-family:'${fam}';src:url('../fonts/wd-${id}.woff2') format('woff2');font-weight:${w};font-display:swap}`);
      manifest.push({ family: fam, label: latin, group: "en", weight: w });
      okEn++;
    } catch (e) { failed.push(id + " (en): " + e.message); }
  }
  // قواعد پایه (شامل ۳ فونت قبلی)
  css.unshift(`@font-face{font-family:'WD Vazirmatn';src:url('../fonts/wd-vazirmatn-latin.woff2') format('woff2');font-weight:700;font-display:swap}`);
  css.unshift(`@font-face{font-family:'WD Vazirmatn';src:url('../fonts/wd-vazirmatn.woff2') format('woff2');font-weight:700;unicode-range:${AR_RANGE}}`);
  css.unshift(`@font-face{font-family:'WD Lalezar';src:url('../fonts/wd-lalezar-latin.woff2') format('woff2');font-weight:400;font-display:swap}`);
  css.unshift(`@font-face{font-family:'WD Lalezar';src:url('../fonts/wd-lalezar.woff2') format('woff2');font-weight:400;unicode-range:${AR_RANGE}}`);
  css.unshift(`@font-face{font-family:'WD Markazi';src:url('../fonts/wd-markazi-latin.woff2') format('woff2');font-weight:400;font-display:swap}`);
  css.unshift(`@font-face{font-family:'WD Markazi';src:url('../fonts/wd-markazi.woff2') format('woff2');font-weight:400;unicode-range:${AR_RANGE}}`);
  css.unshift(`@font-face{font-family:'WD Inter';src:url('../fonts/inter-v20-latin-variable.woff2') format('woff2');font-weight:400 700;font-display:swap}`);
  css.push(`#wz .fselect{width:100%;background:#1a2436;border:1px solid rgba(255,255,255,.12);color:#eef2fa;border-radius:12px;padding:10px 12px;font-size:12.5px;font-weight:700;outline:none}
#wz .fselect:focus{border-color:rgba(246,178,60,.5)}
#wz .fselect option,#wz .fselect optgroup{background:#16233c;color:#eef2fa}`);
  fs.writeFileSync(path.join(ROOT, "css", "wizard-fonts.css"), css.join("\n") + "\n");
  fs.writeFileSync(path.join(FDIR, "wd-fonts.json"), JSON.stringify({ fonts: manifest }, null, 1) + "\n");
  console.log(`fa ok: ${okFa} | en ok: ${okEn} | css rules: ${css.length}`);
  if (failed.length) console.log("FAILED:", failed.join(" | "));
})();
