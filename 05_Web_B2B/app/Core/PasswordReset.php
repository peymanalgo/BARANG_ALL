<?php
declare(strict_types=1);

namespace App\Core;

/** Single-use, time-limited password reset links (table password_resets; only the sha256 of the token is stored). */
final class PasswordReset
{
    public const TTL_MINUTES = 30;

    /** Create a link token for a user (older tokens of the same user stop working). @return string raw token to put in the e-mail */
    public static function issue(array $user, string $ip): string
    {
        $token = token(32);
        Database::exec('DELETE FROM password_resets WHERE user_id = ?', [(int) $user['id']]);
        Database::insert('password_resets', [
            'user_id' => (int) $user['id'], 'token' => hash('sha256', $token), 'ip' => $ip,
            'created_at' => now(), 'expires_at' => date('Y-m-d H:i:s', time() + self::TTL_MINUTES * 60),
        ]);
        return $token;
    }

    /** @return array|null the reset row (with user_id) when the token is valid, unused and not expired */
    public static function find(string $token): ?array
    {
        $token = trim($token);
        if (preg_match('/^[a-f0-9]{64}$/', $token) !== 1) {
            return null;
        }
        $row = Database::fetch('SELECT * FROM password_resets WHERE token = ? AND used_at IS NULL AND expires_at >= ?', [hash('sha256', $token), now()]);
        return $row ?: null;
    }

    public static function consume(int $id): void
    {
        Database::update('password_resets', ['used_at' => now()], 'id = ?', [$id]);
    }

    /** Forget every outstanding link of a user (after a password change). */
    public static function purge(int $userId): void
    {
        Database::exec('DELETE FROM password_resets WHERE user_id = ?', [$userId]);
    }

    /** Housekeeping for old rows; cheap enough to run whenever a link is requested. */
    public static function gc(): void
    {
        Database::exec('DELETE FROM password_resets WHERE created_at < ?', [date('Y-m-d H:i:s', time() - 86400)]);
    }
}
