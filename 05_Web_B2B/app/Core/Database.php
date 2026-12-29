<?php
declare(strict_types=1);

namespace App\Core;

use PDO;
use PDOStatement;

/** Small PDO wrapper: one connection, prepared statements everywhere. */
final class Database
{
    private static ?PDO $pdo = null;

    public static function pdo(): PDO
    {
        if (self::$pdo instanceof PDO) {
            return self::$pdo;
        }
        $c = config('db');
        $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $c['host'], $c['port'], $c['name']);
        self::$pdo = new PDO($dsn, $c['user'], $c['pass'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_STRINGIFY_FETCHES => false,
        ]);
        self::$pdo->exec("SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci");
        self::$pdo->exec("SET time_zone = '+00:00'");
        return self::$pdo;
    }

    /** @param array<int, mixed>|array<string, mixed> $params */
    public static function q(string $sql, array $params = []): PDOStatement
    {
        $st = self::pdo()->prepare($sql);
        $st->execute(array_values($params) === $params ? array_values($params) : $params);
        return $st;
    }

    public static function fetch(string $sql, array $params = []): ?array
    {
        $row = self::q($sql, $params)->fetch();
        return $row === false ? null : $row;
    }

    public static function fetchAll(string $sql, array $params = []): array
    {
        return self::q($sql, $params)->fetchAll();
    }

    public static function value(string $sql, array $params = []): mixed
    {
        $v = self::q($sql, $params)->fetchColumn();
        return $v === false ? null : $v;
    }

    public static function exec(string $sql, array $params = []): int
    {
        return self::q($sql, $params)->rowCount();
    }

    public static function insert(string $table, array $data): int
    {
        $cols = array_keys($data);
        $sql = sprintf('INSERT INTO %s (%s) VALUES (%s)', self::name($table), implode(', ', array_map([self::class, 'name'], $cols)), implode(', ', array_fill(0, count($cols), '?')));
        self::q($sql, array_values($data));
        return (int) self::pdo()->lastInsertId();
    }

    public static function insertMany(string $table, array $rows): int
    {
        if (!$rows) {
            return 0;
        }
        $n = 0;
        self::transaction(static function () use ($table, $rows, &$n): void {
            foreach ($rows as $row) {
                self::insert($table, $row);
                $n++;
            }
        });
        return $n;
    }

    public static function update(string $table, array $data, string $where, array $params = []): int
    {
        $sets = [];
        foreach (array_keys($data) as $col) {
            $sets[] = self::name($col) . ' = ?';
        }
        $sql = sprintf('UPDATE %s SET %s WHERE %s', self::name($table), implode(', ', $sets), $where);
        return self::q($sql, array_merge(array_values($data), array_values($params)))->rowCount();
    }

    public static function delete(string $table, string $where, array $params = []): int
    {
        return self::q(sprintf('DELETE FROM %s WHERE %s', self::name($table), $where), array_values($params))->rowCount();
    }

    public static function transaction(callable $fn): mixed
    {
        $pdo = self::pdo();
        if ($pdo->inTransaction()) {
            return $fn();
        }
        $pdo->beginTransaction();
        try {
            $r = $fn();
            $pdo->commit();
            return $r;
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }

    public static function name(string $identifier): string
    {
        $prefix = (string) config('db.prefix', '');
        return '`' . str_replace('`', '', $prefix . $identifier) . '`';
    }

    public static function tableExists(string $table): bool
    {
        $c = config('db');
        return (bool) self::value('SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = ? AND table_name = ?', [$c['name'], $c['prefix'] . $table]);
    }

    public static function connected(): bool
    {
        try {
            self::value('SELECT 1');
            return true;
        } catch (\PDOException) {
            self::$pdo = null;
            return false;
        }
    }
}
