<?php
declare(strict_types=1);

namespace Leads;

final class Auth
{
    private static ?array $user = null;
    private static bool $loaded = false;

    public static function start(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) {
            return;
        }
        $secure = (bool) Config::get('COOKIE_SECURE', true);
        $dir = ROOT . '/storage/sessions';
        if (!is_dir($dir)) {
            @mkdir($dir, 0700, true);
        }
        if (is_dir($dir) && is_writable($dir)) {
            session_save_path($dir);
        }
        ini_set('session.use_strict_mode', '1');
        ini_set('session.use_only_cookies', '1');
        ini_set('session.use_trans_sid', '0');
        if (PHP_VERSION_ID < 80400) {
            ini_set('session.sid_length', '48');
        }
        ini_set('session.gc_maxlifetime', (string) Config::int('SESSION_IDLE', 7200));
        session_name($secure ? '__Host-bcleads' : 'bcleads');
        session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => $secure, 'httponly' => true, 'samesite' => 'Strict']);
        session_start();

        $now = time();
        if (isset($_SESSION['uid'])) {
            $idle = $now - (int) ($_SESSION['last'] ?? 0) > Config::int('SESSION_IDLE', 7200);
            $old = $now - (int) ($_SESSION['login_at'] ?? 0) > Config::int('SESSION_ABSOLUTE', 43200);
            if ($idle || $old) {
                self::destroy();
                session_start();
                $_SESSION['flash'] = ['info', 'Your session expired. Please sign in again.'];
            }
        }
        $_SESSION['last'] = $now;
    }

    public static function ipAllowed(): bool
    {
        $allowed = Config::list('ADMIN_ALLOWED_IPS');
        return !$allowed || Http::ipInList(Http::clientIp(), $allowed);
    }

    /** Logged-in user row (fresh from the DB every request so deactivation/role changes apply immediately). */
    public static function current(): ?array
    {
        if (!self::$loaded) {
            self::$loaded = true;
            if (session_status() === PHP_SESSION_ACTIVE && isset($_SESSION['uid'])) {
                self::$user = Db::one('SELECT id, username, display_name, email, role, totp_secret, last_login FROM admin_users WHERE id = ? AND active = 1', [(int) $_SESSION['uid']]);
                if (!self::$user) {
                    unset($_SESSION['uid']);
                }
            }
        }
        return self::$user;
    }

    /** Gate for every admin page. */
    public static function require(?string $role = null): array
    {
        self::start();
        Http::securityHeaders(true);
        if (!self::ipAllowed()) {
            View::error(403, 'Not available from this network.');
        }
        $u = self::current();
        if (!$u) {
            $next = $_SERVER['REQUEST_URI'] ?? '';
            Http::redirect('login.php' . ($next !== '' && $_SERVER['REQUEST_METHOD'] === 'GET' ? '?next=' . rawurlencode($next) : ''));
        }
        if ($role === 'admin' && $u['role'] !== 'admin') {
            View::error(403, 'This page is for administrators only.');
        }
        return $u;
    }

    /** @return array{ok:bool, totp?:bool, error?:string} */
    public static function attempt(string $username, string $password): array
    {
        $generic = ['ok' => false, 'error' => 'Wrong username or password.'];
        $ipKey = 'login:ip:' . substr(Http::ipHash(), 0, 40);
        if (!RateLimiter::hit($ipKey, Config::int('LOGIN_RATE_IP_MAX', 20), 900)) {
            Audit::log('login_rate_limited', null, $username, ['id' => null, 'username' => mb_substr($username, 0, 60)]);
            return ['ok' => false, 'error' => 'Too many sign-in attempts from your network. Try again in 15 minutes.'];
        }
        $u = Db::one('SELECT * FROM admin_users WHERE username = ?', [$username]);
        $valid = password_verify($password, $u['password_hash'] ?? self::dummyHash());
        if (!$u || !(int) $u['active']) {
            Audit::log('login_fail', null, 'unknown or inactive user', ['id' => null, 'username' => mb_substr($username, 0, 60)]);
            return $generic;
        }
        $now = Db::now();
        if ($u['locked_until'] !== null && $u['locked_until'] > $now) {
            Audit::log('login_locked', null, 'attempt while locked', $u);
            return ['ok' => false, 'error' => 'This account is locked after too many failed attempts. Try again after ' . date('g:i A', strtotime((string) $u['locked_until'])) . ' or ask an admin to unlock it.'];
        }
        if (!$valid) {
            $fails = (int) $u['failed_attempts'] + 1;
            $max = Config::int('LOGIN_MAX_FAILS', 5);
            if ($fails >= $max) {
                $until = Db::now(60 * Config::int('LOGIN_LOCK_MINUTES', 15));
                Db::update('admin_users', ['failed_attempts' => 0, 'locked_until' => $until, 'updated_at' => $now], 'id = ?', [$u['id']]);
                Audit::log('account_locked', null, "$fails failed attempts", $u);
                return ['ok' => false, 'error' => 'Too many failed attempts — this account is locked until ' . date('g:i A', strtotime($until)) . '.'];
            }
            Db::update('admin_users', ['failed_attempts' => $fails, 'updated_at' => $now], 'id = ?', [$u['id']]);
            Audit::log('login_fail', null, "attempt $fails of $max", $u);
            return $generic;
        }
        $upd = ['failed_attempts' => 0, 'locked_until' => null, 'updated_at' => $now];
        if (password_needs_rehash((string) $u['password_hash'], self::algo())) {
            $upd['password_hash'] = password_hash($password, self::algo());
        }
        Db::update('admin_users', $upd, 'id = ?', [$u['id']]);
        if (!empty($u['totp_secret'])) {
            session_regenerate_id(true);
            $_SESSION['pending_uid'] = (int) $u['id'];
            $_SESSION['pending_at'] = time();
            return ['ok' => false, 'totp' => true];
        }
        self::login($u);
        return ['ok' => true];
    }

    /** Second step for accounts with 2FA. */
    public static function completeTotp(string $code): ?string
    {
        $uid = (int) ($_SESSION['pending_uid'] ?? 0);
        if (!$uid || time() - (int) ($_SESSION['pending_at'] ?? 0) > 300) {
            unset($_SESSION['pending_uid'], $_SESSION['pending_at']);
            return 'Sign-in timed out. Please start again.';
        }
        $u = Db::one('SELECT * FROM admin_users WHERE id = ? AND active = 1', [$uid]);
        if (!$u || empty($u['totp_secret'])) {
            return 'Please start again.';
        }
        if (!RateLimiter::hit('totp:u:' . $uid, 5, 300)) {
            Audit::log('totp_rate_limited', null, null, $u);
            return 'Too many codes tried. Wait 5 minutes and sign in again.';
        }
        $step = Totp::verify((string) $u['totp_secret'], $code);
        if ($step === null || !RateLimiter::hit('totp:used:' . $uid . ':' . $step, 1, 120)) {
            Audit::log('totp_fail', null, null, $u);
            return 'That code didn’t work. Check your authenticator app and try again.';
        }
        self::login($u);
        return null;
    }

    public static function login(array $u): void
    {
        session_regenerate_id(true);
        unset($_SESSION['pending_uid'], $_SESSION['pending_at']);
        $_SESSION['uid'] = (int) $u['id'];
        $_SESSION['login_at'] = time();
        $_SESSION['last'] = time();
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
        Db::update('admin_users', ['last_login' => Db::now()], 'id = ?', [$u['id']]);
        self::$loaded = false;
        Audit::log('login', null, null, $u);
    }

    public static function logout(): void
    {
        $u = self::current();
        if ($u) {
            Audit::log('logout', null, null, $u);
        }
        self::destroy();
    }

    private static function destroy(): void
    {
        $_SESSION = [];
        $p = session_get_cookie_params();
        setcookie(session_name(), '', ['expires' => time() - 3600, 'path' => $p['path'], 'secure' => $p['secure'], 'httponly' => true, 'samesite' => 'Strict']);
        session_destroy();
        self::$user = null;
        self::$loaded = true;
    }

    public static function csrfToken(): string
    {
        return $_SESSION['csrf'] ??= bin2hex(random_bytes(32));
    }

    /** Rejects any POST without the session token or from a foreign Origin. */
    public static function checkCsrf(): void
    {
        if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
            View::error(405, 'Method not allowed.');
        }
        $origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
        $self = (Http::isHttps() ? 'https://' : 'http://') . ($_SERVER['HTTP_HOST'] ?? '');
        $token = (string) ($_POST['_csrf'] ?? '');
        if (($origin !== '' && $origin !== 'null' && $origin !== $self) || empty($_SESSION['csrf']) || !hash_equals((string) $_SESSION['csrf'], $token)) {
            Audit::log('csrf_fail', null, $origin !== '' ? 'origin ' . $origin : 'bad token');
            View::error(403, 'Security check failed — please reload the page and try again.');
        }
    }

    public static function algo(): string|int
    {
        return defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_BCRYPT;
    }

    public static function hashPassword(string $plain): string
    {
        return password_hash($plain, self::algo());
    }

    /** Minimum policy: 12+ characters, not all one class. Returns an error message or null. */
    public static function passwordProblem(string $p): ?string
    {
        if (mb_strlen($p) < 12) {
            return 'Use at least 12 characters.';
        }
        if (preg_match('/^(?:\d+|[a-z]+|[A-Z]+)$/', $p)) {
            return 'Mix letters with numbers or symbols.';
        }
        return null;
    }

    private static function dummyHash(): string
    {
        static $h = null;
        return $h ??= password_hash(bin2hex(random_bytes(8)), self::algo());
    }
}
