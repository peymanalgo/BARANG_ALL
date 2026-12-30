<?php
declare(strict_types=1);
/**
 * Development tool (inside the app container): collects every Persian/English source string of the seed content
 * into one JSON work file, so it can be chunked for translation.
 *
 *   MSYS_NO_PATHCONV=1 docker compose exec -T app php /var/www/html/tools/i18n/dump.php
 *
 * Output: storage/i18n-work/source.json — { "meta": {...}, "items": [ {id, fa, en, ctx?}, … ] }
 */
if (PHP_SAPI !== 'cli') {
    exit('CLI only');
}
require dirname(__DIR__, 2) . '/app/bootstrap.php';

use App\Install\Seeder;

$seedDir = dirname(__DIR__, 2) . '/database/seed/';
class_exists(Seeder::class); // loads the namespaced T()/H()/B() helpers that content.php uses
$content = (require $seedDir . 'content.php')();
$items = [];
$add = static function (string $id, ?string $fa, ?string $en, string $ctx = '') use (&$items): void {
    $items[] = ['id' => $id, 'fa' => trim((string) $fa), 'en' => trim((string) $en)] + ($ctx !== '' ? ['ctx' => $ctx] : []);
};
/** @return array{0:string,1:string} */
$bi = static fn (mixed $v): array => is_array($v) ? [(string) ($v['fa'] ?? ''), (string) ($v['en'] ?? '')] : [(string) $v, (string) $v];

/* ---- sections (chapter names) ---- */
foreach ($content['sections'] as $s) {
    $add('sections/' . $s['slug'] . '/chapter', $s['chapter_fa'], $s['chapter_en']);
    $add('sections/' . $s['slug'] . '/title', $s['title_fa'], $s['chapter_en']);
}

/* ---- settings ---- */
$plain = [];
foreach ($content['settings'] as $group => $fields) {
    foreach ($fields as $name => $value) {
        if (is_array($value) && isset($value['fa']) && !is_array($value['fa'])) {
            $add("settings/$group.$name", $value['fa'], $value['en'] ?? '');
        } elseif (is_scalar($value)) {
            $plain[$group . '.' . $name] = (string) $value;
        }
    }
}
// Fields that exist in one language only and get a Spanish sibling setting (same group, name + "_es" / given name).
$siblings = [
    'services.title_es_html' => ['title_fa', 'title_en_html', 'HTML'],
    'services.text_es' => ['text_fa', 'text_en', ''],
    'services.note_es' => ['note_fa', 'note_en', ''],
    'services.dialog_source_es' => ['dialog_source_fa', 'dialog_source_en', ''],
    'story.kicker_es' => ['', 'kicker_en', ''],
    'story.edition_es' => ['', 'edition', 'HTML'],
    'story.skip_sub_es' => ['', 'skip_sub', ''],
    'story.film_link_sub_es' => ['', 'film_link_sub', ''],
    'system.scroll_label_lat_es' => ['', 'scroll_label_lat', ''],
    'film.sub_es' => ['', 'sub', ''],
];
foreach ($siblings as $to => [$fromFa, $fromEn, $ctx]) {
    [$fa, $en] = $bi($content['settings'][explode('.', $to)[0]][$fromFa] ?? '');
    [$efa, $een] = $bi($content['settings'][explode('.', $to)[0]][$fromEn] ?? '');
    $add('settings/' . $to, $fromFa !== '' ? $fa : '', $fromFa !== '' ? ($en !== '' && $en !== $fa ? $en : $efa) : $een, 'new Spanish setting' . ($ctx !== '' ? ' — ' . $ctx : ''));
}
$add('settings/knowledge.location_aria', $plain['knowledge.location_aria'] ?? 'مسیر موضوعی', 'Subject path', 'aria label; new English + Spanish');

/* ---- story / process / routes ---- */
foreach ($content['story'] as $i => $sc) {
    $p = "story/$i";
    $add("$p/index_label", ...Seeder::T((string) $sc['index_en']));
    $add("$p/title", ...$bi($sc['title']));
    $add("$p/small", ...$bi($sc['small'] ?? ['fa' => '', 'en' => '']));
    $add("$p/intro", $sc['intro_fa'] ?? '', $sc['intro_en'] ?? '', 'HTML');
    $add("$p/plate_label", ...$bi($sc['plate_label']));
    $add("$p/tab", ...$bi($sc['tab']));
    $add("$p/line", '', (string) $sc['en_line'], 'English line under the title (HTML <br> allowed)');
    $add("$p/plate_caption", '', (string) $sc['plate_label_en'], 'Latin caption on the image plate');
    foreach ($sc['values'] as $k => $v) {
        $add("$p/values/$k/name", ...$bi($v['name']));
        $add("$p/values/$k/desc", ...$bi($v['desc']));
    }
}
foreach ($content['process'] as $p) {
    $add('process/' . $p['code'] . '/name', ...$bi($p['name']));
    $add('process/' . $p['code'] . '/desc', ...$bi($p['desc']));
}
foreach ($content['routes'] as $i => $r) {
    $add("routes/$i/label", ...$bi($r['label']));
    $add("routes/$i/title", ...$bi($r['title']));
    $add("routes/$i/desc", ...$bi($r['desc']));
    foreach ($r['buttons'] as $k => $b) {
        $add("routes/$i/buttons/$k", ...$bi($b['label']));
    }
}

