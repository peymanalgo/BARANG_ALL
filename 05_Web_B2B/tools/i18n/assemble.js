// Builds database/seed/i18n/es.json — the Spanish dictionary consumed by App\Install\Translations::fill() — from the
// content dump (storage/i18n-work/source.json) and the reviewed translation outputs (storage/i18n-work/out/*.json).
// Entries are keyed by a 12-char hash of the normalised source text, exactly like Translations::key().
// Run from the project root:  node tools/i18n/assemble.js
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');

const root = 'storage/i18n-work';
const src = JSON.parse(fs.readFileSync(path.join(root, 'source.json'), 'utf8')).items;
const es = {};
for (const f of fs.readdirSync(path.join(root, 'out')).sort()) {
    if (f.endsWith('.json')) {
        Object.assign(es, JSON.parse(fs.readFileSync(path.join(root, 'out', f), 'utf8')));
    }
}
// Same normalisation as Seeder::norm(): whitespace runs (incl. NBSP / BOM) → one space, trimmed.
const norm = (s) => String(s).replace(/[\s\uFEFF]+/gu, ' ').trim();
const key = (s) => crypto.createHash('sha1').update(norm(s), 'utf8').digest('hex').slice(0, 12);

const dict = { cols: {}, lists: { 'services.text': [], form_options: [] }, translations: [], overrides: {}, settingsSiblings: {}, settingsValues: {} };
const col = (entry, fa, en, value) => {
    const k = key(String(fa).trim() !== '' ? fa : en);
    if (!dict.cols[entry]) {
        dict.cols[entry] = {};
    }
    dict.cols[entry][k] = value;
};
// settings that hold the Spanish text alone (a new "<name>_es" row); every other setting is matched by the hash of its Persian text
const SIBLINGS = new Set(['services.title_es_html', 'services.text_es', 'services.note_es', 'services.dialog_source_es', 'story.kicker_es', 'knowledge.about_intro_es']);
// Spanish siblings of texts the public design never displays (kept out of the dictionary and of the settings schema)
const IGNORED_SETTINGS = new Set(['story.edition_es', 'story.skip_sub_es', 'story.film_link_sub_es', 'system.scroll_label_lat_es', 'film.sub_es']);
// settings that were single-language and are now full trilingual values (converted only while the stored text is still the seed text)
const VALUES = new Set(['knowledge.location_aria']);
const stats = { routed: 0, missing: 0, emptySource: 0, unknown: [], ignored: 0 };

for (const it of src) {
    const fa = String(it.fa ?? ''), en = String(it.en ?? ''), v = es[it.id];
    if (fa.trim() === '' && en.trim() === '') { stats.emptySource++; continue; }
    if (v === undefined) { stats.missing++; continue; }
    if (String(v).trim() === '') { continue; }
    const id = it.id, parts = id.split('/');
    if (id.startsWith('settings/')) {
        const name = id.slice(9);
        if (SIBLINGS.has(name)) { dict.settingsSiblings[name] = v; } else if (VALUES.has(name)) { dict.settingsValues[name] = { fa, en, es: v }; } else if (IGNORED_SETTINGS.has(name)) { stats.ignored++; } else { col('settings.' + name, fa, en, v); }
    } else if (id.startsWith('sections/')) {
        if (parts[2] === 'chapter') { col('sections.chapter', fa, en, v); } else { stats.ignored++; } // administrative title: not translated
    } else if (id.startsWith('story/')) {
        if (parts[2] === 'values') { col('story_values.' + parts[4], fa, en, v); } else if (parts[2] === 'plate_caption' || parts[2] === 'line') { stats.ignored++; } // Latin-only texts the public design never displays
        else { col('story_scenes.' + parts[2], fa, en, v); }
    } else if (id.startsWith('process/')) {
        col('process_steps.' + parts[parts.length - 1], fa, en, v); // the step code itself may contain slashes ("01 / ERP")
    } else if (id.startsWith('routes/')) {
        col(parts[2] === 'buttons' ? 'route_buttons.label' : 'routes.' + parts[2], fa, en, v);
    } else if (id.startsWith('services/')) {
        if (parts[2] === 'text') { dict.lists['services.text'].push({ k: key(fa), es: v }); } else { col(parts[2] === 'tags' ? 'service_tags.label' : 'services.' + parts[2], fa, en, v); }
    } else if (id.startsWith('menus/')) {
        col('menu_items.title', fa, en, v);
    } else if (id.startsWith('pages/')) {
        col('pages.' + parts[2], fa, en, v);
    } else if (id.startsWith('forms/')) {
        if (parts[2] === 'fields') {
            if (parts[4] === 'options') { dict.lists.form_options.push({ k: key(fa), es: v }); } else { col('form_fields.' + parts[4], fa, en, v); }
        } else { col('forms.' + parts[2], fa, en, v); }
    } else if (id.startsWith('kb_topics/')) {
        if (parts[2] === 'reading') { col('kb_reading.text', fa, en, v); } else if (parts[2] === 'references') { col('kb_references.text', fa, en, v); } else { col('kb_topics.' + parts[2], fa, en, v); }
    } else if (id.startsWith('kb_terms/')) {
        col('kb_terms.' + parts[2], fa, en, v);
    } else if (id.startsWith('translations/')) {
        dict.translations.push({ fa, en, es: v });
    } else if (id.startsWith('overrides/')) {
        dict.overrides[id.slice(10)] = v;
    } else {
        stats.unknown.push(id);
    }
    stats.routed++;
}

