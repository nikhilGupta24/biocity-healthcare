<?php
/*
 * Create (or reset) a dashboard user from the command line.
 *
 *   php bin/create-admin.php <username> [--role=admin|staff] [--name="Display Name"] [--email=a@b.c] [--reset]
 *
 * The password is never echoed, written to disk or put on the command line. It is read from, in order:
 *   1. the env var BIOCITY_ADMIN_PASSWORD (if set and non-empty),
 *   2. a hidden prompt (terminal + shell_exec/stty available),
 *   3. the first line of stdin when piped — `read -rs PW; printf '%s\n' "$PW" | php bin/create-admin.php admin; unset PW`.
 * Keep this file parseable by old PHP versions so the version check below can print its message.
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
if (PHP_VERSION_ID < 80100) {
    fwrite(STDERR, 'leads-api needs PHP 8.1 or newer, but this is PHP ' . PHP_VERSION . ' (' . PHP_BINARY . ").\n"
        . "Run it with the versioned binary instead, e.g. /usr/bin/php8.2 bin/create-admin.php … (hPanel → Advanced → PHP Configuration shows the version).\n");
    exit(1);
}
require __DIR__ . '/../src/bootstrap.php';

use Leads\Audit;
use Leads\Auth;
use Leads\Db;

$args = array_slice($argv, 1);
$username = null;
$opt = ['role' => 'admin', 'name' => '', 'email' => null, 'reset' => false];
foreach ($args as $a) {
    if (preg_match('/^--(role|name|email)=(.*)$/', $a, $m)) {
        $opt[$m[1]] = $m[2];
    } elseif ($a === '--reset') {
        $opt['reset'] = true;
    } elseif ($a[0] !== '-' && $username === null) {
        $username = strtolower($a);
    }
}
if ($username === null || !preg_match('/^[a-z0-9._-]{3,60}$/', $username)) {
    fwrite(STDERR, "Usage: php bin/create-admin.php <username> [--role=admin|staff] [--name=\"Name\"] [--email=x] [--reset]\n");
    exit(2);
}
$role = $opt['role'] === 'staff' ? 'staff' : 'admin';

/** Hidden terminal prompt; null when echo can't be switched off (no shell_exec / stty), so nothing is ever typed visibly. */
function prompt_hidden(string $prompt): ?string
{
    if (!function_exists('shell_exec')) {
        return null;
    }
    $state = trim((string) @shell_exec('stty -g 2>/dev/null'));
    if ($state === '' || !preg_match('/^[A-Za-z0-9:=._-]+$/', $state)) {
        return null;
    }
    fwrite(STDOUT, $prompt);
    @shell_exec('stty -echo 2>/dev/null');
    try {
        $v = fgets(STDIN);
    } finally {
        @shell_exec('stty ' . escapeshellarg($state) . ' 2>/dev/null');
        fwrite(STDOUT, "\n");
    }
    return rtrim((string) $v, "\r\n");
}

$existing = Db::one('SELECT id FROM admin_users WHERE username = ?', [$username]);
if ($existing && !$opt['reset']) {
    fwrite(STDERR, "User '$username' already exists. Re-run with --reset to set a new password.\n");
    exit(1);
}

$env = getenv('BIOCITY_ADMIN_PASSWORD');
if (is_string($env) && $env !== '') {
    $pass = $env;
} elseif (stream_isatty(STDIN)) {
    $pass = prompt_hidden('Password for ' . $username . ' (12+ chars): ');
    if ($pass === null) {
        fwrite(STDERR, "Can't hide the password on this terminal (shell_exec/stty unavailable).\n"
            . "Pipe it instead:  read -rs PW; printf '%s\\n' \"\$PW\" | php bin/create-admin.php $username" . ($opt['reset'] ? ' --reset' : '') . "; unset PW\n"
            . "or set BIOCITY_ADMIN_PASSWORD for this one command.\n");
        exit(1);
    }
    if (prompt_hidden('Repeat password: ') !== $pass) {
        fwrite(STDERR, "Passwords do not match.\n");
        exit(1);
    }
} else {
    $pass = rtrim((string) fgets(STDIN), "\r\n");
}
if ($problem = Auth::passwordProblem($pass)) {
    fwrite(STDERR, $problem . "\n");
    exit(1);
}

$now = Db::now();
if ($existing) {
    Db::update('admin_users', ['password_hash' => Auth::hashPassword($pass), 'failed_attempts' => 0, 'locked_until' => null, 'active' => 1, 'updated_at' => $now], 'id = ?', [$existing['id']]);
    Audit::log('cli_password_reset', null, $username, ['id' => null, 'username' => 'cli']);
    echo "Password reset for '$username'.\n";
    exit(0);
}
$id = Db::insert('admin_users', [
    'username' => $username,
    'display_name' => $opt['name'] !== '' ? mb_substr($opt['name'], 0, 120) : ucfirst($username),
    'email' => $opt['email'] && filter_var($opt['email'], FILTER_VALIDATE_EMAIL) ? $opt['email'] : null,
    'password_hash' => Auth::hashPassword($pass),
    'role' => $role,
    'active' => 1,
    'failed_attempts' => 0,
    'created_at' => $now,
    'updated_at' => $now,
]);
Audit::log('cli_user_create', null, "$username ($role) #$id", ['id' => null, 'username' => 'cli']);
echo "Created $role '$username' (id $id).\n";
