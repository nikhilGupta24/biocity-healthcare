<?php
/*
 * Shared bootstrap for public endpoints, the admin dashboard and bin/ scripts.
 * Lives outside the web root; public/_boot.php locates it.
 */
declare(strict_types=1);

namespace Leads;

const ROOT = __DIR__ . '/..';

spl_autoload_register(static function (string $class): void {
    $prefix = __NAMESPACE__ . '\\';
    if (!str_starts_with($class, $prefix)) {
        return;
    }
    $file = __DIR__ . '/' . str_replace('\\', '/', substr($class, strlen($prefix))) . '.php';
    if (is_file($file)) {
        require $file;
    }
});

$storage = ROOT . '/storage';
if (!is_dir($storage . '/logs')) {
    @mkdir($storage . '/logs', 0700, true);
}
ini_set('log_errors', '1');
if (is_dir($storage . '/logs') && is_writable($storage . '/logs')) {
    ini_set('error_log', $storage . '/logs/php-error.log');
}
error_reporting(E_ALL);
ini_set('display_errors', '0');

$configFile = getenv('LEADS_CONFIG') ?: ROOT . '/config.php';
if (!is_file($configFile)) {
    error_log('leads-api: config.php missing at ' . $configFile);
    if (PHP_SAPI === 'cli') {
        fwrite(STDERR, "config.php not found. Copy config.example.php to config.php and fill it in.\n");
        exit(1);
    }
    Http::json(503, ['ok' => false, 'error' => 'unavailable']);
}
Config::load($configFile);

date_default_timezone_set((string) Config::get('TIMEZONE', 'Asia/Kolkata'));
if (Config::get('DEBUG')) {
    ini_set('display_errors', PHP_SAPI === 'cli' ? '1' : '0');
}

set_exception_handler(static function (\Throwable $e): void {
    error_log('leads-api: ' . get_class($e) . ': ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    if (PHP_SAPI === 'cli') {
        fwrite(STDERR, 'Error: ' . $e->getMessage() . "\n");
        exit(1);
    }
    if (!headers_sent()) {
        $wantsJson = str_contains((string) ($_SERVER['HTTP_ACCEPT'] ?? ''), 'json') || str_ends_with((string) ($_SERVER['SCRIPT_NAME'] ?? ''), '/lead.php');
        if ($wantsJson) {
            Http::json(500, ['ok' => false, 'error' => 'server']);
        }
        http_response_code(500);
        header('Content-Type: text/plain; charset=utf-8');
    }
    echo 'Something went wrong. Please try again.';
});
