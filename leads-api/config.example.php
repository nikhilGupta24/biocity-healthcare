<?php
/*
 * Biocity leads-api configuration.
 *
 * Copy to config.php (same folder as src/, NOT inside the public web root) and fill in.
 * config.php is gitignored — never commit real credentials. Keep it chmod 600 on the server.
 * Every key below is optional unless marked REQUIRED; defaults are shown.
 */
return [

    /* ---------- Database (REQUIRED) ----------
     * PDO DSN. Hostinger: host is usually "localhost"; DB and user names look like u123456789_leads.
     * Local SQLite fallback for development only: 'sqlite:' . __DIR__ . '/storage/leads.sqlite'
     */
    'DB_DSN'  => 'mysql:host=localhost;dbname=u000000000_leads;charset=utf8mb4',
    'DB_USER' => 'u000000000_leads',
    'DB_PASS' => '',

    /* ---------- Public URLs ----------
     * BASE_URL: where public/ is served. Used for the admin links inside notification emails.
     */
    'BASE_URL' => 'https://web.biocityhealthcare.com',

    /* Origins allowed to POST to lead.php (exact match, scheme + host + optional port, no trailing slash). */
    'ALLOWED_ORIGINS' => [
        'https://nikhilgupta24.github.io',
        'https://biocityhealthcare.com',
        'https://www.biocityhealthcare.com',
        'http://127.0.0.1:8010',
    ],

    /* ---------- Privacy (REQUIRED) ----------
     * IP_HASH_SALT: long random string; IPs are stored only as sha256(salt + ip). Generate once with:
     *   php -r 'echo bin2hex(random_bytes(32)), PHP_EOL;'
     * Changing it later breaks rate-limit continuity only (no data loss).
     */
    'IP_HASH_SALT'     => '',
    'CONSENT_VERSION'  => '2026-12-v1',   // fallback when the form doesn't send one
    'RETENTION_DAYS'   => 365,            // non-Booked leads older than this are anonymised by cron-daily
    'RETENTION_MODE'   => 'anonymise',    // 'anonymise' (keep stats, drop personal data) or 'delete'
    'AUDIT_RETENTION_DAYS' => 730,
    'TIMEZONE'         => 'Asia/Kolkata',

    /* ---------- Notifications: email ----------
     * NOTIFY_TO: comma-separated recipients of every new lead.
     * NOTIFY_BCC: comma-separated hidden copies of new-lead alerts only (not the digest or backups).
     * MAIL_TRANSPORT: 'smtp' (default; log in to a real mailbox, best deliverability) or
     *   'phpmail' (the host's PHP mail(); no mailbox needed, SMTP_* ignored. MAIL_FROM must still be a
     *   valid address, e.g. no-reply@biocityhealthcare.com. May land in spam if SPF doesn't cover the host).
     * SMTP_SECURE: 'ssl' for port 465 (implicit TLS), 'tls' for 587 (STARTTLS), '' for plain (local Mailpit only).
     * SMTP_USER/SMTP_PASS: the leads@ mailbox (to be created by the agency). With 'smtp', leave SMTP_HOST empty to disable email.
     */
    'NOTIFY_TO'    => 'care@biocityhealthcare.com',
    'NOTIFY_BCC'   => '',                 // new-lead alerts only; recipients hidden from each other
    'DIGEST_TO'    => '',                 // daily digest recipients; empty = NOTIFY_TO
    'MAIL_TRANSPORT' => 'smtp',           // 'smtp' | 'phpmail'
    'SMTP_HOST'    => 'mail.biocityhealthcare.com',
    'SMTP_PORT'    => 465,
    'SMTP_SECURE'  => 'ssl',
    'SMTP_USER'    => 'leads@biocityhealthcare.com',
    'SMTP_PASS'    => '',
    'SMTP_TIMEOUT' => 15,
    'SMTP_VERIFY_PEER' => true,           // keep true in production
    'MAIL_FROM'      => 'leads@biocityhealthcare.com',
    'MAIL_FROM_NAME' => 'Biocity Leads',
    'MAIL_REPLY_TO'  => 'care@biocityhealthcare.com', // Reply-To on new-lead emails; '' = none

    /* ---------- Cloudflare Turnstile (bot check) ----------
     * lead.php requires a token only when BOTH are set: TURNSTILE_SECRET non-empty AND TURNSTILE_ENFORCE true.
     * Enable in this order, or every form gets rejected:
     *   1. put the SITE key in assets/leads-config.js (turnstileSiteKey) → 2. deploy the website and check a form
     *      submits normally → 3. only then set TURNSTILE_SECRET here and TURNSTILE_ENFORCE => true.
     * To switch off quickly: TURNSTILE_ENFORCE => false (no website change needed).
     */
    'TURNSTILE_SECRET'    => '',
    'TURNSTILE_ENFORCE'   => false,

    /* ---------- Optional integrations (empty = off) ---------- */
    'TELEGRAM_BOT_TOKEN'  => '',
    'TELEGRAM_CHAT_ID'    => '',
    'TELEGRAM_INCLUDE_PII'=> false,       // false = Telegram gets masked phone and first name only
    'GOOGLE_SHEET_WEBHOOK'=> '',          // Apps Script web-app URL (see README)
    'GOOGLE_SHEET_SECRET' => '',          // shared secret sent as "secret" in the webhook body
    'DAILY_BACKUP_EMAIL'  => false,       // cron-daily attaches yesterday's leads as CSV to the digest

    /* ---------- Full daily backup (cron-daily) ----------
     * Every lead in its current state (status, owner, follow-up, notes summary) + every lead note, as two gzipped CSVs.
     * BACKUP_KEEP: written to storage/backups/ (outside the web root, chmod 600), newest N runs kept; 0 = don't write files.
     * BACKUP_TO: comma-separated recipients of the backup email; empty = don't email.
     */
    'BACKUP_KEEP' => 14,
    'BACKUP_TO'   => '',

    /* ---------- Abuse controls ---------- */
    'MAX_BODY_BYTES'     => 16384,
    'RATE_IP_MAX'        => 8,            // lead submissions per IP per window
    'RATE_IP_WINDOW'     => 600,          // seconds
    'RATE_PHONE_MAX'     => 5,            // submissions per phone number per window
    'RATE_PHONE_WINDOW'  => 3600,
    'DEDUPE_MINUTES'     => 10,           // same phone (or email) + same form within N minutes updates the earlier row

    /* ---------- Visitor IP behind a CDN / proxy ----------
     * Default: REMOTE_ADDR. The IP is used for rate limits, the stored ip_hash and ADMIN_ALLOWED_IPS.
     * Only when REMOTE_ADDR is inside TRUSTED_PROXIES is the visitor IP read from TRUSTED_PROXY_HEADER
     * ('X-Forwarded-For' — read right to left past trusted hops — or a single-value header like 'CF-Connecting-IP').
     * Both must be set; either one empty = REMOTE_ADDR. Find the values with DEBUG_HEADERS (README, "Visitor IP behind Hostinger CDN").
     */
    'TRUSTED_PROXY_HEADER' => '',         // e.g. 'X-Forwarded-For'
    'TRUSTED_PROXIES'      => [],         // e.g. ['203.0.113.0/24', '2001:db8::/32'] — the CDN's address ranges
    'DEBUG_HEADERS'        => false,      // true = health.php also lists request header names + IP headers; turn off after checking

    /* ---------- Admin dashboard ---------- */
    'COOKIE_SECURE'      => true,         // false ONLY for local http:// development
    'SESSION_IDLE'       => 7200,         // seconds of inactivity before re-login
    'SESSION_ABSOLUTE'   => 43200,        // hard session lifetime
    'LOGIN_MAX_FAILS'    => 5,            // per account, then locked for LOGIN_LOCK_MINUTES
    'LOGIN_LOCK_MINUTES' => 15,
    'LOGIN_RATE_IP_MAX'  => 20,           // login attempts per IP per 15 minutes (all accounts)
    'ADMIN_ALLOWED_IPS'  => [],           // IPs or CIDRs, e.g. ['203.0.113.10', '198.51.100.0/24']; empty = any IP (still needs login)
    'SETUP_TOKEN'        => '',           // only for tools/setup-once.php when SSH isn't available

    'DEBUG' => false,                     // never true in production
];
