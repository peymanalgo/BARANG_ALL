<?php
declare(strict_types=1);

namespace App\Admin;

use App\Core\Audit;
use App\Core\Auth;
use App\Core\Database;
use App\Core\HttpException;
use App\Core\Router;

final class AuthController extends Controller
{
    public function routes(Router $router): void
    {
        $router->get('/login', fn () => $this->login());
        $router->post('/login', fn () => $this->doLogin());
        $router->get('/logout', fn () => redirect(admin_url())); // a plain link must not be able to sign anybody out
        $router->post('/logout', fn () => $this->logout());
        $router->get('/forgot', fn () => $this->forgotPage());
        $router->post('/forgot', fn () => $this->sendReset());
        $router->get('/reset', fn () => $this->resetPage());
        $router->post('/reset', fn () => $this->doReset());
        $router->get('/profile', fn () => $this->profile());
        $router->post('/profile', fn () => $this->saveProfile());
    }

    /* ---------------------------------------------------------- password recovery */

    private function forgotPage(): void
    {
        if (Auth::check()) {
            redirect(admin_url('profile'));
        }
        echo \App\Core\View::fetch('admin:forgot', [
            'error' => \App\Core\Session::flash('reset_error'), 'ok' => \App\Core\Session::flash('reset_ok'), 'login' => (string) \App\Core\Session::flash('reset_login'), 'logo' => $this->logo(),
        ]);
    }

    private function sendReset(): void
    {
        $this->req->validateCsrf();
        $login = $this->req->string('login');
        $ip = client_ip();
        // Same answer whether or not the account exists, so the page cannot be used to probe user names.
        $generic = 'اگر حسابی با این مشخصات و نشانی ایمیل داشته باشد، لینک بازیابی برایش ارسال شد.';
        $key = 'rl.reset.' . md5($ip);
        if ((int) (\App\Core\Cache::get($key) ?? 0) >= 5) {
            \App\Core\Session::flash('reset_error', 'تعداد درخواست‌ها بیش از حد مجاز است؛ کمی بعد دوباره تلاش کنید.');
            redirect(admin_url('forgot'));
        }
        \App\Core\Cache::put($key, (string) ((int) (\App\Core\Cache::get($key) ?? 0) + 1), 600);
        if ((string) config('mail.from') === '') {
            \App\Core\Session::flash('reset_error', 'ارسال ایمیل روی این سرور تنظیم نشده است (MAIL_FROM خالی است)؛ از مدیر سامانه بخواهید رمز شما را از بخش «کاربران» تغییر دهد.');
            redirect(admin_url('forgot'));
        }
        \App\Core\PasswordReset::gc();
        $user = Database::fetch('SELECT * FROM users WHERE status = \'active\' AND (username = ? OR email = ?)', [$login, $login]);
        if ($user && filter_var((string) $user['email'], FILTER_VALIDATE_EMAIL)) {
            $token = \App\Core\PasswordReset::issue($user, $ip);
            $link = app_url('/ADMIN/reset?token=' . $token);
            $r = \App\Core\Mail::send((string) $user['email'], '[' . config('app.name') . '] بازیابی رمز عبور کنترل پنل',
                "سلام {$user['name']},\n\nدرخواستی برای تنظیم رمز عبور جدید حساب «{$user['username']}» ثبت شده است.\nبرای انتخاب رمز جدید روی این لینک کلیک کنید (تا ۳۰ دقیقه معتبر است و فقط یک‌بار استفاده می‌شود):\n\n{$link}\n\nاگر این درخواست از شما نیست، این ایمیل را نادیده بگیرید؛ رمز فعلی تغییری نمی‌کند.\n\n--\n" . config('app.name'));
            \App\Core\Log::write('auth', 'Password reset requested for "' . $user['username'] . '" from ' . $ip . ' — mail ' . ($r['ok'] ? 'sent' : 'FAILED: ' . $r['error']));
            // a failed send stays in the log: the page gives the same generic answer as for an unknown account (no probing of user names)
            if (!$r['ok']) {
                \App\Core\Session::flash('reset_ok', $generic);
                redirect(admin_url('forgot'));
            }
        } else {
            \App\Core\Log::write('auth', 'Password reset requested for unknown/inactive account "' . $login . '" from ' . $ip);
        }
        \App\Core\Session::flash('reset_ok', $generic);
        redirect(admin_url('forgot'));
    }

