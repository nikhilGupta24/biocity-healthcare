<?php
/*
 * LOCAL DEVELOPMENT ONLY — fills the dashboard with realistic FAKE leads so the insights have something to show.
 *
 *   php bin/seed-demo.php --i-know-this-is-local [--count=600] [--days=120] [--seed=42]
 *   php bin/seed-demo.php --i-know-this-is-local --purge
 *
 * Refuses to run unless the flag is passed AND the database host is 127.0.0.1/localhost AND BASE_URL is local.
 * Seeded leads carry consent_version 'seed-demo' (+ @example.test emails, 90000xxxxx phones); demo staff are
 * demo_* users with @example.test emails. --purge removes exactly those. Seeding purges earlier demo rows first.
 * Demo staff passwords: BIOCITY_DEMO_PASSWORD env var if set, otherwise random (unusable).
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require __DIR__ . '/../src/bootstrap.php';

use Leads\Auth;
use Leads\Config;
use Leads\Db;
use Leads\Leads;

const MARK = 'seed-demo';

$args = array_slice($argv, 1);
$opt = ['count' => 600, 'days' => 120, 'seed' => 0];
foreach ($args as $a) {
    if (preg_match('/^--(count|days|seed)=(\d+)$/', $a, $m)) {
        $opt[$m[1]] = (int) $m[2];
    }
}
$die = static function (string $msg): never {
    fwrite(STDERR, "seed-demo: $msg\n");
    exit(1);
};

/* ── guards ─────────────────────────────────────────────────────────────── */
if (!in_array('--i-know-this-is-local', $args, true)) {
    $die('refusing to run without --i-know-this-is-local (this writes fake leads).');
}
$dsn = Config::str('DB_DSN');
if (!preg_match('/^mysql:/i', $dsn) || !preg_match('/(?:^|[;:])host=([^;]+)/i', $dsn, $hm) || !in_array(strtolower(trim($hm[1])), ['127.0.0.1', 'localhost', '::1'], true)) {
    $die('refusing: DB_DSN host must be 127.0.0.1 or localhost (a MySQL/MariaDB on this machine).');
}
/* Hostinger's MySQL host is also "localhost", so the web-facing settings must look local too. */
$base = Config::str('BASE_URL');
$baseHost = strtolower((string) parse_url($base, PHP_URL_HOST));
if (!in_array($baseHost, ['127.0.0.1', 'localhost', '::1'], true)) {
    $die('refusing: BASE_URL must be http://127.0.0.1… or http://localhost… (got "' . $baseHost . '").');
}
if (Config::get('COOKIE_SECURE', true)) {
    $die('refusing: COOKIE_SECURE is on, which means a production-style config.');
}
if (preg_match('/biocityhealthcare|dbname=u\d+_/i', $dsn . ' ' . $base)) {
    $die('refusing: configuration looks like a hosting (production) database.');
}

/* ── purge ──────────────────────────────────────────────────────────────── */
$purge = static function (): array {
    $ids = array_map(static fn ($r) => (int) $r['id'], Db::all('SELECT id FROM leads WHERE consent_version = ?', [MARK]));
    foreach (array_chunk($ids, 500) as $chunk) {
        $in = implode(',', array_fill(0, count($chunk), '?'));
        Db::exec("DELETE FROM audit_log WHERE lead_id IN ($in)", $chunk);
        Db::exec("DELETE FROM leads WHERE id IN ($in)", $chunk);
    }
    $users = Db::exec("DELETE FROM admin_users WHERE username LIKE 'demo\\_%' AND email LIKE '%@example.test'");
    return [count($ids), $users];
};
if (in_array('--purge', $args, true)) {
    [$n, $u] = $purge();
    echo "Purged $n demo leads and $u demo users.\n";
    exit(0);
}

/* ── data ───────────────────────────────────────────────────────────────── */
mt_srand($opt['seed'] ?: random_int(1, PHP_INT_MAX));
$rnd = static fn (): float => mt_rand() / mt_getrandmax();
$pick = static function (array $weighted) use ($rnd) {
    $total = array_sum($weighted);
    $r = $rnd() * $total;
    foreach ($weighted as $k => $w) {
        if (($r -= $w) <= 0) {
            return $k;
        }
    }
    return array_key_last($weighted);
};
$one = static fn (array $xs) => $xs[mt_rand(0, count($xs) - 1)];

