<?php
declare(strict_types=1);

/* ------------------------------------------------------------------ output */
function h(mixed $v): string
{
    return htmlspecialchars((string) $v, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function e(mixed $v): void
{
    echo h($v);
}

/** Output a value that is already trusted HTML (sanitised when saved). */
function raw(mixed $v): void
{
    echo (string) $v;
}

/* ------------------------------------------------------------------ config */
function config(string $path = '', mixed $default = null): mixed
{
    return App\Core\Config::get($path, $default);
}

function db(): PDO
{
    return App\Core\Database::pdo();
}

function app_url(string $path = ''): string
{
    $base = (string) config('app.url', '');
    return $base . '/' . ltrim($path, '/');
}

/** Public asset URL with a cache-busting version. */
function asset(string $path): string
{
    $path = '/' . ltrim($path, '/');
    $file = PUBLIC_PATH . $path;
    $v = is_file($file) ? (string) filemtime($file) : APP_VERSION;
    return $path . '?v=' . $v;
}

/** Absolute URL to a media path ("/media/…") stored in the database. */
function media_url(?string $path): string
{
    if ($path === null || $path === '') {
        return '';
    }
    if (preg_match('#^(https?:)?//#i', $path)) {
        return $path;
    }
    return '/' . ltrim($path, '/');
}

/* ------------------------------------------------------------------ http */
function redirect(string $url, int $code = 302): void
{
    if (PHP_SAPI === 'cli') {
        return;
    }
    if (!headers_sent()) {
        header('Location: ' . $url, true, $code);
    }
    exit;
}

function is_post(): bool
{
    return strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST';
}

function client_ip(): string
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    // Only trust forwarding headers when the site sits behind a known proxy (set TRUST_PROXY=1).
    if (App\Core\Env::bool('TRUST_PROXY', false)) {
        // Of the forwarded chain only the last entry was written by the proxy itself; the ones before it come from the
        // client's own request and can say anything, so they must not decide a rate limit or an audit line.
        if (($_SERVER['HTTP_X_FORWARDED_FOR'] ?? '') !== '') {
            $chain = explode(',', (string) $_SERVER['HTTP_X_FORWARDED_FOR']);
            $ip = trim((string) end($chain));
        } elseif (($_SERVER['HTTP_X_REAL_IP'] ?? '') !== '') {
            $ip = trim((string) $_SERVER['HTTP_X_REAL_IP']);
        }
    }
    return filter_var($ip, FILTER_VALIDATE_IP) ? $ip : '0.0.0.0';
}

function is_ajax(): bool
{
    return App\Core\Request::wantsJson();
}

/* ------------------------------------------------------------------ text */
function now(): string
{
    return date('Y-m-d H:i:s');
}

function str_slug(string $s): string
{
    $s = trim($s);
    $s = preg_replace('/[^\p{L}\p{Nd}]+/u', '-', $s);
    $s = trim((string) $s, '-');
    return mb_strtolower($s);
}

function str_limit(string $s, int $len = 120): string
{
    return mb_strlen($s) > $len ? rtrim(mb_substr($s, 0, $len)) . '…' : $s;
}

function str_strip_html(string $html): string
{
    return trim(preg_replace('/\s+/u', ' ', html_entity_decode(strip_tags($html), ENT_QUOTES | ENT_HTML5, 'UTF-8')) ?? '');
}

function fa_num(int|string $n): string
{
    return strtr((string) $n, ['0' => '۰', '1' => '۱', '2' => '۲', '3' => '۳', '4' => '۴', '5' => '۵', '6' => '۶', '7' => '۷', '8' => '۸', '9' => '۹']);
}

function en_num(string $n): string
{
    return strtr($n, ['۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4', '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9', '٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9']);
}

/** "2026-12-28 14:05:00" → "۷ دی ۱۴۰۵ – ۱۴:۰۵" */
function jalali(?string $datetime, bool $withTime = true): string
{
    if (!$datetime || $datetime === '0000-00-00 00:00:00') {
        return '—';
    }
    $t = strtotime($datetime);
    if ($t === false) {
        return '—';
    }
    [$jy, $jm, $jd] = App\Core\Date::toJalali((int) date('Y', $t), (int) date('n', $t), (int) date('j', $t));
    $months = ['', 'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
    $out = fa_num($jd) . ' ' . $months[$jm] . ' ' . fa_num($jy);
    return $withTime ? $out . ' – ' . fa_num(date('H:i', $t)) : $out;
}

function bytes_format(int $bytes): string
{
    $units = ['B', 'KB', 'MB', 'GB'];
    $i = 0;
    $value = (float) $bytes;
    while ($value >= 1024 && $i < 3) {
        $value /= 1024;
        $i++;
    }
    return fa_num((string) round($value, $i > 1 ? 1 : 0)) . ' ' . $units[$i];
}

/** Random hex token. */
function token(int $bytes = 32): string
{
    return bin2hex(random_bytes($bytes));
}
