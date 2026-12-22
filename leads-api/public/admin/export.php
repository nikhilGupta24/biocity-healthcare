<?php
declare(strict_types=1);

require __DIR__ . '/_init.php';

use Leads\Audit;
use Leads\Auth;
use Leads\Leads;

$me = Auth::require('admin');
Auth::checkCsrf();

$f = Leads::filters($_POST);
$rows = Leads::exportRows($f, (int) $me['id']);
$desc = http_build_query(array_filter($f, static fn ($v) => $v !== ''));
Audit::log('export_csv', null, count($rows) . ' rows' . ($desc !== '' ? ' · ' . $desc : ''));

header('Content-Type: text/csv; charset=utf-8');
header('Content-Disposition: attachment; filename="biocity-leads-' . date('Y-m-d-His') . '.csv"');
header('Cache-Control: no-store');
echo Leads::csv($rows);