/* ---- services ---- */
foreach ($content['services'] as $i => $s) {
    $p = 'services/' . $i; // by position: the service key is not unique
    $enText = (array) $s['en_text'];
    $add("$p/title", $s['title']['fa'], $s['title_en']);
    $add("$p/desc", ...$bi($s['desc']));
    $add("$p/alt", ...$bi($s['alt']));
    foreach ((array) $s['fa_text'] as $k => $line) {
        $add("$p/text/$k", (string) $line, (string) ($enText[$k] ?? ''), 'dialog paragraph');
    }
    foreach ($s['tags'] as $k => $t) {
        $add("$p/tags/$k", ...$bi($t));
    }
}

/* ---- menus / pages / forms ---- */
foreach ($content['menu_items'] as $menu => $list) {
    foreach ($list as $it) {
        $add("menus/$menu/" . Seeder::norm((string) $it['title']['fa']), ...$bi($it['title']));
    }
}
foreach ($content['pages'] as $pg) {
    $p = 'pages/' . $pg['slug'];
    $add("$p/title", ...$bi($pg['title']));
    $add("$p/body", $pg['body']['fa'], $pg['body']['en'], 'HTML');
}
foreach ($content['forms'] as $fm) {
    $p = 'forms/' . $fm['key'];
    $add("$p/title", ...$bi($fm['title']));
    $add("$p/button", ...$bi($fm['button']));
    $add("$p/note", ...$bi($fm['note']));
    foreach ($fm['fields'] as $f) {
        $add("$p/fields/" . $f['name'] . '/label', ...$bi($f['label']));
        if (!empty($f['placeholder'])) {
            $add("$p/fields/" . $f['name'] . '/placeholder', ...$bi($f['placeholder']));
        }
        foreach ($f['options'] ?? [] as $o) {
            $add("$p/fields/" . $f['name'] . '/options/' . $o['value'], ...$bi($o['label']));
        }
    }
}

/* ---- knowledge base ---- */
$kb = json_decode((string) file_get_contents($seedDir . 'knowledge.json'), true);
foreach ($kb['topics'] as $t) {
    $p = 'kb_topics/' . $t['id'];
    $add("$p/title", $t['title_fa'], $t['title_en'], 'HTML inline');
    $add("$p/article", $t['article_fa'], $t['article_en'], 'HTML with inline term links');
    $add("$p/reading_label", (string) $t['reading_label_fa'], (string) $t['reading_label_en']);
    $add("$p/references_label", (string) $t['references_label_fa'], (string) $t['references_label_en']);
    $add("$p/index_note", (string) $t['index_note_fa'], (string) $t['index_note_en']);
    foreach ($t['reading'] as $k => $r) {
        $add("$p/reading/$k", (string) $r['fa'], (string) $r['en']);
    }
    foreach ($t['references'] as $k => $r) {
        $add("$p/references/$k", (string) $r['fa'], (string) $r['en']);
    }
    foreach ($t['terms'] ?? [] as $tm) {
        $q = 'kb_terms/' . $tm['id'];
        $add("$q/title", (string) $tm['title_fa'], (string) $tm['title_en'], 'HTML inline');
        $add("$q/draft", (string) $tm['draft_fa'], (string) $tm['draft_en'], 'HTML with inline term links');
    }
}
$add('settings/knowledge.about_title', $kb['about']['title_fa'], $kb['about']['title_en']);
$add('settings/knowledge.about_intro_es', $kb['about']['intro_fa'], $kb['about']['intro_en'], 'HTML; new Spanish setting');
foreach (['draft_label' => ['تعریف تخصصی', 'Technical definition'], 'reading_label' => [$kb['topics'][0]['reading_label_fa'] ?? 'مفاهیم مرتبط با این پژوهش', $kb['topics'][0]['reading_label_en'] ?? 'Concepts covered in this research'],
    'references_label' => [$kb['topics'][0]['references_label_fa'] ?? 'منابع مطالعه', $kb['topics'][0]['references_label_en'] ?? 'Further reading'],
    'index_note' => [$kb['topics'][6]['index_note_fa'] ?? '', $kb['topics'][6]['index_note_en'] ?? '']] as $name => [$fa, $en]) {
    if (trim((string) $fa) !== '') {
        $add("settings/knowledge.$name", (string) $fa, (string) $en);
    }
}

/* ---- interface pairs (prototype lookup) ---- */
$lookup = json_decode((string) file_get_contents($seedDir . 'original-lookup.json'), true);
foreach ($lookup['pairs'] as $i => [$fa, $en]) {
    $add('translations/' . $i, (string) $fa, (string) $en, 'interface string');
}
foreach (json_decode((string) file_get_contents($seedDir . 'original-overrides.json'), true) as [$key, $fa, $en]) {
    $add('overrides/' . $key, (string) $fa, (string) $en, 'interface override');
}

$dir = STORAGE_PATH . '/i18n-work';
if (!is_dir($dir)) {
    mkdir($dir, 0775, true);
}
$fa = 0;
$enMissing = 0;
$ids = [];
foreach ($items as $it) {
    $fa += mb_strlen($it['fa']);
    if ($it['en'] === '' && $it['fa'] !== '') {
        $enMissing++;
    }
    if (isset($ids[$it['id']])) {
        fwrite(STDERR, "[i18n] duplicate id: {$it['id']}\n");
    }
    $ids[$it['id']] = true;
}
file_put_contents($dir . '/source.json', json_encode(['meta' => ['items' => count($items), 'fa_chars' => $fa, 'en_missing' => $enMissing], 'items' => $items], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
echo sprintf("[i18n] %d items, %d Persian chars, %d without English → storage/i18n-work/source.json\n", count($items), $fa, $enMissing);
