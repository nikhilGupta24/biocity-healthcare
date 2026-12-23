<?php
declare(strict_types=1);

namespace Leads;

/**
 * Inline SVG charts, rendered on the server. No libraries and no inline styles (the CSP forbids them):
 * colours come from CSS classes, sizes from SVG attributes, tooltips from data-tip (admin.js) + <title>.
 */
final class Charts
{
    private static function h(mixed $s): string
    {
        return View::h($s);
    }

    private static function n(float $v): string
    {
        return rtrim(rtrim(number_format($v, 2, '.', ''), '0'), '.');
    }

    /** "Nice" axis maximum (1, 2, 5 × 10^n). */
    public static function niceMax(int $v): int
    {
        if ($v <= 5) {
            return max(1, $v);
        }
        $mag = 10 ** (int) floor(log10($v));
        foreach ([1, 1.2, 1.6, 2, 3, 4, 5, 6, 8, 10] as $m) {
            if ($v <= $m * $mag) {
                return (int) ($m * $mag);
            }
        }
        return $v;
    }

    /**
     * Stacked columns per bucket.
     * @param array<string,array<string,int>> $buckets date → key → count
     * @param list<string> $keys stack order (bottom first)
     * @param callable(string):string $cls key → CSS class
     * @param callable(string):string $label key → legend label
     */
    public static function stacked(array $buckets, array $keys, callable $cls, callable $label, bool $weekly, string $aria, ?callable $href = null): string
    {
        $n = max(1, count($buckets));
        $max = 0;
        foreach ($buckets as $b) {
            $max = max($max, array_sum($b));
        }
        $top = self::niceMax($max);
        $w = 1000 / $n;
        $gap = $n > 60 ? 0.12 : 0.22;
        $svg = '';
        $i = 0;
        foreach ($buckets as $day => $b) {
            $x = $i * $w;
            $y = 300.0;
            $tip = [];
            foreach ($keys as $k) {
                $v = $b[$k] ?? 0;
                if (!$v) {
                    continue;
                }
                $hgt = 300 * $v / $top;
                $y -= $hgt;
                $svg .= '<rect class="' . self::h($cls($k)) . '" x="' . self::n($x + $w * $gap / 2) . '" y="' . self::n($y) . '" width="' . self::n($w * (1 - $gap)) . '" height="' . self::n(max(0.5, $hgt)) . '"/>';
                $tip[] = $label($k) . ' ' . $v;
            }
            $tot = array_sum($b);
            $when = $weekly ? 'Week of ' . date('d M', strtotime($day)) : date('D d M', strtotime($day));
            $t = $when . ': ' . $tot . ' lead' . ($tot === 1 ? '' : 's') . ($tip ? ' — ' . implode(', ', $tip) : '');
            $hit = '<rect class="hit" x="' . self::n($x) . '" y="0" width="' . self::n($w) . '" height="300" data-tip="' . self::h($t) . '"><title>' . self::h($t) . '</title></rect>';
            $svg .= $href ? '<a href="' . self::h($href($day)) . '" aria-label="' . self::h($t) . '">' . $hit . '</a>' : $hit;
            $i++;
        }
        $grid = '';
        foreach ([0.25, 0.5, 0.75] as $g) {
            $grid .= '<line class="grid-l" x1="0" x2="1000" y1="' . self::n(300 * $g) . '" y2="' . self::n(300 * $g) . '"/>';
        }
        $days = array_keys($buckets);
        $ticks = '';
        $count = count($days);
        $step = max(1, (int) ceil($count / 6));
        for ($j = 0; $j < $count; $j += $step) {
            $ticks .= '<span>' . self::h(date($weekly ? 'd M' : ($count > 31 ? 'd M' : 'D d'), strtotime($days[$j]))) . '</span>';
        }
        $legend = '';
        foreach ($keys as $k) {
            $legend .= '<span><i class="lg ' . self::h($cls($k)) . '"></i>' . self::h($label($k)) . '</span>';
        }
        return '<figure class="chart-st"><div class="chart-y" aria-hidden="true"><span>' . $top . '</span><span>' . self::n($top / 2) . '</span><span>0</span></div>'
            . '<svg class="chart-svg" viewBox="0 0 1000 300" preserveAspectRatio="none" role="img" aria-label="' . self::h($aria) . '">' . $grid . $svg . '</svg>'
            . '<div class="chart-x" aria-hidden="true">' . $ticks . '</div><figcaption class="legend">' . $legend . '</figcaption></figure>';
    }

