<?php
declare(strict_types=1);

namespace App\Install;

use App\Core\Database;

/**
 * Fills the empty database with the approved content (transcribed from the UI prototype).
 * Every table is only seeded when it is empty, so re-running the installer never overwrites the editor's work.
 */
final class Seeder
{
    private static ?array $lookup = null;
    /** @var array<string, true> normalised strings that are produced by seeded content */
    private static array $contentKeys = [];

    /* ------------------------------------------------------------ translation helpers */
    public static function norm(string $s): string
    {
        $s = trim((string) preg_replace('/[\s\p{Z}\x{FEFF}]+/u', ' ', $s));
        return $s;
    }

    private static function loadLookup(): array
    {
        if (self::$lookup === null) {
            $file = dirname(__DIR__, 2) . '/database/seed/original-lookup.json';
            $json = json_decode((string) file_get_contents($file), true);
            self::$lookup = [];
            foreach ($json['lookup'] as [$k, $pair]) {
                self::$lookup[self::norm((string) $k)] = [(string) $pair[0], (string) $pair[1]];
            }
        }
        return self::$lookup;
    }

    /** Effective [fa, en] for one raw text node of the prototype (Persian or English raw text both work). */
    public static function pair(string $raw): array
    {
        $key = self::norm($raw);
        if ($key === '') {
            return ['', ''];
        }
        $lookup = self::loadLookup();
        if (isset($lookup[$key])) {
            [$fa, $en] = $lookup[$key];
        } elseif (preg_match('/^(\s*)(.*?)(\s*)$/us', $raw, $m)) {
            $fa = $en = $m[2];
        } else {
            $fa = $en = $raw;
        }
        // keep the original leading/trailing whitespace
        preg_match('/^(\s*)(.*?)(\s*)$/us', $raw, $m);
        return [$m[1] . $fa . $m[3], $m[1] . $en . $m[3]];
    }

    /** @return array{fa: string, en: string} */
    public static function T(string $raw): array
    {
        $raw = html_entity_decode($raw, ENT_QUOTES | ENT_HTML5, 'UTF-8');
        [$fa, $en] = self::pair($raw);
        $fa = trim($fa);
        $en = trim($en);
        self::$contentKeys[self::norm($fa)] = true;
        self::$contentKeys[self::norm($en)] = true;
        return ['fa' => $fa, 'en' => $en];
    }

