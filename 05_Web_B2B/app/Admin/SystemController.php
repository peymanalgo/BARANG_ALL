<?php
declare(strict_types=1);

namespace App\Admin;

use App\Core\Audit;
use App\Core\Auth;
use App\Core\Cache;
use App\Core\Content;
use App\Core\Database;
use App\Core\HttpException;
use App\Core\Log;
use App\Core\Mail;
use App\Core\Router;
use App\Core\Backup;
use App\Install\Installer;

/** Upkeep: cache, database backup, e-mail check, maintenance switch, environment and logs. */
final class SystemController extends Controller
{
    protected string $perm = 'system';
    protected string $title = 'نگهداشت سامانه';
    protected string $nav = 'system';

    public function routes(Router $router): void
    {
        $router->get('/system', fn () => $this->index());
        $router->post('/system/cache', fn () => $this->clearCache());
        $router->get('/system/backup', fn () => $this->backup());
        $router->post('/system/test-email', fn () => $this->testEmail());
        $router->post('/system/maintenance', fn () => $this->maintenance());
        $router->post('/system/clear-logs', fn () => $this->clearLogs());
    }

    private function index(): void
    {
        $this->protect();
        $isSuper = Auth::isSuper();
        $logs = [];
        if ($isSuper) {
            foreach (glob(STORAGE_PATH . '/logs/*.log') ?: [] as $file) {
                $logs[basename($file)] = ['size' => (int) filesize($file), 'time' => date('Y-m-d H:i', (int) filemtime($file)), 'lines' => self::tail($file, 200)];
            }
            krsort($logs);
        }
        $cacheFiles = glob(STORAGE_PATH . '/cache/*.cache') ?: [];
        $this->render('system/index', [
            'isSuper' => $isSuper,
            'requirements' => Installer::requirements(),
            'limits' => ['upload_max_filesize' => (string) ini_get('upload_max_filesize'), 'post_max_size' => (string) ini_get('post_max_size'), 'memory_limit' => (string) ini_get('memory_limit'),
                'max_input_vars' => (string) ini_get('max_input_vars'), 'max_execution_time' => (string) ini_get('max_execution_time'), 'opcache' => function_exists('opcache_get_status') && (bool) ini_get('opcache.enable')],
            'gzip' => function_exists('gzencode'),
            'mailFrom' => (string) config('mail.from'),
            'maintenance' => (int) Database::value("SELECT value FROM settings WHERE `grp` = 'site' AND `name` = 'maintenance'"),
            'cache' => ['files' => count($cacheFiles), 'bytes' => array_sum(array_map(static fn (string $f): int => (int) filesize($f), $cacheFiles))],
            'uploads' => self::dirSize(PUBLIC_PATH . '/media/uploads'),
            'storage' => self::dirSize(STORAGE_PATH),
            'tables' => (int) Database::value('SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE()'),
            'dbSize' => (string) Database::value("SELECT ROUND(SUM(data_length + index_length) / 1048576, 1) FROM information_schema.tables WHERE table_schema = DATABASE()"),
            'schemaVersion' => Installer::SCHEMA_VERSION,
            'appVersion' => APP_VERSION,
            'logs' => $logs,
        ]);
    }

    private function clearCache(): void
    {
        $this->protect('edit');
        Cache::forget();
        Content::bump();
        $this->audit('cache', 'system', null);
        $this->redirect(admin_url('system'), 'کش صفحات خالی شد؛ صفحات با اولین بازدید دوباره ساخته می‌شوند.');
    }

    private function backup(): never
    {
        $this->protect();
        if (!Auth::isSuper()) {
            HttpException::abort(403, 'دانلود پشتیبان دیتابیس فقط برای مدیر کل سامانه ممکن است.');
        }
        $this->audit('backup', 'system', null);
        Backup::download();
    }

    private function testEmail(): void
    {
        $this->protect('edit');
        $to = $this->str('to');
        if (!filter_var($to, FILTER_VALIDATE_EMAIL)) {
            $this->back('یک نشانی ایمیل معتبر وارد کنید.', ['to' => 'نشانی ایمیل معتبر نیست.'], $this->body());
        }
        $r = Mail::send($to, '[' . config('app.name') . '] ایمیل آزمایشی', "این ایمیل از کنترل‌پنل " . app_url() . " ارسال شده است.\nاگر آن را دریافت کرده‌اید، ارسال ایمیل (اعلان فرم‌ها و بازیابی رمز) روی هاست کار می‌کند.\nزمان: " . jalali(now()));
        $this->audit('testmail', 'system', null, ['to' => $to, 'ok' => $r['ok']]);
        if (!$r['ok']) {
            Log::error('test mail failed: ' . $r['error']);
            // the exact reason is in the log; the flash shows it without the server paths an exception message may carry
            $this->redirect(admin_url('system'), null, 'ارسال ناموفق بود: ' . str_replace(dirname(__DIR__, 2), '…', (string) $r['error']) . ' — مقدار MAIL_FROM در .env و پشتیبانی تابع mail روی هاست را بررسی کنید.');
        }
        $this->redirect(admin_url('system'), 'ایمیل آزمایشی به ' . $to . ' ارسال شد؛ صندوق ورودی و پوشه هرزنامه را بررسی کنید.');
    }

    private function maintenance(): void
    {
        $this->protect('edit');
        $on = $this->bool('on') ? '1' : '0';
        Database::exec('INSERT INTO settings (grp, name, value) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE value = ?', ['site', 'maintenance', $on, $on]);
        Cache::forget('maint');
        Content::bump();
        $this->audit($on ? 'maintenance_on' : 'maintenance_off', 'system', null);
        $this->redirect(admin_url('system'), $on ? 'حالت تعطیلی روشن شد؛ بازدیدکنندگان صفحه «در حال به‌روزرسانی» می‌بینند.' : 'حالت تعطیلی خاموش شد؛ سایت عادی نمایش داده می‌شود.');
    }

    private function clearLogs(): void
    {
        $this->protect('edit');
        if (!Auth::isSuper()) {
            HttpException::abort(403, 'پاک‌کردن لاگ‌ها فقط برای مدیر کل سامانه ممکن است.');
        }
        $n = 0;
        foreach (glob(STORAGE_PATH . '/logs/*.log') ?: [] as $file) {
            if (is_writable($file) && file_put_contents($file, '') !== false) {
                $n++;
            }
        }
        $this->audit('clearlogs', 'system', null, ['files' => $n]);
        $this->redirect(admin_url('system'), fa_num($n) . ' فایل لاگ خالی شد.');
    }

    private static function dirSize(string $dir): int
    {
        $size = 0;
        try {
            foreach (new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($dir, \FilesystemIterator::SKIP_DOTS)) as $f) {
                $size += $f->getSize();
            }
        } catch (\Throwable $e) {
            // unreadable folder: report what we could count
        }
        return $size;
    }

    /** @return string[] last $n lines, newest last */
    private static function tail(string $file, int $n): array
    {
        $lines = [];
        $fp = @fopen($file, 'rb');
        if (!$fp) {
            return $lines;
        }
        $size = (int) filesize($file);
        $chunk = '';
        $pos = max(0, $size - 262144);
        fseek($fp, $pos);
        $chunk = (string) fread($fp, $size - $pos);
        fclose($fp);
        $lines = array_slice(preg_split('/\r?\n/', rtrim($chunk)) ?: [], -$n);
        return array_map(static fn (string $l): string => mb_substr($l, 0, 400), $lines);
    }
}
