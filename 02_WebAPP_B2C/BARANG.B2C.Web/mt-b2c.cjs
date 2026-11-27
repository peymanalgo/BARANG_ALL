const path = require('path');
const fs = require('fs');
const base = 'http://localhost:8080';
const cid = '42f0e459-6095-45bb-aa13-f38126d91d9c';

async function main() {
  const login = await fetch(base + '/api/v1/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'USER4', password: 'Pe123Ym321An' }) }).then(r => r.json());
  const token = login.accessToken;
  const LANGS = ['de', 'nl', 'it', 'fr', 'pt'];
  const CULT_NAMES = { de: 'German', nl: 'Dutch', it: 'Italian', fr: 'French', pt: 'Portuguese' };
  const strings = JSON.parse(fs.readFileSync('C:/Users/MoKo/AppData/Local/Temp/b2c-en-strings.json', 'utf8'));
  console.log('total strings:', strings.length);

  const results = {};
  for (const lang of LANGS) {
    results[lang] = {};
    const CHUNK = 25;
    for (let i = 0; i < strings.length; i += CHUNK) {
      const chunk = strings.slice(i, i + CHUNK);
      const list = chunk.map((s, j) => `${j + 1}. ${s}`).join('\n');
      const prompt = `Translate these ${chunk.length} e-commerce UI labels into ${CULT_NAMES[lang]}. Keep brand name پی‌رنگ/Peyrang unchanged. Reply with STRICT JSON only: {"1":"translation","2":"translation",...} matching the numbered items. No commentary.\n\n${list}`;
      let done = false;
      for (let attempt = 0; attempt < 3 && !done; attempt++) {
        try {
          const r = await fetch(base + '/api/v1/ai/assistant', {
            method: 'POST',
            headers: { 'Authorization': 'Bearer ' + token, 'X-Company-ID': cid, 'Content-Type': 'application/json' },
            body: JSON.stringify({ messages: [{ role: 'user', content: prompt }], culture: lang })
          });
          if (r.status === 429) { console.log('  429, waiting 30s...'); await new Promise(res => setTimeout(res, 30000)); continue; }
          const j = await r.json();
          if (j.notConfigured) { console.log('  AI not configured'); break; }
          const reply = j.reply || '';
          // استخراج JSON از پاسخ
          let content = reply.trim();
          const braceStart = content.indexOf('{');
          const braceEnd = content.lastIndexOf('}');
          if (braceStart >= 0 && braceEnd > braceStart) content = content.slice(braceStart, braceEnd + 1);
          const parsed = JSON.parse(content);
          for (let j2 = 0; j2 < chunk.length; j2++) {
            const key = String(j2 + 1);
            if (parsed[key] && typeof parsed[key] === 'string') {
              results[lang][chunk[j2]] = parsed[key];
            }
          }
          done = true;
        } catch (e) {
          console.log('  attempt', attempt + 1, 'error:', e.message.slice(0, 80));
          if (attempt < 2) await new Promise(res => setTimeout(res, 15000));
        }
      }
      console.log(`  ${lang} batch ${Math.floor(i / CHUNK) + 1}/${Math.ceil(strings.length / CHUNK)}: ${Object.keys(results[lang]).length} total`);
      await new Promise(res => setTimeout(res, 2000));
    }
    // نوشتن JSON
    const outPath = `D:/00_BARANG/02_WebAPP_B2C/BARANG.B2C.Web/Translations/${lang}.json`;
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(results[lang], null, 2), 'utf8');
    console.log(lang + '.json written:', Object.keys(results[lang]).length, 'entries');
  }
  console.log('DONE');
}
main().catch(e => { console.error(e); process.exit(1); });
