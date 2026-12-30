# Biocity leads-api — lead capture + management

A small PHP/MySQL backend that saves every enquiry from the Biocity website, alerts the team, and gives staff a private dashboard to follow each lead up until it is booked.

**In one line:** website form → `lead.php` checks it → saved in MySQL → email (plus optional Telegram / Google Sheet) → staff work it in `/admin` → a daily job sends a digest, makes a full backup (kept on the server, optionally emailed) and applies the retention policy.

- Runtime: PHP **8.1+** (uses `never` return types, `str_starts_with`), extensions `pdo_mysql`, `mbstring`, `openssl`, `json`, `zlib` (backups); `curl` is used when present (falls back to PHP streams). No Composer, no framework, no external libraries. `public/_boot.php` and the `bin/` scripts check the version first: older PHP gets a generic `500` on the web and a clear message on the CLI.
- Database: MySQL 5.7 / 8.x or MariaDB 10.3+ (`utf8mb4`, InnoDB).
- Web server: Apache or LiteSpeed (Hostinger). `.htaccess` files ship with the code.

---

## Versions & branches

The current release is in `VERSION`; history is in `CHANGELOG.md`.

| Branch / tag | What it is |
|---|---|
| `leads-v1` | **Live release line.** web.biocityhealthcare.com deploys **only** from this branch (manual upload or the Hostinger Git link). |
| `leads-v2` | Next release (Dashboard v2). Not deployed. `main` carries the same leads code. |
| `leads-v1.0.0` | First deploy, 2026-12-22 (e0cbeef). |
| `leads-v1.1.0` | Live since 2026-12-22: v1 dashboard, phpmail transport, `NOTIFY_BCC` (6ec8ce6). |
| `leads-v2.0.0-beta` | Dashboard v2 as built (68cc7c3); needs `migrations/002_insights.sql`. |

Tags point at code commits. Never deploy `leads-api/` from `main`; the Pages and demo workflows exclude it.

**Promote v2 to live:**

1. Back up the DB, then run `migrations/002_insights.sql` in phpMyAdmin (section 9).
2. Merge `leads-v2` into `leads-v1` (`git checkout leads-v1 && git merge leads-v2`; fast-forward if v1 has no hotfixes). Set `VERSION` to `2.0.0`, update `CHANGELOG.md`, commit.
3. Tag the deployed commit: `git tag -a leads-v2.0.0 -m "…"`, then `git push origin leads-v1 --follow-tags`.
4. Deploy from `leads-v1` (section 9 checklist), then smoke test.

**Hotfix the live v1:**

1. Commit the fix on `leads-v1` and bump `VERSION` to `1.1.x` with a `CHANGELOG.md` entry.
2. Tag `leads-v1.1.x`, push the branch and tag, deploy from `leads-v1`.
3. Merge `leads-v1` into `leads-v2` and `main` so the fix isn't lost at the next promotion.

---

## Contents