    /**
     * Horizontal bar list. Rows: ['k','n', ...]. $meta(row) returns extra small text; $href(row) makes rows drill-down links.
     */
    public static function hbars(array $rows, callable $label, ?callable $meta = null, ?callable $href = null, string $valueKey = 'n', string $barCls = 'hb-fg', ?callable $fmt = null): string
    {
        if (!$rows) {
            return '<p class="muted small">Nothing in this period.</p>';
        }
        $top = max(1, ...array_map(static fn ($r) => (int) $r[$valueKey], $rows));
        $out = '<ul class="hbars">';
        foreach ($rows as $r) {
            $pct = 100 * (int) $r[$valueKey] / $top;
            $val = $fmt ? $fmt($r) : number_format((int) $r[$valueKey]);
            $inner = '<div class="hb-l"><span class="hb-k">' . $label($r) . '</span><b>' . self::h($val) . '</b>' . ($meta ? '<small>' . $meta($r) . '</small>' : '') . '</div>'
                . '<svg class="hb" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><rect class="hb-bg" width="100" height="8" rx="4"/><rect class="' . self::h($barCls) . '" width="' . self::n(max(0.8, $pct)) . '" height="8" rx="4"/></svg>';
            $link = $href ? $href($r) : null;
            $out .= '<li>' . ($link ? '<a class="hb-a" href="' . self::h($link) . '">' . $inner . '</a>' : $inner) . '</li>';
        }
        return $out . '</ul>';
    }

    /** Funnel: list of [label, count, cls, href?]; each stage shows % of the first and drop-off from the previous. */
    public static function funnel(array $stages): string
    {
        $first = max(1, (int) ($stages[0][1] ?? 1));
        $prev = null;
        $out = '<ol class="funnel">';
        foreach ($stages as $s) {
            [$label, $v, $cls] = $s;
            $pct = 100 * $v / $first;
            $drop = $prev !== null && $prev > 0 ? round(100 * ($prev - $v) / $prev) : null;
            $body = '<div class="fn-h"><span>' . self::h($label) . '</span><b>' . number_format($v) . '</b><small>' . round($pct) . '%</small></div>'
                . '<svg class="fn-bar" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><rect class="hb-bg" width="100" height="10" rx="3"/><rect class="' . self::h($cls) . '" x="' . self::n((100 - $pct) / 2) . '" width="' . self::n(max(0.8, $pct)) . '" height="10" rx="3"/></svg>'
                . ($drop !== null ? '<span class="fn-drop">▼ ' . $drop . '% drop-off</span>' : '');
            $out .= '<li>' . (!empty($s[3]) ? '<a class="hb-a" href="' . self::h($s[3]) . '">' . $body . '</a>' : $body) . '</li>';
            $prev = $v;
        }
        return $out . '</ol>';
    }

