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
if (!$l) {
    View::error(404, 'Lead not found.');
}
if (empty($_SESSION['viewed'][$id])) {
    $_SESSION['viewed'][$id] = 1;
    Audit::log('lead_view', $id);
}
$history = Leads::history($id);
$audit = Db::all('SELECT at, username, action, detail FROM audit_log WHERE lead_id = ? ORDER BY id DESC LIMIT 30', [$id]);
$users = Db::all('SELECT id, username, display_name FROM admin_users WHERE active = 1 ORDER BY display_name, username');
$cart = $l['cart_json'] ? (json_decode((string) $l['cart_json'], true) ?: []) : [];
$back = 'lead.php?id=' . $id;
$wa = $l['phone'] ? 'https://wa.me/91' . $l['phone'] . '?text=' . rawurlencode('Hi ' . ($l['name'] ? explode(' ', (string) $l['name'])[0] : '') . ', this is Biocity Healthcare about your ' . strtolower(Leads::FORMS[$l['source_form']] ?? 'enquiry') . ' request.') : null;
$fu = $l['follow_up_at'] ? date('Y-m-d\TH:i', strtotime((string) $l['follow_up_at'])) : '';

$row = static function (string $label, mixed $value, bool $raw = false): void {
    if ($value === null || $value === '') {
        return;
    }
    echo '<div class="kv"><dt>' . View::h($label) . '</dt><dd>' . ($raw ? $value : nl2br(View::h($value))) . '</dd></div>';
};

View::head('Lead #' . $id, $me, 'leads');
?>
<div class="page-h">
  <div>
    <a class="crumb" href="index.php">← All leads</a>
    <h1><?= View::h($l['name'] ?: ($l['anonymised_at'] ? '[anonymised]' : ($l['email'] ?: 'Lead'))) ?> <span class="muted">#<?= $id ?></span></h1>
    <p class="muted"><?= View::h(Leads::FORMS[$l['source_form']] ?? $l['source_form']) ?> · received <?= View::dt($l['created_at']) ?><?= (int) $l['submit_count'] > 1 ? ' · submitted ' . (int) $l['submit_count'] . ' times' : '' ?></p>
  </div>
  <div class="h-acts">
    <?= View::statusBadge((string) $l['status']) ?>
    <?php if ($l['phone']): ?><a class="btn" href="tel:+91<?= View::h($l['phone']) ?>">Call</a><a class="btn btn-ghost" href="<?= View::h($wa) ?>" target="_blank" rel="noopener noreferrer">WhatsApp</a><?php endif; ?>
    <?php if ($l['email']): ?><a class="btn btn-ghost" href="mailto:<?= View::h($l['email']) ?>">Email</a><?php endif; ?>
  </div>
</div>
<?php View::flash(); ?>

