<?php
declare(strict_types=1);

namespace App\Core;

/** File-based cache for rendered public pages (invalidated by App\Core\Content::bump()). */
final class Cache
{
    private static string $dir = '';

    private static function dir(): string
    {
        if (self::$dir === '') {
            self::$dir = STORAGE_PATH . '/cache';
            if (!is_dir(self::$dir)) {
                @mkdir(self::$dir, 0775, true);
                if (!is_file(self::$dir . '/.htaccess')) {
                    @file_put_contents(self::$dir . '/.htaccess', "Require all denied\n");
                }
            }
        }
        return self::$dir;
    }

    private static function file(string $key): string
    {
        return self::dir() . '/' . preg_replace('/[^A-Za-z0-9_.-]/', '_', $key) . '.cache';
    }

    public static function get(string $key): ?string
    {
        $f = self::file($key);
        if (!is_file($f)) {
            return null;
        }
        $data = @file_get_contents($f);
        if ($data === false || strlen($data) < 10) {
            return null;
        }
        $expires = (int) substr($data, 0, 10);
        if ($expires > 0 && $expires < time()) {
            @unlink($f);
            return null;
        }
        return (string) substr($data, 10);
    }

    public static function put(string $key, string $value, int $ttlSeconds = 3600): void
    {
        $expires = $ttlSeconds > 0 ? time() + $ttlSeconds : 0;
        @file_put_contents(self::file($key), str_pad((string) $expires, 10, '0', STR_PAD_LEFT) . $value, LOCK_EX);
    }

    public static function remember(string $key, callable $fn, int $ttlSeconds = 3600): string
    {
        $hit = self::get($key);
        if ($hit !== null) {
            return $hit;
        }
        $value = (string) $fn();
        self::put($key, $value, $ttlSeconds);
        return $value;
    }

    public static function forget(string $prefix = ''): void
    {
        foreach (glob(self::dir() . '/*.cache') ?: [] as $f) {
            $name = basename($f, '.cache');
            // rate-limit counters ("rl.…") live by their own lifetime: saving content must not reset them
            if ($prefix === '' && str_starts_with($name, 'rl.')) {
                continue;
            }
            if ($prefix === '' || str_starts_with($name, $prefix)) {
                @unlink($f);
            }
        }
    }
}
