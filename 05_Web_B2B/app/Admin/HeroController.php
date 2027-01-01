<?php
declare(strict_types=1);

namespace App\Admin;

use App\Core\Database;
use App\Core\HttpException;
use App\Core\Router;
use App\Core\Upload;
use App\Site\SiteData;

/** Hero collage: worlds → scenes → pieces, plus the art library used by the pieces. */
final class HeroController extends Controller
{
    protected string $perm = 'hero';
    protected string $title = 'هیرو و کلاژ';
    protected string $nav = 'hero';

    public const BG = ['' => 'بدون پس‌زمینه میراث', 'map' => 'نقشه (map)', 'tea-bird' => 'چای و پرنده (tea-bird)', 'rumi' => 'خوشنویسی (rumi)'];
    public const LAYERS = [0 => 'لایه اصلی', 1 => 'لایه دوم (چیدمان جایگزین با لبه)'];

    public function routes(Router $router): void
    {
        $router->get('/hero', fn () => $this->index());
        $router->post('/hero/reorder', fn () => $this->reorderWorlds());
        $router->post('/hero/families', fn () => $this->saveFamilies());
        $router->get('/hero/art', fn () => $this->art());
        $router->post('/hero/art', fn () => $this->artAdd());
        $router->post('/hero/art/{id:\d+}', fn (array $p) => $this->artReplace((int) $p['id']));
        $router->post('/hero/art/{id:\d+}/delete', fn (array $p) => $this->artDelete((int) $p['id']));
        $router->get('/hero/worlds/new', fn () => $this->worldForm(null));
        $router->post('/hero/worlds', fn () => $this->worldSave(null));
        $router->get('/hero/worlds/{id:\d+}', fn (array $p) => $this->worldForm((int) $p['id']));
        $router->post('/hero/worlds/{id:\d+}', fn (array $p) => $this->worldSave((int) $p['id']));
        $router->post('/hero/worlds/{id:\d+}/delete', fn (array $p) => $this->worldDelete((int) $p['id']));
        $router->post('/hero/scenes/reorder', fn () => $this->reorderScenes());
        $router->get('/hero/worlds/{id:\d+}/scenes/new', fn (array $p) => $this->sceneForm(null, (int) $p['id']));
        $router->get('/hero/scenes/new', fn () => $this->sceneForm(null, null));
        $router->post('/hero/scenes', fn () => $this->sceneSave(null));
        $router->get('/hero/scenes/{id:\d+}', fn (array $p) => $this->sceneForm((int) $p['id'], null));
        $router->post('/hero/scenes/{id:\d+}', fn (array $p) => $this->sceneSave((int) $p['id']));
        $router->post('/hero/scenes/{id:\d+}/delete', fn (array $p) => $this->sceneDelete((int) $p['id']));
    }

    /* ------------------------------------------------------------------ overview */

    private function index(): void
    {
        $this->protect();
        $worlds = Database::fetchAll('SELECT w.*, (SELECT COUNT(*) FROM collage_scenes s WHERE s.world_id = w.id) AS scenes FROM collage_worlds w ORDER BY w.sort, w.id');
        $scenes = [];
        foreach (Database::fetchAll('SELECT s.*, (SELECT COUNT(*) FROM collage_pieces p WHERE p.scene_id = s.id) AS pieces FROM collage_scenes s ORDER BY s.sort, s.id') as $s) {
            $scenes[(int) $s['world_id']][] = $s;
        }
        $index = Database::fetchAll('SELECT s.id, s.arrangement_en, s.arrangement_fa, w.name_fa AS world FROM collage_scenes s JOIN collage_worlds w ON w.id = s.world_id WHERE s.enabled = 1 AND w.enabled = 1 ORDER BY w.sort, w.id, s.sort, s.id');
        $this->render('hero/index', [
            'worlds' => $worlds, 'scenes' => $scenes, 'layers' => self::LAYERS,
            'families' => SiteData::familyIndices($this->families(), array_map('intval', array_column($index, 'id'))), 'artCount' => (int) Database::value('SELECT COUNT(*) FROM collage_art'),
            'index' => $index,
        ]);
    }

