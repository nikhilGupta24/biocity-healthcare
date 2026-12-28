<?php
/*
 * Daily job: digest email (yesterday's leads + overdue follow-ups), notification retries,
 * full backup (all leads + notes, gzipped CSV → storage/backups/ and/or BACKUP_TO),
 * retention cleanup, optional yesterday-CSV on the digest / Google Sheet sync.
 *
 * Hostinger → hPanel → Advanced → Cron Jobs → Custom, e.g. every day at 08:00 IST (02:30 UTC).
 * Use the PHP 8.1+ binary explicitly — the cron's plain "php" may be an older version:
 *   30 2 * * *  /usr/bin/php8.2 /home/u000000000/domains/web.biocityhealthcare.com/bin/cron-daily.php >/dev/null 2>&1
 *
 * Options: --date=YYYY-MM-DD (digest for that day instead of yesterday), --dry-run (no email, no files, no deletes)
 * Stealth mode (a STEALTH file next to src/): no email and no sheet sync; local backup + retention still run.
 * Keep this file parseable by old PHP versions (no arrow functions) so the version check can print its message.
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
if (PHP_VERSION_ID < 80100) {
    fwrite(STDERR, 'leads-api needs PHP 8.1 or newer, but this cron ran PHP ' . PHP_VERSION . ' (' . PHP_BINARY . ").\n"
        . "Point the cron job at the versioned binary, e.g. /usr/bin/php8.2 (hPanel → Advanced → PHP Configuration shows the version).\n");
    exit(1);
}
require __DIR__ . '/../src/bootstrap.php';

use Leads\Audit;
use Leads\Backup;
use Leads\Config;
use Leads\Db;
use Leads\Leads;
use Leads\Mailer;
use Leads\Notifier;
use Leads\RateLimiter;
use Leads\Validate;
use Leads\View;

$opts = getopt('', ['date:', 'dry-run']);
$dry = isset($opts['dry-run']);
$day = Validate::date($opts['date'] ?? '') ?? date('Y-m-d', strtotime('yesterday'));
$from = $day . ' 00:00:00';
$to = date('Y-m-d', strtotime($day . ' +1 day')) . ' 00:00:00';
$out = static function (string $s): void {
    echo '[' . date('H:i:s') . "] $s\n";
};
/* Stealth mode (STEALTH file in the app root): no email or sheet sync; local backup + retention still run. */
$stealth = is_file(dirname(__DIR__) . '/STEALTH');
if ($stealth) {
    $out('stealth: emails skipped');
}

/* 1. retry failed notifications */
$retried = ($dry || $stealth) ? 0 : Notifier::retryFailedEmails();
$out("notification retries ok: $retried");

/* 2. digest */
$leads = Db::all('SELECT * FROM leads WHERE created_at >= ? AND created_at < ? ORDER BY created_at', [$from, $to]);
$overdue = Db::all("SELECT l.*, u.username AS assignee FROM leads l LEFT JOIN admin_users u ON u.id = l.assigned_to WHERE l.follow_up_at IS NOT NULL AND l.follow_up_at <= ? AND l.status NOT IN ('Booked', 'Junk') ORDER BY l.follow_up_at LIMIT 100", [Db::now()]);
$open = (int) Db::val("SELECT COUNT(*) FROM leads WHERE status = 'New'");
$byForm = [];
$byStatus = [];
foreach ($leads as $l) {
    $byForm[$l['source_form']] = ($byForm[$l['source_form']] ?? 0) + 1;
    $byStatus[$l['status']] = ($byStatus[$l['status']] ?? 0) + 1;
}
arsort($byForm);
$nice = date('D, d M Y', strtotime($day));
$link = static function (int $id): string {
    return Notifier::adminUrl('lead.php?id=' . $id);
};

$text = "Biocity leads — daily digest for $nice\n\n"
    . count($leads) . " new leads · $open still marked New · " . count($overdue) . " overdue follow-ups\n\n";
foreach ($byForm as $k => $n) {
    $text .= '  ' . (Leads::FORMS[$k] ?? $k) . ": $n\n";
}
$text .= "\nLeads received:\n";
foreach ($leads as $l) {
    $text .= sprintf("  #%d %s  %s  %s  %s  [%s]\n", $l['id'], date('H:i', strtotime($l['created_at'])), $l['name'] ?? '—', $l['phone'] ?? ($l['email'] ?? ''), Leads::FORMS[$l['source_form']] ?? '', $l['status']);
}
$text .= "\nOverdue follow-ups:\n";
foreach ($overdue as $l) {
    $text .= sprintf("  #%d due %s  %s  %s  (%s)\n", $l['id'], date('d M H:i', strtotime($l['follow_up_at'])), $l['name'] ?? '—', $l['phone'] ?? '', $l['assignee'] ?? 'unassigned');
}
$text .= "\nDashboard: " . Notifier::adminUrl('') . "\n";

