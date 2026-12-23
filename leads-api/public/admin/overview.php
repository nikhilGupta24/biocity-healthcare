<?php
declare(strict_types=1);

require __DIR__ . '/_init.php';

use Leads\Auth;
use Leads\Charts;
use Leads\Insights;
use Leads\Leads;
use Leads\View;

$me = Auth::require();
$t0 = microtime(true);
$f = Leads::filters($_GET);
$f['view'] = '';
$stack = in_array($_GET['stack'] ?? '', ['form', 'channel'], true) ? $_GET['stack'] : 'status';
$ins = new Insights($f, $me, '30d');
$k = $ins->kpis();
$cur = $k['cur'];
$prev = $k['prev'];
$trend = $ins->trend($stack);
$speed = $ins->speedBuckets();
$sla = $ins->slaBreaches(10);
$heat = $ins->heatmap();
$forms = $ins->byForm();
$cities = $ins->byCity(10);
$pages = $ins->byPage(8);
$devices = $ins->byDevice();
$ch = $ins->channels(12);
$pk = $ins->packages(10);
$dup = $ins->duplicates(6);
$staff = $ins->staff();
$lost = $ins->lostReasons();
$opts = Insights::options();

/* drill-down links keep the current window + filters */
$keep = array_intersect_key($f, array_flip(['range', 'from', 'to', 'form', 'channel', 'utm', 'campaign', 'city', 'device', 'assigned', 'status', 'scope', 'q']));
if ($keep['range'] === '' && $keep['from'] === '' && $keep['to'] === '') {
    $keep['range'] = '30d';
}
$drill = static fn (array $extra = []): string => 'index.php' . View::query(array_merge($keep, $extra));
$self = static fn (array $extra = []): string => 'overview.php' . View::query(array_merge($f, ['stack' => $stack === 'status' ? '' : $stack], $extra));

$rangeTxt = View::dt($ins->from . ' 00:00:00', 'd M') . ' – ' . View::dt($ins->to . ' 00:00:00', 'd M Y');
$prevTxt = '';
if ($prev !== null) {
    $pf = date('Y-m-d', strtotime($ins->from . ' -' . $ins->days . ' days'));
    $pt = date('Y-m-d', strtotime($ins->from . ' -1 day'));
    $prevTxt = 'vs ' . date('d M', strtotime($pf)) . ' – ' . date('d M', strtotime($pt));
}
$perDay = array_map(static fn ($b) => array_sum($b), $trend['buckets']);
$bookedPerDay = array_map(static fn ($b) => $b['Booked'] ?? 0, $stack === 'status' ? $trend['buckets'] : []);
$maxSpeed = max(1, array_sum($speed));
$withinSla = array_sum(array_slice($speed, 0, 2));

$kpi = static function (string $label, string $value, string $delta, string $href, string $sub = '', string $cls = '', string $spark = ''): string {
    return '<a class="kpi ' . $cls . '" href="' . View::h($href) . '"><span class="kpi-l">' . View::h($label) . '</span><b class="kpi-v">' . $value . '</b>'
        . '<span class="kpi-f">' . $delta . ($sub !== '' ? '<small>' . $sub . '</small>' : '') . '</span>' . $spark . '</a>';
};
$num = static fn (string $key) => $prev[$key] ?? null;
$stCls = static fn (string $s): string => 's-' . View::statusKey($s);
$chCls = static fn (string $c): string => 'c' . (array_search($c, array_keys(Leads::CHANNELS), true) ?: 0);
$fmCls = static fn (string $c): string => 'c' . (array_search($c, array_keys(Leads::FORMS), true) ?: 0);
$rate = static fn (int $a, int $b): string => $b > 0 ? round(100 * $a / $b) . '%' : '—';

View::head('Overview', $me, 'overview', 'pg-overview');
?>
<div class="page-h">
  <div><h1>Overview</h1><p class="muted"><?= View::h($rangeTxt) ?><?= $prevTxt ? ' · <span class="small">' . View::h($prevTxt) . '</span>' : '' ?><?= $me['role'] !== 'admin' && $f['scope'] !== 'all' && !Leads::strictScope() ? ' · your leads + unassigned' : '' ?></p></div>
  <div class="h-acts">
    <a class="btn btn-ghost btn-sm" href="<?= View::h($drill()) ?>"><?= View::icon('list') ?>Open these leads</a>
  </div>
