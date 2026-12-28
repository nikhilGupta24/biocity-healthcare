<?php
declare(strict_types=1);

namespace Leads;

/** Admin page chrome + small escaping helpers. Pages are plain PHP templates. */
final class View
{
    public static function h(mixed $s): string
    {
        return htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }

    public static function csrf(): string
    {
        return '<input type="hidden" name="_csrf" value="' . self::h(Auth::csrfToken()) . '">';
    }

    public static function flash(?string $type = null, ?string $msg = null): void
    {
        if ($type !== null) {
            $_SESSION['flash'] = [$type, (string) $msg];
            return;
        }
        if (!empty($_SESSION['flash'])) {
            [$t, $m] = $_SESSION['flash'];
            unset($_SESSION['flash']);
            echo '<div class="flash flash-' . self::h($t) . '" role="status">' . self::h($m) . '</div>';
        }
    }

    public static function dt(?string $s, string $fmt = 'd M Y, g:i A'): string
    {
        return $s ? date($fmt, strtotime($s)) : '—';
    }

    /** "5 min ago", "3 h ago", "2 d ago", or a date for older timestamps. */
    public static function ago(?string $s): string
    {
        if (!$s) {
            return '—';
        }
        $d = time() - strtotime($s);
        if ($d < 0) {
            $d = -$d;
            return 'in ' . ($d < 3600 ? max(1, intdiv($d, 60)) . ' min' : ($d < 86400 ? intdiv($d, 3600) . ' h' : intdiv($d, 86400) . ' d'));
        }
        if ($d < 60) {
            return 'just now';
        }
        if ($d < 3600) {
            return intdiv($d, 60) . ' min ago';
        }
        if ($d < 86400) {
            return intdiv($d, 3600) . ' h ago';
        }
        return $d < 86400 * 30 ? intdiv($d, 86400) . ' d ago' : date('d M Y', strtotime($s));
    }

    public static function statusKey(string $s): string
    {
        return ['New' => 'new', 'Contacted' => 'con', 'Booked' => 'bkd', 'Not reachable' => 'nr', 'Junk' => 'jnk'][$s] ?? 'new';
    }

    public static function statusBadge(string $s): string
    {
        return '<span class="badge b-' . self::statusKey($s) . '"><i aria-hidden="true"></i>' . self::h($s) . '</span>';
    }

    public static function query(array $params): string
    {
        $params = array_filter($params, static fn ($v) => $v !== '' && $v !== null);
        return $params ? '?' . http_build_query($params) : '';
    }

    public static function initials(string $name): string
    {
        $parts = preg_split('/\s+/', trim(preg_replace('/\(.*?\)/', '', $name) ?? $name)) ?: [];
        $i = mb_strtoupper(mb_substr($parts[0] ?? '?', 0, 1) . (count($parts) > 1 ? mb_substr((string) end($parts), 0, 1) : ''));
        return $i !== '' ? $i : '?';
    }

    public static function avatar(?string $name, string $extra = ''): string
    {
        if ($name === null || $name === '') {
            return '<span class="av av-none' . ($extra ? ' ' . $extra : '') . '" title="Unassigned" aria-label="Unassigned">–</span>';
        }
        return '<span class="av av-' . (crc32($name) % 6) . ($extra ? ' ' . $extra : '') . '" title="' . self::h($name) . '" aria-hidden="true">' . self::h(self::initials($name)) . '</span>';
    }

    /** ▲/▼ change badge. $mode 'pct' (relative %) or 'pp' (percentage points); $goodUp false for "lower is better" metrics. */
    public static function delta(float|int|null $cur, float|int|null $prev, string $mode = 'pct', bool $goodUp = true): string
    {
        if ($cur === null || $prev === null) {
            return '<span class="dl dl-na">no comparison</span>';
        }
        if ($mode === 'pct') {
            if ((float) $prev === 0.0) {
                return $cur > 0 ? '<span class="dl dl-' . ($goodUp ? 'up' : 'down') . '">new</span>' : '<span class="dl dl-flat">±0</span>';
            }
            $v = 100 * ($cur - $prev) / $prev;
            $txt = (abs($v) >= 10 ? round($v) : round($v, 1)) . '%';
        } else {
            $v = $cur - $prev;
            $txt = round($v, 1) . ' pt';
        }
        if (abs($v) < 0.05) {
            return '<span class="dl dl-flat">±0</span>';
        }
        $good = ($v > 0) === $goodUp;
        return '<span class="dl dl-' . ($good ? 'up' : 'down') . '" title="vs previous period">' . ($v > 0 ? '▲ ' : '▼ ') . self::h(ltrim($txt, '-')) . '</span>';
    }