$td = 'padding:8px 10px;border-bottom:1px solid #e3efe8;font-size:13px;color:#062e1c';
$th = 'padding:8px 10px;border-bottom:2px solid #cfe5d8;font-size:11px;text-transform:uppercase;letter-spacing:.6px;color:#4b6358;text-align:left';
$rowsHtml = '';
foreach ($leads as $l) {
    $rowsHtml .= '<tr><td style="' . $td . '"><a href="' . View::h($link((int) $l['id'])) . '" style="color:#059669;font-weight:700">#' . (int) $l['id'] . '</a></td><td style="' . $td . '">' . date('H:i', strtotime($l['created_at']))
        . '</td><td style="' . $td . ';font-weight:600">' . View::h($l['name'] ?? '—') . '</td><td style="' . $td . '">' . View::h($l['phone'] ?? ($l['email'] ?? '')) . '</td><td style="' . $td . '">'
        . View::h(Leads::FORMS[$l['source_form']] ?? '') . '</td><td style="' . $td . '">' . View::h($l['utm_source'] ?? 'direct') . '</td><td style="' . $td . '">' . View::h($l['status']) . '</td></tr>';
}
$overHtml = '';
foreach ($overdue as $l) {
    $overHtml .= '<tr><td style="' . $td . '"><a href="' . View::h($link((int) $l['id'])) . '" style="color:#059669;font-weight:700">#' . (int) $l['id'] . '</a></td><td style="' . $td . ';color:#b91c1c;font-weight:700">'
        . date('d M, g:i A', strtotime($l['follow_up_at'])) . '</td><td style="' . $td . ';font-weight:600">' . View::h($l['name'] ?? '—') . '</td><td style="' . $td . '">' . View::h($l['phone'] ?? '') . '</td><td style="' . $td . '">' . View::h($l['assignee'] ?? 'unassigned') . '</td></tr>';
}
$chips = '';
foreach ($byForm as $k => $n) {
    $chips .= '<span style="display:inline-block;margin:0 6px 6px 0;padding:5px 11px;border-radius:100px;background:#e6f4ec;color:#065f46;font-size:12px;font-weight:700">' . View::h(Leads::FORMS[$k] ?? $k) . ': ' . $n . '</span>';
}
$stat = static function (string $v, string $label, string $col = '#062e1c'): string {
    return '<td style="padding:14px;text-align:center;border:1px solid #e3efe8;border-radius:12px"><div style="font-size:26px;font-weight:800;color:' . $col . '">' . $v . '</div><div style="font-size:12px;color:#4b6358">' . $label . '</div></td>';
};
$html = '<!doctype html><html><body style="margin:0;background:#eef6f0;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">'
    . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:720px;background:#fff;border-radius:18px;border:1px solid #d6e9dd;overflow:hidden">'
    . '<tr><td style="background:#059669;color:#fff;padding:18px 22px"><div style="font-size:12px;letter-spacing:1px;text-transform:uppercase;opacity:.85">Biocity Healthcare · Daily digest</div><div style="font-size:20px;font-weight:800;margin-top:4px">' . View::h($nice) . '</div></td></tr>'
    . '<tr><td style="padding:18px 22px"><table role="presentation" width="100%" cellspacing="8"><tr>' . $stat((string) count($leads), 'new leads') . $stat((string) $open, 'still “New”') . $stat((string) count($overdue), 'overdue follow-ups', count($overdue) ? '#b91c1c' : '#062e1c') . '</tr></table>'
    . '<div style="margin-top:12px">' . $chips . '</div>'
    . '<h3 style="font-size:15px;margin:18px 0 6px;color:#062e1c">Leads received</h3>'
    . ($rowsHtml ? '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><th style="' . $th . '">#</th><th style="' . $th . '">Time</th><th style="' . $th . '">Name</th><th style="' . $th . '">Contact</th><th style="' . $th . '">Form</th><th style="' . $th . '">Source</th><th style="' . $th . '">Status</th></tr>' . $rowsHtml . '</table>' : '<p style="color:#4b6358;font-size:13px">No leads that day.</p>')
    . '<h3 style="font-size:15px;margin:22px 0 6px;color:#062e1c">Overdue follow-ups</h3>'
    . ($overHtml ? '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><th style="' . $th . '">#</th><th style="' . $th . '">Due</th><th style="' . $th . '">Name</th><th style="' . $th . '">Phone</th><th style="' . $th . '">Owner</th></tr>' . $overHtml . '</table>' : '<p style="color:#4b6358;font-size:13px">Nothing overdue — nice.</p>')
    . '<p style="margin-top:22px"><a href="' . View::h(Notifier::adminUrl('')) . '" style="display:inline-block;padding:11px 20px;border-radius:100px;background:#059669;color:#fff;text-decoration:none;font-weight:700;font-size:14px">Open dashboard</a></p>'
    . '</td></tr></table><div style="font-size:11px;color:#6b8478;margin-top:12px">Contains personal data — do not forward outside Biocity.</div></td></tr></table></body></html>';

