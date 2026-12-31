<?php
declare(strict_types=1);

namespace App\Admin;

use App\Core\Database;
use App\Core\HttpException;
use App\Core\Router;

final class ServicesController extends Controller
{
    protected string $perm = 'services';
    protected string $title = 'خدمات و قابلیت‌ها';
    protected string $nav = 'services';

    public function routes(Router $router): void
    {
        $router->get('/services', fn () => $this->index());
        $router->post('/services/reorder', fn () => $this->reorder());
        $router->get('/services/new', fn () => $this->form(null));
        $router->post('/services', fn () => $this->save(null));
        $router->get('/services/{id}', fn (array $p) => $this->form((int) $p['id']));
        $router->post('/services/{id}', fn (array $p) => $this->save((int) $p['id']));
        $router->post('/services/{id}/delete', fn (array $p) => $this->delete((int) $p['id']));
    }

    private function index(): void
    {
        $this->protect();
        $this->render('services/index', ['rows' => Database::fetchAll('SELECT * FROM services ORDER BY sort, id')]);
    }

    private function reorder(): void
    {
        $this->protect('edit');
        $this->sortRows('services');
        $this->bump();
        $this->audit('reorder', 'service');
        $this->redirect(admin_url('services'), 'ترتیب خدمات ذخیره شد.');
    }

    private function form(?int $id): void
    {
        $this->protect();
        $row = $id ? Database::fetch('SELECT * FROM services WHERE id = ?', [$id]) : null;
        if ($id && !$row) {
            HttpException::abort(404, 'خدمت پیدا نشد.');
        }
        if ($row) {
            $row['fa_text'] = implode("\n", (array) (json_decode((string) $row['fa_text'], true) ?: []));
            $row['en_text'] = implode("\n", (array) (json_decode((string) $row['en_text'], true) ?: []));
            $row['es_text'] = implode("\n", (array) (json_decode((string) ($row['es_text'] ?? ''), true) ?: []));
            $row['tags'] = Database::fetchAll('SELECT * FROM service_tags WHERE service_id = ? ORDER BY sort, id', [$id]);
        }
        $this->title = $row ? 'ویرایش خدمت: ' . str_limit(strip_tags((string) ($row['title_fa'] ?: ($row['title_en'] ?: $row['title_es']))), 40) : 'خدمت جدید';
        $this->render('services/form', ['row' => $row, 'tags' => $row['tags'] ?? []]);
    }

    /** One paragraph per line → JSON array. */
    private function paragraphs(string $text): array
    {
        $out = [];
        foreach (preg_split('/\r\n|\n|\r/', $text) ?: [] as $line) {
            $line = trim($line);
            if ($line !== '') {
                $out[] = $line;
            }
        }
        return $out;
    }

