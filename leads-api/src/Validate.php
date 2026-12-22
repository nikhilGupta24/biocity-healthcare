<?php
declare(strict_types=1);

namespace Leads;

final class Validate
{
    /** Indian mobile: strip spaces/dashes, +91 / 91 / 0 prefix → 10 digits starting 6–9. */
    public static function phone(mixed $raw): ?string
    {
        $d = preg_replace('/\D+/', '', (string) $raw) ?? '';
        if (strlen($d) === 12 && str_starts_with($d, '91')) {
            $d = substr($d, 2);
        } elseif (strlen($d) === 11 && $d[0] === '0') {
            $d = substr($d, 1);
        }
        return preg_match('/^[6-9]\d{9}$/', $d) ? $d : null;
    }

    public static function name(mixed $raw): ?string
    {
        $s = self::text($raw, 200);
        if ($s === null) {
            return null;
        }
        $s = preg_replace('/\s+/u', ' ', $s) ?? '';
        $len = mb_strlen($s);
        if ($len < 2 || $len > 80) {
            return null;
        }
        return preg_match("/^[\\p{L}\\p{M}][\\p{L}\\p{M} .'\\-]*$/u", $s) ? $s : null;
    }

    public static function email(mixed $raw): ?string
    {
        $s = strtolower(trim((string) $raw));
        if ($s === '' || strlen($s) > 190) {
            return null;
        }
        return filter_var($s, FILTER_VALIDATE_EMAIL) ? $s : null;
    }

    /** Trimmed text without control characters (newlines kept when $multiline); '' → null. */
    public static function text(mixed $raw, int $max, bool $multiline = false): ?string
    {
        if (!is_scalar($raw)) {
            return null;
        }
        $s = (string) $raw;
        if (!mb_check_encoding($s, 'UTF-8')) {
            return null;
        }
        $s = $multiline
            ? preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', str_replace("\r\n", "\n", $s))
            : preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $s);
        $s = trim((string) $s);
        return $s === '' ? null : mb_substr($s, 0, $max);
    }

    public static function url(mixed $raw, int $max = 500): ?string
    {
        $s = self::text($raw, 2000);
        if ($s === null || !preg_match('#^https?://#i', $s) || !filter_var($s, FILTER_VALIDATE_URL)) {
            return null;
        }
        return mb_substr($s, 0, $max);
    }

    public static function bool(mixed $raw): bool
    {
        return $raw === true || $raw === 1 || in_array(strtolower((string) $raw), ['1', 'true', 'on', 'yes'], true);
    }

    /** Cart items from the site (localStorage) → bounded, typed list. @return list<array<string,mixed>> */
    public static function cart(mixed $raw): array
    {
        if (!is_array($raw)) {
            return [];
        }
        $out = [];
        foreach (array_slice($raw, 0, 30) as $it) {
            if (!is_array($it)) {
                continue;
            }
            $name = self::text($it['name'] ?? '', 160);
            if ($name === null) {
                continue;
            }
            $out[] = [
                'key' => self::text($it['key'] ?? '', 60),
                'type' => in_array($it['type'] ?? '', ['package', 'test'], true) ? $it['type'] : 'item',
                'name' => $name,
                'price' => is_numeric($it['price'] ?? null) ? max(0, (int) $it['price']) : null,
            ];
        }
        return $out;
    }

    public static function date(mixed $raw): ?string
    {
        $s = trim((string) $raw);
        return preg_match('/^\d{4}-\d{2}-\d{2}$/', $s) && checkdate((int) substr($s, 5, 2), (int) substr($s, 8, 2), (int) substr($s, 0, 4)) ? $s : null;
    }

    /** <input type="datetime-local"> value → 'Y-m-d H:i:s' */
    public static function datetimeLocal(mixed $raw): ?string
    {
        $s = trim((string) $raw);
        if (!preg_match('/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(:\d{2})?$/', $s, $m) || self::date($m[1]) === null) {
            return null;
        }
        return $m[1] . ' ' . $m[2] . ':00';
    }
}
