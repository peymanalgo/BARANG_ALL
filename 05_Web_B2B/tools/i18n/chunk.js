/**
 * Development helper for the Spanish translation of the seed content.
 *
 *   node tools/i18n/chunk.js 1     split storage/i18n-work/source.json into phase-1 chunk files (src/*.json)
 *   node tools/i18n/chunk.js 2     same for the glossary drafts; embeds the Spanish term titles as link hints
 *   node tools/i18n/chunk.js v     validate every out/*.json (ids, JSON, Persian letters, tag integrity)
 *
 * Translators write out/<chunk>.json = { "<item id>": "<Spanish text>", … }.
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '../..');
const work = path.join(root, 'storage/i18n-work');
const src = path.join(work, 'src');
const out = path.join(work, 'out');
const source = JSON.parse(fs.readFileSync(path.join(work, 'source.json'), 'utf8')).items;
const by = (prefix, suffix) => source.filter((it) => it.id.startsWith(prefix) && it.id.endsWith(suffix));
const size = (items) => items.reduce((n, it) => n + it.fa.length + it.en.length, 0);
const write = (name, items, note) => {
  fs.mkdirSync(src, { recursive: true });
  fs.writeFileSync(path.join(src, name + '.json'), JSON.stringify({ chunk: name, note: note || '', items }, null, 1));
  console.log(name.padEnd(18), String(items.length).padStart(4), 'items', String(size(items)).padStart(7), 'chars');
};

if (process.argv[2] === '1') {
  const titles = source.filter((it) => /^kb_(terms|topics)\/[^/]+\/title$/.test(it.id) || it.id === 'settings/knowledge.about_title');
  write('p1-titles', titles, 'Encyclopaedia entry titles (used as link texts inside definitions)');
  const ui = source.filter((it) => /^(translations|overrides|sections|menus|process|routes|pages|forms)\//.test(it.id));
  write('p1-ui', ui, 'Interface strings and short site texts');
  const settings = source.filter((it) => /^(settings|story|services)\//.test(it.id) && it.id !== 'settings/knowledge.about_title' && it.id !== 'settings/knowledge.about_intro_es');
  write('p1-settings', settings, 'Section texts, story scenes, services');
  write('p2-articles', by('kb_topics/', '/article').concat(source.filter((it) => it.id === 'settings/knowledge.about_intro_es')), 'Research articles');
  const labels = source.filter((it) => it.id.startsWith('kb_topics/') && !it.id.endsWith('/article') && !it.id.endsWith('/title'));
  write('p1-labels', labels, 'Knowledge section labels, reading links, references');
} else if (process.argv[2] === '2') {
  const titles = JSON.parse(fs.readFileSync(path.join(out, 'p1-titles.json'), 'utf8'));
  const linkHint = {};
  for (const it of source.filter((x) => x.id.endsWith('/title'))) linkHint[it.fa] = titles[it.id];
  const withLinks = (it) => {
    const links = {};
    for (const m of it.fa.matchAll(/<a [^>]*>([^<]+)<\/a>/g)) if (linkHint[m[1]]) links[m[1]] = linkHint[m[1]];
    return Object.keys(links).length ? Object.assign({ links }, it) : it;
  };
  const arts = path.join(src, 'p2-articles.json');
  if (fs.existsSync(arts)) {
    const a = JSON.parse(fs.readFileSync(arts, 'utf8'));
    a.note = 'Research articles. "links" gives the approved Spanish title of every linked term; use it verbatim for the link text.';
    a.items = a.items.map(withLinks);
    fs.writeFileSync(arts, JSON.stringify(a, null, 1));
    console.log('p2-articles updated with link hints');
  }
  const drafts = by('kb_terms/', '/draft').map(withLinks);
  const LIMIT = 15000;
  let n = 0;
  let cur = [];
  let curSize = 0;
  const flush = () => {
    if (!cur.length) return;
    n++;
    const name = 'p2-terms-' + String(n).padStart(2, '0');
    fs.mkdirSync(src, { recursive: true });
    fs.writeFileSync(path.join(src, name + '.json'), JSON.stringify({ chunk: name, note: 'Glossary definitions. "links" gives the approved Spanish title of every linked term; use it verbatim for the link text.', items: cur }, null, 1));
    console.log(name, cur.length, 'items', curSize, 'chars');
    cur = [];
    curSize = 0;
  };
  for (const it of drafts) {
    cur.push(it);
    curSize += it.fa.length + it.en.length;
    if (curSize >= LIMIT) flush();
  }
  flush();
} else if (process.argv[2] === 'v') {
  const faRe = /[\u0600-\u06ff\u200c]/;
  const tags = (s) => (s.match(/<\/?[a-z][^>]*>/gi) || []).map((t) => t.replace(/\s+/g, ' ').toLowerCase().replace(/lang="fa"/, 'lang="es"').replace(/dir="rtl"/, 'dir="ltr"'));
  let bad = 0;
  let done = 0;
  for (const f of fs.readdirSync(src).filter((x) => x.endsWith('.json'))) {
    const name = f.replace(/\.json$/, '');
    const chunk = JSON.parse(fs.readFileSync(path.join(src, f), 'utf8'));
    const outFile = path.join(out, f);
    if (!fs.existsSync(outFile)) {
      console.log('MISSING', name);
      bad++;
      continue;
    }
    let o;
    try {
      o = JSON.parse(fs.readFileSync(outFile, 'utf8'));
    } catch (e) {
      console.log('BAD JSON', name, e.message.slice(0, 80));
      bad++;
      continue;
    }
    const problems = [];
    for (const it of chunk.items) {
      const v = o[it.id];
      if (typeof v !== 'string' || !v.trim()) {
        problems.push('empty/missing ' + it.id);
        continue;
      }
      if (faRe.test(v)) problems.push('Persian letters in ' + it.id);
      if (!it.id.startsWith('translations/') && !it.id.startsWith('overrides/')) {
        const a = tags(it.fa);
        const b = tags(v);
        if (a.length !== b.length || a.some((t, i) => t !== b[i])) problems.push('tag mismatch ' + it.id + ' (' + a.length + ' vs ' + b.length + ')');
      }
      if (v.length < it.fa.length * 0.2 && it.fa.length > 40) problems.push('too short ' + it.id);
      if ((v.match(/\n/g) || []).length > 0 && !it.fa.includes('\n')) problems.push('newline in ' + it.id);
      done++;
    }
    for (const k of Object.keys(o)) if (!chunk.items.some((it) => it.id === k)) problems.push('unknown id ' + k);
    if (problems.length) {
      bad++;
      console.log('PROBLEMS', name, problems.length);
      for (const p of problems.slice(0, 8)) console.log('   ', p);
    } else console.log('ok', name, chunk.items.length);
  }
  console.log(done + ' translated items;', bad ? bad + ' chunk(s) with problems' : 'all chunks fine');
  process.exit(bad ? 1 : 0);
} else {
  console.log('usage: node tools/i18n/chunk.js 1|2|v');
}
