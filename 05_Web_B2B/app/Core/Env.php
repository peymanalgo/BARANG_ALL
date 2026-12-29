<?php
declare(strict_types=1);

namespace App\Core;

/**
 * Reads a .env file (KEY=VALUE per line) without needing any external package.
 * Real environment variables always win over values from the file.
 */
final class Env
{
    private static bool $loaded = false;

    public static function load(string $path): void
    {
        if (self::$loaded || !is_file($path)) {
            self::$loaded = true;
            return;
        }
        self::$loaded = true;
        foreach (file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
            $line = trim($line);
            if ($line === '' || $line[0] === '#' || !str_contains($line, '=')) {
                continue;
            }
            [$k, $v] = array_map('trim', explode('=', $line, 2));
            $k = self::strip($k);
            $v = self::strip($v);
            if ($k === '' || isset($_ENV[$k]) || isset($_SERVER[$k])) {
                continue;
            }
            $_ENV[$k] = $v;
        }
    }

    public static function get(string $key, mixed $default = null): mixed
    {
        $v = $_ENV[$key] ?? $_SERVER[$key] ?? getenv($key);
        return ($v === false || $v === null || $v === '') ? $default : $v;
    }

    public static function bool(string $key, bool $default = false): bool
    {
        $v = self::get($key);
        return $v === null ? $default : filter_var($v, FILTER_VALIDATE_BOOLEAN);
    }

    private static function strip(string $s): string
    {
        if (strlen($s) >= 2 && (($s[0] === '"' && str_ends_with($s, '"')) || ($s[0] === "'" && str_ends_with($s, "'")))) {
            $s = substr($s, 1, -1);
        }
        return $s;
    }
}
