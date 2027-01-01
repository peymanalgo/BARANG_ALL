<?php
declare(strict_types=1);

namespace App\Core;

use App\Install\Installer;
use App\Install\Migrations;

/**
 * Self-update of an installed copy from the project folder of the GitHub repository (branch main).
 *
 * The installed files are compared with the branch tree through their git blob hashes. Files that differ are
 * downloaded to storage/update/staging in small steps (so no request runs long) and checked against their hash;
 * only once everything is on the server do the pending SQL update files run and the files go into place, the
 * replaced ones being kept as a restore point. Development-only paths, .env, storage/ and uploaded media are
 * never touched.
 *
 * The download is gentle with the line: the files of a step go over one kept-open connection (a server that reaches
 * GitHub through a proxy pays one tunnel per step, not one per file), and a request that fails is tried again after
 * a growing pause, so a proxy that closes connections under a burst does not end the update. Should
 * raw.githubusercontent.com not answer from the server at all, the files of that update come through the GitHub API
 * instead, which gives the same bytes by blob id — at one call per file against the hourly number of calls.
 *
 * Production environment only: the development copy is where the branch comes from, never its target.
 */
final class Updater
{
    public const REPO = 'peymanalgo/BARANG_ALL';
    public const BRANCH = 'main';
    public const PATH = '05_Web_B2B';
    private const API = 'https://api.github.com/repos/' . self::REPO . '/';
    private const RAW = 'https://raw.githubusercontent.com/' . self::REPO . '/';
    private const DIR = STORAGE_PATH . '/update';
    private const VERSION = APP_ROOT . '/config/version.json';
    private const TTL = 300;            // seconds the answer of GitHub is reused
    private const STEP_SECONDS = 20;    // time budget of one download step
    private const REQUEST_TIMEOUT = 40; // seconds per single HTTP request while downloading
    private const MAX_TRIES = 8;        // failed requests of one file, counted across the steps, before the panel is told
    public const MAX_KEEP = 3;          // restore points kept
    /** The file a step gave up on right after failed requests, with their number: the next step keeps its pause and count. */
    private const RETRY = self::DIR . '/retry.json';
    private const TRY_AGAIN = ' — چند لحظه بعد دوباره روی «بروزرسانی» بزنید؛ دانلود از همین فایل ادامه می‌یابد.';
    /** The commit whose files come from the GitHub API because raw.githubusercontent.com did not answer on this server, and why that matters here. */
    private const SOURCE = self::DIR . '/source.json';
    private const API_FILE = ['Accept: application/vnd.github.raw+json', 'X-GitHub-Api-Version: 2022-11-28'];
    private const LIMIT = 'GitHub به این سرور در هر ساعت ۶۰ درخواست می‌دهد (بدون توکن) و آن تمام شده است';

    /** Tree paths that are neither compared nor replaced: development-only files and the server's own data. */
    private const SKIP = ['tools/', 'docker/', 'UI/', 'storage/', 'public/media/uploads/', 'public/media/submissions/', 'Dockerfile', 'docker-compose.yml', '.dockerignore', '.gitignore', '.gitattributes', '.env',
        'config/version.json'];
    /** Server configuration that hosts often extend with rules of their own: compared and reported, but never replaced automatically. */
    private const HOST = ['.htaccess', 'public/.htaccess', 'public/.user.ini'];
    /** Files inside skipped folders that are part of the application all the same and always kept current (the script blocks of the upload folders). */
    private const FORCE = ['public/media/uploads/.htaccess', 'public/media/submissions/.htaccess'];

    public static function enabled(): bool
    {
        return config('app.env') === 'production';
    }

    /** @return array<string, array{ok: bool, label: string}> */
    public static function requirements(): array
    {
        $writable = static function (string $dir): bool {
            while (!is_dir($dir) && dirname($dir) !== $dir) {
                $dir = dirname($dir);
            }
            return is_dir($dir) && is_writable($dir);
        };
        return [
            'http' => ['ok' => function_exists('curl_init') || (bool) ini_get('allow_url_fopen'), 'label' => 'دانلود از اینترنت (curl یا allow_url_fopen)'],
            'https' => ['ok' => extension_loaded('openssl') || function_exists('curl_init'), 'label' => 'اتصال HTTPS به GitHub'],
            'root' => ['ok' => $writable(APP_ROOT) && $writable(APP_ROOT . '/app') && $writable(APP_ROOT . '/database') && $writable(APP_ROOT . '/config') && $writable(PUBLIC_PATH . '/assets'), 'label' => 'پوشه‌های پروژه (app، database، config، assets) برای جایگزینی فایل‌ها قابل نوشتن هستند'],
            'storage' => ['ok' => $writable(STORAGE_PATH), 'label' => 'پوشه‌ی storage قابل نوشتن است'],
        ];
    }

    /** Version record of the installed files: written by the pack script for an upload by hand and by apply() after an update. @return array{sha: ?string, date: string, dirty: bool} */
    public static function installed(): array
    {
        $v = self::readJson(self::VERSION);
        return [
            'sha' => is_string($v['sha'] ?? null) && preg_match('#^[0-9a-f]{40}$#', (string) $v['sha']) ? (string) $v['sha'] : null,
            'date' => (string) ($v['date'] ?? ''),
            'dirty' => !empty($v['dirty']),
        ];
    }

    private static function writeVersion(string $sha): void
    {
        self::json(self::VERSION, ['sha' => $sha, 'date' => now(), 'source' => 'update']);
    }

    /* ------------------------------------------------------------------ status */