$catalog = json_decode((string) @file_get_contents(dirname(__DIR__, 2) . '/assets/data/catalog.json'), true);
$packages = [];
foreach ($catalog['sections'] ?? [] as $s) {
    foreach ($s['packages'] ?? [] as $p) {
        if (!empty($p['name']) && !empty($p['offer_price'])) {
            $packages[] = ['name' => (string) $p['name'], 'price' => (int) $p['offer_price'], 'key' => 'p' . ($p['num'] ?? count($packages) + 1)];
        }
    }
}
$tests = [];
foreach ($catalog['tests'] ?? [] as $t) {
    if (!empty($t['name']) && !empty($t['offer_price']) && ($t['status'] ?? 'Active') === 'Active' && $t['offer_price'] < 3000) {
        $tests[] = ['name' => (string) $t['name'], 'price' => (int) $t['offer_price'], 'key' => 't' . ($t['code'] ?? '')];
    }
}
if (!$packages) {
    $die('assets/data/catalog.json not found or has no packages.');
}
/* popular packages get picked far more often */
$pkgWeights = [];
foreach ($packages as $i => $p) {
    $pkgWeights[$i] = $i < 6 ? 14 - $i * 2 : ($p['price'] < 2500 ? 1.4 : 0.6);
}

$first = ['Aarav', 'Vivaan', 'Aditya', 'Arjun', 'Rohan', 'Karan', 'Rahul', 'Amit', 'Sanjay', 'Vikram', 'Manish', 'Deepak', 'Harpreet', 'Gurpreet', 'Jaspreet',
    'Ankit', 'Nikhil', 'Saurabh', 'Rajesh', 'Suresh', 'Mohit', 'Varun', 'Ishaan', 'Kabir', 'Yash', 'Priya', 'Anjali', 'Neha', 'Pooja', 'Sneha', 'Kavya',
    'Ananya', 'Diya', 'Meera', 'Ritu', 'Sunita', 'Kiran', 'Simran', 'Manpreet', 'Navneet', 'Shalini', 'Rekha', 'Asha', 'Nisha', 'Swati', 'Tanvi', 'Aisha',
    'Farhan', 'Imran', 'Zoya', 'Sana', 'Lakshmi', 'Geeta', 'Bhavna', 'Payal', 'Komal', 'Vandana', 'Rakesh', 'Naveen', 'Pankaj', 'Gaurav', 'Tarun', 'Sahil'];
$last = ['Sharma', 'Verma', 'Gupta', 'Singh', 'Kumar', 'Agarwal', 'Jain', 'Bansal', 'Mittal', 'Malhotra', 'Kapoor', 'Khanna', 'Chopra', 'Arora', 'Sethi',
    'Gill', 'Sandhu', 'Dhillon', 'Grewal', 'Yadav', 'Chauhan', 'Rathore', 'Shekhawat', 'Meena', 'Saini', 'Tiwari', 'Mishra', 'Pandey', 'Srivastava',
    'Tripathi', 'Dubey', 'Rastogi', 'Goyal', 'Garg', 'Ahuja', 'Bhatia', 'Khan', 'Qureshi', 'Rawat', 'Negi', 'Bisht', 'Joshi', 'Sood', 'Thakur'];
$cities = ['Delhi' => 22, 'Noida' => 12, 'Gurugram' => 11, 'Ghaziabad' => 8, 'Faridabad' => 6, 'Greater Noida' => 4, 'Lucknow' => 5, 'Kanpur' => 2,
    'Meerut' => 2, 'Agra' => 2, 'Ludhiana' => 3, 'Chandigarh' => 4, 'Mohali' => 2, 'Amritsar' => 2, 'Jalandhar' => 1.5, 'Panipat' => 1.5, 'Karnal' => 1.5,
    'Rohtak' => 1, 'Sonipat' => 1.5, 'Jaipur' => 4, 'Udaipur' => 1, 'Jodhpur' => 1, 'Kota' => 1];
