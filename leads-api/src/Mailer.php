<?php
declare(strict_types=1);

namespace Leads;

/**
 * Minimal mailer (written for this project, no third-party code).
 * MAIL_TRANSPORT 'smtp' (default): implicit TLS (465), STARTTLS (587) or plain (local Mailpit), AUTH PLAIN/LOGIN.
 * MAIL_TRANSPORT 'phpmail': the host's PHP mail() (sendmail), no mailbox needed.
 * Both send multipart/alternative HTML + text with optional attachments.
 */
final class Mailer
{
    /** @var resource|null */
    private $sock = null;
    private array $log = [];

    public function __construct(private array $cfg)
    {
    }

    public static function fromConfig(): ?self
    {
        $transport = strtolower(Config::str('MAIL_TRANSPORT', 'smtp'));
        if ($transport === 'phpmail') {
            if (!function_exists('mail')) {
                error_log('leads-api: MAIL_TRANSPORT is phpmail but mail() is disabled on this host');
                return null;
            }
            return new self([
                'transport' => 'phpmail',
                'from' => Config::str('MAIL_FROM'),
                'from_name' => Config::str('MAIL_FROM_NAME', 'Biocity Leads'),
            ]);
        }
        if (Config::str('SMTP_HOST') === '') {
            return null;
        }
        return new self([
            'transport' => 'smtp',
            'host' => Config::str('SMTP_HOST'),
            'port' => Config::int('SMTP_PORT', 465),
            'secure' => strtolower(Config::str('SMTP_SECURE', 'ssl')),
            'user' => Config::str('SMTP_USER'),
            'pass' => (string) Config::get('SMTP_PASS', ''),
            'timeout' => Config::int('SMTP_TIMEOUT', 15),
            'verify' => (bool) Config::get('SMTP_VERIFY_PEER', true),
            'from' => Config::str('MAIL_FROM', Config::str('SMTP_USER')),
            'from_name' => Config::str('MAIL_FROM_NAME', 'Biocity Leads'),
        ]);
    }

    /**
     * @param list<string> $to
     * @param array{reply_to?:string, bcc?:list<string>, attachments?:list<array{0:string,1:string,2:string}>} $opt attachments: [filename, mime, bytes]
     */
    public function send(array $to, string $subject, string $html, string $text, array $opt = []): void
    {
        $to = array_values(array_filter(array_map([self::class, 'cleanAddress'], $to)));
        $from = self::cleanAddress($this->cfg['from']);
        if (!$to || $from === null) {
            throw new \RuntimeException('Mail: no valid recipient or sender');
        }
        $bcc = array_values(array_diff(array_unique(array_filter(array_map([self::class, 'cleanAddress'], $opt['bcc'] ?? []))), $to));
        [$headers, $body] = $this->build($from, $html, $text, $opt);
        if ($this->cfg['transport'] === 'phpmail') {
            if ($bcc) {
                $headers[] = 'Bcc: ' . implode(', ', $bcc);
            }
            $this->log[] = '> mail() to ' . count($to) . ' recipient(s)' . ($bcc ? ' + ' . count($bcc) . ' bcc' : '');
            if (!mail(implode(', ', $to), self::header($subject), $body, implode("\r\n", $headers), '-f' . $from)) {
                $err = error_get_last();
                throw new \RuntimeException('mail(): not accepted for delivery' . ($err ? ' (' . $err['message'] . ')' : ''));
            }
            $this->log[] = '< accepted';
            return;
        }
        array_splice($headers, 2, 0, ['To: ' . implode(', ', $to), 'Subject: ' . self::header($subject)]);
        $message = implode("\r\n", $headers) . "\r\n\r\n" . $body;
        try {
            $this->connect();
            $this->cmd('MAIL FROM:<' . $from . '>', [250]);
            foreach (array_merge($to, $bcc) as $rcpt) {
                $this->cmd('RCPT TO:<' . $rcpt . '>', [250, 251]);
            }
            $this->cmd('DATA', [354]);
            $data = preg_replace('/^\./m', '..', $message) . "\r\n.";
            $this->cmd($data, [250], false);
            $this->cmd('QUIT', [221], true, false);
        } finally {
            if (is_resource($this->sock)) {
                fclose($this->sock);
            }
            $this->sock = null;
        }
    }

    public function transcript(): array
    {
        return $this->log;
    }

    private static function cleanAddress(?string $a): ?string
    {
        $a = trim(str_replace(["\r", "\n"], '', (string) $a));
        return filter_var($a, FILTER_VALIDATE_EMAIL) ? $a : null;
    }

