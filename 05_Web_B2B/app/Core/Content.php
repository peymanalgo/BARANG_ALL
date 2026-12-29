<?php
declare(strict_types=1);

namespace App\Core;

/** Content version stamp: every admin save bumps it, which invalidates cached public pages. */
final class Content
{
    public static function version(): int
    {
        try {
            return (int) Database::value("SELECT value FROM settings WHERE `grp` = 'site' AND `name` = 'content_version'");
        } catch (\PDOException) {
            return 0;
        }
    }

    public static function bump(): void
    {
        Database::q("INSERT INTO settings (`grp`, `name`, `value`) VALUES ('site', 'content_version', '1') ON DUPLICATE KEY UPDATE `value` = CAST(`value` AS UNSIGNED) + 1");
        Cache::forget();
    }
}
