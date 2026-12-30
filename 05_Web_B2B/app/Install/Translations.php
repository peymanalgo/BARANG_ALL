<?php
declare(strict_types=1);

namespace App\Install;

use App\Core\Database;
use App\Core\Lang;

/**
 * Fills the Spanish (and, where missing, English) texts of the shipped content in an installed database.
 *
 * The translations live in database/seed/i18n/<lang>.json, keyed by a short hash of the normalised Persian
 * (or English) source text, so they apply to any copy of the seed content regardless of row ids and never
 * touch texts the editors changed: a row is only updated when its Spanish column is empty and its source
 * text still matches the seed.
 */
final class Translations
{
    private const JSON = JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES;

    /** @var array<string, array<string, mixed>|null> language => dictionary (null when there is no file) */
    private static array $dicts = [];

    public static function key(string $text): string
    {
        return substr(sha1(Seeder::norm($text)), 0, 12);
    }

    public static function load(string $lang): ?array
    {
        if (!array_key_exists($lang, self::$dicts)) {
            $file = dirname(__DIR__, 2) . '/database/seed/i18n/' . $lang . '.json';
            $json = is_file($file) ? json_decode((string) file_get_contents($file), true) : null;
            self::$dicts[$lang] = is_array($json) ? $json : null;
        }
        return self::$dicts[$lang];
    }

    /** Whether the content of every row of one column in the seed content is identical to the installed one (development check). */
    public static function coverage(string $lang = 'es'): array
    {
        $d = self::load($lang);
        $out = [];
        $tables = self::columns($lang);
        foreach (self::bare() as $table) {
            $tables[$table] = ['text'];
        }
        foreach ($tables as $table => $bases) {
            foreach ($bases as $base) {
                $map = $d['cols'][$table . '.' . $base] ?? [];
                $total = $done = 0;
                foreach (Database::fetchAll('SELECT * FROM ' . Database::name($table)) as $r) {
                    $src = $base === 'text' ? (trim((string) ($r['fa'] ?? '')) !== '' ? (string) $r['fa'] : (string) ($r['en'] ?? '')) : self::source($r, $base);
                    if ($src === '') {
                        continue;
                    }
                    $total++;
                    $cur = $base === 'text' ? (string) ($r[$lang] ?? '') : (string) ($r[$base . '_' . $lang] ?? '');
                    if (trim($cur) !== '' || isset($map[self::key($src)])) {
                        $done++;
                    }
                }
                if ($total) {
                    $out[$table . '.' . $base] = [$done, $total];
                }
            }
        }
        return $out;
    }

    /** @return array<string, string[]> table => base names of the "<base>_fa|en|es" columns */
    private static function columns(string $lang): array
    {
        return [
            'sections' => ['chapter'], 'menu_items' => ['title'], 'pages' => ['title', 'excerpt', 'body', 'seo_title', 'meta'],
            'services' => ['title', 'desc', 'alt'], 'service_tags' => ['label'], 'process_steps' => ['name', 'desc'],
            'story_scenes' => ['index_label', 'title', 'small', 'intro', 'plate_label', 'tab'], 'story_values' => ['name', 'desc'],
            'collage_worlds' => ['name', 'aria'], 'collage_scenes' => ['arrangement'],
            'kb_topics' => ['title', 'article', 'reading_label', 'references_label', 'index_note'], 'kb_terms' => ['title', 'draft'],
            'routes' => ['label', 'title', 'desc'], 'route_buttons' => ['label'], 'forms' => ['title', 'button', 'success', 'error', 'note'],
            'form_fields' => ['label', 'placeholder'], 'media' => ['alt'],
        ];
    }

    /** Source columns whose translation is stored under another column name: [table, source column, target column, dictionary entry]. */
    private static function renamed(): array
    {
        return [];
    }

    /** Tables whose text columns are simply fa / en / es (dictionary entry "<table>.text"). @return string[] */
    private static function bare(): array
    {
        return ['kb_reading', 'kb_references'];
    }

    /** Source text of a row for one base name: the Persian column, or the English one when there is no Persian. */
    private static function source(array $row, string $base): string
    {
        $fa = trim((string) ($row[$base . '_fa'] ?? ''));
        return $fa !== '' ? $fa : trim((string) ($row[$base . '_en'] ?? ''));
    }

