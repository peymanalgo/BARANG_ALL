<?php
declare(strict_types=1);

namespace App\Install;

use App\Core\Config;
use App\Core\Database;
use App\Core\Request;
use App\Core\Validator;
use App\Core\View;

/** First-run setup page at /install (shown until storage/installed.lock exists). */
final class WebInstaller
{
    public static function handle(Request $req): never
    {
        if (Installer::isInstalled()) {
            echo View::fetch('install:done');
            exit;
        }
        $errors = [];
        $old = [];
        if ($req->isPost()) {
            $data = $req->all();
            $v = Validator::make($data, [
                'db_host' => 'required|max:120', 'db_port' => 'required|int', 'db_name' => 'required|max:120', 'db_user' => 'required|max:120', 'db_pass' => 'max:120',
                'admin_name' => 'required|max:120', 'admin_username' => 'required|regex:[A-Za-z0-9_.-]{3,60}', 'admin_email' => 'required|email', 'admin_password' => 'required|min:8',
            ], [
                'db_host' => 'میزبان دیتابیس', 'db_port' => 'پورت', 'db_name' => 'نام دیتابیس', 'db_user' => 'نام کاربری دیتابیس', 'db_pass' => 'رمز دیتابیس',
                'admin_name' => 'نام مدیر', 'admin_username' => 'نام کاربری مدیر', 'admin_email' => 'ایمیل مدیر', 'admin_password' => 'رمز عبور مدیر',
            ]);
            $old = array_map('strval', array_intersect_key($data, array_flip(['db_host', 'db_port', 'db_name', 'db_user', 'admin_name', 'admin_username', 'admin_email'])));
            if ($v->fails()) {
                $errors = $v->errors();
            } else {
                $db = ['host' => $data['db_host'], 'port' => (int) $data['db_port'], 'name' => $data['db_name'], 'user' => $data['db_user'], 'pass' => (string) ($data['db_pass'] ?? '')];
                try {
                    Config::set('db', $db + Config::get('db'));
                    Database::pdo();
                    Installer::install($db, [
                        'name' => $data['admin_name'], 'username' => $data['admin_username'], 'email' => $data['admin_email'], 'password' => $data['admin_password'],
                    ]);
                    self::writeEnv($db);
                    header('Location: /ADMIN?installed=1');
                    exit;
                } catch (\PDOException $e) {
                    $errors['db'] = 'اتصال به دیتابیس ممکن نیست: ' . ($e->getCode() === 1049 ? 'دیتابیس با این نام وجود ندارد.' : ($e->getCode() === 1045 ? 'نام کاربری یا رمز عبور اشتباه است.' : 'میزبان/پورت را بررسی کنید.'));
                    \App\Core\Log::error('install: ' . $e->getMessage());
                } catch (\Throwable $e) {
                    $errors['db'] = $e->getMessage();
                    \App\Core\Log::error('install: ' . $e->getMessage());
                }
            }
        }
        $defaults = $old + [
            'db_host' => (string) Config::get('db.host'), 'db_port' => (string) Config::get('db.port'), 'db_name' => (string) Config::get('db.name'), 'db_user' => (string) Config::get('db.user'),
            'admin_name' => (string) Config::get('admin.name'), 'admin_username' => (string) Config::get('admin.username'), 'admin_email' => (string) Config::get('admin.email'),
        ];
        echo View::fetch('install:setup', ['errors' => $errors, 'd' => $defaults, 'requirements' => Installer::requirements()]);
        exit;
    }

    /**
     * Write the .env file with the database details and the address the installer was opened from.
     * @param array{host: string, port: int, name: string, user: string, pass: string} $db
     */
    private static function writeEnv(array $db): void
    {
        $https = (isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== '' && $_SERVER['HTTPS'] !== 'off')
            || ((int) ($_SERVER['SERVER_PORT'] ?? 0) === 443)
            || (strtolower((string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https');
        $host = preg_replace('/[^A-Za-z0-9.\-:\[\]]/', '', (string) ($_SERVER['HTTP_HOST'] ?? '')) ?: 'localhost';
        // Values are stored raw; wrap in quotes only when they contain spaces or a leading "#".
        $val = static function (string $v): string {
            if ($v === '' || (trim($v) === $v && $v[0] !== '#' && !str_starts_with($v, '"') && !str_starts_with($v, "'"))) {
                return $v;
            }
            return '"' . $v . '"';
        };
        $lines = [
            '# Written by the BARANG installer on ' . date('Y-m-d H:i') . ' — review APP_URL and SESSION_SECURE, then keep this file private.',
            'APP_NAME="BARANG B2B"',
            'APP_ENV=production',
            'APP_DEBUG=false',
            'APP_URL=' . ($https ? 'https' : 'http') . '://' . $host,
            'APP_TIMEZONE=Asia/Tehran',
            '',
            'DB_HOST=' . $val($db['host']),
            'DB_PORT=' . $db['port'],
            'DB_NAME=' . $val($db['name']),
            'DB_USER=' . $val($db['user']),
            'DB_PASS=' . $val($db['pass']),
            '',
            'SESSION_SECURE=' . ($https ? '1' : '0'),
            '',
        ];
        @file_put_contents(APP_ROOT . '/.env', implode("\n", $lines));
    }
}
