<?php
/*
 * ONE-TIME web setup — only if the hosting plan has no SSH for bin/create-admin.php.
 *
 * 1. Set 'SETUP_TOKEN' => '<long random string>' in config.php.
 * 2. Upload this file into the web root (next to lead.php) as setup-once.php.
 * 3. Open https://web.biocityhealthcare.com/setup-once.php?token=<token>, create the first admin.
 * 4. The script deletes itself on success. Then clear SETUP_TOKEN in config.php.
 * It refuses to run if any admin user already exists.
 */
declare(strict_types=1);

require __DIR__ . '/_boot.php';

use Leads\Audit;
use Leads\Auth;
use Leads\Config;
use Leads\Db;
use Leads\Http;
use Leads\View;

Http::securityHeaders(true);
header('Content-Type: text/html; charset=utf-8');
$token = Config::str('SETUP_TOKEN');
$given = (string) ($_GET['token'] ?? $_POST['token'] ?? '');
if (strlen($token) < 24 || !hash_equals($token, $given) || (int) Db::val('SELECT COUNT(*) FROM admin_users') > 0) {
    http_response_code(404);
    exit('Not found');
}

$msg = '';
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
    $u = strtolower(trim((string) ($_POST['username'] ?? '')));
    $p = (string) ($_POST['password'] ?? '');
    if (!preg_match('/^[a-z0-9._-]{3,60}$/', $u)) {
        $msg = 'Username: 3–60 letters, numbers, dot, dash or underscore.';
    } elseif ($e = Auth::passwordProblem($p)) {
        $msg = $e;
    } else {
        $now = Db::now();
        $id = Db::insert('admin_users', ['username' => $u, 'display_name' => ucfirst($u), 'password_hash' => Auth::hashPassword($p), 'role' => 'admin',
            'active' => 1, 'failed_attempts' => 0, 'created_at' => $now, 'updated_at' => $now]);
        Audit::log('setup_admin_create', null, "$u #$id", ['id' => null, 'username' => 'setup']);
        $deleted = @unlink(__FILE__);
        echo '<!doctype html><meta charset="utf-8"><title>Done</title><p>Admin <b>' . View::h($u) . '</b> created. '
            . ($deleted ? 'This setup file has deleted itself.' : '<b>Delete setup-once.php from the server now.</b>')
            . ' Remove SETUP_TOKEN from config.php, then <a href="admin/">sign in</a>.</p>';
        exit;
    }
}
?><!doctype html><html lang="en"><meta charset="utf-8"><meta name="robots" content="noindex"><title>Biocity Leads setup</title>
<body style="font-family:system-ui;max-width:420px;margin:60px auto;padding:0 16px">
<h1>Create the first admin</h1>
<?php if ($msg): ?><p style="color:#b91c1c"><?= View::h($msg) ?></p><?php endif; ?>
<form method="post"><input type="hidden" name="token" value="<?= View::h($given) ?>">
<p><label>Username<br><input name="username" required></label></p>
<p><label>Password (12+ characters)<br><input name="password" type="password" minlength="12" required></label></p>
<p><button type="submit">Create admin</button></p></form></body></html>
