<?php
declare(strict_types=1);

require __DIR__ . '/_init.php';

use Leads\Auth;
use Leads\Db;
use Leads\View;

$me = Auth::require('admin');
$action = preg_match('/^[a-z0-9_]{1,60}$/', (string) ($_GET['action'] ?? '')) ? (string) $_GET['action'] : '';
$page = max(1, (int) ($_GET['p'] ?? 1));
$per = 100;
$where = $action !== '' ? 'WHERE action = ?' : '';
$params = $action !== '' ? [$action] : [];
$total = (int) Db::val("SELECT COUNT(*) FROM audit_log $where", $params);
$rows = Db::all("SELECT * FROM audit_log $where ORDER BY id DESC LIMIT $per OFFSET " . (($page - 1) * $per), $params);
$actions = array_column(Db::all('SELECT DISTINCT action FROM audit_log ORDER BY action'), 'action');

View::head('Audit log', $me, 'audit');
?>
<div class="page-h"><div><h1>Audit log</h1><p class="muted">Sign-ins, lead changes, exports and user management. IPs are stored as salted hashes.</p></div>
  <form method="get" class="inline"><label class="fld"><span class="sr">Action</span><select name="action" data-autosubmit><option value="">All actions</option><?php foreach ($actions as $a): ?><option<?= $a === $action ? ' selected' : '' ?>><?= View::h($a) ?></option><?php endforeach; ?></select></label><noscript><button class="btn btn-sm">Filter</button></noscript></form>
</div>
<div class="card tbl-wrap">
<table class="tbl tbl-tight">
  <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Lead</th><th>Detail</th><th>IP hash</th></tr></thead>
  <tbody>
  <?php foreach ($rows as $r): ?>
    <tr>
      <td data-label="When"><?= View::dt($r['at'], 'd M Y, g:i:s A') ?></td>
      <td data-label="Who"><?= View::h($r['username'] ?? '—') ?></td>
      <td data-label="Action"><span class="tag<?= preg_match('/fail|lock|csrf|rate/', $r['action']) ? ' tag-w' : '' ?>"><?= View::h($r['action']) ?></span></td>
      <td data-label="Lead"><?= $r['lead_id'] ? '<a href="lead.php?id=' . (int) $r['lead_id'] . '">#' . (int) $r['lead_id'] . '</a>' : '—' ?></td>
      <td data-label="Detail" class="ell"><?= View::h($r['detail'] ?? '') ?></td>
      <td data-label="IP hash"><code><?= View::h($r['ip_hash'] ? substr((string) $r['ip_hash'], 0, 10) : '—') ?></code></td>
    </tr>
  <?php endforeach; ?>
  </tbody>
</table>
</div>
<nav class="pager"><?php if ($page > 1): ?><a class="btn btn-ghost btn-sm" href="audit.php<?= View::h(View::query(['action' => $action, 'p' => $page - 1])) ?>">← Newer</a><?php endif; ?><span class="muted"><?= number_format($total) ?> entries</span><?php if ($page * $per < $total): ?><a class="btn btn-ghost btn-sm" href="audit.php<?= View::h(View::query(['action' => $action, 'p' => $page + 1])) ?>">Older →</a><?php endif; ?></nav>
<?php View::foot($me); ?>