    /**
     * Compare the installed files with the branch.
     * @return array{state: string, message: string, error: string, checked: int, cached: bool, remote: array|null, local: array, changed: int, missing: int, removed: int, bytes: int, files: string[], requirements: array, compare?: string}
     * state: uptodate | available | blocked | error
     */
    public static function status(bool $refresh = false): array
    {
        $failed = array_column(array_filter(self::requirements(), static fn (array $r): bool => !$r['ok']), 'label');
        $out = ['state' => 'error', 'message' => 'سرور برای بروزرسانی آماده نیست.', 'error' => implode('؛ ', $failed), 'checked' => time(), 'cached' => false, 'remote' => null,
            'local' => self::installed(), 'changed' => 0, 'missing' => 0, 'removed' => 0, 'bytes' => 0, 'files' => [], 'host' => [], 'requirements' => self::requirements()];
        if ($failed) {
            return $out;
        }
        try {
            $remote = self::remote($refresh);
        } catch (\RuntimeException $e) {
            $out['message'] = 'بررسی نسخه‌ی جدید انجام نشد.';
            $out['error'] = $e->getMessage();
            return $out;
        }
        $out['remote'] = [
            'sha' => $remote['sha'], 'short' => substr($remote['sha'], 0, 7), 'date' => $remote['date'], 'message' => $remote['message'],
            'url' => 'https://github.com/' . self::REPO . '/commit/' . $remote['sha'],
        ];
        $out['cached'] = $remote['cached'];
        $out['checked'] = (int) ($remote['checked'] ?? time());
        $out['age'] = max(0, time() - $out['checked']); // how old the GitHub answer is (cached answers are reused for TTL seconds)
        $plan = self::plan($remote);
        $out['host'] = $plan['host'];
        $out['changed'] = count($plan['changed']);
        $out['missing'] = count($plan['missing']);
        $out['removed'] = count($plan['remove']);
        $out['bytes'] = $plan['bytes'];
        $out['files'] = array_slice(array_merge($plan['missing'], $plan['changed'], array_map(static fn (string $p): string => '− ' . $p, $plan['remove'])), 0, 400);
        if ($plan['total'] === 0 && !$plan['remove']) {
            if (self::installed()['sha'] !== $remote['sha'] || self::installed()['dirty']) {
                self::writeVersion($remote['sha']); // the files are the branch: remember which commit that is
            }
            self::rrmdir(self::DIR . '/staging');
            @unlink(self::DIR . '/plan.json');
            @unlink(self::RETRY);
            @unlink(self::SOURCE);
            $out['local'] = self::installed();
            $out['state'] = 'uptodate';
            $out['message'] = 'بروزرسانی جدیدی وجود ندارد.';
            return $out;
        }
        if (self::installed()['dirty']) {
            $out['state'] = 'blocked';
            $out['message'] = 'فایل‌های نصب‌شده از تغییرات کامیت‌نشده ساخته شده‌اند؛ تا همین نسخه روی GitHub پوش نشود، بروزرسانی خودکار غیرفعال است.';
            return $out;
        }
        if (self::installed()['sha'] !== null && self::installed()['sha'] !== $remote['sha']) {
            $cmp = self::compare(self::installed()['sha'], $remote['sha']);
            $out['compare'] = $cmp['status'];
            if (in_array($cmp['status'], ['behind', 'diverged'], true)) {
                $out['state'] = 'blocked';
                $out['message'] = 'نسخه‌ی نصب‌شده روی این سایت از شاخه‌ی ' . self::BRANCH . ' جدیدتر است؛ اول تغییرات لوکال را به GitHub پوش کنید.';
                return $out;
            }
        }
        $plan['sha'] = $remote['sha'];
        $plan['date'] = $remote['date'];
        $plan['managed'] = array_keys($remote['files']);
        self::json(self::DIR . '/plan.json', $plan);
        $out['state'] = 'available';
        $out['message'] = 'بروزرسانی جدید وجود دارد؛ برای بروزرسانی سایت روی دکمه‌ی «بروزرسانی» کلیک کنید.';
        return $out;
    }

    /** Branch head and the file list of the project folder (cached for TTL seconds). @return array{sha: string, date: string, message: string, files: array<string, array{sha: string, size: int}>, cached: bool} */
    private static function remote(bool $refresh): array
    {
        $cache = self::DIR . '/remote.json';
        if (!$refresh && is_file($cache) && (time() - (int) filemtime($cache)) < self::TTL) {
            $c = self::readJson($cache);
            if (isset($c['sha'], $c['files']) && is_array($c['files'])) {
                return ['sha' => (string) $c['sha'], 'date' => (string) ($c['date'] ?? ''), 'message' => (string) ($c['message'] ?? ''), 'files' => $c['files'], 'host' => (array) ($c['host'] ?? []), 'cached' => true, 'checked' => (int) filemtime($cache)];
            }
        }
        $head = self::api('commits/' . self::BRANCH);
        $sha = (string) ($head['sha'] ?? '');
        if (!preg_match('#^[0-9a-f]{40}$#', $sha)) {
            throw new \RuntimeException('GitHub نشانی آخرین commit شاخه را برنگرداند.');
        }
        $sub = '';
        $root = self::api('git/trees/' . (string) ($head['commit']['tree']['sha'] ?? $sha));
        foreach ((array) ($root['tree'] ?? []) as $e) {
            if (($e['path'] ?? '') === self::PATH && ($e['type'] ?? '') === 'tree') {
                $sub = (string) $e['sha'];
            }
        }
        if ($sub === '') {
            throw new \RuntimeException('پوشه‌ی ' . self::PATH . ' در شاخه‌ی ' . self::BRANCH . ' پیدا نشد.');
        }
        $tree = self::api('git/trees/' . $sub . '?recursive=1');
        if (!empty($tree['truncated'])) {
            throw new \RuntimeException('فهرست فایل‌های GitHub کامل نبود (بیش از حد مجاز در یک پاسخ).');
        }
        $files = [];
        $host = [];
        foreach ((array) ($tree['tree'] ?? []) as $e) {
            if (($e['type'] ?? '') !== 'blob') {
                continue;
            }
            $path = (string) ($e['path'] ?? '');
            if (in_array($path, self::HOST, true)) { // server configuration: listed, so a difference can be reported
                $host[$path] = ['sha' => (string) ($e['sha'] ?? ''), 'size' => (int) ($e['size'] ?? 0)];
                continue;
            }
            if (self::skip($path)) {
                continue;
            }
            $files[$path] = ['sha' => (string) ($e['sha'] ?? ''), 'size' => (int) ($e['size'] ?? 0)];
        }
        if (!$files) {
            throw new \RuntimeException('فهرست فایل‌های پوشه در GitHub خالی بود.');
        }
        $out = ['sha' => $sha, 'date' => substr((string) ($head['commit']['committer']['date'] ?? ''), 0, 10), 'message' => mb_substr((string) ($head['commit']['message'] ?? ''), 0, 120), 'files' => $files, 'host' => $host, 'checked' => time()];
        self::json($cache, $out);
        return $out + ['cached' => false];
    }

