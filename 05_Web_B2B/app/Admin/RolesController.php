<?php
declare(strict_types=1);

namespace App\Admin;

use App\Core\Auth;
use App\Core\Database;
use App\Core\HttpException;
use App\Core\Router;

/** Roles and their permission matrix. Only super administrators may change access rights. */
final class RolesController extends Controller
{
    protected string $perm = 'role';
    protected string $title = 'نقش‌ها و دسترسی‌ها';
    protected string $nav = 'roles';

    public function routes(Router $router): void
    {
        $router->get('/roles', fn () => $this->index());
        $router->get('/roles/new', fn () => $this->form(null));
        $router->post('/roles', fn () => $this->save(null));
        $router->get('/roles/{id:\d+}', fn (array $p) => $this->form((int) $p['id']));
        $router->post('/roles/{id:\d+}', fn (array $p) => $this->save((int) $p['id']));
        $router->post('/roles/{id:\d+}/delete', fn (array $p) => $this->delete((int) $p['id']));
    }

    private function index(): void
    {
        $this->protect();
        $rows = Database::fetchAll('SELECT r.*, (SELECT COUNT(*) FROM users u WHERE u.role_id = r.id) AS users, (SELECT COUNT(*) FROM role_permissions rp WHERE rp.role_id = r.id) AS perms, (SELECT COUNT(*) FROM permissions) AS total FROM roles r ORDER BY r.id');
        $this->render('roles/index', ['rows' => $rows]);
    }

    /** @return array<string, array{label: string, items: array<int, array{id:int,key:string,label:string}>}> */
    private function matrix(): array
    {
        $groups = [];
        foreach (Database::fetchAll('SELECT id, `key`, grp, label FROM permissions ORDER BY sort, id') as $p) {
            $groups[(string) $p['grp']]['items'][] = ['id' => (int) $p['id'], 'key' => (string) $p['key'], 'label' => (string) $p['label']];
        }
        return $groups;
    }

    /** The matrix page: every holder of role.view may look (read-only); only the super administrator changes anything. */
    private function form(?int $id): void
    {
        $this->protect();
        $row = $id ? Database::fetch('SELECT * FROM roles WHERE id = ?', [$id]) : null;
        if ($id && !$row) {
            HttpException::abort(404, 'نقش پیدا نشد.');
        }
        $checked = $id ? array_map('intval', array_column(Database::fetchAll('SELECT permission_id FROM role_permissions WHERE role_id = ?', [$id]), 'permission_id')) : [];
        $this->title = $row ? 'ویرایش نقش: ' . (string) $row['name'] : 'نقش جدید';
        $this->render('roles/form', ['row' => $row, 'groups' => $this->matrix(), 'checked' => $checked, 'userCount' => $row ? (int) Database::value('SELECT COUNT(*) FROM users WHERE role_id = ?', [$id]) : 0]);
    }

    private function requireSuper(): void
    {
        if (!Auth::isSuper()) {
            HttpException::abort(403, 'فقط مدیر کل سامانه می‌تواند نقش‌ها و سطح دسترسی‌ها را تغییر دهد.');
        }
    }

    private function save(?int $id): void
    {
        $this->protect('edit');
        $this->requireSuper();
        $body = $this->body();
        $isNew = $id === null;
        $row = $id ? Database::fetch('SELECT * FROM roles WHERE id = ?', [$id]) : null;
        if ($id && !$row) {
            HttpException::abort(404, 'نقش پیدا نشد.');
        }
        $slug = strtolower(trim((string) ($body['slug'] ?? '')));
        [$ok, $d, $errors] = $this->validate(['name' => (string) ($body['name'] ?? ''), 'slug' => $slug], ['name' => 'required|max:120', 'slug' => 'required|slug|max:60'], ['name' => 'نام نقش', 'slug' => 'شناسه نقش']);
        if ($ok && Database::fetch('SELECT id FROM roles WHERE slug = ?' . ($id ? ' AND id <> ?' : ''), $id ? [$slug, $id] : [$slug])) {
            $ok = false;
            $errors['slug'] = 'این شناسه قبلاً استفاده شده است.';
        }
        if (!$ok) {
            $this->back('لطفاً خطاهای فرم را برطرف کنید.', $errors, $body);
        }
        $perms = array_values(array_unique(array_map('intval', (array) ($body['perms'] ?? []))));
        if ($perms) {
            $in = implode(',', array_fill(0, count($perms), '?'));
            $perms = array_map('intval', array_column(Database::fetchAll('SELECT id FROM permissions WHERE id IN (' . $in . ')', $perms), 'id'));
        }
        // a role without "view" on a module makes its pages unreachable: offer .edit implies .view
        $keys = [];
        foreach (Database::fetchAll('SELECT id, `key` FROM permissions') as $p) {
            $keys[(int) $p['id']] = (string) $p['key'];
        }
        foreach ($perms as $pid) {
            if (str_ends_with($keys[$pid], '.edit')) {
                $view = array_search(substr($keys[$pid], 0, -5) . '.view', $keys, true);
                if ($view !== false && !in_array($view, $perms, true)) {
                    $perms[] = (int) $view;
                }
            }
        }
        $data = ['name' => $d['name'], 'slug' => $slug, 'description' => mb_substr(trim((string) ($body['description'] ?? '')), 0, 255) ?: null];
        $rid = $id;
        Database::transaction(static function () use ($isNew, $row, &$rid, $data, $perms): void {
            if ($isNew) {
                $data['is_super'] = 0;
                $data['is_system'] = 0;
                $rid = Database::insert('roles', $data);
            } else {
                if ($row['is_super'] || $row['is_system']) {
                    // the built-in roles keep their identity: updates and permission syncs find them by their slug (the super role also always has every permission)
                    unset($data['slug']);
                    Database::update('roles', $data, 'id = ?', [$rid]);
                    if ($row['is_super']) {
                        return;
                    }
                } else {
                    Database::update('roles', $data, 'id = ?', [$rid]);
                }
                Database::delete('role_permissions', 'role_id = ?', [$rid]);
            }
            foreach ($perms as $pid) {
                Database::insert('role_permissions', ['role_id' => $rid, 'permission_id' => $pid]);
            }
        });
        $this->audit($isNew ? 'create' : 'update', 'role', (string) $rid, ['name' => $data['name'], 'permissions' => count($perms)]);
        $this->redirect(admin_url('roles/' . $rid), $isNew ? 'نقش جدید ساخته شد.' : 'نقش و دسترسی‌های آن ذخیره شد.');
    }

    private function delete(int $id): void
    {
        $this->protect('edit');
        $this->requireSuper();
        $row = Database::fetch('SELECT * FROM roles WHERE id = ?', [$id]);
        if (!$row) {
            HttpException::abort(404, 'نقش پیدا نشد.');
        }
        if ($row['is_system']) {
            $this->back('نقش‌های پیش‌فرض سامانه («مدیر کل سامانه»، «مدیر»، «مدیر محتوا» و «ناظر») قابل حذف نیستند؛ می‌توانید دسترسی‌هایشان را ویرایش کنید.');
        }
        if ((int) Database::value('SELECT COUNT(*) FROM users WHERE role_id = ?', [$id])) {
            $this->back('این نقش به کاربرانی اختصاص یافته است؛ ابتدا کاربران را به نقش دیگری منتقل کنید.');
        }
        Database::delete('roles', 'id = ?', [$id]);
        $this->audit('delete', 'role', (string) $id, ['name' => $row['name']]);
        $this->redirect(admin_url('roles'), 'نقش حذف شد.');
    }
}