    private function resetPage(string|null $error = null): void
    {
        $token = trim((string) $this->req->input('token', ''));
        $row = \App\Core\PasswordReset::find($token);
        $error ??= \App\Core\Session::flash('reset_error');
        echo \App\Core\View::fetch('admin:reset', ['error' => $error, 'token' => $token, 'valid' => (bool) $row, 'logo' => $this->logo()]);
    }

    private function doReset(): void
    {
        $this->req->validateCsrf();
        $token = trim((string) $this->req->input('token', ''));
        $row = \App\Core\PasswordReset::find($token);
        if (!$row) {
            \App\Core\Session::flash('reset_error', 'این لینک معتبر نیست یا منقضی شده است؛ لینک جدید درخواست کنید.');
            redirect(admin_url('forgot'));
        }
        $password = (string) $this->req->input('password', '');
        if (strlen($password) < 8) {
            $this->resetPage('رمز عبور باید حداقل ۸ کاراکتر باشد.');
            exit;
        }
        if ($password !== $this->req->string('password_confirm')) {
            $this->resetPage('تکرار رمز عبور با رمز جدید یکسان نیست.');
            exit;
        }
        $user = Database::fetch('SELECT * FROM users WHERE id = ?', [(int) $row['user_id']]);
        if (!$user || $user['status'] !== 'active') {
            HttpException::abort(403, 'این حساب کاربری غیرفعال است.');
        }
        Database::update('users', ['password' => password_hash($password, PASSWORD_DEFAULT), 'updated_at' => now()], 'id = ?', [$user['id']]);
        \App\Core\PasswordReset::consume((int) $row['id']);
        \App\Core\PasswordReset::purge((int) $user['id']);
        \App\Core\Session::regenerate();
        \App\Core\Session::set('auth_id', (int) $user['id']);
        \App\Core\Session::set('auth_time', time());
        \App\Core\Session::set('auth_pw', Auth::fingerprint((string) Database::value('SELECT password FROM users WHERE id = ?', [(int) $user['id']])));
        \App\Core\Session::forget('_csrf');
        Audit::log('password', 'user', (string) $user['id'], ['via' => 'reset']);
        \App\Core\Session::flash('ok', 'رمز عبور جدید ذخیره شد و وارد کنترل پنل هستید.');
        redirect(admin_url());
    }

    private function logo(): string
    {
        try {
            $v = Database::value("SELECT value FROM settings WHERE `grp` = 'header' AND `name` = 'logo'");
            $v = $v ? json_decode((string) $v, true) : null;
            return is_string($v) && $v !== '' ? $v : '/media/seed/brand/logo.webp';
        } catch (\Throwable $e) {
            return '/media/seed/brand/logo.webp';
        }
    }

    private function login(): void
    {
        if (Auth::check()) {
            redirect(admin_url());
        }
        $error = \App\Core\Session::flash('login_error');
        $next = $this->nextUrl();
        echo \App\Core\View::fetch('admin:login', ['req' => $this->req, 'error' => $error, 'next' => $next, 'username' => (string) \App\Core\Session::flash('login_user'), 'installed' => $this->req->query('installed') === '1', 'logo' => $this->logo()]);
    }

    private function nextUrl(): string
    {
        $next = (string) $this->req->input('next', admin_url());
        // only a path inside the panel: "//host" and the "\\\\host" form browsers normalise to it are rejected, as are control characters
        if (!str_starts_with($next, '/') || str_starts_with($next, '//') || strpbrk($next, "\\\\\r\n\t") !== false) {
            $next = admin_url();
        }
        return $next;
    }

