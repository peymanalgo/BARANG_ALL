<?php
declare(strict_types=1);

namespace App\Core;

use PDO;

/** Database backup written in pure PHP (no mysqldump needed), for hosts without shell access. */
final class Backup
{
    private const BATCH = 400;

    /** Dump the whole database as SQL and send it to the browser as a download (.sql.gz when zlib is available). */
    public static function download(?string $filename = null): never
    {
        $filename ??= 'b2b-' . date('Ymd-Hi') . '.sql';
        $gzip = function_exists('deflate_init');
        if ($gzip) {
            $filename .= '.gz';
        }
        header('Content-Type: ' . ($gzip ? 'application/gzip' : 'application/sql') . '; charset=utf-8');
        header('Content-Disposition: attachment; filename="' . $filename . '"');
        header('Cache-Control: no-store');
        header('X-Content-Type-Options: nosniff');
        @set_time_limit(0);
        while (ob_get_level() > 0) { // the dump goes straight to the browser, in chunks: a big database never has to fit in memory
            ob_end_flush();
        }
        if ($gzip) {
            $ctx = deflate_init(ZLIB_ENCODING_GZIP, ['level' => 6]);
            foreach (self::chunks() as $chunk) {
                echo deflate_add($ctx, $chunk, ZLIB_NO_FLUSH);
                flush();
            }
            echo deflate_add($ctx, '', ZLIB_FINISH);
        } else {
            foreach (self::chunks() as $chunk) {
                echo $chunk;
                flush();
            }
        }
        exit;
    }

    /** @return string complete SQL dump with SET FOREIGN_KEY_CHECKS so tables can be restored in any order */
    public static function export(): string
    {
        return implode('', iterator_to_array(self::chunks()));
    }

    /** The dump in chunks (header, then one piece per table and per batch of rows), with SET FOREIGN_KEY_CHECKS so tables can be restored in any order. @return \Generator<int, string> */
    public static function chunks(): \Generator
    {
        $pdo = Database::pdo();
        $db = (string) config('db.name');
        yield "-- BARANG B2B backup " . date('Y-m-d H:i:s') . " — database `{$db}`\n" .
            "SET NAMES utf8mb4;\nSET FOREIGN_KEY_CHECKS = 0;\nSET SQL_MODE = \"NO_AUTO_VALUE_ON_ZERO\";\n\n";
        $tables = array_column($pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_NUM), 0);
        foreach ($tables as $table) {
            $create = (string) ($pdo->query('SHOW CREATE TABLE `' . $table . '`')->fetch(PDO::FETCH_ASSOC)['Create Table'] ?? '');
            $create = (string) preg_replace('/ AUTO_INCREMENT=\d+/', '', $create);
            yield "DROP TABLE IF EXISTS `{$table}`;\n" . $create . ";\n";
            $columns = $pdo->query('SHOW COLUMNS FROM `' . $table . '`')->fetchAll(PDO::FETCH_ASSOC);
            $names = array_column($columns, 'Field');
            $idType = '';
            foreach ($columns as $c) {
                if ($c['Field'] === 'id') {
                    $idType = (string) $c['Type'];
                }
            }
            $paged = $idType !== '';
            $numeric = $paged && preg_match('/^(tinyint|smallint|mediumint|int|bigint)/i', $idType) === 1;
            $lastId = $numeric ? 0 : '';
            $count = 0;
            do {
                $cursor = $numeric ? (string) $lastId : $pdo->quote($lastId);
                $sql = 'SELECT * FROM `' . $table . '`' . ($paged ? ' WHERE id > ' . $cursor . ' ORDER BY id' : '') . ' LIMIT ' . self::BATCH;
                $rows = $pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC);
                $values = [];
                foreach ($rows as $row) {
                    $cells = [];
                    foreach ($row as $v) {
                        $cells[] = $v === null ? 'NULL' : $pdo->quote((string) $v);
                    }
                    $values[] = '(' . implode(',', $cells) . ')';
                    if ($paged) {
                        $lastId = $numeric ? (int) $row['id'] : (string) $row['id'];
                    }
                    $count++;
                }
                if ($values) {
                    yield "INSERT INTO `{$table}` (`" . implode('`,`', $names) . "`) VALUES\n" . implode(",\n", $values) . ";\n";
                }
            } while ($paged && count($rows) === self::BATCH);
            yield "-- {$count} row(s)\n\n";
            unset($rows, $values);
        }
        yield "SET FOREIGN_KEY_CHECKS = 1;\n";
    }
}
