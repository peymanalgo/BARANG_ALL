<?php
declare(strict_types=1);

namespace App\Admin;

use App\Core\Auth;
use App\Core\Database;
use App\Core\HttpException;
use App\Core\Router;

/** Control-panel users (administrators/editors). Public site visitors have no accounts. */
final class UsersController extends Controller
{
    protected string $perm = 'user';
    protected string $title = 'کاربران';
    protected string $nav = 'users';

    private const PER_PAGE = 30;
    public const STATUS = ['active' => 'فعال', 'inactive' => 'غیرفعال (بسته‌شده)'];

    public function routes(Router $router): void
    {
        $router->get('/users', fn () => $this->index());
        $router->get('/users/new', fn () => $this->form(null));
        $router->post('/users', fn () => $this->save(null));
        $router->get('/users/{id:\d+}', fn (array $p) => $this->form((int) $p['id']));
        $router->post('/users/{id:\d+}', fn (array $p) => $this->save((int) $p['id']));
        $router->post('/users/{id:\d+}/delete', fn (array $p) => $this->delete((int) $p['id']));
    }

    private function index(): void
    {
        $this->protect();
        $q = trim((string) $this->req->query('q', ''));
        $role = (int) $this->req->query('role', 0);
        $status = (string) $this->req->query('status', '');
        $where = [];
        $params = [];
        if ($q !== '') {
            $where[] = '(u.name LIKE ? OR u.username LIKE ? OR u.email LIKE ?)';
            array_push($params, "%$q%", "%$q%", "%$q%");
        }
        if ($role) {
            $where[] = 'u.role_id = ?';
            $params[] = $role;
        }
        if (isset(self::STATUS[$status])) {
            $where[] = 'u.status = ?';
            $params[] = $status;
        } else {
            $status = '';
        }
        $w = $where ? implode(' AND ', $where) : '1=1';
        [$page, $offset] = $this->paging(self::PER_PAGE);
        $total = (int) Database::value('SELECT COUNT(*) FROM users u WHERE ' . $w, $params);
        $rows = Database::fetchAll('SELECT u.*, r.name AS role_name, r.slug AS role_slug, r.is_super FROM users u LEFT JOIN roles r ON r.id = u.role_id WHERE ' . $w . ' ORDER BY u.id LIMIT ' . self::PER_PAGE . ' OFFSET ' . $offset, $params);
        $this->render('users/index', ['rows' => $rows, 'total' => $total, 'page' => $page, 'perPage' => self::PER_PAGE, 'q' => $q, 'role' => $role, 'status' => $status,
            'statuses' => self::STATUS, 'roles' => $this->roles()]);
    }

    /** @return array<int, array<string, mixed>> */
    private function roles(): array
    {
        return Database::fetchAll('SELECT * FROM roles ORDER BY id');
    }

    private function form(?int $id): void
    {
        $this->protect();
        $row = $id ? Database::fetch('SELECT u.*, r.name AS role_name, r.slug AS role_slug, r.is_super FROM users u LEFT JOIN roles r ON r.id = u.role_id WHERE u.id = ?', [$id]) : null;
        if ($id && !$row) {
            HttpException::abort(404, 'کاربر پیدا نشد.');
        }
        if ($row && !self::mayManage($row)) {
            $this->require('role.edit'); // 403 unless super administrator
        }
        $this->title = $row ? 'ویرایش کاربر: ' . (string) $row['name'] : 'کاربر جدید';
        $this->render('users/form', ['row' => $row, 'roles' => $this->roles(), 'statuses' => self::STATUS, 'activity' => $row ? Database::fetchAll('SELECT action, subject, subject_id, ip, created_at FROM audit_log WHERE user_id = ? ORDER BY id DESC LIMIT 8', [$id]) : []]);
    }

    /** Whether every permission of role $role is also held by role $within. */
    private static function within(int $role, int $within): bool
    {
        if ($role === $within) {
            return true;
        }
        if ($role <= 0 || $within <= 0) {
            return false;
        }
        $missing = Database::value('SELECT COUNT(*) FROM role_permissions rp WHERE rp.role_id = ? AND NOT EXISTS (SELECT 1 FROM role_permissions x WHERE x.role_id = ? AND x.permission_id = rp.permission_id)', [$role, $within]);
        return !(int) $missing;
    }

    /**
     * A super administrator may manage anyone. Anyone else only a user whose role holds no permission his own role lacks:
     * "user management" must never be a way to take over an account, or to get a role above one's own.
     */
    private static function mayManage(array $target): bool
    {
        if (Auth::isSuper()) {
            return true;
        }
        if (!empty($target['is_super'])) {
            return false;
        }
        $me = Auth::user();
        return self::within((int) ($target['role_id'] ?? 0), (int) ($me['role_id'] ?? 0));
    }

