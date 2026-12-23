<?php
declare(strict_types=1);

namespace Leads;

final class Config
{
    /** @var array<string,mixed> */
    private static array $c = [];

    public static function load(string $file): void
    {
        $data = require $file;
        if (!is_array($data)) {
            throw new \RuntimeException('config.php must return an array');
        }
        self::$c = $data;
    }

    public static function get(string $key, mixed $default = null): mixed
    {
        return array_key_exists($key, self::$c) && self::$c[$key] !== null ? self::$c[$key] : $default;
    }

    public static function str(string $key, string $default = ''): string
    {
        return trim((string) self::get($key, $default));
    }

    public static function int(string $key, int $default): int
    {
        return (int) self::get($key, $default);
    }

    /** true / 1 / "true" / "yes" / "on" → true; anything else (incl. missing) → $default or false. */
    public static function bool(string $key, bool $default = false): bool
    {
        $v = self::get($key, $default);
        return is_bool($v) ? $v : filter_var($v, FILTER_VALIDATE_BOOLEAN);
    }

    /** Accepts an array or a comma-separated string. @return list<string> */
    public static function list(string $key): array
    {
        $v = self::get($key, []);
        if (is_string($v)) {
            $v = explode(',', $v);
        }
        return array_values(array_filter(array_map(static fn ($x) => trim((string) $x), (array) $v), static fn ($x) => $x !== ''));
    }
}
