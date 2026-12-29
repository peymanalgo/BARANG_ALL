<?php
declare(strict_types=1);

namespace App\Core;

/** Plain-text e-mail through PHP's mail(); every send returns whether it was accepted. */
final class Mail
{
    /** @return array{ok: bool, error: string} */
    public static function send(string $to, string $subject, string $body, ?string $replyTo = null): array
    {
        $from = (string) config('mail.from');
        if ($from === '') {
            return ['ok' => false, 'error' => 'MAIL_FROM is not configured'];
        }
        $recipients = self::recipients($to);
        if (!$recipients) {
            return ['ok' => false, 'error' => 'no valid recipient'];
        }
        $headers = [
            'From: ' . self::encodeName((string) (config('mail.from_name') ?: config('app.name'))) . ' <' . $from . '>',
            'Content-Type: text/plain; charset=UTF-8',
            'Content-Transfer-Encoding: 8bit',
            'X-Mailer: PHP/' . phpversion(),
        ];
        if ($replyTo && filter_var($replyTo, FILTER_VALIDATE_EMAIL)) {
            $headers[] = 'Reply-To: ' . $replyTo;
        }
        try {
            $ok = @mail(implode(', ', $recipients), '=?UTF-8?B?' . base64_encode($subject) . '?=', $body, implode("\n", $headers));
            return $ok ? ['ok' => true, 'error' => ''] : ['ok' => false, 'error' => 'mail() returned false'];
        } catch (\Throwable $e) {
            return ['ok' => false, 'error' => $e->getMessage()];
        }
    }

    /** "a@x.com, b@y.com" → unique valid addresses. @return string[] */
    public static function recipients(string $list): array
    {
        $out = [];
        foreach (preg_split('/[,;\s]+/u', trim($list)) ?: [] as $address) {
            $address = trim($address);
            if (filter_var($address, FILTER_VALIDATE_EMAIL)) {
                $out[$address] = true;
            }
        }
        return array_keys($out);
    }

    private static function encodeName(string $name): string
    {
        return '=?UTF-8?B?' . base64_encode($name) . '?=';
    }
}
