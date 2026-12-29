<?php
declare(strict_types=1);

namespace App\Site;

use App\Core\Database;
use App\Core\HttpException;

/** Stateless anti-spam token for the public forms (pages are cached, so session tokens cannot be used). */
final class FormToken
{
    private static ?string $secret = null;

    private static function secret(): string
    {
        if (self::$secret === null) {
            $file = STORAGE_PATH . '/secret.key';
            if (!is_file($file)) {
                if (!is_dir(STORAGE_PATH)) {
                    @mkdir(STORAGE_PATH, 0775, true);
                }
                @file_put_contents($file, token(32), LOCK_EX);
            }
            self::$secret = is_file($file) ? trim((string) file_get_contents($file)) : hash('sha256', (string) config('app.url') . __FILE__);
        }
        return self::$secret;
    }

    public static function make(string $form, ?string $day = null): string
    {
        return hash_hmac('sha256', $form . '|' . ($day ?? date('Y-m-d')), self::secret());
    }

    public static function check(string $form, string $token): bool
    {
        $token = trim($token);
        if ($token === '' || strlen($token) !== 64) {
            return false;
        }
        return hash_equals(self::make($form), $token) || hash_equals(self::make($form, date('Y-m-d', time() - 86400)), $token);
    }
}
