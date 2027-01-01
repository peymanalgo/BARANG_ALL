<?php
declare(strict_types=1);

namespace App\Core;

/** Session-based authentication with role/permission checks. */
final class Auth
{
    public static ?array $user = null;
    private static ?array $permissions = null;

    public static function user(): ?array
    {
        if (self::$user !== null) {
            return self::$user;
        }
        if (PHP_SAPI === 'cli') {
            return null;
        }
        $id = (int) Session::get('auth_id', 0);
        if ($id <= 0) {
            return self::$user = null;
        }
        $user = Database::fetch('SELECT u.*, r.name AS role_name, r.slug AS role_slug, r.is_super FROM users u LEFT JOIN roles r ON r.id = u.role_id WHERE u.id = ?', [$id]);
        if (!$user || $user['status'] !== 'active') {
            Session::forget('auth_id');
            return self::$user = null;
        }
        // the session remembers the password it was opened with: changing the password closes every other session of the account
        $fp = self::fingerprint((string) $user['password']);
        $known = (string) Session::get('auth_pw', '');
        if ($known === '') {
            Session::set('auth_pw', $fp);
        } elseif (!hash_equals($known, $fp)) {
            Session::forget('auth_id');
            Session::forget('auth_pw');
            return self::$user = null;
        }
        return self::$user = $user;
    }

    /** Short fingerprint of a password hash, kept in the session (never the hash itself). */
    public static function fingerprint(string $passwordHash): string
    {
        return hash('sha256', $passwordHash);
    }

    public static function check(): bool
    {
        return self::user() !== null;
    }

    public static function id(): int
    {
        return (int) (self::user()['id'] ?? 0);
    }

    public static function isSuper(): bool
    {
        return (bool) (self::user()['is_super'] ?? false);
    }

    /** @return string[] */
    public static function permissions(): array
    {
        if (self::$permissions !== null) {
            return self::$permissions;
        }
        $u = self::user();
        if (!$u) {
            return self::$permissions = [];
        }
        if (!empty($u['is_super'])) {
            return self::$permissions = array_column(Database::fetchAll('SELECT `key` FROM permissions'), 'key');
        }
        return self::$permissions = array_column(Database::fetchAll('SELECT p.`key` FROM permissions p JOIN role_permissions rp ON rp.permission_id = p.id WHERE rp.role_id = ?', [$u['role_id']]), 'key');
    }

    public static function can(string $permission): bool
    {
        return in_array($permission, self::permissions(), true);
    }

    public static function canAny(array $permissions): bool
    {
        return (bool) array_intersect($permissions, self::permissions());
    }

    public static function require(string $permission): void
    {
        if (!self::check()) {
            if (Request::wantsJson()) {
                Request::json(['ok' => false, 'message' => 'نشست شما منقضی شده است؛ لطفاً دوباره وارد شوید.', 'login' => true], 401);
            }
            $target = rawurlencode($_SERVER['REQUEST_URI'] ?? '/ADMIN');
            redirect('/ADMIN/login?next=' . $target);
        }
        if (!self::can($permission)) {
            HttpException::abort(403, 'شما به این بخش دسترسی ندارید.');
        }
    }

    /** @return array{ok: bool, message: string} */
    public static function attempt(string $login, string $password): array
    {
        $login = trim($login);
        $ip = client_ip();
        if (self::throttled($login, $ip)) {
            return ['ok' => false, 'message' => 'تعداد تلاش‌های ناموفق بیش از حد مجاز است. لطفاً ۱۵ دقیقه بعد دوباره تلاش کنید.'];
        }
        $user = Database::fetch('SELECT * FROM users WHERE username = ? OR email = ?', [$login, $login]);
        if (!$user || !password_verify($password, (string) $user['password'])) {
            Database::insert('login_attempts', ['username' => mb_substr($login, 0, 60), 'ip' => $ip, 'success' => 0, 'created_at' => now()]);
            Log::write('auth', 'Failed login for "' . $login . '" from ' . $ip);
            return ['ok' => false, 'message' => 'نام کاربری یا رمز عبور اشتباه است.'];
        }
        if ($user['status'] !== 'active') {
            return ['ok' => false, 'message' => 'این حساب کاربری غیرفعال شده است.'];
        }
        if (password_needs_rehash((string) $user['password'], PASSWORD_DEFAULT)) {
            Database::update('users', ['password' => password_hash($password, PASSWORD_DEFAULT)], 'id = ?', [$user['id']]);
        }
        Session::regenerate();
        Session::set('auth_id', (int) $user['id']);
        Session::set('auth_time', time());
        Session::set('auth_pw', self::fingerprint((string) $user['password']));
        Session::forget('_csrf');
        Database::exec('DELETE FROM login_attempts WHERE username = ? OR (ip = ? AND success = 1)', [$login, $ip]);
        Database::insert('login_attempts', ['username' => $user['username'], 'ip' => $ip, 'success' => 1, 'created_at' => now()]);
        Database::update('users', ['last_login_at' => now(), 'last_login_ip' => $ip], 'id = ?', [$user['id']]);
        Audit::log('login', 'user', (string) $user['id']);
        return ['ok' => true, 'message' => ''];
    }

    public static function logout(): void
    {
        if (self::id()) {
            Audit::log('logout', 'user', (string) self::id());
        }
        Session::forget('auth_id');
        Session::forget('auth_pw');
        Session::regenerate();
        self::$user = null;
        self::$permissions = null;
    }

    /** Admin inactivity timeout. Without an argument it is the session lifetime of the configuration (minutes), so the two cannot disagree. */
    public static function touch(?int $timeoutMinutes = null): void
    {
        $timeoutMinutes ??= max(1, (int) config('session.lifetime'));
        $t = (int) Session::get('auth_time', 0);
        if ($t > 0 && (time() - $t) > $timeoutMinutes * 60) {
            self::logout();
            return;
        }
        if (self::check()) {
            Session::set('auth_time', time());
        }
    }

    private static function throttled(string $login, string $ip): bool
    {
        Database::exec('DELETE FROM login_attempts WHERE created_at < ?', [date('Y-m-d H:i:s', time() - 86400)]);
        $since = date('Y-m-d H:i:s', time() - 900);
        $byUser = (int) Database::value('SELECT COUNT(*) FROM login_attempts WHERE success = 0 AND username = ? AND created_at >= ?', [$login, $since]);
        $byIp = (int) Database::value('SELECT COUNT(*) FROM login_attempts WHERE success = 0 AND ip = ? AND created_at >= ?', [$ip, $since]);
        return $byUser >= 5 || $byIp >= 30;
    }
}
