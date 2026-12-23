<?php
declare(strict_types=1);

require __DIR__ . '/_init.php';

use Leads\Auth;
use Leads\Audit;
use Leads\Http;
use Leads\Leads;
use Leads\Validate;
use Leads\View;

$me = Auth::require();
Auth::checkCsrf();

$json = wants_json();
$reply = static function (bool $ok, string $msg, string $back) use ($json): never {
    if ($json) {
        Http::json($ok ? 200 : 400, ['ok' => $ok, ($ok ? 'message' : 'error') => $msg]);
    }
    if ($msg !== '') {
        View::flash($ok ? 'ok' : 'err', $msg);
    }
    Http::redirect($back);
};
$do = (string) ($_POST['do'] ?? '');

/* ── bulk actions on selected rows ─────────────────────────────────────── */
if ($do === 'bulk') {
    $back = back_url($_POST['back'] ?? '', 'index.php');
    $ids = array_slice(array_values(array_unique(array_filter(array_map('intval', (array) ($_POST['ids'] ?? []))))), 0, 500);
    $op = (string) ($_POST['op'] ?? '');
    if (!$ids) {
        $reply(false, 'Select at least one lead first.', $back);
    }
    $done = 0;
    $skipped = 0;
    foreach ($ids as $id) {
        $lead = Leads::find($id);
        if (!$lead || !Leads::canAccess($lead, $me)) {
            $skipped++;
            continue;
        }
        if ($op === 'status') {
            $s = (string) ($_POST['status'] ?? '');
            if (!in_array($s, Leads::STATUSES, true)) {
                $reply(false, 'Unknown status.', $back);
            }
            $done += Leads::setStatus($id, $s, $me, ($_POST['lost_reason'] ?? '') ?: null) ? 1 : 0;
        } elseif ($op === 'assign') {
            $raw = (string) ($_POST['user'] ?? '');
            $uid = $raw === 'none' ? null : ($raw === 'me' ? (int) $me['id'] : (int) $raw);
            $done += Leads::assign($id, $uid ?: null, $me) ? 1 : 0;
        } else {
            $reply(false, 'Unknown bulk action.', $back);
        }
    }
    Audit::log('bulk_' . $op, null, $done . ' of ' . count($ids) . ' leads updated');
    $reply(true, "$done of " . count($ids) . ' leads updated' . ($skipped ? " ($skipped not accessible)" : '') . '.', $back);
}

/* ── single-lead actions ───────────────────────────────────────────────── */
$id = (int) ($_POST['id'] ?? 0);
$back = back_url($_POST['back'] ?? '', 'lead.php?id=' . $id);
$lead = Leads::find($id);
if (!$lead || !Leads::canAccess($lead, $me)) {
    if ($json) {
        Http::json(404, ['ok' => false, 'error' => 'Lead not found.']);
    }
    View::error(404, 'Lead not found.');
}

switch ($do) {
    case 'status':
        $s = (string) ($_POST['status'] ?? '');
        $reason = (string) ($_POST['lost_reason'] ?? '');
        if (!in_array($s, Leads::STATUSES, true)) {
            $reply(false, 'Unknown status.', $back);
        }
        if ($reason !== '' && !in_array($reason, Leads::LOST_REASONS, true)) {
            $reply(false, 'Unknown reason.', $back);
        }
        $changed = Leads::setStatus($id, $s, $me, $reason !== '' ? $reason : null);
        $reply(true, $changed ? "Lead #$id marked $s" . ($reason !== '' && in_array($s, ['Not reachable', 'Junk'], true) ? " · $reason" : '') . '.' : '', $back);
        // no break: $reply never returns
    case 'assign':
        $raw = (string) ($_POST['user'] ?? '');
        $uid = $raw === '' ? null : ($raw === 'me' ? (int) $me['id'] : (int) $raw);
        $reply(true, Leads::assign($id, $uid, $me) ? 'Assignment saved.' : '', $back);
        // no break
    case 'follow_up':
        $preset = (string) ($_POST['preset'] ?? '');
        $presets = [
            '1h' => strtotime('+1 hour'),
            'tonight' => strtotime('today 18:30'),
            'tomorrow' => strtotime('tomorrow 10:00'),
            '3d' => strtotime('+3 days 10:00'),
            'week' => strtotime('next monday 10:00'),
            'snooze' => max(time(), strtotime((string) ($lead['follow_up_at'] ?? 'now'))) + 86400,
        ];
        if (!empty($_POST['clear']) || $preset === 'done') {
            $at = null;
        } elseif (isset($presets[$preset])) {
            $at = date('Y-m-d H:i:00', $preset === 'tonight' && $presets['tonight'] < time() ? strtotime('tomorrow 18:30') : $presets[$preset]);
        } else {
            $at = Validate::datetimeLocal($_POST['follow_up_at'] ?? '');
            if ($at === null) {
                $reply(false, 'Pick a valid date and time.', $back);
            }
        }
        $changed = Leads::setFollowUp($id, $at, $me);
        $reply(true, $changed ? ($at ? 'Follow-up set for ' . date('D d M, g:i A', strtotime($at)) . '.' : ($preset === 'done' ? 'Follow-up marked done.' : 'Follow-up cleared.')) : '', $back);
        // no break
    case 'note':
        if (Leads::note($id, (string) ($_POST['note'] ?? ''), $me)) {
            $reply(true, 'Note added.', $back);
        }
        $reply(false, 'Write something before adding a note.', $back);
        // no break
    default:
        if ($json) {
            Http::json(400, ['ok' => false, 'error' => 'Unknown action.']);
        }
        View::error(400, 'Unknown action.');
}
