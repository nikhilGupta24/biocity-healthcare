<?php
/*
 * Apply SQL migrations from migrations/ in order (forward-only; every file is idempotent).
 *
 *   php bin/migrate.php            apply all files (already-recorded versions are skipped)
 *   php bin/migrate.php --status   list files and whether each is recorded in schema_migrations
 *
 * On hosts without SSH, import the same .sql files in phpMyAdmin instead (README, "Dashboard v2").
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require __DIR__ . '/../src/bootstrap.php';

use Leads\Db;

$files = glob(dirname(__DIR__) . '/migrations/*.sql') ?: [];
sort($files);
$done = [];
try {
    foreach (Db::all('SELECT version FROM schema_migrations') as $r) {
        $done[$r['version']] = true;
    }
} catch (\PDOException) {
    // table not created yet: the first migration creates it
}

$statusOnly = in_array('--status', $argv, true);
foreach ($files as $file) {
    $version = basename($file, '.sql');
    if ($statusOnly) {
        echo str_pad($version, 30) . (isset($done[$version]) ? 'applied' : 'pending') . "\n";
        continue;
    }
    if (isset($done[$version])) {
        echo "skip  $version (already applied)\n";
        continue;
    }
    $sql = preg_replace('/^\s*--.*$/m', '', (string) file_get_contents($file)) ?? '';
    $statements = array_filter(array_map('trim', preg_split('/;\s*\n/', $sql) ?: []), static fn ($s) => $s !== '');
    $t = microtime(true);
    foreach ($statements as $i => $stmt) {
        try {
            Db::pdo()->exec($stmt);
        } catch (\PDOException $e) {
            fwrite(STDERR, "FAIL  $version, statement " . ($i + 1) . ': ' . $e->getMessage() . "\n" . mb_substr($stmt, 0, 300) . "\n");
            exit(1);
        }
    }
    printf("ok    %s (%d statements, %.0f ms)\n", $version, count($statements), 1000 * (microtime(true) - $t));
}
