<?php
declare(strict_types=1);

require __DIR__ . '/_init.php';

use Leads\Audit;
use Leads\Auth;
use Leads\Db;
use Leads\Http;
use Leads\Validate;
use Leads\View;

$me = Auth::require('admin');

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    Auth::checkCsrf();
    $do = (string) ($_POST['do'] ?? '');
    $uid = (int) ($_POST['id'] ?? 0);
    $target = $uid ? Db::one('SELECT * FROM admin_users WHERE id = ?', [$uid]) : null;
    $now = Db::now();
    if ($do === 'create') {
        $username = strtolower(trim((string) ($_POST['username'] ?? '')));
        $pass = (string) ($_POST['password'] ?? '');
        $role = ($_POST['role'] ?? '') === 'admin' ? 'admin' : 'staff';
        $name = Validate::text($_POST['display_name'] ?? '', 120) ?? '';
        $email = Validate::email($_POST['email'] ?? '');
        if (!preg_match('/^[a-z0-9._-]{3,60}$/', $username)) {
            View::flash('err', 'Username: 3–60 characters, letters, numbers, dot, dash or underscore.');
        } elseif ($p = Auth::passwordProblem($pass)) {
            View::flash('err', 'Password: ' . $p);
        } elseif (Db::val('SELECT COUNT(*) FROM admin_users WHERE username = ?', [$username])) {
            View::flash('err', 'That username is taken.');
        } else {
            $id = Db::insert('admin_users', ['username' => $username, 'display_name' => $name, 'email' => $email, 'password_hash' => Auth::hashPassword($pass),
                'role' => $role, 'active' => 1, 'failed_attempts' => 0, 'created_at' => $now, 'updated_at' => $now]);
            Audit::log('user_create', null, "$username ($role) #$id");
            View::flash('ok', "User $username created. Share the temporary password privately and ask them to change it.");
        }
    } elseif ($target && $do === 'reset_password') {
        $pass = (string) ($_POST['password'] ?? '');
        if ($p = Auth::passwordProblem($pass)) {
            View::flash('err', 'Password: ' . $p);
        } else {
            Db::update('admin_users', ['password_hash' => Auth::hashPassword($pass), 'failed_attempts' => 0, 'locked_until' => null, 'updated_at' => $now], 'id = ?', [$uid]);
            Audit::log('user_password_reset', null, $target['username']);
            View::flash('ok', 'Password reset for ' . $target['username'] . '.');
        }
    } elseif ($target && $do === 'unlock') {
        Db::update('admin_users', ['failed_attempts' => 0, 'locked_until' => null, 'updated_at' => $now], 'id = ?', [$uid]);
        Audit::log('user_unlock', null, $target['username']);
        View::flash('ok', $target['username'] . ' unlocked.');
    } elseif ($target && $do === 'reset_2fa') {
        Db::update('admin_users', ['totp_secret' => null, 'updated_at' => $now], 'id = ?', [$uid]);
        Audit::log('user_2fa_reset', null, $target['username']);
        View::flash('ok', 'Two-step verification removed for ' . $target['username'] . '.');
    } elseif ($target && $do === 'role' && $uid !== (int) $me['id']) {
        $role = ($_POST['role'] ?? '') === 'admin' ? 'admin' : 'staff';
        Db::update('admin_users', ['role' => $role, 'updated_at' => $now], 'id = ?', [$uid]);
        Audit::log('user_role', null, $target['username'] . ' → ' . $role);
        View::flash('ok', $target['username'] . ' is now ' . $role . '.');
    } elseif ($target && $do === 'toggle' && $uid !== (int) $me['id']) {
        $active = (int) $target['active'] ? 0 : 1;
        Db::update('admin_users', ['active' => $active, 'updated_at' => $now], 'id = ?', [$uid]);
        Audit::log($active ? 'user_activate' : 'user_deactivate', null, $target['username']);
        View::flash('ok', $target['username'] . ($active ? ' re-activated.' : ' deactivated — they can no longer sign in.'));
    } else {
        View::flash('err', 'That change isn’t allowed.');
    }
    Http::redirect('users.php');
}

