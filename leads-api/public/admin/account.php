<?php
declare(strict_types=1);

require __DIR__ . '/_init.php';

use Leads\Audit;
use Leads\Auth;
use Leads\Db;
use Leads\Http;
use Leads\Totp;
use Leads\View;

$me = Auth::require();

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    Auth::checkCsrf();
    $row = Db::one('SELECT * FROM admin_users WHERE id = ?', [$me['id']]);
    $do = (string) ($_POST['do'] ?? '');
    if (!password_verify((string) ($_POST['current'] ?? ''), (string) $row['password_hash'])) {
        Audit::log('account_bad_password');
        View::flash('err', 'Your current password was not correct.');
    } elseif ($do === 'password') {
        $new = (string) ($_POST['new'] ?? '');
        if ($p = Auth::passwordProblem($new)) {
            View::flash('err', $p);
        } elseif ($new !== (string) ($_POST['confirm'] ?? '')) {
            View::flash('err', 'The new passwords don’t match.');
        } else {
            Db::update('admin_users', ['password_hash' => Auth::hashPassword($new), 'updated_at' => Db::now()], 'id = ?', [$me['id']]);
            session_regenerate_id(true);
            Audit::log('password_change');
            View::flash('ok', 'Password changed.');
        }
    } elseif ($do === 'totp_enable') {
        $secret = (string) ($_SESSION['totp_setup'] ?? '');
        if ($secret === '' || Totp::verify($secret, (string) ($_POST['code'] ?? '')) === null) {
            View::flash('err', 'That code didn’t match. Make sure your phone’s clock is set automatically and try again.');
        } else {
            Db::update('admin_users', ['totp_secret' => $secret, 'updated_at' => Db::now()], 'id = ?', [$me['id']]);
            unset($_SESSION['totp_setup']);
            Audit::log('2fa_enable');
            View::flash('ok', 'Two-step verification is on. You’ll need a code at every sign-in.');
        }
    } elseif ($do === 'totp_disable') {
        Db::update('admin_users', ['totp_secret' => null, 'updated_at' => Db::now()], 'id = ?', [$me['id']]);
        Audit::log('2fa_disable');
        View::flash('ok', 'Two-step verification turned off.');
    }
    Http::redirect('account.php');
}

$has2fa = !empty($me['totp_secret']);
if (!$has2fa) {
    $_SESSION['totp_setup'] ??= Totp::newSecret();
}
$setup = $_SESSION['totp_setup'] ?? '';
View::head('My account', $me, 'account');
?>
<div class="page-h"><div><h1>My account</h1><p class="muted">Signed in as <?= View::h($me['username']) ?> · last sign-in <?= View::dt($me['last_login']) ?></p></div></div>
<?php View::flash(); ?>
<div class="grid2">
  <section class="card">
    <h2>Change password</h2>
    <form method="post">
      <?= View::csrf() ?><input type="hidden" name="do" value="password">
      <label class="fld"><span>Current password</span><input type="password" name="current" autocomplete="current-password" required></label>
      <label class="fld"><span>New password (12+ characters)</span><input type="password" name="new" minlength="12" autocomplete="new-password" required></label>
      <label class="fld"><span>Repeat new password</span><input type="password" name="confirm" minlength="12" autocomplete="new-password" required></label>
      <button class="btn" type="submit">Change password</button>
    </form>
  </section>
  <section class="card">
    <h2>Two-step verification</h2>
    <?php if ($has2fa): ?>
      <p><span class="tag tag-s">On</span> A code from your authenticator app is required at every sign-in.</p>
      <form method="post" data-confirm="Turn off two-step verification?">
        <?= View::csrf() ?><input type="hidden" name="do" value="totp_disable">
        <label class="fld"><span>Current password</span><input type="password" name="current" autocomplete="current-password" required></label>
        <button class="btn btn-ghost" type="submit">Turn off</button>
      </form>
    <?php else: ?>
      <p class="muted">Recommended for admins. In Google Authenticator, Microsoft Authenticator or 1Password choose <b>“Enter a setup key”</b> and type this key (time-based):</p>
      <p class="secret"><code><?= View::h(trim(chunk_split($setup, 4, ' '))) ?></code></p>
      <p class="muted small">Account: <?= View::h($me['username']) ?> · Issuer: Biocity Leads · <span class="ell"><?= View::h(Totp::uri($setup, (string) $me['username'])) ?></span></p>
      <form method="post">
        <?= View::csrf() ?><input type="hidden" name="do" value="totp_enable">
        <label class="fld"><span>6-digit code from the app</span><input name="code" inputmode="numeric" maxlength="7" autocomplete="one-time-code" required></label>
        <label class="fld"><span>Current password</span><input type="password" name="current" autocomplete="current-password" required></label>
        <button class="btn" type="submit">Turn on</button>
      </form>
    <?php endif; ?>
  </section>
</div>
<?php View::foot($me); ?>