    /**
     * Fill the empty <lang> texts of the installed content from the dictionary. Safe to re-run.
     * @return array<string, int> counts per group
     */
    public static function fill(string $lang = 'es'): array
    {
        $d = self::load($lang);
        if (!$d) {
            return [];
        }
        $isEs = $lang === 'es';
        $counts = [];
        $map = static fn (string $entry): array => $d['cols'][$entry] ?? [];

        // 1) plain "<base>_fa|en|es" columns
        foreach (self::columns($lang) as $table => $bases) {
            foreach ($bases as $base) {
                $m = $map($table . '.' . $base);
                if (!$m) {
                    continue;
                }
                foreach (Database::fetchAll('SELECT id, ' . $base . '_fa, ' . $base . '_en, ' . $base . '_' . $lang . ' AS cur FROM ' . Database::name($table)) as $r) {
                    $src = self::source($r, $base);
                    if ($src === '' || trim((string) $r['cur']) !== '' || !isset($m[self::key($src)])) {
                        continue;
                    }
                    Database::update($table, [$base . '_' . $lang => $m[self::key($src)]], 'id = ?', [$r['id']]);
                    $counts[$table . '.' . $base] = ($counts[$table . '.' . $base] ?? 0) + 1;
                }
            }
        }
        // 2) English-only source columns whose translation is stored under another name (story line)
        if ($isEs) {
            foreach (self::renamed() as [$table, $from, $to, $entry]) {
                $m = $map($entry);
                foreach (Database::fetchAll('SELECT id, ' . $from . ' AS src, ' . $to . ' AS cur FROM ' . Database::name($table)) as $r) {
                    if (trim((string) $r['src']) === '' || trim((string) $r['cur']) !== '' || !isset($m[self::key((string) $r['src'])])) {
                        continue;
                    }
                    Database::update($table, [$to => $m[self::key((string) $r['src'])]], 'id = ?', [$r['id']]);
                    $counts[$table . '.' . $to] = ($counts[$table . '.' . $to] ?? 0) + 1;
                }
            }
        }
        // 3) list columns (JSON arrays / rows) matched by their Persian text
        if ($isEs) {
            foreach (self::bare() as $table) {
                $m = $map($table . '.text');
                if (!$m) {
                    continue;
                }
                foreach (Database::fetchAll('SELECT id, fa, en, es AS cur FROM ' . Database::name($table)) as $r) {
                    $src = trim((string) $r['fa']) !== '' ? (string) $r['fa'] : (string) $r['en'];
                    if ($src === '' || trim((string) $r['cur']) !== '' || !isset($m[self::key($src)])) {
                        continue;
                    }
                    Database::update($table, ['es' => $m[self::key($src)]], 'id = ?', [$r['id']]);
                    $counts[$table] = ($counts[$table] ?? 0) + 1;
                }
            }
            $lists = $d['lists'] ?? [];
            if (isset($lists['services.text'])) {
                $byKey = [];
                foreach ($lists['services.text'] as $item) {
                    $byKey[$item['k']] = $item['es'];
                }
                foreach (Database::fetchAll('SELECT id, fa_text, es_text FROM services') as $s) {
                    $fa = json_decode((string) $s['fa_text'], true) ?: [];
                    $es = json_decode((string) ($s['es_text'] ?? ''), true) ?: [];
                    if ($es || !$fa) {
                        continue;
                    }
                    $out = [];
                    $hit = false;
                    foreach ($fa as $line) {
                        $k = self::key((string) $line);
                        $out[] = $byKey[$k] ?? '';
                        $hit = $hit || isset($byKey[$k]);
                    }
                    if ($hit) {
                        Database::update('services', ['es_text' => json_encode($out, self::JSON)], 'id = ?', [$s['id']]);
                        $counts['services.text'] = ($counts['services.text'] ?? 0) + 1;
                    }
                }
            }
            if (isset($lists['form_options'])) {
                $byKey = [];
                foreach ($lists['form_options'] as $item) {
                    $byKey[$item['k']] = $item['es'];
                }
                foreach (Database::fetchAll('SELECT id, options FROM form_fields WHERE options IS NOT NULL') as $f) {
                    $options = json_decode((string) $f['options'], true) ?: [];
                    $hit = false;
                    foreach ($options as &$o) {
                        if (empty($o['label_es']) && isset($byKey[self::key((string) ($o['label_fa'] ?? ''))])) {
                            $o['label_es'] = $byKey[self::key((string) ($o['label_fa'] ?? ''))];
                            $hit = true;
                        }
                    }
                    unset($o);
                    if ($hit) {
                        Database::update('form_fields', ['options' => json_encode($options, self::JSON)], 'id = ?', [$f['id']]);
                        $counts['form_options'] = ($counts['form_options'] ?? 0) + 1;
                    }
                }
            }
            // 4) interface pairs: exact (fa, en) text match (only rows that actually change are counted)
            $updated = 0;
            foreach ($d['translations'] ?? [] as $t) {
                $updated += Database::exec('UPDATE translations SET es = ? WHERE es IS NULL AND fa = ? AND en = ?', [$t['es'], $t['fa'], $t['en']]);
            }
            foreach ($d['overrides'] ?? [] as $note => $es) {
                $updated += Database::exec('UPDATE translations SET es = ? WHERE es IS NULL AND is_override = 1 AND note = ?', [$es, (string) $note]);
            }
            if ($updated) {
                $counts['translations'] = $updated;
            }
        }

        // 5) settings: trilingual JSON values and the Spanish sibling fields
        foreach (Database::fetchAll('SELECT id, `grp`, `name`, `value` FROM settings') as $row) {
            $v = json_decode((string) $row['value'], true);
            if (!is_array($v) || !array_key_exists('fa', $v)) {
                continue;
            }
            $name = $row['grp'] . '.' . $row['name'];
            $m = $map('settings.' . $name);
            $fa = trim((string) ($v['fa'] ?? ''));
            if (trim((string) ($v[$lang] ?? '')) === '' && $fa !== '' && isset($m[self::key($fa)])) {
                $v[$lang] = $m[self::key($fa)];
                if ($lang === 'en' && trim((string) ($v['es'] ?? '')) === '') {
                    $v['es'] = $v['en'];
                }
                Database::update('settings', ['value' => json_encode($v, self::JSON)], 'id = ?', [$row['id']]);
                $counts['settings'] = ($counts['settings'] ?? 0) + 1;
            }
        }
        if ($isEs) {
            // "<name>_es" settings hold the Spanish text alone and are only created when missing or empty
            foreach ($d['settingsSiblings'] ?? [] as $name => $es) {
                [$grp, $field] = explode('.', $name, 2);
                if (trim((string) $es) === '') {
                    continue;
                }
                $row = Database::fetch('SELECT id, value FROM settings WHERE `grp` = ? AND `name` = ?', [$grp, $field]);
                $old = $row ? json_decode((string) $row['value'], true) : null;
                $filled = $row && (is_array($old) ? trim((string) (isset($old['es']) ? $old['es'] : reset($old))) !== '' : trim((string) ($old ?? '')) !== '');
                if ($filled) {
                    continue;
                }
                $value = json_encode((string) $es, self::JSON);
                if ($row) {
                    Database::update('settings', ['value' => $value], 'id = ?', [$row['id']]);
                } else {
                    Database::insert('settings', ['grp' => $grp, 'name' => $field, 'value' => $value]);
                }
                $counts['settings.' . $name] = 1;
            }
            // settings that used to be single-language and are now trilingual: converted while the stored text is still the seed text
            foreach ($d['settingsValues'] ?? [] as $name => $texts) {
                [$grp, $field] = explode('.', $name, 2);
                $row = Database::fetch('SELECT id, value FROM settings WHERE `grp` = ? AND `name` = ?', [$grp, $field]);
                $old = $row ? json_decode((string) $row['value'], true) : null;
                if ($row && is_string($old) && trim($old) !== '' && self::key($old) === self::key((string) ($texts['fa'] ?? ''))) {
                    Database::update('settings', ['value' => json_encode(['fa' => $old, 'en' => (string) ($texts['en'] ?? $old), 'es' => (string) ($texts['es'] ?? $old)], self::JSON)], 'id = ?', [$row['id']]);
                    $counts['settings.' . $name] = 1;
                }
            }
        }
        if ($counts) {
            \App\Core\Content::bump();
        }
        return $counts;
    }
}