/* ---- hand translations of texts that are not part of the content dump ---- */
// 1) collage collections (names + aria labels) — hard-coded in app/Install/Seeder.php
const seeder = fs.readFileSync('app/Install/Seeder.php', 'utf8');
const WORLD_ES = { 'Persian Heritage': 'Herencia persa', 'Chromatic Current': 'Corriente cromática', 'Street Motion': 'Movimiento callejero', 'Velocity Engine': 'Motor de velocidad', 'Art in Every Form': 'Arte en cada forma' };
const ARIA_ES = { 'Persian heritage & chromatic current': 'Herencia persa y corriente cromática', 'Midnight Orbit': 'Órbita de medianoche', 'Street Motion': 'Movimiento callejero', 'Velocity Engine': 'Motor de velocidad', 'Art in Every Form': 'Arte en cada forma' };
const worlds = [...seeder.matchAll(/'name' => \['([^']+)', '([^']+)'\], 'aria' => \['([^']+)', '([^']+)'\]/g)];
if (worlds.length !== 5) { console.error('expected 5 collage worlds, found ' + worlds.length); process.exit(1); }
for (const [, nameFa, nameEn, ariaFa, ariaEn] of worlds) {
    if (!WORLD_ES[nameEn] || !ARIA_ES[ariaEn]) { console.error('missing hand translation for ' + nameEn + ' / ' + ariaEn); process.exit(1); }
    col('collage_worlds.name', nameFa, nameEn, WORLD_ES[nameEn]);
    col('collage_worlds.aria', ariaFa, ariaEn, ARIA_ES[ariaEn]);
}
// 2) collage arrangement names (Persian comes from the prototype lookup by the English name)
const ARR_ES = {
    'Architecture & urban heritage': 'Arquitectura y patrimonio urbano', 'Chromatic portraits': 'Retratos cromáticos', 'Colour, craft & identity': 'Color, oficio e identidad',
    'Cosmic bloom': 'Florecimiento cósmico', 'Creatures & forms': 'Criaturas y formas', 'Engineered motion': 'Movimiento ingenieril', 'Geometric form': 'Forma geométrica',
    'Graphic culture': 'Cultura gráfica', 'Graphic narratives': 'Narrativas gráficas', 'Myth & poetry': 'Mito y poesía', 'Nature & texture': 'Naturaleza y textura',
    'Neon energy': 'Energía neón', 'Playful icons': 'Iconos lúdicos', 'Rhythm & objects': 'Ritmo y objetos', 'Speed & machines': 'Velocidad y máquinas', 'Sport & energy': 'Deporte y energía',
    'Street characters': 'Personajes callejeros', 'Time & texture': 'Tiempo y textura',
};
const lookup = JSON.parse(fs.readFileSync('database/seed/original-lookup.json', 'utf8')).lookup;
const arrangements = [...new Set([...seeder.matchAll(/\[\d+, \d+, \d+, '([^']+)', \d, '[^']*', '#[0-9A-Fa-f]{6}', \d\]/g)].map((m) => m[1]))];
for (const en of arrangements) {
    const hit = lookup.find(([raw]) => raw === en);
    if (!hit || !ARR_ES[en]) { console.error('missing arrangement translation: ' + en); process.exit(1); }
    col('collage_scenes.arrangement', hit[1][0], en, ARR_ES[en]);
}

const out = 'database/seed/i18n/es.json';
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(dict, null, 1) + '\n');
const hashed = Object.values(dict.cols).reduce((a, m) => a + Object.keys(m).length, 0);
const settingsHashed = Object.entries(dict.cols).filter(([k]) => k.startsWith('settings.')).reduce((a, [, m]) => a + Object.keys(m).length, 0);
console.log(`dictionary ${out}: ${Object.keys(dict.cols).length} columns / ${hashed} hashed texts (${settingsHashed} settings), lists ${dict.lists['services.text'].length}+${dict.lists.form_options.length}, translations ${dict.translations.length}, overrides ${Object.keys(dict.overrides).length}, Spanish sibling settings ${Object.keys(dict.settingsSiblings).length}, converted settings ${Object.keys(dict.settingsValues).length}`);
console.log(`items: routed ${stats.routed}, without translation ${stats.missing}, empty source ${stats.emptySource}, ignored ${stats.ignored}, unknown ${stats.unknown.length}`);
if (stats.unknown.length) { console.log('unknown ids:\n' + stats.unknown.slice(0, 20).join('\n')); }