$attachments = [];
if (Config::get('DAILY_BACKUP_EMAIL') && $leads) {
    $attachments[] = ['biocity-leads-' . $day . '.csv', 'text/csv', Leads::csv($leads)];
}
$to = Config::list('DIGEST_TO') ?: Config::list('NOTIFY_TO');
$mailer = Mailer::fromConfig();
if ($dry) {
    $out('dry run — digest not sent');
    echo $text;
} elseif ($stealth) {
    $out('digest skipped (stealth)');
} elseif ($mailer && $to) {
    try {
        $mailer->send($to, 'Biocity leads digest — ' . $nice . ' · ' . count($leads) . ' new, ' . count($overdue) . ' overdue', $html, $text, ['attachments' => $attachments]);
        $out('digest sent to ' . implode(', ', $to));
    } catch (\Throwable $e) {
        $out('digest FAILED: ' . $e->getMessage());
        error_log('digest: ' . $e->getMessage());
    }
} else {
    $out('digest skipped (email or recipients not configured)');
}

/* 3. full backup: every lead (current state) + every note, gzipped CSV → storage/backups/ and/or BACKUP_TO */
$keep = Config::int('BACKUP_KEEP', 14);
$backupTo = Config::list('BACKUP_TO');
if ($keep > 0 || $backupTo) {
    try {
        $stamp = date('Y-m-d');
        $backup = Backup::build($stamp);
        $sizes = implode(', ', array_map(static function (array $f): string {
            return $f[0] . ' ' . round(strlen($f[2]) / 1024, 1) . ' KB';
        }, $backup['files']));
        if ($dry) {
            $out("dry run — full backup built, not saved/sent: {$backup['leads']} leads, {$backup['notes']} notes ($sizes)");
        } else {
            if ($keep > 0) {
                Backup::store($backup['files'], $keep);
                $out("full backup saved to storage/backups ({$backup['leads']} leads, {$backup['notes']} notes; keeping last $keep): $sizes");
            }
            if ($backupTo && $stealth) {
                $out('full backup email skipped (stealth)');
            } elseif ($backupTo && $mailer) {
                Backup::email($mailer, $backupTo, $backup['files'], $stamp, $backup['leads']);
                $out('full backup emailed to ' . implode(', ', $backupTo));
            } elseif ($backupTo) {
                $out('full backup email skipped (email not configured)');
            }
        }
    } catch (\Throwable $e) {
        $out('full backup FAILED: ' . $e->getMessage());
        error_log('backup: ' . $e->getMessage());
    }
} else {
    $out('full backup off (BACKUP_KEEP 0 and BACKUP_TO empty)');
}

/* 4. optional Google Sheet daily sync */
if (!$dry && !$stealth && Config::str('GOOGLE_SHEET_WEBHOOK') !== '' && $leads) {
    try {
        $cols = array_flip(['id', 'created_at', 'source_form', 'status', 'name', 'phone', 'email', 'city', 'package', 'utm_source', 'utm_campaign']);
        $rows = array_map(static function (array $l) use ($cols): array {
            return array_intersect_key($l, $cols);
        }, $leads);
        Notifier::sheetPost(['action' => 'daily', 'date' => $day, 'rows' => $rows]);
        $out('sheet sync ok (' . count($rows) . ' rows)');
    } catch (\Throwable $e) {
        $out('sheet sync FAILED: ' . $e->getMessage());
    }
}

/* 5. retention + housekeeping */
if (!$dry) {
    $n = Leads::applyRetention();
    $rl = RateLimiter::cleanup();
    $au = Audit::cleanup();
    Audit::log('cron_daily', null, "digest $day: " . count($leads) . " leads; retention: $n; ratelimit rows: $rl; audit pruned: $au", ['id' => null, 'username' => 'cron']);
    $out("retention (" . Config::str('RETENTION_MODE', 'anonymise') . ", >" . Config::int('RETENTION_DAYS', 365) . " days): $n leads · rate-limit rows cleared: $rl · audit rows pruned: $au");
}
