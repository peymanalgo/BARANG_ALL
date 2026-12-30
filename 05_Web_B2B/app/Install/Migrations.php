<?php
declare(strict_types=1);

namespace App\Install;

use App\Core\Database;
use App\Core\Log;

/**
 * SQL update files (database/updates/*.sql), applied in file-name order, once each.
 *
 * Every change an installed database needs ships as a numbered file here (001-….sql, 002-….sql). The control panel
 * updater runs the pending files before the new code goes live; a copy that received its files by hand runs them on
 * the first request afterwards (Installer::ensureSchema). The `updates` table remembers which files have run, so a
 * file is never run twice even when its content changes later.
 *
 * Files hold plain SQL statements separated by ";" (comments allowed); stored programs that need DELIMITER are not
 * supported. A file made of data statements only (INSERT/UPDATE/DELETE/SELECT) runs inside one transaction.
 */
final class Migrations
{
    private const DIR = APP_ROOT . '/database/updates';

    /** Bookkeeping table (also part of schema.sql; created here for installations that predate it). */
    public static function ensureTable(): void
    {
        Database::pdo()->exec('CREATE TABLE IF NOT EXISTS ' . Database::name('updates') . ' (
            `name` VARCHAR(120) NOT NULL,
            `checksum` CHAR(40) NOT NULL,
            `applied_at` DATETIME NOT NULL,
            `took` INT UNSIGNED NOT NULL DEFAULT 0,
            PRIMARY KEY (`name`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci');
    }

    /** @return array<string, string> file name => path, in order */
    public static function files(): array
    {
        $out = [];
        foreach (glob(self::DIR . '/*.sql') ?: [] as $f) {
            $out[basename($f)] = $f;
        }
        ksort($out, SORT_STRING);
        return $out;
    }

    /** Name of the newest update file, '' when there is none (part of the schema marker, so a new file re-triggers the upgrade). */
    public static function latest(): string
    {
        $names = array_keys(self::files());
        return $names ? (string) end($names) : '';
    }

    /**
     * Every update file with its state: pending (never run), applied, changed (content differs from the run copy) or missing (ran once, file gone).
     * @return array<string, array{file: string, checksum: string, applied_at: string, status: string}>
     */
    public static function state(): array
    {
        self::ensureTable();
        $applied = array_column(Database::fetchAll('SELECT name, checksum, applied_at FROM ' . Database::name('updates')), null, 'name');
        $out = [];
        foreach (self::files() as $name => $path) {
            $sum = (string) (sha1_file($path) ?: '');
            $row = $applied[$name] ?? null;
            $out[$name] = [
                'file' => $name, 'checksum' => $sum, 'applied_at' => (string) ($row['applied_at'] ?? ''),
                'status' => !$row ? 'pending' : (($row['checksum'] === $sum || (string) $row['checksum'] === '') ? 'applied' : 'changed'),
            ];
            unset($applied[$name]);
        }
        foreach ($applied as $name => $row) {
            $out[$name] = ['file' => (string) $name, 'checksum' => (string) $row['checksum'], 'applied_at' => (string) $row['applied_at'], 'status' => 'missing'];
        }
        return $out;
    }

    /**
     * Run the pending files in order. Stops at the first failing statement (nothing after it runs).
     * @return array{applied: string[], changed: string[], statements: int}
     */
    public static function run(): array
    {
        $result = ['applied' => [], 'changed' => [], 'statements' => 0];
        $state = self::state();
        $pending = [];
        foreach ($state as $name => $s) {
            if ($s['status'] === 'pending') {
                $pending[$name] = $s['checksum'];
            } elseif ($s['status'] === 'changed') {
                $result['changed'][] = $name;
            }
        }
        if (!$pending) {
            return $result;
        }
        $pdo = Database::pdo();
        foreach ($pending as $name => $checksum) {
            $statements = self::split((string) file_get_contents(self::DIR . '/' . $name));
            $transaction = self::dataOnly($statements);
            $t = microtime(true);
            if ($transaction) {
                $pdo->beginTransaction();
            }
            try {
                foreach ($statements as $n => $stmt) {
                    try {
                        $pdo->exec($stmt);
                    } catch (\PDOException $e) {
                        throw new \RuntimeException($name . ' — statement ' . ($n + 1) . ': ' . $e->getMessage() . ' — ' . mb_substr($stmt, 0, 160), 0, $e);
                    }
                    $result['statements']++;
                }
                if ($transaction) {
                    $pdo->commit();
                }
            } catch (\Throwable $e) {
                if ($transaction && $pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $e;
            }
            Database::exec('INSERT INTO ' . Database::name('updates') . ' (`name`, `checksum`, `applied_at`, `took`) VALUES (?, ?, ?, ?)', [$name, $checksum, now(), (int) round((microtime(true) - $t) * 1000)]);
            $result['applied'][] = $name;
            Log::info('update file applied: ' . $name . ' (' . count($statements) . ' statements)');
        }
        return $result;
    }

    /** Executable statements of an SQL file: comments dropped, strings and quoted names kept intact. @return string[] */
    public static function split(string $sql): array
    {
        if (preg_match('/^\s*DELIMITER\b/m', $sql)) {
            throw new \RuntimeException('DELIMITER is not supported in update files (stored programs cannot be split automatically).');
        }
        $out = [];
        $buf = '';
        $n = strlen($sql);
        $quote = null;
        for ($i = 0; $i < $n; $i++) {
            $c = $sql[$i];
            $next = $i + 1 < $n ? $sql[$i + 1] : '';
            if ($quote !== null) {
                $buf .= $c;
                if ($c === '\\' && $quote !== '`' && $next !== '') {
                    $buf .= $next;
                    $i++;
                } elseif ($c === $quote) {
                    if ($next === $quote) { // doubled quote inside the string
                        $buf .= $next;
                        $i++;
                    } else {
                        $quote = null;
                    }
                }
            } elseif ($c === "'" || $c === '"' || $c === '`') {
                $quote = $c;
                $buf .= $c;
            } elseif ($c === '#' || ($c === '-' && $next === '-' && ($i + 2 >= $n || ctype_space($sql[$i + 2])))) {
                while ($i < $n && $sql[$i] !== "\n") {
                    $i++;
                }
                $buf .= "\n";
            } elseif ($c === '/' && $next === '*') {
                $end = strpos($sql, '*/', $i + 2);
                $i = $end === false ? $n : $end + 1;
            } elseif ($c === ';') {
                $stmt = trim($buf);
                if ($stmt !== '') {
                    $out[] = $stmt;
                }
                $buf = '';
            } else {
                $buf .= $c;
            }
        }
        $stmt = trim($buf);
        if ($stmt !== '') {
            $out[] = $stmt;
        }
        return $out;
    }

    /** Whether every statement is a plain data statement (MySQL commits implicitly on DDL, so only these can be atomic). */
    private static function dataOnly(array $statements): bool
    {
        foreach ($statements as $s) {
            if (preg_match('/^\s*(?:CREATE|ALTER|DROP|RENAME|TRUNCATE|GRANT|REVOKE|LOAD|LOCK|UNLOCK|SET|CALL|PREPARE|EXECUTE|DEALLOCATE|ANALYZE|OPTIMIZE|FLUSH|REPAIR|INSTALL|UNINSTALL|START|BEGIN|COMMIT|ROLLBACK|SAVEPOINT)\b/i', $s)) {
                return false;
            }
        }
        return true;
    }
}
