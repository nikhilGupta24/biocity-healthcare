<?php
declare(strict_types=1);

require __DIR__ . '/_init.php';

use Leads\Audit;
use Leads\Auth;
use Leads\Db;
use Leads\Leads;
use Leads\View;

$me = Auth::require();
$id = (int) ($_GET['id'] ?? 0);
$l = Leads::find($id);
if (!$l || !Leads::canAccess($l, $me)) {
    View::error(404, 'Lead not found.');
}
if (empty($_SESSION['viewed'][$id])) {
    $_SESSION['viewed'][$id] = 1;
    Audit::log('lead_view', $id);
}
$history = Leads::history($id);
$audit = $me['role'] === 'admin' ? Db::all('SELECT at, username, action, detail FROM audit_log WHERE lead_id = ? ORDER BY id DESC LIMIT 30', [$id]) : [];
$users = Db::all('SELECT id, username, display_name FROM admin_users WHERE active = 1 ORDER BY display_name, username');
$cart = $l['cart_json'] ? (json_decode((string) $l['cart_json'], true) ?: []) : [];
$same = $l['phone'] ? Db::all('SELECT id, created_at, source_form, status, package, submit_count FROM leads WHERE phone = ? AND id <> ? ORDER BY created_at DESC LIMIT 10', [$l['phone'], $id]) : [];
$channel = (string) Db::val('SELECT ' . Leads::channelSql() . ' FROM leads l WHERE l.id = ?', [$id]);
$back = 'lead.php?id=' . $id;
$fu = $l['follow_up_at'] ? date('Y-m-d\TH:i', strtotime((string) $l['follow_up_at'])) : '';
$name = $l['name'] ?: ($l['anonymised_at'] ? '[anonymised]' : ($l['email'] ?: 'Lead'));
$closed = in_array($l['status'], ['Booked', 'Junk'], true);
$due = $l['follow_up_at'] && $l['follow_up_at'] <= Db::now() && !$closed;
$response = $l['first_contacted_at'] ? Leads::businessMinutes((string) $l['created_at'], (string) $l['first_contacted_at']) : null;

/* one timeline: submission, notification, and every note/status/assignment/follow-up row */
$events = [];
$events[] = ['at' => $l['created_at'], 'kind' => 'submit', 'who' => 'Website', 'body' => 'Submitted the ' . (Leads::FORMS[$l['source_form']] ?? $l['source_form']) . ' form'
    . ($l['page_url'] ? ' on ' . (parse_url((string) $l['page_url'], PHP_URL_PATH) ?: '/') : '') . ($l['utm_source'] ? ' · via ' . $l['utm_source'] . ($l['utm_campaign'] ? ' / ' . $l['utm_campaign'] : '') : '')];
if ($l['notified_at']) {
    $events[] = ['at' => $l['notified_at'], 'kind' => 'notify', 'who' => 'System', 'body' => 'Team notified · ' . ($l['notify_status'] ?: 'sent')];
}
foreach ($history as $n) {
    $events[] = ['at' => $n['created_at'], 'kind' => $n['kind'], 'who' => $n['display_name'] ?: ($n['username'] ?: 'System'), 'body' => $n['body']];
}
usort($events, static fn ($a, $b) => strcmp((string) $b['at'], (string) $a['at']));
$kindLabel = ['submit' => 'Submission', 'notify' => 'Notification', 'note' => 'Note', 'status' => 'Status', 'assign' => 'Assignment', 'follow_up' => 'Follow-up', 'system' => 'System'];

$row = static function (string $label, mixed $value, bool $raw = false): void {
    if ($value === null || $value === '') {
        return;
    }
    echo '<div class="kv"><dt>' . View::h($label) . '</dt><dd>' . ($raw ? $value : nl2br(View::h($value))) . '</dd></div>';
};
$hidden = static fn (string $do): string => View::csrf() . '<input type="hidden" name="id" value="' . $id . '"><input type="hidden" name="do" value="' . $do . '"><input type="hidden" name="back" value="' . View::h($back) . '">';

View::head('Lead #' . $id, $me, 'leads', 'pg-lead');
?>
<div class="page-h">
  <div>
    <a class="crumb" href="index.php">← All leads</a>
    <div class="lead-hero">
      <?= View::avatar($name) ?>
      <div>
        <h1><?= View::h($name) ?> <span class="muted">#<?= $id ?></span> <?= View::statusBadge((string) $l['status']) ?></h1>
        <p class="muted"><?= View::h(Leads::FORMS[$l['source_form']] ?? $l['source_form']) ?> · received <?= View::dt($l['created_at']) ?> (<?= View::h(View::ago($l['created_at'])) ?>)<?= (int) $l['submit_count'] > 1 ? ' · submitted ' . (int) $l['submit_count'] . ' times' : '' ?></p>
      </div>
    </div>
  </div>
  <div class="h-acts"><?= View::contactButtons($l, false) ?></div>
