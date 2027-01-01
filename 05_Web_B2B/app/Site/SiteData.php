<?php
declare(strict_types=1);

namespace App\Site;

use App\Core\Database;
use App\Core\Lang;
use App\Core\Sanitize;
use App\Install\Seeder;

/**
 * Loads everything the public site needs from the database and builds the FA/EN/ES lookup table
 * that the prototype language switcher uses (the page is rendered in Persian; the JS swaps every
 * registered text node to English or Spanish).
 */
final class SiteData
{
    /** @var array<string, array<string, mixed>> group => field => value */
    public array $settings = [];
    /** @var array<int, array<string, mixed>> */
    public array $sections = [];
    /** @var array<string, array<int, array<string, mixed>>> */
    public array $menus = [];
    /** @var array<int, array{0: string, 1: string, 2: string}> registered content triples [fa, en, es] */
    public array $pairs = [];
    /** @var array<string, true> */
    private array $seen = [];
    private array $menuIds = [];
    private ?array $collage = null;
    private ?array $knowledge = null;
    public string $lang = 'fa';

    public static function load(): self
    {
        $sd = new self();
        foreach (Database::fetchAll('SELECT `grp`, `name`, `value` FROM settings') as $r) {
            $v = json_decode((string) $r['value'], true);
            $sd->settings[$r['grp']][$r['name']] = is_string($v) && $v === '' && $r['value'] !== '""' ? $r['value'] : $v;
        }
        $sd->sections = Database::fetchAll('SELECT * FROM sections WHERE enabled = 1 ORDER BY sort, id');
        $sd->menuIds = array_column(Database::fetchAll('SELECT id, slug FROM menus'), 'slug', 'id');
        foreach (Database::fetchAll('SELECT mi.* FROM menu_items mi JOIN menus m ON m.id = mi.menu_id WHERE mi.enabled = 1 ORDER BY mi.menu_id, mi.sort, mi.id') as $it) {
            $slug = $sd->menuIds[(int) $it['menu_id']] ?? 'main';
            $sd->menus[$slug][] = $it;
        }
        return $sd;
    }

    /* ------------------------------------------------------------------ settings */
    public function s(string $group, string $name, mixed $default = null): mixed
    {
        return $this->settings[$group][$name] ?? $default;
    }

    /** Trilingual setting → registers the texts and returns the Persian one (the page is rendered in FA, the JS swaps it). */
    public function tx(string $group, string $name, string $default = ''): string
    {
        return $this->v($this->s($group, $name), $default);
    }

    /** Value of a setting that may be trilingual (['fa'=>…,'en'=>…,'es'=>…]), bilingual or plain. */
    public function v(mixed $value, string $default = ''): string
    {
        if (is_array($value)) {
            if (array_key_exists('fa', $value)) {
                return $this->pair((string) $value['fa'], (string) ($value['en'] ?? $value['fa']), isset($value['es']) ? (string) $value['es'] : null);
            }
            return $default;
        }
        return $value === null || $value === '' ? $default : (string) $value;
    }

    /** Registers [fa, en, es] for the client-side language switch and returns fa. Missing languages fall back (es → en → fa). */
    public function pair(?string $fa, ?string $en, ?string $es = null): string
    {
        $fa = trim((string) $fa);
        $en = trim((string) $en);
        $es = trim((string) $es);
        if ($fa === '' && $en === '' && $es === '') {
            return '';
        }
        $en = $en !== '' ? $en : $fa;
        $es = $es !== '' ? $es : $en;
        $key = Seeder::norm($fa) . "\0" . Seeder::norm($en) . "\0" . Seeder::norm($es);
        if (!isset($this->seen[$key]) && $fa !== '' && !($fa === $en && $fa === $es)) {
            $this->seen[$key] = true;
            $this->pairs[] = [$fa, $en, $es];
        }
        return $fa;
    }

