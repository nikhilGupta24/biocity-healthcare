<?php
declare(strict_types=1);

require __DIR__ . '/_init.php';

use Leads\Auth;
use Leads\Http;
use Leads\View;

Auth::start();
Http::securityHeaders(true);
if (!Auth::ipAllowed()) {
    View::error(403, 'Not available from this network.');
}
$next = preg_replace('#^/?(?:[^?]*/)?admin/#', '', (string) ($_GET['next'] ?? $_POST['next'] ?? '')) ?? '';
$next = back_url($next, 'overview.php');
if (Auth::current()) {
    Http::redirect(back_url($next));
}

$error = null;
$step = isset($_SESSION['pending_uid']) ? 'totp' : 'password';
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    Auth::checkCsrf();
    if (($_POST['step'] ?? '') === 'totp' && $step === 'totp') {
        $error = Auth::completeTotp((string) ($_POST['code'] ?? ''));
        if ($error === null) {
            Http::redirect(back_url($next));
        }
        $step = isset($_SESSION['pending_uid']) ? 'totp' : 'password';
    } elseif (($_POST['step'] ?? '') === 'cancel') {
        unset($_SESSION['pending_uid'], $_SESSION['pending_at']);
        $step = 'password';
    } else {
        $r = Auth::attempt(trim((string) ($_POST['username'] ?? '')), (string) ($_POST['password'] ?? ''));
        if ($r['ok']) {
            Http::redirect(back_url($next));
        }
        if (!empty($r['totp'])) {
            $step = 'totp';
        } else {
            $error = $r['error'] ?? 'Sign-in failed.';
            usleep(random_int(150000, 400000));
        }
    }
}

View::head('Sign in');
?>
<div class="card auth">
  <div class="auth-brand"><span class="brand-chip brand-chip-lg"><img src="assets/biocity-logo.svg" alt="Biocity Healthcare" width="132" height="55"></span><div><b>Leads</b><small>Staff dashboard</small></div></div>
  <?php View::flash(); ?>
  <?php if ($error): ?><div class="flash flash-err" role="alert"><?= View::h($error) ?></div><?php endif; ?>
  <?php if ($step === 'totp'): ?>
    <h1>Two-step verification</h1>
    <p class="muted">Enter the 6-digit code from your authenticator app.</p>
    <form method="post" autocomplete="off">
      <?= View::csrf() ?><input type="hidden" name="step" value="totp"><input type="hidden" name="next" value="<?= View::h($next) ?>">
      <label class="fld"><span>Code</span><input name="code" inputmode="numeric" pattern="[0-9 ]{6,7}" maxlength="7" autocomplete="one-time-code" required autofocus></label>
      <button class="btn btn-block" type="submit">Verify</button>
    </form>
    <form method="post" class="mt"><?= View::csrf() ?><input type="hidden" name="step" value="cancel"><button class="link" type="submit">Use a different account</button></form>
  <?php else: ?>
    <h1>Sign in</h1>
    <form method="post">
      <?= View::csrf() ?><input type="hidden" name="step" value="password"><input type="hidden" name="next" value="<?= View::h($next) ?>">
      <label class="fld"><span>Username</span><input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="60" required autofocus value="<?= View::h($_POST['username'] ?? '') ?>"></label>
      <label class="fld"><span>Password</span><input name="password" type="password" autocomplete="current-password" maxlength="200" required></label>
      <button class="btn btn-block" type="submit">Sign in</button>
    </form>
    <p class="muted small mt">Accounts lock for 15 minutes after 5 wrong passwords. Ask an admin to reset access.</p>
  <?php endif; ?>
</div>
<?php View::foot(); ?>