    public static function pct(?float $v, int $dec = 0): string
    {
        return $v === null ? '—' : number_format($v, $dec) . '%';
    }

    public static function icon(string $name, string $cls = 'ic'): string
    {
        $p = [
            'home' => '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
            'list' => '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
            'kanban' => '<rect x="3" y="3" width="5" height="16" rx="1.5"/><rect x="10" y="3" width="5" height="10" rx="1.5"/><rect x="17" y="3" width="4" height="13" rx="1.5"/>',
            'clock' => '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
            'trophy' => '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
            'chart' => '<path d="M3 3v18h18"/><path d="M7 16v-5M12 16V8M17 16v-9"/>',
            'users' => '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
            'shield' => '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
            'user' => '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
            'logout' => '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
            'moon' => '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
            'phone' => '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
            'wa' => '<path d="M3 21l1.6-4.6A8.5 8.5 0 1 1 7.7 19.5z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-1.8-1.8l.8-1-1-2z"/>',
            'mail' => '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
            'search' => '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
            'filter' => '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
            'download' => '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
            'x' => '<path d="M18 6 6 18M6 6l12 12"/>',
            'alert' => '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
            'check' => '<path d="m5 12 5 5L20 7"/>',
            'cal' => '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
            'keyboard' => '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
            'arrow' => '<path d="M5 12h14M13 6l6 6-6 6"/>',
            'inbox' => '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z"/>',
        ][$name] ?? '';
        return '<svg class="' . $cls . '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . $p . '</svg>';
    }

    /** Overdue follow-ups for the nav badge (scoped like the follow-ups page). */
    private static function navOverdue(array $user): int
    {
        try {
            $p = [Db::now()];
            $scope = '';
            if ($user['role'] !== 'admin') {
                $scope = ' AND (assigned_to = ? OR assigned_to IS NULL)';
                $p[] = (int) $user['id'];
            }
            return (int) Db::val("SELECT COUNT(*) FROM leads WHERE follow_up_at IS NOT NULL AND follow_up_at <= ? AND status NOT IN ('Booked', 'Junk')" . $scope, $p);
        } catch (\Throwable) {
            return 0;
        }
    }