    /** Trilingual HTML fragment: registers one triple per text node (when the markups share their tag structure) and returns the Persian markup. */
    public function html(?string $faHtml, ?string $enHtml, ?string $esHtml = null): string
    {
        $faHtml = (string) $faHtml;
        $enHtml = (string) $enHtml;
        $esHtml = $esHtml === null || trim((string) $esHtml) === '' ? $enHtml : (string) $esHtml;
        if (trim(strip_tags($faHtml)) === '') {
            return $esHtml !== '' ? $esHtml : $enHtml; // nothing in Persian → show whatever exists
        }
        $tokens = static function (string $markup): array {
            preg_match_all('/<[^>]+>|[^<]+/u', $markup, $m);
            return $m[0];
        };
        $a = $tokens($faHtml);
        $b = $tokens($enHtml);
        $c = $tokens($esHtml);
        $ok = count($a) === count($b);
        $okEs = $ok && count($c) === count($a);
        if ($ok) {
            for ($i = 0, $n = count($a); $i < $n; $i++) {
                $isTagA = $a[$i][0] === '<';
                $isTagB = $b[$i][0] === '<';
                if ($isTagA !== $isTagB || ($isTagA && $a[$i] !== $b[$i])) {
                    $ok = false;
                    break;
                }
                if ($okEs && ($c[$i][0] === '<') !== $isTagA) {
                    $okEs = false;
                }
                if (!$isTagA) {
                    $this->pair($a[$i], $b[$i], $okEs ? $c[$i] : null);
                }
            }
        }
        if (!$ok) {
            $this->pair(trim(strip_tags($faHtml)), trim(strip_tags($enHtml)), trim(strip_tags($esHtml)));
        }
        return $faHtml;
    }

    /** Plain (non-bilingual) HTML that is safe to output. */
    public static function raw(?string $html): string
    {
        return (string) $html;
    }

    /** Trilingual rich-text setting (edited with the panel's light editor): registers its text nodes for the language switch and returns the Persian markup. */
    public function txh(string $group, string $name): string
    {
        $t = $this->s($group, $name);
        $t = is_array($t) ? $t : ['fa' => (string) $t, 'en' => (string) $t];
        return $this->html(trim((string) ($t['fa'] ?? '')), (string) ($t['en'] ?? $t['fa'] ?? ''), $t['es'] ?? null);
    }

    /**
     * The three languages of a setting, for the site scripts that write it at run time.
     * An empty setting means "use the built-in texts"; a missing language falls back en → fa.
     * @param array{0:string,1:string,2:string} $default [fa, en, es]
     * @return array{fa:string, en:string, es:string}
     */
    public function text3(string $group, string $name, array $default): array
    {
        $v = $this->s($group, $name);
        $fa = trim((string) (is_array($v) ? ($v['fa'] ?? '') : ($v ?? '')));
        if ($fa === '') {
            return ['fa' => $default[0], 'en' => $default[1], 'es' => $default[2]];
        }
        $en = trim((string) (is_array($v) ? Lang::pick($v, 'en') : '')) ?: $fa;
        $es = trim((string) (is_array($v) ? Lang::pick($v, 'es') : '')) ?: $en;
        return ['fa' => $fa, 'en' => $en, 'es' => $es];
    }

    public function url(string $value): string
    {
        $value = trim($value);
        if ($value === '' || Sanitize::safeUrl($value)) {
            return $value;
        }
        return '#';
    }

    /** ------------------------------------------------------------------ language helpers */
    /** One language of a trilingual setting (without registering anything), with fallback en → fa. */
    public function pickLang(string $group, string $name, string $lang, string $default = ''): string
    {
        return Lang::pick($this->s($group, $name), $lang) ?: $default;
    }

    /** English / Spanish sibling of a setting that exists as separate "<name>_fa" / "<name>_en" / "<name>_es" rows. */
    public function sibling(string $group, string $base, string $lang): string
    {
        $lang = Lang::valid($lang);
        foreach (array_unique([$lang, 'en', 'fa']) as $l) {
            $v = $this->s($group, $base . '_' . $l);
            if ($v !== null && trim((string) (is_array($v) ? Lang::pick($v, $l) : $v)) !== '') {
                return (string) (is_array($v) ? Lang::pick($v, $l) : $v);
            }
        }
        return '';
    }

    /** Plain (non-registered) value of a "<base>_fa|en|es" column set. */
    public static function col(array $row, string $base, string $lang = 'fa'): string
    {
        return Lang::pickCol($row, $base, $lang);
    }

