<?php
declare(strict_types=1);

namespace App\Admin;

use App\Core\Database;
use App\Core\HttpException;
use App\Core\Router;
use App\Core\Sanitize;
use App\Site\SiteData;

final class PagesController extends Controller
{
    protected string $perm = 'page';
    protected string $title = 'صفحات';
    protected string $nav = 'pages';

    public function routes(Router $router): void
    {
        $router->get('/pages', fn () => $this->index());
        $router->get('/pages/new', fn () => $this->form(null));
        $router->post('/pages', fn () => $this->save(null));
        $router->get('/pages/{id}', fn (array $p) => $this->form((int) $p['id']));
        $router->post('/pages/{id}', fn (array $p) => $this->save((int) $p['id']));
        $router->post('/pages/{id}/delete', fn (array $p) => $this->delete((int) $p['id']));
    }

    private function index(): void
    {
        $this->protect();
        [$page, $offset] = $this->paging(30);
        $q = trim($this->req->string('q'));
        $status = $this->req->string('status');
        $where = [];
        $args = [];
        if ($q !== '') {
            $where[] = '(title_fa LIKE ? OR title_en LIKE ? OR title_es LIKE ? OR slug LIKE ?)';
            array_push($args, "%$q%", "%$q%", "%$q%", "%$q%");
        }
        if (in_array($status, ['published', 'draft'], true)) {
            $where[] = 'status = ?';
            $args[] = $status;
        }
        $w = $where ? ('WHERE ' . implode(' AND ', $where)) : '';
        $total = (int) Database::value('SELECT COUNT(*) FROM pages ' . $w, $args);
        $rows = Database::fetchAll('SELECT id, slug, title_fa, title_en, title_es, status, image, sort, updated_at FROM pages ' . $w . ' ORDER BY sort, id LIMIT ' . (int) $offset . ', 30', $args);
        $this->render('pages/index', [
            'rows' => $rows, 'total' => $total, 'page' => $page, 'perPage' => 30, 'q' => $q, 'status' => $status,
        ]);
    }

    private function form(?int $id): void
    {
        $this->protect();
        $row = $id ? Database::fetch('SELECT * FROM pages WHERE id = ?', [$id]) : null;
        if ($id && !$row) {
            HttpException::abort(404, 'صفحه پیدا نشد.');
        }
        $this->title = $row ? 'ویرایش صفحه: ' . str_limit(strip_tags((string) $row['title_fa']), 40) : 'صفحه جدید';
        $menuLinks = $row ? self::menuLinks('/' . $row['slug']) : [];
        $this->render('pages/form', [
            'row' => $row, 'id' => $id, 'menuLinks' => $menuLinks,
            // only forms the site actually renders can be placed in a page
            'forms' => Database::fetchAll('SELECT `key`, title_fa, enabled FROM forms WHERE enabled = 1 ORDER BY id'),
            'visits' => $row ? (int) Database::value('SELECT COALESCE(SUM(hits), 0) FROM visit_pages WHERE path = ? AND day >= ?', ['/' . $row['slug'], date('Y-m-d', strtotime('-30 day'))]) : 0,
        ]);
    }

    /** Menu items (title + menu slug) whose link points at an address. @return array<int, array{title: string, menu: string, id: int}> */
    private static function menuLinks(string $url): array
    {
        $base = preg_quote($url, '#');
        return Database::fetchAll('SELECT mi.id, mi.title_fa, m.slug AS menu FROM menu_items mi JOIN menus m ON m.id = mi.menu_id WHERE mi.url = ? OR mi.url REGEXP ? ORDER BY mi.id', [$url, '^' . $base . '([#?].*)?$']);
    }

