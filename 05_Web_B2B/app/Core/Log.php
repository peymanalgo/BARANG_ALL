<?php
declare(strict_types=1);

namespace App\Core;

final class Log
{
    public static function write(string $level, string $message): void
    {
        $dir = STORAGE_PATH . '/logs';
        if (!is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }
        $line = sprintf("[%s] %s: %s\n", date('Y-m-d H:i:s'), strtoupper($level), $message);
        @file_put_contents($dir . '/app-' . date('Y-m-d') . '.log', $line, FILE_APPEND | LOCK_EX);
        if (PHP_SAPI === 'cli' && config('app.debug')) {
            fwrite(STDERR, $line);
        }
    }

    public static function error(string $message): void
    {
        self::write('error', $message);
    }

    public static function info(string $message): void
    {
        self::write('info', $message);
    }
}