</div>
<?php View::flash(); ?>
<?php View::filterBar('overview.php', $f, $opts, $me, '30d', ['range', 'status', 'assigned', 'form', 'channel', 'utm', 'campaign', 'city', 'device'], []); ?>

<section class="kpis kpis-9" aria-label="Key numbers">
  <?= $kpi('Total leads', number_format($cur['total']), View::delta($cur['total'], $num('total')), $drill(), $cur['news'] ? number_format($cur['news']) . ' newsletter' : '', '', Charts::spark(array_values($perDay))) ?>
  <?= $kpi('New · not contacted', number_format($cur['new_open']), View::delta($cur['new_open'], $num('new_open'), 'pct', false), $drill(['status' => 'New']), $sla['count'] ? '<span class="due">' . $sla['count'] . ' past SLA</span>' : 'all within SLA', $cur['new_open'] ? 'kpi-new' : '') ?>
  <?= $kpi('Contacted', number_format($cur['contacted']), View::delta($cur['contact_rate'], $prev['contact_rate'] ?? null, 'pp'), $drill(['status' => 'Contacted']), View::pct($cur['contact_rate']) . ' contact rate') ?>
  <?= $kpi('Booked', number_format($cur['booked']), View::delta($cur['booked'], $num('booked')), $drill(['status' => 'Booked']), '', 'kpi-good', $bookedPerDay ? Charts::spark(array_values($bookedPerDay), 'sp sp-g') : '') ?>
  <?= $kpi('Conversion', View::pct($cur['conversion'], 1), View::delta($cur['conversion'], $prev['conversion'] ?? null, 'pp'), $drill(['status' => 'Booked']), 'booked ÷ sales leads excl. junk') ?>
  <?= $kpi('Median first response', View::h(Leads::duration($cur['median_response'])), View::delta($cur['median_response'], $prev['median_response'] ?? null, 'pct', false), 'team.php' . View::query(array_intersect_key($keep, array_flip(['range', 'from', 'to']))), 'business hours, 6 AM–10 PM') ?>
  <?= $kpi('Overdue follow-ups', number_format($k['overdue']), '<span class="dl dl-flat">right now</span>', 'followups.php', '', $k['overdue'] ? 'kpi-bad' : '') ?>
  <?= $kpi('Open pipeline', View::h(Leads::rupees($cur['pipeline'], true)), View::delta($cur['pipeline'], $num('pipeline')), $drill(['status' => 'open']), 'est. value, open leads') ?>
  <?= $kpi('Booked value', View::h(Leads::rupees($cur['booked_value'], true)), View::delta($cur['booked_value'], $num('booked_value')), $drill(['status' => 'Booked']), 'est., at catalogue prices', 'kpi-good') ?>
</section>

<?php if ($cur['total'] === 0): ?>
  <div class="card"><?= View::empty('No leads in this period', 'Widen the date range or clear filters. New website enquiries appear here within seconds.', 'inbox', '<a class="btn btn-ghost btn-sm" href="overview.php?range=all">Show all time</a>') ?></div>
<?php else: ?>

<section class="card">
  <div class="card-h">
    <h2>Leads per <?= $trend['weekly'] ? 'week' : 'day' ?></h2>
    <div class="seg seg-sm" role="group" aria-label="Stack by">
      <?php foreach (['status' => 'Status', 'form' => 'Form', 'channel' => 'Channel'] as $sk => $sl): ?>
        <a href="<?= View::h($self(['stack' => $sk === 'status' ? '' : $sk])) ?>"<?= $stack === $sk ? ' class="on" aria-current="true"' : '' ?>><?= $sl ?></a>
      <?php endforeach; ?>
    </div>
  </div>
  <?= Charts::stacked($trend['buckets'], $trend['keys'],
      $stack === 'status' ? $stCls : ($stack === 'form' ? $fmCls : $chCls),
      $stack === 'status' ? static fn ($s) => $s : ($stack === 'form' ? static fn ($s) => Leads::FORMS[$s] ?? $s : static fn ($s) => Leads::CHANNELS[$s] ?? $s),
      $trend['weekly'], 'Leads per ' . ($trend['weekly'] ? 'week' : 'day') . ', stacked by ' . $stack,
      $trend['weekly'] ? null : static fn ($d) => $drill(['range' => '', 'from' => $d, 'to' => $d])) ?>
