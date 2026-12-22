<?php
declare(strict_types=1);

require __DIR__ . '/_init.php';

use Leads\Auth;
use Leads\Leads;
use Leads\View;

$me = Auth::require();
$s = Leads::stats(30);
$max = max(1, ...array_values($s['perDay']));
$n = count($s['perDay']);
$bw = 100 / $n;

$bars = static function (array $rows, string $labelKey, ?array $labels = null): void {
    $top = max(1, ...array_map(static fn ($r) => (int) $r['n'], $rows ?: [['n' => 1]]));
    if (!$rows) {
        echo '<p class="muted">No leads in this period.</p>';
        return;
    }
    echo '<ul class="hbars">';
    foreach ($rows as $r) {
        $label = $labels[$r[$labelKey]] ?? $r[$labelKey];
        $pct = round(100 * (int) $r['n'] / $top, 1);
        $conv = isset($r['booked']) && (int) $r['n'] > 0 ? round(100 * (int) $r['booked'] / (int) $r['n']) . '% booked' : '';
        echo '<li><div class="hb-l"><span>' . View::h($label) . '</span><b>' . (int) $r['n'] . '</b>' . ($conv ? '<small>' . $conv . '</small>' : '') . '</div>'
            . '<svg class="hb" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><rect class="hb-bg" width="100" height="6" rx="3"/><rect class="hb-fg" width="' . $pct . '" height="6" rx="3"/></svg></li>';
    }
    echo '</ul>';
};

View::head('Stats', $me, 'stats');
?>
<div class="page-h"><div><h1>Stats</h1><p class="muted">Last 30 days · <?= View::dt(array_key_first($s['perDay']) . ' 00:00:00', 'd M') ?> – <?= View::dt(array_key_last($s['perDay']) . ' 00:00:00', 'd M Y') ?></p></div></div>

<div class="kpis">
  <div class="kpi"><b><?= $s['total'] ?></b><span>Leads</span></div>
  <div class="kpi"><b><?= $s['booked'] ?></b><span>Booked</span></div>
  <div class="kpi"><b><?= $s['conversion'] ?>%</b><span>Conversion to Booked <small>(excl. junk)</small></span></div>
  <a class="kpi<?= $s['overdue'] ? ' warn' : '' ?>" href="index.php?due=1"><b><?= $s['overdue'] ?></b><span>Overdue follow-ups</span></a>
</div>

<section class="card">
  <h2>Leads per day</h2>
  <figure class="chart">
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label="Leads per day, last 30 days, peak <?= $max ?>">
      <line class="grid-l" x1="0" y1="20" x2="100" y2="20"/><line class="grid-l" x1="0" y1="39.8" x2="100" y2="39.8"/>
      <?php $i = 0; foreach ($s['perDay'] as $day => $count): $h = $count ? max(1.2, 38 * $count / $max) : 0.4; ?>
        <rect class="bar<?= $count ? '' : ' zero' ?>" x="<?= round($i * $bw + $bw * 0.15, 3) ?>" y="<?= round(40 - $h, 3) ?>" width="<?= round($bw * 0.7, 3) ?>" height="<?= round($h, 3) ?>"><title><?= View::h(date('D d M', strtotime($day))) ?>: <?= $count ?></title></rect>
      <?php $i++; endforeach; ?>
    </svg>
    <figcaption class="chart-x"><span><?= View::h(date('d M', strtotime(array_key_first($s['perDay'])))) ?></span><span>peak <?= $max ?>/day</span><span>Today</span></figcaption>
  </figure>
</section>

<div class="grid2">
  <section class="card"><h2>By form</h2><?php $bars($s['byForm'], 'k', Leads::FORMS); ?></section>
  <section class="card"><h2>By source (utm_source)</h2><?php $bars($s['bySource'], 'k'); ?></section>
</div>
<section class="card"><h2>By status</h2><?php $bars($s['byStatus'], 'k'); ?></section>
<?php View::foot($me); ?>
