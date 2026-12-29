<?php
declare(strict_types=1);

namespace App\Core;

/** Plain PHP templates. Names are "site:home", "admin:users/index", "admin:partials/header" … */
final class View
{
    private const ROOTS = ['site' => APP_PATH . '/Site/views', 'admin' => APP_PATH . '/Admin/views', 'install' => APP_PATH . '/Install/views'];

    public static function path(string $template): string
    {
        if (!str_contains($template, ':')) {
            $template = 'site:' . $template;
        }
        [$ns, $name] = explode(':', $template, 2);
        $root = self::ROOTS[$ns] ?? self::ROOTS['site'];
        return rtrim($root, '/') . '/' . ltrim($name, '/') . '.php';
    }

    public static function exists(string $template): bool
    {
        return is_file(self::path($template));
    }

    public static function fetch(string $template, array $data = []): string
    {
        $file = self::path($template);
        if (!is_file($file)) {
            throw new \RuntimeException('Template not found: ' . $template);
        }
        extract($data, EXTR_SKIP);
        ob_start();
        try {
            include $file;
        } catch (\Throwable $e) {
            ob_end_clean();
            throw $e;
        }
        return (string) ob_get_clean();
    }

    public static function render(string $template, array $data = []): void
    {
        echo self::fetch($template, $data);
    }

    public static function partial(string $template, array $data = []): void
    {
        echo self::fetch($template, $data);
    }
}