    private function reorderWorlds(): void
    {
        $this->protect('edit');
        $this->pinFamilies();
        $this->sortRows('collage_worlds');
        $this->bump();
        $this->audit('reorder', 'collage_world');
        $this->redirect(admin_url('hero'), 'ترتیب دنیاها ذخیره شد.');
    }

    private function reorderScenes(): void
    {
        $this->protect('edit');
        $this->pinFamilies();
        $n = $this->sortRows('collage_scenes');
        $this->bump();
        $this->audit('reorder', 'collage_scene');
        $this->redirect(admin_url('hero'), 'ترتیب صحنه‌ها ذخیره شد (' . fa_num($n) . ' صحنه).');
    }

    /** The scenes the collage shows (enabled scene in an enabled world), in the order the site numbers them. */
    private function sceneIndexIds(): array
    {
        return array_map('intval', array_column(Database::fetchAll('SELECT s.id FROM collage_scenes s JOIN collage_worlds w ON w.id = s.world_id WHERE s.enabled = 1 AND w.enabled = 1 ORDER BY w.sort, w.id, s.sort, s.id'), 'id'));
    }

    /** Piece families (hero.families): scenes whose pieces swap into each other in the "replace" animation. Stored as ["ids" => [[scene id, …], …]]; an older value is a plain list of scene numbers. */
    private function families(): array
    {
        $raw = Database::value('SELECT value FROM settings WHERE grp = ? AND name = ?', ['hero', 'families']);
        $f = is_string($raw) ? json_decode($raw, true) : $raw;
        return is_array($f) ? $f : [];
    }

    /**
     * Before the collage changes shape (a scene or world disabled, deleted, moved) a family list that still names scenes by
     * number is converted to scene ids with the numbering that is valid right now; from then on nothing can move it onto other scenes.
     */
    private function pinFamilies(): void
    {
        $f = $this->families();
        if (array_key_exists('ids', $f)) {
            return;
        }
        $ids = $this->sceneIndexIds();
        $groups = [];
        foreach ($f as $g) {
            if (!is_array($g)) {
                continue;
            }
            $group = [];
            foreach ($g as $i) {
                if (isset($ids[(int) $i])) {
                    $group[] = $ids[(int) $i];
                }
            }
            if ($group) {
                $groups[] = $group;
            }
        }
        $this->storeFamilies($groups);
    }

    private function storeFamilies(array $groups): void
    {
        Database::exec('INSERT INTO settings (grp, name, value) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE value = VALUES(value)', ['hero', 'families', json_encode(['ids' => $groups], JSON_UNESCAPED_UNICODE)]);
    }

    private function saveFamilies(): void
    {
        $this->protect('edit');
        $text = $this->str('families');
        $f = json_decode($text, true);
        $ok = is_array($f) && array_is_list($f);
        $ids = $this->sceneIndexIds();
        $count = count($ids);
        if ($ok) {
            foreach ($f as $group) {
                if (!is_array($group) || !array_is_list($group)) {
                    $ok = false;
                    break;
                }
                foreach ($group as $i) {
                    if (!is_int($i) && !(is_string($i) && ctype_digit($i)) || $i < 0 || $i >= $count) {
                        $ok = false;
                        break 2;
                    }
                }
            }
        }
        if (!$ok) {
            $this->back('قالب «خانواده‌ها» نامعتبر است. یک فهرست از فهرست‌های شماره صحنه وارد کنید؛ مثال [[0,4],[1,3]] (شماره‌ها از ۰ و کمتر از تعداد صحنه‌های فعال: ' . fa_num($count) . ').', [], $this->body());
        }
        // stored by scene id: the numbers only name the scenes here, so a disabled or moved scene never takes another one's place
        $this->storeFamilies(array_map(static fn ($g) => array_map(static fn ($i) => $ids[(int) $i], $g), $f));
        $this->audit('update', 'setting', 'hero.families');
        $this->bump();
        $this->redirect(admin_url('hero'), 'خانواده‌های کلاژ ذخیره شد.');
    }

    /* ------------------------------------------------------------------ worlds */

