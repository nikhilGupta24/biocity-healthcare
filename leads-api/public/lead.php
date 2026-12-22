<?php
/*
 * POST /lead.php — receives every website form.
 * Body: JSON (sent as text/plain to skip the CORS preflight, or application/json), max MAX_BODY_BYTES.
 * Response: {"ok":true,"id":123} or {"ok":false,"error":"validation","fields":{...}} — never internal details.
 */
declare(strict_types=1);

require __DIR__ . '/_boot.php';

use Leads\Config;
use Leads\Db;
use Leads\Http;
use Leads\Leads;
use Leads\Notifier;
use Leads\RateLimiter;

Http::securityHeaders();

$origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
$allowed = Config::list('ALLOWED_ORIGINS');
if ($origin === '' || !in_array($origin, $allowed, true)) {
    Http::json(403, ['ok' => false, 'error' => 'origin']);
}
header('Access-Control-Allow-Origin: ' . $origin);
header('Vary: Origin');

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'OPTIONS') {
    header('Access-Control-Allow-Methods: POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type');
    header('Access-Control-Max-Age: 86400');
    http_response_code(204);
    exit;
}
if ($method !== 'POST') {
    header('Allow: POST, OPTIONS');
    Http::json(405, ['ok' => false, 'error' => 'method']);
}

$raw = Http::body(Config::int('MAX_BODY_BYTES', 16384));
if ($raw === null) {
    Http::json(413, ['ok' => false, 'error' => 'too_large']);
}
$type = strtolower(explode(';', (string) ($_SERVER['CONTENT_TYPE'] ?? ''))[0]);
if ($type === 'application/x-www-form-urlencoded') {
    parse_str($raw, $in);
} else {
    $in = json_decode($raw, true);
}
if (!is_array($in)) {
    Http::json(400, ['ok' => false, 'error' => 'bad_request']);
}

/* Honeypot: real visitors never see this field. Bots get a convincing success and nothing is stored. */
if (trim((string) (is_scalar($in['website'] ?? null) ? $in['website'] : '')) !== '') {
    usleep(random_int(200000, 600000));
    Http::json(200, ['ok' => true, 'id' => random_int(1000, 99999)]);
}

$ipHash = Http::ipHash();
if (!RateLimiter::hit('lead:ip:' . substr($ipHash, 0, 40), Config::int('RATE_IP_MAX', 8), Config::int('RATE_IP_WINDOW', 600))) {
    header('Retry-After: ' . Config::int('RATE_IP_WINDOW', 600));
    Http::json(429, ['ok' => false, 'error' => 'rate_limited']);
}

/* Turnstile is checked only when BOTH the secret and TURNSTILE_ENFORCE are set (enable after the site sends tokens). */
$secret = Config::str('TURNSTILE_SECRET');
if ($secret !== '' && Config::bool('TURNSTILE_ENFORCE')) {
    $token = (string) ($in['turnstile'] ?? '');
    $okCaptcha = false;
    if ($token !== '' && strlen($token) < 2048) {
        [$code, $body] = Http::post('https://challenges.cloudflare.com/turnstile/v0/siteverify',
            http_build_query(['secret' => $secret, 'response' => $token, 'remoteip' => Http::clientIp()]),
            ['Content-Type: application/x-www-form-urlencoded'], 8);
        $okCaptcha = $code === 200 && (json_decode($body, true)['success'] ?? false) === true;
    }
    if (!$okCaptcha) {
        Http::json(400, ['ok' => false, 'error' => 'captcha']);
    }
}

[$row, $errors] = Leads::fromInput($in);
if ($errors) {
    Http::json(422, ['ok' => false, 'error' => 'validation', 'fields' => $errors]);
}

$who = $row['phone'] ?? $row['email'];
if ($who !== null && !RateLimiter::hit('lead:who:' . substr(hash('sha256', Config::str('IP_HASH_SALT') . '|' . $who), 0, 40),
        Config::int('RATE_PHONE_MAX', 5), Config::int('RATE_PHONE_WINDOW', 3600))) {
    Http::json(429, ['ok' => false, 'error' => 'rate_limited']);
}

$saved = Leads::store($row, $ipHash, Http::userAgent());

/* Lead is safe in the DB: answer the browser first, then notify. A failed notification never loses the lead. */
ignore_user_abort(true);
@set_time_limit(60);
ob_start();
http_response_code(200);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
echo json_encode(['ok' => true, 'id' => $saved['id']]);
header('Content-Length: ' . ob_get_length());
ob_end_flush();
Http::finishRequest();

if (!$saved['duplicate']) {
    try {
        Notifier::newLead($saved['id']);
    } catch (\Throwable $e) {
        error_log('lead notify: ' . $e->getMessage());
        Db::update('leads', ['notify_status' => 'error'], 'id = ?', [$saved['id']]);
    }
}
