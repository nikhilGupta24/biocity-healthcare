<?php
declare(strict_types=1);

namespace Leads;

/**
 * Server-side aggregations for the overview, team and pipeline pages. Every query is a single grouped
 * statement over the filtered window (indexed on created_at / status / assigned_to); nothing runs per row.
 * "Sales leads" = every form except the newsletters: funnel, response time and SLA only count those.
 */
final class Insights
{
    private const SALES = "l.source_form NOT LIKE 'newsletter%'";

    /** @var array{0:string,1:list<mixed>} */
    private array $base;
    public readonly ?string $from;
    public readonly ?string $to;
    public readonly int $days;

    public function __construct(private array $f, private array $me, private string $defaultRange = '30d')
    {
        $this->base = Leads::where($f, $me, $defaultRange);
        [$from, $to] = Leads::window($f, $defaultRange);
        if ($from === null) {
            [$lw, $lp] = Leads::where($f, $me, $defaultRange, ['date']);
            $min = Db::val('SELECT MIN(l.created_at) FROM leads l ' . $lw, $lp);
            $from = $min ? substr((string) $min, 0, 10) : date('Y-m-d');
        }
        $to ??= date('Y-m-d');
        $this->from = $from;
        $this->to = $to;
        $this->days = max(1, (int) round((strtotime($to) - strtotime($from)) / 86400) + 1);
    }

    /** WHERE for the current window plus extra conditions. @return array{0:string,1:list<mixed>} */
    private function w(string ...$extra): array
    {
        [$where, $p] = $this->base;
        $extra = array_filter($extra);
        if ($extra) {
            $where .= ($where === '' ? 'WHERE ' : ' AND ') . implode(' AND ', $extra);
        }
        return [$where, $p];
    }

    /** Same filters, previous window of equal length (null when the range is open-ended "all"). */
    private function prev(): ?self
    {
        [$from] = Leads::window($this->f, $this->defaultRange);
        if ($from === null) {
            return null;
        }
        $pf = $this->f;
        $pf['to'] = date('Y-m-d', strtotime($this->from . ' -1 day'));
        $pf['from'] = date('Y-m-d', strtotime($this->from . ' -' . $this->days . ' days'));
        return new self($pf, $this->me, $this->defaultRange);
    }

