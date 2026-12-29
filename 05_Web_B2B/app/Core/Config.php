<?php
declare(strict_types=1);

namespace App\Core;

final class Config
{
    private static array $items = [];

    public static function init(array $items): void
    {
        self::$items = $items;
    }

    public static function get(string $path = '', mixed $default = null): mixed
    {
        if ($path === '') {
            return self::$items;
        }
        $cur = self::$items;
        foreach (explode('.', $path) as $seg) {
            if (!is_array($cur) || !array_key_exists($seg, $cur)) {
                return $default;
            }
            $cur = $cur[$seg];
        }
        return $cur;
    }

    public static function set(string $path, mixed $value): void
    {
        $segs = explode('.', $path);
        $last = array_pop($segs);
        $ref = &self::$items;
        foreach ($segs as $seg) {
            if (!isset($ref[$seg]) || !is_array($ref[$seg])) {
                $ref[$seg] = [];
            }
            $ref = &$ref[$seg];
        }
        $ref[$last] = $value;
    }
}
