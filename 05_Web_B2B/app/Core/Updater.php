<?php
declare(strict_types=1);

namespace App\Core;

use ZipArchive;

/**
 * Self-update from a zip package (GitHub release asset, direct URL or an upload through the panel).
 * Only the code paths in APPLY are replaced; .env, storage/ and public/media/uploads are never touched.
 * The previous version is kept under storage/updates/prev-<time>/ so it can be restored with one click.
 */
final class Updater
{
    private const DIR = STORAGE_PATH . '/updates';
    private const TTL = 3600;
    public const MAX_KEEP = 3;

    /** Code paths that an update package may replace (prefix match). */
    public const APPLY = ['app', 'bin', 'config', 'database', 'docker', 'public/index.php', 'public/.htaccess', 'public/.user.ini', 'public/assets', 'public/media/seed', 'public/media/film',
        '.htaccess', '.env.example', 'README.md', 'DEPLOY-DirectAdmin.md', 'Dockerfile', 'docker-compose.yml', '.dockerignore', '.gitignore'];
    /** Paths no package may ever write to. */
    private const NEVER = ['.env', 'storage', 'public/media/uploads', 'public/index.php.bak'];

    public static function current(): string
    {
        return (string) APP_VERSION;
    }

    /* ------------------------------------------------------------------ settings + feed */

    /** @return array{repo: string, asset: string, token: string} */
    public static function settings(): array
    {
        $s = is_file(self::DIR . '/update.json') ? (json_decode((string) file_get_contents(self::DIR . '/update.json'), true) ?: []) : [];
        return ['repo' => (string) ($s['repo'] ?? 'peymanalgo/BARANG_ALL'), 'asset' => (string) ($s['asset'] ?? 'b2b-site.zip'), 'token' => (string) ($s['token'] ?? '')];
    }

    public static function saveSettings(array $s): void
    {
        self::ensureDir(self::DIR);
        $cur = self::settings();
        $s = ['repo' => trim((string) ($s['repo'] ?? $cur['repo'])), 'asset' => trim((string) ($s['asset'] ?? $cur['asset'])), 'token' => trim((string) ($s['token'] ?? $cur['token']))];
        file_put_contents(self::DIR . '/update.json', json_encode($s, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), LOCK_EX);
        @chmod(self::DIR . '/update.json', 0600);
        @unlink(self::DIR . '/latest.json');
    }

    /** Requirements for updating from the panel. @return array<string, array{ok: bool, label: string}> */
    public static function requirements(): array
    {
        return [
            'zip' => ['ok' => class_exists(ZipArchive::class), 'label' => 'افزونه‌ی zip (بازکردن بسته‌ی به‌روزرسانی)'],
            'http' => ['ok' => function_exists('curl_init') || (bool) ini_get('allow_url_fopen'), 'label' => 'دانلود از اینترنت (curl یا allow_url_fopen)'],
            'https' => ['ok' => extension_loaded('openssl') || function_exists('curl_init'), 'label' => 'اتصال HTTPS به GitHub'],
            'writable' => ['ok' => is_writable(APP_ROOT), 'label' => 'پوشه‌ی پروژه برای جایگزینی فایل‌ها قابل نوشتن'],
            'storage' => ['ok' => is_writable(STORAGE_PATH), 'label' => 'پوشه‌ی storage برای نگهداری نسخه‌ی قبلی'],
        ];
    }

