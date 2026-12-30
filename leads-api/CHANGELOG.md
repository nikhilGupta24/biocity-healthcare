# Leads API — changelog

Release line: `leads-v1` (live on web.biocityhealthcare.com). Tags: `leads-vX.Y.Z`.

## 1.1.2 — 2026-12-30

Tag `leads-v1.1.2`.

- New-lead email: "Open in dashboard" button and the plain-text dashboard link removed; "Call now" stays (row omitted when there is no phone).
- New-lead email: `Reply-To` is `MAIL_REPLY_TO` (default `care@biocityhealthcare.com`) instead of the lead's own email.
- Server `config.php` (not deployed by the workflow) still sets the recipient and sender name: `NOTIFY_TO` → `info@biocityhealthcare.com`, `MAIL_FROM_NAME` → `Biocity Healthcare`.

## 1.1.1 — 2026-12-28 (live)

Tag `leads-v1.1.1`.

- Stealth mode: hide web. and silence emails while STEALTH marker is present (`leads-api/STEALTH`).
  - `deploy-leads/build-public.sh` builds a 404-only public tree (`.htaccess` + `robots.txt`); `deploy-leads/sync-private.sh` uploads `/STEALTH`, and deletes it once the marker leaves the repo.
  - `public/_boot.php` answers every request with a neutral 404 while `STEALTH` exists in the app root; `public/index.php` now goes through `_boot.php`.
  - `bin/cron-daily.php` skips all email (digest, alert retries, backup email) and the Google Sheet sync; local backups and retention still run.

## 1.1.0 — 2026-12-22

Tag `leads-v1.1.0` → 6ec8ce6.

- `NOTIFY_BCC`: optional BCC recipients on new-lead alerts (`src/Mailer.php`, `src/Notifier.php`, `config.example.php`).
- Live mail transport is `MAIL_TRANSPORT = 'phpmail'` (PHP `mail()`), set in the server `config.php`.

## 1.0.0 — 2026-12-22 (first deploy)

Tag `leads-v1.0.0` → e0cbeef.

- Lead capture API (`public/lead.php`), validation, rate limiting, health check.
- v1 admin dashboard: lead list, lead detail, stats, CSV export, users, audit log, account with TOTP 2FA.
- Daily cron (digest + backup), `bin/create-admin.php`, `schema.sql`.
- `MAIL_TRANSPORT` option with `phpmail` (PHP `mail()`) for hosts without a mailbox.