    private static function skip(string $path): bool
    {
        if (str_starts_with($path, '/') || str_contains($path, '..') || str_contains($path, '\\')) {
            return true;
        }
        if (in_array($path, self::FORCE, true)) {
            return false;
        }
        foreach ([...self::SKIP, ...self::HOST] as $p) {
            if ($path === $p || str_starts_with($path, $p)) {
                return true;
            }
        }
        return false;
    }

    /**
     * Branch files that differ from the installed copy, and files an earlier update put in place that the branch no longer has.
     * @param array{files: array<string, array{sha: string, size: int}>} $remote
     * @return array{changed: string[], missing: string[], remove: string[], bytes: int, total: int, files: array<string, array{sha: string, size: int}>}
     */
    private static function plan(array $remote): array
    {
        $cache = self::DIR . '/local-hashes.json';
        $known = self::readJson($cache);
        $keep = [];
        $changed = $missing = [];
        $bytes = 0;
        foreach ($remote['files'] as $path => $f) {
            $file = APP_ROOT . '/' . $path;
            if (!is_file($file)) {
                $missing[] = $path;
                $bytes += $f['size'];
                continue;
            }
            $m = (int) filemtime($file);
            $s = (int) filesize($file);
            if (!isset($known[$path]) || (int) $known[$path][0] !== $m || (int) $known[$path][1] !== $s) {
                $known[$path] = [$m, $s, self::blobHash($file)];
            }
            $keep[$path] = $known[$path];
            if (!in_array($f['sha'], (array) $known[$path][2], true)) {
                $changed[] = $path;
                $bytes += $f['size'];
            }
        }
        self::json($cache, $keep);
        $manifest = self::readJson(self::DIR . '/manifest.json');
        $remove = [];
        foreach ((array) ($manifest['files'] ?? []) as $p) {
            if (!isset($remote['files'][$p]) && is_file(APP_ROOT . '/' . $p) && !self::skip((string) $p)) {
                $remove[] = (string) $p;
            }
        }
        // server configuration is never replaced; a difference is only reported
        $host = [];
        foreach ((array) ($remote['host'] ?? []) as $path => $f) {
            $file = APP_ROOT . '/' . $path;
            if (is_file($file) && !in_array($f['sha'], self::blobHash($file), true)) {
                $host[] = $path;
            }
        }
        return ['changed' => $changed, 'missing' => $missing, 'remove' => $remove, 'host' => $host, 'bytes' => $bytes, 'total' => count($changed) + count($missing), 'files' => $remote['files']];
    }

    /**
     * git blob ids of a file: as stored, and — for text files — with CRLF line endings normalised (files that reached this server from
     * a Windows checkout). Both are streamed, so a file of any size costs a fixed amount of memory. @return string[]
     */
    private static function blobHash(string $file): array
    {
        $size = (int) filesize($file);
        $fp = @fopen($file, 'rb');
        if (!$fp) {
            return [''];
        }
        // first pass: the raw id, and whether this is text with CRLF pairs (a pair may be split between two chunks)
        $ctx = hash_init('sha1');
        hash_update($ctx, 'blob ' . $size . "\0");
        $pairs = 0;
        $held = false;
        $text = true;
        while (!feof($fp)) {
            $chunk = (string) fread($fp, 1048576);
            hash_update($ctx, $chunk);
            $text = $text && !str_contains($chunk, "\0");
            $c = ($held ? "\r" : '') . $chunk;
            $held = str_ends_with($c, "\r");
            $pairs += substr_count($held ? substr($c, 0, -1) : $c, "\r\n");
        }
        $raw = hash_final($ctx);
        if (!$text || $pairs === 0) {
            fclose($fp);
            return [$raw];
        }
        // second pass: the id of the same content with every "\r\n" turned into "\n"
        rewind($fp);
        $ctx = hash_init('sha1');
        hash_update($ctx, 'blob ' . ($size - $pairs) . "\0");
        $held = false;
        while (!feof($fp)) {
            $c = ($held ? "\r" : '') . (string) fread($fp, 1048576);
            $held = str_ends_with($c, "\r");
            hash_update($ctx, str_replace("\r\n", "\n", $held ? substr($c, 0, -1) : $c));
        }
        fclose($fp);
        if ($held) {
            hash_update($ctx, "\r");
        }
        return [$raw, hash_final($ctx)];
    }

    /** Relation of the branch head to the installed commit (GitHub compare API): ahead, behind, diverged, identical or unknown. @return array{status: string, commits: int} */
    private static function compare(string $installed, string $remote): array
    {
        try {
            $c = self::api('compare/' . $installed . '...' . $remote . '?per_page=1');
        } catch (\RuntimeException $e) {
            if (stripos($e->getMessage(), 'محدودیت') === false) {
                return ['status' => 'unknown', 'commits' => 0]; // commit unknown to GitHub (other branch, rebased): the file comparison decides
            }
            throw $e;
        }
        $s = (string) ($c['status'] ?? 'unknown');
        return ['status' => in_array($s, ['ahead', 'behind', 'diverged', 'identical'], true) ? $s : 'unknown', 'commits' => (int) ($c['ahead_by'] ?? 0)];
    }

    /* ------------------------------------------------------------------ download */

    /**
     * Download part of the planned files into the staging folder; called again until finished.
     * @return array{ok: bool, finished: bool, done: int, total: int, error?: string, failed?: string}
     */
    public static function downloadStep(): array
    {
        $plan = self::readJson(self::DIR . '/plan.json');
        if (!$plan || empty($plan['sha'])) {
            return ['ok' => false, 'finished' => false, 'done' => 0, 'total' => 0, 'error' => 'فهرست بروزرسانی پیدا نشد؛ صفحه را دوباره باز کنید.'];
        }
        return self::locked(static fn (): array => self::download($plan));
    }