    private function worldForm(?int $id): void
    {
        $this->protect();
        $row = $id ? Database::fetch('SELECT * FROM collage_worlds WHERE id = ?', [$id]) : null;
        if ($id && !$row) {
            HttpException::abort(404, 'دنیا پیدا نشد.');
        }
        $this->title = $row ? 'ویرایش دنیای کلاژ: ' . (string) ($row['name_fa'] ?: $row['name_en']) : 'دنیای جدید';
        $this->render('hero/world', ['row' => $row]);
    }

    private function worldSave(?int $id): void
    {
        $this->protect('edit');
        [$ok, $d, $errors] = $this->validate($this->req->body, ['name_fa' => 'required|max:200', 'name_en' => 'nullable|max:200', 'name_es' => 'nullable|max:200'], ['name_fa' => 'نام (فارسی)', 'name_en' => 'نام (انگلیسی)', 'name_es' => 'نام (اسپانیایی)']);
        if (!$ok) {
            $this->back('لطفاً خطاهای فرم را برطرف کنید.', $errors, $this->body());
        }
        $accent = preg_match('/^#[0-9a-fA-F]{3,8}$/', (string) $this->req->input('accent', '')) ? (string) $this->req->input('accent') : null;
        // collage_worlds.heritage is not written here any more: nothing on the site reads it, each scene carries its own flag
        $data = [
            'name_fa' => $d['name_fa'], 'name_en' => $this->str('name_en') ?: null, 'name_es' => $this->str('name_es') ?: null, 'name' => mb_substr($d['name_fa'], 0, 200),
            'aria_fa' => mb_substr($this->str('aria_fa'), 0, 300) ?: null, 'aria_en' => mb_substr($this->str('aria_en'), 0, 300) ?: null, 'aria_es' => mb_substr($this->str('aria_es'), 0, 300) ?: null,
            'accent' => $accent, 'enabled' => $this->bool('enabled'),
            'thumb' => $this->imageField('thumb', 'thumb_file'), 'scene_image' => $this->imageField('scene_image', 'scene_file'),
        ];
        $this->pinFamilies(); // enabling or disabling the world moves the scene numbers
        if ($id) {
            Database::update('collage_worlds', $data, 'id = ?', [$id]);
            $action = 'update';
        } else {
            $data['sort'] = (int) Database::value('SELECT COALESCE(MAX(sort), 0) + 1 FROM collage_worlds');
            $id = Database::insert('collage_worlds', $data);
            $action = 'create';
        }
        $this->audit($action, 'collage_world', (string) $id, ['name' => $data['name_fa']]);
        $this->bump();
        $this->redirect(admin_url('hero/worlds/' . $id), $action === 'create' ? 'دنیای جدید ساخته شد. حالا صحنه‌های آن را اضافه کنید.' : 'دنیا ذخیره شد.');
    }

    private function worldDelete(int $id): void
    {
        $this->protect('edit');
        $row = Database::fetch('SELECT * FROM collage_worlds WHERE id = ?', [$id]);
        if (!$row) {
            HttpException::abort(404, 'دنیا پیدا نشد.');
        }
        $this->pinFamilies(); // the scene numbers close the gap left by its scenes
        Database::delete('collage_worlds', 'id = ?', [$id]); // scenes and pieces cascade
        $this->audit('delete', 'collage_world', (string) $id, ['name' => $row['name_fa']]);
        $this->bump();
        $this->redirect(admin_url('hero'), 'دنیا همراه با صحنه‌های آن حذف شد.');
    }

    /* ------------------------------------------------------------------ scenes */