    /** Latest GitHub release (cached for an hour). @return array{ok: bool, error?: string, tag?: string, version?: string, name?: string, body?: string, date?: string, url?: string, assets?: array<int, array{name: string, url: string, size: int, digest: string}>, newer?: bool} */
    public static function latest(bool $refresh = false): array
    {
        $cache = self::DIR . '/latest.json';
        if (!$refresh && is_file($cache) && (time() - (int) filemtime($cache)) < self::TTL) {
            $c = json_decode((string) file_get_contents($cache), true);
            if (is_array($c) && isset($c['ok'])) {
                return $c + ['newer' => isset($c['version']) && self::isNewer((string) $c['version'], self::current())];
            }
        }
        $s = self::settings();
        if (!preg_match('#^[\w.-]+/[\w.-]+$#', $s['repo'])) {
            return ['ok' => false, 'error' => 'نشانی مخزن معتبر نیست؛ به شکل owner/repo وارد کنید.'];
        }
        $r = self::fetch('https://api.github.com/repos/' . $s['repo'] . '/releases/latest', $s['token'] !== '' ? ['Authorization: Bearer ' . $s['token']] : []);
        if (!$r['ok']) {
            return ['ok' => false, 'error' => $r['error']];
        }
        $j = json_decode($r['data'], true);
        if (!is_array($j)) {
            return ['ok' => false, 'error' => 'پاسخ GitHub قابل خواندن نبود.'];
        }
        if (isset($j['message']) && !isset($j['tag_name'])) {
            return ['ok' => false, 'error' => stripos((string) $j['message'], 'not found') !== false
                ? 'هنوز هیچ Release‌ای برای این مخزن ساخته نشده است (یا مخزن خصوصی است و توکن نداده‌اید).'
                : 'GitHub: ' . (string) $j['message'], 'status' => $r['status']];
        }
        $assets = [];
        foreach ((array) ($j['assets'] ?? []) as $a) {
            if (str_ends_with((string) ($a['name'] ?? ''), '.zip')) {
                $assets[] = ['name' => (string) $a['name'], 'url' => (string) $a['browser_download_url'], 'size' => (int) ($a['size'] ?? 0), 'digest' => (string) ($a['digest'] ?? '')];
            }
        }
        $tag = (string) ($j['tag_name'] ?? '');
        $out = [
            'ok' => true, 'tag' => $tag, 'version' => self::versionOf($tag), 'name' => (string) ($j['name'] ?? $tag), 'body' => (string) ($j['body'] ?? ''),
            'date' => (string) substr((string) ($j['published_at'] ?? ''), 0, 10), 'url' => (string) ($j['html_url'] ?? ''), 'assets' => $assets,
        ];
        self::ensureDir(self::DIR);
        file_put_contents($cache, json_encode($out, JSON_UNESCAPED_UNICODE), LOCK_EX);
        return $out + ['newer' => self::isNewer($out['version'], self::current())];
    }

    /** HTTP GET with curl (preferred) or fopen. @return array{ok: bool, data: string, error: string, status: int} */
    public static function fetch(string $url, array $headers = [], ?string $toFile = null): array
    {
        if (!preg_match('#^https://[^\s<>"\']+$#i', $url)) {
            return ['ok' => false, 'data' => '', 'error' => 'نشانی باید با https:// شروع شود.', 'status' => 0];
        }
        $headers = array_merge(['User-Agent: BARANG-CMS-Updater', 'Accept: application/vnd.github+json, application/octet-stream, */*'], $headers);
        if (function_exists('curl_init')) {
            $ch = curl_init($url);
            $opts = [CURLOPT_RETURNTRANSFER => !$toFile, CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 5, CURLOPT_TIMEOUT => 180, CURLOPT_CONNECTTIMEOUT => 20,
                CURLOPT_HTTPHEADER => $headers, CURLOPT_SSL_VERIFYPEER => true, CURLOPT_USERAGENT => 'BARANG-CMS-Updater', CURLOPT_ENCODING => ''];
            if ($toFile !== null) {
                $fp = fopen($toFile, 'wb');
                if (!$fp) {
                    return ['ok' => false, 'data' => '', 'error' => 'فایل موقت برای دانلود ساخته نشد.', 'status' => 0];
                }
                $opts[CURLOPT_FILE] = $fp;
            }
            curl_setopt_array($ch, $opts);
            $data = (string) curl_exec($ch);
            $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
            $err = (string) curl_error($ch);
            curl_close($ch);
            if (isset($fp)) {
                fclose($fp);
            }
            $statusOk = $status >= 200 && $status < 300;
            $fileOk = $toFile === null || (is_file($toFile) && filesize($toFile) >= 1000);
            if (!$statusOk || !$fileOk) {
                if ($toFile !== null && is_file($toFile)) {
                    @unlink($toFile);
                }
                return ['ok' => false, 'data' => $toFile === null ? $data : '', 'error' => $err !== '' ? 'ارتباط با سرور برقرار نشد: ' . $err : 'سرور پاسخ معتبری نداد (HTTP ' . $status . ').', 'status' => $status];
            }
            return ['ok' => true, 'data' => $data, 'error' => '', 'status' => $status];
        }
        if (!(bool) ini_get('allow_url_fopen')) {
            return ['ok' => false, 'data' => '', 'error' => 'نه curl در دسترس است و نه allow_url_fopen روشن است؛ از پشتیبانی هاست بخواهید یکی از این دو را فعال کند.', 'status' => 0];
        }
        $ctx = stream_context_create(['http' => ['timeout' => 180, 'follow_location' => 1, 'max_redirects' => 5, 'header' => implode("\r\n", $headers)], 'ssl' => ['verify_peer' => true, 'verify_peer_name' => true]]);
        $data = @file_get_contents($url, false, $ctx);
        if ($data === false) {
            return ['ok' => false, 'data' => '', 'error' => 'دانلود ناموفق بود (allow_url_fopen).', 'status' => 0];
        }
        if ($toFile !== null) {
            file_put_contents($toFile, $data);
        }
        return ['ok' => true, 'data' => $data, 'error' => '', 'status' => 0];
    }

