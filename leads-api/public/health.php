<?php
declare(strict_types=1);

require __DIR__ . '/_boot.php';

use Leads\Config;
use Leads\Db;
use Leads\Http;

Http::securityHeaders();
/* DEBUG_HEADERS (off by default): adds header names + IP headers so you can see what the CDN forwards. Turn off after checking. */
$debug = Config::bool('DEBUG_HEADERS') ? ['proxy' => Http::proxyDebug()] : [];
try {
    Db::val('SELECT 1 FROM leads LIMIT 1');
    Http::json(200, ['ok' => true, 'db' => 'ok', 'time' => date('c')] + $debug);
} catch (\Throwable $e) {
    error_log('health: ' . $e->getMessage());
    Http::json(503, ['ok' => false, 'db' => 'down'] + $debug);
}
