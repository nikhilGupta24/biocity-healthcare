<?php
declare(strict_types=1);

namespace Leads;

/** New-lead notifications. Called only after the lead is stored; every channel fails independently. */
final class Notifier
{
    /** Sends every configured channel and records the outcome on the lead row. */
    public static function newLead(int $id): string
    {
        $lead = Leads::find($id);
        if (!$lead) {
            return '';
        }
        $res = [
            'email' => self::attempt(fn () => self::email($lead)),
            'telegram' => self::attempt(fn () => self::telegram($lead)),
            'sheet' => self::attempt(fn () => self::sheet($lead)),
        ];
        $status = implode(';', array_map(static fn ($k, $v) => "$k:$v", array_keys($res), $res));
        Db::update('leads', ['notify_status' => $status, 'notified_at' => Db::now()], 'id = ?', [$id]);
        return $status;
    }

    /** Re-sends the email for leads whose email notification failed (cron). */
    public static function retryFailedEmails(int $hours = 48): int
    {
        $n = 0;
        foreach (Db::all("SELECT id, notify_status FROM leads WHERE notify_status LIKE '%email:fail%' AND created_at >= ? AND anonymised_at IS NULL", [Db::now(-3600 * $hours)]) as $r) {
            $lead = Leads::find((int) $r['id']);
            $ok = $lead ? self::attempt(fn () => self::email($lead)) : 'fail';
            if ($ok === 'ok') {
                $n++;
                Db::update('leads', ['notify_status' => str_replace('email:fail', 'email:ok(retry)', (string) $r['notify_status']), 'notified_at' => Db::now()], 'id = ?', [$r['id']]);
            }
        }
        return $n;
    }

    /** @return 'ok'|'off'|'fail' */
    private static function attempt(callable $fn): string
    {
        try {
            return $fn() ? 'ok' : 'off';
        } catch (\Throwable $e) {
            error_log('notify: ' . $e->getMessage());
            return 'fail';
        }
    }

    public static function adminUrl(string $path = ''): string
    {
        return rtrim(Config::str('BASE_URL'), '/') . '/admin/' . ltrim($path, '/');
    }

    /** Label → value pairs shown in the email (empty values skipped). */
    private static function fields(array $l): array
    {
        $cart = $l['cart_json'] ? json_decode((string) $l['cart_json'], true) : [];
        $cartTxt = $cart ? implode("\n", array_map(static fn ($c) => '• ' . $c['name'] . (isset($c['price']) ? ' — ₹' . number_format((float) $c['price']) : ''), $cart)) : null;
        $utm = array_filter([
            $l['utm_source'] ? 'source=' . $l['utm_source'] : null,
            $l['utm_medium'] ? 'medium=' . $l['utm_medium'] : null,
            $l['utm_campaign'] ? 'campaign=' . $l['utm_campaign'] : null,
            $l['utm_term'] ? 'term=' . $l['utm_term'] : null,
            $l['utm_content'] ? 'content=' . $l['utm_content'] : null,
            $l['gclid'] ? 'gclid' : null,
            $l['fbclid'] ? 'fbclid' : null,
        ]);
        return array_filter([
            'Form' => Leads::FORMS[$l['source_form']] ?? $l['source_form'],
            'Name' => $l['name'],
            'Phone' => $l['phone'] ? '+91 ' . substr($l['phone'], 0, 5) . ' ' . substr($l['phone'], 5) : null,
            'Email' => $l['email'],
            'City' => $l['city'],
            'Package / test' => $l['package'],
            'Cart' => $cartTxt,
            'Message' => $l['message'],
            'Consent' => ($l['consent_contact'] ? 'Contact ✓' : 'Contact ✗') . ' · ' . ($l['consent_marketing'] ? 'Marketing ✓' : 'Marketing ✗') . ' (' . $l['consent_version'] . ')',
            'Campaign' => $utm ? implode(', ', $utm) : null,
            'Referrer' => $l['referrer'],
            'Page' => $l['page_url'],
            'Received' => date('d M Y, g:i A', strtotime((string) $l['created_at'])) . ' IST',
        ], static fn ($v) => $v !== null && $v !== '');
    }