    /* ------------------------------------------------------------------ packages */

    /** Read a zip package without applying it. @return array{ok: bool, error?: string, version?: string, files?: int, skipped?: array<string>, size?: int} */
    public static function inspect(string $zipPath): array
    {
        if (!is_file($zipPath) || filesize($zipPath) < 1000) {
            return ['ok' => false, 'error' => 'فایل بسته پیدا نشد یا خالی است.'];
        }
        if (!class_exists(ZipArchive::class)) {
            return ['ok' => false, 'error' => 'افزونه‌ی zip روی این سرور فعال نیست.'];
        }
        $zip = new ZipArchive();
        if ($zip->open($zipPath, ZipArchive::RDONLY) !== true) {
            return ['ok' => false, 'error' => 'فایل یک بسته‌ی zip معتبر نیست.'];
        }
        $entries = self::entries($zip);
        $zip->close();
        if (($entries['error'] ?? null)) {
            return ['ok' => false, 'error' => (string) $entries['error']];
        }
        $version = self::versionIn((string) ($entries['version_source'] ?? ''));
        return ['ok' => true, 'version' => $version, 'files' => count($entries['apply']), 'skipped' => $entries['skipped'], 'size' => (int) filesize($zipPath)];
    }

    /** Replace the code with the package contents. @return array{ok: bool, error?: string, files?: int, version?: string, backup?: string, skipped?: array<string>} */
    public static function apply(string $zipPath, ?string $expectedSha256 = null): array
    {
        @set_time_limit(0);
        @ignore_user_abort(true);
        if (!class_exists(ZipArchive::class)) {
            return ['ok' => false, 'error' => 'افزونه‌ی zip روی این سرور فعال نیست.'];
        }
        if (!is_file($zipPath) || filesize($zipPath) < 1000) {
            return ['ok' => false, 'error' => 'فایل بسته پیدا نشد یا خالی است.'];
        }
        if ($expectedSha256 !== null && $expectedSha256 !== '') {
            $hash = hash_file('sha256', $zipPath);
            if (!hash_equals(strtolower(preg_replace('/^sha256[:-]/i', '', strtolower($expectedSha256))), (string) $hash)) {
                @unlink($zipPath);
                return ['ok' => false, 'error' => 'امضای دیجیتال (sha256) فایل دانلودشده با اعلام GitHub یکسان نیست؛ بسته اعمال نشد.'];
            }
        }
        $zip = new ZipArchive();
        if ($zip->open($zipPath, ZipArchive::RDONLY) !== true) {
            return ['ok' => false, 'error' => 'فایل یک بسته‌ی zip معتبر نیست.'];
        }
        $entries = self::entries($zip);
        if (($entries['error'] ?? null)) {
            $zip->close();
            return ['ok' => false, 'error' => (string) $entries['error']];
        }
        foreach (['app/bootstrap.php', 'public/index.php', 'database/schema.sql'] as $must) {
            if (!isset($entries['apply'][$must])) {
                $zip->close();
                return ['ok' => false, 'error' => 'بسته کامل نیست؛ ' . $must . ' در آن پیدا نشد.'];
            }
        }
        $version = self::versionIn((string) $entries['version_source']);
        $stamp = date('Ymd-His');
        $staging = self::DIR . '/staging-' . $stamp;
        $prev = self::DIR . '/prev-' . $stamp;
        self::rrmdir($staging);
        self::ensureDir($staging);
        // Extract only the allowed entries, under their original names; a wrapping folder becomes $root.
        if (!$zip->extractTo($staging . '/', array_values($entries['apply']))) {
            $zip->close();
            self::rrmdir($staging);
            return ['ok' => false, 'error' => 'بازکردن بسته روی سرور ممکن نشد (دسترسی نوشتن در storage).'];
        }
        $zip->close();
        $root = $staging . ($entries['prefix'] !== '' ? '/' . rtrim($entries['prefix'], '/') : '');
        $missing = 0;
        foreach (array_keys($entries['apply']) as $f) {
            if (!is_file($root . '/' . $f)) {
                $missing++;
            }
        }
        if ($missing > 0) {
            self::rrmdir($staging);
            return ['ok' => false, 'error' => 'فایل‌های بسته کامل روی سرور باز نشدند (' . $missing . ' فایل کم).'];
        }
        // Database backup first (kept with the previous version).
        self::ensureDir($prev);
        try {
            $sql = Backup::export();
            file_put_contents($prev . '/database-before-update.sql', function_exists('gzencode') ? gzencode($sql, 6) : $sql);
        } catch (\Throwable $e) {
            Log::error('update: database backup failed: ' . $e->getMessage());
        }
        // Move the current code aside, then the staged files into place; any failure moves everything back.
        $moved = [];
        try {
            foreach (self::APPLY as $p) {
                $src = APP_ROOT . '/' . $p;
                if (file_exists($src)) {
                    $dst = $prev . '/' . $p;
                    self::ensureDir(dirname($dst));
                    if (!@rename($src, $dst)) {
                        throw new \RuntimeException('نمی‌توان ' . $p . ' را جابه‌جا کرد (دسترسی فایل).');
                    }
                    $moved[] = $p;
                }
            }
            foreach (self::APPLY as $p) {
                $src = $root . '/' . $p;
                if (file_exists($src)) {
                    $dst = APP_ROOT . '/' . $p;
                    if (!is_dir(dirname($dst))) {
                        self::ensureDir(dirname($dst));
                    }
                    if (!@rename($src, $dst)) {
                        throw new \RuntimeException('نمی‌توان ' . $p . ' را در جای خود گذاشت (دسترسی نوشتن در پوشه‌ی پروژه).');
                    }
                }
            }
        } catch (\Throwable $e) {
            foreach (self::APPLY as $p) {
                $src = $root . '/' . $p;
                if (file_exists($src)) {
                    @rename($src, APP_ROOT . '/' . $p . '.new');
                }
            }
            foreach ($moved as $p) {
                @rename($prev . '/' . $p, APP_ROOT . '/' . $p);
            }
            self::rrmdir($staging);
            self::rrmdir($prev);
            Log::error('update failed, rolled back: ' . $e->getMessage());
            return ['ok' => false, 'error' => 'به‌روزرسانی نیمه‌کاره ماند و به وضعیت قبل برگشت: ' . $e->getMessage()];
        }
        self::rrmdir($staging);
        file_put_contents($prev . '/info.json', json_encode(['version' => self::current(), 'date' => now(), 'backup_of' => 'before ' . $version], JSON_UNESCAPED_UNICODE));
        @unlink($zipPath);
        self::prune();
        if (function_exists('opcache_reset')) {
            @opcache_reset();
        }
        // New code may need new tables / permissions: drop the schema marker so the next request upgrades.
        foreach (glob(STORAGE_PATH . '/schema.v*') ?: [] as $m) {
            @unlink($m);
        }
        try {
            Installer::ensureSchema();
        } catch (\Throwable $e) {
            Log::error('update: schema upgrade deferred: ' . $e->getMessage());
        }
        Cache::forget();
        Content::bump();
        Log::info('updated to version ' . $version . ' (from ' . self::current() . ')');
        return ['ok' => true, 'files' => count($entries['apply']), 'version' => $version, 'backup' => basename($prev), 'skipped' => $entries['skipped']];
    }

