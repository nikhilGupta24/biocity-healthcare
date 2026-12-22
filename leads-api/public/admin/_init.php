<?php
declare(strict_types=1);

if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === '_init.php') {
    http_response_code(404);
    exit;
}

require dirname(__DIR__) . '/_boot.php';

/** Only same-dashboard relative URLs are accepted as redirect targets. */
function back_url(mixed $u, string $fallback = 'overview.php'): string
{
    $u = (string) $u;
    return preg_match('/^(overview|index|lead|pipeline|followups|team|users|account|stats)\.php(\?[^\r\n<>"]*)?$/', $u) ? $u : $fallback;
}

/** True when the request came from admin.js fetch() and wants JSON back. */
function wants_json(): bool
{
    return str_contains((string) ($_SERVER['HTTP_ACCEPT'] ?? ''), 'application/json');
}