    private function connect(): void
    {
        $c = $this->cfg;
        $verify = (bool) $c['verify'];
        $ctx = stream_context_create(['ssl' => [
            'verify_peer' => $verify,
            'verify_peer_name' => $verify,
            'allow_self_signed' => !$verify,
            'peer_name' => $c['host'],
            'SNI_enabled' => true,
        ]]);
        $remote = ($c['secure'] === 'ssl' ? 'ssl://' : 'tcp://') . $c['host'] . ':' . (int) $c['port'];
        $errno = 0;
        $errstr = '';
        $sock = @stream_socket_client($remote, $errno, $errstr, (float) $c['timeout'], STREAM_CLIENT_CONNECT, $ctx);
        if (!$sock) {
            throw new \RuntimeException("SMTP connect to {$c['host']}:{$c['port']} failed: $errstr ($errno)");
        }
        $this->sock = $sock;
        stream_set_timeout($sock, (int) $c['timeout']);
        $this->expect([220]);
        $ehlo = $this->ehlo();
        if ($c['secure'] === 'tls') {
            if (stripos($ehlo, 'STARTTLS') === false) {
                throw new \RuntimeException('SMTP: server does not offer STARTTLS');
            }
            $this->cmd('STARTTLS', [220]);
            $method = STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | (defined('STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT') ? STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT : 0);
            if (!@stream_socket_enable_crypto($sock, true, $method)) {
                throw new \RuntimeException('SMTP: STARTTLS negotiation failed');
            }
            $ehlo = $this->ehlo();
        }
        if ($c['user'] !== '') {
            if (!preg_match('/^250[ -]AUTH[ =](.*)$/mi', $ehlo, $m)) {
                throw new \RuntimeException('SMTP: server does not offer AUTH');
            }
            if (stripos($m[1], 'PLAIN') !== false) {
                $this->cmd('AUTH PLAIN ' . base64_encode("\0" . $c['user'] . "\0" . $c['pass']), [235], true, true);
            } else {
                $this->cmd('AUTH LOGIN', [334]);
                $this->cmd(base64_encode($c['user']), [334], true, true);
                $this->cmd(base64_encode($c['pass']), [235], true, true);
            }
        }
    }

    private function ehlo(): string
    {
        $host = parse_url(Config::str('BASE_URL'), PHP_URL_HOST) ?: 'localhost';
        return $this->cmd('EHLO ' . $host, [250]);
    }

    /** @param list<int> $ok */
    private function cmd(string $line, array $ok, bool $logLine = true, bool $secret = false): string
    {
        if (!is_resource($this->sock)) {
            throw new \RuntimeException('SMTP: not connected');
        }
        if ($logLine) {
            $this->log[] = '> ' . ($secret ? '[credentials]' : (strlen($line) > 200 ? substr($line, 0, 60) . '…' : $line));
        }
        if (@fwrite($this->sock, $line . "\r\n") === false) {
            throw new \RuntimeException('SMTP: write failed');
        }
        return $this->expect($ok);
    }

    /** @param list<int> $ok */
    private function expect(array $ok): string
    {
        $resp = '';
        while (($line = fgets($this->sock, 1024)) !== false) {
            $resp .= $line;
            if (strlen($line) < 4 || $line[3] === ' ') {
                break;
            }
        }
        $this->log[] = '< ' . trim($resp);
        if ($resp === '') {
            $meta = stream_get_meta_data($this->sock);
            throw new \RuntimeException('SMTP: no response' . (!empty($meta['timed_out']) ? ' (timeout)' : ''));
        }
        $code = (int) substr($resp, 0, 3);
        if (!in_array($code, $ok, true)) {
            throw new \RuntimeException('SMTP: unexpected reply ' . trim(substr($resp, 0, 200)));
        }
        return $resp;
    }

    private static function header(string $s): string
    {
        $s = str_replace(["\r", "\n"], ' ', $s);
        if (!preg_match('/[^\x20-\x7E]/', $s)) {
            return $s;
        }
        if (function_exists('mb_encode_mimeheader')) {
            return mb_encode_mimeheader($s, 'UTF-8', 'B', "\r\n");
        }
        return '=?UTF-8?B?' . base64_encode($s) . '?=';
    }

    /**
     * To and Subject are added by the caller (mail() sets them itself).
     * @return array{0:list<string>,1:string} [header lines, MIME body]
     */
    private function build(string $from, string $html, string $text, array $opt): array
    {
        $domain = substr(strrchr($from, '@') ?: '@localhost', 1);
        $h = [
            'Date: ' . date('r'),
            'From: ' . self::header($this->cfg['from_name']) . ' <' . $from . '>',
            'Message-ID: <' . bin2hex(random_bytes(12)) . '@' . $domain . '>',
            'MIME-Version: 1.0',
            'Auto-Submitted: auto-generated',
            'X-Auto-Response-Suppress: All',
        ];
        $reply = self::cleanAddress($opt['reply_to'] ?? null);
        if ($reply) {
            $h[] = 'Reply-To: ' . $reply;
        }
        $alt = 'alt_' . bin2hex(random_bytes(8));
        $altBody = "--$alt\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode($text))
            . "--$alt\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode($html))
            . "--$alt--\r\n";
        $atts = $opt['attachments'] ?? [];
        if (!$atts) {
            $h[] = 'Content-Type: multipart/alternative; boundary="' . $alt . '"';
            return [$h, $altBody];
        }
        $mix = 'mix_' . bin2hex(random_bytes(8));
        $h[] = 'Content-Type: multipart/mixed; boundary="' . $mix . '"';
        $body = "--$mix\r\nContent-Type: multipart/alternative; boundary=\"$alt\"\r\n\r\n" . $altBody;
        foreach ($atts as [$name, $mime, $bytes]) {
            $name = preg_replace('/[^A-Za-z0-9._-]/', '_', $name);
            $body .= "--$mix\r\nContent-Type: $mime; name=\"$name\"\r\nContent-Transfer-Encoding: base64\r\nContent-Disposition: attachment; filename=\"$name\"\r\n\r\n"
                . chunk_split(base64_encode($bytes));
        }
        return [$h, $body . "--$mix--\r\n"];
    }
}
