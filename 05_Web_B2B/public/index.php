<?php
declare(strict_types=1);
/**
 * Front controller — every request for the site, the CMS pages, the form endpoints and the control panel lands here.
 *   /                     home page
 *   /{slug}               CMS page
 *   /form/{key}  (POST)   submit a public form
 *   /ADMIN (any case)     control panel
 *   /install              first-time setup (disabled once installed)
 */
require dirname(__DIR__) . '/app/bootstrap.php';

use App\Core\HttpException;
use App\Core\Request;
use App\Core\Session;
use App\Install\Installer;

$request = Request::capture();
$path = $request->path;

// HSTS, and only where it is true: this answer came over HTTPS. The browser then upgrades every later http:// visit by itself.
if (PHP_SAPI !== 'cli' && config('app.env') !== 'local' && Request::https()) {
    header('Strict-Transport-Security: max-age=2592000');
}

// Public pages are cacheable and session-less; sessions are only needed by the panel, the installer, POST requests and draft previews.
if ($request->isPost() || preg_match('#^/(admin|install)(/|$)#i', $path) || $request->query('preview') === '1') {
    Session::start();
}

try {
    if (!Installer::isInstalled() && !in_array($path, ['/install', '/form/contact', '/form/partner'], true) && !preg_match('#^/assets/#', $path)) {
        if (PHP_SAPI === 'cli') {
            exit("Not installed. Run: php bin/console.php install\n");
        }
        if (Installer::lockFile() && is_file(Installer::lockFile()) && !\App\Core\Database::connected()) {
            http_response_code(503);
            header('Retry-After: 300');
            $db = (array) config('db');
            echo \App\Core\View::fetch('install:dberror', [
                'hint' => \App\Core\Database::explainError(\App\Core\Database::$lastError),
                'detail' => config('app.debug') ? ['host' => (string) ($db['host'] ?? ''), 'name' => (string) ($db['name'] ?? ''), 'user' => (string) ($db['user'] ?? ''), 'error' => \App\Core\Database::$lastError] : null,
            ]);
            exit;
        }
        redirect('/install');
    }

    if (preg_match('#^/admin(/.*)?$#i', $path)) {
        $sub = preg_replace('#^/admin#i', '', $path) ?: '/';
        \App\Admin\Kernel::run($request, '/' . trim($sub, '/'));
        exit;
    }

    if ($path === '/install') {
        \App\Install\WebInstaller::handle($request);
        exit;
    }

    \App\Site\Site::run($request, $path);
} catch (HttpException $e) {
    http_response_code($e->status);
    if ($request->expectsJson()) {
        Request::json(['ok' => false, 'message' => $e->getMessage()], $e->status);
    }
    if (preg_match('#^/admin#i', $path)) {
        \App\Admin\Kernel::error($e);
        exit;
    }
    if ($e->status === 404) {
        $sd = \App\Site\SiteData::load();
        $html = \App\Core\Cache::remember('404.v' . \App\Core\Content::version(), static fn (): string => \App\Core\View::fetch('layout', ['sd' => $sd, 'isHome' => false, 'page' => ['title' => '404', 'title_en' => '404'], 'body' => \App\Core\View::fetch('404', ['sd' => $sd])]), 3600);
        echo $html;
        exit;
    }
    echo '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><title>' . h($e->status) . '</title></head><body style="font:16px/1.9 Vazirmatn,Tahoma,sans-serif;max-width:640px;margin:60px auto;padding:0 20px;color:#172232"><h1 style="color:#0C286E">' . h($e->status) . '</h1><p>' . h($e->getMessage() ?: 'خطا') . '</p><p><a href="/">بازگشت به صفحه اصلی</a></p></body></html>';
} catch (\PDOException $e) {
    \App\Core\Log::error('Database error: ' . $e->getMessage());
    http_response_code(500);
    // inside the control panel the way back leads to the panel, not to the public site
    $back = preg_match('#^/admin#i', $path) ? ['/ADMIN', 'بازگشت به کنترل پنل'] : ['/', 'بازگشت به صفحه اصلی'];
    echo '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><title>خطا</title></head><body style="font:16px/1.9 Vazirmatn,Tahoma,sans-serif;max-width:640px;margin:60px auto;padding:0 20px;color:#172232"><h1 style="color:#0C286E">خطای پایگاه داده</h1><p>' . (config('app.debug') ? h($e->getMessage()) : 'لطفاً کمی بعد تلاش کنید.') . '</p><p><a href="' . $back[0] . '">' . $back[1] . '</a></p></body></html>';
}
