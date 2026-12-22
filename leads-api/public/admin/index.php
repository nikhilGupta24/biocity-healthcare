<?php
declare(strict_types=1);

require __DIR__ . '/_init.php';

use Leads\Auth;
use Leads\Db;
use Leads\Leads;
use Leads\View;

$me = Auth::require();
$f = Leads::filters($_GET);
$page = max(1, (int) ($_GET['p'] ?? 1));
$per = 50;
[$rows, $total] = Leads::search($f, (int) $me['id'], $page, $per);
$pages = max(1, (int) ceil($total / $per));
$users = Db::all('SELECT id, username, display_name FROM admin_users WHERE active = 1 ORDER BY display_name, username');
$utms = Leads::utmSources();
$counts = [
    'new' => (int) Db::val("SELECT COUNT(*) FROM leads WHERE status = 'New'"),
    'today' => (int) Db::val('SELECT COUNT(*) FROM leads WHERE created_at >= ?', [date('Y-m-d') . ' 00:00:00']),
    'due' => (int) Db::val("SELECT COUNT(*) FROM leads WHERE follow_up_at IS NOT NULL AND follow_up_at <= ? AND status NOT IN ('Booked', 'Junk')", [Db::now()]),
    'mine' => (int) Db::val("SELECT COUNT(*) FROM leads WHERE assigned_to = ? AND status IN ('New', 'Contacted', 'Not reachable')", [$me['id']]),
];
$self = 'index.php' . View::query($f + ['p' => $page > 1 ? $page : '']);
$active = array_filter($f, static fn ($v) => $v !== '');

View::head('Leads', $me, 'leads');
?>
<div class="page-h">
  <div><h1>Leads</h1><p class="muted"><?= number_format($total) ?> <?= $total === 1 ? 'lead' : 'leads' ?><?= $active ? ' match your filters' : ' in total' ?></p></div>
  <?php if ($me['role'] === 'admin'): ?>
  <form method="post" action="export.php" class="inline">
    <?= View::csrf() ?>
    <?php foreach ($f as $k => $v): if ($v !== ''): ?><input type="hidden" name="<?= View::h($k) ?>" value="<?= View::h($v) ?>"><?php endif; endforeach; ?>
    <button class="btn btn-ghost" type="submit">Export CSV</button>
  </form>
  <?php endif; ?>
</div>
<?php View::flash(); ?>

<div class="kpis">
  <a class="kpi<?= $f['status'] === 'New' ? ' on' : '' ?>" href="index.php?status=New"><b><?= $counts['new'] ?></b><span>New, not yet called</span></a>
  <a class="kpi" href="index.php?from=<?= date('Y-m-d') ?>&amp;to=<?= date('Y-m-d') ?>"><b><?= $counts['today'] ?></b><span>Received today</span></a>
  <a class="kpi<?= $counts['due'] ? ' warn' : '' ?><?= $f['due'] ? ' on' : '' ?>" href="index.php?due=1"><b><?= $counts['due'] ?></b><span>Follow-ups due</span></a>
  <a class="kpi<?= $f['assigned'] === 'me' ? ' on' : '' ?>" href="index.php?assigned=me"><b><?= $counts['mine'] ?></b><span>Open, assigned to me</span></a>
</div>

<form class="filters card" method="get" action="index.php" role="search">
  <label class="fld grow"><span>Search</span><input type="search" name="q" value="<?= View::h($f['q']) ?>" placeholder="Name, phone, email or lead #"></label>
  <label class="fld"><span>Status</span><select name="status"><option value="">Any status</option><?php foreach (Leads::STATUSES as $s): ?><option<?= $f['status'] === $s ? ' selected' : '' ?>><?= View::h($s) ?></option><?php endforeach; ?></select></label>
  <label class="fld"><span>Form</span><select name="form"><option value="">Any form</option><?php foreach (Leads::FORMS as $k => $label): ?><option value="<?= View::h($k) ?>"<?= $f['form'] === $k ? ' selected' : '' ?>><?= View::h($label) ?></option><?php endforeach; ?></select></label>
  <label class="fld"><span>Source (UTM)</span><select name="utm"><option value="">Any source</option><option value="(none)"<?= $f['utm'] === '(none)' ? ' selected' : '' ?>>Direct / none</option><?php foreach ($utms as $u): ?><option<?= $f['utm'] === $u ? ' selected' : '' ?>><?= View::h($u) ?></option><?php endforeach; ?></select></label>
  <label class="fld"><span>Assigned</span><select name="assigned"><option value="">Anyone</option><option value="me"<?= $f['assigned'] === 'me' ? ' selected' : '' ?>>Me</option><option value="none"<?= $f['assigned'] === 'none' ? ' selected' : '' ?>>Unassigned</option><?php foreach ($users as $u): ?><option value="<?= (int) $u['id'] ?>"<?= $f['assigned'] === (string) $u['id'] ? ' selected' : '' ?>><?= View::h($u['display_name'] ?: $u['username']) ?></option><?php endforeach; ?></select></label>
  <label class="fld"><span>From</span><input type="date" name="from" value="<?= View::h($f['from']) ?>"></label>
  <label class="fld"><span>To</span><input type="date" name="to" value="<?= View::h($f['to']) ?>"></label>
  <label class="chk"><input type="checkbox" name="due" value="1"<?= $f['due'] ? ' checked' : '' ?>><span>Follow-up due</span></label>
  <div class="f-acts"><button class="btn" type="submit">Apply</button><?php if ($active): ?><a class="btn btn-ghost" href="index.php">Clear</a><?php endif; ?></div>
