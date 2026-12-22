<?php
declare(strict_types=1);

require __DIR__ . '/_init.php';

use Leads\Auth;
use Leads\Http;
use Leads\Leads;
use Leads\Validate;
use Leads\View;

$me = Auth::require();
Auth::checkCsrf();

$id = (int) ($_POST['id'] ?? 0);
$back = back_url($_POST['back'] ?? '', 'lead.php?id=' . $id);
if (!Leads::find($id)) {
    View::error(404, 'Lead not found.');
}

switch ((string) ($_POST['do'] ?? '')) {
    case 'status':
        $s = (string) ($_POST['status'] ?? '');
        if (!in_array($s, Leads::STATUSES, true)) {
            View::flash('err', 'Unknown status.');
        } elseif (Leads::setStatus($id, $s, $me)) {
            View::flash('ok', "Lead #$id marked $s.");
        }
        break;
    case 'assign':
        $uid = ($_POST['user'] ?? '') === '' ? null : (int) $_POST['user'];
        if (Leads::assign($id, $uid, $me)) {
            View::flash('ok', 'Assignment saved.');
        }
        break;
    case 'follow_up':
        $at = !empty($_POST['clear']) ? null : Validate::datetimeLocal($_POST['follow_up_at'] ?? '');
        if (empty($_POST['clear']) && $at === null) {
            View::flash('err', 'Pick a valid date and time.');
        } elseif (Leads::setFollowUp($id, $at, $me)) {
            View::flash('ok', $at ? 'Follow-up scheduled.' : 'Follow-up cleared.');
        }
        break;
    case 'note':
        if (Leads::note($id, (string) ($_POST['note'] ?? ''), $me)) {
            View::flash('ok', 'Note added.');
        } else {
            View::flash('err', 'Write something before adding a note.');
        }
        break;
    default:
        View::error(400, 'Unknown action.');
}
Http::redirect($back);