    private function sceneForm(?int $id, ?int $worldId): void
    {
        $this->protect();
        $row = $id ? Database::fetch('SELECT * FROM collage_scenes WHERE id = ?', [$id]) : null;
        if ($id && !$row) {
            HttpException::abort(404, 'صحنه پیدا نشد.');
        }
        $worlds = Database::fetchAll('SELECT id, name_fa, name_en FROM collage_worlds ORDER BY sort, id');
        if (!$worlds) {
            \App\Core\Session::flash('error', 'ابتدا یک دنیا بسازید، سپس صحنه اضافه کنید.');
            redirect(admin_url('hero/worlds/new'));
        }
        $art = Database::fetchAll('SELECT id, file, ratio FROM collage_art ORDER BY id');
        $pieces = $id ? Database::fetchAll('SELECT * FROM collage_pieces WHERE scene_id = ? ORDER BY slot, id', [$id]) : [];
        $this->title = $row ? 'ویرایش صحنه کلاژ: ' . (string) ($row['arrangement_fa'] ?: $row['arrangement_en']) : 'صحنه جدید';
        $this->render('hero/scene', [
            'row' => $row, 'pieces' => $pieces, 'art' => $art, 'worlds' => $worlds, 'worldId' => $worldId, 'bg' => self::BG, 'layers' => self::LAYERS,
            'nextCategory' => (int) Database::value('SELECT COALESCE(MAX(category), -1) + 1 FROM collage_scenes WHERE world_id = ?', [$row ? $row['world_id'] : $worldId]) ,
        ]);
    }

    private function sceneSave(?int $id): void
    {
        $this->protect('edit');
        $worldId = (int) $this->int('world_id');
        $world = Database::fetch('SELECT id FROM collage_worlds WHERE id = ?', [$worldId]);
        if (!$world) {
            $this->back('دنیای انتخاب‌شده معتبر نیست.');
        }
        // several paths, separated by commas; the column holds 500 characters and a cut-off path would be a broken image, so the list is refused instead
        $sceneImage = implode(',', array_filter(array_map('trim', explode(',', (string) $this->req->input('scene_image', ''))), static fn (string $p) => $p !== ''));
        if (mb_strlen($sceneImage) > 500) {
            $this->back('فهرست «تصویر پس‌زمینه اختصاصی صحنه» خیلی طولانی است (حداکثر ۵۰۰ نویسه، حدود ۱۰ تصویر). چند تصویر را از فیلد حذف کنید و دوباره ذخیره کنید.', [], $this->body());
        }
        $data = [
            'world_id' => $worldId, 'sort' => $id ? (int) Database::value('SELECT sort FROM collage_scenes WHERE id = ?', [$id]) : (int) Database::value('SELECT COALESCE(MAX(sort), 0) + 1 FROM collage_scenes'),
            'category' => max(0, $this->int('category')), 'layer' => $this->int('layer') === 1 ? 1 : 0,
            'arrangement_en' => mb_substr($this->str('arrangement_en'), 0, 200) ?: null, 'arrangement_fa' => mb_substr($this->str('arrangement_fa'), 0, 200) ?: null,
            'arrangement_es' => mb_substr($this->str('arrangement_es'), 0, 200) ?: null,
            'heritage' => $this->bool('heritage'), 'bg' => array_key_exists($this->str('bg'), self::BG) ? ($this->str('bg') ?: null) : null,
            'scene_image' => $sceneImage ?: null,
            'color' => preg_match('/^#[0-9a-fA-F]{3,8}$/', (string) $this->req->input('color', '')) ? (string) $this->req->input('color') : null,
            'has_edge' => $this->bool('has_edge'), 'enabled' => $this->bool('enabled'),
        ];
        // pieces: replace as a whole, slot = row order
        $artIds = array_map('intval', array_column(Database::fetchAll('SELECT id FROM collage_art'), 'id'));
        $pieces = [];
        $noArt = 0;
        $tooMany = 0;
        foreach ((array) ($this->req->input('pieces', []) ?: []) as $i => $p) {
            if (!is_array($p) || !in_array((int) ($p['art_id'] ?? 0), $artIds, true)) {
                $noArt++;
                continue;
            }
            if (count($pieces) >= 9) {
                $tooMany++; // the collage stage has nine card slots
                continue;
            }
            $num = static fn (string $k, float $d): string => number_format(max(-100.0, min(100.0, (float) ($p[$k] ?? $d))), 2, '.', '');
            $pieces[] = ['slot' => count($pieces), 'art_id' => (int) $p['art_id'], 'x' => $num('x', 50), 'y' => $num('y', 50), 'rot' => number_format(max(-180.0, min(180.0, (float) ($p['rot'] ?? 0))), 2, '.', ''), 'mx' => $num('mx', 50), 'my' => $num('my', 50)];
        }
        if (!$pieces) {
            $this->back($noArt ? 'هر قطعه به یک تصویر از کتابخانه هنر نیاز دارد. برای هر قطعه یک هنر انتخاب کنید یا قطعه‌های بدون هنر را حذف کنید.' : 'هر صحنه حداقل به یک قطعه هنر نیاز دارد. یک قطعه اضافه کنید و هنر آن را انتخاب کنید.', [], $this->body());
        }
        // nothing is saved with rows left out: the form is sent back saying what has to go
        if ($noArt || $tooMany) {
            $this->back(trim(($noArt ? fa_num($noArt) . ' قطعه هنر (تصویر) انتخاب‌شده ندارد. ' : '') . ($tooMany ? 'مرحله کلاژ ۹ جا دارد؛ ' . fa_num($tooMany) . ' قطعهٔ اضافه ذخیره نمی‌شود. ' : '') . 'قطعه‌های اضافه یا بدون هنر را حذف کنید و دوباره ذخیره کنید.'), [], $this->body());
        }
        $this->pinFamilies(); // enabling or disabling the scene moves the scene numbers after it
        Database::transaction(static function () use ($id, &$data, $pieces): void {
            if ($id) {
                Database::update('collage_scenes', $data, 'id = ?', [$id]);
                Database::delete('collage_pieces', 'scene_id = ?', [$id]);
                $sid = $id;
            } else {
                $sid = Database::insert('collage_scenes', $data);
            }
            foreach ($pieces as $p) {
                $p['scene_id'] = $sid;
                Database::insert('collage_pieces', $p);
            }
            $data['id'] = $sid;
        });
        $sid = (int) $data['id'];
        $this->audit($id ? 'update' : 'create', 'collage_scene', (string) $sid, ['pieces' => count($pieces)]);
        $this->bump();
        $this->redirect(admin_url('hero/scenes/' . $sid), $id ? 'صحنه ذخیره شد.' : 'صحنه جدید ساخته شد.');
    }

