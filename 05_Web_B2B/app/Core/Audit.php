<?php
declare(strict_types=1);

namespace App\Core;

final class Audit
{
    /** @param array<string, mixed>|scalar|null $data */
    public static function log(string $action, string $subject, ?string $subjectId = null, mixed $data = null): void
    {
        try {
            $userId = Auth::id() ?: null;
            Database::insert('audit_log', [
                'user_id' => $userId,
                'username' => Auth::user()['username'] ?? (($userId === null && PHP_SAPI === 'cli') ? 'cli' : null),
                'action' => mb_substr($action, 0, 80),
                'subject' => mb_substr($subject, 0, 80),
                'subject_id' => $subjectId === null ? null : mb_substr($subjectId, 0, 40),
                'data' => $data === null ? null : mb_substr(json_encode($data, JSON_UNESCAPED_UNICODE), 0, 60000),
                'ip' => PHP_SAPI === 'cli' ? null : client_ip(),
                'created_at' => now(),
            ]);
        } catch (\Throwable $e) {
            Log::error('audit failed: ' . $e->getMessage());
        }
    }
}