    /* ------------------------------------------------------------------ menus */
    /**
     * Items of one menu as a tree: top-level items, each carrying its own "children" list.
     * An item whose parent is missing (deleted or disabled) is shown at the top level.
     * @return array<int, array<string, mixed>>
     */
    public function menu(string $slug): array
    {
        $items = $this->menus[$slug] ?? [];
        $ids = array_column($items, 'id');
        $byParent = [];
        foreach ($items as $it) {
            $p = (int) ($it['parent_id'] ?? 0);
            $byParent[in_array($p, $ids, false) ? $p : 0][] = $it;
        }
        $make = function (array $it, array $trail) use (&$make, $byParent): array {
            $item = $it + ['title' => $this->pair((string) $it['title_fa'], (string) ($it['title_en'] ?? $it['title_fa']), $it['title_es'] ?? null)];
            $item['children'] = [];
            $trail[(int) $it['id']] = true;
            foreach ($byParent[(int) $it['id']] ?? [] as $child) {
                if (!isset($trail[(int) $child['id']])) {
                    $item['children'][] = $make($child, $trail);
                }
            }
            return $item;
        };
        return array_map(static fn (array $it): array => $make($it, []), $byParent[0] ?? []);
    }

    public function sectionEnabled(string $slug): bool
    {
        foreach ($this->sections as $s) {
            if ($s['slug'] === $slug) {
                return true;
            }
        }
        return false;
    }

    /* ------------------------------------------------------------------ chapters (rail / indicator / dialog) */
    public function chapters(): array
    {
        $names = $en = $es = $accents = [];
        foreach ($this->sections as $s) {
            $names[] = $this->pair((string) $s['chapter_fa'], (string) $s['chapter_en'], $s['chapter_es'] ?? null);
            $en[] = (string) ($s['chapter_en'] ?: $s['chapter_fa']);
            $es[] = (string) (($s['chapter_es'] ?? '') ?: ($s['chapter_en'] ?: $s['chapter_fa']));
            $accents[] = (string) $s['accent'];
        }
        return ['names' => $names, 'en' => $en, 'es' => $es, 'accents' => $accents];
    }

    /* ------------------------------------------------------------------ hero collage */
    public function collage(): array
    {
        if ($this->collage !== null) {
            return $this->collage;
        }
        $art = [];
        foreach (Database::fetchAll('SELECT * FROM collage_art ORDER BY id') as $a) {
            $art[(int) $a['id']] = $a;
        }
        $worlds = Database::fetchAll('SELECT * FROM collage_worlds WHERE enabled = 1 ORDER BY sort, id');
        $ids = $layouts = $sceneRows = [];
        $categories = $categoryNames = $names = $colors = [];
        $n = 0;
        foreach ($worlds as $w => $world) {
            $names[] = $this->pair((string) $world['name_fa'], (string) ($world['name_en'] ?: $world['name_fa']), $world['name_es'] ?? null);
            $this->pair((string) $world['aria_fa'], (string) ($world['aria_en'] ?: $world['aria_fa']), $world['aria_es'] ?? null);
            $colors[] = (string) $world['accent'];
            $scenes = Database::fetchAll('SELECT * FROM collage_scenes WHERE enabled = 1 AND world_id = ? ORDER BY sort, id', [$world['id']]);
            $byCat = [];
            foreach ($scenes as $sc) {
                $pieces = Database::fetchAll('SELECT * FROM collage_pieces WHERE scene_id = ? ORDER BY slot, id', [$sc['id']]);
                $pos = $mob = $artIds = [];
                foreach ($pieces as $p) {
                    $artIds[] = (int) $p['art_id'];
                    $pos[] = [(float) $p['x'], (float) $p['y'], (float) $p['rot']];
                    $mob[] = [(float) $p['mx'], (float) $p['my']];
                }
                $ids[$n] = $artIds;
                $layouts[$n] = ['pos' => $pos, 'mob' => $mob];
                $sc['index'] = $n;
                $sc['world_index'] = $w;
                $sc['pieces'] = $pieces;
                $sceneRows[$n] = $sc;
                $byCat[(int) $sc['category']][] = $n;
                // arrangement names are shown in the <select> of the collage control (English text, swapped by the language script)
                $this->pair((string) $sc['arrangement_fa'], (string) ($sc['arrangement_en'] ?: $sc['arrangement_fa']), $sc['arrangement_es'] ?? null);
                $n++;
            }
            ksort($byCat);
            foreach ($byCat as $c => $list) {
                $categories[$w][] = $list;
                $categoryNames[$w][] = (string) ($sceneRows[$list[0]]['arrangement_en'] ?? '');
            }
            if (!isset($categories[$w])) {
                $categories[$w] = [];
                $categoryNames[$w] = [];
            }
            $worlds[$w]['index'] = $w;
        }
        $ratios = [];
        $maxId = $art ? max(array_keys($art)) : 0;
        for ($i = 1; $i <= $maxId; $i++) {
            $ratios[$i - 1] = isset($art[$i]) ? (float) $art[$i]['ratio'] : 0;
        }
        return $this->collage = [
            'art' => $art, 'worlds' => $worlds, 'scenes' => $sceneRows,
            'ids' => $ids, 'layouts' => $layouts, 'ratios' => $ratios,
            'categories' => $categories, 'categoryNames' => $categoryNames, 'names' => $names, 'colors' => $colors,
            'families' => self::familyIndices($this->s('hero', 'families', []), array_map('intval', array_column($sceneRows, 'id'))),
            'categoryCount' => array_sum(array_map('count', $categories)),
        ];
    }

