<?php
/*
 * Finds src/bootstrap.php outside the web root. Supported layouts:
 *   <root>/public/ + <root>/src/            (repo layout, or public/ uploaded as public_html with src/ beside it)
 *   public_html/api/ + <home>/leads-api/src (later: biocityhealthcare.com/api/)
 * Or set LEADS_API_ROOT (SetEnv in .htaccess) to the folder that contains src/ and config.php.
 * A root inside public_html or the document root is never used, so config.php and storage/ can't become web-readable.
 * Stealth mode: while <root>/STEALTH exists every request gets a plain 404 (see README, "Stealth mode").
 * Keep this file parseable by old PHP versions: it must be able to print the version error.
 */
declare(strict_types=1);

if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === '_boot.php') {
    http_response_code(404);
    exit;
}

(static function (): void {
    $fail = static function (string $why): void {
        error_log('leads-api: ' . $why);
        if (!headers_sent()) {
            http_response_code(500);
            header('Content-Type: application/json');
            header('Cache-Control: no-store');
        }
        echo '{"ok":false,"error":"server"}';
        exit;
    };
    if (PHP_VERSION_ID < 80100) {
        $fail('PHP 8.1+ required, this is ' . PHP_VERSION);
    }
    $docRoot = realpath((string) ($_SERVER['DOCUMENT_ROOT'] ?? '')) ?: null;
    $candidates = array_filter([
        getenv('LEADS_API_ROOT') ?: null,
        dirname(__DIR__),
        dirname(__DIR__, 2) . '/leads-api',
    ]);
    foreach ($candidates as $root) {
        $real = realpath($root);
        if ($real === false || !is_file($real . '/src/bootstrap.php')) {
            continue;
        }
        $insideWebRoot = preg_match('#/public_html(/|$)#', $real)
            || ($docRoot !== null && ($real === $docRoot || str_starts_with($real . '/', $docRoot . '/')));
        if ($insideWebRoot) {
            error_log('leads-api: ignoring an app root inside the web root');
            continue;
        }
        if (is_file($real . '/STEALTH')) {
            if (!headers_sent()) {
                http_response_code(404);
                header('Content-Type: text/plain; charset=utf-8');
                header('Cache-Control: no-store');
                header('X-Robots-Tag: noindex, nofollow');
            }
            echo 'Not Found';
            exit;
        }
        require $real . '/src/bootstrap.php';
        return;
    }
    $fail('src/bootstrap.php not found outside the web root (see README, "Upload with only public/ web-accessible")');
})();