    private function save(?int $id): void
    {
        $this->protect('edit');
        $body = $this->body();
        $isNew = $id === null;
        $row = $id ? Database::fetch('SELECT u.*, r.is_super FROM users u LEFT JOIN roles r ON r.id = u.role_id WHERE u.id = ?', [$id]) : null;
        if ($id && !$row) {
            HttpException::abort(404, 'کاربر پیدا نشد.');
        }
        if ($row && !self::mayManage($row)) {
            $this->require('role.edit');
        }
        $roleId = (int) ($body['role_id'] ?? 0);
        $role = Database::fetch('SELECT * FROM roles WHERE id = ?', [$roleId]);
        if (!$role) {
            $this->back('نقش انتخاب‌شده معتبر نیست.', [], $body);
        }
        if (!Auth::isSuper()) {
            if (!empty($role['is_super'])) {
                $this->back('فقط مدیر کل سامانه می‌تواند کاربری با نقش «مدیر کل» بسازد.', [], $body);
            }
            if (!self::within($roleId, (int) (Auth::user()['role_id'] ?? 0))) {
                $this->back('این نقش دسترسی‌هایی دارد که نقش شما ندارد؛ نمی‌توانید نقشی با دسترسی بیشتر از دسترسی خودتان بدهید.', [], $body);
            }
        }
        $password = (string) ($body['password'] ?? '');
        $rules = ['name' => 'required|max:120', 'username' => 'required|max:60', 'email' => 'nullable|email|max:190'] + ($isNew ? ['password' => 'required|min:8|max:100'] : ['password' => 'nullable|min:8|max:100']);
        [$ok, $d, $errors] = $this->validate($body, $rules, ['name' => 'نام و نام خانوادگی', 'username' => 'نام کاربری', 'email' => 'ایمیل', 'password' => 'رمز عبور']);
        $username = strtolower(trim((string) $d['username']));
        if (!preg_match('/^[a-z0-9][a-z0-9_.-]{2,59}$/', $username)) {
            $ok = false;
            $errors['username'] = 'نام کاربری باید با حروف کوچک انگلیسی یا عدد شروع شود و فقط شامل حروف، عدد، نقطه، خط تیره و زیرخط باشد (حداقل ۳ نویسه).';
        }
        $dup = 'SELECT id FROM users WHERE username = ?' . ($id ? ' AND id <> ?' : '');
        if (Database::fetch($dup, $id ? [$username, $id] : [$username])) {
            $ok = false;
            $errors['username'] = 'این نام کاربری قبلاً ثبت شده است.';
        }
        $email = strtolower(trim((string) ($d['email'] ?? '')));
        if ($email !== '') {
            $dupE = 'SELECT id FROM users WHERE email = ?' . ($id ? ' AND id <> ?' : '');
            if (Database::fetch($dupE, $id ? [$email, $id] : [$email])) {
                $ok = false;
                $errors['email'] = 'این ایمیل قبلاً برای کاربر دیگری ثبت شده است.';
            }
        }
        if (!$ok) {
            $this->back('لطفاً خطاهای فرم را برطرف کنید.', $errors, $body);
        }
        $status = (string) ($body['status'] ?? 'active');
        $status = isset(self::STATUS[$status]) ? $status : 'active';
        if ($id === Auth::id() && $status !== 'active') {
            $this->back('شما نمی‌توانید حساب کاربری خودتان را غیرفعال کنید.');
        }
        // the installation must always keep at least one active super administrator: nobody can demote or deactivate the last one
        if ($row && !empty($row['is_super']) && (empty($role['is_super']) || $status !== 'active') && (int) Database::value("SELECT COUNT(*) FROM users u JOIN roles r ON r.id = u.role_id WHERE r.is_super = 1 AND u.status = 'active'") <= 1) {
            $this->back('این کاربر تنها مدیر کل سامانه‌ی فعال است؛ اول یک مدیر کل دیگر بسازید، بعد نقش یا وضعیت این کاربر را تغییر دهید.');
        }
        $data = [
            'name' => $d['name'], 'username' => $username, 'email' => $email ?: null, 'role_id' => $roleId, 'status' => $status, 'updated_at' => now(),
        ];
        if ($password !== '') {
            $data['password'] = password_hash($password, PASSWORD_DEFAULT);
            \App\Core\PasswordReset::purge($id ?? 0); // any recovery link sent earlier stops working
        }
        // the profile picture is uploaded through the media library (admin.js) and posted as a path
        $avatar = array_key_exists('avatar', $body) ? mb_substr(trim((string) $body['avatar']), 0, 500) : (string) ($row['avatar'] ?? '');
        $data['avatar'] = $avatar !== '' ? $avatar : null;
        if ($id) {
            Database::update('users', $data, 'id = ?', [$id]);
            if ($password !== '' && $id === Auth::id()) {
                \App\Core\Session::set('auth_pw', Auth::fingerprint($data['password'])); // the administrator's own session stays open
            }
            $action = 'update';
        } else {
            $data['created_at'] = now();
            $id = Database::insert('users', $data);
            $action = 'create';
        }
        $this->audit($action, 'user', (string) $id, ['username' => $username, 'role' => $role['slug']]);
        $this->redirect(admin_url('users/' . $id), $isNew ? 'کاربر جدید ساخته شد.' : 'کاربر ذخیره شد.');
    }

    private function delete(int $id): void
    {
        $this->protect('edit');
        $row = Database::fetch('SELECT u.*, r.is_super FROM users u LEFT JOIN roles r ON r.id = u.role_id WHERE u.id = ?', [$id]);
        if (!$row) {
            HttpException::abort(404, 'کاربر پیدا نشد.');
        }
        if ($id === Auth::id()) {
            $this->back('شما نمی‌توانید حساب کاربری خودتان را حذف کنید.');
        }
        if (!self::mayManage($row)) {
            $this->require('role.edit');
        }
        if (!empty($row['is_super']) && $row['status'] === 'active' && (int) Database::value("SELECT COUNT(*) FROM users u JOIN roles r ON r.id = u.role_id WHERE r.is_super = 1 AND u.status = 'active'") <= 1) {
            $this->back('این کاربر تنها مدیر کل سامانه‌ی فعال است و قابل حذف نیست؛ اول یک مدیر کل دیگر بسازید.');
        }
        Database::delete('users', 'id = ?', [$id]);
        $this->audit('delete', 'user', (string) $id, ['username' => $row['username']]);
        $this->redirect(admin_url('users'), 'کاربر حذف شد.');
    }
}