    public static function email(array $l): bool
    {
        $mailer = Mailer::fromConfig();
        $to = Config::list('NOTIFY_TO');
        if (!$mailer || !$to) {
            return false;
        }
        $form = Leads::FORMS[$l['source_form']] ?? $l['source_form'];
        $who = $l['name'] ?: ($l['phone'] ? '+91 ' . substr($l['phone'], 0, 5) . ' ' . substr($l['phone'], 5) : ($l['email'] ?: 'Website visitor'));
        $subject = 'New lead #' . $l['id'] . ': ' . $form . ' — ' . $who . ($l['city'] ? ' · ' . $l['city'] : '');
        $link = self::adminUrl('lead.php?id=' . (int) $l['id']);
        $f = self::fields($l);

        $text = "New website lead #{$l['id']}\n\n";
        foreach ($f as $k => $v) {
            $text .= str_pad($k . ':', 16) . str_replace("\n", "\n                ", (string) $v) . "\n";
        }
        $text .= "\nOpen in dashboard: $link\n" . ($l['phone'] ? "Call: tel:+91{$l['phone']}\n" : '');

        $rows = '';
        foreach ($f as $k => $v) {
            $rows .= '<tr><td style="padding:9px 14px;border-bottom:1px solid #e3efe8;color:#4b6358;font-size:13px;white-space:nowrap;vertical-align:top">' . View::h($k)
                . '</td><td style="padding:9px 14px;border-bottom:1px solid #e3efe8;color:#062e1c;font-size:14px;font-weight:600">' . nl2br(View::h((string) $v)) . '</td></tr>';
        }
        $call = $l['phone'] ? '<a href="tel:+91' . View::h($l['phone']) . '" style="display:inline-block;margin-left:8px;padding:11px 20px;border-radius:100px;border:1px solid #059669;color:#059669;text-decoration:none;font-weight:700;font-size:14px">Call now</a>' : '';
        $html = '<!doctype html><html><body style="margin:0;background:#eef6f0;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">'
            . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef6f0;padding:24px 12px"><tr><td align="center">'
            . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #d6e9dd">'
            . '<tr><td style="background:#059669;padding:18px 22px;color:#fff"><div style="font-size:12px;letter-spacing:1px;text-transform:uppercase;opacity:.85">Biocity Healthcare · New lead #' . (int) $l['id'] . '</div>'
            . '<div style="font-size:20px;font-weight:800;margin-top:4px">' . View::h($form) . ' — ' . View::h($who) . '</div></td></tr>'
            . '<tr><td style="padding:8px 8px 4px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">' . $rows . '</table></td></tr>'
            . '<tr><td style="padding:18px 22px 24px"><a href="' . View::h($link) . '" style="display:inline-block;padding:11px 20px;border-radius:100px;background:#059669;color:#fff;text-decoration:none;font-weight:700;font-size:14px">Open in dashboard</a>' . $call . '</td></tr>'
            . '</table><div style="font-size:11px;color:#6b8478;margin-top:12px">Sent automatically by the website lead system. Contains personal data — do not forward outside Biocity.</div>'
            . '</td></tr></table></body></html>';

        $mailer->send($to, $subject, $html, $text, ['reply_to' => $l['email'] ?? null, 'bcc' => Config::list('NOTIFY_BCC')]);
        return true;
    }

    public static function telegram(array $l): bool
    {
        $token = Config::str('TELEGRAM_BOT_TOKEN');
        $chat = Config::str('TELEGRAM_CHAT_ID');
        if ($token === '' || $chat === '') {
            return false;
        }
        $pii = (bool) Config::get('TELEGRAM_INCLUDE_PII', false);
        $name = $l['name'] ? ($pii ? $l['name'] : explode(' ', (string) $l['name'])[0]) : '—';
        $phone = $l['phone'] ? ($pii ? '+91 ' . $l['phone'] : Leads::maskPhone($l['phone'])) : '—';
        $text = '🩺 New lead #' . $l['id'] . ' · ' . (Leads::FORMS[$l['source_form']] ?? $l['source_form']) . "\n"
            . 'Name: ' . $name . "\nPhone: " . $phone . ($l['city'] ? "\nCity: " . $l['city'] : '') . ($l['package'] ? "\nPackage: " . $l['package'] : '')
            . "\n" . self::adminUrl('lead.php?id=' . (int) $l['id']);
        [$code, $body] = Http::post('https://api.telegram.org/bot' . rawurlencode($token) . '/sendMessage',
            json_encode(['chat_id' => $chat, 'text' => $text, 'disable_web_page_preview' => true]), ['Content-Type: application/json']);
        if ($code !== 200) {
            throw new \RuntimeException('telegram HTTP ' . $code . ' ' . substr($body, 0, 120));
        }
        return true;
    }

    public static function sheet(array $l, string $action = 'lead'): bool
    {
        $url = Config::str('GOOGLE_SHEET_WEBHOOK');
        if ($url === '') {
            return false;
        }
        $row = array_intersect_key($l, array_flip(['id', 'created_at', 'source_form', 'status', 'name', 'phone', 'email', 'city', 'package', 'message',
            'consent_contact', 'consent_marketing', 'utm_source', 'utm_medium', 'utm_campaign', 'page_url']));
        return self::sheetPost(['action' => $action, 'rows' => [$row]]);
    }

    public static function sheetPost(array $payload): bool
    {
        $url = Config::str('GOOGLE_SHEET_WEBHOOK');
        if ($url === '') {
            return false;
        }
        $payload['secret'] = Config::str('GOOGLE_SHEET_SECRET');
        [$code, $body] = Http::post($url, (string) json_encode($payload, JSON_UNESCAPED_UNICODE), ['Content-Type: application/json'], 12);
        if ($code < 200 || $code >= 400) {
            throw new \RuntimeException('sheet HTTP ' . $code . ' ' . substr($body, 0, 120));
        }
        return true;
    }
}
