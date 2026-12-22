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
    public const OPEN = ['New', 'Contacted', 'Not reachable'];
    public const LOST_REASONS = [
        'No answer after 3 attempts', 'Wrong number', 'Not interested', 'Price too high', 'Chose another lab',
        'Already tested', 'Outside service area', 'Duplicate enquiry', 'Spam / test entry', 'Other',
    ];
    public const CHANNELS = [
        'paid_search' => 'Paid search', 'paid_social' => 'Paid social', 'social' => 'Social (organic)', 'whatsapp' => 'WhatsApp',
        'email' => 'Email', 'organic' => 'Organic search', 'campaign' => 'Other campaigns', 'referral' => 'Referral', 'direct' => 'Direct',
    ];
    public const VIEWS = [
        'mine' => 'My open leads', 'new_unassigned' => 'New & unassigned', 'overdue' => 'Overdue follow-ups',
        'booked_week' => 'Booked this week', 'junk' => 'Junk',
    ];
    public const RANGES = ['today' => 'Today', '7d' => '7 days', '30d' => '30 days', '90d' => '90 days', 'all' => 'All time'];
    private const SORTS = [
        'created' => 'l.created_at', 'name' => 'l.name', 'status' => "FIELD(l.status, 'New', 'Contacted', 'Not reachable', 'Booked', 'Junk')",
        'follow' => 'l.follow_up_at', 'value' => 'l.est_value_paise', 'city' => 'l.city', 'assigned' => 'u.display_name',
    ];
    /** SLA clock: an uncontacted lead only "waits" during these IST hours. */
    public const SLA_START_HOUR = 6;
    public const SLA_END_HOUR = 22;
    public const SLA_MINUTES = 30;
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
                if (isset($upd['cart_json']) || isset($upd['package'])) {
                    $upd['est_value_paise'] = self::estimateValue($upd['cart_json'] ?? $prev['cart_json'], $upd['package'] ?? $prev['package']);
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
            'device' => self::device($ua),
            'est_value_paise' => self::estimateValue($row['cart_json'], $row['package']),
            'status' => 'New',
            'submit_count' => 1,
        ]);
        return ['id' => $id, 'duplicate' => false];
    }

    /** mobile / tablet / desktop from a user agent (same rules as the 002 backfill). */
    public static function device(?string $ua): ?string
    {
        if ($ua === null || $ua === '') {
            return null;
        }
        if (preg_match('/iPad|Tablet/i', $ua) || (stripos($ua, 'Android') !== false && stripos($ua, 'Mobile') === false)) {
            return 'tablet';
        }
        return preg_match('/Mobi|iPhone|Android/i', $ua) ? 'mobile' : 'desktop';
    }

    /** Estimated value in paise from prices the visitor saw: cart item prices, else "Package — ₹1,459". */
    public static function estimateValue(?string $cartJson, ?string $package): ?int
    {
        $sum = 0;
        foreach (($cartJson ? json_decode($cartJson, true) : null) ?: [] as $it) {
            if (is_array($it) && is_int($it['price'] ?? null)) {
                $sum += max(0, $it['price']);
            }
        }
        if ($sum === 0 && $package !== null && preg_match('/₹\s*([\d,]{1,9})\s*$/u', $package, $m)) {
            $sum = (int) str_replace(',', '', $m[1]);
        }
        return $sum > 0 ? min($sum * 100, 4000000000) : null;
    }

    /** Minutes between two timestamps that fall inside the daily SLA window (06:00–22:00 IST). */
    public static function businessMinutes(string $from, ?string $to = null): int
    {
        $a = strtotime($from);
        $b = $to !== null ? strtotime($to) : time();
        if ($a === false || $b === false || $b <= $a) {
            return 0;
        }
        $a = max($a, $b - 86400 * 120);
        $total = 0;
        for ($day = strtotime(date('Y-m-d', $a)); $day <= $b; $day = strtotime('+1 day', $day)) {
            $open = $day + 3600 * self::SLA_START_HOUR;
            $close = $day + 3600 * self::SLA_END_HOUR;
            $s = max($a, $open);
            $e = min($b, $close);
            if ($e > $s) {
                $total += $e - $s;
            }
        }
        return intdiv($total, 60);
    }

    /** @param list<int|float> $xs */
    public static function median(array $xs): ?float
    {
        if (!$xs) {
            return null;
        }
        sort($xs);
        $n = count($xs);
        return $n % 2 ? (float) $xs[intdiv($n, 2)] : ($xs[$n / 2 - 1] + $xs[$n / 2]) / 2;
    }

    public static function duration(?float $minutes): string
    {
        if ($minutes === null) {
            return '—';
        }
        $m = (int) round($minutes);
        if ($m < 60) {
            return $m . ' min';
        }
        if ($m < 60 * 24) {
            return intdiv($m, 60) . ' h' . ($m % 60 ? ' ' . ($m % 60) . ' m' : '');
        }
        return round($m / 1440, 1) . ' d';
    }

    public static function rupees(?int $paise, bool $compact = false): string
    {
        $r = (int) round(($paise ?? 0) / 100);
        if ($compact && $r >= 100000) {
            return '₹' . rtrim(rtrim(number_format($r / 100000, 2), '0'), '.') . ' L';
        }
        if ($compact && $r >= 1000) {
            return '₹' . rtrim(rtrim(number_format($r / 1000, 1), '0'), '.') . 'k';
        }
        return '₹' . self::inr($r);
    }

    /** Indian digit grouping: 12,34,567 */
    public static function inr(int $n): string
    {
        $s = (string) abs($n);
        if (strlen($s) > 3) {
            $s = preg_replace('/\B(?=(\d{2})+(?!\d))/', ',', substr($s, 0, -3)) . ',' . substr($s, -3);
        }
        return ($n < 0 ? '-' : '') . $s;
    }

    /** SQL expression that buckets a lead into a marketing channel (keys of CHANNELS). */
    public static function channelSql(string $a = 'l'): string
    {
        $src = "LOWER(COALESCE($a.utm_source, ''))";
        $med = "LOWER(COALESCE($a.utm_medium, ''))";
        $social = "('facebook', 'fb', 'instagram', 'ig', 'meta', 'linkedin', 'youtube', 'twitter', 'x')";
        return "(CASE
            WHEN $src LIKE 'whatsapp%' OR $med = 'whatsapp' THEN 'whatsapp'
            WHEN $src IN $social AND $med IN ('paid', 'cpc', 'ppc', 'cpm', 'paid_social', 'paidsocial', 'ads') THEN 'paid_social'
            WHEN $a.gclid IS NOT NULL OR $med IN ('cpc', 'ppc', 'paid_search', 'paidsearch', 'sem') THEN 'paid_search'
            WHEN $src IN $social OR $med = 'social' OR $a.fbclid IS NOT NULL OR $a.referrer LIKE '%facebook.%' OR $a.referrer LIKE '%instagram.%' THEN 'social'
            WHEN $med IN ('email', 'newsletter') THEN 'email'
            WHEN $med = 'organic' OR ($src = '' AND ($a.referrer LIKE '%google.%' OR $a.referrer LIKE '%bing.%' OR $a.referrer LIKE '%duckduckgo.%' OR $a.referrer LIKE '%yahoo.%')) THEN 'organic'
            WHEN $src <> '' THEN 'campaign'
            WHEN $a.referrer IS NOT NULL AND $a.referrer NOT LIKE '%biocityhealthcare%' THEN 'referral'
            ELSE 'direct' END)";
    }

    /** Staff scope: STAFF_SCOPE='strict' hides other staff members' leads entirely (list, detail and actions). */
    public static function strictScope(): bool
    {
        return Config::str('STAFF_SCOPE', 'default') === 'strict';
    }

    public static function canAccess(array $lead, array $user): bool
    {
        return $user['role'] === 'admin' || !self::strictScope()
            || $lead['assigned_to'] === null || (int) $lead['assigned_to'] === (int) $user['id'];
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

    /**
     * Changes status and stamps the insight timestamps: status_changed_at always, first_contacted_at on the first
     * move out of New (except straight to Junk, which is triage rather than contact), booked_at on Booked.
     * lost_reason is kept only for Not reachable / Junk.
     */
    public static function setStatus(int $id, string $status, array $by, ?string $lostReason = null): bool
    {
        $lead = self::find($id);
        if (!$lead || !in_array($status, self::STATUSES, true)) {
            return false;
        }
        $lost = in_array($status, ['Not reachable', 'Junk'], true) && in_array($lostReason, self::LOST_REASONS, true) ? $lostReason : null;
        if ($lead['status'] === $status && ($lost === null || $lost === $lead['lost_reason'])) {
            return false;
        }
        $now = Db::now();
        $upd = ['updated_at' => $now];
        if ($lead['status'] !== $status) {
            $upd += ['status' => $status, 'status_changed_at' => $now];
            if ($lead['first_contacted_at'] === null && $status !== 'Junk' && $status !== 'New') {
                $upd['first_contacted_at'] = $now;
            }
            if ($status === 'Booked') {
                $upd['booked_at'] = $now;
            }
        }
        $upd['lost_reason'] = $lost ?? (in_array($status, ['Not reachable', 'Junk'], true) ? $lead['lost_reason'] : null);
        Db::update('leads', $upd, 'id = ?', [$id]);
        $body = $lead['status'] !== $status ? 'Status: ' . $lead['status'] . ' → ' . $status : 'Status: ' . $status;
        if ($lost !== null) {
            $body .= ' (reason: ' . $lost . ')';
        }
        self::addNote($id, (int) $by['id'], 'status', $body);
        Audit::log('lead_status', $id, ($lead['status'] !== $status ? $lead['status'] . ' → ' . $status : $status) . ($lost ? ' · ' . $lost : ''));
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
        $str = static fn (string $k, int $max = 150): string => Validate::text(is_string($q[$k] ?? null) ? $q[$k] : '', $max) ?? '';
        $f = [
            'view' => isset(self::VIEWS[$q['view'] ?? '']) ? $q['view'] : '',
            'range' => isset(self::RANGES[$q['range'] ?? '']) ? $q['range'] : '',
            'from' => Validate::date($q['from'] ?? '') ?? '',
            'to' => Validate::date($q['to'] ?? '') ?? '',
            'status' => in_array($q['status'] ?? '', self::STATUSES, true) || ($q['status'] ?? '') === 'open' ? $q['status'] : '',
            'form' => isset(self::FORMS[$q['form'] ?? '']) ? $q['form'] : '',
            'channel' => isset(self::CHANNELS[$q['channel'] ?? '']) ? $q['channel'] : '',
            'utm' => $str('utm'),
            'medium' => $str('medium'),
            'campaign' => $str('campaign'),
            'city' => $str('city', 80),
            'device' => in_array($q['device'] ?? '', ['mobile', 'desktop', 'tablet', 'unknown'], true) ? $q['device'] : '',
            'assigned' => preg_match('/^(me|none|\d+)$/', (string) ($q['assigned'] ?? '')) ? (string) $q['assigned'] : '',
            'q' => $str('q', 100),
            'due' => !empty($q['due']) ? '1' : '',
            'scope' => ($q['scope'] ?? '') === 'all' ? 'all' : '',
            'sort' => isset(self::SORTS[$q['sort'] ?? '']) ? $q['sort'] : '',
            'dir' => ($q['dir'] ?? '') === 'asc' ? 'asc' : '',
        ];
        if ($f['from'] !== '' && $f['to'] !== '' && $f['from'] > $f['to']) {
            [$f['from'], $f['to']] = [$f['to'], $f['from']];
        }
        return $f;
    }

    /**
     * Date window for a filter set: explicit from/to win, else the range preset, else $default.
     * @return array{0:?string,1:?string} inclusive Y-m-d dates (null = open-ended)
     */
    public static function window(array $f, string $default = 'all'): array
    {
        if ($f['from'] !== '' || $f['to'] !== '') {
            return [$f['from'] ?: null, $f['to'] ?: null];
        }
        $today = date('Y-m-d');
        return match ($f['range'] ?: $default) {
            'today' => [$today, $today],
            '7d' => [date('Y-m-d', strtotime('-6 days')), $today],
            '30d' => [date('Y-m-d', strtotime('-29 days')), $today],
            '90d' => [date('Y-m-d', strtotime('-89 days')), $today],
            default => [null, null],
        };
    }

    /** Role scope clause: staff see their own + unassigned leads unless they switch to the team view (not in strict mode). */
    public static function scopeSql(array $f, array $me, array &$p): ?string
    {
        if ($me['role'] === 'admin' || ($f['scope'] === 'all' && !self::strictScope())) {
            return null;
        }
        $p[] = (int) $me['id'];
        return '(l.assigned_to = ? OR l.assigned_to IS NULL)';
    }

    /**
     * WHERE clause for a filter set. $skip drops individual dimensions (used by the overview
     * so e.g. the trend can ignore the status filter it is stacked by).
     * @return array{0:string,1:list<mixed>}
     */
    public static function where(array $f, array $me, string $defaultRange = 'all', array $skip = []): array
    {
        $w = [];
        $p = [];
        $uid = (int) $me['id'];
        if (($s = self::scopeSql($f, $me, $p)) !== null) {
            $w[] = $s;
        }
        if (!in_array('date', $skip, true)) {
            [$from, $to] = self::window($f, $defaultRange);
            if ($from !== null) {
                $w[] = 'l.created_at >= ?';
                $p[] = $from . ' 00:00:00';
            }
            if ($to !== null) {
                $w[] = 'l.created_at < ?';
                $p[] = date('Y-m-d', strtotime($to . ' +1 day')) . ' 00:00:00';
            }
        }
        switch ($f['view']) {
            case 'mine':
                $w[] = "l.assigned_to = ? AND l.status IN ('New', 'Contacted', 'Not reachable')";
                $p[] = $uid;
                break;
            case 'new_unassigned':
                $w[] = "l.status = 'New' AND l.assigned_to IS NULL";
                break;
            case 'overdue':
                $w[] = "l.follow_up_at IS NOT NULL AND l.follow_up_at <= ? AND l.status NOT IN ('Booked', 'Junk')";
                $p[] = Db::now();
                break;
            case 'booked_week':
                $w[] = "l.status = 'Booked' AND l.booked_at >= ?";
                $p[] = date('Y-m-d', strtotime('monday this week')) . ' 00:00:00';
                break;
            case 'junk':
                $w[] = "l.status = 'Junk'";
                break;
        }
        if ($f['status'] === 'open' && !in_array('status', $skip, true)) {
            $w[] = "l.status IN ('New', 'Contacted', 'Not reachable')";
        } elseif ($f['status'] !== '' && !in_array('status', $skip, true)) {
            $w[] = 'l.status = ?';
            $p[] = $f['status'];
        }
        if ($f['channel'] !== '') {
            $w[] = self::channelSql() . ' = ?';
            $p[] = $f['channel'];
        }
        foreach (['medium' => 'l.utm_medium', 'campaign' => 'l.utm_campaign', 'city' => 'l.city'] as $k => $col) {
            if ($f[$k] === '(none)') {
                $w[] = "$col IS NULL";
            } elseif ($f[$k] !== '') {
                $w[] = "$col = ?";
                $p[] = $f[$k];
            }
        }
        if ($f['device'] === 'unknown') {
            $w[] = 'l.device IS NULL';
        } elseif ($f['device'] !== '') {
            $w[] = 'l.device = ?';
            $p[] = $f['device'];
        }
        if ($f['form'] !== '') {
            $w[] = 'l.source_form = ?';
            $p[] = $f['form'];
        }
        if ($f['utm'] === '(none)') {
            $w[] = 'l.utm_source IS NULL';
        } elseif ($f['utm'] !== '') {
            $w[] = 'l.utm_source = ?';
            $p[] = $f['utm'];
        }
        if ($f['q'] !== '') {
            $like = '%' . strtr($f['q'], ['!' => '!!', '%' => '!%', '_' => '!_']) . '%';
            $or = ["l.name LIKE ? ESCAPE '!'", "l.email LIKE ? ESCAPE '!'", "l.phone LIKE ? ESCAPE '!'", "l.city LIKE ? ESCAPE '!'", "l.package LIKE ? ESCAPE '!'"];
            array_push($p, $like, $like, $like, $like, $like);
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
        if (!in_array('assigned', $skip, true)) {
            if ($f['assigned'] === 'me') {
                $w[] = 'l.assigned_to = ?';
                $p[] = $uid;
            } elseif ($f['assigned'] === 'none') {
                $w[] = 'l.assigned_to IS NULL';
            } elseif ($f['assigned'] !== '') {
                $w[] = 'l.assigned_to = ?';
                $p[] = (int) $f['assigned'];
            }
        }
        if ($f['due'] !== '') {
            $w[] = "l.follow_up_at IS NOT NULL AND l.follow_up_at <= ? AND l.status NOT IN ('Booked', 'Junk')";
            $p[] = Db::now();
        }
        return [$w ? 'WHERE ' . implode(' AND ', $w) : '', $p];
    }

    public static function orderSql(array $f): string
    {
        $col = self::SORTS[$f['sort'] ?: 'created'];
        $dir = $f['dir'] === 'asc' ? 'ASC' : 'DESC';
        $nulls = in_array($f['sort'], ['follow', 'value', 'name', 'city', 'assigned'], true) ? "$col IS NULL, " : '';
        return "ORDER BY $nulls$col $dir, l.id $dir";
    }

    /** @return array{0:list<array<string,mixed>>,1:int} */
    public static function search(array $f, array $me, int $page = 1, int $per = 50): array
    {
        [$where, $p] = self::where($f, $me);
        $total = (int) Db::val("SELECT COUNT(*) FROM leads l $where", $p);
        $offset = max(0, ($page - 1) * $per);
        $rows = Db::all(
            "SELECT l.*, u.display_name AS assignee_name, u.username AS assignee_username FROM leads l LEFT JOIN admin_users u ON u.id = l.assigned_to $where " . self::orderSql($f) . ' LIMIT ' . (int) $per . ' OFFSET ' . (int) $offset,
            $p
        );
        return [$rows, $total];
    }

    /** Rows for CSV export (same filters — or explicit ids within the user's scope — no paging, capped). */
    public static function exportRows(array $f, array $me, array $ids = [], int $cap = 20000): array
    {
        [$where, $p] = self::where($ids ? self::filters([]) : $f, $me);
        if ($ids) {
            $ids = array_slice(array_values(array_unique(array_map('intval', $ids))), 0, 1000);
            $where .= ($where === '' ? 'WHERE ' : ' AND ') . 'l.id IN (' . implode(',', array_fill(0, count($ids), '?')) . ')';
            array_push($p, ...$ids);
        }
        return Db::all("SELECT l.*, u.username AS assignee_username FROM leads l LEFT JOIN admin_users u ON u.id = l.assigned_to $where " . self::orderSql($f) . ' LIMIT ' . (int) $cap, $p);
    }

    /** @return list<string> */
    public static function utmSources(): array
    {
        return array_map(static fn ($r) => (string) $r['utm_source'], Db::all('SELECT DISTINCT utm_source FROM leads WHERE utm_source IS NOT NULL ORDER BY utm_source LIMIT 100'));
    }

    public const CSV_COLUMNS = ['id', 'created_at', 'source_form', 'status', 'name', 'phone', 'email', 'city', 'package', 'cart_json', 'message',
        'consent_contact', 'consent_marketing', 'consent_version', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
        'gclid', 'fbclid', 'referrer', 'page_url', 'device', 'est_value_paise', 'assignee_username', 'follow_up_at', 'first_contacted_at', 'booked_at',
        'status_changed_at', 'lost_reason', 'notes', 'submit_count', 'notify_status', 'updated_at'];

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
