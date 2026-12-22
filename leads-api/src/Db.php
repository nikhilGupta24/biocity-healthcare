<?php
declare(strict_types=1);

namespace Leads;

use PDO;

/** Thin PDO wrapper. Prepared statements only; table/column names always come from code, never from input. */
final class Db
{
    private static ?PDO $pdo = null;

    public static function pdo(): PDO
    {
        if (self::$pdo === null) {
            $dsn = Config::str('DB_DSN');
            if ($dsn === '') {
                throw new \RuntimeException('DB_DSN not configured');
            }
            self::$pdo = new PDO($dsn, Config::str('DB_USER') ?: null, (string) Config::get('DB_PASS', '') ?: null, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
                PDO::ATTR_STRINGIFY_FETCHES => false,
            ]);
            if (self::driver() === 'sqlite') {
                self::$pdo->exec('PRAGMA foreign_keys = ON');
                self::$pdo->exec('PRAGMA busy_timeout = 5000');
            } else {
                self::$pdo->exec("SET NAMES utf8mb4");
            }
        }
        return self::$pdo;
    }

    public static function driver(): string
    {
        return (string) self::pdo()->getAttribute(PDO::ATTR_DRIVER_NAME);
    }

    public static function now(int $offsetSeconds = 0): string
    {
        return date('Y-m-d H:i:s', time() + $offsetSeconds);
    }

    /** @return list<array<string,mixed>> */
    public static function all(string $sql, array $params = []): array
    {
        $st = self::pdo()->prepare($sql);
        $st->execute($params);
        return $st->fetchAll();
    }

    /** @return array<string,mixed>|null */
    public static function one(string $sql, array $params = []): ?array
    {
        $st = self::pdo()->prepare($sql);
        $st->execute($params);
        $row = $st->fetch();
        return $row === false ? null : $row;
    }

    public static function val(string $sql, array $params = []): mixed
    {
        $st = self::pdo()->prepare($sql);
        $st->execute($params);
        $v = $st->fetchColumn();
        return $v === false ? null : $v;
    }

    public static function exec(string $sql, array $params = []): int
    {
        $st = self::pdo()->prepare($sql);
        $st->execute($params);
        return $st->rowCount();
    }

    /** @param array<string,mixed> $row */
    public static function insert(string $table, array $row): int
    {
        $cols = array_keys($row);
        $sql = 'INSERT INTO ' . $table . ' (' . implode(', ', $cols) . ') VALUES (' . implode(', ', array_fill(0, count($cols), '?')) . ')';
        self::exec($sql, array_values($row));
        return (int) self::pdo()->lastInsertId();
    }

    /** @param array<string,mixed> $row */
    public static function update(string $table, array $row, string $where, array $params = []): int
    {
        if (!$row) {
            return 0;
        }
        $set = implode(', ', array_map(static fn ($c) => $c . ' = ?', array_keys($row)));
        return self::exec('UPDATE ' . $table . ' SET ' . $set . ' WHERE ' . $where, array_merge(array_values($row), $params));
    }

    /** Date-only expression for GROUP BY on created_at style columns (portable across MySQL and SQLite). */
    public static function dateExpr(string $col): string
    {
        return self::driver() === 'sqlite' ? "substr($col, 1, 10)" : "DATE($col)";
    }
}