    /**
     * One download step (the caller holds the updater lock).
     *
     * The files go over one kept-open connection. A request that fails is tried again after a growing pause — inside this step while
     * its budget allows, otherwise in the next one — and the failures of a file are counted across the steps (RETRY), so a dead line
     * ends in a message after MAX_TRIES instead of an endless row of silent steps.
     * @param array<string, mixed> $plan
     * @return array{ok: bool, finished: bool, done: int, total: int, retry?: int, error?: string, failed?: string}
     */
    private static function download(array $plan): array
    {
        $all = array_merge((array) $plan['missing'], (array) $plan['changed']);
        $total = count($all);
        $t0 = microtime(true);
        $done = 0;
        $retry = self::readJson(self::RETRY);
        // the step before may have found that raw.githubusercontent.com does not answer on this server: then the files keep coming from the GitHub API
        $pref = self::readJson(self::SOURCE);
        $source = ($pref['sha'] ?? null) === ($plan['sha'] ?? null) && ($pref['source'] ?? '') === 'api' ? 'api' : 'raw';
        try {
            foreach ($all as $path) {
                $want = (array) ($plan['files'][$path] ?? []);
                $want['name'] = $path;
                $target = self::DIR . '/staging/' . $path;
                if (is_file($target) && self::blobHash($target)[0] === ($want['sha'] ?? '')) {
                    $done++;
                    continue;
                }
                $fails = ($retry['path'] ?? null) === $path ? (int) ($retry['fails'] ?? 0) : 0;
                if ($fails > 0) {
                    sleep(self::pause($fails)); // the step before gave up on this file right after a failure: its pause is kept here
                }
                try {
                    $complete = self::fetchFile((string) ($plan['sha'] ?? ''), $target, $want, $t0, $fails, $source);
                } catch (\RuntimeException $e) {
                    @unlink(self::RETRY);
                    Log::error('update: download failed: ' . $e->getMessage());
                    return ['ok' => false, 'finished' => false, 'done' => $done, 'total' => $total, 'error' => $e->getMessage(), 'failed' => $path];
                }
                if (!$complete) {
                    if ($fails > 0) {
                        self::json(self::RETRY, ['path' => $path, 'fails' => $fails]);
                        return ['ok' => true, 'finished' => false, 'done' => $done, 'total' => $total, 'retry' => $fails];
                    }
                    break; // time budget of this step is over; the next call goes on from here
                }
                $done++;
                if ($fails > 0) {
                    @unlink(self::RETRY);
                }
                if (microtime(true) - $t0 > self::STEP_SECONDS) {
                    break;
                }
            }
            if ($done === $total) {
                @unlink(self::RETRY);
            }
            return ['ok' => true, 'finished' => $done === $total, 'done' => $done, 'total' => $total];
        } finally {
            if ($source === 'api' && ($pref['source'] ?? '') !== 'api') {
                self::json(self::SOURCE, ['sha' => (string) ($plan['sha'] ?? ''), 'source' => 'api', 'since' => now()]);
            }
        }
    }

    /**
     * Downloads one branch file into the staging folder, resuming a partial download.
     *
     * It comes from raw.githubusercontent.com — or, once that host has refused or dropped a request on this server (its line to GitHub
     * goes through a proxy that cannot reach it), from the GitHub API, which gives the same bytes by blob id at one call per file.
     * @param int $fails requests for this file that failed so far; raised here, so that the pause grows and the count outlives the step
     * @param string $source raw | api; switched here when raw does not answer, for the rest of this commit's download
     * @return bool complete and verified (false: budget over, continue later)
     * @throws \RuntimeException with a message for the panel
     */
    private static function fetchFile(string $sha, string $target, array $want, float $t0, int &$fails, string &$source): bool
    {
        $part = $target . '.part';
        $size = (int) ($want['size'] ?? 0);
        self::ensureDir(dirname($target));
        if (!is_file($part) && $size === 0) {
            touch($part);
        }
        $have = is_file($part) ? (int) filesize($part) : 0;
        if ($have > $size) {
            @unlink($part);
            $have = 0;
        }
        $auth = self::token() !== '' ? ['Authorization: Bearer ' . self::token()] : [];
        while (true) {
            if (is_file($part) && $have >= $size) {
                if (self::blobHash($part)[0] === ($want['sha'] ?? '')) {
                    rename($part, $target);
                    return true;
                }
                @unlink($part);
                $have = 0;
                self::dropConnection(); // what came over this connection was not the file: ask again over a new one
                if (++$fails >= self::MAX_TRIES) {
                    throw new \RuntimeException('فایل دانلودشده با نسخه‌ی GitHub یکی نیست: ' . ($want['name'] ?? ''));
                }
                continue;
            }
            $resume = $have > 0;
            $tmp = $part . '.tmp';
            // the request gets what is left of this step's budget (never less than a few seconds); a file that needs longer goes on in the next step
            $timeout = max(8, self::STEP_SECONDS + 8 - (microtime(true) - $t0));
            if ($source === 'api') { // the API serves no ranges: a file that broke midway starts over
                $r = self::request(self::API . 'git/blobs/' . ($want['sha'] ?? ''), array_merge(self::API_FILE, $auth), $tmp, false, $timeout);
            } else {
                $r = self::request(self::RAW . $sha . '/' . self::PATH . '/' . ($want['name'] ?? ''), array_merge($auth, $resume ? ['Range: bytes=' . $have . '-'] : []), $tmp, false, $timeout);
            }
            $ok = $r['status'] >= 200 && $r['status'] < 300;
            if (!$ok && $source === 'raw') { // raw.githubusercontent.com does not answer from this server: the same bytes from the GitHub API, at once (another host)
                @unlink($tmp);
                Log::info('update: raw.githubusercontent.com did not answer (' . ($r['error'] !== '' ? $r['error'] : 'HTTP ' . $r['status']) . '); the files of this update come through the GitHub API');
                $source = 'api';
                continue;
            }
            if (self::limited($r, $tmp)) { // the hourly number of calls is used up: trying again does not help before it is reset
                @unlink($tmp);
                throw new \RuntimeException(self::LIMIT . self::limitTime($r) . 'دوباره روی «بروزرسانی» بزنید تا دانلود از همین‌جا ادامه یابد. با یک توکن GitHub در فایل .env (خط GITHUB_TOKEN=…) این محدودیت نیست و همه‌ی فایل‌ها یک‌جا دانلود می‌شوند.');
            }
            $piece = 0;
            if ($ok) {
                // the whole file, the asked-for range, or the piece of it that arrived before the line broke: what came is kept (the file comes uncompressed, so
                // the bytes on disk are the bytes the next Range asks for) and the rest is asked for next
                $piece = is_file($tmp) ? (int) filesize($tmp) : 0;
                if ($piece > 0 && $resume && $r['status'] === 206) {
                    $fp = fopen($part, 'ab');
                    $in = fopen($tmp, 'rb');
                    if ($fp && $in) {
                        stream_copy_to_stream($in, $fp);
                    }
                    if ($fp) {
                        fclose($fp);
                    }
                    if ($in) {
                        fclose($in);
                    }
                } elseif ($piece > 0) { // from the first byte (a whole file, or the server ignored the range): start over with it
                    rename($tmp, $part);
                }
                @unlink($tmp);
                $have = is_file($part) ? (int) filesize($part) : 0;
            }
            if (!$ok || $piece === 0) { // nothing came, or the server said no
                @unlink($tmp);
                $fails++;
                if ($fails >= self::MAX_TRIES) {
                    throw new \RuntimeException(self::downloadError($r) . ': ' . ($want['name'] ?? '') . self::TRY_AGAIN);
                }
                // the line or the proxy in between closes connections: knock again after a growing pause, here if this step still has the time for it
                $wait = self::pause($fails);
                if (microtime(true) - $t0 + $wait > self::STEP_SECONDS) {
                    return false;
                }
                sleep($wait);
                continue;
            }
            if ($r['error'] !== '') { // the line broke in the middle of the file: what arrived stays, the rest is asked for after a pause
                $fails++;
                if ($fails >= self::MAX_TRIES) {
                    throw new \RuntimeException(self::downloadError($r) . ': ' . ($want['name'] ?? '') . self::TRY_AGAIN);
                }
                if (microtime(true) - $t0 + self::pause($fails) > self::STEP_SECONDS) {
                    return false;
                }
                sleep(self::pause($fails));
                continue;
            }
            if (is_file($part) && $have >= $size) {
                continue; // whole: checked at the top of the loop
            }
            if (microtime(true) - $t0 > self::STEP_SECONDS) {
                return false;
            }
        }
    }

