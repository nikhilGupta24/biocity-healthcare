<?php
declare(strict_types=1);

namespace Leads;

final class Leads
{
    /** source_form values the site may send → label */
    public const FORMS = [
        'booking' => 'Booking',
        'cart' => 'Cart checkout',
        'callback' => 'Callback',
        'contact' => 'Contact',
        'newsletter_home' => 'Newsletter (home)',
        'newsletter_blog' => 'Newsletter (blog)',
    ];
    public const STATUSES = ['New', 'Contacted', 'Booked', 'Not reachable', 'Junk'];
    private const CONTACT_FORMS = ['booking', 'cart', 'callback', 'contact'];
    private const NAMED_FORMS = ['booking', 'cart', 'contact'];
    private const UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];

    public static function isNewsletter(string $form): bool
    {
        return str_starts_with($form, 'newsletter');
    }

    /**
     * Validates a decoded request body.
     * @return array{0:array<string,mixed>,1:array<string,string>} [row, errors]
     */
    public static function fromInput(array $in): array
    {
        $err = [];
        $form = is_string($in['source_form'] ?? null) ? $in['source_form'] : '';
        if (!isset(self::FORMS[$form])) {
            return [[], ['source_form' => 'invalid']];
        }
        $row = ['source_form' => $form];

        $rawPhone = trim((string) (is_scalar($in['phone'] ?? null) ? $in['phone'] : ''));
        $phone = $rawPhone === '' ? null : Validate::phone($rawPhone);
        if ($rawPhone !== '' && $phone === null) {
            $err['phone'] = 'invalid';
        } elseif ($phone === null && in_array($form, self::CONTACT_FORMS, true)) {
            $err['phone'] = 'required';
        }
        $row['phone'] = $phone;

        $rawName = trim((string) (is_scalar($in['name'] ?? null) ? $in['name'] : ''));
        $name = $rawName === '' ? null : Validate::name($rawName);
        if ($rawName !== '' && $name === null) {
            $err['name'] = 'invalid';
        } elseif ($name === null && in_array($form, self::NAMED_FORMS, true)) {
            $err['name'] = 'required';
        }
        $row['name'] = $name;

        $rawEmail = trim((string) (is_scalar($in['email'] ?? null) ? $in['email'] : ''));
        $email = $rawEmail === '' ? null : Validate::email($rawEmail);
        if ($rawEmail !== '' && $email === null) {
            $err['email'] = 'invalid';
        } elseif ($email === null && self::isNewsletter($form)) {
            $err['email'] = 'required';
        }
        $row['email'] = $email;

        $row['consent_contact'] = Validate::bool($in['consent_contact'] ?? false) ? 1 : 0;
        $row['consent_marketing'] = Validate::bool($in['consent_marketing'] ?? false) ? 1 : 0;
        if (in_array($form, self::CONTACT_FORMS, true) && !$row['consent_contact']) {
            $err['consent_contact'] = 'required';
        }
        $row['consent_version'] = Validate::text($in['consent_version'] ?? '', 20) ?? Config::str('CONSENT_VERSION', '2026-12-v1');

        $row['city'] = Validate::text($in['city'] ?? '', 80);
        $row['package'] = Validate::text($in['package'] ?? '', 255);
        $row['message'] = Validate::text($in['message'] ?? '', 2000, true);
        $cart = Validate::cart($in['cart'] ?? null);
        $row['cart_json'] = $cart ? json_encode($cart, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null;
        $row['page_url'] = Validate::url($in['page_url'] ?? '', 500);
        $row['referrer'] = Validate::url($in['referrer'] ?? '', 500);
        foreach (self::UTM as $k) {
            $row[$k] = Validate::text($in[$k] ?? '', 150);
        }
        $row['gclid'] = Validate::text($in['gclid'] ?? '', 255);
        $row['fbclid'] = Validate::text($in['fbclid'] ?? '', 255);
        return [$row, $err];
    }

    /**
     * Inserts, or folds a repeat submission (same phone — or email for newsletters — and same form
     * within DEDUPE_MINUTES) into the earlier row.
     * @return array{id:int, duplicate:bool}
     */
    public static function store(array $row, string $ipHash, string $ua): array
    {
        $now = Db::now();
        $since = Db::now(-60 * Config::int('DEDUPE_MINUTES', 10));
        $match = $row['phone'] !== null
            ? ['phone', $row['phone']]
            : ($row['email'] !== null ? ['email', $row['email']] : null);
        if ($match) {
            $prev = Db::one(
                'SELECT * FROM leads WHERE source_form = ? AND ' . $match[0] . ' = ? AND created_at >= ? AND anonymised_at IS NULL ORDER BY id DESC LIMIT 1',
                [$row['source_form'], $match[1], $since]
            );
            if ($prev) {
                $upd = ['updated_at' => $now, 'submit_count' => (int) $prev['submit_count'] + 1];
                foreach (['name', 'email', 'phone', 'city', 'package', 'cart_json', 'message', 'page_url'] as $k) {
                    if ($row[$k] !== null && $row[$k] !== $prev[$k]) {
                        $upd[$k] = $row[$k];
                    }
                }
                foreach (['consent_contact', 'consent_marketing'] as $k) {
                    if ($row[$k] && !$prev[$k]) {
                        $upd[$k] = 1;
                        $upd['consent_version'] = $row['consent_version'];
                    }
                }
                Db::update('leads', $upd, 'id = ?', [$prev['id']]);
                self::addNote((int) $prev['id'], null, 'system', 'Submitted again' . ($row['page_url'] ? ' from ' . $row['page_url'] : '') . ' — merged (duplicate within ' . Config::int('DEDUPE_MINUTES', 10) . ' min).');
                return ['id' => (int) $prev['id'], 'duplicate' => true];
            }
        }
        $id = Db::insert('leads', $row + [
            'created_at' => $now,
            'updated_at' => $now,
            'ip_hash' => $ipHash,
            'user_agent' => $ua !== '' ? mb_substr($ua, 0, 255) : null,
            'status' => 'New',
            'submit_count' => 1,
        ]);
        return ['id' => $id, 'duplicate' => false];
    }

    public static function find(int $id): ?array
    {
        return Db::one('SELECT l.*, u.display_name AS assignee_name, u.username AS assignee_username FROM leads l LEFT JOIN admin_users u ON u.id = l.assigned_to WHERE l.id = ?', [$id]);
    }

    public static function addNote(int $leadId, ?int $userId, string $kind, string $body): void
    {
        Db::insert('lead_notes', [
            'lead_id' => $leadId,
            'user_id' => $userId,
            'created_at' => Db::now(),
            'kind' => $kind,
            'body' => mb_substr($body, 0, 4000),
        ]);
    }

    /** @return list<array<string,mixed>> */
    public static function history(int $leadId): array
    {
        return Db::all('SELECT n.*, u.display_name, u.username FROM lead_notes n LEFT JOIN admin_users u ON u.id = n.user_id WHERE n.lead_id = ? ORDER BY n.created_at DESC, n.id DESC', [$leadId]);
    }

    public static function setStatus(int $id, string $status, array $by): bool
    {
        $lead = self::find($id);
        if (!$lead || !in_array($status, self::STATUSES, true) || $lead['status'] === $status) {
            return false;
        }
        Db::update('leads', ['status' => $status, 'updated_at' => Db::now()], 'id = ?', [$id]);
        self::addNote($id, (int) $by['id'], 'status', 'Status: ' . $lead['status'] . ' → ' . $status);
        Audit::log('lead_status', $id, $lead['status'] . ' → ' . $status);
        return true;
    }

    public static function assign(int $id, ?int $userId, array $by): bool
    {
        $lead = self::find($id);
        if (!$lead || (int) $lead['assigned_to'] === (int) $userId) {
            return false;
        }
        $label = 'Unassigned';
        if ($userId !== null) {
            $u = Db::one('SELECT id, display_name, username FROM admin_users WHERE id = ? AND active = 1', [$userId]);
            if (!$u) {
                return false;
            }
            $label = $u['display_name'] ?: $u['username'];
        }
        Db::update('leads', ['assigned_to' => $userId, 'updated_at' => Db::now()], 'id = ?', [$id]);
        self::addNote($id, (int) $by['id'], 'assign', 'Assigned to ' . $label);
        Audit::log('lead_assign', $id, $label);
        return true;
    }

    public static function setFollowUp(int $id, ?string $at, array $by): bool
    {
        $lead = self::find($id);
        if (!$lead || $lead['follow_up_at'] === $at) {
            return false;
        }
        Db::update('leads', ['follow_up_at' => $at, 'updated_at' => Db::now()], 'id = ?', [$id]);
        self::addNote($id, (int) $by['id'], 'follow_up', $at ? 'Follow-up set for ' . date('d M Y, g:i A', strtotime($at)) : 'Follow-up cleared');
        Audit::log('lead_follow_up', $id, $at ?? 'cleared');
        return true;
    }

    public static function note(int $id, string $text, array $by): bool
    {
        $text = Validate::text($text, 4000, true);
        if ($text === null || !self::find($id)) {
            return false;
        }
        self::addNote($id, (int) $by['id'], 'note', $text);
        Db::update('leads', ['notes' => mb_substr($text, 0, 1000), 'updated_at' => Db::now()], 'id = ?', [$id]);
        Audit::log('lead_note', $id);
        return true;
    }

    /** Normalised filters from a query string. */
    public static function filters(array $q): array
    {
        $f = [
            'status' => in_array($q['status'] ?? '', self::STATUSES, true) ? $q['status'] : '',
            'form' => isset(self::FORMS[$q['form'] ?? '']) ? $q['form'] : '',
            'from' => Validate::date($q['from'] ?? '') ?? '',
            'to' => Validate::date($q['to'] ?? '') ?? '',
            'utm' => Validate::text($q['utm'] ?? '', 150) ?? '',
            'q' => Validate::text($q['q'] ?? '', 100) ?? '',
            'assigned' => preg_match('/^(me|none|\d+)$/', (string) ($q['assigned'] ?? '')) ? (string) $q['assigned'] : '',
            'due' => !empty($q['due']) ? '1' : '',
        ];
        return $f;
    }

    /** @return array{0:string,1:list<mixed>} */
    private static function where(array $f, int $uid): array
    {
        $w = [];
        $p = [];
        if ($f['status'] !== '') {
            $w[] = 'l.status = ?';
            $p[] = $f['status'];
        }
        if ($f['form'] !== '') {
            $w[] = 'l.source_form = ?';
            $p[] = $f['form'];
        }
        if ($f['from'] !== '') {
            $w[] = 'l.created_at >= ?';
            $p[] = $f['from'] . ' 00:00:00';
        }
        if ($f['to'] !== '') {
            $w[] = 'l.created_at < ?';
            $p[] = date('Y-m-d', strtotime($f['to'] . ' +1 day')) . ' 00:00:00';
        }
        if ($f['utm'] === '(none)') {
            $w[] = 'l.utm_source IS NULL';
        } elseif ($f['utm'] !== '') {
            $w[] = 'l.utm_source = ?';
            $p[] = $f['utm'];
        }
        if ($f['q'] !== '') {
            $like = '%' . strtr($f['q'], ['!' => '!!', '%' => '!%', '_' => '!_']) . '%';
            $or = ["l.name LIKE ? ESCAPE '!'", "l.email LIKE ? ESCAPE '!'", "l.phone LIKE ? ESCAPE '!'"];
            array_push($p, $like, $like, $like);
            $digits = preg_replace('/\D/', '', $f['q']) ?? '';
            if (strlen($digits) >= 4) {
                $or[] = 'l.phone LIKE ?';
                $p[] = '%' . (strlen($digits) > 10 ? substr($digits, -10) : $digits) . '%';
            }
            if (ctype_digit($f['q'])) {
                $or[] = 'l.id = ?';
                $p[] = (int) $f['q'];
            }
            $w[] = '(' . implode(' OR ', $or) . ')';
        }
        if ($f['assigned'] === 'me') {
            $w[] = 'l.assigned_to = ?';
            $p[] = $uid;
        } elseif ($f['assigned'] === 'none') {
            $w[] = 'l.assigned_to IS NULL';
        } elseif ($f['assigned'] !== '') {
            $w[] = 'l.assigned_to = ?';
            $p[] = (int) $f['assigned'];
        }
        if ($f['due'] !== '') {
            $w[] = "l.follow_up_at IS NOT NULL AND l.follow_up_at <= ? AND l.status NOT IN ('Booked', 'Junk')";
            $p[] = Db::now();
        }
        return [$w ? 'WHERE ' . implode(' AND ', $w) : '', $p];
    }

    /** @return array{0:list<array<string,mixed>>,1:int} */
    public static function search(array $f, int $uid, int $page = 1, int $per = 50): array
    {
        [$where, $p] = self::where($f, $uid);
        $total = (int) Db::val("SELECT COUNT(*) FROM leads l $where", $p);
        $offset = max(0, ($page - 1) * $per);
        $rows = Db::all(
            "SELECT l.*, u.display_name AS assignee_name, u.username AS assignee_username FROM leads l LEFT JOIN admin_users u ON u.id = l.assigned_to $where ORDER BY l.created_at DESC, l.id DESC LIMIT " . (int) $per . ' OFFSET ' . (int) $offset,
            $p
        );
        return [$rows, $total];
    }

    /** Rows for CSV export (same filters, no paging, capped). */
    public static function exportRows(array $f, int $uid, int $cap = 20000): array
    {
        [$where, $p] = self::where($f, $uid);
        return Db::all("SELECT l.*, u.username AS assignee_username FROM leads l LEFT JOIN admin_users u ON u.id = l.assigned_to $where ORDER BY l.created_at DESC, l.id DESC LIMIT " . (int) $cap, $p);
    }

    /** @return list<string> */
    public static function utmSources(): array
    {
        return array_map(static fn ($r) => (string) $r['utm_source'], Db::all('SELECT DISTINCT utm_source FROM leads WHERE utm_source IS NOT NULL ORDER BY utm_source LIMIT 100'));
    }

    public const CSV_COLUMNS = ['id', 'created_at', 'source_form', 'status', 'name', 'phone', 'email', 'city', 'package', 'cart_json', 'message',
        'consent_contact', 'consent_marketing', 'consent_version', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
        'gclid', 'fbclid', 'referrer', 'page_url', 'assignee_username', 'follow_up_at', 'notes', 'submit_count', 'notify_status', 'updated_at'];

    /** CSV with formula-injection protection (cells starting with = + - @ tab CR are prefixed with '). */
    public static function csv(array $rows, array $columns = self::CSV_COLUMNS): string
    {
        $fh = fopen('php://temp', 'w+');
        fwrite($fh, "\xEF\xBB\xBF");
        fputcsv($fh, $columns, ',', '"', '');
        foreach ($rows as $r) {
            $line = [];
            foreach ($columns as $c) {
                $v = (string) ($r[$c] ?? '');
                if ($v !== '' && strpbrk($v[0], "=+-@\t\r") !== false) {
                    $v = "'" . $v;
                }
                $line[] = $v;
            }
            fputcsv($fh, $line, ',', '"', '');
        }
        rewind($fh);
        $out = (string) stream_get_contents($fh);
        fclose($fh);
        return $out;
    }

    public static function stats(int $days = 30): array
    {
        $since = date('Y-m-d', strtotime('-' . ($days - 1) . ' days')) . ' 00:00:00';
        $d = Db::dateExpr('created_at');
        $perDay = [];
        for ($i = $days - 1; $i >= 0; $i--) {
            $perDay[date('Y-m-d', strtotime("-$i days"))] = 0;
        }
        foreach (Db::all("SELECT $d AS day, COUNT(*) AS n FROM leads WHERE created_at >= ? GROUP BY $d", [$since]) as $r) {
            $perDay[(string) $r['day']] = (int) $r['n'];
        }
        $byForm = Db::all("SELECT source_form AS k, COUNT(*) AS n, SUM(CASE WHEN status = 'Booked' THEN 1 ELSE 0 END) AS booked FROM leads WHERE created_at >= ? GROUP BY source_form ORDER BY n DESC", [$since]);
        $bySource = Db::all("SELECT COALESCE(utm_source, '(direct / none)') AS k, COUNT(*) AS n, SUM(CASE WHEN status = 'Booked' THEN 1 ELSE 0 END) AS booked FROM leads WHERE created_at >= ? GROUP BY COALESCE(utm_source, '(direct / none)') ORDER BY n DESC LIMIT 12", [$since]);
        $byStatus = Db::all('SELECT status AS k, COUNT(*) AS n FROM leads WHERE created_at >= ? GROUP BY status', [$since]);
        $total = array_sum($perDay);
        $booked = (int) Db::val("SELECT COUNT(*) FROM leads WHERE created_at >= ? AND status = 'Booked'", [$since]);
        $junk = (int) Db::val("SELECT COUNT(*) FROM leads WHERE created_at >= ? AND status = 'Junk'", [$since]);
        return [
            'days' => $days, 'perDay' => $perDay, 'byForm' => $byForm, 'bySource' => $bySource, 'byStatus' => $byStatus,
            'total' => $total, 'booked' => $booked, 'junk' => $junk,
            'conversion' => $total - $junk > 0 ? round(100 * $booked / ($total - $junk), 1) : 0.0,
            'overdue' => (int) Db::val("SELECT COUNT(*) FROM leads WHERE follow_up_at IS NOT NULL AND follow_up_at <= ? AND status NOT IN ('Booked', 'Junk')", [Db::now()]),
            'new' => (int) Db::val("SELECT COUNT(*) FROM leads WHERE status = 'New'"),
        ];
    }

    public static function maskPhone(?string $p): string
    {
        return $p ? substr($p, 0, 2) . 'xxxxxx' . substr($p, -2) : '';
    }

    /** Retention: anonymise (or delete) non-Booked leads older than RETENTION_DAYS. Returns affected count. */
    public static function applyRetention(): int
    {
        $days = Config::int('RETENTION_DAYS', 365);
        if ($days < 1) {
            return 0;
        }
        $cutoff = Db::now(-86400 * $days);
        if (Config::str('RETENTION_MODE', 'anonymise') === 'delete') {
            return Db::exec("DELETE FROM leads WHERE created_at < ? AND status <> 'Booked'", [$cutoff]);
        }
        $ids = array_map(static fn ($r) => (int) $r['id'], Db::all("SELECT id FROM leads WHERE created_at < ? AND status <> 'Booked' AND anonymised_at IS NULL", [$cutoff]));
        foreach (array_chunk($ids, 200) as $chunk) {
            $in = implode(',', array_fill(0, count($chunk), '?'));
            Db::exec("DELETE FROM lead_notes WHERE lead_id IN ($in)", $chunk);
            Db::exec("UPDATE leads SET name = NULL, phone = NULL, email = NULL, message = NULL, notes = NULL, cart_json = NULL, page_url = NULL, referrer = NULL,
                gclid = NULL, fbclid = NULL, ip_hash = NULL, user_agent = NULL, follow_up_at = NULL, anonymised_at = ?, updated_at = ? WHERE id IN ($in)",
                array_merge([Db::now(), Db::now()], $chunk));
        }
        return count($ids);
    }
}
