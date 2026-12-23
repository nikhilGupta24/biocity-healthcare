<?php
declare(strict_types=1);

require __DIR__ . '/_init.php';

use Leads\Audit;
use Leads\Auth;
use Leads\Leads;

$me = Auth::require('admin');
Auth::checkCsrf();

$f = Leads::filters($_POST);
$ids = array_filter(array_map('intval', (array) ($_POST['ids'] ?? [])));
$rows = Leads::exportRows($f, $me, $ids);
$desc = $ids ? 'selected ids: ' . implode(',', array_slice($ids, 0, 40)) . (count($ids) > 40 ? '…' : '') : http_build_query(array_filter($f, static fn ($v) => $v !== ''));
Audit::log('export_csv', null, count($rows) . ' rows' . ($desc !== '' ? ' · ' . $desc : ''));

header('Content-Type: text/csv; charset=utf-8');
header('Content-Disposition: attachment; filename="biocity-leads-' . date('Y-m-d-His') . ($ids ? '-selected' : '') . '.csv"');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
echo Leads::csv($rows);
