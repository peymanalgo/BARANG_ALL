/**
 * Development helper: adds the Spanish ("_es") columns to database/schema.sql next to every English
 * ("_en") column, plus the columns of the explicit list. Re-running is a no-op.
 *
 *   node tools/i18n/schema-es.js
 */
const fs = require('fs');
const path = require('path');
const file = path.resolve(__dirname, '../../database/schema.sql');
const text = fs.readFileSync(file, 'utf8');
const eol = text.includes('\r\n') ? '\r\n' : '\n';
const lines = text.split(/\r?\n/);
// columns per table in the current file
const present = {};
let table = '';
for (const line of lines) {
  const t = line.match(/^CREATE TABLE IF NOT EXISTS `(\w+)`/);
  if (t) {
    table = t[1];
    present[table] = new Set();
  }
  const c = line.match(/^\s+`(\w+)` /);
  if (c && table) present[table].add(c[1]);
}
const has = (name) => present[table].has(name);
const out = [];
table = '';
let added = 0;
for (const line of lines) {
  const t = line.match(/^CREATE TABLE IF NOT EXISTS `(\w+)`/);
  if (t) table = t[1];
  out.push(line);
  const m = line.match(/^(\s+)`(\w+)_en` (.*?)(,),?$/);
  if (m && !has(m[2] + '_es')) {
    let type = m[3].replace(/\s+COMMENT\s+'(?:[^'\\]|\\.|'')*'/, '').replace(/ NOT NULL/, ' NULL');
    if (!/NULL$/.test(type)) type += ' NULL';
    out.push(`${m[1]}\`${m[2]}_es\` ${type}${m[4]}`);
    present[table].add(m[2] + '_es');
    added++;
  }
  const extra = {
    story_scenes: { en_line: "  `line_es` VARCHAR(500) NULL COMMENT 'Spanish line shown instead of en_line in Spanish mode',", plate_caption: "  `plate_caption_es` VARCHAR(300) NULL," },
    kb_reading: { en: "  `es` VARCHAR(300) NULL," },
    kb_references: { en: "  `es` VARCHAR(300) NULL," },
    translations: { en: "  `es` VARCHAR(1000) NULL," },
  }[table];
  if (extra) {
    for (const [after, def] of Object.entries(extra)) {
      const name = def.match(/^`?\s*`(\w+)`/)[1];
      if (new RegExp('^\\s+`' + after + '` ').test(line) && !has(name)) {
        out.push(def);
        present[table].add(name);
        added++;
      }
    }
  }
}
fs.writeFileSync(file, out.join(eol));
console.log('added', added, 'Spanish columns');
