<?php
declare(strict_types=1);

namespace Leads;

/** Admin page chrome + small escaping helpers. Pages are plain PHP templates. */
final class View
{
    public static function h(mixed $s): string
    {
        return htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }

    public static function csrf(): string
    {
        return '<input type="hidden" name="_csrf" value="' . self::h(Auth::csrfToken()) . '">';
    }

    public static function flash(?string $type = null, ?string $msg = null): void
    {
        if ($type !== null) {
            $_SESSION['flash'] = [$type, (string) $msg];
            return;
        }
        if (!empty($_SESSION['flash'])) {
            [$t, $m] = $_SESSION['flash'];
            unset($_SESSION['flash']);
            echo '<div class="flash flash-' . self::h($t) . '" role="status">' . self::h($m) . '</div>';
        }
    }

    public static function dt(?string $s, string $fmt = 'd M Y, g:i A'): string
    {
        return $s ? date($fmt, strtotime($s)) : '—';
    }

    public static function statusBadge(string $s): string
    {
        $cls = ['New' => 'new', 'Contacted' => 'con', 'Booked' => 'bkd', 'Not reachable' => 'nr', 'Junk' => 'jnk'][$s] ?? 'new';
        return '<span class="badge b-' . $cls . '">' . self::h($s) . '</span>';
    }

    public static function query(array $params): string
    {
        $params = array_filter($params, static fn ($v) => $v !== '' && $v !== null);
        return $params ? '?' . http_build_query($params) : '';
    }

    private static function icon(string $name): string
    {
        $p = [
            'list' => '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
            'chart' => '<path d="M3 3v18h18"/><path d="M7 16v-5M12 16V8M17 16v-9"/>',
            'users' => '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
            'shield' => '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
            'user' => '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
            'logout' => '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
            'moon' => '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
        ][$name] ?? '';
        return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . $p . '</svg>';
    }

    public static function head(string $title, ?array $user = null, string $active = ''): void
    {
        $nav = '';
        if ($user) {
            $items = [['index.php', 'leads', 'Leads', 'list'], ['stats.php', 'stats', 'Stats', 'chart']];
            if ($user['role'] === 'admin') {
                $items[] = ['users.php', 'users', 'Users', 'users'];
                $items[] = ['audit.php', 'audit', 'Audit log', 'shield'];
            }
            $items[] = ['account.php', 'account', 'My account', 'user'];
            foreach ($items as [$href, $key, $label, $ic]) {
                $nav .= '<a href="' . $href . '"' . ($active === $key ? ' class="on" aria-current="page"' : '') . '>' . self::icon($ic) . '<span>' . $label . '</span></a>';
            }
            $nav = '<nav class="side" aria-label="Dashboard">' . $nav
                . '<form method="post" action="logout.php" class="side-out">' . self::csrf() . '<button type="submit">' . self::icon('logout') . '<span>Sign out</span></button></form></nav>';
        }
        echo '<!doctype html><html lang="en" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            . '<meta name="robots" content="noindex,nofollow"><title>' . self::h($title) . ' · Biocity Leads</title>'
            . '<link rel="stylesheet" href="assets/admin.css"><script src="assets/admin.js"></script></head>'
            . '<body class="' . ($user ? 'app' : 'bare') . '">';
        if ($user) {
            echo '<header class="top"><a class="brand" href="index.php"><span class="logo" aria-hidden="true">B</span><span><b>Biocity</b> Leads</span></a>'
                . '<div class="top-r"><span class="who">' . self::h($user['display_name'] ?: $user['username']) . ' <small>' . self::h($user['role']) . '</small></span>'
                . '<button type="button" class="theme" data-theme-toggle aria-label="Toggle dark mode">' . self::icon('moon') . '</button></div></header>'
                . '<div class="shell">' . $nav . '<main class="main" id="main">';
        } else {
            echo '<button type="button" class="theme theme-float" data-theme-toggle aria-label="Toggle dark mode">' . self::icon('moon') . '</button><main class="bare-main" id="main">';
        }
    }

    public static function foot(?array $user = null): void
    {
        echo $user ? '</main></div>' : '</main>';
        echo '</body></html>';
    }

    public static function error(int $code, string $msg): never
    {
        http_response_code($code);
        Http::securityHeaders(true);
        header('Content-Type: text/html; charset=utf-8');
        self::head('Error');
        echo '<div class="card auth"><h1>' . $code . '</h1><p>' . self::h($msg) . '</p><p><a class="btn" href="index.php">Back to dashboard</a></p></div>';
        self::foot();
        exit;
    }
}