    private function doLogin(): void
    {
        if (Auth::check()) {
            redirect(admin_url());
        }
        $this->req->validateCsrf();
        $username = $this->req->string('username');
        $password = (string) $this->req->input('password', '');
        $next = $this->nextUrl();
        $r = Auth::attempt($username, $password);
        if (!$r['ok']) {
            \App\Core\Session::flash('login_error', $r['message']);
            \App\Core\Session::flash('login_user', $username);
            redirect(admin_url('login') . '?next=' . rawurlencode($next));
        }
        redirect($next);
    }

    private function logout(): void
    {
        $this->req->validateCsrf();
        Auth::logout();
        \App\Core\Session::flash('ok', 'از حساب کاربری خارج شدید.');
        redirect(admin_url('login'));
    }

    private function profile(): void
    {
        $this->require('dashboard.view');
        $u = Auth::user();
        $this->title = 'پروفایل من';
        $this->render('profile', [
            'u' => $u,
            'perms' => Database::fetchAll('SELECT p.`key`, p.label, p.grp FROM permissions p LEFT JOIN role_permissions rp ON rp.permission_id = p.id WHERE rp.role_id = ? OR ? = 1 ORDER BY p.sort, p.id', [(int) $u['role_id'], (int) ($u['is_super'] ?? 0)]),
            'logins' => Database::fetchAll('SELECT success, ip, created_at FROM login_attempts WHERE username = ? ORDER BY id DESC LIMIT 8', [$u['username']]),
        ]);
    }

    private function saveProfile(): void
    {
        $this->require('dashboard.view');
        $this->req->validateCsrf();
        $u = Auth::user();
        [$ok, $d, $errors] = $this->validate($this->req->body, ['name' => 'required|max:120', 'email' => 'nullable|email|max:190', 'password' => 'nullable|min:8'], ['name' => 'نام و نام خانوادگی', 'email' => 'ایمیل', 'password' => 'رمز عبور جدید']);
        $email = (string) ($d['email'] ?? '');
        if ($email !== '' && Database::value('SELECT id FROM users WHERE email = ? AND id <> ?', [$email, $u['id']])) {
            $ok = false;
            $errors['email'] = 'این ایمیل قبلاً برای کاربر دیگری ثبت شده است.';
        }
        $new = (string) $this->req->input('password', '');
        if ($new !== '') {
            if (strlen($new) > 100) {
                $ok = false;
                $errors['password'] = 'رمز عبور حداکثر ۱۰۰ کاراکتر است.';
            }
            if ($new !== $this->req->string('password_confirm')) {
                $ok = false;
                $errors['password_confirm'] = 'تکرار رمز عبور با رمز جدید یکسان نیست.';
            }
            if (!password_verify($this->req->string('current_password'), (string) $u['password'])) {
                $ok = false;
                $errors['current_password'] = 'رمز عبور فعلی درست نیست.';
            }
        }
        if (!$ok) {
            $this->back('لطفاً خطاهای فرم را برطرف کنید.', $errors, $this->body());
        }
        $data = ['name' => $d['name'], 'email' => $email !== '' ? $email : null, 'updated_at' => now()];
        if ($new !== '') {
            $data['password'] = password_hash($new, PASSWORD_DEFAULT);
            \App\Core\PasswordReset::purge((int) $u['id']);
            \App\Core\Session::regenerate(); // fresh session id after a password change
            \App\Core\Session::set('auth_pw', Auth::fingerprint($data['password'])); // this session stays open, the account's other sessions close
        }
        Database::update('users', $data, 'id = ?', [$u['id']]);
        $this->audit($new !== '' ? 'password' : 'profile', 'user', (string) $u['id']);
        $this->redirect(admin_url('profile'), 'پروفایل با موفقیت به‌روزرسانی شد.');
    }
}