    private function save(?int $id): void
    {
        $this->protect('edit');
        [$ok, $d, $errors] = $this->validate($this->req->body, ['title_en' => 'required|max:200', 'title_fa' => 'nullable|max:200', 'title_es' => 'nullable|max:200', 'desc_en' => 'nullable|max:500', 'desc_fa' => 'nullable|max:500', 'desc_es' => 'nullable|max:500', 'source_url' => 'nullable|url|max:500', 'source_name' => 'nullable|max:120', 'service' => 'nullable|regex:[a-zA-Z0-9_-]+'], ['title_en' => 'عنوان (انگلیسی)', 'title_fa' => 'عنوان (فارسی)', 'title_es' => 'عنوان (اسپانیایی)', 'desc_en' => 'توضیح (انگلیسی)', 'desc_fa' => 'توضیح (فارسی)', 'desc_es' => 'توضیح (اسپانیایی)', 'source_url' => 'نشانی منبع', 'source_name' => 'نام منبع', 'service' => 'کلید خدمت']);
        if (!$ok) {
            $this->back('لطفاً خطاهای فرم را برطرف کنید.', $errors, $this->body());
        }
        $data = [
            'title_en' => $d['title_en'], 'title_fa' => $d['title_fa'] ?: null, 'title_es' => $d['title_es'] ?: null, 'desc_en' => $d['desc_en'] ?: null, 'desc_fa' => $d['desc_fa'] ?: null, 'desc_es' => $d['desc_es'] ?: null,
            'alt_en' => mb_substr(trim((string) $this->req->input('alt_en', '')), 0, 300) ?: null,
            'alt_fa' => mb_substr(trim((string) $this->req->input('alt_fa', '')), 0, 300) ?: null,
            'alt_es' => mb_substr(trim((string) $this->req->input('alt_es', '')), 0, 300) ?: null,
            'fa_text' => json_encode($this->paragraphs($this->req->string('fa_text')), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            'en_text' => json_encode($this->paragraphs($this->req->string('en_text')), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            'es_text' => json_encode($this->paragraphs($this->req->string('es_text')), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            'source_url' => $d['source_url'] ?: null, 'source_name' => $d['source_name'] ?: null, 'service' => $d['service'] ?: null,
            'accent' => preg_match('/^#[0-9a-fA-F]{3,8}$/', (string) $this->req->input('accent', '')) ? (string) $this->req->input('accent') : null,
            'enabled' => $this->bool('enabled'), 'updated_at' => now(),
        ];
        // the picture is uploaded through the media library (admin.js) and posted as a path
        $cur = trim((string) $this->req->input('image', ''));
        $data['image'] = $cur === '' ? null : mb_substr($cur, 0, 500);
        $tags = [];
        foreach ((array) ($this->req->input('tags', []) ?: []) as $t) {
            // the form posts label[fa|en|es]
            $label = is_array($t['label'] ?? null) ? $t['label'] : $t;
            $fa = trim((string) ($label['fa'] ?? $label['label_fa'] ?? ''));
            $en = trim((string) ($label['en'] ?? $label['label_en'] ?? ''));
            $es = trim((string) ($label['es'] ?? $label['label_es'] ?? ''));
            if ($fa !== '' || $en !== '' || $es !== '') {
                $tags[] = ['label_fa' => mb_substr($fa, 0, 200) ?: null, 'label_en' => mb_substr($en, 0, 200) ?: null, 'label_es' => mb_substr($es, 0, 200) ?: null];
            }
        }
        // the service and its tags (replaced as a whole) are saved together or not at all
        Database::transaction(function () use (&$sid, &$action, $id, $data, $tags): void {
        if ($id) {
            Database::update('services', $data, 'id = ?', [$id]);
            $sid = $id;
            $action = 'update';
        } else {
            $data['sort'] = (int) Database::value('SELECT COALESCE(MAX(sort), 0) + 1 FROM services');
            $sid = Database::insert('services', $data);
            $action = 'create';
        }
        Database::delete('service_tags', 'service_id = ?', [$sid]);
        foreach ($tags as $i => $t) {
            Database::insert('service_tags', ['service_id' => $sid, 'label_fa' => $t['label_fa'], 'label_en' => $t['label_en'], 'label_es' => $t['label_es'], 'sort' => $i]);
        }
        });
        $this->audit($action, 'service', (string) $sid, ['title' => $data['title_en']]);
        $this->bump();
        $this->redirect(admin_url('services/' . $sid), $action === 'create' ? 'خدمت جدید ساخته شد.' : 'خدمت ذخیره شد.');
    }

    private function delete(int $id): void
    {
        $this->protect('edit');
        $row = Database::fetch('SELECT * FROM services WHERE id = ?', [$id]);
        if (!$row) {
            HttpException::abort(404);
        }
        Database::delete('services', 'id = ?', [$id]);
        $this->audit('delete', 'service', (string) $id, ['title' => $row['title_en']]);
        $this->bump();
        $this->redirect(admin_url('services'), 'خدمت حذف شد.');
    }
}