    /** Seconds to wait before the next request of a file after its $fails failed ones: 2, 4, 8, then always 15. */
    private static function pause(int $fails): int
    {
        return (int) min(15, 2 ** $fails);
    }

    /** The message of a download that failed for good: the cause in words — with what curl said in front of it. @param array{status: int, error: string} $r */
    private static function downloadError(array $r): string
    {
        $err = (string) ($r['error'] ?? '');
        $low = strtolower($err);
        $reason = '';
        if ($low !== '') {
            foreach (['proxy' => 'پراکسی اینترنت سرور اتصال به GitHub را قطع کرد', 'timed out' => 'پاسخ GitHub به‌موقع نرسید', 'resolve' => 'سرور نشانی GitHub را پیدا نکرد',
                'ssl' => 'اتصال امن به GitHub برقرار نشد', 'connect' => 'اتصال به GitHub برقرار نشد', 'recv' => 'GitHub اتصال را بست', 'empty reply' => 'GitHub اتصال را بست',
                'closed' => 'اتصال به GitHub وسط دانلود بسته شد', 'reset' => 'اتصال به GitHub وسط دانلود بسته شد'] as $needle => $text) {
                if (str_contains($low, $needle)) {
                    $reason = $text . ' (' . $err . ')';
                    break;
                }
            }
            $reason = $reason !== '' ? $reason : $err;
        } else {
            $reason = 'HTTP ' . (int) $r['status'] . ((int) $r['status'] === 404 || (int) $r['status'] === 429 || (int) $r['status'] === 403 ? ' — GitHub این فایل را نداد' : '');
        }
        return 'دانلود ناموفق بود (' . $reason . ')';
    }

    /** Whether GitHub answered 403/429 because this server's hourly number of calls is used up (nothing left in the window, or the answer says so). @param array{status: int, rate: array<string, string>} $r */
    private static function limited(array $r, string $body = ''): bool
    {
        $status = (int) ($r['status'] ?? 0);
        if ($status !== 403 && $status !== 429) {
            return false;
        }
        $left = $r['rate']['x-ratelimit-remaining'] ?? null;
        return $status === 429 || $left === '0' || ($left === null && $body !== '' && stripos($body, 'rate limit') !== false);
    }

    /** From when GitHub takes calls from this server again: '؛ ساعت ۱۸:۴۰ ' ('؛ یکی دو ساعت بعد ' when the answer did not say). @param array{rate: array<string, string>} $r */
    private static function limitTime(array $r): string
    {
        $reset = (int) ($r['rate']['x-ratelimit-reset'] ?? 0);
        return $reset > time() ? '؛ ساعت ' . fa_num(date('H:i', $reset)) . ' ' : '؛ یکی دو ساعت بعد ';
    }

    /* ------------------------------------------------------------------ apply */

