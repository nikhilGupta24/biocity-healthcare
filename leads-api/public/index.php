<?php
declare(strict_types=1);

require __DIR__ . '/_boot.php';

header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Location: admin/', true, 302);