<div class="grid2">
  <section class="card">
    <h2>Details</h2>
    <dl class="kvs">
      <?php
      $row('Name', $l['name']);
      $row('Phone', $l['phone'] ? '<a href="tel:+91' . View::h($l['phone']) . '">+91 ' . View::h($l['phone']) . '</a>' : null, true);
      $row('Email', $l['email']);
      $row('City', $l['city']);
      $row('Package / test', $l['package']);
      if ($cart) {
          $row('Cart', '<ul class="cart">' . implode('', array_map(static fn ($c) => '<li><span>' . View::h($c['name'] ?? '') . '</span><b>' . (isset($c['price']) ? '₹' . number_format((float) $c['price']) : '') . '</b></li>', $cart)) . '</ul>', true);
      }
      $row('Message', $l['message']);
      $row('Consent', ($l['consent_contact'] ? '✓ Contact' : '✗ Contact') . ' · ' . ($l['consent_marketing'] ? '✓ Marketing' : '✗ Marketing') . ' · v' . $l['consent_version']);
      $row('Anonymised', $l['anonymised_at'] ? View::dt($l['anonymised_at']) : null);
      ?>
    </dl>
    <h2 class="mt">Attribution</h2>
    <dl class="kvs">
      <?php
      foreach (['utm_source' => 'UTM source', 'utm_medium' => 'UTM medium', 'utm_campaign' => 'UTM campaign', 'utm_term' => 'UTM term', 'utm_content' => 'UTM content', 'gclid' => 'Google click ID', 'fbclid' => 'Facebook click ID', 'referrer' => 'Referrer', 'page_url' => 'Page'] as $k => $label) {
          $row($label, $l[$k]);
      }
      $row('Device', $l['user_agent']);
      $row('Notifications', $l['notify_status'] ? $l['notify_status'] . ' · ' . View::dt($l['notified_at']) : 'pending');
      ?>
    </dl>
  </section>

  <section class="stack">
    <div class="card">
      <h2>Manage</h2>
      <form method="post" action="action.php" class="row-form">
        <?= View::csrf() ?><input type="hidden" name="id" value="<?= $id ?>"><input type="hidden" name="do" value="status"><input type="hidden" name="back" value="<?= View::h($back) ?>">
        <label class="fld grow"><span>Status</span><select name="status"><?php foreach (Leads::STATUSES as $s): ?><option<?= $l['status'] === $s ? ' selected' : '' ?>><?= View::h($s) ?></option><?php endforeach; ?></select></label>
        <button class="btn" type="submit">Update</button>
      </form>
      <form method="post" action="action.php" class="row-form">
        <?= View::csrf() ?><input type="hidden" name="id" value="<?= $id ?>"><input type="hidden" name="do" value="assign"><input type="hidden" name="back" value="<?= View::h($back) ?>">
        <label class="fld grow"><span>Assigned to</span><select name="user"><option value="">Unassigned</option><?php foreach ($users as $u): ?><option value="<?= (int) $u['id'] ?>"<?= (int) $l['assigned_to'] === (int) $u['id'] ? ' selected' : '' ?>><?= View::h($u['display_name'] ?: $u['username']) ?></option><?php endforeach; ?></select></label>
        <button class="btn" type="submit">Assign</button>
      </form>
      <form method="post" action="action.php" class="row-form">
        <?= View::csrf() ?><input type="hidden" name="id" value="<?= $id ?>"><input type="hidden" name="do" value="follow_up"><input type="hidden" name="back" value="<?= View::h($back) ?>">
        <label class="fld grow"><span>Follow-up</span><input type="datetime-local" name="follow_up_at" value="<?= View::h($fu) ?>"></label>
        <button class="btn" type="submit">Save</button>
        <?php if ($fu): ?><button class="btn btn-ghost" type="submit" name="clear" value="1">Clear</button><?php endif; ?>
      </form>
    </div>

    <div class="card">
      <h2>Add a note</h2>
      <form method="post" action="action.php">
        <?= View::csrf() ?><input type="hidden" name="id" value="<?= $id ?>"><input type="hidden" name="do" value="note"><input type="hidden" name="back" value="<?= View::h($back) ?>">
        <label class="fld"><span class="sr">Note</span><textarea name="note" rows="3" maxlength="4000" required placeholder="Called, will book Sunday 8 AM slot…"></textarea></label>
        <button class="btn" type="submit">Add note</button>
      </form>
      <h2 class="mt">History</h2>
      <?php if (!$history): ?><p class="muted">No activity yet.</p><?php else: ?>
      <ol class="timeline">
        <?php foreach ($history as $n): ?>
          <li class="tl-<?= View::h($n['kind']) ?>"><div class="tl-h"><b><?= View::h($n['display_name'] ?: ($n['username'] ?: 'System')) ?></b><time datetime="<?= View::h($n['created_at']) ?>"><?= View::dt($n['created_at']) ?></time></div><p><?= nl2br(View::h($n['body'])) ?></p></li>
        <?php endforeach; ?>
      </ol>
      <?php endif; ?>
    </div>

    <?php if ($me['role'] === 'admin' && $audit): ?>
    <details class="card">
      <summary><h2>Audit trail</h2></summary>
      <ul class="audit-mini"><?php foreach ($audit as $a): ?><li><time><?= View::dt($a['at'], 'd M, g:i A') ?></time> <b><?= View::h($a['username'] ?? 'system') ?></b> <?= View::h($a['action']) ?><?= $a['detail'] ? ' — ' . View::h($a['detail']) : '' ?></li><?php endforeach; ?></ul>
    </details>
    <?php endif; ?>
  </section>
</div>
<?php View::foot($me); ?>
