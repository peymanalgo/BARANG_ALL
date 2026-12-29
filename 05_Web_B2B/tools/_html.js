// Tiny helper for curl-driven smoke tests: prints text content of a saved HTML file.
// usage: node tools/_html.js <file> [selector-ish: alerts | text | count:<needle> | from:<needle> [len]]
const fs = require('fs');
const [, , file, mode = 'text', arg, len] = process.argv;
const s = fs.readFileSync(file, 'utf8');
const text = (html) => html.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
if (mode === 'alerts') {
  const a = s.match(/<div class="alert alert-(ok|error|warn|info)">[\s\S]*?<\/div>\s*<\/div>|<div class="alert alert-(ok|error|warn|info)">[\s\S]*?<\/div>/g) || [];
  console.log(a.map(text).join(' | ') || '(no alerts)');
} else if (mode === 'count') {
  console.log((s.split(arg || '').length - 1));
} else if (mode === 'from') {
  const i = s.indexOf(arg || '');
  console.log(i < 0 ? '(needle not found)' : text(s.slice(i, i + (Number(len) || 1500))));
} else if (mode === 'token') {
  const m = s.match(/name="_token" value="([^"]+)"/);
  console.log(m ? m[1] : '');
} else {
  console.log(text(s).slice(0, Number(arg) || 1200));
}
