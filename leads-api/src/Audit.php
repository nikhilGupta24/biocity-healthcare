<?php
declare(strict_types=1);

namespace Leads;

final class Audit
{
    public static function log(string $action, ?int $leadId = null, ?string $detail = null, ?array $user = null): void
    {
        $user ??= Auth::current();
        try {
            Db::insert('audit_log', [
                'at' => Db::now(),
                'user_id' => $user['id'] ?? null,
                'username' => isset($user['username']) ? mb_substr((string) $user['username'], 0, 60) : (PHP_SAPI === 'cli' ? 'cli' : null),
                'action' => substr($action, 0, 60),
                'lead_id' => $leadId,
                'detail' => $detail !== null ? mb_substr($detail, 0, 500) : null,
                'ip_hash' => PHP_SAPI === 'cli' ? null : Http::ipHash(),
            ]);
        } catch (\Throwable $e) {
            error_log('audit: ' . $e->getMessage());
        }
    }

    public static function cleanup(): int
    {
        return Db::exec('DELETE FROM audit_log WHERE at < ?', [Db::now(-86400 * Config::int('AUDIT_RETENTION_DAYS', 730))]);
    }
}