</section>

<div class="grid g-2">
  <section class="card">
    <div class="card-h"><h2>Conversion funnel</h2><span class="muted small">sales leads (excl. newsletters)</span></div>
    <?= Charts::funnel([
        ['Sales leads', $cur['sales'], 'f-all', $drill()],
        ['Contact attempted', $cur['attempted'], 'f-con'],
        ['Reached (Contacted + Booked)', $cur['contacted'], 'f-con2', $drill(['status' => 'Contacted'])],
        ['Booked', $cur['booked'], 'f-bkd', $drill(['status' => 'Booked'])],
    ]) ?>
    <div class="fn-side">
      <a href="<?= View::h($drill(['status' => 'New'])) ?>"><?= View::statusBadge('New') ?> <b><?= $cur['new_open'] ?></b> still new</a>
      <a href="<?= View::h($drill(['status' => 'Not reachable'])) ?>"><?= View::statusBadge('Not reachable') ?> <b><?= $cur['nr'] ?></b></a>
      <a href="<?= View::h($drill(['status' => 'Junk'])) ?>"><?= View::statusBadge('Junk') ?> <b><?= $cur['junk'] ?></b></a>
    </div>
  </section>

  <section class="card">
    <div class="card-h"><h2>Speed to lead</h2><span class="muted small">first contact, business minutes</span></div>
    <div class="speed">
      <?php $sc = ['≤ 5 min' => 'sp-1', '≤ 30 min' => 'sp-2', '≤ 2 h' => 'sp-3', '> 2 h' => 'sp-4'];
      foreach ($speed as $label => $v): $pct = 100 * $v / $maxSpeed; ?>
        <div class="speed-c">
          <svg viewBox="0 0 20 100" preserveAspectRatio="none" aria-hidden="true"><rect class="hb-bg" width="20" height="100" rx="3"/><rect class="<?= $sc[$label] ?>" y="<?= round(100 - $pct, 2) ?>" width="20" height="<?= round(max(0.8, $pct), 2) ?>" rx="3"/></svg>
          <b><?= $v ?></b><span><?= View::h($label) ?></span><small><?= round($pct) ?>%</small>
        </div>
      <?php endforeach; ?>
    </div>
    <p class="speed-sum"><b><?= array_sum($speed) ? round(100 * $withinSla / array_sum($speed)) : 0 ?>%</b> contacted within the <?= Leads::SLA_MINUTES ?>-minute SLA · median <b><?= View::h(Leads::duration($cur['median_response'])) ?></b><?= $prev ? ' (was ' . View::h(Leads::duration($prev['median_response'])) . ')' : '' ?></p>
  </section>
</div>

