<?php
declare(strict_types=1);

/**
 * Application bootstrap: constants, autoloading, error handling.
 * Everything is plain PHP — no Composer required, so the project can be uploaded to any shared host.
 */

$appRoot = getenv('APP_ROOT') ?: dirname(__DIR__);
define('APP_ROOT', rtrim($appRoot, '/\\'));
define('APP_PATH', APP_ROOT . '/app');
define('PUBLIC_PATH', APP_ROOT . '/public');
define('STORAGE_PATH', APP_ROOT . '/storage');
define('APP_VERSION', '1.0.0');

require APP_PATH . '/Core/Env.php';
App\Core\Env::load(APP_ROOT . '/.env');

require APP_PATH . '/helpers.php';

spl_autoload_register(static function (string $class): void {
    if (strncmp($class, 'App\\', 4) === 0) {
        $file = APP_PATH . '/' . str_replace('\\', '/', substr($class, 4)) . '.php';
        if (is_file($file)) {
            require $file;
        }
    }
});

App\Core\Config::init(require dirname(__DIR__) . '/config/config.php');

date_default_timezone_set(config('app.timezone', 'Asia/Tehran'));
mb_internal_encoding('UTF-8');

// Make sure the storage folders exist (they are created empty in the repository).
foreach ([STORAGE_PATH . '/cache', STORAGE_PATH . '/logs', PUBLIC_PATH . '/media/uploads'] as $dir) {
    if (!is_dir($dir)) {
        @mkdir($dir, 0775, true);
    }
}

error_reporting(E_ALL);
ini_set('display_errors', config('app.debug') ? '1' : '0');
ini_set('log_errors', '1');
if (config('app.debug')) {
    ini_set('error_log', STORAGE_PATH . '/logs/php-error.log');
}

set_error_handler(static function (int $no, string $str, string $file = '', int $line = 0): bool {
    if (!(error_reporting() & $no)) {
        return false; // @-suppressed
    }
    throw new \ErrorException($str, 0, $no, $file, $line);
});

set_exception_handler(static function (\Throwable $e): void {
    App\Core\Log::error(sprintf("%s: %s in %s:%d\n%s", get_class($e), $e->getMessage(), $e->getFile(), $e->getLine(), $e->getTraceAsString()));
    http_response_code($e instanceof App\Core\HttpException ? $e->status : 500);
    if (PHP_SAPI === 'cli') {
        fwrite(STDERR, (string) $e . "\n");
        exit(1);
    }
    if (App\Core\Request::wantsJson()) {
        App\Core\Request::json(['ok' => false, 'message' => config('app.debug') ? $e->getMessage() : 'Server error'], App\Core\HttpException::statusOf($e));
    }
    $debug = (bool) config('app.debug');
    $status = App\Core\HttpException::statusOf($e);
    http_response_code($status);
    // inside the control panel the way back leads to the panel, not to the public site
    $isAdmin = (bool) preg_match('#^/admin#i', (string) parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH));
    $back = $isAdmin ? '/ADMIN' : '/';
    $backLabel = $isAdmin ? 'بازگشت به کنترل پنل' : 'بازگشت به صفحه اصلی';
    $title = $status === 404 ? 'صفحه یافت نشد' : 'خطای سرور';
    $message = $status === 404 ? 'صفحه یا آدرس مورد نظر وجود ندارد.' : 'در پردازش درخواست مشکلی پیش آمد. لطفاً کمی بعد تلاش کنید.';
    $detail = $debug ? '<pre style="direction:ltr;text-align:left;white-space:pre-wrap;background:#fff4f4;border:1px solid #f3c2c2;padding:14px;font:12px/1.6 Consolas,monospace">' . h((string) $e) . '</pre>' : '';
    echo '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' . h($title) . '</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#F5F1E8;color:#172232;font:16px/1.9 Vazirmatn,Tahoma,sans-serif}main{max-width:640px;padding:40px;text-align:center}h1{color:#0C286E;font-size:32px;margin:0 0 12px}p{margin:0 0 16px}a{color:#0C286E}</style></head><body><main><h1>' . h($title) . '</h1><p>' . h($message) . '</p><p><a href="' . $back . '">' . $backLabel . '</a></p>' . $detail . '</main></body></html>';
    exit(1);
});

register_shutdown_function(static function (): void {
    $e = error_get_last();
    if ($e && in_array($e['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR], true)) {
        App\Core\Log::error(sprintf('Fatal: %s in %s:%d', $e['message'], $e['file'], $e['line']));
    }
});

// Installed copies pick up tables/permissions added by a newer code version on the first request after the upload.
if (is_file(STORAGE_PATH . '/installed.lock')) {
    App\Install\Installer::ensureSchema();
}
