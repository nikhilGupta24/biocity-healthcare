<?php
declare(strict_types=1);

if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === '_init.php') {
    http_response_code(404);
    exit;
}

require dirname(__DIR__) . '/_boot.php';

/** Only same-dashboard relative URLs are accepted as redirect targets. */
function back_url(mixed $u, string $fallback = 'index.php'): string
{
    $u = (string) $u;
    return preg_match('/^(index|lead|users|account|stats)\.php(\?[^\r\n<>"]*)?$/', $u) ? $u : $fallback;
}