    public function totals(): array
    {
        [$where, $p] = $this->w();
        $s = self::SALES;
        $r = Db::one("SELECT COUNT(*) AS total,
                SUM(CASE WHEN $s THEN 1 ELSE 0 END) AS sales,
                SUM(CASE WHEN $s THEN 0 ELSE 1 END) AS news,
                SUM(CASE WHEN $s AND l.status = 'New' THEN 1 ELSE 0 END) AS new_open,
                SUM(CASE WHEN $s AND l.first_contacted_at IS NOT NULL THEN 1 ELSE 0 END) AS attempted,
                SUM(CASE WHEN l.status IN ('Contacted', 'Booked') THEN 1 ELSE 0 END) AS contacted,
                SUM(CASE WHEN l.status = 'Booked' THEN 1 ELSE 0 END) AS booked,
                SUM(CASE WHEN l.status = 'Not reachable' THEN 1 ELSE 0 END) AS nr,
                SUM(CASE WHEN $s AND l.status = 'Junk' THEN 1 ELSE 0 END) AS junk,
                SUM(CASE WHEN l.status IN ('New', 'Contacted', 'Not reachable') THEN COALESCE(l.est_value_paise, 0) ELSE 0 END) AS pipeline,
                SUM(CASE WHEN l.status = 'Booked' THEN COALESCE(l.est_value_paise, 0) ELSE 0 END) AS booked_value,
                SUM(l.consent_marketing) AS marketing,
                SUM(CASE WHEN l.submit_count > 1 THEN 1 ELSE 0 END) AS resubmits
            FROM leads l $where", $p) ?? [];
        $r = array_map('intval', $r);
        $r['conversion'] = $r['sales'] - $r['junk'] > 0 ? 100 * $r['booked'] / ($r['sales'] - $r['junk']) : null;
        $r['contact_rate'] = $r['sales'] > 0 ? 100 * $r['contacted'] / $r['sales'] : null;
        $r['marketing_rate'] = $r['total'] > 0 ? 100 * $r['marketing'] / $r['total'] : null;
        $rt = $this->responseTimes();
        $r['median_response'] = Leads::median(array_column($rt, 'min'));
        return $r;
    }

    /** KPI cards: current window vs the previous one. */
    public function kpis(): array
    {
        $cur = $this->totals();
        $prev = $this->prev()?->totals();
        $overdue = $this->overdueCount();
        return ['cur' => $cur, 'prev' => $prev, 'overdue' => $overdue];
    }

    public function overdueCount(): int
    {
        $p = [];
        $scope = Leads::scopeSql($this->f, $this->me, $p);
        $p[] = Db::now();
        return (int) Db::val("SELECT COUNT(*) FROM leads l WHERE " . ($scope ? "$scope AND " : '')
            . "l.follow_up_at IS NOT NULL AND l.follow_up_at <= ? AND l.status NOT IN ('Booked', 'Junk')", $p);
    }

    /** Business-hours response minutes for contacted sales leads in the window. @return list<array{min:int,assigned_to:?int}> */
    public function responseTimes(): array
    {
        static $cache = [];
        $key = md5(serialize($this->base));
        if (isset($cache[$key])) {
            return $cache[$key];
        }
        [$where, $p] = $this->w(self::SALES, 'l.first_contacted_at IS NOT NULL');
        $out = [];
        foreach (Db::all("SELECT l.created_at, l.first_contacted_at, l.assigned_to FROM leads l $where", $p) as $r) {
            $out[] = ['min' => Leads::businessMinutes((string) $r['created_at'], (string) $r['first_contacted_at']), 'assigned_to' => $r['assigned_to'] !== null ? (int) $r['assigned_to'] : null];
        }
        return $cache[$key] = $out;
    }

    /** @return array<string,int> */
    public function speedBuckets(): array
    {
        $b = ['≤ 5 min' => 0, '≤ 30 min' => 0, '≤ 2 h' => 0, '> 2 h' => 0];
        foreach ($this->responseTimes() as $r) {
            $m = $r['min'];
            $b[$m <= 5 ? '≤ 5 min' : ($m <= 30 ? '≤ 30 min' : ($m <= 120 ? '≤ 2 h' : '> 2 h'))]++;
        }
        return $b;
    }

    /** Uncontacted sales leads waiting longer than the SLA (minutes counted 06:00–22:00 IST), newest first. */
    public function slaBreaches(int $limit = 12): array
    {
        $p = [];
        $scope = Leads::scopeSql($this->f, $this->me, $p);
        $rows = Db::all("SELECT l.id, l.created_at, l.name, l.phone, l.source_form, l.city, l.package, l.assigned_to, u.display_name AS assignee_name
            FROM leads l LEFT JOIN admin_users u ON u.id = l.assigned_to
            WHERE " . ($scope ? "$scope AND " : '') . self::SALES . " AND l.status = 'New' AND l.first_contacted_at IS NULL AND l.anonymised_at IS NULL
            ORDER BY l.created_at DESC LIMIT 500", $p);
        $out = [];
        foreach ($rows as $r) {
            $r['waiting'] = Leads::businessMinutes((string) $r['created_at']);
            if ($r['waiting'] > Leads::SLA_MINUTES) {
                $out[] = $r;
            }
        }
        return ['count' => count($out), 'rows' => array_slice($out, 0, $limit)];
    }

    /**
     * Leads per day (per ISO week when the window is longer than 92 days), stacked by status, form or channel.
     * @return array{buckets:array<string,array<string,int>>,keys:list<string>,weekly:bool}
     */
    public function trend(string $stack = 'status'): array
    {
        $weekly = $this->days > 92;
        $dayExpr = $weekly ? 'DATE(DATE_SUB(l.created_at, INTERVAL WEEKDAY(l.created_at) DAY))' : 'DATE(l.created_at)';
        $keyExpr = match ($stack) {
            'form' => 'l.source_form',
            'channel' => Leads::channelSql(),
            default => 'l.status',
        };
        [$where, $p] = $this->w();
        $buckets = [];
        $start = strtotime($this->from);
        if ($weekly) {
            $start = strtotime('monday this week', $start);
        }
        for ($t = $start; $t <= strtotime($this->to); $t = strtotime($weekly ? '+7 days' : '+1 day', $t)) {
            $buckets[date('Y-m-d', $t)] = [];
        }
        $keys = [];
        foreach (Db::all("SELECT $dayExpr AS d, $keyExpr AS k, COUNT(*) AS n FROM leads l $where GROUP BY d, k", $p) as $r) {
            $buckets[(string) $r['d']][(string) $r['k']] = (int) $r['n'];
            $keys[(string) $r['k']] = true;
        }
        $order = match ($stack) {
            'form' => array_keys(Leads::FORMS),
            'channel' => array_keys(Leads::CHANNELS),
            default => ['Booked', 'Contacted', 'Not reachable', 'New', 'Junk'],
        };
        return ['buckets' => $buckets, 'keys' => array_values(array_filter($order, static fn ($k) => isset($keys[$k]))), 'weekly' => $weekly];
    }

    /** @return array<int,array<int,int>> weekday (0 = Mon) → hour → count */
    public function heatmap(): array
    {
        [$where, $p] = $this->w();
        $m = array_fill(0, 7, array_fill(0, 24, 0));
        foreach (Db::all("SELECT WEEKDAY(l.created_at) AS dw, HOUR(l.created_at) AS h, COUNT(*) AS n FROM leads l $where GROUP BY dw, h", $p) as $r) {
            $m[(int) $r['dw']][(int) $r['h']] = (int) $r['n'];
        }
        return $m;
    }

    /** Generic grouped breakdown with booking + value columns. */
    private function groupBy(string $expr, int $limit = 0, string $extra = ''): array
    {
        [$where, $p] = $this->w($extra);
        return array_map(static fn ($r) => ['k' => $r['k'], 'n' => (int) $r['n'], 'contacted' => (int) $r['contacted'], 'booked' => (int) $r['booked'], 'value' => (int) $r['value']],
            Db::all("SELECT $expr AS k, COUNT(*) AS n,
                SUM(CASE WHEN l.status IN ('Contacted', 'Booked') THEN 1 ELSE 0 END) AS contacted,
                SUM(CASE WHEN l.status = 'Booked' THEN 1 ELSE 0 END) AS booked,
                SUM(CASE WHEN l.status = 'Booked' THEN COALESCE(l.est_value_paise, 0) ELSE 0 END) AS value
              FROM leads l $where GROUP BY k ORDER BY n DESC" . ($limit ? ' LIMIT ' . (int) $limit : ''), $p));
    }

    public function byForm(): array
    {
        return $this->groupBy('l.source_form');
    }

    public function byCity(int $limit = 10): array
    {
        $rows = $this->groupBy("COALESCE(l.city, '(not given)')", 0, self::SALES);
        $top = array_slice($rows, 0, $limit);
        $rest = array_slice($rows, $limit);
        if ($rest) {
            $top[] = ['k' => 'Other cities (' . count($rest) . ')', 'n' => array_sum(array_column($rest, 'n')), 'contacted' => array_sum(array_column($rest, 'contacted')),
                'booked' => array_sum(array_column($rest, 'booked')), 'value' => array_sum(array_column($rest, 'value')), 'other' => true];
        }
        return $top;
    }

    public function byDevice(): array
    {
        return $this->groupBy("COALESCE(l.device, 'unknown')");
    }

    /** Landing pages (path only, query/hash stripped), top $limit. */
    public function byPage(int $limit = 10): array
    {
        $merged = [];
        foreach ($this->groupBy("SUBSTRING_INDEX(SUBSTRING_INDEX(COALESCE(l.page_url, ''), '?', 1), '#', 1)") as $r) {
            $path = $r['k'] === '' ? '(unknown)' : ((string) parse_url((string) $r['k'], PHP_URL_PATH) ?: '/');
            $path = preg_replace('#^/web(?=/)#', '', $path) ?? $path;
            if ($path === '/index.html') {
                $path = '/';
            }
            $m = &$merged[$path];
            $m ??= ['k' => $path, 'n' => 0, 'contacted' => 0, 'booked' => 0, 'value' => 0];
            foreach (['n', 'contacted', 'booked', 'value'] as $c) {
                $m[$c] += $r[$c];
            }
            unset($m);
        }
        usort($merged, static fn ($a, $b) => $b['n'] <=> $a['n']);
        return array_slice(array_values($merged), 0, $limit);
    }

    public function lostReasons(): array
    {
        return $this->groupBy("COALESCE(l.lost_reason, '(no reason given)')", 0, "l.status IN ('Not reachable', 'Junk')");
    }

    /** Channel roll-up + source/medium/campaign detail. */
    public function channels(int $limit = 15): array
    {
        [$where, $p] = $this->w();
        $rows = Db::all('SELECT ' . Leads::channelSql() . " AS ch, COALESCE(l.utm_source, '') AS src, COALESCE(l.utm_medium, '') AS med, COALESCE(l.utm_campaign, '') AS camp,
                COUNT(*) AS n,
                SUM(CASE WHEN " . self::SALES . " THEN 1 ELSE 0 END) AS sales,
                SUM(CASE WHEN l.status IN ('Contacted', 'Booked') THEN 1 ELSE 0 END) AS contacted,
                SUM(CASE WHEN l.status = 'Booked' THEN 1 ELSE 0 END) AS booked,
                SUM(CASE WHEN l.status = 'Junk' THEN 1 ELSE 0 END) AS junk,
                SUM(CASE WHEN l.status = 'Booked' THEN COALESCE(l.est_value_paise, 0) ELSE 0 END) AS value
            FROM leads l $where GROUP BY ch, src, med, camp ORDER BY n DESC", $p);
        $roll = [];
        foreach ($rows as $r) {
            $c = &$roll[$r['ch']];
            $c ??= ['k' => $r['ch'], 'n' => 0, 'sales' => 0, 'contacted' => 0, 'booked' => 0, 'junk' => 0, 'value' => 0];
            foreach (['n', 'sales', 'contacted', 'booked', 'junk', 'value'] as $k) {
                $c[$k] += (int) $r[$k];
            }
            unset($c);
        }
        usort($roll, static fn ($a, $b) => $b['n'] <=> $a['n']);
        $detail = array_map(static fn ($r) => array_map(static fn ($v) => is_numeric($v) ? (int) $v : $v, $r), array_slice($rows, 0, $limit));
        return ['channels' => array_values($roll), 'campaigns' => $detail];
    }

    /** Packages / tests requested (booking label or cart items), with booked counts and estimated value. */
    public function packages(int $limit = 10): array
    {
        [$where, $p] = $this->w('(l.package IS NOT NULL OR l.cart_json IS NOT NULL)');
        $agg = [];
        $add = static function (string $name, ?int $paise, bool $booked, string $type) use (&$agg): void {
            $name = trim($name);
            if ($name === '') {
                return;
            }
            $a = &$agg[mb_strtolower($name)];
            $a ??= ['k' => $name, 'type' => $type, 'n' => 0, 'booked' => 0, 'value' => 0, 'booked_value' => 0];
            $a['n']++;
            $a['value'] += (int) $paise;
            if ($booked) {
                $a['booked']++;
                $a['booked_value'] += (int) $paise;
            }
            unset($a);
        };
        foreach (Db::all("SELECT l.package, l.cart_json, l.status FROM leads l $where LIMIT 20000", $p) as $r) {
            $booked = $r['status'] === 'Booked';
            $items = $r['cart_json'] ? (json_decode((string) $r['cart_json'], true) ?: []) : [];
            if ($items) {
                foreach ($items as $it) {
                    if (is_array($it) && isset($it['name'])) {
                        $add((string) $it['name'], is_int($it['price'] ?? null) ? $it['price'] * 100 : null, $booked, (string) ($it['type'] ?? 'item'));
                    }
                }
            } elseif ($r['package'] !== null) {
                $name = preg_replace('/\s*[—–-]\s*₹\s*[\d,]+\s*$/u', '', (string) $r['package']) ?? (string) $r['package'];
                $add($name, Leads::estimateValue(null, (string) $r['package']), $booked, 'package');
            }
        }
        usort($agg, static fn ($a, $b) => [$b['n'], $b['value']] <=> [$a['n'], $a['value']]);
        return array_slice(array_values($agg), 0, $limit);
    }

    /** Phones that submitted more than once in the window (any form), plus merged resubmissions. */
    public function duplicates(int $limit = 8): array
    {
        [$where, $p] = $this->w('l.phone IS NOT NULL');
        $rows = Db::all("SELECT l.phone, COUNT(*) AS n, SUM(l.submit_count) AS submissions, MAX(l.name) AS name, MAX(l.id) AS last_id, MAX(l.created_at) AS last_at,
                GROUP_CONCAT(DISTINCT l.source_form ORDER BY l.source_form SEPARATOR ',') AS forms,
                SUM(CASE WHEN l.status = 'Booked' THEN 1 ELSE 0 END) AS booked
            FROM leads l $where GROUP BY l.phone HAVING n > 1 ORDER BY n DESC, last_at DESC", $p);
        return ['people' => count($rows), 'leads' => array_sum(array_map(static fn ($r) => (int) $r['n'], $rows)), 'rows' => array_slice($rows, 0, $limit)];
    }

    /** Staff leaderboard: assigned, contacted, booked, conversion, median response, value. */
    public function staff(): array
    {
        [$where, $p] = Leads::where($this->f, $this->me, $this->defaultRange, ['assigned']);
        $rows = Db::all("SELECT l.assigned_to AS uid, COUNT(*) AS assigned,
                SUM(CASE WHEN l.first_contacted_at IS NOT NULL THEN 1 ELSE 0 END) AS attempted,
                SUM(CASE WHEN l.status IN ('Contacted', 'Booked') THEN 1 ELSE 0 END) AS contacted,
                SUM(CASE WHEN l.status = 'Booked' THEN 1 ELSE 0 END) AS booked,
                SUM(CASE WHEN l.status = 'Junk' THEN 1 ELSE 0 END) AS junk,
                SUM(CASE WHEN l.status IN ('New', 'Contacted', 'Not reachable') THEN 1 ELSE 0 END) AS open,
                SUM(CASE WHEN l.status = 'Booked' THEN COALESCE(l.est_value_paise, 0) ELSE 0 END) AS value
            FROM leads l " . ($where === '' ? 'WHERE ' : "$where AND ") . self::SALES . ' GROUP BY l.assigned_to', $p);
        $names = [];
        foreach (Db::all('SELECT id, username, display_name, role, active FROM admin_users') as $u) {
            $names[(int) $u['id']] = $u;
        }
        $mins = [];
        $sub = new self(array_merge($this->f, ['assigned' => '']), $this->me, $this->defaultRange);
        foreach ($sub->responseTimes() as $r) {
            $mins[$r['assigned_to'] ?? 0][] = $r['min'];
        }
        $p2 = [Db::now()];
        $over = [];
        foreach (Db::all("SELECT l.assigned_to AS uid, COUNT(*) AS n FROM leads l WHERE l.follow_up_at IS NOT NULL AND l.follow_up_at <= ? AND l.status NOT IN ('Booked', 'Junk') GROUP BY l.assigned_to", $p2) as $r) {
            $over[(int) $r['uid']] = (int) $r['n'];
        }
        $out = [];
        foreach ($rows as $r) {
            $uid = $r['uid'] === null ? 0 : (int) $r['uid'];
            $u = $names[$uid] ?? null;
            $n = (int) $r['assigned'];
            $out[] = [
                'uid' => $uid, 'name' => $uid === 0 ? 'Unassigned' : ($u ? ($u['display_name'] ?: $u['username']) : 'User #' . $uid),
                'role' => $u['role'] ?? '', 'active' => $u ? (int) $u['active'] : 1,
                'assigned' => $n, 'attempted' => (int) $r['attempted'], 'contacted' => (int) $r['contacted'], 'booked' => (int) $r['booked'],
                'open' => (int) $r['open'], 'junk' => (int) $r['junk'], 'value' => (int) $r['value'], 'overdue' => $over[$uid] ?? 0,
                'conversion' => $n - (int) $r['junk'] > 0 ? 100 * (int) $r['booked'] / ($n - (int) $r['junk']) : null,
                'median' => Leads::median($mins[$uid] ?? []),
                'fast' => isset($mins[$uid]) ? 100 * count(array_filter($mins[$uid], static fn ($m) => $m <= Leads::SLA_MINUTES)) / count($mins[$uid]) : null,
            ];
        }
        usort($out, static fn ($a, $b) => [$a['uid'] === 0, -$a['booked'], -$a['assigned']] <=> [$b['uid'] === 0, -$b['booked'], -$b['assigned']]);
        return $out;
    }

    /** Distinct values for the filter bar (bounded). */
    public static function options(): array
    {
        $col = static fn (string $sql) => array_map(static fn ($r) => (string) $r['v'], Db::all($sql));
        return [
            'cities' => $col('SELECT city AS v FROM leads WHERE city IS NOT NULL GROUP BY city ORDER BY COUNT(*) DESC LIMIT 60'),
            'sources' => $col('SELECT DISTINCT utm_source AS v FROM leads WHERE utm_source IS NOT NULL ORDER BY v LIMIT 80'),
            'campaigns' => $col('SELECT DISTINCT utm_campaign AS v FROM leads WHERE utm_campaign IS NOT NULL ORDER BY v LIMIT 80'),
            'users' => Db::all('SELECT id, username, display_name, role FROM admin_users WHERE active = 1 ORDER BY display_name, username'),
        ];
    }
}