<section class="card<?= $sla['count'] ? ' card-alert' : '' ?>">
  <div class="card-h"><h2><?= View::icon('alert') ?> SLA breaches <span class="cnt<?= $sla['count'] ? ' cnt-bad' : '' ?>"><?= $sla['count'] ?></span></h2><span class="muted small">uncontacted &gt; <?= Leads::SLA_MINUTES ?> min (clock runs 6 AM–10 PM IST) · newest first</span></div>
  <?php if (!$sla['rows']): ?>
    <?= View::empty('Every new lead is within the SLA', 'Nice work — nobody has been waiting longer than ' . Leads::SLA_MINUTES . ' minutes.', 'check') ?>
  <?php else: ?>
  <div class="tbl-wrap"><table class="tbl tbl-tight">
    <thead><tr><th>Lead</th><th>Waiting</th><th>Form</th><th>Interest</th><th>Assignee</th><th><span class="sr">Contact</span></th></tr></thead>
    <tbody>
    <?php foreach ($sla['rows'] as $r): ?>
      <tr>
        <td data-label="Lead"><a class="who-l" href="lead.php?id=<?= (int) $r['id'] ?>"><b><?= View::h($r['name'] ?: '—') ?></b></a><span class="muted small">#<?= (int) $r['id'] ?> · <?= View::h($r['city'] ?? '') ?></span></td>
        <td data-label="Waiting"><span class="sla sla-bad"><?= View::icon('clock') ?><span><?= View::h(Leads::duration($r['waiting'])) ?></span></span><span class="muted small"><?= View::dt($r['created_at'], 'd M, g:i A') ?></span></td>
        <td data-label="Form"><span class="tag"><?= View::h(Leads::FORMS[$r['source_form']] ?? $r['source_form']) ?></span></td>
        <td data-label="Interest"><span class="ell"><?= View::h($r['package'] ? preg_replace('/\s*—\s*₹.*$/u', '', $r['package']) : '—') ?></span></td>
        <td data-label="Assignee"><?= View::avatar($r['assignee_name']) ?></td>
        <td data-label="Contact" class="acts"><?= View::contactButtons($r) ?></td>
      </tr>
    <?php endforeach; ?>
    </tbody>
  </table></div>
  <?php if ($sla['count'] > count($sla['rows'])): ?><p class="mt small"><a href="<?= View::h('index.php' . View::query(['status' => 'New', 'sort' => 'created', 'dir' => 'asc', 'scope' => $f['scope']])) ?>">See all <?= $sla['count'] ?> waiting leads →</a></p><?php endif; ?>
  <?php endif; ?>
</section>

<div class="grid g-2">
  <section class="card">
    <div class="card-h"><h2>When leads arrive</h2><span class="muted small">weekday × hour</span></div>
    <?= Charts::heatmap($heat) ?>
  </section>
  <section class="card">
    <div class="card-h"><h2>Devices &amp; consent</h2></div>
    <?php $devSeg = [];
    foreach ($devices as $d) {
        $devSeg[] = [ucfirst((string) $d['k']), $d['n'], ['mobile' => 'c0', 'desktop' => 'c1', 'tablet' => 'c3'][$d['k']] ?? 'c7'];
    }
    $mob = 0;
    foreach ($devices as $d) {
        if ($d['k'] === 'mobile') {
            $mob = $d['n'];
        }
    } ?>
    <?= Charts::donut($devSeg, $cur['total'] ? round(100 * $mob / $cur['total']) . '%' : '—', 'mobile', 'Leads by device') ?>
    <div class="mini-stats">
      <a href="<?= View::h($drill(['form' => 'newsletter_home'])) ?>"><b><?= number_format($cur['news']) ?></b><span>newsletter sign-ups</span></a>
      <div><b><?= View::pct($cur['marketing_rate']) ?></b><span>gave marketing consent</span></div>
      <div><b><?= number_format($cur['resubmits']) ?></b><span>leads re-submitted a form</span></div>
    </div>
  </section>
</div>

<div class="grid g-2">
  <section class="card">
    <div class="card-h"><h2>Top packages &amp; tests</h2><span class="muted small">requested · booked · est. value</span></div>
    <?php if (!$pk): ?><?= View::empty('No package requests', 'Booking and cart leads list their package here.', 'inbox') ?><?php else: ?>
    <div class="tbl-wrap"><table class="tbl tbl-tight tbl-num">
      <thead><tr><th>Package / test</th><th>Requests</th><th>Booked</th><th>Est. value</th></tr></thead>
      <tbody><?php foreach ($pk as $p): ?>
        <tr><td data-label="Package"><a class="ell" href="<?= View::h($drill(['q' => mb_substr($p['k'], 0, 60)])) ?>"><?= View::h($p['k']) ?></a><?= $p['type'] === 'test' ? ' <span class="tag">test</span>' : '' ?></td>
          <td data-label="Requests"><?= $p['n'] ?></td><td data-label="Booked"><?= $p['booked'] ?> <small class="muted"><?= $rate($p['booked'], $p['n']) ?></small></td>
          <td data-label="Est. value"><?= View::h(Leads::rupees($p['value'], true)) ?><small class="muted"> · <?= View::h(Leads::rupees($p['booked_value'], true)) ?> booked</small></td></tr>
      <?php endforeach; ?></tbody>
    </table></div>
    <?php endif; ?>
  </section>
  <section class="card">
    <div class="card-h"><h2>By form</h2><span class="muted small">leads · booking rate</span></div>
    <?= Charts::hbars($forms, static fn ($r) => View::h(Leads::FORMS[$r['k']] ?? $r['k']),
        static fn ($r) => Leads::isNewsletter((string) $r['k']) ? 'newsletter' : $rate($r['booked'], $r['n']) . ' booked',
        static fn ($r) => $drill(['form' => $r['k']])) ?>
  </section>
