<?php
declare(strict_types=1);

namespace App\Admin;

use App\Core\Database;
use App\Core\HttpException;
use App\Core\Router;

final class ProcessController extends Controller
{
    protected string $perm = 'process';
    protected string $title = 'معماری تولید — مراحل';
    protected string $nav = 'process';

    public function routes(Router $router): void
    {
        $router->get('/process', fn () => $this->index());
        $router->post('/process/reorder', fn () => $this->reorder());
        $router->get('/process/new', fn () => $this->form(null));
        $router->post('/process', fn () => $this->save(null));
        $router->get('/process/{id}', fn (array $p) => $this->form((int) $p['id']));
        $router->post('/process/{id}', fn (array $p) => $this->save((int) $p['id']));
        $router->post('/process/{id}/delete', fn (array $p) => $this->delete((int) $p['id']));
    }

    private function index(): void
    {
        $this->protect();
        $this->render('process/index', ['rows' => Database::fetchAll('SELECT * FROM process_steps ORDER BY sort, id')]);
    }

    private function reorder(): void
    {
        $this->protect('edit');
        $this->sortRows('process_steps');
        $this->bump();
        $this->audit('reorder', 'process_step');
        $this->redirect(admin_url('process'), 'ترتیب مراحل ذخیره شد.');
    }

    private function form(?int $id): void
    {
        $this->protect();
        $row = $id ? Database::fetch('SELECT * FROM process_steps WHERE id = ?', [$id]) : null;
        if ($id && !$row) {
            HttpException::abort(404, 'مرحله پیدا نشد.');
        }
        $this->title = $row ? 'ویرایش مرحله: ' . str_limit(strip_tags((string) $row['name_fa']), 40) : 'مرحله جدید';
        $this->render('process/form', ['row' => $row]);
    }

    private function save(?int $id): void
    {
        $this->protect('edit');
        [$ok, $d, $errors] = $this->validate($this->req->body, ['name_fa' => 'required|max:200', 'name_en' => 'nullable|max:200', 'name_es' => 'nullable|max:200', 'code' => 'nullable|max:40', 'core' => 'nullable|max:40', 'desc_fa' => 'nullable|max:500', 'desc_en' => 'nullable|max:500', 'desc_es' => 'nullable|max:500'], ['name_fa' => 'نام مرحله (فارسی)', 'name_en' => 'نام مرحله (انگلیسی)', 'name_es' => 'نام مرحله (اسپانیایی)', 'code' => 'کد مرحله', 'core' => 'هسته مرحله', 'desc_fa' => 'توضیح (فارسی)', 'desc_en' => 'توضیح (انگلیسی)', 'desc_es' => 'توضیح (اسپانیایی)']);
        if (!$ok) {
            $this->back('لطفاً خطاهای فرم را برطرف کنید.', $errors, $this->body());
        }
        $data = [
            'name_fa' => $d['name_fa'], 'name_en' => $d['name_en'] ?: null, 'code' => $d['code'] ?: null, 'core' => $d['core'] ?: null,
            'desc_fa' => $d['desc_fa'] ?: null, 'desc_en' => $d['desc_en'] ?: null, 'desc_es' => $d['desc_es'] ?: null, 'name_es' => $d['name_es'] ?: null, 'enabled' => $this->bool('enabled'),
        ];
        // the «core» identifies the step for the site scripts: unique, and never the same generic slug for every Persian-named step
        $core = (string) ($data['core'] ?? '');
        if ($core === '') {
            $core = $this->slugify($d['name_en'] ?: $d['name_fa']);
            if ($core === 'step') {
                $core = 'step-' . ((int) Database::value('SELECT COALESCE(MAX(id), 0) FROM process_steps') + 1);
            }
        }
        if (Database::value('SELECT id FROM process_steps WHERE core = ? AND id <> ?', [$core, (int) ($id ?? 0)])) {
            $errors['core'] = 'این «هسته مرحله» قبلاً برای مرحله دیگری استفاده شده است؛ هر مرحله باید هسته یکتا داشته باشد.';
            $this->back('لطفاً خطاهای فرم را برطرف کنید.', $errors, $this->body());
        }
        $data['core'] = $core;
        // the picture is uploaded through the media library (admin.js) and posted as a path
        $cur = trim((string) $this->req->input('image', ''));
        $data['image'] = $cur === '' ? null : mb_substr($cur, 0, 500);
        if ($id) {
            Database::update('process_steps', $data, 'id = ?', [$id]);
            $this->audit('update', 'process_step', (string) $id, ['name' => $data['name_fa']]);
            $this->bump();
            $this->redirect(admin_url('process/' . $id), 'مرحله ذخیره شد.');
        }
        $data['sort'] = (int) Database::value('SELECT COALESCE(MAX(sort), 0) + 1 FROM process_steps');
        $newId = Database::insert('process_steps', $data);
        $this->audit('create', 'process_step', (string) $newId, ['name' => $data['name_fa']]);
        $this->bump();
        $this->redirect(admin_url('process/' . $newId), 'مرحله جدید ساخته شد.');
    }

    private function delete(int $id): void
    {
        $this->protect('edit');
        $row = Database::fetch('SELECT * FROM process_steps WHERE id = ?', [$id]);
        if (!$row) {
            HttpException::abort(404);
        }
        Database::delete('process_steps', 'id = ?', [$id]);
        $this->audit('delete', 'process_step', (string) $id, ['name' => $row['name_fa']]);
        $this->bump();
        $this->redirect(admin_url('process'), 'مرحله حذف شد.');
    }

    /** "Make to Order" → "make-to-order"; Persian names fall back to a generic slug. */
    private function slugify(string $s): string
    {
        $s = strtolower(preg_replace('/[^A-Za-z0-9]+/', '-', $s) ?? '');
        $s = trim($s, '-');
        return $s !== '' ? $s : 'step';
    }
}
