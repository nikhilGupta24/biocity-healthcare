# Leads API — changelog

Release line: `leads-v1` (live on web.biocityhealthcare.com). Tags: `leads-vX.Y.Z`.

## 1.1.0 — 2026-12-22 (live)

Tag `leads-v1.1.0` → 6ec8ce6.

- `NOTIFY_BCC`: optional BCC recipients on new-lead alerts (`src/Mailer.php`, `src/Notifier.php`, `config.example.php`).
- Live mail transport is `MAIL_TRANSPORT = 'phpmail'` (PHP `mail()`), set in the server `config.php`.

## 1.0.0 — 2026-12-22 (first deploy)

Tag `leads-v1.0.0` → e0cbeef.

- Lead capture API (`public/lead.php`), validation, rate limiting, health check.
- v1 admin dashboard: lead list, lead detail, stats, CSV export, users, audit log, account with TOTP 2FA.
- Daily cron (digest + backup), `bin/create-admin.php`, `schema.sql`.
- `MAIL_TRANSPORT` option with `phpmail` (PHP `mail()`) for hosts without a mailbox.