</div>

<section class="card">
  <div class="card-h"><h2>Channels</h2><span class="muted small">where leads come from and how well they convert</span></div>
  <div class="tbl-wrap"><table class="tbl tbl-tight tbl-num">
    <thead><tr><th>Channel</th><th>Leads</th><th>Share</th><th>Contact rate</th><th>Booking rate</th><th>Junk</th><th>Booked value</th></tr></thead>
    <tbody><?php foreach ($ch['channels'] as $c): ?>
      <tr><td data-label="Channel"><a href="<?= View::h($drill(['channel' => $c['k']])) ?>"><i class="lg <?= $chCls($c['k']) ?>"></i><?= View::h(Leads::CHANNELS[$c['k']] ?? $c['k']) ?></a></td>
        <td data-label="Leads"><?= $c['n'] ?></td>
        <td data-label="Share"><span class="meter"><svg viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><rect class="hb-bg" width="100" height="6" rx="3"/><rect class="<?= $chCls($c['k']) ?>" width="<?= round(max(1, 100 * $c['n'] / max(1, $cur['total'])), 1) ?>" height="6" rx="3"/></svg><?= $rate($c['n'], $cur['total']) ?></span></td>
        <td data-label="Contact rate"><?= $rate($c['contacted'], $c['sales']) ?></td>
        <td data-label="Booking rate"><b><?= $rate($c['booked'], $c['sales'] - $c['junk']) ?></b></td>
        <td data-label="Junk"><?= $rate($c['junk'], $c['sales']) ?></td>
        <td data-label="Booked value"><?= View::h(Leads::rupees($c['value'], true)) ?></td></tr>
    <?php endforeach; ?></tbody>
  </table></div>
  <details class="sub-d">
    <summary>Source / medium / campaign detail</summary>
    <div class="tbl-wrap"><table class="tbl tbl-tight tbl-num">
      <thead><tr><th>utm_source</th><th>utm_medium</th><th>utm_campaign</th><th>Leads</th><th>Contact rate</th><th>Booking rate</th><th>Booked value</th></tr></thead>
      <tbody><?php foreach ($ch['campaigns'] as $c): ?>
        <tr><td data-label="Source"><?= $c['src'] !== '' ? '<a href="' . View::h($drill(['utm' => $c['src']])) . '">' . View::h($c['src']) . '</a>' : '<span class="muted">(none)</span>' ?></td>
          <td data-label="Medium"><?= View::h($c['med'] ?: '—') ?></td>
          <td data-label="Campaign"><?= $c['camp'] !== '' ? '<a href="' . View::h($drill(['campaign' => $c['camp']])) . '">' . View::h($c['camp']) . '</a>' : '—' ?></td>
          <td data-label="Leads"><?= $c['n'] ?></td><td data-label="Contact rate"><?= $rate($c['contacted'], $c['sales']) ?></td>
          <td data-label="Booking rate"><?= $rate($c['booked'], $c['sales'] - $c['junk']) ?></td><td data-label="Booked value"><?= View::h(Leads::rupees($c['value'], true)) ?></td></tr>
      <?php endforeach; ?></tbody>
    </table></div>
  </details>
</section>

