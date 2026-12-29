<?php
declare(strict_types=1);

namespace App\Site;

use App\Core\Database;
use App\Core\Sanitize;
use App\Install\Seeder;

/**
 * Loads everything the public site needs from the database and builds the FA/EN lookup table
 * that the (unchanged) prototype language switcher uses.
 */
final class SiteData
{
    /** @var array<string, array<string, mixed>> group => field => value */
    public array $settings = [];
    /** @var array<int, array<string, mixed>> */
    public array $sections = [];
    /** @var array<string, array<int, array<string, mixed>>> */
    public array $menus = [];
    /** @var array<int, array{0: string, 1: string}> registered content pairs */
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

    /** Bilingual setting → registers the pair and returns the Persian text (the page is rendered in FA, the JS swaps it). */
    public function tx(string $group, string $name, string $default = ''): string
    {
        return $this->v($this->s($group, $name), $default);
    }

    /** Value of a setting that may be bilingual (['fa'=>…,'en'=>…]) or plain. */
    public function v(mixed $value, string $default = ''): string
    {
        if (is_array($value)) {
            if (array_key_exists('fa', $value)) {
                return $this->pair((string) $value['fa'], (string) ($value['en'] ?? $value['fa']));
            }
            return $default;
        }
        return $value === null || $value === '' ? $default : (string) $value;
    }

    /** Registers [fa, en] for the client-side language switch and returns fa. */
    public function pair(?string $fa, ?string $en): string
    {
        $fa = trim((string) $fa);
        $en = trim((string) $en);
        if ($fa === '' && $en === '') {
            return '';
        }
        $key = Seeder::norm($fa) . "\0" . Seeder::norm($en);
        if (!isset($this->seen[$key]) && $fa !== '' && $en !== '' && $fa !== $en) {
            $this->seen[$key] = true;
            $this->pairs[] = [$fa, $en];
        }
        return $fa;
    }

    /** Bilingual HTML fragment: registers a pair per text node and returns the Persian markup. */
    public function html(?string $faHtml, ?string $enHtml): string
    {
        $faHtml = (string) $faHtml;
        $enHtml = (string) $enHtml;
        if (trim(strip_tags($faHtml)) === '') {
            return $enHtml; // nothing in Persian → show whatever exists
        }
        preg_match_all('/<[^>]+>|[^<]+/u', $faHtml, $a);
        preg_match_all('/<[^>]+>|[^<]+/u', $enHtml, $b);
        $n = min(count($a[0]), count($b[0]));
        $ok = count($a[0]) === count($b[0]);
        if ($ok) {
            for ($i = 0; $i < $n; $i++) {
                $isTagA = $a[0][$i][0] === '<';
                $isTagB = $b[0][$i][0] === '<';
                if ($isTagA !== $isTagB || ($isTagA && $a[0][$i] !== $b[0][$i])) {
                    $ok = false;
                    break;
                }
                if (!$isTagA) {
                    $this->pair($a[0][$i], $b[0][$i]);
                }
            }
        }
        if (!$ok) {
            $this->pair(trim(strip_tags($faHtml)), trim(strip_tags($enHtml)));
        }
        return $faHtml;
    }

    /** Plain (non-bilingual) HTML that is safe to output. */
    public static function raw(?string $html): string
    {
        return (string) $html;
    }

    public function url(string $value): string
    {
        $value = trim($value);
        if ($value === '' || Sanitize::safeUrl($value)) {
            return $value;
        }
        return '#';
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
            $item = $it + ['title' => $this->pair((string) $it['title_fa'], (string) ($it['title_en'] ?? $it['title_fa']))];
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
        $names = $en = $accents = [];
        foreach ($this->sections as $s) {
            $names[] = $this->pair((string) $s['chapter_fa'], (string) $s['chapter_en']);
            $en[] = (string) $s['chapter_en'];
            $accents[] = (string) $s['accent'];
        }
        return ['names' => $names, 'en' => $en, 'accents' => $accents];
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
            $names[] = $this->pair((string) $world['name_fa'], (string) ($world['name_en'] ?: $world['name_fa']));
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
            'families' => $this->s('hero', 'families', []),
            'categoryCount' => array_sum(array_map('count', $categories)),
        ];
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
        foreach (Database::fetchAll('SELECT fa, en, is_override, note FROM translations ORDER BY sort, id') as $t) {
            if ((int) $t['is_override'] === 1) {
                $overrides[] = [(string) $t['note'], (string) $t['fa'], (string) $t['en']];
            } else {
                $pairs[] = [(string) $t['fa'], (string) $t['en']];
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
            $info[] = [(string) $p['code'], $this->pair((string) $p['name_fa'], (string) $p['name_en']), $this->pair((string) $p['desc_fa'], (string) $p['desc_en'])];
            $codes[] = (string) $p['core'];
        }
        $services = [];
        foreach ($this->services() as $s) {
            $faText = $enText = [];
            foreach ($s['fa_text'] as $i => $x) {
                $faText[] = $this->pair((string) $x, (string) ($s['en_text'][$i] ?? $x));
                $enText[] = (string) ($s['en_text'][$i] ?? $x);
            }
            $titleFa = (string) ($s['title_fa'] ?: $s['title_en']);
            $titleEn = (string) $s['title_en'];
            $this->pair($titleFa, $titleEn); // one [fa, en] registration — the lookup answers from either side
            $services[] = [
                'en' => $titleEn,
                'fa' => $titleFa,
                'faText' => $faText,
                'enText' => $enText,
                'sourceUrl' => (string) $s['source_url'], 'sourceName' => (string) $s['source_name'], 'service' => (string) $s['service'],
            ];
        }
        $tr = $this->translations();
        return [
            'chapters' => ['names' => $ch['names'], 'en' => $ch['en'], 'accents' => $ch['accents']],
            'collage' => ['ids' => $c['ids'], 'ratios' => $c['ratios'], 'families' => $c['families'], 'layouts' => $c['layouts'], 'categories' => $c['categories'], 'categoryNames' => $c['categoryNames'], 'names' => $c['names'], 'colors' => $c['colors']],
            'process' => ['info' => $info, 'codes' => $codes],
            'services' => $services,
            'film' => media_url($this->s('film', 'video', '')),
            'formError' => $this->tx('site', 'form_error'),
            'pairs' => array_merge($this->pairs, $tr['static']),
            'overrides' => $tr['overrides'],
        ];
    }

    /** @return array<int, array<string, mixed>> */
    public function services(): array
    {
        $list = [];
        foreach (Database::fetchAll('SELECT * FROM services WHERE enabled = 1 ORDER BY sort, id') as $s) {
            $s['fa_text'] = json_decode((string) $s['fa_text'], true) ?: [];
            $s['en_text'] = json_decode((string) $s['en_text'], true) ?: [];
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
        $p['title'] = $this->pair((string) $p['title_fa'], (string) ($p['title_en'] ?: $p['title_fa']));
        return $p;
    }

    /** A page whatever its status (used by the panel's draft preview). */
    public function pageAny(string $slug): ?array
    {
        $p = Database::fetch('SELECT * FROM pages WHERE slug = ?', [$slug]);
        if (!$p) {
            return null;
        }
        $p['title'] = $this->pair((string) $p['title_fa'], (string) ($p['title_en'] ?: $p['title_fa']));
        return $p;
    }
}