$users = Db::all('SELECT id, username, display_name, email, role, totp_secret IS NOT NULL AS has_2fa, failed_attempts, locked_until, last_login, active, created_at FROM admin_users ORDER BY active DESC, role, username');
$now = Db::now();
View::head('Users', $me, 'users');
?>
<div class="page-h"><div><h1>Users</h1><p class="muted">Admins manage users, export CSV and read the audit log. Staff work leads.</p></div></div>
<?php View::flash(); ?>
<div class="card tbl-wrap">
<table class="tbl">
  <thead><tr><th>User</th><th>Role</th><th>2FA</th><th>Last sign-in</th><th>State</th><th>Actions</th></tr></thead>
  <tbody>
  <?php foreach ($users as $u): $locked = $u['locked_until'] && $u['locked_until'] > $now; $self = (int) $u['id'] === (int) $me['id']; ?>
    <tr class="<?= (int) $u['active'] ? '' : 'is-off' ?>">
      <td data-label="User"><b><?= View::h($u['display_name'] ?: $u['username']) ?></b><span class="muted small"><?= View::h($u['username']) ?><?= $u['email'] ? ' · ' . View::h($u['email']) : '' ?></span></td>
      <td data-label="Role">
        <?php if ($self): ?><span class="tag"><?= View::h($u['role']) ?> (you)</span><?php else: ?>
        <form method="post" class="qs"><?= View::csrf() ?><input type="hidden" name="do" value="role"><input type="hidden" name="id" value="<?= (int) $u['id'] ?>">
          <select name="role" data-autosubmit aria-label="Role for <?= View::h($u['username']) ?>"><option value="staff"<?= $u['role'] === 'staff' ? ' selected' : '' ?>>staff</option><option value="admin"<?= $u['role'] === 'admin' ? ' selected' : '' ?>>admin</option></select><noscript><button class="btn btn-sm">Save</button></noscript></form>
        <?php endif; ?>
      </td>
      <td data-label="2FA"><?= (int) $u['has_2fa'] ? '<span class="tag tag-s">On</span>' : '<span class="muted">Off</span>' ?></td>
      <td data-label="Last sign-in"><?= View::dt($u['last_login'], 'd M, g:i A') ?></td>
      <td data-label="State"><?= !(int) $u['active'] ? '<span class="badge b-jnk">Inactive</span>' : ($locked ? '<span class="badge b-nr">Locked</span>' : '<span class="badge b-bkd">Active</span>') ?></td>
      <td data-label="Actions" class="acts">
        <?php if ($locked): ?><form method="post"><?= View::csrf() ?><input type="hidden" name="do" value="unlock"><input type="hidden" name="id" value="<?= (int) $u['id'] ?>"><button class="btn btn-sm">Unlock</button></form><?php endif; ?>
        <?php if ((int) $u['has_2fa'] && !$self): ?><form method="post" data-confirm="Remove two-step verification for <?= View::h($u['username']) ?>?"><?= View::csrf() ?><input type="hidden" name="do" value="reset_2fa"><input type="hidden" name="id" value="<?= (int) $u['id'] ?>"><button class="btn btn-sm btn-ghost">Reset 2FA</button></form><?php endif; ?>
        <?php if (!$self): ?><form method="post" data-confirm="<?= (int) $u['active'] ? 'Deactivate' : 'Re-activate' ?> <?= View::h($u['username']) ?>?"><?= View::csrf() ?><input type="hidden" name="do" value="toggle"><input type="hidden" name="id" value="<?= (int) $u['id'] ?>"><button class="btn btn-sm btn-ghost"><?= (int) $u['active'] ? 'Deactivate' : 'Activate' ?></button></form><?php endif; ?>
        <details class="pw"><summary class="btn btn-sm btn-ghost">Reset password</summary>
          <form method="post" class="row-form"><?= View::csrf() ?><input type="hidden" name="do" value="reset_password"><input type="hidden" name="id" value="<?= (int) $u['id'] ?>">
            <label class="fld grow"><span>New temporary password</span><input type="password" name="password" minlength="12" autocomplete="new-password" required></label><button class="btn btn-sm">Set</button></form>
        </details>
      </td>
    </tr>
  <?php endforeach; ?>
  </tbody>
</table>
</div>

<section class="card narrow">
  <h2>Add a user</h2>
  <form method="post" class="form-grid">
    <?= View::csrf() ?><input type="hidden" name="do" value="create">
    <label class="fld"><span>Username</span><input name="username" pattern="[a-zA-Z0-9._\-]{3,60}" autocapitalize="none" spellcheck="false" required></label>
    <label class="fld"><span>Display name</span><input name="display_name" maxlength="120"></label>
    <label class="fld"><span>Email (optional)</span><input type="email" name="email" maxlength="190"></label>
    <label class="fld"><span>Role</span><select name="role"><option value="staff">Staff</option><option value="admin">Admin</option></select></label>
    <label class="fld span2"><span>Temporary password (12+ characters)</span><input type="password" name="password" minlength="12" autocomplete="new-password" required></label>
    <div class="span2"><button class="btn" type="submit">Create user</button></div>
  </form>
</section>
<?php View::foot($me); ?>
