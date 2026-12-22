<?php
declare(strict_types=1);

namespace Leads;

final class Http
{
    public static function json(int $code, array $body): never
    {
        if (!headers_sent()) {
            http_response_code($code);
            header('Content-Type: application/json; charset=utf-8');
            header('Cache-Control: no-store');
            header('X-Content-Type-Options: nosniff');
        }
        echo json_encode($body, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        exit;
    }

    /** Headers for every response; .htaccess sets the same ones on Apache/LiteSpeed (php -S ignores .htaccess). */
    public static function securityHeaders(bool $html = false): void
    {
        if (headers_sent()) {
            return;
        }
        header_remove('X-Powered-By');
        header('X-Content-Type-Options: nosniff');
        header('X-Frame-Options: DENY');
        header('Referrer-Policy: same-origin');
        header('Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()');
        header('Cross-Origin-Opener-Policy: same-origin');
        if ($html) {
            header("Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
            header('Cache-Control: no-store, no-cache, must-revalidate, private');
            header('Pragma: no-cache');
        } else {
            header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'");
        }
        if (self::isHttps()) {
            header('Strict-Transport-Security: max-age=31536000');
        }
    }

    public static function isHttps(): bool
    {
        return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || (($_SERVER['SERVER_PORT'] ?? '') === '443')
            || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    }

    public static function clientIp(): string
    {
        return self::resolveClientIp($_SERVER, Config::str('TRUSTED_PROXY_HEADER'), Config::list('TRUSTED_PROXIES'));
    }

    /**
     * REMOTE_ADDR, unless it is one of $proxies: then the visitor IP from $header.
     * Multi-hop headers (X-Forwarded-For) are read right to left, skipping hops that are themselves trusted proxies,
     * so a visitor-supplied left-most value can't override what the proxy appended.
     *
     * @param array<string,mixed> $server
     * @param list<string> $proxies IPs or CIDRs
     */
    public static function resolveClientIp(array $server, string $header, array $proxies): string
    {
        $remote = self::cleanIp((string) ($server['REMOTE_ADDR'] ?? '')) ?? '0.0.0.0';
        if ($header === '' || !$proxies || !self::ipInList($remote, $proxies)) {
            return $remote;
        }
        $raw = trim((string) ($server[self::serverKey($header)] ?? ''));
        if ($raw === '') {
            return $remote;
        }
        $hops = explode(',', $raw);
        for ($i = count($hops) - 1; $i >= 0; $i--) {
            $ip = self::cleanIp($hops[$i]);
            if ($ip === null) {
                return $remote;
            }
            if ($i === 0 || !self::ipInList($ip, $proxies)) {
                return $ip;
            }
        }
        return $remote;
    }

    /** "X-Forwarded-For" / "CF-Connecting-IP" / "HTTP_X_FORWARDED_FOR" → the $_SERVER key. */
    public static function serverKey(string $header): string
    {
        $k = strtoupper(str_replace('-', '_', trim($header)));
        return str_starts_with($k, 'HTTP_') || $k === 'REMOTE_ADDR' ? $k : 'HTTP_' . $k;
    }

    /** Accepts "1.2.3.4", "1.2.3.4:5678", "[2001:db8::1]:443", "2001:db8::1"; null when not an IP. */
    private static function cleanIp(string $v): ?string
    {
        $v = trim($v, " \t\"'");
        if (preg_match('/^\[([0-9a-fA-F:.]+)\](?::\d+)?$/', $v, $m)) {
            $v = $m[1];
        } elseif (substr_count($v, ':') === 1) {
            $v = explode(':', $v)[0];
        }
        return filter_var($v, FILTER_VALIDATE_IP) ? $v : null;
    }

    /** @param list<string> $list IPs or CIDRs (IPv4 / IPv6) */
    public static function ipInList(string $ip, array $list): bool
    {
        foreach ($list as $cidr) {
            if (self::ipInCidr($ip, $cidr)) {
                return true;
            }
        }
        return false;
    }

    public static function ipInCidr(string $ip, string $cidr): bool
    {
        $parts = explode('/', trim($cidr), 2);
        $ipBin = self::ipBin($ip);
        $netBin = self::ipBin($parts[0]);
        if ($ipBin === null || $netBin === null || strlen($ipBin) !== strlen($netBin)) {
            return false;
        }
        $max = strlen($ipBin) * 8;
        if (!isset($parts[1])) {
            $bits = $max;
        } elseif (ctype_digit($parts[1]) && (int) $parts[1] <= $max) {
            $bits = (int) $parts[1];
        } else {
            return false;
        }
        $bytes = intdiv($bits, 8);
        $rem = $bits % 8;
        if (substr($ipBin, 0, $bytes) !== substr($netBin, 0, $bytes)) {
            return false;
        }
        if ($rem === 0) {
            return true;
        }
        $mask = (0xFF << (8 - $rem)) & 0xFF;
        return (ord($ipBin[$bytes]) & $mask) === (ord($netBin[$bytes]) & $mask);
    }

    /** Packed address; IPv4-mapped IPv6 (::ffff:1.2.3.4) is reduced to IPv4. */
    private static function ipBin(string $ip): ?string
    {
        $bin = @inet_pton(trim($ip));
        if ($bin === false) {
            return null;
        }
        if (strlen($bin) === 16 && str_starts_with($bin, str_repeat("\0", 10) . "\xff\xff")) {
            return substr($bin, 12);
        }
        return $bin;
    }

    /** What the proxy headers look like (health.php with DEBUG_HEADERS on). Names only, except IP-carrying headers. */
    public static function proxyDebug(): array
    {
        $names = [];
        $ipHeaders = [];
        foreach ($_SERVER as $k => $v) {
            if (!is_string($k) || !str_starts_with($k, 'HTTP_')) {
                continue;
            }
            $name = str_replace(' ', '-', ucwords(strtolower(str_replace('_', ' ', substr($k, 5)))));
            $names[] = $name;
            if (preg_match('/^HTTP_(X_FORWARDED_FOR|X_REAL_IP|CF_CONNECTING_IP|TRUE_CLIENT_IP|X_CLIENT_IP|FORWARDED|X_FORWARDED_PROTO|X_CLUSTER_CLIENT_IP|FASTLY_CLIENT_IP|X_HCDN_[A-Z_]*IP[A-Z_]*)$/', $k)) {
                $ipHeaders[$name] = mb_substr(preg_replace('/[\x00-\x1F\x7F]/', '', (string) $v) ?? '', 0, 200);
            }
        }
        sort($names);
        $remote = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
        return [
            'remote_addr' => $remote,
            'headers_present' => $names,
            'ip_headers' => $ipHeaders,
            'trusted_proxy_header' => Config::str('TRUSTED_PROXY_HEADER'),
            'remote_is_trusted_proxy' => self::ipInList($remote, Config::list('TRUSTED_PROXIES')),
            'client_ip_used' => self::clientIp(),
        ];
    }

    /** IPs are never stored raw: salted SHA-256 only. */
    public static function ipHash(?string $ip = null): string
    {
        $salt = Config::str('IP_HASH_SALT');
        if ($salt === '') {
            throw new \RuntimeException('IP_HASH_SALT not configured');
        }
        return hash('sha256', $salt . '|' . ($ip ?? self::clientIp()));
    }

    public static function userAgent(): string
    {
        $ua = preg_replace('/[\x00-\x1F\x7F]/u', '', (string) ($_SERVER['HTTP_USER_AGENT'] ?? '')) ?? '';
        return mb_substr($ua, 0, 255);
    }

    /** POST body capped at $max bytes; returns null when it is larger. */
    public static function body(int $max): ?string
    {
        $len = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
        if ($len > $max) {
            return null;
        }
        $in = fopen('php://input', 'rb');
        $raw = $in ? (string) stream_get_contents($in, $max + 1) : '';
        if ($in) {
            fclose($in);
        }
        return strlen($raw) > $max ? null : $raw;
    }

    public static function redirect(string $to): never
    {
        header('Location: ' . $to, true, 303);
        exit;
    }

    /** Respond now and keep running (notifications) where the SAPI supports it. */
    public static function finishRequest(): void
    {
        if (function_exists('fastcgi_finish_request')) {
            fastcgi_finish_request();
        } elseif (function_exists('litespeed_finish_request')) {
            litespeed_finish_request();
        } else {
            @ob_end_flush();
            @flush();
        }
    }

    /** Small outbound HTTP POST (curl when available). @return array{0:int,1:string} */
    public static function post(string $url, string $body, array $headers, int $timeout = 8): array
    {
        if (function_exists('curl_init')) {
            $ch = curl_init($url);
            curl_setopt_array($ch, [
                CURLOPT_POST => true,
                CURLOPT_POSTFIELDS => $body,
                CURLOPT_HTTPHEADER => $headers,
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => $timeout,
                CURLOPT_CONNECTTIMEOUT => 5,
                CURLOPT_FOLLOWLOCATION => true,
                CURLOPT_MAXREDIRS => 3,
                CURLOPT_PROTOCOLS => CURLPROTO_HTTPS | CURLPROTO_HTTP,
            ]);
            $res = curl_exec($ch);
            $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
            return [$res === false ? 0 : $code, $res === false ? curl_error($ch) : (string) $res];
        }
        $ctx = stream_context_create(['http' => [
            'method' => 'POST', 'header' => implode("\r\n", $headers), 'content' => $body,
            'timeout' => $timeout, 'ignore_errors' => true, 'follow_location' => 1,
        ]]);
        $res = @file_get_contents($url, false, $ctx);
        $code = 0;
        foreach ($http_response_header ?? [] as $h) {
            if (preg_match('#^HTTP/\S+\s+(\d{3})#', $h, $m)) {
                $code = (int) $m[1];
            }
        }
        return [$code, (string) $res];
    }
}