<div class="grid g-2">
  <section class="card">
    <div class="card-h"><h2>Cities</h2><span class="muted small">top 10 · sales leads</span></div>
    <?php $cityTotal = max(1, array_sum(array_column($cities, 'n'))); ?>
    <div class="mapbar" role="img" aria-label="Share of leads by city">
      <svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><?php $x = 0.0; foreach ($cities as $i => $c): $w = 100 * $c['n'] / $cityTotal; ?><rect class="<?= !empty($c['other']) ? 'c7' : 'c' . ($i % 7) ?>" x="<?= round($x, 3) ?>" width="<?= round(max(0.2, $w - 0.3), 3) ?>" height="10" data-tip="<?= View::h($c['k'] . ': ' . $c['n'] . ' (' . round($w) . '%)') ?>"><title><?= View::h($c['k'] . ': ' . $c['n']) ?></title></rect><?php $x += $w; endforeach; ?></svg>
    </div>
    <?= Charts::hbars($cities, static fn ($r) => View::h($r['k']), static fn ($r) => $rate($r['booked'], $r['n']) . ' booked',
        static fn ($r) => !empty($r['other']) || $r['k'] === '(not given)' ? null : $drill(['city' => $r['k']])) ?>
  </section>
  <section class="card">
    <div class="card-h"><h2>Landing pages</h2><span class="muted small">page the form was sent from</span></div>
    <?= Charts::hbars($pages, static fn ($r) => '<code>' . View::h($r['k']) . '</code>', static fn ($r) => $rate($r['booked'], $r['n']) . ' booked', null, 'n', 'hb-fg hb-alt') ?>
  </section>
</div>

<div class="grid g-3">
  <section class="card">
    <div class="card-h"><h2>Staff leaderboard</h2><a class="small" href="<?= View::h('team.php' . View::query(array_intersect_key($keep, array_flip(['range', 'from', 'to'])))) ?>">Details →</a></div>
    <?php $board = array_values(array_filter($staff, static fn ($s) => $s['uid'] !== 0)); ?>
    <?php if (!$board): ?><?= View::empty('Nobody assigned yet', 'Assign leads to see response times and conversions per person.', 'users') ?><?php else: ?>
    <ol class="board">
      <?php foreach (array_slice($board, 0, 6) as $i => $s): ?>
        <li><span class="rank"><?= $i + 1 ?></span><?= View::avatar($s['name']) ?><span class="b-n"><b><?= View::h($s['name']) ?></b><small><?= $s['assigned'] ?> assigned · median <?= View::h(Leads::duration($s['median'])) ?></small></span>
          <span class="b-v"><b><?= $s['booked'] ?></b><small><?= View::pct($s['conversion']) ?></small></span></li>
      <?php endforeach; ?>
    </ol>
    <?php endif; ?>
  </section>
  <section class="card">
    <div class="card-h"><h2>Lost reasons</h2><span class="muted small">Not reachable + Junk</span></div>
    <?= Charts::hbars($lost, static fn ($r) => View::h($r['k']), null, null, 'n', 'hb-fg hb-bad') ?>
  </section>
  <section class="card">
    <div class="card-h"><h2>Repeat submitters</h2><span class="muted small">same phone, 2+ leads</span></div>
    <p class="mini-line"><b><?= $dup['people'] ?></b> people sent <b><?= $dup['leads'] ?></b> leads</p>
    <?php if ($dup['rows']): ?>
    <ul class="dups">
      <?php foreach ($dup['rows'] as $d): ?>
        <li><a href="<?= View::h('index.php' . View::query(['q' => $d['phone'], 'scope' => $f['scope']])) ?>"><b><?= View::h($d['name'] ?: $d['phone']) ?></b><small><?= (int) $d['n'] ?> leads · <?= View::h(implode(', ', array_map(static fn ($x) => Leads::FORMS[$x] ?? $x, explode(',', (string) $d['forms'])))) ?></small></a><?= (int) $d['booked'] ? '<span class="tag tag-s">booked</span>' : '' ?></li>
      <?php endforeach; ?>
    </ul>
    <?php else: ?><p class="muted small">No repeat submitters in this period.</p><?php endif; ?>
  </section>
</div>
<?php endif; ?>
<p class="muted small foot-note">Rendered in <?= round(1000 * (microtime(true) - $t0)) ?> ms · all times Asia/Kolkata · values are estimates from the prices shown to the visitor.</p>
<?php View::foot($me); ?>