    /** @return array<int, array{dir: string, version: string, date: string}> newest first */
    public static function backups(): array
    {
        $out = [];
        foreach (glob(self::DIR . '/prev-*', GLOB_ONLYDIR) ?: [] as $d) {
            $info = is_file($d . '/info.json') ? (json_decode((string) file_get_contents($d . '/info.json'), true) ?: []) : [];
            $out[] = ['dir' => basename($d), 'version' => (string) ($info['version'] ?? '?'), 'date' => (string) ($info['date'] ?? '')] + ['has_db' => is_file($d . '/database-before-update.sql')];
        }
        usort($out, static fn (array $a, array $b): int => strcmp($b['dir'], $a['dir']));
        return $out;
    }

    /** Put a previously kept version back. @return array{ok: bool, error?: string, version?: string} */
    public static function rollback(string $dir): array
    {
        @set_time_limit(0);
        @ignore_user_abort(true);
        if (!preg_match('#^prev-\d{8}-\d{6}$#', $dir) || !is_dir(self::DIR . '/' . $dir)) {
            return ['ok' => false, 'error' => 'نسخه‌ی قبلی پیدا نشد.'];
        }
        $prev = self::DIR . '/' . $dir;
        $failed = self::DIR . '/failed-' . date('Ymd-His');
        try {
            foreach (self::APPLY as $p) {
                $cur = APP_ROOT . '/' . $p;
                if (file_exists($cur)) {
                    self::ensureDir(dirname($failed . '/' . $p));
                    if (!@rename($cur, $failed . '/' . $p)) {
                        throw new \RuntimeException('نمی‌توان ' . $p . ' را کنار گذاشت.');
                    }
                }
            }
            foreach (self::APPLY as $p) {
                $src = $prev . '/' . $p;
                if (file_exists($src)) {
                    $dst = APP_ROOT . '/' . $p;
                    if (!is_dir(dirname($dst))) {
                        self::ensureDir(dirname($dst));
                    }
                    if (!@rename($src, $dst)) {
                        throw new \RuntimeException('نمی‌توان ' . $p . ' را برگرداند.');
                    }
                }
            }
        } catch (\Throwable $e) {
            foreach (self::APPLY as $p) {
                if (file_exists($failed . '/' . $p)) {
                    @rename($failed . '/' . $p, APP_ROOT . '/' . $p);
                }
            }
            self::rrmdir($failed);
            return ['ok' => false, 'error' => 'بازگشت ناموفق بود و وضعیت فعلی حفظ شد: ' . $e->getMessage()];
        }
        self::rrmdir($failed);
        self::rrmdir($prev);
        if (function_exists('opcache_reset')) {
            @opcache_reset();
        }
        foreach (glob(STORAGE_PATH . '/schema.v*') ?: [] as $m) {
            @unlink($m);
        }
        Cache::forget();
        Content::bump();
        Log::info('rolled back to the version kept in ' . $dir);
        return ['ok' => true, 'version' => self::current()];
    }