    public static function head(string $title, ?array $user = null, string $active = '', string $bodyClass = ''): void
    {
        $nav = '';
        if ($user) {
            $due = self::navOverdue($user);
            $items = [
                ['overview.php', 'overview', 'Overview', 'home', 'g o'],
                ['index.php', 'leads', 'Leads', 'list', 'g l'],
                ['pipeline.php', 'pipeline', 'Pipeline', 'kanban', 'g p'],
                ['followups.php', 'followups', 'Follow-ups', 'clock', 'g f', $due],
                ['team.php', 'team', 'Team', 'trophy', 'g t'],
            ];
            if ($user['role'] === 'admin') {
                $items[] = ['users.php', 'users', 'Users', 'users', ''];
                $items[] = ['audit.php', 'audit', 'Audit log', 'shield', ''];
            }
            $items[] = ['account.php', 'account', 'My account', 'user', ''];
            foreach ($items as $it) {
                [$href, $key, $label, $ic, $kbd] = $it;
                $badge = !empty($it[5]) ? '<b class="nbadge" aria-label="' . (int) $it[5] . ' overdue">' . (int) $it[5] . '</b>' : '';
                $nav .= '<a href="' . $href . '"' . ($active === $key ? ' class="on" aria-current="page"' : '') . ($kbd ? ' aria-keyshortcuts="' . self::h(str_replace(' ', '+', $kbd)) . '"' : '') . '>'
                    . self::icon($ic) . '<span>' . $label . '</span>' . $badge . '</a>';
            }
            $nav = '<nav class="side" aria-label="Dashboard">' . $nav
                . '<form method="post" action="logout.php" class="side-out">' . self::csrf() . '<button type="submit">' . self::icon('logout') . '<span>Sign out</span></button></form></nav>';
        }
        echo '<!doctype html><html lang="en" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            . '<meta name="robots" content="noindex,nofollow"><meta name="color-scheme" content="light dark"><title>' . self::h($title) . ' · Biocity Leads</title>'
            . '<link rel="icon" href="assets/favicon.png"><link rel="stylesheet" href="assets/admin.css?v=2"><script src="assets/admin.js?v=2"></script></head>'
            . '<body class="' . ($user ? 'app' : 'bare') . ($bodyClass ? ' ' . self::h($bodyClass) : '') . '"' . ($user ? ' data-csrf="' . self::h(Auth::csrfToken()) . '"' : '') . '>'
            . '<a class="skip" href="#main">Skip to content</a>';
        if ($user) {
            echo '<header class="top"><a class="brand" href="overview.php" aria-label="Biocity Leads — overview"><span class="brand-chip"><img src="assets/biocity-logo.svg" alt="" width="92" height="38"></span><span class="brand-t">Leads</span></a>'
                . '<div class="top-r"><button type="button" class="kbd-btn" data-kbd-help aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)">' . self::icon('keyboard') . '</button>'
                . '<span class="who">' . self::avatar($user['display_name'] ?: $user['username']) . '<span>' . self::h($user['display_name'] ?: $user['username']) . ' <small>' . self::h($user['role']) . '</small></span></span>'
                . '<button type="button" class="theme" data-theme-toggle aria-label="Toggle dark mode">' . self::icon('moon') . '</button></div></header>'
                . '<div class="shell">' . $nav . '<main class="main" id="main" tabindex="-1">';
        } else {
            echo '<button type="button" class="theme theme-float" data-theme-toggle aria-label="Toggle dark mode">' . self::icon('moon') . '</button><main class="bare-main" id="main">';
        }
    }

    /** Release version from leads-api/VERSION; '' if the file wasn't deployed. */
    public static function version(): string
    {
        $v = @file_get_contents(ROOT . '/VERSION');
        return $v === false ? '' : trim($v);
    }

    public static function foot(?array $user = null): void
    {
        if ($user) {
            $ver = self::version();
            echo ($ver !== '' ? '<footer class="muted small">Biocity Leads v' . self::h($ver) . '</footer>' : '') . '</main></div>'
                . '<dialog class="dlg" id="kbd-help" aria-labelledby="kbd-h"><form method="dialog"><h2 id="kbd-h">Keyboard shortcuts</h2><dl class="kbd-list">'
                . '<div><dt><kbd>/</kbd></dt><dd>Search leads</dd></div><div><dt><kbd>j</kbd> <kbd>k</kbd></dt><dd>Next / previous lead</dd></div>'
                . '<div><dt><kbd>Enter</kbd></dt><dd>Open selected lead</dd></div><div><dt><kbd>x</kbd></dt><dd>Select row for bulk actions</dd></div>'
                . '<div><dt><kbd>g</kbd> <kbd>o</kbd></dt><dd>Overview</dd></div><div><dt><kbd>g</kbd> <kbd>l</kbd></dt><dd>Leads</dd></div>'
                . '<div><dt><kbd>g</kbd> <kbd>p</kbd></dt><dd>Pipeline</dd></div><div><dt><kbd>g</kbd> <kbd>f</kbd></dt><dd>Follow-ups</dd></div>'
                . '<div><dt><kbd>g</kbd> <kbd>t</kbd></dt><dd>Team</dd></div><div><dt><kbd>?</kbd></dt><dd>This help</dd></div></dl>'
                . '<button class="btn" value="close">Close</button></form></dialog>';
        } else {
            echo '</main>';
        }
        echo '</body></html>';
    }

    public static function error(int $code, string $msg): never
    {
        http_response_code($code);
        Http::securityHeaders(true);
        header('Content-Type: text/html; charset=utf-8');
        self::head('Error');
        echo '<div class="card auth"><h1>' . $code . '</h1><p>' . self::h($msg) . '</p><p><a class="btn" href="overview.php">Back to dashboard</a></p></div>';
        self::foot();
        exit;
    }