    /**
     * The piece families as scene numbers for this page. They are stored by scene id (["ids" => [[id, id], …]]), so that
     * disabling, deleting or reordering a scene never moves a family onto other scenes; a plain list is the older format and
     * is taken as scene numbers as it is. A scene this page does not show leaves its family; a family left empty is dropped.
     */
    public static function familyIndices(mixed $stored, array $sceneIds): array
    {
        $groups = is_array($stored) ? ($stored['ids'] ?? $stored) : [];
        if (!is_array($groups)) {
            return [];
        }
        if (!is_array($stored) || !array_key_exists('ids', $stored)) {
            return array_values(array_filter($groups, 'is_array'));
        }
        $pos = array_flip($sceneIds); // scene id => scene number
        $out = [];
        foreach ($groups as $g) {
            if (!is_array($g)) {
                continue;
            }
            $nums = [];
            foreach ($g as $id) {
                if (isset($pos[(int) $id])) {
                    $nums[] = $pos[(int) $id];
                }
            }
            if ($nums) {
                $out[] = $nums;
            }
        }
        return $out;
    }

    /** CSS custom properties that replace the prototype's embedded data-URI images. */
    public function collageCss(): string
    {
        $c = $this->collage();
        $vars = [];
        foreach ($c['worlds'] as $i => $w) {
            if (!empty($w['scene_image'])) {
                $vars[] = '--art-' . $i . ':url(' . h(media_url((string) $w['scene_image'])) . ')';
            }
        }
        foreach (['map', 'bird', 'tea', 'rumi'] as $k) {
            if ($p = $this->s('hero', 'heritage_' . $k)) {
                $vars[] = '--heritage-' . $k . ':url(' . h(media_url((string) $p)) . ')';
            }
        }
        foreach ($c['art'] as $id => $a) {
            $vars[] = '--new-' . $id . ':url(' . h(media_url((string) $a['file'])) . ')';
        }
        return $vars ? "#hero-chapter{" . implode(';', $vars) . "}" : '';
    }

    /* ------------------------------------------------------------------ knowledge */
    public function knowledge(): array
    {
        if ($this->knowledge !== null) {
            return $this->knowledge;
        }
        $topics = [];
        foreach (Database::fetchAll('SELECT * FROM kb_topics WHERE enabled = 1 ORDER BY sort, id') as $t) {
            $t['reading'] = Database::fetchAll('SELECT * FROM kb_reading WHERE topic_id = ? ORDER BY sort, id', [$t['id']]);
            $t['references'] = Database::fetchAll('SELECT * FROM kb_references WHERE topic_id = ? ORDER BY sort, id', [$t['id']]);
            $t['terms'] = Database::fetchAll('SELECT * FROM kb_terms WHERE topic_id = ? AND enabled = 1 ORDER BY sort, id', [$t['id']]);
            $topics[] = $t;
        }
        return $this->knowledge = $topics;
    }