    /**
     * Put the staged files in place (pending SQL update files first) and keep the replaced ones as a restore point.
     * @return array{ok: bool, files: int, added: int, removed: int, migrations: array, backup: string, sha: string, seconds: float}
     */
    public static function apply(): array
    {
        $t0 = microtime(true);
        @set_time_limit(0);
        @ignore_user_abort(true);
        $plan = self::readJson(self::DIR . '/plan.json');
        if (!$plan || empty($plan['sha'])) {
            throw new \RuntimeException('فهرست بروزرسانی پیدا نشد؛ صفحه را دوباره باز کنید.');
        }
        $all = array_merge((array) $plan['missing'], (array) $plan['changed']);
        $staging = self::DIR . '/staging';
        $unwritable = $unverified = [];
        foreach ($all as $path) {
            $dst = APP_ROOT . '/' . $path;
            if (!is_file($staging . '/' . $path) || self::blobHash($staging . '/' . $path)[0] !== ($plan['files'][$path]['sha'] ?? '')) {
                $unverified[] = $path;
            }
            if (is_file($dst) ? !is_writable($dst) : !self::writableDir(dirname($dst))) {
                $unwritable[] = $path;
            }
        }
        if ($unverified) {
            throw new \RuntimeException('همه‌ی فایل‌ها هنوز دانلود نشده‌اند؛ دانلود را کامل کنید (' . count($unverified) . ' فایل کم).');
        }
        if ($unwritable) {
            throw new \RuntimeException('این فایل‌ها روی سرور قابل نوشتن نیستند: ' . implode('، ', array_slice($unwritable, 0, 5)) . (count($unwritable) > 5 ? ' …' : ''));
        }
        return self::locked(static function () use ($t0, $plan, $all, $staging): array {
            // 1) everything that is about to be replaced or removed is kept first — the SQL files of the old version included
            $added = array_values(array_filter(array_merge($all, (array) $plan['remove']), static fn (string $p): bool => !is_file(APP_ROOT . '/' . $p)));
            $backup = self::DIR . '/prev-' . date('Ymd-His');
            foreach (array_merge(array_diff($all, $added), (array) $plan['remove']) as $path) {
                if (is_file(APP_ROOT . '/' . $path)) {
                    self::ensureDir(dirname($backup . '/' . $path));
                    if (!copy(APP_ROOT . '/' . $path, $backup . '/' . $path)) {
                        throw new \RuntimeException('نگه‌داشتن نسخه‌ی قبلی ممکن نشد: ' . $path);
                    }
                }
            }
            // 2) a copy of the database as it is before any update file runs
            $dbFile = self::dbSnapshot('db-' . substr(basename($backup), 5));
            // 3) the new files, the SQL update files among them (a failed copy puts everything back)
            $copied = [];
            try {
                foreach ($all as $path) {
                    $dst = APP_ROOT . '/' . $path;
                    self::ensureDir(dirname($dst));
                    if (!copy($staging . '/' . $path, $dst)) {
                        throw new \RuntimeException('نوشتن فایل ممکن نشد: ' . $path);
                    }
                    @chmod($dst, 0644);
                    $copied[] = $path;
                }
            } catch (\Throwable $e) {
                self::undo($copied, $added, $backup);
                throw new \RuntimeException('کپی فایل‌ها نیمه‌کاره ماند و وضعیت قبل برگشت داده شد: ' . $e->getMessage(), 0, $e);
            }
            // 4) the SQL update files of the new version, now that they are in place; a failure gives the files back
            try {
                $migrations = Migrations::run();
            } catch (\Throwable $e) {
                self::undo($copied, $added, $backup);
                throw new \RuntimeException('اجرای فایل‌های SQL با خطا مواجه شد و فایل‌های سایت به وضعیت قبل برگشت داده شدند. وضعیت پایگاه‌داده را با پشتیبان «' . $dbFile . '» (پوشه‌ی storage/update/db) بررسی کنید. ' . $e->getMessage(), 0, $e);
            }
            // 5) files the branch no longer has (kept in the restore point, so a rollback brings them back)
            foreach ((array) $plan['remove'] as $path) {
                @unlink(APP_ROOT . '/' . $path);
            }
            $previous = self::installed()['sha'];
            self::json($backup . '/info.json', ['date' => now(), 'sha' => $plan['sha'], 'previous_sha' => $previous, 'replaced' => array_values(array_diff($all, $added)),
                'added' => $added, 'removed' => (array) $plan['remove'], 'database' => $dbFile, 'manifest' => self::readJson(self::DIR . '/manifest.json')]);
            self::writeVersion((string) $plan['sha']);
            self::json(self::DIR . '/manifest.json', ['sha' => (string) $plan['sha'], 'date' => now(), 'files' => (array) ($plan['managed'] ?? [])]);
            // 5) caches, then the regular upgrade of the installed database (new tables/columns/permissions)
            foreach (glob(STORAGE_PATH . '/schema.v*') ?: [] as $m) {
                @unlink($m);
            }
            if (function_exists('opcache_reset')) {
                @opcache_reset();
            }
            Cache::forget();
            Content::bump();
            try {
                Installer::ensureSchema();
            } catch (\Throwable $e) {
                Log::error('update: schema upgrade deferred to the next request: ' . $e->getMessage());
            }
            self::rrmdir($staging);
            @unlink(self::DIR . '/plan.json');
            self::prune();
            $result = ['ok' => true, 'files' => count($all), 'added' => count($added), 'removed' => count((array) $plan['remove']), 'migrations' => $migrations,
                'backup' => basename($backup), 'sha' => (string) $plan['sha'], 'seconds' => round(microtime(true) - $t0, 1)];
            Log::info(sprintf('updated to %s: %d files (%d new, %d removed), %d update file(s) in %.1fs', $plan['sha'], count($all), count($added), count((array) $plan['remove']), count($migrations['applied']), $result['seconds']));
            Audit::log('system_update', 'system', null, ['sha' => substr((string) $plan['sha'], 0, 7), 'files' => count($all), 'update_files' => $migrations['applied'], 'database' => $dbFile] + $result);
            return $result;
        });
    }