</form>

<?php if (!$rows): ?>
  <div class="card empty"><b>No leads<?= $active ? ' match these filters' : ' yet' ?>.</b><span><?= $active ? 'Try widening the date range or clearing filters.' : 'New website enquiries will appear here instantly.' ?></span></div>
<?php else: ?>
<div class="card tbl-wrap">
<table class="tbl">
  <thead><tr><th>#</th><th>Received</th><th>Contact</th><th>Form</th><th>Details</th><th>Source</th><th>Status</th><th>Assigned</th><th>Follow-up</th></tr></thead>
  <tbody>
  <?php foreach ($rows as $r):
      $due = $r['follow_up_at'] && $r['follow_up_at'] <= Db::now() && !in_array($r['status'], ['Booked', 'Junk'], true); ?>
    <tr class="<?= $r['status'] === 'New' ? 'is-new' : '' ?>">
      <td data-label="#"><a class="lid" href="lead.php?id=<?= (int) $r['id'] ?>">#<?= (int) $r['id'] ?></a></td>
      <td data-label="Received"><span title="<?= View::h($r['created_at']) ?>"><?= View::dt($r['created_at'], 'd M, g:i A') ?></span><?php if ((int) $r['submit_count'] > 1): ?> <span class="pill" title="Submitted <?= (int) $r['submit_count'] ?> times">×<?= (int) $r['submit_count'] ?></span><?php endif; ?></td>
      <td data-label="Contact"><a class="who-l" href="lead.php?id=<?= (int) $r['id'] ?>"><b><?= View::h($r['name'] ?: ($r['anonymised_at'] ? '[anonymised]' : '—')) ?></b></a>
        <?php if ($r['phone']): ?><a class="tel" href="tel:+91<?= View::h($r['phone']) ?>"><?= View::h($r['phone']) ?></a><?php endif; ?>
        <?php if ($r['email']): ?><span class="muted small ell"><?= View::h($r['email']) ?></span><?php endif; ?></td>
      <td data-label="Form"><span class="tag"><?= View::h(Leads::FORMS[$r['source_form']] ?? $r['source_form']) ?></span></td>
      <td data-label="Details"><span class="ell"><?= View::h(trim(($r['city'] ?? '') . ($r['city'] && $r['package'] ? ' · ' : '') . ($r['package'] ?? '')) ?: '—') ?></span></td>
      <td data-label="Source"><?= $r['utm_source'] ? '<span class="tag tag-s">' . View::h($r['utm_source']) . '</span>' : '<span class="muted">direct</span>' ?></td>
      <td data-label="Status">
        <form method="post" action="action.php" class="qs">
          <?= View::csrf() ?><input type="hidden" name="id" value="<?= (int) $r['id'] ?>"><input type="hidden" name="do" value="status"><input type="hidden" name="back" value="<?= View::h($self) ?>">
          <select name="status" data-autosubmit aria-label="Status for lead <?= (int) $r['id'] ?>" class="st st-<?= View::h(strtolower(str_replace(' ', '-', $r['status']))) ?>"><?php foreach (Leads::STATUSES as $s): ?><option<?= $r['status'] === $s ? ' selected' : '' ?>><?= View::h($s) ?></option><?php endforeach; ?></select>
          <noscript><button class="btn btn-sm" type="submit">Save</button></noscript>
        </form>
      </td>
      <td data-label="Assigned"><?= View::h($r['assignee_name'] ?: ($r['assignee_username'] ?: '—')) ?></td>
      <td data-label="Follow-up"><?= $r['follow_up_at'] ? '<span class="' . ($due ? 'due' : '') . '">' . View::dt($r['follow_up_at'], 'd M, g:i A') . '</span>' : '—' ?></td>
    </tr>
  <?php endforeach; ?>
  </tbody>
</table>
</div>
<?php if ($pages > 1): ?>
<nav class="pager" aria-label="Pages">
  <?php if ($page > 1): ?><a class="btn btn-ghost btn-sm" href="index.php<?= View::h(View::query($f + ['p' => $page - 1])) ?>">← Newer</a><?php endif; ?>
  <span class="muted">Page <?= $page ?> of <?= $pages ?></span>
  <?php if ($page < $pages): ?><a class="btn btn-ghost btn-sm" href="index.php<?= View::h(View::query($f + ['p' => $page + 1])) ?>">Older →</a><?php endif; ?>
</nav>
<?php endif; ?>
<?php endif; ?>
<?php View::foot($me); ?>
