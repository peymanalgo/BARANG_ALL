const fs = require('fs');
const path = require('path');
const PAGES = path.join(__dirname, 'Pages');
const strings = new Set();

function walk(dir) {
  for (const f of fs.readdirSync(dir)) {
    const full = path.join(dir, f);
    if (fs.statSync(full).isDirectory()) walk(full);
    else if (f.endsWith('.cshtml')) {
      const s = fs.readFileSync(full, 'utf8');
      // T("fa", "en", ...) — استخراج پارامتر انگلیسی (پارامتر دوم)
      const re = /T\("(?:[^"\\]|\\.)*",\s*"((?:[^"\\]|\\.)*)"/g;
      let m;
      while ((m = re.exec(s))) {
        if (m[1].trim().length > 0) strings.add(m[1]);
      }
    }
  }
}
walk(PAGES);
fs.writeFileSync('C:/Users/MoKo/AppData/Local/Temp/b2c-en-strings.json', JSON.stringify([...strings], null, 2), 'utf8');
console.log('unique en strings:', strings.size);