    /** Runs $fn while holding the updater lock: one download step, install or rollback at a time. */
    private static function locked(callable $fn): mixed
    {
        self::ensureDir(self::DIR);
        $lock = fopen(self::DIR . '/lock', 'c');
        if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) {
            if ($lock) {
                fclose($lock);
            }
            throw new \RuntimeException('یک بروزرسانی دیگر در حال اجراست؛ چند لحظه بعد دوباره تلاش کنید.');
        }
        try {
            return $fn();
        } finally {
            flock($lock, LOCK_UN);
            fclose($lock);
        }
    }

    /** Gives the files of a half-finished update back: new ones removed, replaced ones copied from the restore point. @param string[] $copied @param string[] $added */
    private static function undo(array $copied, array $added, string $backup): void
    {
        foreach ($copied as $path) {
            if (in_array($path, $added, true)) {
                @unlink(APP_ROOT . '/' . $path);
            } else {
                copy($backup . '/' . $path, APP_ROOT . '/' . $path);
            }
        }
    }

    /** A compressed copy of the whole database taken before an update touches it; the newest MAX_KEEP copies are kept. */
    private static function dbSnapshot(string $name): string
    {
        self::ensureDir(self::DIR . '/db');
        $file = self::DIR . '/db/' . $name . '.sql.gz';
        $gz = function_exists('gzopen') ? @gzopen($file, 'wb6') : false;
        $plain = false;
        if (!$gz) {
            $file = self::DIR . '/db/' . $name . '.sql';
            $plain = true;
            $fh = fopen($file, 'wb');
            if (!$fh) {
                throw new \RuntimeException('نوشتن پشتیبان پایگاه‌داده ممکن نشد؛ بروزرسانی انجام نشد.');
            }
        }
        $bytes = 0;
        foreach (Backup::chunks() as $chunk) {
            $bytes += (int) ($gz ? gzwrite($gz, $chunk) : fwrite($fh, $chunk));
        }
        if ($gz) {
            gzclose($gz);
        } else {
            fclose($fh);
        }
        if ($bytes < 200) {
            @unlink($file);
            throw new \RuntimeException('پشتیبان پایگاه‌داده کامل نشد؛ بروزرسانی انجام نشد.');
        }
        $copies = glob(self::DIR . '/db/db-*.sql*') ?: [];
        rsort($copies, SORT_STRING);
        foreach (array_slice($copies, self::MAX_KEEP) as $old) {
            @unlink($old);
        }
        Log::info('database snapshot before the update: ' . basename($file) . ' (' . $bytes . ' bytes of SQL)');
        return basename($file);
    }

    /** Restore points kept by apply(), newest first. @return array<int, array{dir: string, date: string, sha: string, files: int}> */
    public static function backups(): array
    {
        $out = [];
        foreach (glob(self::DIR . '/prev-*', GLOB_ONLYDIR) ?: [] as $d) {
            $info = self::readJson($d . '/info.json');
            if ($info) {
                $out[] = ['dir' => basename($d), 'date' => (string) ($info['date'] ?? ''), 'sha' => substr((string) ($info['sha'] ?? ''), 0, 7), 'files' => count((array) ($info['replaced'] ?? [])) + count((array) ($info['added'] ?? []))];
            }
        }
        usort($out, static fn (array $a, array $b): int => strcmp($b['dir'], $a['dir']));
        return $out;
    }

    /** Put the files of a restore point back — the replaced, the added and the removed ones (database changes of that update are not undone; its snapshot stays in storage/update/db). @return array{ok: bool, files: int} */
    public static function rollback(string $dir): array
    {
        @set_time_limit(0);
        @ignore_user_abort(true);
        if (!preg_match('#^prev-\d{8}-\d{6}$#', $dir)) {
            throw new \RuntimeException('نسخه‌ی قبلی معتبر نیست.');
        }
        return self::locked(static function () use ($dir): array {
            $prev = self::DIR . '/' . $dir;
            $info = self::readJson($prev . '/info.json');
            if (!$info) {
                throw new \RuntimeException('نسخه‌ی قبلی پیدا نشد.');
            }
            $n = 0;
            foreach (['replaced', 'removed'] as $set) {
                foreach ((array) ($info[$set] ?? []) as $path) {
                    self::ensureDir(dirname(APP_ROOT . '/' . $path));
                    if (!is_file($prev . '/' . $path) || !copy($prev . '/' . $path, APP_ROOT . '/' . $path)) {
                        throw new \RuntimeException('برگرداندن فایل ممکن نشد: ' . $path);
                    }
                    $n++;
                }
            }
            foreach ((array) ($info['added'] ?? []) as $path) {
                if (@unlink(APP_ROOT . '/' . $path)) {
                    $n++;
                }
            }
            if (!empty($info['previous_sha'])) {
                self::writeVersion((string) $info['previous_sha']);
            } else {
                @unlink(self::VERSION);
            }
            // the list of the files the previous version managed goes back too, so the next update knows what it may remove
            if (!empty($info['manifest']) && is_array($info['manifest'])) {
                self::json(self::DIR . '/manifest.json', $info['manifest']);
            } else {
                @unlink(self::DIR . '/manifest.json');
            }
            foreach (glob(STORAGE_PATH . '/schema.v*') ?: [] as $m) {
                @unlink($m);
            }
            if (function_exists('opcache_reset')) {
                @opcache_reset();
            }
            Cache::forget();
            Content::bump();
            self::rrmdir($prev);
            Log::info('restored the files kept in ' . $dir);
            Audit::log('system_rollback', 'system', null, ['backup' => $dir, 'files' => $n]);
            return ['ok' => true, 'files' => $n];
        });
    }

    /* ------------------------------------------------------------------ http */

    /** A GitHub token from .env: only needed for a private repository — and welcome on a server whose files come through the API, where it raises the hourly number of calls from 60 to 5000. */
    private static function token(): string
    {
        return trim((string) Env::get('GITHUB_TOKEN', '')); // only needed for a private repository
    }

    /** One GitHub REST call. @throws \RuntimeException with a message for the panel */
    private static function api(string $path): array
    {
        $headers = ['Accept: application/vnd.github+json', 'X-GitHub-Api-Version: 2022-11-28'];
        if (self::token() !== '') {
            $headers[] = 'Authorization: Bearer ' . self::token();
        }
        $r = self::request(self::API . $path, $headers, sys_get_temp_dir() . '/barang-update-response', true);
        $data = (string) ($r['body'] ?? '');
        if ($r['status'] === 403 || $r['status'] === 429) {
            throw new \RuntimeException(self::limited($r, $data) ? self::LIMIT . self::limitTime($r) . 'دوباره «بررسی دوباره» را بزنید. با یک توکن GitHub در فایل .env (خط GITHUB_TOKEN=…) این محدودیت نیست.' : 'GitHub محدودیت درخواست را اعمال کرده است؛ چند دقیقه بعد دوباره بررسی کنید.');
        }
        if ($r['status'] === 404) {
            throw new \RuntimeException('مخزن یا شاخه در GitHub پیدا نشد' . (self::token() === '' ? ' (یا مخزن خصوصی است و GITHUB_TOKEN تنظیم نشده)' : '') . '.');
        }
        if ($r['status'] === 401) {
            throw new \RuntimeException('توکن GitHub معتبر نیست (GITHUB_TOKEN در .env).');
        }
        if ($r['status'] < 200 || $r['status'] >= 300) {
            throw new \RuntimeException($r['error'] !== '' ? 'ارتباط با GitHub برقرار نشد: ' . $r['error'] : 'GitHub پاسخ معتبری نداد (HTTP ' . $r['status'] . ').');
        }
        $j = json_decode($data, true);
        if (!is_array($j)) {
            throw new \RuntimeException('پاسخ GitHub قابل خواندن نبود.');
        }
        if (isset($j['message']) && !isset($j['sha']) && !isset($j['tree'])) {
            throw new \RuntimeException('GitHub: ' . (string) $j['message']);
        }
        return $j;
    }

    /** The curl connection to GitHub, kept open between the calls of one PHP request (so the files of a download step share one tunnel through the server's proxy). */
    private static $curl = null;

    /** Closes the kept-open connection: after a failure nothing of it is reused — the next request opens a new one. */
    private static function dropConnection(): void
    {
        if (self::$curl !== null) {
            curl_close(self::$curl);
            self::$curl = null;
        }
    }

    /**
     * HTTP GET to a file (curl) or to memory (fopen fallback when $body is wanted). The curl connection stays open for the next call;
     * one that failed is dropped.
     * @return array{status: int, error: string, body?: string}
     */
    private static function request(string $url, array $headers, string $toFile, bool $wantBody = false, float $timeout = self::REQUEST_TIMEOUT): array
    {
        $headers = array_merge(['User-Agent: BARANG-CMS-Updater'], $headers);
        $timeout = (int) max(1, $wantBody ? min($timeout, 30) : $timeout);
        // what GitHub says about the hourly number of calls of this server, for the message when it is used up
        $rate = [];
        $keep = static function (string $line) use (&$rate): int {
            $p = strpos($line, ':');
            if ($p !== false) {
                $k = strtolower(trim(substr($line, 0, $p)));
                if ($k === 'x-ratelimit-remaining' || $k === 'x-ratelimit-reset') {
                    $rate[$k] = trim(substr($line, $p + 1));
                }
            }
            return strlen($line);
        };
        if (function_exists('curl_init')) {
            $ch = self::$curl ??= curl_init();
            curl_reset($ch);
            $opts = [CURLOPT_URL => $url, CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 5, CURLOPT_CONNECTTIMEOUT => 15, CURLOPT_TIMEOUT => $timeout,
                // a file is asked for uncompressed, so that a broken download can be continued byte for byte; an API answer may be compressed
                CURLOPT_ENCODING => $wantBody ? '' : 'identity', CURLOPT_SSL_VERIFYPEER => true, CURLOPT_SSL_VERIFYHOST => 2, CURLOPT_USERAGENT => 'BARANG-CMS-Updater', CURLOPT_HTTPHEADER => $headers,
                CURLOPT_HEADERFUNCTION => static fn ($h, string $line): int => $keep($line)];
            $fp = null;
            if ($wantBody) {
                $opts[CURLOPT_RETURNTRANSFER] = true;
            } else {
                $fp = @fopen($toFile, 'wb');
                if (!$fp) {
                    return ['status' => 0, 'error' => 'فایل موقت برای دانلود ساخته نشد (' . basename($toFile) . ')'];
                }
                $opts[CURLOPT_FILE] = $fp;
            }
            curl_setopt_array($ch, $opts);
            $data = curl_exec($ch);
            $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
            $err = (string) curl_error($ch);
            if ($fp) {
                fclose($fp);
            }
            if ($data === false) {
                self::dropConnection();
            }
            $out = ['status' => $status, 'error' => $data === false && $err !== '' ? $err : '', 'rate' => $rate];
            if ($wantBody) {
                $out['body'] = (string) $data;
            }
            return $out;
        }
        if (!(bool) ini_get('allow_url_fopen')) {
            return ['status' => 0, 'error' => 'نه curl در دسترس است و نه allow_url_fopen روشن است؛ از پشتیبانی هاست بخواهید یکی از این دو را فعال کند.'];
        }
        $ctx = stream_context_create(['http' => ['timeout' => $timeout, 'follow_location' => 1, 'max_redirects' => 5, 'header' => implode("\r\n", $headers), 'ignore_errors' => true],
            'ssl' => ['verify_peer' => true, 'verify_peer_name' => true]]);
        $data = @file_get_contents($url, false, $ctx);
        if ($data === false) {
            return ['status' => 0, 'error' => 'دانلود ناموفق بود (allow_url_fopen).'];
        }
        if (!$wantBody) {
            file_put_contents($toFile, $data);
        }
        foreach ((array) ($http_response_header ?? []) as $line) { // set by file_get_contents() just now
            $keep((string) $line);
        }
        preg_match('#HTTP/\S+\s+(\d{3})#', (string) ($http_response_header[0] ?? ''), $m);
        return ['status' => (int) ($m[1] ?? 200), 'error' => '', 'rate' => $rate] + ($wantBody ? ['body' => $data] : []);
    }

    /* ------------------------------------------------------------------ helpers */

    private static function writableDir(string $dir): bool
    {
        while (!is_dir($dir) && dirname($dir) !== $dir) {
            $dir = dirname($dir);
        }
        return is_dir($dir) && is_writable($dir);
    }

    private static function json(string $file, array $data): void
    {
        self::ensureDir(dirname($file));
        file_put_contents($file, json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX);
    }

    private static function readJson(string $file): array
    {
        $v = is_file($file) ? json_decode((string) file_get_contents($file), true) : null;
        return is_array($v) ? $v : [];
    }

    private static function ensureDir(string $dir): void
    {
        if (!is_dir($dir)) {
            @mkdir($dir, 0755, true);
        }
        if (is_dir(self::DIR) && !is_file(self::DIR . '/.htaccess')) {
            @file_put_contents(self::DIR . '/.htaccess', "Require all denied\n");
        }
    }

    private static function prune(): void
    {
        $all = glob(self::DIR . '/prev-*', GLOB_ONLYDIR) ?: [];
        rsort($all, SORT_STRING);
        foreach (array_slice($all, self::MAX_KEEP) as $old) {
            self::rrmdir($old);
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
