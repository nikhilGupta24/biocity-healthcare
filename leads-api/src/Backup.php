<?php
declare(strict_types=1);

namespace Leads;

/**
 * Full backup for cron-daily: every lead in its current state + every lead note, as two gzipped CSVs.
 * Written to storage/backups/ (newest BACKUP_KEEP runs kept) and/or emailed to BACKUP_TO.
 */
final class Backup
{
    public const LEAD_COLUMNS = ['id', 'created_at', 'updated_at', 'source_form', 'status', 'assignee_username', 'assignee_name', 'follow_up_at',
        'note_count', 'last_note_at', 'last_note', 'notes', 'name', 'phone', 'email', 'city', 'package', 'cart_json', 'message',
        'consent_contact', 'consent_marketing', 'consent_version', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
        'gclid', 'fbclid', 'referrer', 'page_url', 'submit_count', 'notify_status', 'notified_at', 'anonymised_at'];
    public const NOTE_COLUMNS = ['id', 'lead_id', 'created_at', 'kind', 'username', 'body'];
    private const PREFIXES = ['biocity-leads-full-', 'biocity-lead-notes-'];
    private const MAX_EMAIL_BYTES = 15 * 1024 * 1024;

    public static function dir(): string
    {
        return ROOT . '/storage/backups';
    }

    /** @return array{files: list<array{0:string,1:string,2:string}>, leads: int, notes: int} files: [filename, mime, gzip bytes] */
    public static function build(string $stamp): array
    {
        if (!function_exists('gzencode')) {
            throw new \RuntimeException('backup needs the PHP zlib extension');
        }
        $leads = Db::all(
            'SELECT l.*, u.username AS assignee_username, u.display_name AS assignee_name,
                    (SELECT COUNT(*) FROM lead_notes n WHERE n.lead_id = l.id) AS note_count,
                    (SELECT MAX(n.created_at) FROM lead_notes n WHERE n.lead_id = l.id) AS last_note_at
             FROM leads l LEFT JOIN admin_users u ON u.id = l.assigned_to ORDER BY l.id'
        );
        $notes = Db::all('SELECT n.id, n.lead_id, n.created_at, n.kind, u.username, n.body FROM lead_notes n LEFT JOIN admin_users u ON u.id = n.user_id ORDER BY n.lead_id, n.created_at, n.id');
        $last = [];
        foreach ($notes as $n) {
            if ($n['kind'] === 'note') {
                $last[(int) $n['lead_id']] = mb_substr((string) $n['body'], 0, 300);
            }
        }
        foreach ($leads as &$l) {
            $l['last_note'] = $last[(int) $l['id']] ?? '';
        }
        unset($l);
        return [
            'files' => [
                [self::PREFIXES[0] . $stamp . '.csv.gz', 'application/gzip', (string) gzencode(Leads::csv($leads, self::LEAD_COLUMNS), 9)],
                [self::PREFIXES[1] . $stamp . '.csv.gz', 'application/gzip', (string) gzencode(Leads::csv($notes, self::NOTE_COLUMNS), 9)],
            ],
            'leads' => count($leads),
            'notes' => count($notes),
        ];
    }

    /** Writes the files (0600) and prunes older runs. @return list<string> written paths */
    public static function store(array $files, int $keep): array
    {
        $dir = self::dir();
        if (!is_dir($dir) && !@mkdir($dir, 0700, true) && !is_dir($dir)) {
            throw new \RuntimeException('cannot create storage/backups');
        }
        @chmod($dir, 0700);
        $paths = [];
        foreach ($files as [$name, , $bytes]) {
            $path = $dir . '/' . $name;
            $tmp = $path . '.tmp';
            if (@file_put_contents($tmp, $bytes, LOCK_EX) === false || !@chmod($tmp, 0600) || !@rename($tmp, $path)) {
                @unlink($tmp);
                throw new \RuntimeException('cannot write ' . $name);
            }
            $paths[] = $path;
        }
        self::prune($keep);
        return $paths;
    }

    /** Keeps the newest $keep files of each kind (names sort by date). @return int files deleted */
    public static function prune(int $keep): int
    {
        $deleted = 0;
        foreach (self::PREFIXES as $prefix) {
            $files = glob(self::dir() . '/' . $prefix . '*.csv.gz') ?: [];
            sort($files);
            foreach (array_slice($files, 0, max(0, count($files) - max(1, $keep))) as $old) {
                $deleted += @unlink($old) ? 1 : 0;
            }
        }
        return $deleted;
    }

    /** @param list<string> $to */
    public static function email(Mailer $mailer, array $to, array $files, string $stamp, int $leadCount): void
    {
        $size = array_sum(array_map(static fn ($f) => strlen($f[2]), $files));
        $text = "Biocity leads — full backup $stamp\n\n"
            . "$leadCount leads (all, current status / owner / follow-up / notes) + every lead note, as gzipped CSV (UTF-8, opens in Excel after unzipping).\n\n"
            . "Contains personal data — store only in Biocity's restricted drive and delete older copies.\n";
        $atts = $files;
        if ($size > self::MAX_EMAIL_BYTES) {
            $atts = [];
            $text .= "\nThe backup is too large to attach (" . round($size / 1048576, 1) . " MB). It was saved on the server in storage/backups/.\n";
        }
        $html = '<div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;font-size:14px;color:#062e1c">'
            . nl2br(View::h($text)) . '</div>';
        $mailer->send($to, 'Biocity leads — full backup ' . $stamp . ' · ' . $leadCount . ' leads', $html, $text, ['attachments' => $atts]);
    }
}
