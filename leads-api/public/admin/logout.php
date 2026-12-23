<?php
declare(strict_types=1);

require __DIR__ . '/_init.php';

use Leads\Auth;
use Leads\Http;
use Leads\View;

Auth::start();
Http::securityHeaders(true);
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    $u = Auth::current();
    if (!$u) {
        Http::redirect('login.php');
    }
    View::head('Sign out', $u);
    echo '<div class="card narrow"><h1>Sign out?</h1><form method="post">' . View::csrf() . '<button class="btn" type="submit">Sign out</button> <a class="btn btn-ghost" href="index.php">Cancel</a></form></div>';
    View::foot($u);
    exit;
}
Auth::checkCsrf();
Auth::logout();
Auth::start();
View::flash('ok', 'You have signed out.');
Http::redirect('login.php');