    /* ------------------------------------------------------------------ helpers */

    /** Classify the zip entries. @return array{apply: array<string, string>, skipped: array<string, string>, prefix: string, version_source?: string, error?: string}  (apply: package path => zip entry name) */
    private static function entries(ZipArchive $zip): array
    {
        $names = [];
        for ($i = 0; $i < $zip->numFiles; $i++) {
            $st = $zip->statIndex($i);
            $name = str_replace('\\', '/', (string) ($st['name'] ?? ''));
            $names[] = ['name' => $name, 'index' => $i];
        }
        // Strip a single wrapping folder ("./", "b2b-site/", "BARANG_ALL-main/05_Web_B2B/").
        $prefix = '';
        foreach ($names as $n) {
            $clean = preg_replace('#^(\./)+#', '', $n['name']);
            if (preg_match('#(^|/)app/bootstrap\.php$#', $clean, $m)) {
                $prefix = substr($clean, 0, strlen($clean) - strlen('app/bootstrap.php'));
                break;
            }
        }
        $apply = $skipped = [];
        $versionSource = '';
        $bad = [];
        foreach ($names as $n) {
            $clean = preg_replace('#^(\./)+#', '', $n['name']);
            if ($prefix !== '' && !str_starts_with($clean, $prefix)) {
                $skipped[$clean] = 'outside';
                continue;
            }
            $rel = $prefix !== '' ? substr($clean, strlen($prefix)) : $clean;
            if ($rel === '' || $rel === '.') {
                continue;
            }
            if (str_starts_with($rel, '/') || preg_match('#(^|/)\.\.(/|$)#', $rel) || str_starts_with($rel, './')) {
                $bad[] = $rel;
                continue;
            }
            if (str_ends_with($rel, '/')) {
                continue; // folder entry: parents are created when the files are extracted
            }
            foreach (self::NEVER as $never) {
                if ($rel === $never || str_starts_with($rel, $never . '/')) {
                    $skipped[$rel] = 'protected';
                    continue 2;
                }
            }
            $allowed = false;
            foreach (self::APPLY as $p) {
                if ($rel === $p || str_starts_with($rel, $p . '/')) {
                    $allowed = true;
                    break;
                }
            }
            if (!$allowed) {
                $skipped[$rel] = 'not-code';
                continue;
            }
            $apply[$rel] = $n['name'];
            if ($rel === 'app/bootstrap.php') {
                $versionSource = (string) $zip->getFromIndex($n['index']);
            }
        }
        if ($bad) {
            return ['error' => 'بسته شامل مسیرهای غیرامن است: ' . implode('، ', array_slice($bad, 0, 3))];
        }
        return ['apply' => $apply, 'skipped' => $skipped, 'prefix' => $prefix, 'version_source' => $versionSource];
    }