1. [How it works](#1-how-it-works)
2. [Local development](#2-local-development)
3. [Security and privacy notes](#3-security-and-privacy-notes)
4. [Hostinger deployment checklist (web.biocityhealthcare.com)](#4-hostinger-deployment-checklist-webbiocityhealthcarecom)
5. [Needed from Biocity / the agency](#5-needed-from-biocity--the-agency)
6. [Moving to production later](#6-moving-to-production-later)
7. [Reference: every config.php setting](#7-reference-every-configphp-setting)
8. [Reference: optional integrations](#8-reference-optional-integrations)

---

## 1. How it works

### 1.1 The pieces

```
leads-api/
  public/                 ← the ONLY folder that may be web-accessible
    lead.php              POST endpoint used by every website form
    health.php            GET → {"ok":true,"db":"ok"} when PHP + DB work
    index.php             redirects to admin/
    _boot.php             finds src/bootstrap.php outside the web root (blocked from direct access)
    .htaccess             HTTPS redirect, security headers, blocks dotfiles/_boot.php/*.sql|log|md…
    robots.txt            Disallow: /
    admin/                staff dashboard (login, list, lead detail, stats, audit, users, account, export)
  src/                    PHP classes (namespace Leads\): Config, Db, Http, Validate, Leads, Notifier,
                          Mailer, RateLimiter, Auth, Totp, Audit, View, bootstrap.php
  bin/create-admin.php    CLI: create / reset a dashboard user
  bin/cron-daily.php      CLI: daily digest, retries, retention, backup
  tools/setup-once.php    one-time web page to create the first admin when there is no SSH
  schema.sql              tables: admin_users, leads, lead_notes, audit_log, rate_limits
  config.example.php      every setting, documented (copy to config.php)
  config.php              real settings — gitignored, never committed, never web-accessible
  storage/                created automatically: logs/php-error.log, sessions/, backups/ — gitignored
```

`src/bootstrap.php` treats the folder that contains `src/` as the app root: it loads `config.php` and writes `storage/` **next to `src/`** (override the config location with the env var `LEADS_CONFIG`).

### 1.2 Website side (already wired)

- `assets/leads-config.js` (loaded before `assets/site.js` on all 32 pages) holds one object, `window.BIO_LEADS_CONFIG`:

  | Key | Default | Meaning |
  |---|---|---|
  | `enabled` | `false` | The production switch. Set to `true` **only after** the API is live (checklist step i). |
  | `productionEndpoint` | `https://web.biocityhealthcare.com/lead.php` | Used on every non-local host when `enabled` is `true`. |
  | `localEndpoint` | `http://127.0.0.1:8090/lead.php` | Always used on `localHosts`, whatever `enabled` says. |
  | `localHosts` | `['127.0.0.1','localhost']` | Hostnames treated as local development. |
  | `turnstileSiteKey` | `''` | Cloudflare Turnstile **site** key (public). Empty = no widget, no Cloudflare script. |

  From it the script sets `window.BIO_LEADS_ENDPOINT`, `BIO_LEADS_ENABLED`, `BIO_LEADS_LOCAL` and `BIO_TURNSTILE_SITE_KEY`.
  - Local host → posts to `localEndpoint`.
  - Other host, `enabled: false` → **inert**: no network call; forms show the same success message as the old static site (so publishing the site before the API is ready breaks nothing — but those enquiries are not saved).
  - Other host, `enabled: true` → posts to `productionEndpoint`.
- `postLead(payload, form)` in `assets/site.js` sends JSON as `Content-Type: text/plain` (a "simple" CORS request, so no preflight), `credentials: 'omit'`, 15-second timeout. It adds `page_url`, `consent_version` (`2026-12-v1`) and first-touch attribution saved in `sessionStorage` (`utm_source`, `utm_medium`, `utm_campaign`, `utm_term`, `utm_content`, `gclid`, `fbclid`, external `referrer`).
- The form only shows success after the API answers `{"ok":true}`. On failure it shows an inline message with **Call** and **WhatsApp** buttons, keeps what the visitor typed, and marks invalid fields.
- Every form gets a hidden honeypot field `website` and a consent checkbox added by `leadPrep()`.
- **Turnstile (only when `turnstileSiteKey` is set and the endpoint is active):** the first time a visitor focuses a lead form, `site.js` loads `https://challenges.cloudflare.com/turnstile/v0/api.js` and renders a widget in that form (`appearance: interaction-only`, so it stays invisible unless Cloudflare needs a click). On submit it waits up to 10 s for the token, sends it as `turnstile`, and resets the widget afterwards (tokens are single-use). With no site key, nothing is loaded.
- Google Analytics receives only an event name (`generate_lead` / `newsletter_signup` / `callback_request`) and the form type — never names, phones or emails.

| `source_form` | Where | Required fields |
|---|---|---|
| `booking` | Booking modal (every page) | `name`, `phone`, `consent_contact` |
| `cart` | Booking modal opened from the cart (also sends `cart[]`) | `name`, `phone`, `consent_contact` |
| `callback` | Callback bar at the bottom of every page | `phone`, `consent_contact` |
| `contact` | `pages/contact.html` form (`data-lead="contact"`) | `name`, `phone`, `consent_contact` |
| `newsletter_home` | Home page newsletter | `email` (`consent_marketing` optional) |
| `newsletter_blog` | `pages/blog.html` newsletter | `email` (`consent_marketing` optional) |

Optional fields on any form: `email`, `city`, `package`, `message`, `cart`, `page_url`, `referrer`, the UTM fields, `gclid`, `fbclid`, `consent_marketing`, `consent_version`, `turnstile`.

### 1.3 `POST /lead.php` — what happens, in order

1. **CORS allow-list.** The request's `Origin` must exactly match an entry in `ALLOWED_ORIGINS`, otherwise `403 {"error":"origin"}`. `OPTIONS` answers `204`; any method other than `POST` gets `405`.
2. **Size limit.** Bodies over `MAX_BODY_BYTES` (16 KB) → `413`. JSON (sent as `text/plain` or `application/json`) and `application/x-www-form-urlencoded` are accepted; anything unparsable → `400`.
3. **Honeypot.** If `website` is filled in, the bot gets a convincing `200 {"ok":true,"id":<random>}` after a short random delay, and **nothing is stored**.
4. **Rate limit per IP.** `RATE_IP_MAX` (8) per `RATE_IP_WINDOW` (600 s), counted on a salted hash of the visitor IP (`Http::clientIp()`: `REMOTE_ADDR`, or the CDN header when `REMOTE_ADDR` is a trusted proxy — see [4(h)](#visitor-ip-behind-hostinger-cdn)) → `429 {"error":"rate_limited"}` + `Retry-After`.
5. **Cloudflare Turnstile (optional, off by default).** Only when `TURNSTILE_SECRET` is set **and** `TURNSTILE_ENFORCE` is `true`: the body must carry a valid `turnstile` token (verified with `challenges.cloudflare.com`, 8-second timeout), else `400 {"error":"captcha"}`. Enable order: site key in `leads-config.js` → deploy the site → then secret + enforce (see [section 8](#cloudflare-turnstile)).
6. **Validation** (`Leads::fromInput`, `Validate`):
   - `phone`: Indian mobile; spaces/dashes and a `+91` / `91` / `0` prefix are stripped → stored as 10 digits starting 6–9.
   - `name`: 2–80 characters, letters (any script), spaces, `.`, `'`, `-`.
   - `email`: lower-cased, max 190, `FILTER_VALIDATE_EMAIL`.
   - `city` ≤ 80, `package` ≤ 255, `message` ≤ 2000 (newlines kept), UTM values ≤ 150, `gclid`/`fbclid` ≤ 255, URLs must be `http(s)` ≤ 500; control characters are removed.
   - `cart`: at most 30 items of `{key, type: package|test|item, name, price}`.
   - Failures → `422 {"ok":false,"error":"validation","fields":{"phone":"invalid"|"required", …}}`.
7. **Rate limit per person.** `RATE_PHONE_MAX` (5) per `RATE_PHONE_WINDOW` (3600 s), keyed on a salted hash of the phone (or email) → `429`.
8. **Duplicate suppression.** Same `source_form` + same phone (or email when there is no phone) within `DEDUPE_MINUTES` (10) **updates the earlier lead** instead of creating a new one: `submit_count` +1, newer non-empty values overwrite, consents can only be added, and a "Submitted again … merged" note is added. No second notification is sent.
9. **Save**, answer the browser `200 {"ok":true,"id":123}`, close the connection (`fastcgi_finish_request` / `litespeed_finish_request`), **then** notify. A notification failure never loses the lead; the outcome is stored in `leads.notify_status`, e.g. `email:ok;telegram:off;sheet:off` (`ok`, `off` = not configured, `fail`).

Error responses never contain internal details. PHP errors go to `storage/logs/php-error.log`.

### 1.4 Notifications

- **Email (SMTP)** to `NOTIFY_TO` (plus hidden copies to `NOTIFY_BCC`, if set): subject `New lead #123: Booking — Name · City`; HTML + plain text with form, name, phone (`+91 98765 43210`), email, city, package, cart items with prices, message, consent flags + version, campaign/UTM, referrer, page, time (IST), an **Open in dashboard** button and a **Call now** `tel:` link. `Reply-To` is the visitor's email when given. Built-in SMTP client: implicit TLS (465), STARTTLS (587) or plain (local only), AUTH PLAIN/LOGIN, certificate verification on by default.
- **Email without a mailbox (`MAIL_TRANSPORT` `phpmail`):** sends the same messages (HTML + text, attachments for the digest/backup included) through the host's PHP `mail()`, from `MAIL_FROM` (e.g. `no-reply@biocityhealthcare.com`, display name `MAIL_FROM_NAME`), with the visitor as `Reply-To`. `SMTP_*` is ignored. Used until the `leads@` mailbox exists; switch to `smtp` then. "Accepted" only means the host's mail system took the message — check the inbox (and spam), because SPF for `biocityhealthcare.com` may not cover Hostinger's servers.
- **Telegram (optional):** short message to a group; by default only the first name and a masked phone (`98xxxxxx10`) plus the dashboard link (`TELEGRAM_INCLUDE_PII`).
- **Google Sheet (optional):** POSTs the lead row to an Apps Script web app (see [section 8](#8-reference-optional-integrations)).
- Failed emails are retried by the daily cron for leads from the last 48 hours.

### 1.5 Admin dashboard (`/admin/`)

| Page | Who | What |
|---|---|---|
| `login.php` | everyone | Username + password, then a 6-digit code if 2FA is on. |
| `index.php` | staff, admin | Lead list, 50 per page, newest first. Filters: status, form, date from/to, UTM source (or "(none)"), assigned (me / unassigned / a person), "follow-up due". Search by name, email, phone (any 4+ digits), or lead ID. |
| `lead.php?id=` | staff, admin | Full lead, consent, attribution, history timeline. Actions: change **status**, **assign** to a user, set/clear **follow-up** date-time, add **notes**. Every change is written to the lead history and the audit log. |
| `stats.php` | staff, admin | Last 30 days: leads per day, by form, by UTM source (with bookings), by status, conversion % (Booked ÷ non-Junk), overdue follow-ups, open "New" leads. |
| `export.php` | admin | CSV export of the current filter (max 20 000 rows, UTF-8 with BOM for Excel, formula-injection safe). Each export is audited. |
| `audit.php` | admin | Audit log, 100 per page (logins, failures, lockouts, every lead change, exports, user changes, cron runs). |
| `users.php` | admin | Create users (role `admin` or `staff`, temporary password), reset password, unlock, remove 2FA, change role, deactivate/re-activate. Admins cannot demote or deactivate themselves. |
| `account.php` | staff, admin | Change own password; turn two-step verification (TOTP, any authenticator app; issuer "Biocity Leads") on or off. |

Lead statuses: **New** (default), **Contacted**, **Booked**, **Not reachable**, **Junk**. "Overdue" = follow-up time has passed and status is not Booked or Junk.

Sign-in protection: `LOGIN_MAX_FAILS` (5) wrong passwords lock that account for `LOGIN_LOCK_MINUTES` (15); max `LOGIN_RATE_IP_MAX` (20) attempts per IP per 15 minutes across all accounts; TOTP codes limited to 5 tries per 5 minutes and each code works once. Passwords: 12+ characters, not only digits or only one letter case; hashed with Argon2id (bcrypt if Argon2 is unavailable). Sessions end after `SESSION_IDLE` (2 h) of inactivity or `SESSION_ABSOLUTE` (12 h).

### 1.6 Daily cron (`bin/cron-daily.php`)

Runs once a day (CLI only; returns 404 if opened in a browser):

1. Retries failed email notifications from the last 48 hours.
2. Sends the **digest** to `DIGEST_TO` (or `NOTIFY_TO`): yesterday's leads (time, name, contact, form, source, status), count still "New", and up to 100 **overdue follow-ups** with owner.
3. **Yesterday's CSV (optional):** if `DAILY_BACKUP_EMAIL` is `true`, the digest also carries yesterday's leads as `biocity-leads-YYYY-MM-DD.csv`.
4. **Full backup:** **all** leads in their current state (status, owner, follow-up, note count, last note date, last note, `notes`, consent, attribution, `anonymised_at`) plus **every** `lead_notes` row, as two gzipped CSVs (UTF-8 with BOM, formula-injection safe):
   `biocity-leads-full-YYYY-MM-DD.csv.gz` and `biocity-lead-notes-YYYY-MM-DD.csv.gz`.
   - `BACKUP_KEEP` (14) > 0 → written to `storage/backups/` (folder `0700`, files `0600`; outside the web root); only the newest 14 of each kind are kept.
   - `BACKUP_TO` set → emailed there as attachments (skipped with a note if over 15 MB; the files are still on disk).
   - A failed backup is logged and printed; it never stops the rest of the run.
5. **Google Sheet (optional):** if `GOOGLE_SHEET_WEBHOOK` is set, posts yesterday's rows to the sheet (`action: "daily"`).
6. **Retention:** leads older than `RETENTION_DAYS` (365) whose status is not **Booked** are anonymised (name, phone, email, message, notes, cart, page/referrer, click IDs, IP hash, user agent and follow-up cleared; their notes deleted; `anonymised_at` set) — or deleted when `RETENTION_MODE` is `delete`. Audit rows older than `AUDIT_RETENTION_DAYS` (730) and expired rate-limit rows are removed. The run itself is audited.

Options: `--date=YYYY-MM-DD` (digest for that day) and `--dry-run` (prints the digest and the backup sizes; sends nothing, writes no files, deletes nothing).

> Restore: the full-backup CSV is a readable copy for staff and for re-importing via phpMyAdmin (CSV import into `leads` / `lead_notes`). For a byte-exact database copy, also keep the optional `mysqldump` cron in step (k).

---

## 2. Local development

Everything runs on 127.0.0.1. Tools via Homebrew: `brew install php mariadb mailpit`.

| Service | Address |
|---|---|
| MariaDB | `127.0.0.1:3307`, database `biocity_leads`, user `biocity_leads` |
| API + dashboard | `http://127.0.0.1:8090` (`/lead.php`, `/health.php`, `/admin/`) |
| Mailpit (catches all email) | UI `http://127.0.0.1:8025`, SMTP `127.0.0.1:1025` |
| Static website | `http://127.0.0.1:8010` |

### 2.1 One-time setup

```bash
# 1. A private folder for local secrets and the DB data (outside the repo)
mkdir -p ~/.biocity-leads-dev/run && chmod 700 ~/.biocity-leads-dev
php -r 'echo bin2hex(random_bytes(32)), PHP_EOL;' > ~/.biocity-leads-dev/salt
php -r 'echo bin2hex(random_bytes(16)), PHP_EOL;' > ~/.biocity-leads-dev/dbpw
chmod 600 ~/.biocity-leads-dev/salt ~/.biocity-leads-dev/dbpw

# 2. A private MariaDB data directory on port 3307
mariadb-install-db --datadir="$HOME/.biocity-leads-dev/mariadb" --auth-root-authentication-method=socket
```

### 2.2 Start the services (each in its own terminal, or append `&`)

```bash
D=~/.biocity-leads-dev
mariadbd --no-defaults --datadir=$D/mariadb --port=3307 --bind-address=127.0.0.1 \
  --socket=$D/run/mysql.sock --pid-file=$D/run/mariadb.pid
mailpit --smtp 127.0.0.1:1025 --listen 127.0.0.1:8025 --smtp-auth-accept-any --smtp-auth-allow-insecure
cd leads-api && php -S 127.0.0.1:8090 -t public          # API + dashboard
python3 -m http.server 8010 --bind 127.0.0.1               # from the repo root: the website
```

### 2.3 Database, config, first admin

```bash
D=~/.biocity-leads-dev
# Create DB + user (first time only)
mariadb --socket=$D/run/mysql.sock -u "$USER" <<SQL
CREATE DATABASE IF NOT EXISTS biocity_leads CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'biocity_leads'@'127.0.0.1' IDENTIFIED BY '$(cat $D/dbpw)';
GRANT ALL PRIVILEGES ON biocity_leads.* TO 'biocity_leads'@'127.0.0.1';
SQL
# Import the schema (safe to re-run: CREATE TABLE IF NOT EXISTS)
mariadb --socket=$D/run/mysql.sock -u "$USER" biocity_leads < leads-api/schema.sql
```

`leads-api/config.php` for local work (gitignored) starts from `config.example.php` and overrides: `DB_DSN` `mysql:host=127.0.0.1;port=3307;dbname=biocity_leads;charset=utf8mb4`, `DB_USER` `biocity_leads`, `DB_PASS` and `IP_HASH_SALT` read from `~/.biocity-leads-dev/{dbpw,salt}`, `BASE_URL` `http://127.0.0.1:8090`, SMTP `127.0.0.1:1025` with `SMTP_SECURE` `''`, `DAILY_BACKUP_EMAIL` `true`, and **`COOKIE_SECURE` `false`** (the dashboard runs on plain http locally). `http://127.0.0.1:8010` is already in `ALLOWED_ORIGINS`.

```bash
cd leads-api
php bin/create-admin.php admin --name="Local Admin"        # prompts for a 12+ char password (hidden)
php bin/create-admin.php priya --role=staff --name="Priya" # optional staff user
php bin/cron-daily.php --dry-run                           # prints the digest; sends and deletes nothing
```

`create-admin.php` never echoes the password. It reads it from `BIOCITY_ADMIN_PASSWORD` if set, otherwise a hidden prompt (needs `shell_exec` + `stty`), otherwise the first line of piped stdin. If the terminal can't hide input it refuses and tells you to pipe it:

```bash
read -rs PW; printf '%s\n' "$PW" | php bin/create-admin.php admin --reset; unset PW
```

### 2.4 Try it

- Website: <http://127.0.0.1:8010/> → submit the booking modal, the callback bar, `pages/contact.html`, and both newsletters.
- Dashboard: <http://127.0.0.1:8090/admin/>
- Emails: <http://127.0.0.1:8025>
- Health: `curl -s http://127.0.0.1:8090/health.php`
- API directly:

```bash
curl -s -X POST http://127.0.0.1:8090/lead.php -H 'Origin: http://127.0.0.1:8010' \
  -H 'Content-Type: text/plain' \
  -d '{"source_form":"callback","phone":"98765 43210","consent_contact":true}'
```

Note: `php -S` ignores `.htaccess`, so HTTPS redirects and Apache-level blocks are only testable on the real host; PHP still sends the same security headers itself.

---

## 3. Security and privacy notes

- **Secrets live only in `config.php`, outside the web root**, `chmod 600`, gitignored. Never paste passwords in chat or commit them. The local `config.php` must never be uploaded (it reads from your home folder).
- **Only `public/` is web-accessible.** `_boot.php` and `admin/_init.php` refuse direct requests; `.htaccess` blocks dotfiles (except `/.well-known/` for SSL renewal), `_boot.php`, and `*.sql|log|ini|sh|bak|dist|md|lock|sqlite`; directory listing is off; `robots.txt` disallows everything and the dashboard sends `X-Robots-Tag: noindex`.
- **SQL injection:** every query uses PDO prepared statements with real (non-emulated) prepares; table and column names only come from code.
- **XSS / clickjacking:** all output is HTML-escaped; strict Content-Security-Policy (dashboard loads only its own CSS/JS), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: same-origin`, HSTS on HTTPS.
- **IP addresses are never stored.** Only `sha256(IP_HASH_SALT | ip)` (for rate limits and the audit log). Rate-limit keys for phones/emails are salted hashes too. Proxy headers are ignored unless `REMOTE_ADDR` is in `TRUSTED_PROXIES`, so visitors can't spoof their IP with `X-Forwarded-For`.
- **Sessions:** cookie `__Host-bcleads` (`Secure`, `HttpOnly`, `SameSite=Strict`, path `/`), strict mode, ID regenerated at login, idle + absolute timeouts, session files in `storage/sessions` (not the shared system temp).
- **CSRF:** every dashboard POST needs the per-session token and, if the browser sends `Origin`, it must be the dashboard's own origin. Redirect targets are allow-listed.
- **Brute force:** per-account lockout, per-IP login limit, optional TOTP 2FA (recommended for every admin), user enumeration resistant (same message and timing for unknown users).
- **Admin IP allow-list (optional):** set `ADMIN_ALLOWED_IPS` (IPs or CIDRs, e.g. the clinic's static IP) and/or uncomment `Require ip …` in `public/admin/.htaccess`. Leave empty if staff sign in from mobile data. Behind a CDN, configure `TRUSTED_PROXIES` first, otherwise the dashboard sees the CDN's address (and Apache's `Require ip` always does).
- **Audit log:** logins, failures, lockouts, every status/assignment/follow-up/note change, CSV exports, user management, CLI/setup actions and cron runs.
- **DPDP Act 2023 (India):**
  - Contact forms require an explicit consent checkbox (`consent_contact`); marketing consent (`consent_marketing`) is a separate, optional tick on newsletters. The consent wording version (`consent_version`, currently `2026-12-v1`) is stored with each lead — bump it whenever the wording changes.
  - Retention: non-Booked leads are anonymised (or deleted) after `RETENTION_DAYS`; **Booked leads are kept indefinitely** — Biocity should confirm that is acceptable.
  - The privacy policy (`pages/privacy.html`) should name the grievance officer and the retention period (client to supply).
  - Notification emails and the digest say "Contains personal data — do not forward outside Biocity." Telegram gets masked data by default. A Google Sheet copy means the data also lives in Google — enable only if Biocity accepts that.
  - Data-subject requests (access / correction / deletion): find the lead by phone or email in the dashboard; deletion today is a database action (phpMyAdmin) — record it in a note first.
- **No personal data to analytics:** GA receives only event names and form types.
- `DEBUG` must stay `false` in production; error details only go to `storage/logs/php-error.log`.

---

## 4. Hostinger deployment checklist (web.biocityhealthcare.com)

**Scope:** the spare website slot `web.biocityhealthcare.com` on Biocity's Hostinger Single plan.
**Do not touch:** the live WordPress site at `biocityhealthcare.com`, its files or database; any DNS records; any email/MX settings.

Facts checked on 2026-12-22 with read-only `dig`: nameservers are Hostinger (`ns1/ns2.dns-parking.com`); `web.biocityhealthcare.com` resolves to `88.222.243.92` and `147.79.69.109` (two addresses usually means Hostinger CDN is on); mail is on `mail.biocityhealthcare.com` (`119.18.49.36`, the agency/Bluehost server). The SPF record includes `ip4:119.18.49.36`, so mail sent **through that server's SMTP** passes SPF.

### (a) Access

- [ ] Akhil logs in to hPanel (Hostinger sends a login OTP to his email/phone) during a call, **or** grants access via hPanel → Account → **Account sharing / Grant access** to our email with only the permissions needed.
- [ ] Never ask for his password or OTP over chat.

### (b) Fix SSL for web.

- [ ] hPanel → Websites → `web.biocityhealthcare.com` → **Security → SSL**. It showed **Failed**. Click **Install / Reinstall** (free Let's Encrypt or Hostinger SSL).
- [ ] If it fails again: check hPanel → **Performance → CDN** for that site. Let's Encrypt validation can fail through the CDN; temporarily turning CDN off for `web.` (not for the main site) and retrying usually fixes it. The API does not need the CDN — see the CDN note in step (h).
- [ ] Do **not** edit DNS records to fix this; if it still fails, open Hostinger live chat.
- [ ] Wait until `https://web.biocityhealthcare.com/` loads with a valid padlock **before** uploading — `.htaccess` forces HTTPS, so nothing works until the certificate is valid.

### (c) Upload with only `public/` web-accessible

`public/_boot.php` looks for `src/bootstrap.php` in, in order: `$LEADS_API_ROOT` (SetEnv), the folder **above** the folder `_boot.php` is in, and `<that folder>/../../leads-api`. Any candidate inside a `public_html` folder or inside the document root is **refused**, so `config.php` and `storage/` can never end up web-readable. If nothing valid is found, every endpoint answers a generic `500 {"ok":false,"error":"server"}` (no paths in the response; the reason goes to the PHP error log). `src/bootstrap.php` then loads `config.php` and creates `storage/` next to `src/`. So no code changes are needed for either layout below.

**Layout as deployed (2026-12-22).** On Biocity's Single plan `web.biocityhealthcare.com` is a **subdomain of the main site** (hPanel → web. → Domains: "Opens /public_html/web"), so its document root is a folder *inside* the WordPress `public_html`. There is no separate `domains/web.biocityhealthcare.com/` folder. The private files therefore live in a new folder beside (not inside) WordPress's `public_html`:

```
/home/u344668517/domains/biocityhealthcare.com/
├── public_html/                 ← WordPress (live site) — never touched
│   └── web/                     ← document root of web.biocityhealthcare.com = CONTENTS of leads-api/public/
│       ├── .htaccess  _boot.php  lead.php  health.php  index.php  robots.txt
│       └── admin/ (…php, .htaccess, assets/)
└── leads-api/                   ← private, outside public_html
    ├── src/  bin/  schema.sql
    ├── config.php               ← created on the server from config.example.php (chmod 600)
    └── storage/                 ← logs/, sessions/, backups/ (chmod 700)
```

- `_boot.php` (in `public_html/web/`) → third candidate `dirname(__DIR__, 2) . '/leads-api'` = `…/domains/biocityhealthcare.com/leads-api` → not under `/public_html/` nor the document root → accepted. No `SetEnv` needed.
- Because the folder sits inside WordPress's `public_html`, it is also reachable as `https://biocityhealthcare.com/web/…`; `public/.htaccess` 301-redirects those requests to `https://web.biocityhealthcare.com/…` (rule only lives in that folder, WordPress is unaffected). Remove that rule if the folder moves.
- Cron path: `/home/u344668517/domains/biocityhealthcare.com/leads-api/bin/cron-daily.php`.
- **FTP:** the Single plan allows only **one** extra FTP account. hPanel can scope it to one folder only, so the deployment used `u344668517.bcleadsapp` (host = the IP hPanel shows, FTPS on 21; `ftp.biocityhealthcare.com` does not resolve) scoped first to `/leads-api`, temporarily re-created for `/public_html/web` to upload the public files, then re-created for `/leads-api` (its current scope). To change public files later, re-create it for `/public_html/web` the same way (or use File Manager). Passwords: hPanel → web. → Files → FTP Accounts → Change password.
- Hostinger CDN is active on `web.` but already puts the visitor IP into `REMOTE_ADDR` (checked with `DEBUG_HEADERS`), so `TRUSTED_PROXY_HEADER` / `TRUSTED_PROXIES` stay empty.

**Layout for a separate website slot** (if `web.` ever becomes its own website with `domains/web.biocityhealthcare.com/public_html`): public files in that `public_html/`, and `src/`, `bin/`, `config.php`, `storage/` one level above it — `_boot.php` finds them via `dirname(public_html)`.

**Layout B — if `web.` is a subdomain whose document root you can choose:** upload the whole `leads-api/` folder (without `config.php`/`storage/`) to e.g. `/home/u<ID>/domains/<site>/leads-api/` and set the subdomain's document root to `…/leads-api/public`. Then `config.php`, `src/`, `bin/`, `storage/` sit in `…/leads-api/`.

**Escape hatch:** if `src/` ends up somewhere else, uncomment in `public_html/.htaccess`: `SetEnv LEADS_API_ROOT /home/u<ID>/…/folder-containing-src-and-config` (works on Apache/LiteSpeed when `SetEnv` is honoured).

Upload checklist:

- [ ] Upload via hPanel File Manager (zip → upload → extract) or SFTP. Make sure hidden files (`.htaccess` in `public_html/` and `public_html/admin/`) are included.
- [ ] Do **not** upload: `config.php` (local one), `storage/`, `tools/` (except temporarily, step f), `.gitignore`, `README.md`. `schema.sql` can stay outside `public_html` or be skipped.
- [ ] Delete Hostinger's default `public_html/index.php` / `default.php` placeholder if present (ours replaces `index.php`).
- [ ] hPanel → Websites → web. → **Advanced → PHP Configuration**: PHP **8.2 or 8.3**; extensions `pdo_mysql`, `mbstring`, `openssl`, `curl` enabled.
- [ ] Permissions: folders 755, PHP files 644, `config.php` 600, `storage/` 700.

### (d) Database

- [ ] hPanel → web. → **Databases → Management**: create database `u<ID>_leads` and user `u<ID>_leads` with a generated strong password (store it in the password manager, not chat).
- [ ] Open **phpMyAdmin** for that database → **Import** → `schema.sql` → Go. Expect 5 tables: `admin_users`, `leads`, `lead_notes`, `audit_log`, `rate_limits`.
- [ ] Double-check you are in the new database, **not** the WordPress one.

### (e) `config.php` on the server

Create `/home/u344668517/domains/biocityhealthcare.com/leads-api/config.php` (as deployed; deployed DB/user: `u344668517_bcleads`, host `localhost`; email via `'MAIL_TRANSPORT' => 'phpmail'` from `no-reply@biocityhealthcare.com` until the `leads@` mailbox exists) by copying `config.example.php` and filling in (see [section 7](#7-reference-every-configphp-setting) for every key):

```php
'DB_DSN'  => 'mysql:host=localhost;dbname=u<ID>_leads;charset=utf8mb4',
'DB_USER' => 'u<ID>_leads',
'DB_PASS' => '<from step d>',
'BASE_URL' => 'https://web.biocityhealthcare.com',
'ALLOWED_ORIGINS' => [
    'https://nikhilgupta24.github.io',          // GitHub preview (origin only, no path)
    'https://biocityhealthcare.com',
    'https://www.biocityhealthcare.com',
],                                             // drop http://127.0.0.1:8010 in production
'IP_HASH_SALT' => '<php -r "echo bin2hex(random_bytes(32));">',
'CONSENT_VERSION' => '2026-12-v1',
'RETENTION_DAYS'  => 365,                      // client to confirm
'NOTIFY_TO'   => 'care@biocityhealthcare.com', // client to confirm (care@ or info@)
'SMTP_HOST'   => 'mail.biocityhealthcare.com',
'SMTP_PORT'   => 465,
'SMTP_SECURE' => 'ssl',                        // or 587 + 'tls'
'SMTP_USER'   => 'leads@biocityhealthcare.com',
'SMTP_PASS'   => '<from the agency, via a secure channel>',
'MAIL_FROM'   => 'leads@biocityhealthcare.com',
'MAIL_FROM_NAME' => 'Biocity Leads',
'DAILY_BACKUP_EMAIL' => true,
'COOKIE_SECURE' => true,
'DEBUG' => false,
```

- [ ] `chmod 600 config.php`.
- [ ] Leave `TURNSTILE_ENFORCE` `false` (and `TURNSTILE_SECRET` empty) until the site sends tokens — see [section 8](#cloudflare-turnstile).
- [ ] Optional: `BACKUP_TO` = a restricted Biocity inbox for the daily full backup (`BACKUP_KEEP` 14 keeps copies on the server either way).
- [ ] Open `https://web.biocityhealthcare.com/health.php` → `{"ok":true,"db":"ok",…}`. If `503 unavailable`: config missing or DB credentials wrong; if `500 {"error":"server"}`: `src/` not found outside the web root or PHP < 8.1. Read `storage/logs/php-error.log` (or the host's PHP error log when `storage/` isn't reachable).

### (f) First admin

**With SSH** (hPanel → Advanced → SSH Access → enable, note host/port/user):

```bash
cd ~/domains/biocityhealthcare.com/leads-api
php -v                                   # must be 8.1+; if not, use the versioned binary, e.g. /usr/bin/php8.2
php bin/create-admin.php akhil --name="Akhil" --email=akhil@biocityhealthcare.com
#   prompts for the password twice (hidden). Where shell_exec/stty are disabled it refuses to prompt; then use:
#   read -rs PW; printf '%s\n' "$PW" | php bin/create-admin.php akhil; unset PW
#   (add --reset to change an existing user's password)
```

**Without SSH** (one-time web page):

1. Put a long random `SETUP_TOKEN` (24+ chars) in `config.php`.
2. Upload `tools/setup-once.php` into `public_html/` (next to `lead.php` — it needs `_boot.php` beside it).
3. Open `https://web.biocityhealthcare.com/setup-once.php?token=<token>` and create the admin. It refuses to run if any admin exists.
4. It deletes itself on success. **Verify `setup-once.php` is gone** (404) and delete it by hand if not; then empty `SETUP_TOKEN` in `config.php`.

Then sign in at `https://web.biocityhealthcare.com/admin/`, turn on 2FA (Account page), and create staff users from **Users** (temporary passwords shared privately; each changes their own).

### (g) Cron

- [x] hPanel → web. → **Advanced → Cron Jobs → Custom**. Daily at 08:00 IST (server clock is UTC → `30 2 * * *`). As deployed:

```
30 2 * * *  /opt/alt/php82/usr/bin/php /home/u344668517/domains/biocityhealthcare.com/leads-api/bin/cron-daily.php >> /home/u344668517/domains/biocityhealthcare.com/leads-api/storage/logs/cron.log 2>&1
```

  hPanel's cron list has **Run now** and **View Output** (it shows the script's output from the latest run; `cron.log` may stay empty). Hostinger's versioned CLI binaries are `/opt/alt/phpXY/usr/bin/php`; the form's "PHP" mode uses `/usr/bin/php`, whose version isn't guaranteed.

- [ ] **Call the right PHP binary.** Cron jobs do not use the website's PHP version: a plain `php` / `/usr/bin/php` may be older than 8.1. Use the versioned binary matching hPanel → Advanced → PHP Configuration (e.g. `/usr/bin/php8.2`, `/usr/bin/php8.3`, or the exact path hPanel's cron form suggests). Over SSH, `ls /usr/bin/php*` lists them; `/usr/bin/php8.2 -v` must say 8.1+. With the wrong binary the script exits with "leads-api needs PHP 8.1 or newer…".
- [ ] Test once over SSH with that same binary: `/usr/bin/php8.2 bin/cron-daily.php --dry-run`, then without `--dry-run`; confirm the digest arrives and `storage/backups/` has today's two `.csv.gz` files (and the backup email, if `BACKUP_TO` is set). While testing, drop `>/dev/null 2>&1` (or send it to a log file) so errors are visible.

### (h) SMTP from Hostinger to the agency mail server

- [ ] Over SSH, check the ports are reachable:

```bash
php -r '$s=@stream_socket_client("ssl://mail.biocityhealthcare.com:465",$e,$m,10);echo $s?"465 OK\n":"465 FAIL $m\n";'
php -r '$s=@stream_socket_client("tcp://mail.biocityhealthcare.com:587",$e,$m,10);echo $s?"587 OK\n":"587 FAIL $m\n";'
```

- [ ] Submit a test lead (step j) and check `leads.notify_status` in the dashboard is `email:ok`. On failure, read `storage/logs/php-error.log` (the SMTP error is logged, never the password).
- [ ] If 465 is blocked but 587 works: `SMTP_PORT 587`, `SMTP_SECURE 'tls'`.
- [ ] If the certificate name doesn't match `mail.biocityhealthcare.com`, use the server's real hostname the agency gives you as `SMTP_HOST` (keep `SMTP_VERIFY_PEER` `true`).
- [ ] **Fallbacks if outbound SMTP is blocked entirely:**
  1. **Telegram-only alerts** (no code change): fill `TELEGRAM_*`; the team works leads from the dashboard; the digest won't arrive.
  2. **Google Apps Script** (no code change): enable the sheet webhook; the Apps Script can also send an email with `MailApp` from the Google account (see section 8).
  3. **Hostinger's PHP `mail()`** (no code change, no mailbox, no DNS change): `'MAIL_TRANSPORT' => 'phpmail'`, `'MAIL_FROM' => 'no-reply@biocityhealthcare.com'`, `'MAIL_FROM_NAME' => 'Biocity Website'`. Mail sent from Hostinger's servers as `@biocityhealthcare.com` may fail SPF and land in spam — check the spam folder and have the team mark it "not spam"; move to `smtp` once the `leads@` mailbox exists.
#### Visitor IP behind Hostinger CDN

If `web.` stays behind Hostinger CDN, PHP's `REMOTE_ADDR` may be the CDN's address. Then **all visitors share one rate-limit bucket** (8 leads per 10 minutes for the whole site), the `ip_hash` is useless and `ADMIN_ALLOWED_IPS` can't work. Check and fix:

1. In `config.php` set `'DEBUG_HEADERS' => true`, open `https://web.biocityhealthcare.com/health.php` from your phone (mobile data) and from a laptop on another network. The response gains a `proxy` block: `remote_addr`, the **names** of all request headers (never their values), the values of IP-carrying headers only (`X-Forwarded-For`, `X-Real-IP`, `CF-Connecting-IP`, `True-Client-IP`, `Forwarded`, …), and `client_ip_used`.
2. If `remote_addr` is your own public IP (compare with any "what is my IP" site): nothing to do — leave `TRUSTED_PROXY_HEADER` empty.
3. If `remote_addr` is something else and the same on both networks (the CDN), note which header carries your real IP and which addresses `remote_addr` shows over several requests. Ask Hostinger support for the CDN's egress IP ranges.
4. Set `'TRUSTED_PROXY_HEADER' => 'X-Forwarded-For'` (or the single-value header you saw, e.g. `'CF-Connecting-IP'`) and `'TRUSTED_PROXIES' => ['<CDN range>/<bits>', …]`. The header is only believed when `REMOTE_ADDR` is inside `TRUSTED_PROXIES`; `X-Forwarded-For` is read right to left, skipping trusted hops, so a visitor can't fake their IP by sending the header themselves. The value must be a valid IP or `REMOTE_ADDR` is used.
5. Reload `health.php`: `client_ip_used` must now be your real IP on both networks. **Set `DEBUG_HEADERS` back to `false`.**
6. If you can't get the CDN ranges, turn the CDN off for `web.` instead (the API doesn't benefit from it).

### (i) Point the website at the API

- [ ] Until this step, `assets/leads-config.js` has `enabled: false`: published pages keep the old behaviour (success message, nothing sent), so the site can go live before the API.
- [ ] After the API passes the smoke test (health OK, a `curl` lead from an allowed origin arrives in the dashboard and by email) and Biocity approves: set `enabled: true` in `window.BIO_LEADS_CONFIG` (`assets/leads-config.js`), commit, push. Hard-refresh a published page and submit one test lead.
- [ ] `productionEndpoint` must be `https://web.biocityhealthcare.com/lead.php` (or `/api/lead.php` after the move in section 6).

### (j) Test from the GitHub preview

Run the smoke test below from `https://nikhilgupta24.github.io/…` on desktop and mobile.

### (k) Backups

Hostinger Single takes **weekly** backups only. So:

- [ ] The daily cron writes a **full backup** (all leads with current status/owner/follow-up/notes summary + all notes, gzipped CSV) to `storage/backups/`, keeping the last `BACKUP_KEEP` (14). Set `BACKUP_TO` to also email it to a restricted Biocity inbox — that's the off-server copy.
- [ ] `DAILY_BACKUP_EMAIL` `true` → the daily digest additionally carries yesterday's new leads as CSV.
- [ ] Optional full-database dump via a second cron (writes outside the web root; keep 14 days). Put the DB credentials in `~/.my.cnf` (`chmod 600`, `[client]` user/password) rather than on the command line:

```
0 3 * * *  mkdir -p ~/domains/web.biocityhealthcare.com/storage/dumps && mysqldump --single-transaction u<ID>_leads | gzip > ~/domains/web.biocityhealthcare.com/storage/dumps/leads-$(date +\%F).sql.gz && find ~/domains/web.biocityhealthcare.com/storage/dumps -name '*.sql.gz' -mtime +14 -delete
```

### (l) Rollback

- Website: set `enabled: false` in `assets/leads-config.js` and push — forms go back to the old behaviour (success message, nothing sent). Or revert the site commit that added `leads-config.js` / the `postLead()` wiring.
- Turnstile problems only: `TURNSTILE_ENFORCE => false` in `config.php` (instant, no site change).
- API: leaving `web.` files in place is harmless; to switch it off, rename `public_html/lead.php`. Leads already saved stay in the database — export them before deleting anything.
- Nothing on `biocityhealthcare.com` (WordPress), DNS or email is changed by this deployment, so there is nothing to roll back there.

### Smoke test (run after every deploy)

- [ ] `https://web.biocityhealthcare.com/health.php` → `{"ok":true,"db":"ok"}`; valid SSL padlock; `http://` redirects to `https://`.
- [ ] Internal files are blocked: `/_boot.php`, `/.htaccess`, `/admin/_init.php`, `/config.php`, `/schema.sql`, `/storage/` → 403/404 (and in File Manager `config.php`, `src/`, `storage/` sit **outside** `public_html`).
- [ ] Wrong origin is refused: `curl -s -X POST https://web.biocityhealthcare.com/lead.php -H 'Origin: https://evil.example' -d '{}'` → `403 {"ok":false,"error":"origin"}`.
- [ ] From the GitHub preview, submit each form once with obviously-test data (name "Test Lead", a real team phone):
  - [ ] Booking modal (choose a package) → `booking`
  - [ ] Cart → checkout → `cart` (cart items appear in the lead)
  - [ ] Callback bar → `callback`
  - [ ] Contact page form → `contact`
  - [ ] Home newsletter → `newsletter_home`; Blog newsletter → `newsletter_blog` (with and without the marketing tick)
- [ ] Each one: button shows success; lead appears in `/admin/` with correct form, page URL, consent; email arrives at `NOTIFY_TO` within a minute with working **Open in dashboard** link; `notify_status` = `email:ok`.
- [ ] Submit the same callback twice within 10 minutes → one lead, `submit_count` 2, no second email.
- [ ] Invalid phone (`12345`) → inline error under the field; nothing stored.
- [ ] Visit with `?utm_source=test&utm_campaign=smoke`, then submit → UTM shown on the lead and in Stats.
- [ ] Dashboard: change status, assign, set a follow-up in the past (shows under "follow-up due"), add a note, export CSV (admin), check Audit shows all of it. Admin pages are styled (CSS loads under the CSP).
- [ ] Wrong password 5× on a test user → locked for 15 minutes; unlock from Users.
- [ ] `php bin/cron-daily.php --dry-run` prints the digest; the next morning's real digest arrives.
- [ ] Mark test leads **Junk** (or delete them in phpMyAdmin) before handing over.

### Deploying to web. (GitHub)

Every push to **`leads-v1`** deploys `web.biocityhealthcare.com` through `.github/workflows/leads-deploy.yml`. No other branch deploys: the workflow and `deploy-leads/` also exist on `leads-v2` and `main` only so merges keep them. Manual run: Actions → **Deploy leads app to web.biocityhealthcare.com** → Run workflow → branch `leads-v1` (other branches are skipped).

What a run does, in this order (so new public code never runs against old private code):

1. **Private code** — `deploy-leads/sync-private.sh` uploads `src/`, `bin/` (never `bin/seed-demo.php`), `VERSION` and `CHANGELOG.md` over explicit FTPS (certificate verified) to the FTP account chrooted to `…/biocityhealthcare.com/leads-api`, then checks every remote file size against the repo and fails on a mismatch. It never deletes: a file removed from the repo stays on the server until you delete it by hand.
2. **Public files** — `deploy-leads/build-public.sh` copies the tracked files of `public/` (and fails if `config.php`, `.env*`, `storage/`, `src/`, `bin/`, `tools/`, `*.sql`, `migrations/`, `*.md` or `seed-demo.php` would be included), then force-pushes them as a single commit to the orphan branch **`hostinger-leads`** (message: version + source commit; not pushed when the files are unchanged). Hostinger's Git deploy pulls that branch into `public_html/web`.

**Never touched:** `config.php`, `storage/` (logs, sessions, backups), `tools/`, `schema.sql` and the database. Migrations are never run automatically.

One-time setup:

- [ ] **Secrets** — GitHub → Settings → Environments → `leads-production` (created by the first run; or Settings → Secrets and variables → Actions):

  | Secret | Value |
  |---|---|
  | `LEADS_FTP_HOST` | the server's IPv4 address from hPanel → web. → Files → FTP Accounts (an IP, not a hostname: the runner maps `ftp.hstgr.io` to it so Hostinger's `*.hstgr.io` certificate verifies) |
  | `LEADS_FTP_USER` | the FTP account scoped to `/leads-api` (`u344668517.bcleadsapp`) |
  | `LEADS_FTP_PASSWORD` | that account's password (hPanel → FTP Accounts → Change password) |
  | `HOSTINGER_LEADS_WEBHOOK` (optional) | hPanel → web. → Advanced → Git → auto-deployment webhook URL; called after `hostinger-leads` changes |

  Until all three `LEADS_FTP_*` secrets exist, runs print "Secrets not configured — skipping deploy; nothing changed" and succeed.
- [ ] **Approval gate (recommended)** — Settings → Environments → `leads-production` → **Required reviewers** (add yourself), and **Deployment branches and tags** → Selected branches → `leads-v1`. Each deploy then waits for your approval in the Actions run.
- [ ] **Hostinger Git** — hPanel → web. → Advanced → **Git**: repository `https://github.com/nikhilGupta24/biocity-healthcare.git`, branch **`hostinger-leads`**, whole branch (`./`), install path **empty** (default root = `public_html/web`, no custom folder). Click **Deploy**. Before connecting, check `public_html/web` for server-only files not in the branch (e.g. `.user.ini`, an edited `.htaccess`); if hPanel requires an empty folder, back it up first (File Manager → Compress).

Rollback:

- Preferred: `git revert` the bad commit on `leads-v1` and push — both the private code and the public files are redeployed from the reverted tree.
- Public files only: build an older `leads-v1` commit with `deploy-leads/build-public.sh <dir>` (from a worktree of that commit), force-push it to `hostinger-leads`, then hPanel → Git → **Deploy**. Each run's summary lists the source commit and the `hostinger-leads` commit it produced.

Promoting v2 (`leads-v2`) to `web.`:

1. Back up the database (phpMyAdmin → Export) and check the latest `storage/backups/` file.
2. Apply the v2 migration **first**: phpMyAdmin → Import → `migrations/002_insights.sql` from `leads-v2` (see "Deploy checklist for Dashboard v2" in the `leads-v2` README). The workflow never runs migrations, and v2's `Leads.php` needs the new columns.
3. Merge `leads-v2` into `leads-v1` (keep v2's `VERSION` / `CHANGELOG.md` on conflicts) and push; approve the run if the approval gate is on. The run uploads all of `src/` and `bin/`, then the public files — the manual file lists in that checklist aren't needed.
4. Run the smoke test above. To go back, revert the merge on `leads-v1` and push (the migration only adds nullable columns and indexes, so v1 keeps working).

### Stealth mode & one-step reveal

One marker file, `leads-api/STEALTH` on `leads-v1`, hides the whole lead system. Its content is free text (date + reason). While it is in the repo, a deploy:

- builds a public tree of only a `.htaccess` (every request → plain `404 Not Found`, `X-Robots-Tag: noindex`, no directory listings; ACME challenges still pass so SSL renews) and `robots.txt` (`Disallow: /`) — no PHP, no admin assets;
- uploads the marker to the server as `leads-api/STEALTH`. With it there, `public/_boot.php` answers every PHP request with the same neutral 404 (covers stale files if Hostinger overlays instead of replacing), and `bin/cron-daily.php` sends no email at all (digest, failed-alert retries, backup email) and skips the Google Sheet sync, logging `stealth: emails skipped`; local backups and retention still run.

The website side is paused separately: `enabled: false` in `assets/leads-config.js` on `main` (forms show success, nothing is sent). Leads already in the database stay there untouched.

**Enable:** add `leads-api/STEALTH`, commit, push `leads-v1`, approve the run. On `main`, set `enabled: false` in `assets/leads-config.js` and push.

**Reveal (one step — say "reveal leads"):**

1. On `leads-v1`: `git rm leads-api/STEALTH && git commit -m 'chore(leads): reveal' && git push`, then approve the run. It deletes `/STEALTH` on the server (the only file the deploy ever deletes; the run summary shows `stealth: OFF — /STEALTH deleted`) and rebuilds the full public tree.
2. On `main`: set `enabled: true` in `assets/leads-config.js` and push (demo + GitHub Pages redeploy).
3. Verify: `/health.php` → `{"ok":true,"db":"ok"}`; `/admin/login.php` shows the sign-in page; `curl -si -X OPTIONS https://web.biocityhealthcare.com/lead.php -H 'Origin: https://demo.biocityhealthcare.com' -H 'Access-Control-Request-Method: POST'` → 204 with `Access-Control-Allow-Origin`; submit one test lead from the demo and check it in `/admin/` (mark it Junk after).

---

## 5. Needed from Biocity / the agency

| Item | From | Notes |
|---|---|---|
| `leads@biocityhealthcare.com` mailbox + password | Agency (Bluehost/mail server) | Used only to **send** notifications. Password via a secure channel (password manager share / one-time secret link) — **not chat or email**. Also confirm SMTP host, port (465 or 587) and that external SMTP login is allowed. |
| Recipient inbox(es) for new leads and the digest | Biocity | `care@` or `info@` (or several, comma-separated). |
| Staff list for dashboard accounts | Biocity | Name, email, role (**admin**: users, export, audit; **staff**: work leads only). |
| Consent wording approval | Biocity | Current text: "I agree that Biocity Healthcare may call, WhatsApp or email me about this request…" and the optional marketing line. |
| Grievance officer name + email | Biocity | For the privacy policy (DPDP). |
| Retention period | Biocity | Default 365 days for non-booked leads (anonymised after). Confirm, and confirm how long Booked leads may be kept. |
| Hostinger access | Akhil | Available for the login OTP during a call, or "Grant access" to our account. |
| Optional: Cloudflare Turnstile site + secret keys | Biocity/us | Free Cloudflare account; widget mode "Managed"; hostnames = the website domains. |
| Optional: backup inbox (`BACKUP_TO`) | Biocity | Restricted mailbox for the daily full backup (contains personal data). |
| Optional: Telegram group + bot | Biocity | Instant phone alerts; masked data by default. |
| Optional: Google Sheet | Biocity | Owner account, who can see it; they accept lead data being copied to Google. |

---

## 6. Moving to production later

- **Option 1 — keep `web.biocityhealthcare.com`.** Nothing changes on the API; just make sure the live site's origin (`https://biocityhealthcare.com`, `https://www.biocityhealthcare.com`) is in `ALLOWED_ORIGINS` (already in the example).
- **Option 2 — move under `https://biocityhealthcare.com/api/`** when the static site replaces WordPress:
  - Put `public/*` in `public_html/api/` and `src/`, `bin/`, `config.php`, `storage/` in `/home/u<ID>/domains/biocityhealthcare.com/leads-api/` (outside `public_html`). `_boot.php` already looks in `<web root>/../../leads-api`.
  - Set `BASE_URL` to `https://biocityhealthcare.com/api`, set `productionEndpoint` in `assets/leads-config.js` to `https://biocityhealthcare.com/api/lead.php`, keep the site origins in `ALLOWED_ORIGINS`, update the cron path.
  - Export from the `web.` database and import into the new one (phpMyAdmin), or keep the same database.
- **Importing old WordPress leads (Contact Form 7 + CFDB7):**
  1. WordPress admin → Contact Forms → CFDB7 → export each form as CSV (or phpMyAdmin → table `wp_db7_forms`, columns `form_post_id`, `form_value` (PHP-serialized), `form_date`).
  2. Map columns in a spreadsheet to `leads` columns: `created_at` (= form date, `YYYY-MM-DD HH:MM:SS`), `updated_at` (same), `source_form` (`contact` or `booking`), `name`, `phone` (10 digits, strip `+91`/`0`), `email`, `city`, `message`, `consent_contact` (`0` unless the old form had a consent box), `consent_version` `legacy-wp`, `status` (`Contacted` or `New`), `notes` `Imported from WordPress CFDB7`.
  3. phpMyAdmin → `leads` → Import → CSV with those column names in the first line. Test with 5 rows first.
  4. Old leads older than `RETENTION_DAYS` will be anonymised by the next cron run — decide with Biocity whether to import only the recent ones.

---

## 7. Reference: every `config.php` setting

All keys are read through `Config::get/str/int/list`. Lists accept a PHP array or a comma-separated string. Defaults below are what the code uses when the key is missing.

| Key | Default | Meaning |
|---|---|---|
| `DB_DSN` | — (required) | PDO DSN, e.g. `mysql:host=localhost;dbname=u123_leads;charset=utf8mb4`. SQLite (`sqlite:/path/leads.sqlite`) works for local experiments only. |
| `DB_USER`, `DB_PASS` | — | Database credentials. |
| `BASE_URL` | — | URL where `public/` is served, no trailing slash. Used for dashboard links in emails/Telegram. |
| `ALLOWED_ORIGINS` | `[]` | Exact origins (scheme + host [+ port], no path, no trailing slash) allowed to POST to `lead.php`. Empty = every website request is refused. |
| `IP_HASH_SALT` | — (required) | Long random string. Without it `lead.php` and login fail. Changing it only resets rate-limit counters. |
| `CONSENT_VERSION` | `2026-12-v1` | Stored when a form doesn't send `consent_version`. |
| `RETENTION_DAYS` | `365` | Non-Booked leads older than this are anonymised/deleted by the cron. `0` disables retention. |
| `RETENTION_MODE` | `anonymise` | `anonymise` (keep counts for stats, remove personal data) or `delete`. |
| `AUDIT_RETENTION_DAYS` | `730` | Audit rows older than this are deleted by the cron. |
| `TIMEZONE` | `Asia/Kolkata` | All timestamps are written by PHP in this zone. |
| `NOTIFY_TO` | — | Recipients of each new-lead email (comma-separated). Empty = no lead emails. |
| `NOTIFY_BCC` | `''` | Hidden copies (comma-separated) of each new-lead email only — not the digest or backups. Ignored if `NOTIFY_TO` is empty. |
| `DIGEST_TO` | `''` | Digest recipients; empty = `NOTIFY_TO`. |
| `MAIL_TRANSPORT` | `smtp` | `smtp` = log in to `SMTP_HOST`; `phpmail` = the host's PHP `mail()` (no mailbox needed; `SMTP_*` ignored). |
| `SMTP_HOST` | `''` | With `smtp`: empty disables all email (lead alerts, retries, digest). |
| `SMTP_PORT` | `465` in example | 465 with `ssl`, 587 with `tls`, 1025 for Mailpit. |
| `SMTP_SECURE` | `ssl` in example | `ssl` = implicit TLS, `tls` = STARTTLS (required — fails if the server doesn't offer it), `''` = plain (local only). |
| `SMTP_USER`, `SMTP_PASS` | — | Login for the `leads@` mailbox. |
| `SMTP_TIMEOUT` | `15` | Seconds per SMTP connection. |
| `SMTP_VERIFY_PEER` | `true` | Verify the mail server certificate. Keep `true` in production. |
| `MAIL_FROM`, `MAIL_FROM_NAME` | `leads@…`, `Biocity Leads` | Sender shown on notifications; with `smtp` it should be the authenticated mailbox, with `phpmail` it is also the envelope sender (`-f`). |
| `MAIL_REPLY_TO` | `care@biocityhealthcare.com` | Reply-To on each new-lead email. Empty = no Reply-To. |
| `TURNSTILE_SECRET` | `''` | Cloudflare Turnstile secret key. Has no effect unless `TURNSTILE_ENFORCE` is also `true`. |
| `TURNSTILE_ENFORCE` | `false` | `true` + a secret = every lead must carry a valid `turnstile` token (`400 captcha` otherwise). Set only after the site with `turnstileSiteKey` is live. |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | `''` | Both set = Telegram alert per lead. |
| `TELEGRAM_INCLUDE_PII` | `false` | `false` = first name + masked phone only. |
| `GOOGLE_SHEET_WEBHOOK` | `''` | Apps Script web-app URL; per-lead row + daily batch. |
| `GOOGLE_SHEET_SECRET` | `''` | Shared secret sent as `"secret"` in every webhook body; check it in the script. |
| `DAILY_BACKUP_EMAIL` | `false` | `true` = digest carries yesterday's leads as CSV. |
| `BACKUP_KEEP` | `14` | Full daily backup (all leads + notes, `.csv.gz`) written to `storage/backups/`; newest N of each kind kept. `0` = don't write files. |
| `BACKUP_TO` | `''` | Recipients (comma-separated) of the full daily backup email. Empty = no email. |
| `MAX_BODY_BYTES` | `16384` | Maximum request body for `lead.php`. |
| `RATE_IP_MAX`, `RATE_IP_WINDOW` | `8`, `600` | Lead submissions per IP per window (seconds). |
| `RATE_PHONE_MAX`, `RATE_PHONE_WINDOW` | `5`, `3600` | Submissions per phone (or email) per window. |
| `DEDUPE_MINUTES` | `10` | Repeat submission (same form + phone/email) within this window updates the earlier lead. |
| `TRUSTED_PROXY_HEADER` | `''` | Header with the real visitor IP, e.g. `X-Forwarded-For` (read right to left past trusted hops) or `CF-Connecting-IP`. `$_SERVER` keys (`HTTP_X_FORWARDED_FOR`) work too. Empty = always `REMOTE_ADDR`. |
| `TRUSTED_PROXIES` | `[]` | IPs/CIDRs of the CDN/proxy. The header is used only when `REMOTE_ADDR` is inside this list; empty = header ignored. Affects rate limits, `ip_hash` and `ADMIN_ALLOWED_IPS`. |
| `DEBUG_HEADERS` | `false` | `true` = `health.php` adds a `proxy` block (header names, IP-header values, the IP the app uses) to find the CDN setup. Never shows other header values. Turn off after use. |
| `COOKIE_SECURE` | `true` | `false` only for local `http://`. Also switches the cookie name (`__Host-bcleads` vs `bcleads`). |
| `SESSION_IDLE` | `7200` | Seconds of inactivity before re-login. |
| `SESSION_ABSOLUTE` | `43200` | Maximum session length in seconds. |
| `LOGIN_MAX_FAILS` | `5` | Wrong passwords before the account locks. |
| `LOGIN_LOCK_MINUTES` | `15` | Lock duration. |
| `LOGIN_RATE_IP_MAX` | `20` | Sign-in attempts per IP per 15 minutes (all accounts). |
| `ADMIN_ALLOWED_IPS` | `[]` | IPs or CIDRs. If set, the dashboard only works from these (still needs login). Uses the same visitor IP as above. |
| `SETUP_TOKEN` | `''` | Only for `tools/setup-once.php` (24+ chars). Clear after use. |
| `DEBUG` | `false` | Shows errors on the CLI only; never `true` in production. |

---

## 8. Reference: optional integrations

### Telegram

1. In Telegram, talk to **@BotFather** → `/newbot` → copy the token into `TELEGRAM_BOT_TOKEN`.
2. Create a group with the team, add the bot, send any message in the group.
3. Open `https://api.telegram.org/bot<TOKEN>/getUpdates` and copy `chat.id` (negative number for groups) into `TELEGRAM_CHAT_ID`.
4. Submit a test lead. Keep `TELEGRAM_INCLUDE_PII` `false` unless Biocity accepts full names/phones in Telegram.

### Google Sheet (Apps Script web app)

`lead.php` posts `{"action":"lead","rows":[{…}],"secret":"…"}` for each new lead; the cron posts `{"action":"daily","date":"YYYY-MM-DD","rows":[…],"secret":"…"}`. Sheet → Extensions → Apps Script:

```javascript
const SECRET = 'same value as GOOGLE_SHEET_SECRET';
const COLS = ['id','created_at','source_form','status','name','phone','email','city','package','message',
  'consent_contact','consent_marketing','utm_source','utm_medium','utm_campaign','page_url'];
function doPost(e) {
  const body = JSON.parse(e.postData.contents || '{}');
  if (body.secret !== SECRET) return ContentService.createTextOutput('forbidden');
  const ss = SpreadsheetApp.getActive();
  const sh = ss.getSheetByName(body.action === 'daily' ? 'Daily' : 'Leads') || ss.insertSheet(body.action === 'daily' ? 'Daily' : 'Leads');
  if (sh.getLastRow() === 0) sh.appendRow(COLS);
  (body.rows || []).forEach(r => sh.appendRow(COLS.map(c => r[c] ?? '')));
  // Optional email fallback when SMTP is blocked on the host:
  // if (body.action === 'lead') MailApp.sendEmail('care@biocityhealthcare.com', 'New lead #' + body.rows[0].id, JSON.stringify(body.rows[0], null, 2));
  return ContentService.createTextOutput('ok');
}
```

Deploy → New deployment → Web app → Execute as **Me**, access **Anyone** → copy the `/exec` URL into `GOOGLE_SHEET_WEBHOOK`. Restrict the sheet's sharing to Biocity staff.

### Cloudflare Turnstile

Off by default on both sides. The website renders a widget only when it has a site key; the API checks tokens only when it has the secret **and** `TURNSTILE_ENFORCE` is `true`. Enable in this order (otherwise every form is rejected):

1. Cloudflare dashboard → Turnstile → Add widget: mode **Managed**, hostnames `biocityhealthcare.com`, `www.biocityhealthcare.com`, `nikhilgupta24.github.io` (+ `localhost`/`127.0.0.1` for testing). You get a **site key** (public) and a **secret key**.
2. Put the site key in `assets/leads-config.js` → `turnstileSiteKey: '0x…'`.
3. Deploy the website. Submit a form on a published page: it must still succeed (the API isn't checking yet). In DevTools → Network, the `lead.php` request body should contain `"turnstile":"…"`.
4. Only then, in `config.php`: `'TURNSTILE_SECRET' => '<secret>'`, `'TURNSTILE_ENFORCE' => true`. Submit again: success. A `curl` without a token now gets `400 {"error":"captcha"}`.

To switch off: `TURNSTILE_ENFORCE => false` (no website change). Cloudflare's test keys for local checks: site `1x00000000000000000000AA` (always passes), secret `1x0000000000000000000000000000000AA` (always passes) / `2x0000000000000000000000000000000AA` (always fails). If the website pages ever get a Content-Security-Policy, allow `https://challenges.cloudflare.com` in `script-src` and `frame-src`.

## 9. Dashboard v2 (insights, pipeline, follow-ups)

Built and tested locally on 2026-12-22. **Not deployed yet.** It needs migration `002` *before* the new code goes live (see the deploy checklist below).

### What's new

| Page | What it does |
|---|---|
| **Overview** (`overview.php`, the home page after sign-in) | KPI cards for any window (today / 7 / 30 / 90 days / all / custom) with ▲▼ change vs the previous window of the same length: total leads, new and not contacted, contacted (contact rate), booked, conversion, median first response, overdue follow-ups, estimated open pipeline and booked value. Also: leads per day (per week for windows over 92 days) stacked by status, form or channel; a conversion funnel with drop-off; speed-to-lead buckets (≤ 5 min, ≤ 30 min, ≤ 2 h, > 2 h); the SLA breach list; a weekday × hour heatmap; top packages and tests with value; leads by form, landing page, city, channel (with source / medium / campaign detail), device; newsletter sign-ups and marketing-consent rate; repeat submitters; staff leaderboard; lost reasons. Every filter is in the URL, so a view can be shared by copying the link. Clicking a bar or row opens the matching leads. |
| **Leads** (`index.php`) | Saved views (My open leads, New & unassigned, Overdue follow-ups, Booked this week, Junk) with counts, quick search (name, phone, email, city, package, #id), sortable columns, pagination (25 / 50 / 100), status menus in each row, "waiting 12 min" SLA timers, call and WhatsApp buttons (WhatsApp opens with a polite pre-filled message), and bulk actions (status, assign, export selected). Keyboard: `/` search, `j`/`k` move, `x` select, `Enter` open, `g o`/`g l`/`g p`/`g f`/`g t` jump between pages, `?` shows the list. |
| **Pipeline** (`pipeline.php`) | Kanban board by status. Drag a card to change its status (a CSRF-protected POST). Moving to Not reachable or Junk asks for a lost reason. Every card also has a "Move to" menu, which works with the keyboard, on phones and without JavaScript. Newsletter sign-ups are left out unless that form is filtered. |
| **Lead detail** (`lead.php`) | A single timeline (submission, notification, status changes, notes, assignments, follow-ups), first-response time, estimated value, lost-reason picker, follow-up presets (in 1 h, this evening, tomorrow 10 AM, in 3 days, next Monday, done), "Assign to me", channel / UTM / device / page, and other leads from the same phone. |
| **Follow-ups** (`followups.php`) | Overdue, later today and the next 14 days, each with call, WhatsApp, "+1 day" and "Done". The nav badge shows the overdue count. |
| **Team** (`team.php`) | Staff leaderboard: assigned, contacted, booked, conversion, median first response, % within SLA, booked value, open and overdue per person. |
| **Export** | CSV of the current filtered view or of selected rows. Admin only, audit-logged, protected against formula injection, and includes the new insight columns. |

Also: the Biocity logo, light and dark themes, phone layouts (table rows become cards, the filter panel folds away), empty states, shimmer placeholders while the next page loads, focus outlines, a skip link, `aria-sort` on sortable headers, and WCAG AA text contrast. Charts are inline SVG drawn on the server: no libraries, no CDNs, and the CSP is unchanged (`'self'` only, no inline styles or scripts). `stats.php` now redirects to the Overview.

**Definitions.** *Sales leads* are all forms except the two newsletters. Only sales leads count towards the funnel, response time and SLA. *Contacted* means status Contacted or Booked. *Conversion* is booked ÷ (sales leads − junk). *Response time* is the time from submission to `first_contacted_at`, counting only minutes between 06:00 and 22:00 IST, so a lead that arrives at 11 PM is not "late" overnight. The *SLA* is first contact within 30 minutes of those business minutes. *Estimated value* comes from the prices the visitor saw (cart item prices, or the "Package — ₹1,459" label from the booking modal). It is a guide, not revenue. *Channels* are derived from UTM, click IDs and referrer: paid search, paid social, social, WhatsApp, email, organic search, other campaigns, referral, direct.

**Roles.** Admins see everything. By default, staff see their own and unassigned leads on every page, and a chip under the filters switches them to the whole team. Staff still cannot manage users, see the audit log or export. To hide other staff members' leads completely (list, detail, actions and team view), add `'STAFF_SCOPE' => 'strict'` to `config.php`. It is read with a default, so `config.example.php` does not need to change.

### Migration 002 (`migrations/002_insights.sql`)

This migration is forward-only and idempotent. Every column and index is added only if it is missing, and the backfill only fills NULLs. It runs on MySQL 5.7 / 8 and MariaDB 10.3+ and needs no `DELIMITER` or stored procedures.

- **New columns on `leads`:** `first_contacted_at`, `booked_at`, `status_changed_at` (DATETIME), `lost_reason` (VARCHAR 60), `est_value_paise` (INT UNSIGNED), `device` (`mobile` / `desktop` / `tablet`).
- **New indexes:** `(created_at, status)`, `(assigned_to, status, created_at)`, `(status, follow_up_at)`, `(utm_source, utm_medium, created_at)`, `(city, created_at)`, `(first_contacted_at)`.
- **New table:** `schema_migrations` (records `002_insights`).
- **Backfill:** `device` from the stored user agent; `est_value_paise` from cart prices or the ₹ in the package label; status timestamps from the existing `lead_notes` history ("Status: New → …"), falling back to `updated_at` for leads that moved before any history existed.
- **From now on:** every status change sets `status_changed_at`; the first move out of New sets `first_contacted_at` (a move straight to Junk is triage and does not count); Booked sets `booked_at`. Each change also writes a `lead_notes` row, with the lost reason if one was given. New submissions store `device` and `est_value_paise`.
- `schema.sql` already contains all of this for fresh installs, so a new database now has **6** tables (`schema_migrations` is the sixth; section 4 (d) still says 5).

**Apply it on Hostinger (phpMyAdmin):**

1. hPanel → web. → Databases → phpMyAdmin → select the leads database (`u<ID>_leads`, **not** WordPress) → **Export** → Quick → SQL → keep the file as a backup.
2. **Import** → choose `migrations/002_insights.sql` → Go. It should finish without errors in a second or two.
3. Check it: **SQL** tab → `SELECT * FROM schema_migrations;` should return `002_insights`, and `SHOW COLUMNS FROM leads LIKE '%_at';` should list `first_contacted_at`, `booked_at`, `status_changed_at`.
4. Running it a second time is harmless.

With SSH, `php bin/migrate.php` does the same (`--status` lists applied and pending migrations). The new columns are additive, so the current (v1) code keeps working against a migrated database. That is why the migration goes first.

### Demo data (local only)

```bash
BIOCITY_DEMO_PASSWORD='choose-a-local-password' php bin/seed-demo.php --i-know-this-is-local   # ~600 fake leads over 120 days + 3 demo staff
php bin/seed-demo.php --i-know-this-is-local --purge                                          # removes exactly the demo rows and demo users
```

Options: `--count=600`, `--days=120`, `--seed=N` (repeatable data). The demo data has Indian names, fake `90000xxxxx` phones, `@example.test` emails, NCR / UP / Punjab / Haryana / Rajasthan cities, real package names and prices from `assets/data/catalog.json`, all six forms, a Google / Meta / Instagram / organic / direct / WhatsApp mix, realistic hour and weekday patterns, statuses with timestamps, notes, lost reasons and follow-ups (some overdue). The demo staff users are `demo_anita`, `demo_rohit` and `demo_simran`.

Seeding refuses to run unless all of these are true:

- the flag is passed;
- `DB_DSN` is MySQL on `127.0.0.1` or `localhost`;
- `BASE_URL` is `127.0.0.1` or `localhost`;
- `COOKIE_SECURE` is off;
- the config does not look like a hosting database (`biocityhealthcare` or a `u123_` database name).

Hostinger's MySQL host is also `localhost`, so the other checks matter. Seeded leads are marked `consent_version = 'seed-demo'`, which is what `--purge` deletes. Re-seeding purges first. **Never upload `bin/seed-demo.php` to the server.**

### Deploy checklist for Dashboard v2

Do the steps in this order. The new `Leads.php` writes the new columns when a lead is submitted, so uploading code before the migration would break the public form.

- [ ] **1. Back up** the database (phpMyAdmin → Export) and download the current `leads-api/src/` and `public_html/web/admin/` as a zip (File Manager → Compress).
- [ ] **2. Migrate:** import `migrations/002_insights.sql` (steps above) and check `schema_migrations`.
- [ ] **3. Upload private files** to `…/domains/biocityhealthcare.com/leads-api/`:
  - `src/Leads.php`, `src/View.php` (changed)
  - `src/Insights.php`, `src/Charts.php` (new)
  - `VERSION` (new; shown in the dashboard footer)
  - optional: `schema.sql`, `migrations/002_insights.sql`, `bin/migrate.php`
  - **not** `bin/seed-demo.php`
- [ ] **4. Upload public files** to `public_html/web/admin/`:
  - `overview.php`, `pipeline.php`, `followups.php`, `team.php` (new)
  - `index.php`, `lead.php`, `action.php`, `export.php`, `stats.php`, `login.php`, `_init.php`, `.htaccess` (changed; `.htaccess` now opens `overview.php` for `/admin/`)
  - `assets/admin.css`, `assets/admin.js` (changed)
  - `assets/biocity-logo.svg`, `assets/favicon.png` (new)
  - Nothing outside `admin/` changes. `public/lead.php`, `Mailer.php`, `Notifier.php` and `Config.php` are untouched by v2.
- [ ] **5. Smoke test:**
  1. Sign in. You should land on the Overview with no PHP errors in `storage/logs/php-error.log`.
  2. Submit a test lead from the website. It appears in Leads with a "waiting" timer and an estimated value if a package was picked.
  3. Drag it to Contacted on the Pipeline. Its detail page shows the first-response time and a timeline entry.
  4. Set and clear a follow-up.
  5. Export a CSV.
  6. Sign in as a staff user: Users and Audit return 403.
  7. Mark the test lead Junk with the reason "Spam / test entry".
- [ ] **Rollback:** re-upload the zip from step 1. The migrated columns can stay, because v1 ignores them.

**Local test results (2026-12-22):**

- **Functional and security:** 68 curl checks passed. They cover CSRF, foreign `Origin` and GET-to-POST rejection, role gates, strict scope, bulk and JSON actions, open-redirect guard, CSV formula injection, hostile query parameters and output escaping.
- **Browser:** headless Chrome checks of drag-and-drop (including the lost-reason dialog and cancel), the fallback menu, bulk bar, keyboard shortcuts, theme, tooltips and phone filter folding. No console errors and no horizontal overflow at 390 px or 1440 px.
- **Speed:** the Overview renders in 12–22 ms on about 600 leads and 48–79 ms on 6,000 (PHP built-in server, MariaDB 13).