    private function sceneDelete(int $id): void
    {
        $this->protect('edit');
        $row = Database::fetch('SELECT * FROM collage_scenes WHERE id = ?', [$id]);
        if (!$row) {
            HttpException::abort(404, 'صحنه پیدا نشد.');
        }
        $this->pinFamilies(); // the scene numbers close the gap it leaves
        Database::delete('collage_scenes', 'id = ?', [$id]);
        $this->audit('delete', 'collage_scene', (string) $id);
        $this->bump();
        $this->redirect(admin_url('hero'), 'صحنه حذف شد.');
    }

    /* ------------------------------------------------------------------ art library */

    private function art(): void
    {
        $this->protect();
        $art = Database::fetchAll('SELECT a.*, (SELECT COUNT(*) FROM collage_pieces p WHERE p.art_id = a.id) AS uses FROM collage_art a ORDER BY a.id');
        $this->title = 'کتابخانه هنر کلاژ';
        $this->render('hero/art', ['art' => $art, 'nextId' => ((int) Database::value('SELECT COALESCE(MAX(id), 0) FROM collage_art')) + 1]);
    }

    /** Add one or more images; the id is assigned automatically and the aspect ratio is read from the file. */
    private function artAdd(): void
    {
        $this->protect('edit');
        $n = 0;
        $errors = [];
        $f = $this->req->files['files'] ?? null;
        $list = $f && isset($f['name']) && is_array($f['name']) ? array_map(static fn ($i) => ['name' => $f['name'][$i], 'tmp_name' => $f['tmp_name'][$i], 'error' => $f['error'][$i], 'size' => $f['size'][$i], 'type' => $f['type'][$i]], array_keys($f['name'])) : [];
        foreach ($list as $file) {
            if ((int) $file['error'] === UPLOAD_ERR_NO_FILE) {
                continue;
            }
            try {
                $saved = Upload::save($file, 'image');
            } catch (\InvalidArgumentException $e) {
                $errors[] = $file['name'] . ': ' . $e->getMessage();
                continue;
            }
            Upload::register($saved['path'], $saved['mime'], (int) $saved['size'], $saved['width'], $saved['height'], $saved['name']);
            // collage_art has no AUTO_INCREMENT: the id is MAX(id)+1, taken under a row lock so two simultaneous uploads cannot take the same id
            $id = 0;
            Database::transaction(static function () use (&$id, $saved): void {
                $id = (int) Database::value('SELECT COALESCE(MAX(id), 0) + 1 FROM collage_art FOR UPDATE');
                Database::insert('collage_art', ['id' => $id, 'file' => $saved['path'], 'ratio' => self::ratio($saved['width'], $saved['height']), 'created_at' => now()]);
            });
            $this->audit('create', 'collage_art', (string) $id, ['file' => $saved['path']]);
            $n++;
        }
        if ($n) {
            $this->bump();
        }
        $this->redirect(admin_url('hero/art'), $n ? fa_num($n) . ' تصویر به کتابخانه هنر اضافه شد.' : null, $errors ? implode(' | ', $errors) : null);
    }

