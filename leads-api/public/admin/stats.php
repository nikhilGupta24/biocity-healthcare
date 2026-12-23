<?php
declare(strict_types=1);

/* The old Stats page lives on as the Overview; keep bookmarks working. */
require __DIR__ . '/_init.php';

use Leads\Auth;
use Leads\Http;

Auth::require();
Http::redirect('overview.php');