    /** Version string inside a bootstrap.php source ("define('APP_VERSION', '1.2.0')"). */
    public static function versionIn(string $source): string
    {
        return preg_match("#define\('APP_VERSION',\s*'([^']+)'#", $source, $m) ? (string) $m[1] : '?';
    }

    /** Version number inside a release tag ("v1.2.0", "b2b-v1.2.0-rc1"). */
    public static function versionOf(string $tag): string
    {
        return preg_match('#(\d+(?:\.\d+){1,3})#', $tag, $m) ? (string) $m[1] : (string) $tag;
    }

    public static function isNewer(string $candidate, string $current): bool
    {
        return $candidate !== '?' && $candidate !== '' && version_compare($candidate, $current, '>');
    }

    private static function ensureDir(string $dir): void
    {
        if (!is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }
        if (!is_file(self::DIR . '/.htaccess') && is_dir(self::DIR)) {
            @file_put_contents(self::DIR . '/.htaccess', "Require all denied\n");
        }
    }

    private static function prune(): void
    {
        $keep = self::MAX_KEEP;
        $all = glob(self::DIR . '/prev-*', GLOB_ONLYDIR) ?: [];
        rsort($all, SORT_STRING);
        foreach (array_slice($all, $keep) as $old) {
            self::rrmdir($old);
        }
        foreach (array_merge(glob(self::DIR . '/staging-*') ?: [], glob(self::DIR . '/failed-*') ?: [], glob(self::DIR . '/incoming-*') ?: []) as $tmp) {
            self::rrmdir($tmp);
        }
    }

    private static function rrmdir(string $dir): void
    {
        if (!file_exists($dir)) {
            return;
        }
        if (is_file($dir) || is_link($dir)) {
            @unlink($dir);
            return;
        }
        foreach (scandir($dir) ?: [] as $e) {
            if ($e !== '.' && $e !== '..') {
                self::rrmdir($dir . '/' . $e);
            }
        }
        @rmdir($dir);
    }
}