    public static function empty(string $title, string $text, string $icon = 'inbox', string $action = ''): string
    {
        return '<div class="empty">' . self::icon($icon, 'ic empty-ic') . '<b>' . self::h($title) . '</b><span>' . self::h($text) . '</span>' . $action . '</div>';
    }

    public static function telHref(string $phone): string
    {
        return 'tel:+91' . preg_replace('/\D/', '', $phone);
    }

    /** wa.me link with a polite, prefilled first message. */
    public static function waHref(array $l): string
    {
        $first = $l['name'] ? explode(' ', trim((string) $l['name']))[0] : '';
        $about = $l['package'] ? preg_replace('/\s*[—–-]\s*₹.*$/u', '', (string) $l['package']) : strtolower(Leads::FORMS[$l['source_form']] ?? 'enquiry');
        $msg = 'Namaste' . ($first !== '' ? ' ' . $first : '') . ', this is the Biocity Healthcare care team. Thank you for your '
            . ($l['package'] ? 'interest in ' . $about : $about . ' request') . '. When would be a good time to help you with the booking?';
        return 'https://wa.me/91' . preg_replace('/\D/', '', (string) $l['phone']) . '?text=' . rawurlencode($msg);
    }

    /** Call / WhatsApp / email buttons for a lead. */
    public static function contactButtons(array $l, bool $small = true): string
    {
        $c = $small ? 'cbtn' : 'btn btn-ghost';
        $out = '';
        if (!empty($l['phone'])) {
            $out .= '<a class="' . $c . ' cb-call" href="' . self::h(self::telHref((string) $l['phone'])) . '" aria-label="Call ' . self::h($l['name'] ?: $l['phone']) . '">' . self::icon('phone') . ($small ? '' : '<span>Call</span>') . '</a>';
            $out .= '<a class="' . $c . ' cb-wa" href="' . self::h(self::waHref($l)) . '" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp ' . self::h($l['name'] ?: $l['phone']) . '">' . self::icon('wa') . ($small ? '' : '<span>WhatsApp</span>') . '</a>';
        }
        if (!empty($l['email']) && !$small) {
            $out .= '<a class="' . $c . '" href="mailto:' . self::h($l['email']) . '">' . self::icon('mail') . '<span>Email</span></a>';
        }
        return $out;
    }

    /** "waiting 12 min" SLA timer for uncontacted leads (JS keeps it ticking). */
    public static function slaTimer(array $l): string
    {
        if ($l['status'] !== 'New' || !empty($l['first_contacted_at']) || Leads::isNewsletter((string) $l['source_form'])) {
            return '';
        }
        $m = Leads::businessMinutes((string) $l['created_at']);
        $cls = $m > Leads::SLA_MINUTES ? 'sla sla-bad' : ($m > Leads::SLA_MINUTES / 2 ? 'sla sla-warn' : 'sla');
        return '<span class="' . $cls . '" data-sla="' . $m . '" title="Business minutes waiting (6 AM–10 PM IST). SLA: first contact within ' . Leads::SLA_MINUTES . ' min.">'
            . self::icon('clock') . '<span>waiting ' . self::h(Leads::duration($m)) . '</span></span>';
    }

    /** Column header link that toggles sort direction. */
    public static function sortTh(string $label, string $key, array $f, string $page = 'index.php'): string
    {
        $on = ($f['sort'] ?: 'created') === $key;
        $dir = $on && $f['dir'] !== 'asc' ? 'asc' : '';
        $aria = $on ? ($f['dir'] === 'asc' ? 'ascending' : 'descending') : 'none';
        $q = self::query(array_merge($f, ['sort' => $key === 'created' && $dir === '' ? '' : $key, 'dir' => $dir]));
        return '<th aria-sort="' . $aria . '"><a class="sort' . ($on ? ' on' : '') . '" href="' . $page . self::h($q) . '">' . self::h($label)
            . '<span class="sort-i" aria-hidden="true">' . ($on ? ($f['dir'] === 'asc' ? '↑' : '↓') : '↕') . '</span></a></th>';
    }

