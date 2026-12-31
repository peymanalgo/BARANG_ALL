<?php
declare(strict_types=1);

namespace App\Admin;

use App\Core\Database;
use App\Core\HttpException;
use App\Core\Router;

final class StoryController extends Controller
{
    protected string $perm = 'story';
    protected string $title = 'داستان ما';
    protected string $nav = 'story';

    public function routes(Router $router): void
    {
        $router->get('/story', fn () => $this->index());
        $router->post('/story/reorder', fn () => $this->reorder());
        $router->get('/story/new', fn () => $this->form(null));
        $router->post('/story', fn () => $this->save(null));
        $router->get('/story/{id}', fn (array $p) => $this->form((int) $p['id']));
        $router->post('/story/{id}', fn (array $p) => $this->save((int) $p['id']));
        $router->post('/story/{id}/delete', fn (array $p) => $this->delete((int) $p['id']));
    }

    private function index(): void
    {
        $this->protect();
        $this->render('story/index', ['rows' => Database::fetchAll('SELECT * FROM story_scenes ORDER BY sort, id')]);
    }

    private function reorder(): void
    {
        $this->protect('edit');
        $this->sortRows('story_scenes');
        $this->bump();
        $this->audit('reorder', 'story_scene');
        $this->redirect(admin_url('story'), 'ترتیب صحنه‌ها ذخیره شد.');
    }

    private function form(?int $id): void
    {
        $this->protect();
        $row = $id ? Database::fetch('SELECT * FROM story_scenes WHERE id = ?', [$id]) : null;
        if ($id && !$row) {
            HttpException::abort(404, 'صحنه پیدا نشد.');
        }
        $this->title = $row ? 'ویرایش صحنه داستان: ' . str_limit(strip_tags((string) $row['title_fa']), 40) : 'صحنه جدید';
        $this->render('story/form', ['row' => $row, 'values' => $row ? Database::fetchAll('SELECT * FROM story_values WHERE scene_id = ? ORDER BY sort, id', [$id]) : []]);
    }

    private function save(?int $id): void
    {
        $this->protect('edit');
        [$ok, $d, $errors] = $this->validate($this->req->body, ['index_fa' => 'required|max:40', 'title_fa' => 'nullable|max:500', 'title_en' => 'nullable|max:500', 'title_es' => 'nullable|max:500'], ['index_fa' => 'شماره صحنه', 'title_fa' => 'عنوان (فارسی)', 'title_en' => 'عنوان (انگلیسی)', 'title_es' => 'عنوان (اسپانیایی)']);
        if (!$ok) {
            $this->back('لطفاً خطاهای فرم را برطرف کنید.', $errors, $this->body());
        }
        $b = $this->req->body;
        $s = static fn (string $k, int $max = 1000): ?string => (mb_substr(trim((string) ($b[$k] ?? '')), 0, $max) ?: null);
        $data = [
            'index_fa' => $d['index_fa'], 'index_en' => $s('index_en', 60), 'index_es' => $s('index_es', 60), 'index_label_fa' => $s('index_label_fa', 60), 'index_label_en' => $s('index_label_en', 60), 'index_label_es' => $s('index_label_es', 60),
            'title_fa' => $this->html('title_fa', 'inline') ?: null, 'title_en' => $this->html('title_en', 'inline') ?: null, 'title_es' => $this->html('title_es', 'inline') ?: null,
            'en_line' => $s('en_line', 500), 'caption' => $s('caption'),
            'small_fa' => $this->html('small_fa', 'inline') ?: null, 'small_en' => $this->html('small_en', 'inline') ?: null, 'small_es' => $this->html('small_es', 'inline') ?: null,
            'intro_fa' => $this->html('intro_fa') ?: null, 'intro_en' => $this->html('intro_en') ?: null, 'intro_es' => $this->html('intro_es') ?: null,
            'plate_alt' => $s('plate_alt', 300), 'plate_label_fa' => $s('plate_label_fa', 300), 'plate_label_en' => $s('plate_label_en', 300), 'plate_label_es' => $s('plate_label_es', 300),
            'plate_caption' => $s('plate_caption', 300),
            'tab_fa' => $s('tab_fa', 100), 'tab_en' => $s('tab_en', 100), 'tab_es' => $s('tab_es', 100), 'concept' => $s('concept', 20), 'has_film_link' => $this->bool('has_film_link'),
            'enabled' => $this->bool('enabled'),
        ];
        // the picture is uploaded through the media library (admin.js) and posted as a path
        $cur = trim((string) $this->req->input('plate_image', ''));
        $data['plate_image'] = $cur === '' ? null : mb_substr($cur, 0, 500);
        // the scene and its value rows ("چرا برنگ", replaced as a whole) are saved together or not at all
        Database::transaction(function () use (&$sid, &$action, $id, $data): void {
        if ($id) {
            Database::update('story_scenes', $data, 'id = ?', [$id]);
            $sid = $id;
            $action = 'update';
        } else {
            $data['sort'] = (int) Database::value('SELECT COALESCE(MAX(sort), 0) + 1 FROM story_scenes');
            $sid = Database::insert('story_scenes', $data);
            $action = 'create';
        }
        Database::delete('story_values', 'scene_id = ?', [$sid]);
        $n = 0;
        foreach ((array) ($this->req->input('values', []) ?: []) as $v) {
            // the form posts name[fa|en|es] and desc[fa|en|es]
            $name = is_array($v['name'] ?? null) ? $v['name'] : $v;
            $desc = is_array($v['desc'] ?? null) ? $v['desc'] : $v;
            $fa = trim((string) ($name['fa'] ?? $name['name_fa'] ?? ''));
            $en = trim((string) ($name['en'] ?? $name['name_en'] ?? ''));
            $es = trim((string) ($name['es'] ?? $name['name_es'] ?? ''));
            if ($fa === '' && $en === '' && $es === '') {
                continue;
            }
            Database::insert('story_values', [
                'scene_id' => $sid, 'color' => preg_match('/^#[0-9a-fA-F]{3,8}$/', (string) ($v['color'] ?? '')) ? (string) $v['color'] : null,
                'name_fa' => mb_substr($fa, 0, 100), 'name_en' => mb_substr($en, 0, 100) ?: null, 'name_es' => mb_substr($es, 0, 100) ?: null,
                'desc_fa' => mb_substr(trim((string) ($desc['fa'] ?? $desc['desc_fa'] ?? '')), 0, 300) ?: null, 'desc_en' => mb_substr(trim((string) ($desc['en'] ?? $desc['desc_en'] ?? '')), 0, 300) ?: null, 'desc_es' => mb_substr(trim((string) ($desc['es'] ?? $desc['desc_es'] ?? '')), 0, 300) ?: null,
                'sort' => $n++,
            ]);
        }
        });
        $this->audit($action, 'story_scene', (string) $sid, ['title' => $data['title_fa']]);
        $this->bump();
        $this->redirect(admin_url('story/' . $sid), $action === 'create' ? 'صحنه جدید ساخته شد.' : 'صحنه ذخیره شد.');
    }

    private function delete(int $id): void
    {
        $this->protect('edit');
        $row = Database::fetch('SELECT * FROM story_scenes WHERE id = ?', [$id]);
        if (!$row) {
            HttpException::abort(404);
        }
        Database::delete('story_scenes', 'id = ?', [$id]);
        $this->audit('delete', 'story_scene', (string) $id, ['title' => $row['title_fa']]);
        $this->bump();
        $this->redirect(admin_url('story'), 'صحنه حذف شد.');
    }
}
