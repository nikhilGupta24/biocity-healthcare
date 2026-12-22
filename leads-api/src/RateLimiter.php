<?php
declare(strict_types=1);

namespace Leads;

/** Fixed-window counters in the rate_limits table. Keys never contain raw personal data (hash them first). */
final class RateLimiter
{
    /** Counts a hit; false when the key already reached $max in the current window. */
    public static function hit(string $key, int $max, int $window): bool
    {
        $key = substr($key, 0, 100);
        $now = time();
        $pdo = Db::pdo();
        try {
            $pdo->beginTransaction();
            $row = Db::one('SELECT hits, reset_at FROM rate_limits WHERE rl_key = ?' . (Db::driver() === 'mysql' ? ' FOR UPDATE' : ''), [$key]);
            if ($row === null) {
                Db::exec('INSERT INTO rate_limits (rl_key, hits, reset_at) VALUES (?, 1, ?)', [$key, $now + $window]);
                $ok = true;
            } elseif ((int) $row['reset_at'] <= $now) {
                Db::exec('UPDATE rate_limits SET hits = 1, reset_at = ? WHERE rl_key = ?', [$now + $window, $key]);
                $ok = true;
            } elseif ((int) $row['hits'] >= $max) {
                $ok = false;
            } else {
                Db::exec('UPDATE rate_limits SET hits = hits + 1 WHERE rl_key = ?', [$key]);
                $ok = true;
            }
            $pdo->commit();
            return $ok;
        } catch (\PDOException $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            error_log('rate limiter: ' . $e->getMessage());
            return true;
        }
    }

    /** Current count without adding a hit. */
    public static function count(string $key): int
    {
        $row = Db::one('SELECT hits, reset_at FROM rate_limits WHERE rl_key = ?', [substr($key, 0, 100)]);
        return $row && (int) $row['reset_at'] > time() ? (int) $row['hits'] : 0;
    }

    public static function clear(string $key): void
    {
        Db::exec('DELETE FROM rate_limits WHERE rl_key = ?', [substr($key, 0, 100)]);
    }

    public static function cleanup(): int
    {
        return Db::exec('DELETE FROM rate_limits WHERE reset_at < ?', [time()]);
    }
}
