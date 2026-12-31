<?php
declare(strict_types=1);

namespace App\Core;

/** Lightweight visitor counters (tables visit_days / visit_pages): hits per day and per page, bots counted separately. */
final class Visits
{
    private const BOT = '/bot|crawl|spider|slurp|curl|wget|python|scan|preview|fetcher|monitor|headless|lighthouse|phantom|libwww|go-http|java\/|okhttp|dart\/|facebookexternalhit|bingpreview|yandex|ahrefs|semrush|mj12|dotbot|petalbot|bytespider|gptbot|claudebot|applebot|duckduck|baiduspider|sogou|exabot|facebook/i';

    /** Count one rendered page. Never throws: statistics must not break the site. */
    public static function track(string $path): void
    {
        if (PHP_SAPI === 'cli') {
            return;
        }
        $ua = (string) ($_SERVER['HTTP_USER_AGENT'] ?? '');
        $bot = $ua === '' || preg_match(self::BOT, $ua) === 1 ? 1 : 0;
        $path = '/' . trim($path, '/');
        if ($path === '/') {
            $path = '/';
        }
        try {
            $day = date('Y-m-d');
            Database::q('INSERT INTO visit_days (day, hits, bots) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE hits = hits + ?, bots = bots + ?', [$day, 1 - $bot, $bot, 1 - $bot, $bot]);
            if (!$bot && $path !== '') {
                Database::q('INSERT INTO visit_pages (day, path, hits) VALUES (?, ?, 1) ON DUPLICATE KEY UPDATE hits = hits + 1', [$day, mb_substr($path, 0, 190)]);
            }
        } catch (\Throwable $e) {
            // ignore: tables missing or database busy
        }
    }

    /** @return array{today:int, yesterday:int, month:int, total:int, bots_today:int} */
    public static function summary(): array
    {
        $d = static fn (string $where, array $args = []): int => (int) Database::value('SELECT COALESCE(SUM(hits), 0) FROM visit_days WHERE ' . $where, $args);
        return [
            // days are stored with the PHP (Tehran) date while the MySQL session runs in UTC: CURDATE() would be yesterday until 03:30
            'today' => $d('day = ?', [date('Y-m-d')]),
            'yesterday' => $d('day = ?', [date('Y-m-d', strtotime('-1 day'))]),
            'month' => $d('day >= ?', [date('Y-m-01')]),
            'total' => $d('1 = 1'),
            'bots_today' => (int) Database::value('SELECT COALESCE(SUM(bots), 0) FROM visit_days WHERE day = ?', [date('Y-m-d')]),
        ];
    }

    /** @return array<string, array{day:string, label:string, hits:int, bots:int}> keyed by Y-m-d for the last $days days (today last), zero-filled */
    public static function days(int $days): array
    {
        $rows = Database::fetchAll('SELECT day, hits, bots FROM visit_days WHERE day >= ? ORDER BY day', [date('Y-m-d', strtotime('-' . max(0, $days - 1) . ' day'))]);
        $byDay = [];
        foreach ($rows as $r) {
            $byDay[(string) $r['day']] = ['day' => (string) $r['day'], 'label' => jalali((string) $r['day'] . ' 12:00:00', false), 'hits' => (int) $r['hits'], 'bots' => (int) $r['bots']];
        }
        $out = [];
        for ($i = $days - 1; $i >= 0; $i--) {
            $key = date('Y-m-d', strtotime("-$i day"));
            $out[$key] = $byDay[$key] ?? ['day' => $key, 'label' => jalali($key . ' 12:00:00', false), 'hits' => 0, 'bots' => 0];
        }
        return $out;
    }

    /** @return array<int, array{path:string, hits:int}> */
    public static function topPages(int $days = 7, int $limit = 10): array
    {
        return array_map(static fn (array $r): array => ['path' => (string) $r['path'], 'hits' => (int) $r['hits']],
            Database::fetchAll('SELECT path, SUM(hits) AS hits FROM visit_pages WHERE day >= ? GROUP BY path ORDER BY hits DESC LIMIT ' . max(1, $limit), [date('Y-m-d', strtotime('-' . max(0, $days - 1) . ' day'))]));
    }

    public static function reset(): void
    {
        Database::exec('DELETE FROM visit_pages');
        Database::exec('DELETE FROM visit_days');
    }
}