    /* ------------------------------------------------------------------ language table for the JS */
    public function translations(): array
    {
        $pairs = $overrides = [];
        foreach (Database::fetchAll('SELECT fa, en, es, is_override, note FROM translations ORDER BY sort, id') as $t) {
            $es = trim((string) ($t['es'] ?? ''));
            $es = $es !== '' ? $es : (string) $t['en'];
            if ((int) $t['is_override'] === 1) {
                $overrides[] = [(string) $t['note'], (string) $t['fa'], (string) $t['en'], $es];
            } else {
                $pairs[] = [(string) $t['fa'], (string) $t['en'], $es];
            }
        }
        return ['static' => $pairs, 'overrides' => $overrides];
    }

    /** Everything the verbatim prototype scripts read from window.BARANG. */
    public function jsData(): array
    {
        $ch = $this->chapters();
        $c = $this->collage();
        $info = $codes = [];
        foreach (Database::fetchAll('SELECT * FROM process_steps WHERE enabled = 1 ORDER BY sort, id') as $p) {
            $info[] = [(string) $p['code'], $this->pair((string) $p['name_fa'], (string) $p['name_en'], $p['name_es'] ?? null), $this->pair((string) $p['desc_fa'], (string) $p['desc_en'], $p['desc_es'] ?? null)];
            $codes[] = (string) $p['core'];
        }
        $services = [];
        foreach ($this->services() as $s) {
            $faText = $enText = $esText = [];
            foreach ($s['fa_text'] as $i => $x) {
                $faText[] = $this->pair((string) $x, (string) ($s['en_text'][$i] ?? $x), $s['es_text'][$i] ?? null);
                $enText[] = (string) ($s['en_text'][$i] ?? $x);
                $esText[] = (string) ($s['es_text'][$i] ?? ($s['en_text'][$i] ?? $x));
            }
            $titleFa = (string) ($s['title_fa'] ?: $s['title_en']);
            $titleEn = (string) $s['title_en'];
            $titleEs = (string) (($s['title_es'] ?? '') ?: ($s['title_en'] ?: $s['title_fa']));
            $this->pair($titleFa, $titleEn, $titleEs); // one registration — the lookup answers from every language
            $services[] = [
                'en' => $titleEn,
                'fa' => $titleFa,
                'es' => $titleEs,
                'faText' => $faText,
                'enText' => $enText,
                'esText' => $esText,
                'sourceUrl' => (string) $s['source_url'], 'sourceName' => (string) $s['source_name'], 'service' => (string) $s['service'],
            ];
        }
        $tr = $this->translations();
        return [
            'chapters' => ['names' => $ch['names'], 'en' => $ch['en'], 'es' => $ch['es'], 'accents' => $ch['accents']],
            'collage' => ['ids' => $c['ids'], 'ratios' => $c['ratios'], 'families' => $c['families'], 'layouts' => $c['layouts'], 'categories' => $c['categories'], 'categoryNames' => $c['categoryNames'], 'names' => $c['names'], 'colors' => $c['colors']],
            'process' => ['info' => $info, 'codes' => $codes],
            'services' => $services,
            'film' => media_url($this->s('film', 'video', '')),
            'formError' => $this->tx('site', 'form_error'),
            'formErrorEn' => $this->pickLang('site', 'form_error', 'en'),
            'formErrorEs' => $this->pickLang('site', 'form_error', 'es'),
            'pairs' => array_merge($this->pairs, $tr['static']),
            'overrides' => $tr['overrides'],
            // texts the scripts write at run time (film player, chapter rail, services dialog, collage view switch); editable in the panel
            'texts' => [
                'film' => [
                    'preparing' => $this->text3('film', 'status_preparing', ['در حال آماده‌سازی فیلم…', 'Preparing the film…', 'Preparando la película…']),
                    'ready' => $this->text3('film', 'status_ready', ['فیلم رسمی برنگ آماده پخش است.', 'The official BARANG film is ready to play.', 'La película oficial de BARANG está lista para reproducirse.']),
                    'fill' => $this->text3('film', 'fit_fill_label', ['پر کردن صفحه', 'Fill the screen', 'Llenar la pantalla']),
                    'fillTitle' => $this->text3('film', 'fit_fill_title', ['پر کردن قاب (ممکن است تصویر برش بخورد)', 'Fill the frame (the picture may be cropped)', 'Llenar el marco (la imagen puede recortarse)']),
                    'orig' => $this->text3('film', 'fit_label', ['اندازه اصلی', 'Original size', 'Tamaño original']),
                    'origTitle' => $this->text3('film', 'fit_title', ['نمایش بدون برش', 'Show without cropping', 'Mostrar sin recortes']),
                ],
                'chapters' => [
                    'motionOn' => $this->text3('chapters', 'motion_on', ['حرکت: روشن', 'Motion: on', 'Movimiento: activado']),
                    'motionOff' => $this->text3('chapters', 'motion_off', ['حرکت: خاموش', 'Motion: off', 'Movimiento: desactivado']),
                    'dialogCode' => $this->text3('chapters', 'dialog_code', ['BARANG / EXHIBITION INDEX', 'BARANG / EXHIBITION INDEX', 'BARANG / ÍNDICE DE EXPOSICIÓN']),
                    'dialogTitle' => $this->text3('chapters', 'dialog_title', ['فصل‌های برنگ', 'BARANG chapters', 'Capítulos de BARANG']),
                    'dialogClose' => $this->text3('chapters', 'dialog_close_aria', ['بستن', 'Close', 'Cerrar']),
                ],
                'copied' => $this->text3('services', 'dialog_copied', ['متن کپی شد.', 'Text copied.', 'Texto copiado.']),
                'showText' => $this->text3('hero', 'show_text_label', ['نمایش متن / Show text', 'نمایش متن / Show text', 'Solo collage']),
                'artOnly' => $this->text3('hero', 'art_only_label', ['فقط کلاژ / Art only', 'فقط کلاژ / Art only', 'Solo collage']),
                'kbDefaultTopic' => trim((string) ($this->s('knowledge', 'default_topic', '') ?? '')),
            ],
        ];
    }

