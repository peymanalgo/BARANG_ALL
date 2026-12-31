<?php
declare(strict_types=1);

namespace App\Admin;

use App\Core\Database;
use App\Core\HttpException;
use App\Core\Router;
use App\Site\SiteData;

/** 301 redirects: keep old addresses (renamed pages, imported sites) working. The public front controller applies them. */
final class RedirectsController extends Controller
{
    protected string $perm = 'redirect';
    protected string $title = 'ریدایرکت‌ها';
    protected string $nav = 'redirects';

    public function routes(Router $router): void
    {
        $router->get('/redirects', fn () => $this->index());
        $router->post('/redirects', fn () => $this->save(null));
        $router->post('/redirects/{id:\d+}', fn (array $p) => $this->save((int) $p['id']));
        $router->post('/redirects/{id:\d+}/delete', fn (array $p) => $this->delete((int) $p['id']));
    }

    private function index(): void
    {
        $this->protect();
        $q = trim((string) $this->req->query('q', ''));
        $w = $q !== '' ? 'WHERE from_path LIKE ? OR to_url LIKE ?' : '';
        $args = $q !== '' ? ["%$q%", "%$q%"] : [];
        $total = (int) Database::value('SELECT COUNT(*) FROM redirects ' . $w, $args);
        [$page, $offset] = $this->paging(50);
        $rows = Database::fetchAll('SELECT * FROM redirects ' . $w . ' ORDER BY id DESC LIMIT 50 OFFSET ' . $offset, $args);
        $this->render('redirects/index', ['rows' => $rows, 'total' => $total, 'page' => $page, 'perPage' => 50, 'q' => $q]);
    }

    private function save(?int $id): void
    {
        $this->protect('edit');
        $row = $id ? Database::fetch('SELECT * FROM redirects WHERE id = ?', [$id]) : null;
        if ($id && !$row) {
            HttpException::abort(404, 'ریدایرکت پیدا نشد.');
        }
        $from = $this->normalize($this->str('from_path'));
        $to = trim((string) $this->req->input('to_url', ''));
        $enabled = $this->bool('enabled') ? 1 : 0;
        $errors = [];
        if ($from === '' || $from === '/' || !preg_match('#^/[^\s<>"\']{0,254}$#u', $from)) {
            $errors['from_path'] = 'نشانی مبدأ باید با / شروع شود؛ مثل /old-page';
        }
        if ($to === '' || (!str_starts_with($to, '/') && !preg_match('#^https?://[^\s<>"\']+$#i', $to)) || strlen($to) > 500) {
            $errors['to_url'] = 'نشانی مقصد باید با / شروع شود (مثل /about) یا نشانی کامل http(s) باشد.';
        } elseif ($from !== '' && rtrim($to, '/') === $from) {
            $errors['to_url'] = 'مبدأ و مقصد یکسان‌اند؛ این باعث حلقه تکرار می‌شود.';
        }
        if ($from !== '' && !isset($errors['from_path'])) {
            if (Database::value('SELECT id FROM redirects WHERE from_path = ? AND id <> ?', [$from, (int) ($row['id'] ?? 0)])) {
                $errors['from_path'] = 'برای این نشانی قبلاً یک ریدایرکت تعریف شده است.';
            }
            if (!in_array(ltrim($from, '/'), SiteData::reservedSlugs(), true) && Database::value('SELECT id FROM pages WHERE slug = ?', [ltrim($from, '/')])) {
                $errors['from_path'] = 'در این نشانی یک صفحه منتشرشده وجود دارد؛ ریدایرکت هرگز اجرا نمی‌شود. اول نشانی صفحه را تغییر دهید.';
            }
        }
        // two enabled rows pointing at each other (A → B, B → A) would send the browser round in circles
        if ($enabled && $to !== '' && str_starts_with($to, '/') && !isset($errors['from_path'], $errors['to_url'])
            && ($other = Database::fetch('SELECT from_path, to_url, enabled FROM redirects WHERE from_path = ? AND id <> ?', [$this->normalize($to), (int) ($row['id'] ?? 0)]))
            && (int) $other['enabled'] && $this->normalize((string) $other['to_url']) === $from) {
            $errors['to_url'] = 'ریدایرکت «' . $other['from_path'] . '» به این نشانی برمی‌گردد و مرورگر در حلقه می‌ماند؛ یکی از دو مقصد را تغییر دهید یا یکی از دو ریدایرکت را غیرفعال کنید.';
        }
        if ($errors) {
            $this->back('لطفاً خطاهای فرم را برطرف کنید.', $errors, $this->body());
        }
        $data = ['from_path' => $from, 'to_url' => $to, 'enabled' => $enabled, 'updated_at' => now()];
        if ($row) {
            Database::update('redirects', $data, 'id = ?', [$row['id']]);
            $this->audit('update', 'redirect', (string) $row['id'], ['from' => $from, 'to' => $to]);
            $this->redirect(admin_url('redirects'), 'ریدایرکت ذخیره شد.');
        }
        $data['created_at'] = now();
        $newId = Database::insert('redirects', $data);
        $this->audit('create', 'redirect', (string) $newId, ['from' => $from, 'to' => $to]);
        $this->redirect(admin_url('redirects'), 'ریدایرکت ساخته شد.');
    }

    private function delete(int $id): void
    {
        $this->protect('edit');
        $row = Database::fetch('SELECT * FROM redirects WHERE id = ?', [$id]);
        if (!$row) {
            HttpException::abort(404);
        }
        Database::delete('redirects', 'id = ?', [$id]);
        $this->audit('delete', 'redirect', (string) $id, ['from' => $row['from_path']]);
        $this->redirect(admin_url('redirects'), 'ریدایرکت حذف شد.');
    }

    /** "/Old Page/" → "/old-page" (lower-case, no trailing slash, no query string). */
    private function normalize(string $path): string
    {
        $path = trim(rawurldecode((string) parse_url($path, PHP_URL_PATH) ?: $path));
        $path = '/' . trim($path, '/');
        return mb_strtolower(preg_replace('#[\s]+#u', '-', $path) ?? $path);
    }
}