$forms = ['booking' => 30, 'cart' => 14, 'callback' => 21, 'contact' => 10, 'newsletter_home' => 15, 'newsletter_blog' => 10];
$site = 'https://web.biocityhealthcare.com/';
$pagesFor = [
    'booking' => ['' => 5, 'pages/full-body-checkup.html' => 5, 'pages/preventive-health-checkup.html' => 3, 'pages/catalog.html' => 3, 'pages/test-vitamin-d.html' => 1.5,
        'pages/test-lipid-profile.html' => 1.2, 'pages/test-cbc.html' => 1, 'pages/condition-diabetes.html' => 1.5, 'pages/test-blood-sugar.html' => 1],
    'cart' => ['pages/catalog.html' => 6, 'pages/full-body-checkup.html' => 2, 'pages/test-kidney-kft.html' => 1, 'pages/test-haemoglobin.html' => 1],
    'callback' => ['' => 6, 'pages/full-body-checkup.html' => 2, 'pages/about-us.html' => 1, 'pages/catalog.html' => 2, 'pages/contact.html' => 1],
    'contact' => ['pages/contact.html' => 1],
    'newsletter_home' => ['' => 1],
    'newsletter_blog' => ['pages/blog.html' => 3, 'pages/blog-vitamin-d-deficiency.html' => 2, 'pages/blog-pcos-diet-plan-what-to-eat-and-avoid.html' => 2,
        'pages/blog-thyroid-test-in-pregnancy.html' => 1.5, 'pages/blog-managing-anemia-naturally-diet-lifestyle-tips.html' => 1.2, 'pages/blog-womens-health-checkup-at-home.html' => 1],
];
/* channel → [weight, utm_source, utm_medium, campaigns, click id, referrer, booking bias, junk bias] */
$channels = [
    'google_cpc' => [30, 'google', 'cpc', ['search_fullbody_ncr', 'search_brand', 'pmax_winter_wellness', 'search_vitd_tests'], 'gclid', null, 1.25, 0.8],
    'facebook_paid' => [18, 'facebook', 'paid', ['winter_wellness_dec', 'fullbody_759_offer', 'women_health_week'], 'fbclid', null, 0.8, 1.9],
    'instagram' => [9, 'instagram', 'social', ['reels_fullbody', 'bio_link'], 'fbclid', null, 0.85, 1.4],
    'organic' => [18, null, null, [], null, 'https://www.google.com/', 1.1, 0.7],
    'direct' => [15, null, null, [], null, null, 1.05, 0.9],
    'whatsapp' => [10, 'whatsapp', 'chat', ['broadcast_dec', 'status_share', 'family_referral'], null, null, 1.5, 0.5],
];
$uaMobile = ['Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (Linux; Android 13; Redmi Note 12) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36',
    'Mozilla/5.0 (Linux; Android 14; CPH2581) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36'];
$uaDesktop = ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15'];
$uaTablet = ['Mozilla/5.0 (iPad; CPU OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (Linux; Android 13; SM-X205) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'];
$hourW = [0.3, 0.15, 0.1, 0.08, 0.1, 0.3, 1.0, 2.2, 3.6, 4.6, 5.0, 4.6, 3.8, 3.4, 3.2, 3.0, 3.1, 3.6, 4.4, 5.2, 5.4, 4.4, 2.6, 1.0];
$dowW = [1 => 1.15, 2 => 1.0, 3 => 0.95, 4 => 0.95, 5 => 0.9, 6 => 1.05, 7 => 1.35]; // ISO: Mon=1 … Sun=7
$messages = ['Do you offer home sample collection in my area?', 'What is the fasting requirement for this test?', 'Need reports by Saturday, please call after 6 PM.',
    'Is there a discount for senior citizens?', 'Booking for my parents, both 60+.', 'Can I get the report on WhatsApp?', 'Please call in the morning.',
    'Want to know which package is best for thyroid and vitamin D.', 'Need a corporate health camp quote for 40 employees.', 'Is NABL accreditation available?'];
$noteTexts = ['Called — asked to call back in the evening.', 'Shared package details on WhatsApp.', 'Confirmed home collection slot 7:30 AM.',
    'Customer comparing prices with another lab.', 'Asked for senior citizen discount — offered 10%.', 'Requested fasting instructions, sent PDF.',
    'Wants to book for whole family (4 people).', 'Phone switched off, will retry tomorrow.', 'Interested, will confirm after salary day.',
    'Booked via phone, payment on collection.', 'Number busy twice.', 'Rescheduled to Sunday morning.'];

/* ── demo staff ─────────────────────────────────────────────────────────── */
[$purgedLeads] = $purge();
$pw = getenv('BIOCITY_DEMO_PASSWORD') ?: bin2hex(random_bytes(24));
$staff = [];
foreach ([['demo_anita', 'Anita Sharma', 1.0], ['demo_rohit', 'Rohit Verma', 2.2], ['demo_simran', 'Simran Kaur', 4.0]] as [$u, $name, $speed]) {
    $id = Db::insert('admin_users', [
        'username' => $u, 'display_name' => $name, 'email' => $u . '@example.test', 'password_hash' => Auth::hashPassword($pw),
        'role' => 'staff', 'active' => 1, 'created_at' => Db::now(-86400 * ($opt['days'] + 5)), 'updated_at' => Db::now(),
    ]);
    $staff[$id] = ['name' => $name, 'speed' => $speed, 'conv' => [1.15, 1.0, 0.85][count($staff)]];
}
$staffIds = array_keys($staff);
$adminId = (int) (Db::val("SELECT id FROM admin_users WHERE role = 'admin' AND active = 1 ORDER BY id LIMIT 1") ?? 0) ?: null;