    /**
     * Shared filter bar (GET, URL-persistent). $show limits which controls render.
     * @param array{cities:list<string>,sources:list<string>,campaigns:list<string>,users:list<array>} $opts
     */
    public static function filterBar(string $page, array $f, array $opts, array $user, string $defaultRange = 'all', array $show = [], array $keep = []): void
    {
        $show = $show ?: ['range', 'q', 'status', 'assigned', 'form', 'channel', 'utm', 'campaign', 'city', 'device'];
        $has = static fn (string $k) => in_array($k, $show, true);
        $sel = static function (string $name, string $label, array $options, string $cur, string $any): string {
            $o = '<option value="">' . View::h($any) . '</option>';
            foreach ($options as $v => $l) {
                $o .= '<option value="' . View::h($v) . '"' . ((string) $v === $cur ? ' selected' : '') . '>' . View::h($l) . '</option>';
            }
            return '<label class="fld"><span>' . View::h($label) . '</span><select name="' . $name . '">' . $o . '</select></label>';
        };
        $curRange = ($f['from'] !== '' || $f['to'] !== '') ? 'custom' : ($f['range'] ?: $defaultRange);
        echo '<div class="fbar card">';
        if ($has('range')) {
            echo '<div class="seg" role="group" aria-label="Date range">';
            foreach (Leads::RANGES as $k => $label) {
                $q = self::query(array_merge($f, ['range' => $k === $defaultRange ? '' : $k, 'from' => '', 'to' => '']));
                echo '<a href="' . $page . self::h($q) . '"' . ($curRange === $k ? ' class="on" aria-current="true"' : '') . '>' . self::h($label) . '</a>';
            }
            echo '<span class="seg-c' . ($curRange === 'custom' ? ' on' : '') . '">Custom</span></div>';
        }
        echo '<form class="filters" method="get" action="' . $page . '" role="search" data-filters>';
        foreach (array_merge(['view', 'sort', 'dir', 'range', 'scope'], $keep) as $k) {
            if (($f[$k] ?? '') !== '' && !($k === 'range' && $has('range'))) {
                echo '<input type="hidden" name="' . self::h($k) . '" value="' . self::h($f[$k]) . '">';
            }
        }
        if ($has('range') && $f['range'] !== '') {
            echo '<input type="hidden" name="range" value="' . self::h($f['range']) . '" data-range-hidden>';
        }
        if ($has('q')) {
            echo '<label class="fld grow"><span>Search</span><span class="inp-ic">' . self::icon('search') . '<input type="search" name="q" value="' . self::h($f['q']) . '" placeholder="Name, phone, city, package or #id" data-search aria-keyshortcuts="/"></span></label>';
        }
        $mainOn = array_filter(array_intersect_key($f, array_flip(['from', 'to', 'status', 'assigned', 'form', 'channel', 'utm', 'campaign', 'city', 'device'])), static fn ($v) => $v !== '');
        echo '<details class="fmain" open data-fmain' . ($mainOn ? ' data-active' : '') . '><summary class="fmain-s">' . self::icon('filter') . 'Filters' . ($mainOn ? ' <b class="cnt">' . count($mainOn) . '</b>' : '') . '</summary><div class="fmain-g">';
        if ($has('range')) {
            echo '<label class="fld fld-d"><span>From</span><input type="date" name="from" value="' . self::h($f['from']) . '" max="' . date('Y-m-d') . '"></label>'
                . '<label class="fld fld-d"><span>To</span><input type="date" name="to" value="' . self::h($f['to']) . '" max="' . date('Y-m-d') . '"></label>';
        }
        if ($has('status')) {
            echo $sel('status', 'Status', ['open' => 'Open (New, Contacted, Not reachable)'] + array_combine(Leads::STATUSES, Leads::STATUSES), $f['status'], 'Any status');
        }
        if ($has('assigned')) {
            $u = ['me' => 'Me', 'none' => 'Unassigned'];
            foreach ($opts['users'] as $x) {
                $u[(string) $x['id']] = $x['display_name'] ?: $x['username'];
            }
            echo $sel('assigned', 'Assignee', $u, $f['assigned'], 'Anyone');
        }
        $more = '';
        if ($has('form')) {
            $more .= $sel('form', 'Form', Leads::FORMS, $f['form'], 'Any form');
        }
        if ($has('channel')) {
            $more .= $sel('channel', 'Channel', Leads::CHANNELS, $f['channel'], 'Any channel');
        }
        if ($has('utm')) {
            $more .= $sel('utm', 'UTM source', ['(none)' => '(none)'] + array_combine($opts['sources'], $opts['sources']), $f['utm'], 'Any source');
        }
        if ($has('campaign')) {
            $more .= $sel('campaign', 'Campaign', ['(none)' => '(none)'] + array_combine($opts['campaigns'], $opts['campaigns']), $f['campaign'], 'Any campaign');
        }
        if ($has('city')) {
            $more .= $sel('city', 'City', array_combine($opts['cities'], $opts['cities']), $f['city'], 'Any city');
        }
        if ($has('device')) {
            $more .= $sel('device', 'Device', ['mobile' => 'Mobile', 'desktop' => 'Desktop', 'tablet' => 'Tablet', 'unknown' => 'Unknown'], $f['device'], 'Any device');
        }
        $moreOn = array_filter(array_intersect_key($f, array_flip(['form', 'channel', 'utm', 'campaign', 'city', 'device'])), static fn ($v) => $v !== '');
        if ($more !== '') {
            echo '<details class="more"' . ($moreOn ? ' open' : '') . '><summary>' . self::icon('filter') . 'More filters' . ($moreOn ? ' <b class="cnt">' . count($moreOn) . '</b>' : '') . '</summary><div class="more-g">' . $more . '</div></details>';
        }
        echo '</div></details><div class="f-acts"><button class="btn" type="submit">Apply</button></div></form>';
        self::chips($page, $f, $opts, $defaultRange, $user);
        echo '</div>';
    }