    /** Replace the image of one art item (new upload or a path from the media library). */
    private function artReplace(int $id): void
    {
        $this->protect('edit');
        $row = Database::fetch('SELECT * FROM collage_art WHERE id = ?', [$id]);
        if (!$row) {
            HttpException::abort(404, 'هنر پیدا نشد.');
        }
        $data = [];
        try {
            $saved = $this->upload('file', 'image');
        } catch (HttpException $e) {
            $this->back($e->getMessage());
        }
        if ($saved !== '') {
            $data['file'] = $saved;
            $m = Database::fetch('SELECT width, height FROM media WHERE path = ?', [$saved]);
            $data['ratio'] = self::ratio($m ? (int) $m['width'] : null, $m ? (int) $m['height'] : null);
        } else {
            $path = trim((string) $this->req->input('path', ''));
            $m = $path !== '' ? Database::fetch('SELECT * FROM media WHERE path = ? AND mime LIKE "image/%"', [$path]) : null;
            if ($m) {
                $data = ['file' => $path, 'ratio' => self::ratio((int) $m['width'], (int) $m['height'])];
            } elseif ($path !== '' && $path !== $row['file']) {
                $this->back('تصویر انتخاب‌شده در کتابخانه رسانه پیدا نشد.');
            }
        }
        if ($data) {
            Database::update('collage_art', $data, 'id = ?', [$id]);
            $this->audit('update', 'collage_art', (string) $id, $data);
            $this->bump();
        }
        $this->redirect(admin_url('hero/art'), $data ? 'تصویر هنر جایگزین شد.' : null, $data ? null : 'تغییری اعمال نشد؛ فایل یا مسیری انتخاب نشده است.');
    }

    private function artDelete(int $id): void
    {
        $this->protect('edit');
        $row = Database::fetch('SELECT * FROM collage_art WHERE id = ?', [$id]);
        if (!$row) {
            HttpException::abort(404, 'هنر پیدا نشد.');
        }
        $uses = (int) Database::value('SELECT COUNT(*) FROM collage_pieces WHERE art_id = ?', [$id]);
        if ($uses) {
            $this->back('این هنر در ' . fa_num($uses) . ' قطعه استفاده شده است. ابتدا آن قطعه‌ها را ویرایش کنید یا هنر دیگری برایشان انتخاب کنید.');
        }
        Database::delete('collage_art', 'id = ?', [$id]);
        $this->audit('delete', 'collage_art', (string) $id, ['file' => $row['file']]);
        $this->bump();
        $this->redirect(admin_url('hero/art'), 'هنر حذف شد.');
    }

    /* ------------------------------------------------------------------ helpers */

    /** width / height as a 5-decimal ratio, falling back to 2:3. */
    public static function ratio(?int $w, ?int $h): string
    {
        return ($w && $h) ? number_format($w / $h, 5, '.', '') : '0.66667';
    }

    /** A media path field that also accepts a freshly uploaded file: upload wins, else the typed/picked path, else empty. */
    private function imageField(string $key, string $fileField): ?string
    {
        try {
            $saved = $this->upload($fileField, 'image');
        } catch (HttpException $e) {
            $this->back($e->getMessage());
        }
        $path = $saved !== '' ? $saved : trim((string) $this->req->input($key, ''));
        return $path === '' ? null : mb_substr(preg_replace('/\s*,\s*/', ',', $path), 0, 500);
    }
}