/* ── timestamps with growth, weekday and hour-of-day patterns ───────────── */
$now = time();
$dayW = [];
for ($d = $opt['days'] - 1; $d >= 0; $d--) {
    $ts = strtotime(date('Y-m-d', $now) . " -$d days");
    $growth = 0.55 + 0.9 * (1 - $d / max(1, $opt['days']));
    $promo = ($d >= 20 && $d <= 27) ? 1.6 : 1.0; // a past campaign burst
    $dayW[$ts] = $growth * $promo * $dowW[(int) date('N', $ts)];
}
$times = [];
while (count($times) < $opt['count']) {
    $day = $pick($dayW);
    $t = $day + 3600 * $pick($hourW) + mt_rand(0, 3599);
    if ($t < $now - 60) {
        $times[] = $t;
    }
}
sort($times);

$respond = static function (int $created, float $speed) use ($rnd): int {
    $h = (int) date('G', $created);
    if ($h < Leads::SLA_START_HOUR || $h >= Leads::SLA_END_HOUR) {
        $morning = strtotime(date('Y-m-d', $h >= Leads::SLA_END_HOUR ? $created + 86400 : $created) . ' 0' . Leads::SLA_START_HOUR . ':00:00');
        return $morning + (int) (60 * (10 + 200 * $rnd() * $speed));
    }
    $r = $rnd();
    $min = $r < 0.42 / $speed ? 1 + 4 * $rnd() : ($r < 0.75 ? 5 + 25 * $rnd() : ($r < 0.92 ? 30 + 90 * $rnd() : 120 + 600 * $rnd()));
    return $created + (int) (60 * $min * min(2.5, 0.6 + $speed * 0.35));
};
$fmt = static fn (int $t): string => date('Y-m-d H:i:s', $t);
$inrLabel = static fn (array $p): string => $p['name'] . ' — ₹' . Leads::inr($p['price']);

