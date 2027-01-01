<?php
declare(strict_types=1);

namespace App\Admin;

use App\Core\Database;
use App\Core\HttpException;
use App\Core\Router;

/** Client-side language table: static fa/en/es triples plus "override" rows keyed by the exact source text. */
final class TranslationsController extends Controller
{
    protected string $perm = 'translation';
    protected string $title = 'ترجمه‌های سایت';
    protected string $nav = 'translations';

    private const PER_PAGE = 50;

    public function routes(Router $router): void
    {
        $router->get('/translations', fn () => $this->index());
        $router->get('/translations/new', fn () => $this->form(null));
        $router->post('/translations', fn () => $this->save(null));
        $router->get('/translations/{id:\d+}', fn (array $p) => $this->form((int) $p['id']));
        $router->post('/translations/{id:\d+}', fn (array $p) => $this->save((int) $p['id']));
        $router->post('/translations/{id:\d+}/delete', fn (array $p) => $this->delete((int) $p['id']));
    }

    private function index(): void
    {
        $this->protect();
        $q = trim((string) $this->req->query('q', ''));
        $type = (string) $this->req->query('type', '');
        $where = [];
        $params = [];
        if ($type === 'pairs') {
            $where[] = 'is_override = 0';
        } elseif ($type === 'overrides') {
            $where[] = 'is_override = 1';
        } else {
            $type = '';
        }
        if ($q !== '') {
            $where[] = '(fa LIKE ? OR en LIKE ? OR es LIKE ? OR note LIKE ?)';
            array_push($params, "%$q%", "%$q%", "%$q%", "%$q%");
        }
        $w = $where ? implode(' AND ', $where) : '1=1';
        [$page, $offset] = $this->paging(self::PER_PAGE);
        $total = (int) Database::value('SELECT COUNT(*) FROM translations WHERE ' . $w, $params);
        $rows = Database::fetchAll('SELECT * FROM translations WHERE ' . $w . ' ORDER BY is_override, sort, id LIMIT ' . self::PER_PAGE . ' OFFSET ' . $offset, $params);
        $this->render('translations/index', [
            'rows' => $rows, 'total' => $total, 'page' => $page, 'perPage' => self::PER_PAGE, 'q' => $q, 'type' => $type,
            'countPairs' => (int) Database::value('SELECT COUNT(*) FROM translations WHERE is_override = 0'), 'countOverrides' => (int) Database::value('SELECT COUNT(*) FROM translations WHERE is_override = 1'),
        ]);
    }

    private function form(?int $id): void
    {
        $this->protect();
        $row = $id ? Database::fetch('SELECT * FROM translations WHERE id = ?', [$id]) : null;
        if ($id && !$row) {
            HttpException::abort(404, 'ترجمه پیدا نشد.');
        }
        $this->title = $row ? 'ویرایش ترجمه: ' . str_limit((string) $row['fa'], 40) : 'ترجمه جدید';
        $this->render('translations/form', ['row' => $row, 'type' => (string) $this->req->query('type', ''), 'seeded' => $row && self::seeded($row)]);
    }

    /** A pair the installation ships with: the updaters only refresh such rows, they never re-create a deleted one. */
    private static function seeded(array $row): bool
    {
        if ((int) $row['is_override'] === 1) {
            return false;
        }
        $list = ((\App\Install\Translations::load('en') ?? [])['translations'] ?? []);
        foreach ($list as $t) {
            if ((string) ($t['fa'] ?? '') === (string) $row['fa']) {
                return true;
            }
        }
        return false;
    }

    private function save(?int $id): void
    {
        $this->protect('edit');
        $body = $this->body();
        $override = $this->bool('is_override');
        [$ok, $d, $errors] = $this->validate($body, ['fa' => 'required|max:1000', 'en' => 'nullable|max:1000', 'es' => 'nullable|max:1000', 'note' => ($override ? 'required|' : 'nullable|') . 'max:200'],
            ['fa' => 'متن فارسی', 'en' => 'متن انگلیسی', 'es' => 'متن اسپانیایی', 'note' => 'متن اصلی در صفحه']);
        if (!$ok) {
            $this->back('لطفاً خطاهای فرم را برطرف کنید.', $errors, $body);
        }
        $data = ['fa' => $d['fa'], 'en' => mb_substr((string) ($d['en'] ?? ''), 0, 1000) ?: null, 'es' => mb_substr((string) ($d['es'] ?? ''), 0, 1000) ?: null, 'is_override' => $override, 'note' => $override ? mb_substr((string) $d['note'], 0, 200) : null];
        if ($id) {
            if (!Database::fetch('SELECT id FROM translations WHERE id = ?', [$id])) {
                HttpException::abort(404, 'ترجمه پیدا نشد.');
            }
            Database::update('translations', $data, 'id = ?', [$id]);
            $action = 'update';
        } else {
            $data['sort'] = (int) Database::value('SELECT COALESCE(MAX(sort), 0) + 1 FROM translations');
            $id = Database::insert('translations', $data);
            $action = 'create';
        }
        $this->audit($action, 'translation', (string) $id, ['fa' => $data['fa']]);
        $this->bump();
        $this->redirect(admin_url('translations/' . $id), $action === 'create' ? 'ترجمه جدید اضافه شد.' : 'ترجمه ذخیره شد.');
    }

    private function delete(int $id): void
    {
        $this->protect('edit');
        $row = Database::fetch('SELECT * FROM translations WHERE id = ?', [$id]);
        if (!$row) {
            HttpException::abort(404, 'ترجمه پیدا نشد.');
        }
        if (self::seeded($row)) {
            $this->back('این ردیف از ترجمه‌های پایهٔ رابط سایت است و با بروزرسانی دوباره ساخته نمی‌شود؛ اگر حذف شود آن متن برای همیشه در نسخهٔ انگلیسی و اسپانیایی فارسی می‌ماند. در صورت نیاز متن انگلیسی یا اسپانیایی آن را ویرایش کنید.');
        }
        Database::delete('translations', 'id = ?', [$id]);
        $this->audit('delete', 'translation', (string) $id);
        $this->bump();
        $this->redirect(admin_url('translations'), 'ترجمه حذف شد.');
    }
}
