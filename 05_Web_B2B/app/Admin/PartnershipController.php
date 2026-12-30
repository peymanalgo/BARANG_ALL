<?php
declare(strict_types=1);

namespace App\Admin;

use App\Core\Database;
use App\Core\HttpException;
use App\Core\Router;

/** Partnership section: routes (columns) with their request buttons. Section texts live in settings → partnership. */
final class PartnershipController extends Controller
{
    protected string $perm = 'partnership';
    protected string $title = 'همکاری و تماس';
    protected string $nav = 'partnership';

    public const STYLES = ['gold' => 'طلایی (دکمه اصلی)', 'out' => 'خط دور (دکمه ثانویه)'];

    public function routes(Router $router): void
    {
        $router->get('/partnership', fn () => $this->index());
        $router->post('/partnership/reorder', fn () => $this->reorder());
        $router->get('/partnership/new', fn () => $this->form(null));
        $router->post('/partnership', fn () => $this->save(null));
        $router->get('/partnership/{id:\d+}', fn (array $p) => $this->form((int) $p['id']));
        $router->post('/partnership/{id:\d+}', fn (array $p) => $this->save((int) $p['id']));
        $router->post('/partnership/{id:\d+}/delete', fn (array $p) => $this->delete((int) $p['id']));
    }

    private function index(): void
    {
        $this->protect();
        $rows = Database::fetchAll('SELECT r.*, (SELECT COUNT(*) FROM route_buttons b WHERE b.route_id = r.id) AS buttons FROM routes r ORDER BY r.sort, r.id');
        $this->render('partnership/index', ['rows' => $rows]);
    }

    private function reorder(): void
    {
        $this->protect('edit');
        $this->sortRows('routes');
        $this->bump();
        $this->audit('reorder', 'route');
        $this->redirect(admin_url('partnership'), 'ترتیب مسیرها ذخیره شد.');
    }

    private function form(?int $id): void
    {
        $this->protect();
        $row = $id ? Database::fetch('SELECT * FROM routes WHERE id = ?', [$id]) : null;
        if ($id && !$row) {
            HttpException::abort(404, 'مسیر همکاری پیدا نشد.');
        }
        $this->title = $row ? 'ویرایش مسیر همکاری: ' . str_limit(strip_tags((string) $row['title_fa']), 40) : 'مسیر همکاری جدید';
        $this->render('partnership/form', ['row' => $row, 'buttons' => $row ? Database::fetchAll('SELECT * FROM route_buttons WHERE route_id = ? ORDER BY sort, id', [$id]) : [], 'styles' => self::STYLES,
            'services' => Database::fetchAll('SELECT service, title_fa, title_en FROM services ORDER BY sort, id')]);
    }

    private function save(?int $id): void
    {
        $this->protect('edit');
        [$ok, $d, $errors] = $this->validate($this->req->body, ['label_fa' => 'required|max:100', 'label_en' => 'nullable|max:100', 'label_es' => 'nullable|max:100', 'title_fa' => 'required|max:200', 'title_en' => 'nullable|max:200', 'title_es' => 'nullable|max:200', 'desc_fa' => 'nullable|max:1000', 'desc_en' => 'nullable|max:1000', 'desc_es' => 'nullable|max:1000'],
            ['label_fa' => 'برچسب مسیر (فارسی)', 'label_en' => 'برچسب مسیر (انگلیسی)', 'label_es' => 'برچسب مسیر (اسپانیایی)', 'title_fa' => 'عنوان (فارسی)', 'title_en' => 'عنوان (انگلیسی)', 'title_es' => 'عنوان (اسپانیایی)', 'desc_fa' => 'توضیح (فارسی)', 'desc_en' => 'توضیح (انگلیسی)', 'desc_es' => 'توضیح (اسپانیایی)']);
        if (!$ok) {
            $this->back('لطفاً خطاهای فرم را برطرف کنید.', $errors, $this->body());
        }
        $data = [
            'label_fa' => $d['label_fa'], 'label_en' => mb_substr((string) ($d['label_en'] ?? ''), 0, 100) ?: null, 'title_fa' => $d['title_fa'], 'title_en' => mb_substr((string) ($d['title_en'] ?? ''), 0, 200) ?: null,
            'desc_fa' => mb_substr((string) ($d['desc_fa'] ?? ''), 0, 1000) ?: null, 'desc_en' => mb_substr((string) ($d['desc_en'] ?? ''), 0, 1000) ?: null, 'desc_es' => mb_substr((string) ($d['desc_es'] ?? ''), 0, 1000) ?: null,
            'label_es' => mb_substr((string) ($d['label_es'] ?? ''), 0, 100) ?: null, 'title_es' => mb_substr((string) ($d['title_es'] ?? ''), 0, 200) ?: null, 'enabled' => $this->bool('enabled'),
        ];
        $buttons = [];
        foreach ((array) ($this->req->input('buttons', []) ?: []) as $b) {
            // the form posts label[fa|en|es]
            $label = is_array($b['label'] ?? null) ? $b['label'] : $b;
            $fa = trim((string) ($label['fa'] ?? $label['label_fa'] ?? ''));
            if ($fa === '') {
                continue;
            }
            $style = (string) ($b['style'] ?? 'out');
            $buttons[] = ['label_fa' => mb_substr($fa, 0, 200), 'label_en' => mb_substr(trim((string) ($label['en'] ?? $label['label_en'] ?? '')), 0, 200) ?: null, 'label_es' => mb_substr(trim((string) ($label['es'] ?? $label['label_es'] ?? '')), 0, 200) ?: null, 'style' => $style === 'gold' ? 'gold' : 'out',
                'service' => mb_substr(trim((string) ($b['service'] ?? '')), 0, 40) ?: null];
        }
        $rid = $id;
        Database::transaction(static function () use ($id, &$rid, $data, $buttons): void {
            if ($id) {
                Database::update('routes', $data, 'id = ?', [$id]);
                Database::delete('route_buttons', 'route_id = ?', [$id]);
            } else {
                $data['sort'] = (int) Database::value('SELECT COALESCE(MAX(sort), 0) + 1 FROM routes');
                $rid = Database::insert('routes', $data);
            }
            foreach ($buttons as $i => $b) {
                Database::insert('route_buttons', ['route_id' => $rid, 'sort' => $i] + $b);
            }
        });
        $this->audit($id ? 'update' : 'create', 'route', (string) $rid, ['title' => $data['title_fa']]);
        $this->bump();
        $this->redirect(admin_url('partnership/' . $rid), $id ? 'مسیر همکاری ذخیره شد.' : 'مسیر همکاری جدید ساخته شد.');
    }

    private function delete(int $id): void
    {
        $this->protect('edit');
        $row = Database::fetch('SELECT * FROM routes WHERE id = ?', [$id]);
        if (!$row) {
            HttpException::abort(404);
        }
        Database::delete('routes', 'id = ?', [$id]);
        $this->audit('delete', 'route', (string) $id, ['title' => $row['title_fa']]);
        $this->bump();
        $this->redirect(admin_url('partnership'), 'مسیر همکاری حذف شد.');
    }
}