    /** Removable chips for every active filter + the staff scope toggle. */
    private static function chips(string $page, array $f, array $opts, string $defaultRange, array $user): void
    {
        $labels = [];
        $names = [];
        foreach ($opts['users'] as $x) {
            $names[(string) $x['id']] = $x['display_name'] ?: $x['username'];
        }
        $map = [
            'q' => static fn ($v) => '“' . $v . '”',
            'status' => static fn ($v) => $v === 'open' ? 'Open' : $v,
            'assigned' => static fn ($v) => 'Assignee: ' . ($v === 'me' ? 'me' : ($v === 'none' ? 'unassigned' : ($names[$v] ?? '#' . $v))),
            'form' => static fn ($v) => 'Form: ' . (Leads::FORMS[$v] ?? $v),
            'channel' => static fn ($v) => 'Channel: ' . (Leads::CHANNELS[$v] ?? $v),
            'utm' => static fn ($v) => 'Source: ' . $v, 'campaign' => static fn ($v) => 'Campaign: ' . $v,
            'medium' => static fn ($v) => 'Medium: ' . $v, 'city' => static fn ($v) => 'City: ' . $v,
            'device' => static fn ($v) => 'Device: ' . $v, 'due' => static fn ($v) => 'Follow-up due',
            'from' => static fn ($v) => 'From ' . date('d M Y', strtotime($v)), 'to' => static fn ($v) => 'To ' . date('d M Y', strtotime($v)),
        ];
        foreach ($map as $k => $fn) {
            if (($f[$k] ?? '') !== '') {
                $labels[] = '<a class="chip" href="' . $page . self::h(self::query(array_merge($f, [$k => '']))) . '" aria-label="Remove filter ' . self::h($fn($f[$k])) . '">'
                    . self::h($fn($f[$k])) . self::icon('x') . '</a>';
            }
        }
        $scope = '';
        if ($user['role'] !== 'admin' && !Leads::strictScope()) {
            $scope = $f['scope'] === 'all'
                ? '<a class="chip chip-scope" href="' . $page . self::h(self::query(array_merge($f, ['scope' => '']))) . '">Showing whole team · show mine + unassigned</a>'
                : '<a class="chip chip-scope" href="' . $page . self::h(self::query(array_merge($f, ['scope' => 'all']))) . '">Showing mine + unassigned · show whole team</a>';
        }
        if ($labels || $scope) {
            $clear = $labels ? '<a class="chip-clear" href="' . $page . self::h(self::query(['view' => $f['view'], 'scope' => $f['scope']])) . '">Clear all</a>' : '';
            echo '<div class="chips">' . implode('', $labels) . $clear . $scope . '</div>';
        }
    }
}