    private function save(?int $id): void
    {
        $this->protect('edit');
        $row = $id ? Database::fetch('SELECT * FROM pages WHERE id = ?', [$id]) : null;
        if ($id && !$row) {
            HttpException::abort(404);
        }
        $b = $this->req->body;
        $titleFa = mb_substr(trim((string) ($b['title_fa'] ?? '')), 0, 255);
        $titleEn = mb_substr(trim((string) ($b['title_en'] ?? '')), 0, 255);
        $titleEs = mb_substr(trim((string) ($b['title_es'] ?? '')), 0, 255);
        // lower-case first: upper-case letters would otherwise be dropped as "unknown" characters (About-Us → bout--s)
        $slug = (string) preg_replace('/[^a-z0-9-]+/', '-', mb_strtolower(trim((string) ($b['slug'] ?? ''))));
        if ($slug === '' || $slug === '-') {
            $slug = str_slug($titleEn !== '' ? $titleEn : 'page-' . ($row['id'] ?? time()));
        }
        $slug = trim($slug, '-') ?: 'page';
        $errors = [];
        if ($titleFa === '') {
            $errors['title_fa'] = 'عنوان فارسی صفحه الزامی است.';
        }
        if (strlen($slug) > 120) {
            $errors['slug'] = 'نشانی صفحه حداکثر ۱۲۰ کاراکتر است.';
        }
        if (in_array($slug, SiteData::reservedSlugs(), true)) {
            $errors['slug'] = 'این نشانی قابل استفاده نیست؛ نشانی دیگری انتخاب کنید.';
        }
        if (Database::value('SELECT id FROM pages WHERE slug = ? AND id <> ?', [$slug, (int) ($row['id'] ?? 0)])) {
            $errors['slug'] = 'صفحه دیگری با همین نشانی وجود دارد.';
        }
        $img = trim((string) ($b['image'] ?? ''));
        if ($img !== '' && !preg_match('#^(/media/|media/|https?://)#', $img)) {
            $errors['image'] = 'تصویر صفحه باید نشانی یک فایل در رسانه‌ها باشد (با /media/ شروع می‌شود).';
        }
        if ($errors) {
            $this->back('لطفاً خطاهای فرم را برطرف کنید.', $errors, $b);
        }
        $data = [
            'title_fa' => $titleFa, 'title_en' => $titleEn !== '' ? $titleEn : null, 'title_es' => $titleEs !== '' ? $titleEs : null, 'slug' => $slug,
            'excerpt_fa' => mb_substr(trim((string) ($b['excerpt_fa'] ?? '')), 0, 1000) ?: null,
            'excerpt_en' => mb_substr(trim((string) ($b['excerpt_en'] ?? '')), 0, 1000) ?: null,
            'excerpt_es' => mb_substr(trim((string) ($b['excerpt_es'] ?? '')), 0, 1000) ?: null,
            'body_fa' => Sanitize::html((string) ($b['body_fa'] ?? '')),
            'body_en' => Sanitize::html((string) ($b['body_en'] ?? '')) ?: null,
            'body_es' => Sanitize::html((string) ($b['body_es'] ?? '')) ?: null,
            'seo_title_fa' => mb_substr(trim((string) ($b['seo_title_fa'] ?? '')), 0, 255) ?: null,
            'seo_title_en' => mb_substr(trim((string) ($b['seo_title_en'] ?? '')), 0, 255) ?: null,
            'seo_title_es' => mb_substr(trim((string) ($b['seo_title_es'] ?? '')), 0, 255) ?: null,
            'meta_fa' => mb_substr(trim((string) ($b['meta_fa'] ?? '')), 0, 500) ?: null,
            'meta_en' => mb_substr(trim((string) ($b['meta_en'] ?? '')), 0, 500) ?: null,
            'meta_es' => mb_substr(trim((string) ($b['meta_es'] ?? '')), 0, 500) ?: null,
            'template' => in_array($b['template'] ?? 'default', ['default', 'full'], true) ? ($b['template'] ?? 'default') : 'default',
            'status' => ($b['status'] ?? '') === 'draft' ? 'draft' : 'published',
            'sort' => max(0, (int) ($b['sort'] ?? 0)),
            'updated_at' => now(),
        ];
        $img = trim((string) ($b['image'] ?? ''));
        if ($img === '') {
            $data['image'] = null;
        } elseif (preg_match('#^(/media/|media/|https?://)#', $img)) {
            $data['image'] = mb_substr($img, 0, 500);
        }
        if ($row) {
            Database::update('pages', $data, 'id = ?', [$row['id']]);
            if ($slug !== (string) $row['slug']) {
                // The old address keeps working (301) so bookmarks and search results do not break.
                Database::q('INSERT INTO redirects (from_path, to_url, hits, enabled, created_at, updated_at) VALUES (?, ?, 0, 1, ?, ?) ON DUPLICATE KEY UPDATE to_url = ?, updated_at = ?',
                    ['/' . $row['slug'], '/' . $slug, now(), now(), '/' . $slug, now()]);
                $this->audit('redirect', 'page', (string) $row['id'], ['from' => '/' . $row['slug'], 'to' => '/' . $slug]);
            }
            $this->audit('update', 'page', (string) $row['id'], ['title' => $titleFa, 'slug' => $slug]);
            $this->bump();
            $this->redirect(admin_url('pages/' . $row['id']), $slug !== (string) $row['slug'] ? 'صفحه ذخیره شد؛ نشانی قدیمی (/' . $row['slug'] . ') از بخش «ریدایرکت‌ها» به‌صورت خودکار به نشانی جدید منتقل می‌شود.' : 'صفحه ذخیره شد.');
        }
        $data['created_at'] = now();
        $newId = Database::insert('pages', $data);
        $this->audit('create', 'page', (string) $newId, ['title' => $titleFa, 'slug' => $slug]);
        $this->bump();
        $this->redirect(admin_url('pages/' . $newId), 'صفحه جدید ساخته شد.');
    }

    private function delete(int $id): void
    {
        $this->protect('edit');
        $row = Database::fetch('SELECT * FROM pages WHERE id = ?', [$id]);
        if (!$row) {
            HttpException::abort(404);
        }
        Database::delete('pages', 'id = ?', [$id]);
        // menu items that led to the page are switched off instead of keeping a link to a 404
        $url = '/' . ltrim((string) $row['slug'], '/');
        $n = (int) Database::value('SELECT COUNT(*) FROM menu_items WHERE url = ? AND enabled = 1', [$url]);
        if ($n) {
            Database::update('menu_items', ['enabled' => 0], 'url = ?', [$url]);
        }
        $this->audit('delete', 'page', (string) $id, ['title' => $row['title_fa'], 'slug' => $row['slug'], 'menu_items_disabled' => $n]);
        $this->bump();
        $this->redirect(admin_url('pages'), 'صفحه حذف شد.' . ($n ? ' ' . fa_num($n) . ' آیتم منو که به این صفحه می‌رسید غیرفعال شد (در «منوها» دیده می‌شود).' : ''));
    }
}