    /** Weekday × hour heatmap. @param array<int,array<int,int>> $m */
    public static function heatmap(array $m): string
    {
        $max = 1;
        foreach ($m as $row) {
            $max = max($max, ...$row);
        }
        $days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        $svg = '';
        $peak = [0, 0, 0];
        foreach ($m as $d => $row) {
            foreach ($row as $h => $v) {
                if ($v > $peak[2]) {
                    $peak = [$d, $h, $v];
                }
                $op = $v ? 0.12 + 0.88 * $v / $max : 0;
                $t = $days[$d] . ' ' . date('g A', mktime($h, 0, 0)) . '–' . date('g A', mktime(($h + 1) % 24, 0, 0)) . ': ' . $v . ' lead' . ($v === 1 ? '' : 's');
                $svg .= '<rect class="' . ($v ? 'hm' : 'hm0') . '" x="' . ($h * 10 + 0.6) . '" y="' . ($d * 10 + 0.6) . '" width="8.8" height="8.8" rx="1.6"'
                    . ($v ? ' fill-opacity="' . self::n($op) . '"' : '') . ' data-tip="' . self::h($t) . '"><title>' . self::h($t) . '</title></rect>';
            }
        }
        $dl = '';
        foreach ($days as $d) {
            $dl .= '<span>' . $d . '</span>';
        }
        $hl = '';
        foreach ([0, 3, 6, 9, 12, 15, 18, 21] as $h) {
            $hl .= '<span>' . date('ga', mktime($h, 0, 0)) . '</span>';
        }
        $peakTxt = $peak[2] ? 'Busiest: ' . $days[$peak[0]] . ' ' . date('g A', mktime($peak[1], 0, 0)) . ' (' . $peak[2] . ')' : '';
        return '<figure class="heat"><div class="heat-d" aria-hidden="true">' . $dl . '</div>'
            . '<svg class="heat-svg" viewBox="0 0 240 70" preserveAspectRatio="none" role="img" aria-label="Leads by weekday and hour. ' . self::h($peakTxt) . '">' . $svg . '</svg>'
            . '<div class="heat-h" aria-hidden="true">' . $hl . '</div><figcaption class="muted small">' . self::h($peakTxt) . ' · times in IST</figcaption></figure>';
    }

    /** Donut with legend. Segments: [label, value, cls]. */
    public static function donut(array $segs, string $center, string $sub, string $aria): string
    {
        $total = array_sum(array_map(static fn ($s) => $s[1], $segs));
        $c = 2 * M_PI * 15.915;
        $off = 25.0;
        $arcs = '';
        $legend = '';
        foreach ($segs as [$label, $v, $cls]) {
            $len = $total ? 100 * $v / $total : 0;
            if ($len > 0) {
                $arcs .= '<circle class="dn ' . self::h($cls) . '" cx="21" cy="21" r="15.915" fill="none" stroke-width="5.5" stroke-dasharray="' . self::n($len) . ' ' . self::n(100 - $len) . '" stroke-dashoffset="' . self::n($off) . '"><title>' . self::h($label . ': ' . $v) . '</title></circle>';
                $off -= $len;
            }
            $legend .= '<li><i class="lg ' . self::h($cls) . '"></i><span>' . self::h($label) . '</span><b>' . number_format($v) . '</b><small>' . ($total ? round(100 * $v / $total) : 0) . '%</small></li>';
        }
        unset($c);
        return '<div class="donut"><svg viewBox="0 0 42 42" role="img" aria-label="' . self::h($aria) . '"><circle class="dn-bg" cx="21" cy="21" r="15.915" fill="none" stroke-width="5.5"/>' . $arcs
            . '<text x="21" y="21" class="dn-c">' . self::h($center) . '</text><text x="21" y="26.5" class="dn-s">' . self::h($sub) . '</text></svg><ul class="dn-legend">' . $legend . '</ul></div>';
    }

    /** Tiny trend line for KPI cards. @param list<int|float> $vals */
    public static function spark(array $vals, string $cls = 'sp'): string
    {
        $n = count($vals);
        if ($n < 2) {
            return '';
        }
        $max = max(1, ...$vals);
        $pts = [];
        foreach (array_values($vals) as $i => $v) {
            $pts[] = self::n(100 * $i / ($n - 1)) . ',' . self::n(28 - 26 * $v / $max);
        }
        return '<svg class="spark ' . self::h($cls) . '" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><polyline points="' . implode(' ', $pts) . '" fill="none" vector-effect="non-scaling-stroke"/></svg>';
    }
}
