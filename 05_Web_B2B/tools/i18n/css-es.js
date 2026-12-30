// One-off: teaches the public stylesheet the third language (Spanish) — every rule written for the English mode
// (html[data-site-lang="en"] … / [lang=en]) also applies to the Spanish mode, plus the visibility rules of the
// per-language sibling blocks. Idempotent. Run from the project root: node tools/i18n/css-es.js
const fs = require('fs');
const file = 'public/assets/css/barang.css';
let s = fs.readFileSync(file, 'utf8');
if (s.includes('[data-site-lang="es"]')) {
    console.log('already applied');
    process.exit(0);
}
let n = 0;
const rep = (a, b) => { const parts = s.split(a); n += parts.length - 1; s = parts.join(b); };
rep('html[data-site-lang="en"]', 'html:is([data-site-lang="en"],[data-site-lang="es"])');
rep('html[data-site-lang=en]', 'html:is([data-site-lang="en"],[data-site-lang="es"])');
rep('[lang=en]', ':is([lang=en],[lang=es])'); // unquoted first: the quoted form below never matches the inserted text
rep('[lang="en"]', ':is([lang=en],[lang=es])');
const oldRule = '[data-i18n-omit="true"],html[data-site-lang="fa"] [data-lang-only="en"],html:is([data-site-lang="en"],[data-site-lang="es"]) [data-lang-only="fa"]{display:none!important}';
if (!s.includes(oldRule)) { console.error('lang-only rule not found'); process.exit(1); }
rep(oldRule, '[data-i18n-omit="true"],html[data-site-lang="fa"] [data-lang-only="en"],html[data-site-lang="fa"] [data-lang-only="es"],html:not([data-site-lang="fa"]) [data-lang-only="fa"],html:not([data-site-lang="es"]) [data-lang-only="es"],html[data-site-lang="es"] [data-lang-hide="es"]{display:none!important}');
rep('#glossary .kb-draft[data-lang-only=en]{direction:ltr;text-align:left}', '#glossary .kb-draft[data-lang-only=en],#glossary .kb-draft[data-lang-only=es]{direction:ltr;text-align:left}');
fs.writeFileSync(file, s);
console.log('replacements', n);