    /** Translate each text node of an HTML fragment independently (keeps tags identical). */
    public static function H(string $rawHtml): array
    {
        $rawHtml = html_entity_decode($rawHtml, ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $faOut = $enOut = '';
        preg_match_all('/<[^>]+>|[^<]+/u', $rawHtml, $m);
        foreach ($m[0] as $tok) {
            if ($tok[0] === '<') {
                $faOut .= $tok;
                $enOut .= $tok;
                continue;
            }
            [$fa, $en] = self::pair($tok);
            self::$contentKeys[self::norm($fa)] = true;
            self::$contentKeys[self::norm($en)] = true;
            $faOut .= $fa;
            $enOut .= $en;
        }
        return ['fa' => trim($faOut), 'en' => trim($enOut)];
    }

    /** @return array{fa: string, en: string} */
    public static function B(string $fa, string $en): array
    {
        return ['fa' => $fa, 'en' => $en];
    }

    public static function contentKeys(): array
    {
        return self::$contentKeys;
    }

    public static function cleanHtml(string $s): string
    {
        return trim($s);
    }

    /* ------------------------------------------------------------ seeding */
    public static function run(): void
    {
        $content = (require dirname(__DIR__, 2) . '/database/seed/content.php')();
        self::seedSections($content['sections']);
        self::seedSettings($content['settings']);
        self::seedMenus($content['menus'], $content['menu_items']);
        self::seedPages($content['pages']);
        self::seedForms($content['forms']);
        self::seedProcess($content['process']);
        self::seedServices($content['services']);
        self::seedStory($content['story']);
        self::seedRoutes($content['routes']);
        self::seedCollage();
        self::seedKnowledge();
        self::seedTranslations();
        self::seedMedia();
        Database::update('settings', ['value' => '1'], "`grp` = ? AND `name` = ?", ['site', 'installed']);
        if (!Database::fetch("SELECT id FROM settings WHERE `grp` = 'site' AND `name` = 'installed'")) {
            Database::insert('settings', ['grp' => 'site', 'name' => 'installed', 'value' => '1']);
        }
    }

    private static function isEmpty(string $table): bool
    {
        return (int) Database::value('SELECT COUNT(*) FROM ' . Database::name($table)) === 0;
    }

    /** @param array<string, mixed> $value */
    public static function enc(mixed $value): string
    {
        return json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    private static function seedSections(array $rows): void
    {
        if (!self::isEmpty('sections')) {
            return;
        }
        $anchors = ['hero' => 'hero-chapter', 'story' => 'about', 'film' => 'film', 'system' => 'system', 'services' => 'services', 'knowledge' => 'glossary', 'partnership' => 'partnership'];
        foreach ($rows as $i => $r) {
            Database::insert('sections', $r + ['anchor' => $anchors[$r['slug']] ?? $r['slug'], 'enabled' => 1, 'sort' => $i]);
        }
    }

    private static function seedSettings(array $groups): void
    {
        if (!self::isEmpty('settings')) {
            return;
        }
        foreach ($groups as $grp => $fields) {
            foreach ($fields as $name => $value) {
                Database::insert('settings', ['grp' => (string) $grp, 'name' => (string) $name, 'value' => self::enc($value)]);
            }
        }
    }

    /** Development helper: re-apply the default content file to one settings group (or all groups) of an installed database. */
    public static function syncSettings(?string $group = null): int
    {
        $content = (require dirname(__DIR__, 2) . '/database/seed/content.php')();
        $groups = $content['settings'];
        if ($group !== null) {
            $groups = isset($groups[$group]) ? [$group => $groups[$group]] : [];
        }
        // Settings that other seeders own inside the same group must survive the synchronisation.
        $keep = ['site' => ['content_version', 'installed'], 'knowledge' => ['about_title', 'about_intro_fa', 'about_intro_en', 'default_topic', 'index_note', 'draft_label', 'reading_label', 'references_label']];
        $n = 0;
        foreach ($groups as $grp => $fields) {
            Database::transaction(static function () use ($grp, $fields, $keep, &$n): void {
                $names = array_map('strval', array_keys($fields));
                $protected = $keep[$grp] ?? [];
                foreach (Database::fetchAll('SELECT name FROM settings WHERE grp = ?', [$grp]) as $row) {
                    if (!in_array($row['name'], $names, true) && !in_array($row['name'], $protected, true)) {
                        Database::delete('settings', 'grp = ? AND name = ?', [$grp, $row['name']]);
                    }
                }
                foreach ($fields as $name => $value) {
                    $json = self::enc($value);
                    Database::exec('INSERT INTO settings (grp, name, value) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE value = VALUES(value)', [(string) $grp, (string) $name, $json]);
                    $n++;
                }
            });
        }
        return $n;
    }

    /** Development helper: rebuild the knowledge catalog (topics, terms, links, references) from database/seed/knowledge.json. */
    public static function syncKnowledge(): void
    {
        Database::transaction(static function (): void {
            self::seedKnowledge(true);
        });
    }

    private static function seedMenus(array $menus, array $items): void
    {
        if (!self::isEmpty('menus')) {
            return;
        }
        foreach ($menus as $slug => $m) {
            $id = Database::insert('menus', ['slug' => $slug, 'name' => $m['name']]);
            foreach ($items[$slug] ?? [] as $it) {
                Database::insert('menu_items', ['menu_id' => $id, 'title_fa' => $it['title']['fa'], 'title_en' => $it['title']['en'], 'url' => $it['url'], 'target' => '', 'enabled' => 1, 'sort' => $it['sort'] ?? 0]);
            }
        }
    }

    private static function seedPages(array $rows): void
    {
        if (!self::isEmpty('pages')) {
            return;
        }
        foreach ($rows as $r) {
            Database::insert('pages', [
                'slug' => $r['slug'], 'title_fa' => $r['title']['fa'], 'title_en' => $r['title']['en'],
                'body_fa' => $r['body']['fa'], 'body_en' => $r['body']['en'], 'status' => $r['status'], 'sort' => $r['sort'],
                'created_at' => now(), 'updated_at' => now(),
            ]);
        }
    }

    private static function seedForms(array $rows): void
    {
        if (!self::isEmpty('forms')) {
            return;
        }
        foreach ($rows as $r) {
            $fid = Database::insert('forms', [
                'key' => $r['key'], 'title_fa' => $r['title']['fa'], 'title_en' => $r['title']['en'],
                'button_fa' => $r['button']['fa'], 'button_en' => $r['button']['en'],
                'note_fa' => $r['note']['fa'], 'note_en' => $r['note']['en'],
                'enabled' => $r['enabled'], 'notify' => $r['notify'],
            ]);
            foreach ($r['fields'] as $i => $f) {
                Database::insert('form_fields', [
                    'form_id' => $fid, 'name' => $f['name'], 'type' => $f['type'],
                    'label_fa' => $f['label']['fa'], 'label_en' => $f['label']['en'],
                    'placeholder_fa' => $f['placeholder']['fa'] ?? null, 'placeholder_en' => $f['placeholder']['en'] ?? null,
                    'required' => (int) ($f['required'] ?? 0), 'wide' => (int) ($f['wide'] ?? 0), 'autocomplete' => $f['autocomplete'] ?? null,
                    'options' => isset($f['options']) ? self::enc(array_map(static fn ($o) => ['value' => $o['value'], 'label_fa' => $o['label']['fa'], 'label_en' => $o['label']['en']], $f['options'])) : null,
                    'sort' => $i,
                ]);
            }
        }
    }

    private static function seedProcess(array $rows): void
    {
        if (!self::isEmpty('process_steps')) {
            return;
        }
        foreach ($rows as $r) {
            Database::insert('process_steps', ['sort' => $r['sort'], 'code' => $r['code'], 'core' => $r['core'], 'name_fa' => $r['name']['fa'], 'name_en' => $r['name']['en'], 'desc_fa' => $r['desc']['fa'], 'desc_en' => $r['desc']['en'], 'image' => $r['image'], 'enabled' => 1]);
        }
    }

    private static function seedServices(array $rows): void
    {
        if (!self::isEmpty('services')) {
            return;
        }
        foreach ($rows as $r) {
            $sid = Database::insert('services', [
                'sort' => $r['sort'], 'enabled' => 1, 'accent' => $r['accent'], 'title_en' => $r['title_en'], 'title_fa' => $r['title']['fa'],
                'desc_en' => $r['desc']['en'], 'desc_fa' => $r['desc']['fa'], 'image' => $r['image'], 'alt_en' => $r['alt']['en'], 'alt_fa' => $r['alt']['fa'],
                'fa_text' => self::enc($r['fa_text']), 'en_text' => self::enc($r['en_text']),
                'source_url' => $r['source_url'], 'source_name' => $r['source_name'], 'service' => $r['service'], 'updated_at' => now(),
            ]);
            foreach ($r['tags'] as $i => $t) {
                Database::insert('service_tags', ['service_id' => $sid, 'label_fa' => $t['fa'], 'label_en' => $t['en'], 'sort' => $i]);
            }
        }
    }

    private static function seedStory(array $rows): void
    {
        if (!self::isEmpty('story_scenes')) {
            return;
        }
        foreach ($rows as $i => $r) {
            $index = self::T($r['index_en']);
            $sid = Database::insert('story_scenes', [
                'sort' => $i, 'enabled' => 1, 'index_fa' => $r['index_fa'], 'index_en' => $r['index_en'],
                'index_label_fa' => $index['fa'], 'index_label_en' => $index['en'],
                'title_fa' => $r['title']['fa'], 'title_en' => $r['title']['en'], 'en_line' => $r['en_line'],
                'small_fa' => $r['small']['fa'] ?? null, 'small_en' => $r['small']['en'] ?? null, 'caption' => $r['caption'] ?? null,
                'intro_fa' => $r['intro_fa'] ?? null, 'intro_en' => $r['intro_en'] ?? null,
                'plate_image' => $r['plate_image'], 'plate_alt' => $r['plate_alt'],
                'plate_label_fa' => $r['plate_label']['fa'], 'plate_label_en' => $r['plate_label']['en'], 'plate_caption' => $r['plate_label_en'],
                'tab_fa' => $r['tab']['fa'], 'tab_en' => $r['tab_en'], 'concept' => $r['concept'], 'has_film_link' => $r['has_film_link'],
            ]);
            foreach ($r['values'] as $k => $v) {
                Database::insert('story_values', ['scene_id' => $sid, 'color' => $v['color'], 'name_fa' => $v['name']['fa'], 'name_en' => $v['name']['en'], 'desc_fa' => $v['desc']['fa'], 'desc_en' => $v['desc']['en'], 'sort' => $k]);
            }
        }
    }

    private static function seedRoutes(array $rows): void
    {
        if (!self::isEmpty('routes')) {
            return;
        }
        foreach ($rows as $i => $r) {
            $rid = Database::insert('routes', ['sort' => $i, 'enabled' => 1, 'label_fa' => $r['label']['fa'], 'label_en' => $r['label']['en'], 'title_fa' => $r['title']['fa'], 'title_en' => $r['title']['en'], 'desc_fa' => $r['desc']['fa'], 'desc_en' => $r['desc']['en']]);
            foreach ($r['buttons'] as $k => $b) {
                Database::insert('route_buttons', ['route_id' => $rid, 'label_fa' => $b['label']['fa'], 'label_en' => $b['label']['en'], 'style' => $b['style'], 'service' => $b['service'], 'sort' => $k]);
            }
        }
    }

    /** Hero collage: art library, five collections (tabs), 18 scenes and the pieces on each scene. */
    private static function seedCollage(): void
    {
        if (!self::isEmpty('collage_worlds')) {
            return;
        }
        $dir = dirname(__DIR__, 2) . '/database/seed/';
        $art = json_decode((string) file_get_contents($dir . 'collage-art.json'), true);
        $t = json_decode((string) file_get_contents($dir . 'collage-tables.json'), true);
        foreach ($art as $id => $file) {
            Database::insert('collage_art', ['id' => (int) $id, 'file' => $file, 'ratio' => $t['ratios'][(int) $id - 1] ?? 0.66667, 'created_at' => now()]);
        }
        $worlds = [
            ['name' => ['میراث ایرانی', 'Persian Heritage'], 'aria' => ['میراث ایرانی و جریان رنگ', 'Persian heritage & chromatic current'], 'accent' => '#447E32', 'heritage' => 1, 'thumb' => '/media/seed/hero/heritage/bird.webp', 'scene_image' => '/media/seed/hero/art-0.webp'],
            ['name' => ['جریان رنگ', 'Chromatic Current'], 'aria' => ['مدار نیمه‌شب', 'Midnight Orbit'], 'accent' => '#3D7FEA', 'heritage' => 0, 'thumb' => '/media/seed/hero/art-1.webp', 'scene_image' => '/media/seed/hero/art-1.webp'],
            ['name' => ['هنر خیابانی', 'Street Motion'], 'aria' => ['هنر خیابانی', 'Street Motion'], 'accent' => '#EA4035', 'heritage' => 0, 'thumb' => '/media/seed/hero/art-2.webp', 'scene_image' => '/media/seed/hero/art-2.webp'],
            ['name' => ['انرژی حرکت', 'Velocity Engine'], 'aria' => ['انرژی حرکت', 'Velocity Engine'], 'accent' => '#FBBA00', 'heritage' => 0, 'thumb' => '/media/seed/hero/art-3.webp', 'scene_image' => '/media/seed/hero/art-3.webp'],
            ['name' => ['هنر در هر فرم', 'Art in Every Form'], 'aria' => ['هنر در هر فرم', 'Art in Every Form'], 'accent' => '#3D7FEA', 'heritage' => 0, 'thumb' => '/media/seed/hero/art-4.webp', 'scene_image' => '/media/seed/hero/art-4.webp'],
        ];
        // [world, category, layer, arrangement (EN), heritage scene?, background key, scene colour, has edge]
        $scenes = [
            [0, 0, 0, 'Architecture & urban heritage', 1, 'map', '#447E32', 0],
            [0, 1, 0, 'Colour, craft & identity', 1, 'tea-bird', '#447E32', 0],
            [0, 2, 0, 'Myth & poetry', 1, 'rumi', '#447E32', 0],
            [0, 1, 1, 'Chromatic portraits', 0, '', '#0C286E', 1],
            [0, 0, 1, 'Geometric form', 0, '', '#0C286E', 1],
            [0, 2, 1, 'Rhythm & objects', 0, '', '#0C286E', 1],
            [1, 0, 0, 'Cosmic bloom', 0, '', '#3D7FEA', 0],
            [1, 1, 0, 'Neon energy', 0, '', '#3D7FEA', 0],
            [1, 2, 0, 'Time & texture', 0, '', '#3D7FEA', 0],
            [2, 0, 0, 'Street characters', 0, '', '#D11B26', 0],
            [2, 1, 0, 'Graphic culture', 0, '', '#D11B26', 0],
            [2, 2, 0, 'Playful icons', 0, '', '#D11B26', 0],
            [3, 0, 0, 'Speed & machines', 0, '', '#FEC001', 0],
            [3, 1, 0, 'Engineered motion', 0, '', '#FEC001', 0],
            [3, 2, 0, 'Sport & energy', 0, '', '#FEC001', 0],
            [4, 0, 0, 'Creatures & forms', 0, '', '#447E32', 0],
            [4, 1, 0, 'Nature & texture', 0, '', '#447E32', 0],
            [4, 2, 0, 'Graphic narratives', 0, '', '#447E32', 0],
        ];
        // scene_image: comma-separated image files (heritage scenes); empty = use the collection's own artwork
        $bgImage = ['map' => '/media/seed/hero/heritage/map.webp', 'tea-bird' => '/media/seed/hero/heritage/bird.webp,/media/seed/hero/heritage/tea.webp', 'rumi' => '/media/seed/hero/heritage/rumi.webp'];
        $worldIds = [];
        foreach ($worlds as $i => $w) {
            $worldIds[$i] = Database::insert('collage_worlds', [
                'sort' => $i, 'enabled' => 1, 'name' => $w['name'][0], 'name_fa' => $w['name'][0], 'name_en' => $w['name'][1],
                'aria_fa' => $w['aria'][0], 'aria_en' => $w['aria'][1], 'accent' => $w['accent'], 'heritage' => $w['heritage'], 'thumb' => $w['thumb'], 'scene_image' => $w['scene_image'],
            ]);
        }
        foreach ($scenes as $n => [$world, $cat, $layer, $arrangement, $heritage, $bg, $color, $edge]) {
            $count = count($t['ids'][$n]);
            $pos = $count === 9 ? $t['nine'] : ($count === 6 ? $t['six'] : ($count === 7 ? $t['seven'] : ($n < 3 ? $t['heritage8'] : $t['pos'])));
            $mob = $count === 9 ? $t['mob9'] : ($count === 6 ? $t['mob6'] : ($count === 7 ? $t['mob7'] : $t['mob']));
            $fa = self::T($arrangement);
            $sid = Database::insert('collage_scenes', [
                'world_id' => $worldIds[$world], 'sort' => $n, 'enabled' => 1, 'category' => $cat, 'layer' => $layer,
                'arrangement_en' => $arrangement, 'arrangement_fa' => $fa['fa'], 'heritage' => $heritage, 'bg' => $bg,
                'scene_image' => $bg === '' ? '' : $bgImage[$bg], 'color' => $color, 'has_edge' => $edge,
            ]);
            foreach ($t['ids'][$n] as $slot => $artId) {
                [$x, $y, $rot] = $pos[$slot];
                [$mx, $my] = $mob[$slot];
                Database::insert('collage_pieces', ['scene_id' => $sid, 'slot' => $slot, 'art_id' => $artId, 'x' => $x, 'y' => $y, 'rot' => $rot, 'mx' => $mx, 'my' => $my]);
            }
        }
    }

    /** @param bool $force development re-seed: empty the knowledge tables first */
    private static function seedKnowledge(bool $force = false): void
    {
        if ($force) {
            foreach (['kb_terms', 'kb_references', 'kb_reading', 'kb_topics'] as $table) {
                Database::exec('DELETE FROM ' . $table);
            }
        }
        if (!self::isEmpty('kb_topics')) {
            return;
        }
        $kb = json_decode((string) file_get_contents(dirname(__DIR__, 2) . '/database/seed/knowledge.json'), true);
        $about = $kb['about'];
        foreach ([
            'about_title' => ['fa' => $about['title_fa'], 'en' => $about['title_en']],
            'about_intro_fa' => $about['intro_fa'], 'about_intro_en' => $about['intro_en'],
            'default_topic' => 'kb-core',
            'index_note' => ['fa' => $kb['topics'][6]['index_note_fa'] ?? '', 'en' => $kb['topics'][6]['index_note_en'] ?? ''],
            'draft_label' => ['fa' => 'تعریف تخصصی', 'en' => 'Technical definition'],
            'reading_label' => ['fa' => $kb['topics'][0]['reading_label_fa'] ?? 'مفاهیم مرتبط با این پژوهش', 'en' => $kb['topics'][0]['reading_label_en'] ?? 'Concepts covered in this research'],
            'references_label' => ['fa' => $kb['topics'][0]['references_label_fa'] ?? 'منابع مطالعه', 'en' => $kb['topics'][0]['references_label_en'] ?? 'Further reading'],
        ] as $name => $value) {
            Database::exec('INSERT INTO settings (grp, name, value) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE value = VALUES(value)', ['knowledge', (string) $name, self::enc($value)]);
        }
        foreach ($kb['topics'] as $t) {
            Database::insert('kb_topics', [
                'id' => $t['id'], 'sort' => $t['sort'], 'enabled' => 1, 'data_title' => $t['data_title'],
                'title_fa' => $t['title_fa'], 'title_en' => $t['title_en'], 'article_fa' => $t['article_fa'], 'article_en' => $t['article_en'],
                'reading_label_fa' => $t['reading_label_fa'], 'reading_label_en' => $t['reading_label_en'],
                'references_label_fa' => $t['references_label_fa'], 'references_label_en' => $t['references_label_en'],
                'index_note_fa' => $t['index_note_fa'], 'index_note_en' => $t['index_note_en'], 'updated_at' => now(),
            ]);
            foreach ($t['reading'] as $i => $r) {
                Database::insert('kb_reading', ['topic_id' => $t['id'], 'target' => $r['target'], 'fa' => $r['fa'], 'en' => $r['en'], 'sort' => $i]);
            }
            foreach ($t['references'] as $i => $r) {
                Database::insert('kb_references', ['topic_id' => $t['id'], 'url' => $r['url'], 'fa' => $r['fa'], 'en' => $r['en'], 'sort' => $i]);
            }
            foreach ($t['terms'] as $tm) {
                Database::insert('kb_terms', [
                    'id' => $tm['id'], 'topic_id' => $t['id'], 'sort' => $tm['sort'], 'enabled' => 1,
                    'title_fa' => $tm['title_fa'], 'title_en' => $tm['title_en'], 'draft_fa' => $tm['draft_fa'], 'draft_en' => $tm['draft_en'],
                    'related' => implode(' ', $tm['related']), 'updated_at' => now(),
                ]);
            }
        }
    }

    /** Interface strings (JS-internal labels, status messages) that are not part of any content field. */
    private static function seedTranslations(): void
    {
        if (!self::isEmpty('translations')) {
            return;
        }
        $dir = dirname(__DIR__, 2) . '/database/seed/';
        $pairs = json_decode((string) file_get_contents($dir . 'original-lookup.json'), true)['pairs'];
        $overrides = json_decode((string) file_get_contents($dir . 'original-overrides.json'), true);
        $skip = ['اطلاعات فرم بررسی شد. این پیش‌نمایش به سرور متصل نیست و درخواست ارسال نشده است.', 'Demo form; no information is transmitted or stored.', 'Preview only; no inquiry or data is sent.'];
        $i = 0;
        // Content fields are registered as "overrides" at render time, so keeping the prototype's complete
        // interface table here is harmless and guarantees the verbatim JavaScript keeps working in both languages.
        foreach ($pairs as [$fa, $en]) {
            if (in_array($fa, $skip, true) || in_array($en, $skip, true)) {
                continue;
            }
            Database::insert('translations', ['fa' => $fa, 'en' => $en, 'is_override' => 0, 'sort' => $i++]);
        }
        foreach ($overrides as [$key, $fa, $en]) {
            if (in_array($key, $skip, true)) {
                continue;
            }
            Database::insert('translations', ['fa' => $fa, 'en' => $en, 'is_override' => 1, 'note' => $key, 'sort' => $i++]);
        }
    }

    /** Register the shipped images in the media library. */
    private static function seedMedia(): void
    {
        if (!self::isEmpty('media')) {
            return;
        }
        $it = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator(PUBLIC_PATH . '/media/seed', \FilesystemIterator::SKIP_DOTS));
        $files = [];
        foreach ($it as $f) {
            $files[] = $f->getPathname();
        }
        sort($files);
        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        foreach ($files as $abs) {
            $rel = '/media/seed/' . str_replace('\\', '/', substr($abs, strlen(PUBLIC_PATH . '/media/seed/')));
            $mime = (string) $finfo->file($abs);
            $info = @getimagesize($abs);
            Database::insert('media', ['path' => $rel, 'filename' => basename($abs), 'mime' => $mime, 'size' => filesize($abs), 'width' => $info ? $info[0] : null, 'height' => $info ? $info[1] : null, 'title' => basename($abs), 'created_at' => now()]);
        }
        Database::insert('media', ['path' => '/media/film/brand-film.mp4', 'filename' => 'brand-film.mp4', 'mime' => 'video/mp4', 'size' => filesize(PUBLIC_PATH . '/media/film/brand-film.mp4'), 'width' => null, 'height' => null, 'title' => 'فیلم برند', 'created_at' => now()]);
    }
}

/* Helper functions used inside database/seed/content.php (which declares the same namespace).
   Note: they must be namespaced — a global H() would collide with the global h() HTML escaper. */
function T(string $raw): array { return Seeder::T($raw); }
function H(string $rawHtml): array { return Seeder::H($rawHtml); }
function B(string $fa, string $en): array { return Seeder::B($fa, $en); }
function S(mixed $v): mixed { return $v; }