    /** @return array<int, array<string, mixed>> */
    public function services(): array
    {
        $list = [];
        foreach (Database::fetchAll('SELECT * FROM services WHERE enabled = 1 ORDER BY sort, id') as $s) {
            $s['fa_text'] = json_decode((string) $s['fa_text'], true) ?: [];
            $s['en_text'] = json_decode((string) $s['en_text'], true) ?: [];
            $s['es_text'] = json_decode((string) ($s['es_text'] ?? ''), true) ?: [];
            $s['tags'] = Database::fetchAll('SELECT * FROM service_tags WHERE service_id = ? ORDER BY sort, id', [$s['id']]);
            $list[] = $s;
        }
        return $list;
    }

    /* ------------------------------------------------------------------ pages */
    public static function reservedSlugs(): array
    {
        return ['admin', 'install', 'form', 'api', 'assets', 'media', 'storage', 'sitemap.xml', 'robots.txt', 'index.php'];
    }

    public function page(string $slug): ?array
    {
        $p = Database::fetch("SELECT * FROM pages WHERE slug = ? AND status = 'published'", [$slug]);
        if (!$p) {
            return null;
        }
        $p['title'] = $this->pair((string) $p['title_fa'], (string) ($p['title_en'] ?: $p['title_fa']), $p['title_es'] ?? null);
        return $p;
    }

    /** A page whatever its status (used by the panel's draft preview). */
    public function pageAny(string $slug): ?array
    {
        $p = Database::fetch('SELECT * FROM pages WHERE slug = ?', [$slug]);
        if (!$p) {
            return null;
        }
        $p['title'] = $this->pair((string) $p['title_fa'], (string) ($p['title_en'] ?: $p['title_fa']), $p['title_es'] ?? null);
        return $p;
    }
}
