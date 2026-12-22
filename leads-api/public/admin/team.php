<?php
declare(strict_types=1);

require __DIR__ . '/_init.php';

use Leads\Auth;
use Leads\Charts;
use Leads\Insights;
use Leads\Leads;
use Leads\View;

$me = Auth::require();
$f = Leads::filters($_GET);
$f['view'] = '';
$f['assigned'] = '';
/* the leaderboard compares people, so it always covers the whole team */
$f['scope'] = 'all';
$ins = new Insights($f, $me, '30d');
$staff = $ins->staff();
$opts = Insights::options();
$people = array_values(array_filter($staff, static fn ($s) => $s['uid'] !== 0));
$unassigned = array_values(array_filter($staff, static fn ($s) => $s['uid'] === 0))[0] ?? null;
$keep = array_intersect_key($f, array_flip(['range', 'from', 'to', 'form', 'channel']));
if ($keep['range'] === '' && $keep['from'] === '' && $keep['to'] === '') {
    $keep['range'] = '30d';
}
$medals = ['🥇', '🥈', '🥉'];
$rangeTxt = View::dt($ins->from . ' 00:00:00', 'd M') . ' – ' . View::dt($ins->to . ' 00:00:00', 'd M Y');

View::head('Team', $me, 'team', 'pg-team');
?>
<div class="page-h">
  <div><h1>Team</h1><p class="muted">Staff leaderboard · <?= View::h($rangeTxt) ?> · sales leads by date received · response time counted 6 AM–10 PM IST</p></div>
</div>
<?php View::flash(); ?>
<?php /* scope is fixed to the whole team here, so hide the staff scope toggle chip */
View::filterBar('team.php', $f, $opts, array_merge($me, ['role' => 'admin']), '30d', ['range', 'form', 'channel']); ?>

<?php if (!$people): ?>
  <div class="card"><?= View::empty('Nobody has leads assigned yet', 'Assign leads from the list or a lead page to see response times and conversions per person.', 'users') ?></div>
<?php else: ?>
<section class="card">
  <div class="card-h"><h2><?= View::icon('trophy') ?> Leaderboard</h2><span class="muted small">ranked by bookings</span></div>
  <div class="tbl-wrap"><table class="tbl tbl-num">
    <thead><tr><th>#</th><th>Person</th><th>Assigned</th><th>Contacted</th><th>Booked</th><th>Conversion</th><th>Median response</th><th>Within SLA</th><th>Booked value</th><th>Open</th><th>Overdue</th></tr></thead>
    <tbody>
    <?php foreach ($people as $i => $s): ?>
      <tr<?= !$s['active'] ? ' class="is-off"' : '' ?>>
        <td data-label="Rank"><b><?= $medals[$i] ?? ($i + 1) ?></b></td>
        <td data-label="Person"><a class="who-l" href="index.php<?= View::h(View::query($keep + ['assigned' => (string) $s['uid'], 'scope' => 'all'])) ?>"><?= View::avatar($s['name'], 'av-sm') ?> <?= View::h($s['name']) ?></a><?= $s['role'] === 'admin' ? ' <span class="tag">admin</span>' : '' ?></td>
        <td data-label="Assigned"><?= $s['assigned'] ?></td>
        <td data-label="Contacted"><?= $s['contacted'] ?> <small class="muted"><?= $s['assigned'] ? round(100 * $s['contacted'] / $s['assigned']) . '%' : '' ?></small></td>
        <td data-label="Booked"><b><?= $s['booked'] ?></b></td>
        <td data-label="Conversion"><?= View::pct($s['conversion'], 1) ?></td>
        <td data-label="Median response"><?= View::h(Leads::duration($s['median'])) ?></td>
        <td data-label="Within SLA"><?= View::pct($s['fast']) ?></td>
        <td data-label="Booked value"><?= View::h(Leads::rupees($s['value'], true)) ?></td>
        <td data-label="Open"><a href="index.php<?= View::h(View::query(['assigned' => (string) $s['uid'], 'status' => 'open', 'scope' => 'all'])) ?>"><?= $s['open'] ?></a></td>
        <td data-label="Overdue"><?= $s['overdue'] ? '<a class="due" href="followups.php?scope=all">' . $s['overdue'] . '</a>' : '0' ?></td>
      </tr>
    <?php endforeach; ?>
    </tbody>
  </table></div>
  <?php if ($unassigned && $unassigned['assigned']): ?><p class="mt small"><a href="index.php<?= View::h(View::query($keep + ['assigned' => 'none', 'scope' => 'all'])) ?>"><?= $unassigned['assigned'] ?> leads in this period are unassigned (<?= $unassigned['open'] ?> still open) →</a></p><?php endif; ?>
</section>

<div class="grid g-2">
  <section class="card">
    <div class="card-h"><h2>Bookings by person</h2></div>
    <?= Charts::hbars($people, static fn ($r) => View::h($r['name']), static fn ($r) => View::pct($r['conversion']) . ' conv.', null, 'booked') ?>
  </section>
  <section class="card">
    <div class="card-h"><h2>Median first response</h2><span class="muted small">lower is better · SLA <?= Leads::SLA_MINUTES ?> min</span></div>
    <?php $resp = array_values(array_filter($people, static fn ($r) => $r['median'] !== null));
    usort($resp, static fn ($a, $b) => $a['median'] <=> $b['median']); ?>
    <?= Charts::hbars(array_map(static fn ($r) => $r + ['m' => (int) round($r['median'])], $resp), static fn ($r) => View::h($r['name']), static fn ($r) => View::pct($r['fast']) . ' within SLA', null, 'm', 'hb-fg hb-alt', static fn ($r) => Leads::duration($r['median'])) ?>
  </section>
</div>

<div class="team-grid">
  <?php foreach ($people as $i => $s): ?>
  <section class="card tm">
    <div class="tm-h"><?= View::avatar($s['name']) ?><div><b><?= View::h($s['name']) ?></b><small><?= $s['assigned'] ?> assigned · <?= View::h(Leads::rupees($s['value'], true)) ?> booked</small></div><?php if (isset($medals[$i])): ?><span class="medal" aria-label="Rank <?= $i + 1 ?>"><?= $medals[$i] ?></span><?php endif; ?></div>
    <div class="tm-n"><div><b><?= $s['booked'] ?></b><span>booked</span></div><div><b><?= View::pct($s['conversion']) ?></b><span>conversion</span></div><div><b><?= View::h(Leads::duration($s['median'])) ?></b><span>median reply</span></div></div>
    <div class="tm-n"><div><b><?= $s['open'] ?></b><span>open now</span></div><div><b class="<?= $s['overdue'] ? 'due' : '' ?>"><?= $s['overdue'] ?></b><span>overdue</span></div><div><b><?= $s['junk'] ?></b><span>junk</span></div></div>
    <a class="btn btn-ghost btn-sm" href="index.php<?= View::h(View::query(['assigned' => (string) $s['uid'], 'status' => 'open', 'scope' => 'all'])) ?>">Open leads →</a>
  </section>
  <?php endforeach; ?>
</div>
<?php endif; ?>
<?php View::foot($me); ?>