</div>
<?php View::flash(); ?>

<div class="lead-stats">
  <div><span>First response</span><b><?= $response !== null ? View::h(Leads::duration($response)) : ($l['status'] === 'New' ? View::slaTimer($l) ?: '—' : '—') ?></b></div>
  <div><span>Est. value</span><b><?= $l['est_value_paise'] ? View::h(Leads::rupees((int) $l['est_value_paise'])) : '—' ?></b></div>
  <div><span>Follow-up</span><b class="<?= $due ? 'due' : '' ?>"><?= $l['follow_up_at'] ? View::h(($due ? 'Overdue · ' : '') . View::dt($l['follow_up_at'], 'd M, g:i A')) : '—' ?></b></div>
  <div><span>Assignee</span><b><?= View::h($l['assignee_name'] ?: ($l['assignee_username'] ?: 'Unassigned')) ?></b></div>
</div>

<div class="grid2">
  <section class="stack">
    <div class="card">
      <h2>Details</h2>
      <dl class="kvs">
        <?php
        $row('Name', $l['name']);
        $row('Phone', $l['phone'] ? '<a href="' . View::h(View::telHref((string) $l['phone'])) . '">+91 ' . View::h($l['phone']) . '</a>' : null, true);
        $row('Email', $l['email'] ? '<a href="mailto:' . View::h($l['email']) . '">' . View::h($l['email']) . '</a>' : null, true);
        $row('City', $l['city']);
        $row('Package / test', $l['package']);
        if ($cart) {
            $sum = array_sum(array_map(static fn ($c) => (int) ($c['price'] ?? 0), $cart));
            $row('Cart', '<ul class="cart">' . implode('', array_map(static fn ($c) => '<li><span>' . View::h($c['name'] ?? '') . ' <span class="tag">' . View::h($c['type'] ?? 'item') . '</span></span><b>' . (isset($c['price']) ? '₹' . Leads::inr((int) $c['price']) : '') . '</b></li>', $cart))
                . '<li class="tot"><span>Total</span><b>₹' . Leads::inr($sum) . '</b></li></ul>', true);
        }
        $row('Message', $l['message']);
        $row('Consent', ($l['consent_contact'] ? '✓ Contact' : '✗ Contact') . ' · ' . ($l['consent_marketing'] ? '✓ Marketing' : '✗ Marketing') . ' · v' . $l['consent_version']);
        $row('Lost reason', $l['lost_reason']);
        $row('Booked at', $l['booked_at'] ? View::dt($l['booked_at']) : null);
        $row('Anonymised', $l['anonymised_at'] ? View::dt($l['anonymised_at']) : null);
        ?>
      </dl>
    </div>
    <div class="card">
      <h2>Attribution &amp; device</h2>
      <dl class="kvs">
        <?php
        $row('Channel', Leads::CHANNELS[$channel] ?? $channel);
        foreach (['utm_source' => 'UTM source', 'utm_medium' => 'UTM medium', 'utm_campaign' => 'UTM campaign', 'utm_term' => 'UTM term', 'utm_content' => 'UTM content', 'gclid' => 'Google click ID', 'fbclid' => 'Facebook click ID', 'referrer' => 'Referrer', 'page_url' => 'Page'] as $k => $label) {
            $row($label, $l[$k]);
        }
        $row('Device', $l['device'] ? ucfirst((string) $l['device']) : null);
        $row('Browser', $l['user_agent']);
        $row('Notifications', $l['notify_status'] ? $l['notify_status'] . ' · ' . View::dt($l['notified_at']) : 'pending');
        ?>
      </dl>
    </div>
    <div class="card">
      <h2>Same phone <span class="cnt"><?= count($same) ?></span></h2>
      <?php if (!$same): ?><p class="muted small">No other leads from this number.</p><?php else: ?>
      <ul class="dup-list">
        <?php foreach ($same as $s): ?>
          <li><a href="lead.php?id=<?= (int) $s['id'] ?>">#<?= (int) $s['id'] ?> · <?= View::h(Leads::FORMS[$s['source_form']] ?? $s['source_form']) ?></a><span class="muted small"><?= View::dt($s['created_at'], 'd M Y') ?></span><?= View::statusBadge((string) $s['status']) ?></li>
        <?php endforeach; ?>
      </ul>
      <?php endif; ?>
    </div>
  </section>

  <section class="stack">
    <div class="card">
      <h2>Manage</h2>
      <form method="post" action="action.php">
        <?= $hidden('status') ?>
        <div class="row-form">
          <label class="fld grow"><span>Status</span><select name="status" data-lost-toggle="lost-box"><?php foreach (Leads::STATUSES as $s): ?><option<?= $l['status'] === $s ? ' selected' : '' ?>><?= View::h($s) ?></option><?php endforeach; ?></select></label>
          <button class="btn" type="submit">Update</button>
        </div>
        <label class="fld lost-f" id="lost-box"><span>Lost reason (for Not reachable / Junk)</span><select name="lost_reason"><option value="">—</option><?php foreach (Leads::LOST_REASONS as $lr): ?><option<?= $l['lost_reason'] === $lr ? ' selected' : '' ?>><?= View::h($lr) ?></option><?php endforeach; ?></select></label>
      </form>
      <form method="post" action="action.php" class="row-form">
        <?= $hidden('assign') ?>
        <label class="fld grow"><span>Assigned to</span><select name="user"><option value="">Unassigned</option><?php foreach ($users as $u): ?><option value="<?= (int) $u['id'] ?>"<?= (int) $l['assigned_to'] === (int) $u['id'] ? ' selected' : '' ?>><?= View::h($u['display_name'] ?: $u['username']) ?></option><?php endforeach; ?></select></label>
        <button class="btn" type="submit">Assign</button>
        <?php if ((int) $l['assigned_to'] !== (int) $me['id']): ?><button class="btn btn-ghost" type="submit" name="user" value="me">Assign to me</button><?php endif; ?>
      </form>
      <form method="post" action="action.php">
        <?= $hidden('follow_up') ?>
        <div class="row-form">
          <label class="fld grow"><span>Follow-up</span><input type="datetime-local" name="follow_up_at" value="<?= View::h($fu) ?>"></label>
          <button class="btn" type="submit">Save</button>
          <?php if ($fu): ?><button class="btn btn-ghost" type="submit" name="preset" value="done"><?= View::icon('check') ?>Done</button><?php endif; ?>
        </div>
        <div class="quick" role="group" aria-label="Quick follow-up">
          <button type="submit" name="preset" value="1h">In 1 hour</button><button type="submit" name="preset" value="tonight">This evening</button>
          <button type="submit" name="preset" value="tomorrow">Tomorrow 10 AM</button><button type="submit" name="preset" value="3d">In 3 days</button><button type="submit" name="preset" value="week">Next Monday</button>
        </div>
      </form>
    </div>

    <div class="card">
      <h2>Add a note</h2>
      <form method="post" action="action.php">
        <?= $hidden('note') ?>
        <label class="fld"><span class="sr">Note</span><textarea name="note" rows="3" maxlength="4000" required placeholder="Called, will book Sunday 8 AM slot…"></textarea></label>
        <button class="btn" type="submit">Add note</button>
      </form>
      <h2 class="mt">Timeline</h2>
      <ol class="timeline">
        <?php foreach ($events as $e): ?>
          <li class="tl-<?= View::h($e['kind']) ?>"><div class="tl-h"><span class="tl-k"><?= View::h($kindLabel[$e['kind']] ?? $e['kind']) ?></span><b><?= View::h($e['who']) ?></b><time datetime="<?= View::h($e['at']) ?>" title="<?= View::h(View::ago($e['at'])) ?>"><?= View::dt($e['at']) ?></time></div><p><?= nl2br(View::h($e['body'])) ?></p></li>
        <?php endforeach; ?>
      </ol>
    </div>

    <?php if ($audit): ?>
    <details class="card">
      <summary><h2>Audit trail</h2></summary>
      <ul class="audit-mini"><?php foreach ($audit as $a): ?><li><time><?= View::dt($a['at'], 'd M, g:i A') ?></time> <b><?= View::h($a['username'] ?? 'system') ?></b> <?= View::h($a['action']) ?><?= $a['detail'] ? ' — ' . View::h($a['detail']) : '' ?></li><?php endforeach; ?></ul>
    </details>
    <?php endif; ?>
  </section>
</div>
<?php View::foot($me); ?>
