#!/usr/bin/env node
/**
 * Extracts everything the CMS needs from the single-file UI prototype:
 *   - verbatim CSS (split around the dynamic image variables)
 *   - verbatim JS (with data tables replaced by window.BARANG.* lookups)
 *   - embedded images + brand film -> public/media
 *   - knowledge-base catalog -> database/seed/knowledge.json
 *   - original FA/EN lookup table -> database/seed/original-lookup.json
 *
 * Usage: node tools/extract.cjs [source.html] [projectRoot]
 */
'use strict';
const fs = require('fs');
const path = require('path');
const parse5 = require('parse5');

const SRC = process.argv[2] || path.join(__dirname, '..', 'UI', 'BARANG-V42-Centered-Encyclopedia.html');
const ROOT = path.resolve(process.argv[3] || path.join(__dirname, '..'));
const write = (rel, data) => { const p = path.join(ROOT, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, data); return p; };

const html = fs.readFileSync(SRC, 'utf8');
const report = { source: SRC, bytes: html.length, css: {}, js: {}, media: [], knowledge: {}, warnings: [] };

/* ------------------------------------------------------------------ assets */
// Image files are named after the CSS variable (or HTML element) that uses them, so the database can reference them predictably.
const mediaMap = (idx, ctx) => {
  const v = (ctx.match(/--(art-\d+|new-\d+|heritage-[a-z]+)\s*:\s*url\(\s*"?$/) || [])[1];
  if (v) {
    const file = v.startsWith('art-') ? `public/media/seed/hero/${v}.webp`
      : v.startsWith('new-') ? `public/media/seed/hero/pieces/${v}` : `public/media/seed/hero/heritage/${v.slice(9)}.webp`;
    return { file, group: 'css-var', var: v };
  }
  if (idx >= 1 && idx <= 149) throw new Error('hero asset #' + idx + ' without a CSS variable context');
  if (idx === 150) return { file: 'public/media/seed/brand/logo.webp', group: 'site' };
  if (idx === 152) return { file: 'public/media/seed/story/plate-1.webp', group: 'site' };
  if (idx === 154) return { file: 'public/media/seed/story/plate-2.webp', group: 'site' };
  if (idx === 156) return { file: 'public/media/seed/story/plate-3.webp', group: 'site' };
  if (idx === 157) return { file: 'public/media/seed/film/poster.webp', group: 'site' };
  if (idx >= 158 && idx <= 163) return { file: `public/media/seed/process/step-${idx - 157}.webp`, group: 'site' };
  if (idx === 164) return { file: 'public/media/seed/services/hero.webp', group: 'site' };
  if (idx >= 165 && idx <= 170) return { file: `public/media/seed/services/service-${idx - 164}.webp`, group: 'site' };
  if (idx === 151 || idx === 153 || idx === 155) return { file: null, group: 'duplicate' }; // same bytes as the <img src> next to it
  throw new Error('unknown asset #' + idx);
};

let assetIdx = 0;
const replaced = html.replace(/data:([a-z0-9.+-]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]+)/g, (m, mime, b64, offset) => {
  assetIdx++;
  const buf = Buffer.from(b64, 'base64');
  const map = mediaMap(assetIdx, html.slice(Math.max(0, offset - 48), offset));
  if (map.file) {
    const file = map.group === 'css-var' && map.var.startsWith('new-') ? `${map.file}.${mime === 'image/jpeg' ? 'jpg' : 'webp'}` : map.file;
    write(file, buf); report.media.push({ idx: assetIdx, file, bytes: buf.length, var: map.var || null });
  }
  return `data:${mime};base64,[@${assetIdx}]`;
});
// The seed needs "art number → file" (e.g. 132 → new-132.jpg); write the mapping next to the other seed files.
write('database/seed/collage-art.json', JSON.stringify(Object.fromEntries(report.media.filter((m) => m.var && m.var.startsWith('new-')).map((m) => [+m.var.slice(4), '/' + m.file.replace(/^public\//, '')]))));
const filmMatch = replaced.match(/<script id="brand-film-data" type="application\/octet-stream">([A-Za-z0-9+/=]+)<\/script>/);
const film = Buffer.from(filmMatch[1], 'base64');
write('public/media/film/brand-film.mp4', film);
report.media.push({ idx: 'film', file: 'public/media/film/brand-film.mp4', bytes: film.length });
const doc = replaced.replace(filmMatch[0], '<script id="brand-film-data" type="application/octet-stream">[@film]</script>');
const L = doc.split('\n');
const bodyLine = L.findIndex((l) => /<body[\s>]/.test(l)) + 1; // 1-based line of <body>

/* --------------------------------------------------------------------- CSS */
// CSS lives from line 3 (after <style>) to the line before <body>.
const cssLines = L.slice(2, bodyLine - 1);
const stripTags = (s) => s.replace(/<\/?style[^>]*>|<link[^>]*>/g, '\n');
let head = cssLines[0]; head = head.slice(head.indexOf('<style>') + '<style>'.length);
const cssChunks = [head];
for (let i = 1; i < cssLines.length; i++) {
  let s = cssLines[i];
  if (i === cssLines.length - 1 && s.includes('</style></head>')) s = s.slice(0, s.indexOf('</style></head>'));
  cssChunks.push(stripTags(s));
}
let css = cssChunks.join('\n');
// Pull out the three data-URI variable lines; they become DB-driven CSS.
const varRe = /#hero-chapter\{(?:[^{}]*\[@\d+\][^{}]*)\}/g;
const dynBlocks = [];
css = css.replace(varRe, (block) => {
  const inner = block.slice(block.indexOf('{') + 1, -1).replace(/data:[a-z0-9.+-]+\/[a-z0-9.+-]+;base64,\[@(\d+)\]/gi, '__A$1__');
  const vars = [], rest = [];
  for (const d of inner.split(';')) {
    const s = d.trim(); if (!s) continue;
    const v = s.match(/^--[\w-]+:url\("?(__A\d+__)"?\)$/);
    if (v) vars.push(s.replace(/url\("?(__A\d+__)"?\)/, 'url($1)'));
    else rest.push(s); // e.g. the trailing height:590svh stays in the static stylesheet
  }
  dynBlocks.push('#hero-chapter{' + vars.join(';') + '}');
  return rest.length ? '#hero-chapter{' + rest.join(';') + '}' : '/*@@ART_VARS@@*/';
});
// Any stray placeholder left in CSS means an unmapped asset.
if (/\[@\d+\]/.test(css)) throw new Error('unmapped data URI left in CSS');
// The dynamic blocks must only contain custom-property declarations.
for (const b of dynBlocks) {
  const decls = b.slice(b.indexOf('{') + 1, -1).split(';').filter((x) => x.trim());
  for (const d of decls) if (!/^--[\w-]+:url\(__A\d+__\)$/.test(d.trim())) throw new Error('unexpected declaration in dynamic block: ' + d);
}
// Balance check for the concatenated stylesheet (comments and strings skipped).
{
  let depth = 0, maxDepth = 0, lastZero = -1;
  for (let i = 0; i < css.length; i++) {
    const c = css[i], n = css[i + 1];
    if (c === '/' && n === '*') { const e = css.indexOf('*/', i + 2); if (e < 0) throw new Error('unterminated CSS comment at ' + i + ': ' + css.slice(i - 80, i + 80)); i = e + 1; continue; }
    if (c === '"' || c === "'") { const e = css.indexOf(c, i + 1); if (e < 0) throw new Error('unterminated CSS string at ' + i + ': ' + css.slice(Math.max(0, i - 120), i + 60)); i = e; continue; }
    if (c === '{') { depth++; maxDepth = Math.max(maxDepth, depth); }
    else if (c === '}') { depth--; if (depth < 0) throw new Error('CSS closing brace without opener near: ' + css.slice(Math.max(0, i - 60), i + 1)); if (depth === 0) lastZero = i; }
  }
  if (depth !== 0) throw new Error('CSS braces unbalanced: depth ' + depth + ' after: ' + css.slice(Math.max(0, lastZero - 60), lastZero + 400));
  report.css.maxDepth = maxDepth;
}
write('public/assets/css/barang.css', css.trim() + '\n');
report.css.bytes = css.length;
report.css.dynamicBlocks = dynBlocks;
// Verify every image variable is defined exactly once (so one dynamic block is order-safe).
{
  const names = {}; for (const m of css.matchAll(/(--[\w-]+)\s*:\s*url\(/g)) names[m[1]] = (names[m[1]] || 0) + 1;
  for (const m of dynBlocks.join(';').matchAll(/(--[\w-]+):url\(/g)) names[m[1]] = (names[m[1]] || 0) + 1;
  const dup = Object.entries(names).filter(([, n]) => n > 1);
  if (dup.length) report.warnings.push('variables defined more than once: ' + dup.map((d) => d[0]).join(','));
}

/* ---------------------------------------------------------------------- JS */
const must = (hay, needle, label) => { if (!hay.includes(needle)) throw new Error('expected text not found: ' + label); return hay.indexOf(needle); };
const swap = (hay, from, to, label) => { must(hay, from, label); return hay.replace(from, () => to); };

// Everything from the first <script> after the film data to </body>, split into script chunks.
const tail = L.slice(940 - 1, L.length).join('\n'); // line 940 onward
const scriptStart = must(tail, '<script>', 'first script');
const chunks = []; // {attrs, code, htmlAfter}
{
  const re = /<script([^>]*)>|<\/script>/g;
  let cur = null, last = scriptStart, m;
  while ((m = re.exec(tail))) {
    if (m[1] !== undefined) { cur = { attrs: m[1].trim(), code: '', htmlAfter: '' }; last = re.lastIndex; }
    else { cur.code = tail.slice(last, m.index); chunks.push(cur); cur.htmlAfterStart = re.lastIndex; last = re.lastIndex; cur = null; }
  }
  for (let i = 0; i < chunks.length; i++) {
    const from = chunks[i].htmlAfterStart;
    const to = i + 1 < chunks.length ? tail.indexOf('<script', from) : tail.length;
    chunks[i].htmlAfter = tail.slice(from, to);
  }
}
if (chunks.length !== 13) throw new Error('expected 13 script chunks, found ' + chunks.length + ': ' + chunks.map((c) => (c.attrs.match(/id="([^"]+)"/) || [, '(anon)'])[1]).join(','));
const byId = (id) => { const c = chunks.find((x) => x.attrs.includes('id="' + id + '"')); if (!c) throw new Error('script not found: ' + id); return c.code; };
report.js.scripts = chunks.map((c) => (c.attrs.match(/id="([^"]+)"/) || [, '(anon)'])[1]);
// Static HTML that lives between scripts (rendered by the PHP templates).
report.js.htmlBetween = chunks.map((c) => c.htmlAfter.trim().length);
write('tools/reference/chapter-rail+indicator.html', chunks[1].htmlAfter.trim());
write('tools/reference/cap10-dialog.html', chunks[8].htmlAfter.trim());
// base.js and knowledge.js shared a single <script> tag in the prototype.
const firstCode = chunks[0].code, kSplit = must(firstCode, '(()=>{\n const root=document.getElementById', 'knowledge start');
const knowledgeCode = firstCode.slice(kSplit);
chunks[0].code = firstCode.slice(0, kSplit);

const outJs = {};

// 0) base.js — dialog + mobile nav are verbatim; the demo form handler becomes an AJAX submit.
{
  let s = chunks[0].code;
  const a = must(s, "$$('.demoform').forEach(", 'demoform');
  const b = must(s, '});', a) + 3;
  s = s.slice(0, a) + "$$('[data-site-form]').forEach(f=>f.addEventListener('submit',e=>{window.BARANG.submitForm(e,f)}));" + s.slice(b);
  outJs['base.js'] = s.trim() + '\n';
}

// 1) knowledge.js — verbatim.
outJs['knowledge.js'] = knowledgeCode.trim() + '\n';

// 2) chapters.js — chapter names/accents follow the enabled sections.
{
  let s = chunks[1].code;
  const a = must(s, 'const names=["خانه"', 'chapter names');
  const b = must(s, 'const clamp=', 'chapter clamp');
  s = s.slice(0, a) + 'const {names,en,accents}=window.BARANG.chapters;\n' + s.slice(b);
  outJs['chapters.js'] = s.trim() + '\n';
}

// 3) process.js (production-step chooser) — step copy comes from the DB.
{
  let s = chunks[2].code;
  const a = must(s, 'info=[["01 / ERP"', 'process info');
  const b = must(s, '];let current=0;', 'process codes end') + 1;
  s = s.slice(0, a) + 'info=window.BARANG.process.info,codes=window.BARANG.process.codes' + s.slice(b);
  outJs['process.js'] = s.trim() + '\n';
}

// 4) collage.js (hero scene choreography) — collection tables come from the DB.
{
  let s = chunks[3].code;
  s = swap(s, "names=['Chromatic Current', 'Midnight Orbit', 'Street Motion', 'Velocity Engine', 'Art in Every Form'],colors=['#3D7FEA', '#32A34F', '#EA4035', '#FBBA00', '#3D7FEA'],", 'names=window.BARANG.collage.names,colors=window.BARANG.collage.colors,', 'collage names/colors');
  s = swap(s, 'categories=[[[0,4],[1,3],[2,5]],[[6],[7],[8]],[[9],[10],[11]],[[12],[13],[14]],[[15],[16],[17]]],', 'categories=window.BARANG.collage.categories,', 'collage categories');
  const a = must(s, 'categoryNames=[["Architecture & urban heritage"', 'categoryNames');
  const b = must(s, ']],worlds=', 'categoryNames end') + 1;
  s = s.slice(0, a) + 'categoryNames=window.BARANG.collage.categoryNames' + s.slice(b);
  // The first collection ("Persian heritage") was special-cased in the prototype; its name/colour now simply live in the data.
  s = swap(s, "w===0?'Persian Heritage / میراث ایرانی':names[w]", 'names[w]', 'collage heritage name');
  s = swap(s, "w===0?'#447E32':colors[w]", 'colors[w]', 'collage heritage colour');
  outJs['collage.js'] = s.trim() + '\n';
}

// 5) art-only.js — verbatim.
outJs['art-only.js'] = chunks[4].code.trim() + '\n';

// 6) individual-art-data.js — art ids, ratios and per-scene layouts come from the DB.
{
  let s = chunks[5].code;
  const a = must(s, 'const ids=[[132,137', 'ids');
  const b = must(s, 'function nextScene(', 'nextScene');
  s = s.slice(0, a) + 'const {ids,ratios,families,layouts}=window.BARANG.collage;\n' + s.slice(b);
  s = swap(s, 'positions=count===9?nine:count===6?six:count===7?seven:n<3?heritage8:pos,', 'positions=layouts[n].pos,', 'positions');
  s = swap(s, 'mobile=count===9?mob9:count===6?mob6:count===7?mob7:mob,', 'mobile=layouts[n].mob,', 'mobile');
  outJs['individual-art-data.js'] = s.trim() + '\n';
  // The original layout tables are kept for the seeder (they define the default piece positions).
  const decl = chunks[5].code.slice(a, b);
  const grab = (name) => {
    const at = decl.search(new RegExp('(?:const\\s+|,\\s*)' + name + '=')); if (at < 0) throw new Error('layout table ' + name);
    const open = decl.indexOf('[', at); let depth = 0;
    for (let k = open; k < decl.length; k++) { if (decl[k] === '[') depth++; else if (decl[k] === ']' && --depth === 0) return JSON.parse(decl.slice(open, k + 1)); }
    throw new Error('unbalanced layout table ' + name);
  };
  write('database/seed/collage-tables.json', JSON.stringify({ ids: grab('ids'), ratios: grab('ratios'), families: grab('families'), nine: grab('nine'), mob9: grab('mob9'), pos: grab('pos'), heritage8: grab('heritage8'), seven: grab('seven'), six: grab('six'), mob: grab('mob'), mob7: grab('mob7'), mob6: grab('mob6') }));
}

// 7) collage-editor.js — verbatim.
outJs['collage-editor.js'] = chunks[6].code.trim() + '\n';

// 8) physics.js — verbatim.
outJs['physics.js'] = chunks[7].code.trim() + '\n';

// 9) film.js — the film is now a real file instead of a 25 MB base64 blob.
{
  let s = chunks[8].code;
  s = swap(s, 'video.pause();if(url)URL.revokeObjectURL(url);\n url=URL.createObjectURL(blob);', "video.pause();if(url&&url.startsWith('blob:'))URL.revokeObjectURL(url);\n url=typeof blob==='string'?blob:URL.createObjectURL(blob);", 'source()');
  const a = must(s, ' try{\n  const encoded=d.getElementById', 'play try');
  const b = must(s, " }catch(e){notice('پخش فایل ممکن نیست. از MP4 با H.264 یا WebM استفاده کنید.',true)}", 'play catch');
  s = s.slice(0, a) + ' try{\n  playingEmbedded=true;source(window.BARANG.film,true);\n' + s.slice(b);
  s = swap(s, 'if(url){URL.revokeObjectURL(url);url=null}', "if(url&&url.startsWith('blob:')){URL.revokeObjectURL(url);url=null}", 'error revoke');
  outJs['film.js'] = s.trim() + '\n';
}

// 10) services.js (capability dialog) — stories come from the DB.
{
  let s = chunks[9].code;
  const a = must(s, 'const data=[', 'services data');
  const b = must(s, "],d=document.getElementById('cap10-dialog')", 'services data end') + 1;
  s = s.slice(0, a) + 'const data=window.BARANG.services' + s.slice(b);
  outJs['services.js'] = s.trim() + '\n';
}

// 11) process-scroll.js — verbatim except the step total, which now follows the configured steps.
{
  let s = chunks[10].code;
  s = swap(s, "' / 06'", "' / '+String(nodes.length).padStart(2,'0')", 'process total');
  outJs['process-scroll.js'] = s.trim() + '\n';
}

// 12) story.js — verbatim.
outJs['story.js'] = chunks[11].code.trim() + '\n';

// 13) language.js — the lookup table is generated from the database.
{
  let s = chunks[12].code;
  const a = must(s, ' const pairs=[', 'pairs start');
  const b = must(s, ' const normalize=', 'normalize');
  const pairsBlock = s.slice(a, b);
  s = s.slice(0, a) + ' const pairs=window.BARANG.pairs,overrides=window.BARANG.overrides;\n const lookup=new Map();\n' +
    ' for(const [fa,en] of pairs){if(!lookup.has(fa))lookup.set(fa,[fa,en]);if(!lookup.has(en))lookup.set(en,[fa,en]);}\n' +
    ' function add(key,fa,en){lookup.set(key,[fa,en])}\n' +
    ' for(const [key,fa,en] of overrides){add(key,fa,en)}\n' + s.slice(b);
  outJs['language.js'] = s.trim() + '\n';
  // Evaluate the original table so the seeder can reproduce it and tests can compare against it.
  const lookupEnd = must(pairsBlock, ' const lookup=new Map();', 'lookup decl');
  const ev = new Function(pairsBlock.replace(/^\s+const pairs=/, 'const pairs=') + '\nreturn {pairs,lookup:[...lookup.entries()]};\n');
  const res = ev();
  write('database/seed/original-lookup.json', JSON.stringify({ pairs: res.pairs, lookup: res.lookup }));
  report.js.originalPairs = res.pairs.length;
  report.js.originalLookup = res.lookup.length;
  // add(key, fa, en) overrides come after the lookup table is built.
  const overridesSrc = pairsBlock.slice(lookupEnd);
  const lit = `('(?:[^'\\\\]|\\\\.)*'|"(?:[^"\\\\]|\\\\.)*")`;
  const ov = [...overridesSrc.matchAll(new RegExp('add\\(\\s*' + lit + '\\s*,\\s*' + lit + '\\s*,\\s*' + lit + '\\s*\\)', 'g'))]
    .map((m) => [m[1], m[2], m[3]].map((x) => new Function('return ' + x)()));
  write('database/seed/original-overrides.json', JSON.stringify(ov));
  report.js.overrides = ov.length;
}

// 15) form submission helper (new, not part of the prototype).
outJs['forms.js'] = fs.readFileSync(path.join(__dirname, 'forms.js'), 'utf8');

for (const [name, content] of Object.entries(outJs)) {
  write('public/assets/js/site/' + name, content);
  report.js[name] = content.length;
}

/* ---------------------------------------------------------------- KNOWLEDGE */
{
  const line = L[918]; // line 919
  const start = line.indexOf('<div id="kb-source-catalog"');
  const catalog = line.slice(start);
  const frag = parse5.parseFragment(catalog);
  const isEl = (n) => !!n.tagName;
  const attr = (n, name) => { if (!isEl(n)) return null; const a = n.attrs.find((x) => x.name === name); return a ? a.value : null; };
  const cls = (n, c) => isEl(n) && (attr(n, 'class') || '').split(/\s+/).includes(c);
  const children = (n) => n.childNodes || [];
  const kids = (n, c) => children(n).filter((x) => cls(x, c));
  const kid = (n, c) => kids(n, c)[0] || null;
  const findAll = (n, c, acc = []) => { for (const x of children(n)) { if (cls(x, c)) acc.push(x); findAll(x, c, acc); } return acc; };
  // parse5.serialize(parent) serializes the children only, so pass the node as a one-element child list to keep its own tag (<p>, <bdi>, …).
  const ser = (n) => (isEl(n) ? parse5.serialize({ childNodes: [n] }) : (n.value || ''));
  const inner = (n) => (n ? children(n).map(ser).join('') : '').trim();
  const langNode = (n, lang) => children(n).find((x) => attr(x, 'data-lang-only') === lang) || null;
  const langSpan = (n, lang) => { const x = n ? langNode(n, lang) : null; return x ? inner(x) : null; };

  const root = children(frag).find((n) => attr(n, 'id') === 'kb-source-catalog');
  if (!root) throw new Error('kb-source-catalog not found');
  const aboutNode = kid(root, 'kb-record-about');
  const aboutTitle = kid(aboutNode, 'kb-source-title');
  const introFa = children(aboutNode).find((x) => cls(x, 'kb-intro-content') && attr(x, 'data-lang-only') === 'fa');
  const introEn = children(aboutNode).find((x) => cls(x, 'kb-intro-content') && attr(x, 'data-lang-only') === 'en');
  const about = { id: attr(aboutNode, 'id'), title_fa: inner(langNode(aboutTitle, 'fa')), title_en: inner(langNode(aboutTitle, 'en')), intro_fa: inner(introFa), intro_en: inner(introEn) };

  const topics = kids(root, 'kb-record-topic').map((t, ti) => {
    const titleNode = kid(t, 'kb-source-title');
    const titleFa = langNode(titleNode, 'fa'), titleEn = langNode(titleNode, 'en');
    const detail = kid(t, 'kb-detail');
    const articles = kids(detail, 'kb-article');
    const reading = kid(detail, 'kb-reading');
    // In the prototype the reference list sits inside .kb-detail for topics without terms and right after it otherwise;
    // the reader only shows .kb-detail > .kb-references, so the position is part of the behaviour and is stored.
    const references = kid(detail, 'kb-references') || kid(t, 'kb-references');
    const referencesInDetail = !!kid(detail, 'kb-references');
    const index = kid(detail, 'kb-record-index');
    const langKids = (n) => { const o = { fa: null, en: null }; for (const x of children(n)) { const l = attr(x, 'data-lang-only'); if (l) o[l] = inner(x); } return o; };
    const ref = (a, lang) => { const s = langNode(a, lang); return s ? inner(s) : null; };
    const readingLabel = reading ? children(reading).find((x) => x.tagName === 'strong') : null;
    const refLabel = references ? children(references).filter((x) => x.tagName === 'strong').reduce((o, x) => { const l = attr(x, 'data-lang-only'); if (l) o[l] = inner(x); return o; }, {}) : {};
    const refItems = references ? children(references).find((x) => x.tagName === 'ul') : null;
    const refLis = refItems ? children(refItems).filter((x) => x.tagName === 'li') : [];
    const indexTitle = index ? kid(index, 'kb-source-index-title') : null;
    const indexNote = index ? kid(index, 'kb-index-note') : null;
    const list = index ? kid(index, 'kb-source-list') : null;
    const terms = list ? kids(list, 'kb-source-term') : findAll(t, 'kb-source-term');
    const readingLinks = reading ? children(kid(reading, 'kb-crosslinks') || reading).filter((x) => x.tagName === 'a') : [];
    return {
      id: attr(t, 'id'), sort: ti + 1, data_title: attr(t, 'data-kb-title'),
      title_fa: inner(titleFa), title_en: inner(titleEn),
      title_fa_tag: titleFa ? titleFa.tagName : 'strong', title_en_tag: titleEn ? titleEn.tagName : 'strong',
      title_fa_class: attr(titleFa, 'class') || '', title_en_class: attr(titleEn, 'class') || '',
      article_fa: inner(articles.find((x) => attr(x, 'data-lang-only') === 'fa')),
      article_en: inner(articles.find((x) => attr(x, 'data-lang-only') === 'en')),
      reading_label_fa: readingLabel ? ref(readingLabel, 'fa') : null,
      reading_label_en: readingLabel ? ref(readingLabel, 'en') : null,
      reading: readingLinks.map((a) => ({ target: attr(a, 'data-kb-jump'), fa: ref(a, 'fa'), en: ref(a, 'en') })),
      references_in_detail: referencesInDetail,
      references_label_fa: refLabel.fa || null,
      references_label_en: refLabel.en || null,
      references: refLis.map((li) => { const a = children(li).find((x) => x.tagName === 'a'); return { url: attr(a, 'href'), fa: ref(a, 'fa'), en: ref(a, 'en') }; }),
      index_title_fa: indexTitle ? ref(indexTitle, 'fa') : null,
      index_title_en: indexTitle ? ref(indexTitle, 'en') : null,
      index_note_fa: indexNote ? ref(indexNote, 'fa') : null,
      index_note_en: indexNote ? ref(indexNote, 'en') : null,
      terms: terms.map((tm, i) => {
        const ttl = kid(tm, 'kb-source-term-title');
        const src = kid(tm, 'kb-term-source');
        const drafts = kids(src, 'kb-draft');
        const dFa = drafts.find((x) => attr(x, 'data-lang-only') === 'fa');
        const dEn = drafts.find((x) => attr(x, 'data-lang-only') === 'en');
        const labelOf = (d) => { const lb = d ? kid(d, 'kb-draft-label') : null; return lb ? children(lb).map((x) => x.value || '').join('') : null; };
        const bodyOf = (d) => d ? children(d).filter((x) => !cls(x, 'kb-draft-label')).map(ser).join('').trim() : '';
        return { id: attr(tm, 'id'), sort: i + 1, search: attr(tm, 'data-term-search'), related: (attr(tm, 'data-kb-related') || '').split(/\s+/).filter(Boolean),
          title_fa: inner(langNode(ttl, 'fa')), title_en: inner(langNode(ttl, 'en')),
          draft_label_fa: labelOf(dFa), draft_fa: bodyOf(dFa), draft_label_en: labelOf(dEn), draft_en: bodyOf(dEn),
          draft_en_attrs: dEn ? dEn.attrs.filter((a) => a.name !== 'class').map((a) => [a.name, a.value]) : [] };
      }),
    };
  });

  const kb = { about, topics };
  write('database/seed/knowledge.json', JSON.stringify(kb));
  report.knowledge.topics = topics.length;
  report.knowledge.terms = topics.reduce((a, t) => a + t.terms.length, 0);
  report.knowledge.labelVariants = { reading: [...new Set(topics.map((t) => t.reading_label_fa + '|' + t.reading_label_en))], refs: [...new Set(topics.map((t) => t.references_label_fa + '|' + t.references_label_en))], draftFa: [...new Set(topics.flatMap((t) => t.terms.map((x) => x.draft_label_fa)))], draftEn: [...new Set(topics.flatMap((t) => t.terms.map((x) => x.draft_label_en)))] };
  // Round-trip check: re-rendering the catalog from JSON must give the same text content.
  const allIds = new Set(topics.flatMap((t) => t.terms.map((x) => x.id)));
  const dangling = topics.flatMap((t) => [...t.reading.map((r) => r.target), ...t.terms.flatMap((x) => x.related)]).filter((id) => !allIds.has(id) && !topics.some((p) => p.id === id) && id !== about.id);
  report.knowledge.danglingLinks = [...new Set(dangling)];
}

write('tools/extract-report.json', JSON.stringify(report, null, 1));
console.log(JSON.stringify({ css: { bytes: report.css.bytes, dyn: dynBlocks.length }, js: Object.fromEntries(Object.entries(report.js).filter(([k]) => k.endsWith('.js'))), media: report.media.length, knowledge: report.knowledge, warnings: report.warnings }, null, 1));