/* ── generate ───────────────────────────────────────────────────────────── */
$pdo = Db::pdo();
$pdo->beginTransaction();
$phones = [];
$stats = ['leads' => 0, 'notes' => 0];
foreach ($times as $created) {
    $form = $pick($forms);
    $news = Leads::isNewsletter($form);
    $ch = $pick(array_map(static fn ($c) => $c[0], $channels));
    [, $src, $med, $camps, $click, $ref, $bookBias, $junkBias] = $channels[$ch];
    if ($news && $ch === 'google_cpc' && $rnd() < 0.6) {
        $ch = 'organic';
        [, $src, $med, $camps, $click, $ref, $bookBias, $junkBias] = $channels[$ch];
    }
    $fn = $one($first);
    $ln = $one($last);
    $repeat = !$news && $phones && $rnd() < 0.07;
    if ($repeat) {
        [$phone, $fn, $ln] = $one(array_values($phones));
    } else {
        do {
            $phone = '90000' . str_pad((string) mt_rand(0, 99999), 5, '0', STR_PAD_LEFT);
        } while (isset($phones[$phone]));
        if (!$news) {
            $phones[$phone] = [$phone, $fn, $ln];
        }
    }
    $email = $news || $rnd() < 0.45 ? strtolower($fn . '.' . $ln . mt_rand(1, 99)) . '@example.test' : null;
    $devKind = $pick(['m' => 66, 'd' => 28, 't' => 6]);
    $ua = $one($devKind === 'm' ? $uaMobile : ($devKind === 'd' ? $uaDesktop : $uaTablet));
    $pkg = null;
    $cart = null;
    if ($form === 'booking' || ($form === 'callback' && $rnd() < 0.45)) {
        $pkg = $inrLabel($packages[$pick($pkgWeights)]);
    } elseif ($form === 'cart') {
        $items = [];
        $n = $pick([1 => 5, 2 => 3, 3 => 1.5, 4 => 0.5]);
        for ($i = 0; $i < $n; $i++) {
            $it = $rnd() < 0.55 || !$tests ? $packages[$pick($pkgWeights)] : $one($tests);
            $items[$it['key']] = ['key' => $it['key'], 'type' => $it['key'][0] === 'p' ? 'package' : 'test', 'name' => $it['name'], 'price' => $it['price']];
        }
        $cart = json_encode(array_values($items), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }
    $row = [
        'created_at' => $fmt($created), 'updated_at' => $fmt($created), 'source_form' => $form, 'page_url' => $site . $pick($pagesFor[$form]),
        'name' => $news && $rnd() < 0.7 ? null : "$fn $ln", 'phone' => $news ? null : $phone, 'email' => $email,
        'city' => $news ? null : $pick($cities), 'package' => $pkg, 'cart_json' => $cart, 'est_value_paise' => Leads::estimateValue($cart, $pkg),
        'message' => $form === 'contact' || ($form === 'callback' && $rnd() < 0.2) ? $one($messages) : null,
        'consent_contact' => $news ? 0 : 1, 'consent_marketing' => $news ? ($rnd() < 0.92 ? 1 : 0) : ($rnd() < 0.38 ? 1 : 0), 'consent_version' => MARK,
        'utm_source' => $src, 'utm_medium' => $med, 'utm_campaign' => $camps ? $one($camps) : null, 'utm_term' => null, 'utm_content' => null,
        'gclid' => $click === 'gclid' ? 'demo-' . bin2hex(random_bytes(8)) : null,
        'fbclid' => $click === 'fbclid' && $rnd() < 0.8 ? 'demo-' . bin2hex(random_bytes(8)) : null,
        'referrer' => $ref, 'ip_hash' => hash('sha256', random_bytes(16)), 'user_agent' => $ua, 'device' => Leads::device($ua),
        'status' => 'New', 'submit_count' => $rnd() < 0.05 ? 2 : 1, 'notify_status' => 'email: sent', 'notified_at' => $fmt($created + mt_rand(2, 9)),
    ];
    $id = Db::insert('leads', $row);
    $stats['leads']++;
    $notes = [];
    if ($row['submit_count'] > 1) {
        $notes[] = [$created + mt_rand(60, 500), null, 'system', 'Submitted again from ' . $row['page_url'] . ' — merged (duplicate within 10 min).'];
    }

    $age = ($now - $created) / 3600;
    $upd = [];
    if ($news) {
        if ($rnd() < 0.04) {
            $t = $created + mt_rand(3600, 86400 * 2);
            if ($t < $now) {
                $upd = ['status' => 'Junk', 'status_changed_at' => $fmt($t), 'lost_reason' => 'Spam / test entry'];
                $notes[] = [$t, $adminId, 'status', 'Status: New → Junk (reason: Spam / test entry)'];
            }
        }
    } else {
        $assignee = $rnd() < 0.08 && $adminId ? $adminId : $one($staffIds);
        $sp = $staff[$assignee]['speed'] ?? 1.5;
        $contact = $respond($created, $sp);
        $assignAt = min($contact - 30, $created + mt_rand(60, 900));
        $untouched = $contact > $now || ($age < 30 && $rnd() < 0.35) || $rnd() < 0.025;
        if ($untouched) {
            if ($age > 1 && $rnd() < 0.5) {
                $upd['assigned_to'] = $assignee;
                $notes[] = [min($now - 30, $assignAt), $adminId, 'assign', 'Assigned to ' . ($staff[$assignee]['name'] ?? 'Admin')];
            }
        } else {
            $upd['assigned_to'] = $assignee;
            $notes[] = [$assignAt, $adminId, 'assign', 'Assigned to ' . ($staff[$assignee]['name'] ?? 'Admin')];
            $conv = $staff[$assignee]['conv'] ?? 1.0;
            $junkP = 0.07 * $junkBias;
            $r = $rnd();
            if ($r < $junkP) {
                $reason = $pick(['Spam / test entry' => 3, 'Wrong number' => 3, 'Duplicate enquiry' => 2]);
                $upd += ['status' => 'Junk', 'status_changed_at' => $fmt($contact), 'lost_reason' => $reason];
                $notes[] = [$contact, $assignee, 'status', "Status: New → Junk (reason: $reason)"];
            } else {
                $upd['first_contacted_at'] = $fmt($contact);
                if ($rnd() < 0.17) {
                    $upd += ['status' => 'Not reachable', 'status_changed_at' => $fmt($contact)];
                    $notes[] = [$contact, $assignee, 'status', 'Status: New → Not reachable'];
                    $notes[] = [$contact + 60, $assignee, 'note', $one(['Phone switched off, will retry tomorrow.', 'Number busy twice.', 'No answer, sent WhatsApp.'])];
                    if ($rnd() < 0.55) {
                        $reason = $pick(['No answer after 3 attempts' => 6, 'Wrong number' => 1.5, 'Not interested' => 1]);
                        $t = $contact + mt_rand(86400, 86400 * 3);
                        if ($t < $now) {
                            $upd['lost_reason'] = $reason;
                            $upd['status_changed_at'] = $fmt($t);
                            $notes[] = [$t, $assignee, 'status', "Status: Not reachable (reason: $reason)"];
                        }
                    }
                } else {
                    $upd += ['status' => 'Contacted', 'status_changed_at' => $fmt($contact)];
                    $notes[] = [$contact, $assignee, 'status', 'Status: New → Contacted'];
                    if ($rnd() < 0.55) {
                        $notes[] = [$contact + mt_rand(60, 600), $assignee, 'note', $one($noteTexts)];
                    }
                    $bookP = 0.5 * $bookBias * $conv * ($form === 'cart' ? 1.25 : ($form === 'contact' ? 0.6 : 1));
                    $later = $contact + (int) (3600 * (0.2 + 60 * $rnd() ** 2));
                    if ($rnd() < $bookP && $later < $now) {
                        $upd['status'] = 'Booked';
                        $upd['booked_at'] = $upd['status_changed_at'] = $fmt($later);
                        $notes[] = [$later, $assignee, 'status', 'Status: Contacted → Booked'];
                    } elseif ($rnd() < 0.22 && $later < $now) {
                        $reason = $pick(['Price too high' => 3, 'Chose another lab' => 2.5, 'Already tested' => 2, 'Not interested' => 3, 'Outside service area' => 1]);
                        $upd += ['lost_reason' => $reason];
                        $upd['status'] = 'Not reachable';
                        $upd['status_changed_at'] = $fmt($later);
                        $notes[] = [$later, $assignee, 'status', "Status: Contacted → Not reachable (reason: $reason)"];
                    }
                }
                $st = $upd['status'] ?? 'New';
                if (in_array($st, ['Contacted', 'Not reachable'], true) && $rnd() < 0.62) {
                    $fu = $pick(['overdue' => 3, 'today' => 2, 'upcoming' => 4, 'past_done' => 1]);
                    $fuTs = match ($fu) {
                        'overdue' => $now - mt_rand(3600, 86400 * 4),
                        'today' => (int) date('G', $now) >= 20 ? $now + mt_rand(600, 2400)
                            : strtotime(date('Y-m-d', $now) . ' ' . mt_rand(max((int) date('G', $now) + 1, 9), 20) . ':' . $one(['00', '15', '30', '45'])),
                        'upcoming' => strtotime(date('Y-m-d', $now + 86400 * mt_rand(1, 10)) . ' ' . mt_rand(9, 19) . ':' . $one(['00', '30'])),
                        default => null,
                    };
                    if ($fuTs !== null && ($fu !== 'overdue' || $fuTs > $contact)) {
                        $upd['follow_up_at'] = $fmt($fuTs);
                        $notes[] = [min($now - 10, $contact + 120), $assignee, 'follow_up', 'Follow-up set for ' . date('d M Y, g:i A', $fuTs)];
                    }
                }
            }
        }
    }
    if ($notes) {
        $lastAt = max(array_map(static fn ($n) => $n[0], $notes));
        $upd['updated_at'] = $fmt(min($now, $lastAt));
        $text = array_values(array_filter($notes, static fn ($n) => $n[2] === 'note'));
        if ($text) {
            $upd['notes'] = end($text)[3];
        }
        foreach ($notes as [$at, $uid, $kind, $body]) {
            Db::insert('lead_notes', ['lead_id' => $id, 'user_id' => $uid, 'created_at' => $fmt(min($now, $at)), 'kind' => $kind, 'body' => $body]);
            $stats['notes']++;
        }
    }
    if ($upd) {
        Db::update('leads', $upd, 'id = ?', [$id]);
    }
}
$pdo->commit();

printf("Seeded %d demo leads, %d timeline entries, 3 demo staff (demo_anita, demo_rohit, demo_simran)%s.%s\n",
    $stats['leads'], $stats['notes'], getenv('BIOCITY_DEMO_PASSWORD') ? ' with the password from BIOCITY_DEMO_PASSWORD' : ' with random passwords',
    $purgedLeads ? " Replaced $purgedLeads earlier demo leads." : '');
