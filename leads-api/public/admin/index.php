<?php
declare(strict_types=1);

require __DIR__ . '/_init.php';

use Leads\Auth;
use Leads\Db;
use Leads\Insights;
use Leads\Leads;
use Leads\View;

$me = Auth::require();
$f = Leads::filters($_GET);
$page = max(1, (int) ($_GET['p'] ?? 1));
$per = in_array((int) ($_GET['per'] ?? 0), [25, 50, 100], true) ? (int) $_GET['per'] : 50;
[$rows, $total] = Leads::search($f, $me, $page, $per);
$pages = max(1, (int) ceil($total / $per));
$opts = Insights::options();
$now = Db::now();

/* saved-view counts in one pass (role scope applied) */
$vp = [];
$scope = Leads::scopeSql($f, $me, $vp);
$vc = Db::one("SELECT
        SUM(CASE WHEN l.assigned_to = ? AND l.status IN ('New', 'Contacted', 'Not reachable') THEN 1 ELSE 0 END) AS mine,
        SUM(CASE WHEN l.status = 'New' AND l.assigned_to IS NULL THEN 1 ELSE 0 END) AS new_unassigned,
        SUM(CASE WHEN l.follow_up_at IS NOT NULL AND l.follow_up_at <= ? AND l.status NOT IN ('Booked', 'Junk') THEN 1 ELSE 0 END) AS overdue,
        SUM(CASE WHEN l.status = 'Booked' AND l.booked_at >= ? THEN 1 ELSE 0 END) AS booked_week,
        SUM(CASE WHEN l.status = 'Junk' THEN 1 ELSE 0 END) AS junk
    FROM leads l" . ($scope ? " WHERE $scope" : ''), array_merge([(int) $me['id'], $now, date('Y-m-d', strtotime('monday this week')) . ' 00:00:00'], $vp)) ?? [];

$qs = array_merge($f, ['per' => $per === 50 ? '' : $per]);
$self = 'index.php' . View::query($qs + ['p' => $page > 1 ? $page : '']);
$active = array_filter(array_diff_key($f, array_flip(['sort', 'dir', 'scope'])), static fn ($v) => $v !== '');
$isAdmin = $me['role'] === 'admin';

View::head('Leads', $me, 'leads', 'pg-leads');
?>
<div class="page-h">
  <div><h1>Leads</h1><p class="muted"><?= number_format($total) ?> <?= $total === 1 ? 'lead' : 'leads' ?><?= $active ? ' match' : ' in total' ?><?= $f['view'] ? ' · ' . View::h(Leads::VIEWS[$f['view']]) : '' ?></p></div>
  <div class="h-acts">
    <a class="btn btn-ghost btn-sm" href="pipeline.php<?= View::h(View::query(array_diff_key($f, array_flip(['sort', 'dir', 'view', 'status'])))) ?>"><?= View::icon('kanban') ?>Pipeline view</a>
    <?php if ($isAdmin): ?>
    <form method="post" action="export.php" class="inline">
      <?= View::csrf() ?>
      <?php foreach ($f as $k => $v): if ($v !== ''): ?><input type="hidden" name="<?= View::h($k) ?>" value="<?= View::h($v) ?>"><?php endif; endforeach; ?>
      <button class="btn btn-sm" type="submit"><?= View::icon('download') ?>Export <?= number_format(min($total, 20000)) ?> as CSV</button>
    </form>
    <?php endif; ?>
  </div>
</div>
<?php View::flash(); ?>

<nav class="views" aria-label="Saved views">
  <a href="index.php<?= View::h(View::query(['scope' => $f['scope']])) ?>"<?= $f['view'] === '' && !$active ? ' class="on" aria-current="page"' : '' ?>>All leads</a>
  <?php foreach (Leads::VIEWS as $vk => $vl): ?>
    <a href="index.php<?= View::h(View::query(['view' => $vk, 'scope' => $f['scope']])) ?>"<?= $f['view'] === $vk ? ' class="on" aria-current="page"' : '' ?>><?= View::h($vl) ?> <span class="cnt<?= $vk === 'overdue' && (int) ($vc['overdue'] ?? 0) ? ' cnt-bad' : '' ?>"><?= (int) ($vc[$vk] ?? 0) ?></span></a>
  <?php endforeach; ?>
</nav>

<?php View::filterBar('index.php', $f, $opts, $me, 'all'); ?>

<?php if (!$rows): ?>
  <div class="card"><?= View::empty($active ? 'No leads match these filters' : 'No leads yet', $active ? 'Try widening the date range or clearing a filter.' : 'New website enquiries will appear here instantly.', $active ? 'search' : 'inbox',
      $active ? '<a class="btn btn-ghost btn-sm" href="index.php">Clear filters</a>' : '') ?></div>
<?php else: ?>
<form id="bulk-form" method="post" action="action.php"><?= View::csrf() ?><input type="hidden" name="do" value="bulk"><input type="hidden" name="back" value="<?= View::h($self) ?>"></form>
<div class="card tbl-wrap">
<table class="tbl tbl-leads">
  <caption class="sr">Leads, <?= View::h(($f['sort'] ?: 'created') . ' ' . ($f['dir'] ?: 'desc')) ?>. Use j and k to move, x to select, Enter to open.</caption>
  <thead><tr>
    <th class="td-sel"><input type="checkbox" class="sel-all" aria-label="Select all on this page"></th>
    <?= View::sortTh('Lead', 'created', $qs) ?>
    <?= View::sortTh('Interest · city', 'city', $qs) ?>
    <th class="col-src">Source</th>
    <?= View::sortTh('Status', 'status', $qs) ?>
    <?= View::sortTh('Owner', 'assigned', $qs) ?>
    <?= View::sortTh('Follow-up', 'follow', $qs) ?>
    <?= str_replace('<th ', '<th class="col-val" ', View::sortTh('Value', 'value', $qs)) ?>
    <th><span class="sr">Contact actions</span></th>
  </tr></thead>
  <tbody>
  <?php foreach ($rows as $r):
      $id = (int) $r['id'];
      $due = $r['follow_up_at'] && $r['follow_up_at'] <= $now && !in_array($r['status'], ['Booked', 'Junk'], true);
      $interest = $r['package'] ? preg_replace('/\s*[—–-]\s*₹.*$/u', '', (string) $r['package']) : null;
      if ($r['cart_json']) {
          $items = json_decode((string) $r['cart_json'], true) ?: [];
          $interest = count($items) . ' item' . (count($items) === 1 ? '' : 's') . ': ' . implode(', ', array_map(static fn ($i) => $i['name'] ?? '', $items));
      } ?>
    <tr class="<?= $r['status'] === 'New' ? 'is-new' : '' ?>" data-href="lead.php?id=<?= $id ?>">
      <td class="td-sel"><input type="checkbox" class="sel-row" name="ids[]" value="<?= $id ?>" form="bulk-form" aria-label="Select lead <?= $id ?>"></td>
      <td data-label="Lead"><a class="who-l" href="lead.php?id=<?= $id ?>"><b class="ell"><?= View::h($r['name'] ?: ($r['anonymised_at'] ? '[anonymised]' : ($r['email'] ?: '—'))) ?></b></a>
        <span class="muted small"><a class="lid" href="lead.php?id=<?= $id ?>">#<?= $id ?></a> · <span title="<?= View::h(View::dt($r['created_at'])) ?>"><?= View::h(View::ago($r['created_at'])) ?></span><?php if ((int) $r['submit_count'] > 1): ?> · <span class="pill" title="Submitted <?= (int) $r['submit_count'] ?> times">×<?= (int) $r['submit_count'] ?></span><?php endif; ?><?= $r['phone'] ? ' · ' . View::h($r['phone']) : '' ?></span>
        <?= View::slaTimer($r) ?></td>
      <td data-label="Interest"><span class="ell det" title="<?= View::h($interest ?? '') ?>"><?= View::h($interest ?: ($r['message'] ? '“' . mb_substr((string) $r['message'], 0, 60) . '”' : '—')) ?></span><span class="muted small"><?= View::h(implode(' · ', array_filter([$r['city'], $r['est_value_paise'] ? Leads::rupees((int) $r['est_value_paise']) : null]))) ?></span></td>
      <td data-label="Source" class="col-src"><span class="tag"><?= View::h(Leads::FORMS[$r['source_form']] ?? $r['source_form']) ?></span><span class="muted small ell"><?= View::h(($r['utm_source'] ? $r['utm_source'] . ($r['utm_medium'] ? '/' . $r['utm_medium'] : '') : ($r['referrer'] ? 'referral' : 'direct')) . ($r['device'] ? ' · ' . $r['device'] : '')) ?></span></td>
      <td data-label="Status">
        <form method="post" action="action.php" class="qs">
          <?= View::csrf() ?><input type="hidden" name="id" value="<?= $id ?>"><input type="hidden" name="do" value="status"><input type="hidden" name="back" value="<?= View::h($self) ?>">
          <select name="status" data-autosubmit aria-label="Status for lead <?= $id ?>" class="st st-<?= View::h(strtolower(str_replace(' ', '-', $r['status']))) ?>"><?php foreach (Leads::STATUSES as $s): ?><option<?= $r['status'] === $s ? ' selected' : '' ?>><?= View::h($s) ?></option><?php endforeach; ?></select>
          <noscript><button class="btn btn-sm" type="submit">Save</button></noscript>
        </form>
        <?php if ($r['lost_reason']): ?><span class="muted small"><?= View::h($r['lost_reason']) ?></span><?php endif; ?>
      </td>
      <td data-label="Assignee"><?= View::avatar($r['assignee_name'] ?: $r['assignee_username']) ?></td>
      <td data-label="Follow-up"><?= $r['follow_up_at'] ? '<span class="' . ($due ? 'due' : '') . '" title="' . View::h(View::dt($r['follow_up_at'])) . '">' . View::h($due ? 'overdue ' . View::ago($r['follow_up_at']) : View::dt($r['follow_up_at'], 'd M, g:i A')) . '</span>' : '<span class="muted">—</span>' ?></td>
      <td data-label="Value" class="col-val"><?= $r['est_value_paise'] ? View::h(Leads::rupees((int) $r['est_value_paise'])) : '<span class="muted">—</span>' ?></td>
      <td data-label="Contact" class="acts"><?= View::contactButtons($r) ?></td>
    </tr>
  <?php endforeach; ?>
  </tbody>
</table>
</div>

<div class="bulk" data-bulk aria-live="polite">
  <b data-bulk-count>0 selected</b>
  <label class="sr" for="bulk-status">New status</label>
  <select id="bulk-status" name="status" form="bulk-form"><option value="">Status…</option><?php foreach (Leads::STATUSES as $s): ?><option><?= View::h($s) ?></option><?php endforeach; ?></select>
  <button class="btn" type="submit" name="op" value="status" form="bulk-form">Set status</button>
  <label class="sr" for="bulk-user">Assign to</label>
  <select id="bulk-user" name="user" form="bulk-form"><option value="">Assign to…</option><option value="me">Me</option><option value="none">Unassigned</option><?php foreach ($opts['users'] as $u): ?><option value="<?= (int) $u['id'] ?>"><?= View::h($u['display_name'] ?: $u['username']) ?></option><?php endforeach; ?></select>
  <button class="btn" type="submit" name="op" value="assign" form="bulk-form">Assign</button>
  <?php if ($isAdmin): ?><button class="btn btn-ghost" type="submit" name="op" value="export" form="bulk-form" formaction="export.php"><?= View::icon('download') ?>Export selected</button><?php endif; ?>
  <button class="bulk-x" type="button" data-bulk-clear>Clear</button>
</div>

<nav class="pager" aria-label="Pages">
  <?php if ($page > 1): ?><a class="btn btn-ghost btn-sm" href="index.php<?= View::h(View::query($qs + ['p' => $page - 1])) ?>" rel="prev">← Prev</a><?php endif; ?>
  <?php
  $win = array_unique(array_filter([1, $page - 2, $page - 1, $page, $page + 1, $page + 2, $pages], static fn ($x) => $x >= 1 && $x <= $pages));
  sort($win);
  $last = 0;
  foreach ($win as $pn) {
      if ($pn - $last > 1) {
          echo '<span class="muted">…</span>';
      }
      echo $pn === $page ? '<span class="btn btn-sm on" aria-current="page">' . $pn . '</span>' : '<a class="btn btn-ghost btn-sm" href="index.php' . View::h(View::query($qs + ['p' => $pn > 1 ? $pn : ''])) . '">' . $pn . '</a>';
      $last = $pn;
  } ?>
  <?php if ($page < $pages): ?><a class="btn btn-ghost btn-sm" href="index.php<?= View::h(View::query($qs + ['p' => $page + 1])) ?>" rel="next">Next →</a><?php endif; ?>
  <span class="muted small"><?php foreach ([25, 50, 100] as $pp): ?><?= $pp === $per ? "<b>$pp</b>" : '<a href="index.php' . View::h(View::query(array_merge($qs, ['per' => $pp === 50 ? '' : $pp]))) . '">' . $pp . '</a>' ?> <?php endforeach; ?>per page</span>
</nav>
<?php endif; ?>
<?php View::foot($me); ?>
