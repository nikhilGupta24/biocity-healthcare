<?php
declare(strict_types=1);

require __DIR__ . '/_init.php';

use Leads\Auth;
use Leads\Db;
use Leads\Leads;
use Leads\View;

$me = Auth::require();
$f = Leads::filters($_GET);
$mine = ($_GET['who'] ?? '') === 'me';
$now = Db::now();
$endToday = date('Y-m-d') . ' 23:59:59';
$horizon = date('Y-m-d', strtotime('+14 days')) . ' 23:59:59';

$p = [];
$w = ["l.follow_up_at IS NOT NULL", "l.status NOT IN ('Booked', 'Junk')", 'l.follow_up_at <= ?'];
$scope = Leads::scopeSql($f, $me, $p);
if ($scope) {
    array_unshift($w, $scope);
}
$p[] = $horizon;
if ($mine) {
    $w[] = 'l.assigned_to = ?';
    $p[] = (int) $me['id'];
}
$rows = Db::all('SELECT l.id, l.created_at, l.name, l.phone, l.email, l.city, l.package, l.source_form, l.status, l.follow_up_at, l.notes, l.est_value_paise,
        u.display_name AS assignee_name, u.username AS assignee_username
    FROM leads l LEFT JOIN admin_users u ON u.id = l.assigned_to WHERE ' . implode(' AND ', $w) . ' ORDER BY l.follow_up_at ASC LIMIT 500', $p);
$groups = ['overdue' => [], 'today' => [], 'upcoming' => []];
foreach ($rows as $r) {
    $groups[$r['follow_up_at'] <= $now ? 'overdue' : ($r['follow_up_at'] <= $endToday ? 'today' : 'upcoming')][] = $r;
}
/* most recently missed first, so today's slips are handled before they go cold */
$groups['overdue'] = array_reverse($groups['overdue']);
$meta = ['overdue' => ['Overdue', 'fu-od'], 'today' => ['Later today', 'fu-td'], 'upcoming' => ['Upcoming · next 14 days', 'fu-up']];
$self = 'followups.php' . View::query(['who' => $mine ? 'me' : '', 'scope' => $f['scope']]);

View::head('Follow-ups', $me, 'followups', 'pg-followups');
?>
<div class="page-h">
  <div><h1>Follow-ups</h1><p class="muted"><?= count($groups['overdue']) ?> overdue · <?= count($groups['today']) ?> later today · <?= count($groups['upcoming']) ?> upcoming</p></div>
  <div class="seg" role="group" aria-label="Whose follow-ups">
    <a href="followups.php<?= View::h(View::query(['scope' => $f['scope']])) ?>"<?= !$mine ? ' class="on" aria-current="true"' : '' ?>><?= $me['role'] === 'admin' || $f['scope'] === 'all' ? 'Everyone' : 'Mine + unassigned' ?></a>
    <a href="followups.php<?= View::h(View::query(['who' => 'me', 'scope' => $f['scope']])) ?>"<?= $mine ? ' class="on" aria-current="true"' : '' ?>>Only mine</a>
  </div>
</div>
<?php View::flash(); ?>

<?php if (!$rows): ?>
  <div class="card"><?= View::empty('No follow-ups scheduled', 'Set a follow-up from a lead page — it shows up here on the day.', 'cal', '<a class="btn btn-ghost btn-sm" href="index.php?status=open">Open leads</a>') ?></div>
<?php endif; ?>

<?php foreach ($groups as $g => $list): if (!$list) { continue; } [$title, $cls] = $meta[$g]; ?>
<section class="card fu-sec <?= $cls ?>" aria-labelledby="fu-<?= $g ?>">
  <h2 id="fu-<?= $g ?>"><?= View::h($title) ?> <span class="cnt<?= $g === 'overdue' ? ' cnt-bad' : '' ?>"><?= count($list) ?></span></h2>
  <ul class="fu-list">
    <?php foreach ($list as $r): $id = (int) $r['id']; $t = strtotime((string) $r['follow_up_at']); ?>
    <li>
      <div class="fu-when"><?= $g === 'upcoming' ? View::h(date('D d M', $t)) : View::h(date('g:i A', $t)) ?><small><?= $g === 'overdue' ? View::h(View::ago($r['follow_up_at'])) : ($g === 'upcoming' ? View::h(date('g:i A', $t)) : View::h(View::ago($r['follow_up_at']))) ?></small></div>
      <div class="fu-main">
        <a href="lead.php?id=<?= $id ?>"><?= View::h($r['name'] ?: ($r['email'] ?: 'Lead #' . $id)) ?></a> <?= View::statusBadge((string) $r['status']) ?>
        <p>#<?= $id ?><?= $r['city'] ? ' · ' . View::h($r['city']) : '' ?><?= $r['package'] ? ' · ' . View::h(preg_replace('/\s*[—–-]\s*₹.*$/u', '', (string) $r['package'])) : '' ?><?= $r['notes'] ? ' · “' . View::h(mb_substr((string) $r['notes'], 0, 80)) . '”' : '' ?></p>
      </div>
      <div class="fu-acts">
        <?= View::avatar($r['assignee_name'] ?: $r['assignee_username'], 'av-sm') ?>
        <?= View::contactButtons($r) ?>
        <form method="post" action="action.php"><?= View::csrf() ?><input type="hidden" name="id" value="<?= $id ?>"><input type="hidden" name="do" value="follow_up"><input type="hidden" name="back" value="<?= View::h($self) ?>">
          <button class="btn btn-ghost btn-sm" type="submit" name="preset" value="snooze" title="Push back by one day">+1 day</button>
          <button class="btn btn-sm" type="submit" name="preset" value="done"><?= View::icon('check') ?>Done</button>
        </form>
      </div>
    </li>
    <?php endforeach; ?>
  </ul>
</section>
<?php endforeach; ?>
<?php View::foot($me); ?>
