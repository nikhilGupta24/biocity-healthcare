# Leads API — changelog

Branches: `leads-v1` = live release line (web.biocityhealthcare.com), `leads-v2` = next release. Tags: `leads-vX.Y.Z`.

## 2.0.0-beta — 2026-12-22 (not deployed)

Tag `leads-v2.0.0-beta` → 68cc7c3. Details: README section 9.

- Dashboard v2: **Overview** (KPIs with period comparison, leads per day, funnel, speed-to-lead, SLA breaches, heatmap, top packages/tests, channels, leaderboard, lost reasons), **Pipeline** (kanban with drag-and-drop), **Follow-ups** (overdue / today / next 14 days, nav badge), **Team** leaderboard.
- Leads list: saved views, quick search, sorting, pagination, SLA timers, call/WhatsApp buttons, bulk actions, keyboard shortcuts.
- Lead detail: timeline, first-response time, estimated value, lost reasons, follow-up presets.
- New `src/Insights.php`, `src/Charts.php` (server-side SVG charts, CSP unchanged); Biocity logo, dark mode, mobile layouts.
- `bin/migrate.php`, `bin/seed-demo.php` (local only — never upload).
- Dashboard footer shows the release from `VERSION`.
- **Requires migration `migrations/002_insights.sql`** (additive columns + indexes + `schema_migrations`; v1 keeps working on a migrated DB).

**Deploy order** (the new `Leads.php` writes the new columns, so code before migration breaks the public form):

1. Back up the DB (phpMyAdmin → Export) and zip the current `leads-api/src/` and `public_html/web/admin/`.
2. Run the migration: phpMyAdmin → Import `migrations/002_insights.sql`; check `SELECT * FROM schema_migrations;`.
3. Then upload the code: private files (`src/`, `VERSION`) and public `admin/` files per README section 9 checklist.
4. Smoke test; tag `leads-v2.0.0` on the deployed commit.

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
