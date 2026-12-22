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
$f['status'] = '';
$f['view'] = '';
$opts = Insights::options();
$limit = 40;
$now = Db::now();

[$where, $p] = Leads::where($f, $me, '30d');
/* newsletter sign-ups are not sales leads; they only appear when that form is filtered explicitly */
if (!Leads::isNewsletter($f['form'])) {
    $where .= ($where === '' ? 'WHERE ' : ' AND ') . "l.source_form NOT LIKE 'newsletter%'";
}
$counts = [];
foreach (Db::all("SELECT l.status, COUNT(*) AS n, SUM(COALESCE(l.est_value_paise, 0)) AS v FROM leads l $where GROUP BY l.status", $p) as $r) {
    $counts[$r['status']] = ['n' => (int) $r['n'], 'v' => (int) $r['v']];
}
$cols = [];
foreach (Leads::STATUSES as $s) {
    $order = $s === 'New' ? 'l.created_at DESC' : (in_array($s, ['Contacted', 'Not reachable'], true) ? 'l.follow_up_at IS NULL, l.follow_up_at ASC, l.updated_at DESC' : 'l.status_changed_at DESC, l.id DESC');
    $cols[$s] = Db::all("SELECT l.id, l.created_at, l.name, l.phone, l.email, l.city, l.package, l.cart_json, l.source_form, l.status, l.est_value_paise, l.follow_up_at,
            l.first_contacted_at, l.lost_reason, l.assigned_to, u.display_name AS assignee_name, u.username AS assignee_username
        FROM leads l LEFT JOIN admin_users u ON u.id = l.assigned_to " . ($where === '' ? 'WHERE' : "$where AND") . " l.status = ? ORDER BY $order LIMIT $limit", array_merge($p, [$s]));
}
$self = 'pipeline.php' . View::query($f);

View::head('Pipeline', $me, 'pipeline', 'pg-pipeline');
?>
<div class="page-h">
  <div><h1>Pipeline</h1><p class="muted">Drag a card to change its status, or use the menu on the card. Newest leads first; open leads by next follow-up. Newsletter sign-ups are left out.</p></div>
  <div class="h-acts"><a class="btn btn-ghost btn-sm" href="index.php<?= View::h(View::query(array_diff_key($f, array_flip(['status', 'view'])) + ['range' => $f['range'] ?: (($f['from'] || $f['to']) ? '' : '30d')])) ?>"><?= View::icon('list') ?>List view</a></div>
</div>
<?php View::flash(); ?>
<?php View::filterBar('pipeline.php', $f, $opts, $me, '30d', ['range', 'q', 'assigned', 'form', 'channel', 'utm', 'campaign', 'city', 'device']); ?>

<div class="kb" data-kanban role="list" aria-label="Pipeline columns">
  <?php foreach ($cols as $status => $cards): $c = $counts[$status] ?? ['n' => 0, 'v' => 0]; ?>
  <section class="kb-col" data-status="<?= View::h($status) ?>" role="listitem" aria-label="<?= View::h($status) ?>, <?= $c['n'] ?> leads">
    <header class="kb-h"><?= View::statusBadge($status) ?><b class="cnt" data-count="<?= $c['n'] ?>" data-shown="<?= count($cards) ?>"><?= $c['n'] ?></b><small><?= $c['v'] ? View::h(Leads::rupees($c['v'], true)) : '' ?></small></header>
    <ul class="kb-list">
      <li class="kb-empty"<?= $cards ? ' hidden' : '' ?>>No leads here — drop one to move it.</li>
      <?php foreach ($cards as $r):
          $id = (int) $r['id'];
          $interest = $r['package'] ? preg_replace('/\s*[—–-]\s*₹.*$/u', '', (string) $r['package']) : null;
          if ($r['cart_json']) {
              $items = json_decode((string) $r['cart_json'], true) ?: [];
              $interest = implode(', ', array_map(static fn ($i) => $i['name'] ?? '', $items));
          }
          $due = $r['follow_up_at'] && $r['follow_up_at'] <= $now && !in_array($r['status'], ['Booked', 'Junk'], true); ?>
      <li class="kb-card" draggable="true" data-id="<?= $id ?>" data-status="<?= View::h($r['status']) ?>">
        <div class="kb-t"><a href="lead.php?id=<?= $id ?>"><?= View::h($r['name'] ?: ($r['email'] ?: 'Lead #' . $id)) ?></a><?= View::avatar($r['assignee_name'] ?: $r['assignee_username'], 'av-sm') ?></div>
        <div class="kb-m">#<?= $id ?> · <?= View::h(View::ago($r['created_at'])) ?><?= $r['city'] ? ' · ' . View::h($r['city']) : '' ?> · <?= View::h(Leads::FORMS[$r['source_form']] ?? $r['source_form']) ?></div>
        <?php if ($interest): ?><div class="kb-m" title="<?= View::h($interest) ?>"><?= View::h($interest) ?></div><?php endif; ?>
        <div class="kb-f">
          <?php if ($r['est_value_paise']): ?><span class="val"><?= View::h(Leads::rupees((int) $r['est_value_paise'])) ?></span><?php endif; ?>
          <?= View::slaTimer($r) ?>
          <?php if ($r['follow_up_at'] && !in_array($r['status'], ['Booked', 'Junk'], true)): ?><span class="sla<?= $due ? ' sla-bad' : '' ?>" title="Follow-up <?= View::h(View::dt($r['follow_up_at'])) ?>"><?= View::icon('cal') ?><span><?= View::h($due ? 'overdue' : View::dt($r['follow_up_at'], 'd M, g:i A')) ?></span></span><?php endif; ?>
          <?php if ($r['lost_reason']): ?><span class="muted small"><?= View::h($r['lost_reason']) ?></span><?php endif; ?>
          <?= View::contactButtons($r) ?>
          <form method="post" action="action.php" class="kb-move">
            <?= View::csrf() ?><input type="hidden" name="id" value="<?= $id ?>"><input type="hidden" name="do" value="status"><input type="hidden" name="back" value="<?= View::h($self) ?>">
            <label class="sr" for="mv-<?= $id ?>">Move lead <?= $id ?> to</label>
            <select id="mv-<?= $id ?>" name="status"><?php foreach (Leads::STATUSES as $s): ?><option<?= $r['status'] === $s ? ' selected' : '' ?>><?= View::h($s) ?></option><?php endforeach; ?></select>
            <button class="btn btn-sm" type="submit">Move</button>
          </form>
        </div>
      </li>
      <?php endforeach; ?>
    </ul>
    <?php if ($c['n'] > count($cards)): ?><a class="kb-more" href="index.php<?= View::h(View::query(array_merge($f, ['status' => $status, 'range' => $f['range'] ?: (($f['from'] || $f['to']) ? '' : '30d')]))) ?>">+ <?= $c['n'] - count($cards) ?> more in list view →</a><?php endif; ?>
  </section>
  <?php endforeach; ?>
</div>

<dialog class="dlg" id="lost-dlg" aria-labelledby="lost-h">
  <form method="dialog">
    <h2 id="lost-h">Why is this lead <span data-dlg-status>lost</span>?</h2>
    <label class="fld"><span>Reason (helps the lost-reasons report)</span><select name="reason"><option value="">Choose a reason…</option><?php foreach (Leads::LOST_REASONS as $lr): ?><option><?= View::h($lr) ?></option><?php endforeach; ?></select></label>
    <div class="dlg-acts"><button class="btn btn-ghost" value="cancel">Cancel</button><button class="btn btn-ghost" value="skip">Skip</button><button class="btn" value="ok">Save</button></div>
  </form>
</dialog>
<?php View::foot($me); ?>
