# Go-live guide — patient accounts, My Reports & online payments

Branch: `feature/accounts-payments`. Today the site runs as a **clickable demo**: with the keys in
`assets/config.js` empty, `DEMO_MODE` is on, everything is stored in the visitor's browser
(localStorage), the login code is always **123456**, and the payment sheet is simulated
("Demo checkout — no money will be charged"). The same pages switch to the **live** path
(Supabase + Razorpay) as soon as the three public keys are filled in — no page changes needed.

---

## 1. Architecture

```
 Browser (static site: index.html, pages/*.html — GitHub Pages / Hostinger)
 ┌──────────────────────────────────────────────────────────────────────────┐
 │ config.js   public keys only → DEMO_MODE = !(SUPABASE_URL && ANON_KEY && │
 │                                             RAZORPAY_KEY_ID)             │
 │ site.js     catalog, cart, header                                        │
 │ account.js  BioAccount.api ──┬── DemoAdapter  (localStorage, OTP 123456)  │
 │             OTP login widget └── LiveAdapter  (supabase-js v2)            │
 │ dashboard.js My Reports · trends · My Bookings · Family · Profile        │
 │ checkout.js patients → slot → review → login → pay → confirmation        │
 └───────┬──────────────────────────────┬───────────────────────────┬───────┘
         │ phone OTP (Auth)             │ REST (RLS: own rows only) │ functions.invoke (JWT)
         ▼                              ▼                           ▼
 ┌──────────────────────── Supabase project (Mumbai, ap-south-1) ────────────────────────┐
 │ Auth (phone) ── Send SMS hook ──► send-otp-hook ──► WhatsApp Cloud API / MSG91 (DLT)   │
 │ Postgres: profiles, patients, addresses, prices, bookings, booking_items,             │
 │           booking_events, payments, webhook_events, reports, audit_log, staff         │
 │ Storage:  private bucket "reports"  (<account_id>/<report_id>.pdf)                    │
 │ Edge Functions:                                                                       │
 │   create-order    recompute price (paise) → place_booking() → Razorpay Orders API      │
 │   verify-payment  HMAC(order_id|payment_id) → mark_payment_paid() (idempotent)         │
 │   razorpay-webhook X-Razorpay-Signature → paid / failed / refunded (idempotent)        │
 │   report-download ownership check → 2-minute signed URL → audit_log                   │
 │   ingest-report   (stub) LIMS → upload PDF + markers → booking "report_ready"          │
 └───────────────────────────────▲────────────────────────────────────▲──────────────────┘
                                 │ Orders / Payments REST (key secret) │ webhooks
                                 └──────────── Razorpay ───────────────┘
                     Browser ⇄ checkout.razorpay.com (Checkout.js, opened with order_id)
```

Payment flow (live): **Pay** → `create-order` (server reprices from `public.prices`, creates a
`pending_payment` booking + Razorpay order) → Razorpay Checkout.js opens with that `order_id` →
on success the browser calls `verify-payment` (signature check) → booking becomes `booked/paid`.
The webhook (`payment.captured`) marks the same booking paid even if the browser closed early.
Pay-at-home skips Razorpay: `create-order` books it immediately as `pay_at_collection`.

Repo layout:

| Path | What it is |
|---|---|
| `assets/config.js` | Public runtime config (only publishable keys) |
| `assets/account.js`, `account.css` | Adapters, header state, OTP widget, shared styles |
| `assets/dashboard.js` · `pages/account.html` | My Account |
| `assets/checkout.js` · `pages/checkout.html` | Checkout, demo payment sheet, Razorpay live path |
| `pages/login.html` | Login page (`?next=` return) |
| `assets/demo/reports/*.pdf`, `docs/gen_demo_reports.py` | Sample PDFs for the demo |
| `supabase/migrations/*.sql` | Schema, RLS, booking/payment functions, storage bucket |
| `supabase/functions/*` | Edge Functions (Deno) |
| `supabase/seed.sql`, `supabase/scripts/prices-sql.mjs` | Prices generated from `assets/data/catalog.json` |
| `supabase/config.toml` | Local development config (test OTP numbers) |
| `.env.example` | Every server secret, documented |

---

## 2. Every placeholder

### 2a. Browser — `assets/config.js` (public values only)

| Key | Example | Where to get it | Provided by |
|---|---|---|---|
| `SUPABASE_URL` | `https://abcd1234.supabase.co` | Supabase → Project Settings → API | Biocity's Supabase project (we read it once access is shared) |
| `SUPABASE_ANON_KEY` | `eyJ…` / `sb_publishable_…` | Same screen — the **anon / publishable** key, never the service role | Biocity's Supabase project |
| `RAZORPAY_KEY_ID` | `rzp_test_…` → `rzp_live_…` | Razorpay Dashboard → Account & Settings → API Keys | Biocity (Razorpay account owner) |
| `TURNSTILE_SITE_KEY` | `0x4AAAA…` (optional) | Cloudflare → Turnstile → Add site | Whoever runs Biocity's Cloudflare/DNS; can be ours |
| `OTP_CHANNEL` | `'whatsapp'` or `'sms'` | Wording on the login screen; must match `OTP_DELIVERY` | Decision by Biocity |
| `SUPPORT_PHONE` | `'+918860606141'` | Already set | — |
| `SUPPORT_WHATSAPP` | `'918860606141'` | Already set | — |

`DEMO_MODE` is computed — it turns off only when `SUPABASE_URL`, `SUPABASE_ANON_KEY` and
`RAZORPAY_KEY_ID` are all set. The Google Analytics id (`G-XXXXXXXXXX` in `index.html`) is a
separate pre-existing placeholder; checkout events send only item ids/names/prices, never
names, phone numbers or addresses, and are suppressed in demo mode.

### 2b. Server — Supabase Edge Function secrets (`.env.example`)

| Secret | Where to get it | Provided by |
|---|---|---|
| `RAZORPAY_KEY_ID` | Razorpay → API Keys (same id as the browser) | Biocity |
| `RAZORPAY_KEY_SECRET` | Razorpay → API Keys (shown once when generated) | Biocity (generate with us on a call, paste straight into Supabase secrets) |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay → Webhooks → Add webhook → secret (we choose a random string) | Us, entered in Biocity's Razorpay dashboard |
| `SEND_SMS_HOOK_SECRET` | Supabase → Auth → Hooks → Send SMS → Generate secret (`v1,whsec_…`) | Us, inside Biocity's Supabase project |
| `OTP_DELIVERY` | `sms`, `whatsapp`, or `whatsapp,sms` (WhatsApp first, SMS fallback) | Decision by Biocity |
| `MSG91_AUTH_KEY` | MSG91 → API → Auth key | Biocity's MSG91 account |
| `MSG91_TEMPLATE_ID` | MSG91 → SMS → Templates → template linked to the **DLT template id** | Biocity (DLT registration is in Biocity's legal name) |
| `MSG91_OTP_VAR` | Variable name used in that template (default `otp`) | Us |
| `MSG91_SENDER_ID` | 6-letter DLT header, e.g. `BIOCTY` (optional if set on the template) | Biocity (DLT) |
| `WA_PHONE_NUMBER_ID` | Meta Business Manager → WhatsApp → API Setup | Biocity's WhatsApp Business account |
| `WA_ACCESS_TOKEN` | Meta → System user → permanent token with `whatsapp_business_messaging` | Biocity (Meta admin) |
| `WA_TEMPLATE_NAME` / `WA_TEMPLATE_LANG` | Approved **Authentication** template with `{{1}}` and copy-code button | Us (create) + Meta approval |
| `WA_TEMPLATE_HAS_BUTTON` | `true` for authentication templates with a copy-code button | Us |
| `WA_GRAPH_VERSION` | Graph API version, default `v21.0` | Us |
| `TURNSTILE_SECRET_KEY` | Cloudflare → Turnstile → site secret; also paste into Supabase → Auth → Bot protection | Same owner as site key |
| `ALLOWED_ORIGINS` | Comma-separated site origins allowed to call the functions | Us |
| `REPORT_URL_TTL_SECONDS` | Signed URL lifetime (30–600, default 120) | Us |
| `INGEST_API_KEY` | Long random string shared with the LIMS job | Us + LIMS vendor |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | **Injected automatically** into deployed functions — do not set | — |

Supabase dashboard settings (not env vars): Auth → Providers → Phone (enable; SMS OTP expiry
**300 s**; OTP length 6), Auth → Rate limits, Auth → Hooks → Send SMS, Auth → Bot protection,
Auth → Sessions (login duration, Pro plan).

---

## 3. Go-live checklist

**Supabase**
1. Biocity creates the organisation and project: region **Mumbai (ap-south-1)**, plan **Pro**
   (daily backups, no pausing, session controls, 7-day log retention). Invite our developer as *Developer*.
2. `npx supabase login && npx supabase link --project-ref <ref>`.
3. `npx supabase db push` — applies `supabase/migrations/*` (schema, RLS, functions, `reports` bucket).
4. Load prices: `node supabase/scripts/prices-sql.mjs | psql "<connection string>"` (or paste
   into the SQL editor). Re-run whenever `assets/data/catalog.json` changes — checkout uses
   these prices, not the browser's.
5. Secrets: fill a private copy of `.env.example` → `npx supabase secrets set --env-file supabase/.env`.
6. Deploy functions:
   `npx supabase functions deploy create-order verify-payment report-download`
   `npx supabase functions deploy razorpay-webhook send-otp-hook ingest-report --no-verify-jwt`
7. Auth → Providers → **Phone**: enable, OTP expiry 300 s, length 6. No built-in SMS provider is needed.
8. Auth → Hooks → **Send SMS hook** → HTTPS → `https://<ref>.supabase.co/functions/v1/send-otp-hook`,
   generate the secret, store it as `SEND_SMS_HOOK_SECRET`.
9. Auth → Rate limits: SMS sent ≈ 60/hour to start; token verifications 30 per 5 min per IP.
10. **Remove all test phone numbers** (Auth → Providers → Phone → Test OTPs). They exist only in local `config.toml`.
11. Auth → URL configuration: Site URL `https://biocityhealthcare.com`; add the UAT URL.
12. Staff: create staff logins, then `insert into public.staff (user_id, role) values ('<uuid>', 'staff');`.

**OTP delivery** (one or both)
13. MSG91: DLT entity + header (sender ID) + OTP content template approved on the DLT portal, then
    the same template in MSG91 with the DLT template id; set `MSG91_*`.
14. WhatsApp: Business verification, a dedicated number, an approved *Authentication* template; set `WA_*`.
15. Set `OTP_DELIVERY` and the matching `OTP_CHANNEL` in `config.js`.

**Razorpay**
16. Biocity completes KYC/activation; invite us as a team member (role *Developer* or *Manager*).
17. Test mode first: test keys in Supabase secrets + `RAZORPAY_KEY_ID` in `config.js`; run the test plan below.
18. Webhook: URL `https://<ref>.supabase.co/functions/v1/razorpay-webhook`, events
    **payment.captured, payment.failed, refund.processed**, secret = `RAZORPAY_WEBHOOK_SECRET`.
    Create it separately in test and live mode.
19. Settings → Payment capture: **automatic** (bookings are confirmed on signature verification;
    the webhook flips the payment row to `captured`).
20. Switch to live keys (`rzp_live_…`) in both places; repeat a ₹1-level real payment + refund.

**Site**
21. Fill `assets/config.js` (three keys → demo mode turns off automatically). Optional Turnstile
    site key + Supabase Auth bot protection with the secret.
22. Headers / CSP (Hostinger `.htaccess`; on GitHub Pages use a `<meta http-equiv>` CSP):
    ```
    Content-Security-Policy:
      default-src 'self';
      script-src 'self' 'unsafe-inline' https://checkout.razorpay.com https://cdn.jsdelivr.net https://challenges.cloudflare.com https://www.googletagmanager.com;
      connect-src 'self' https://<ref>.supabase.co wss://<ref>.supabase.co https://api.razorpay.com https://lumberjack.razorpay.com https://www.google-analytics.com;
      frame-src https://api.razorpay.com https://checkout.razorpay.com https://challenges.cloudflare.com;
      img-src 'self' data: blob: https://*.razorpay.com https://<ref>.supabase.co;
      style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
      font-src 'self' https://fonts.gstatic.com;
    Referrer-Policy: strict-origin-when-cross-origin
    Strict-Transport-Security: max-age=31536000; includeSubDomains
    X-Content-Type-Options: nosniff
    Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(self "https://checkout.razorpay.com")
    ```
    `'unsafe-inline'` is needed because the existing pages use inline scripts and `onclick` handlers.
23. If reports should be served from a branded domain (e.g. `reports.biocityhealthcare.com` on
    Hostinger), point a CNAME at Supabase's custom-domain add-on; otherwise signed URLs use `<ref>.supabase.co`.
24. The GitHub Pages workflow uploads the whole repo. `supabase/`, `docs/` and `.env.example`
    contain no secrets but would be publicly readable — exclude them from the Pages artifact (or
    move the site into a `site/` folder) before merging.
25. Remove `noindex` from login/account/checkout only if desired (they are intentionally `noindex`).
26. Update the Privacy Policy (DPDP Act 2023): purposes, retention, grievance officer, consent
    withdrawal; bump `CONSENT_VERSION` in `account.js` when the text changes.

---

## 4. Test plan

**Demo (today, no keys)** — open `pages/login.html`, any 10-digit mobile starting 6–9, code `123456`.
- Login: consent required; 30 s resend timer; 4 sends / 10 min → "too many codes"; 3 wrong codes → 2-minute lockout countdown; 5-minute expiry shown.
- My Account: reports grouped by family member; View / Download PDF; trend chart switches HbA1c / Vitamin D / Total cholesterol; bookings timeline; Rebook adds to cart; add/edit/remove family; profile + addresses; logout.
- Checkout: add a package → Proceed to Book (and package popup → Book now) → choose self + family per item → address + slot (next 7 days, 6 AM–10 PM, same-day needs 2 h) → review (per-person totals) → inline login without losing the cart → Pay online:
  - UPI ID `name@okbank` → success; `fail@demo` → failure → Try again.
  - Card `4111 1111 1111 1111` → success; `4000 0000 0000 0002` → declined → retry with 4111…
  - Netbanking / Wallet → success; "Simulate failure" toggle → failure.
  - Pay at home → booking received.
- Confirmation: booking ID, slot, patients, amount, payment status, `.ics` download, WhatsApp share, My Bookings link; cart is empty; booking listed in My Bookings.

**Live (Razorpay test mode + Supabase)**
1. Login with a real number → code arrives on WhatsApp/SMS within 10 s; wrong code ×3 → locked; expired code rejected by Supabase.
2. Two accounts: B must never see A's patients, bookings or reports (also try direct REST calls with B's token).
3. Tamper test: edit the cart price in localStorage → Razorpay order amount still equals `public.prices`.
4. Razorpay test UPI `success@razorpay` → booking `booked/paid`; `failure@razorpay` → `failed`, retry works.
5. Test card success and failure; close the browser right after paying → webhook still marks the booking paid.
6. Replay the same webhook (Dashboard → Webhooks → Resend) → no duplicate changes (`webhook_events`).
7. Refund from Razorpay → `refund.processed` → booking shows *Refunded / Partly refunded*.
8. Upload a PDF via `ingest-report` (or Storage + SQL) → report appears as Ready → View/Download uses a signed URL that expires after 2 minutes; `audit_log` has `report.view` / `report.download`.
9. Pay at home → booking `booked / pay_at_collection`; staff advances status → timeline updates.
10. Light/dark, mobile/desktop, keyboard-only and screen-reader pass on login, checkout and account.

---

## 5. What we need from Biocity

**Three accounts (owned by Biocity, we get team access)**
1. **Razorpay** — activated business account (KYC done), team access for us, test + live API keys generated on a call.
2. **Supabase** — organisation + project in Mumbai on the **Pro** plan (≈ US$25/month) billed to Biocity, us invited as Developer.
3. **OTP delivery** — WhatsApp Business (Meta-verified number + approved authentication template) **and/or** MSG91 with DLT registration (entity, sender ID, OTP template).

**Decisions**
- Final prices per package/test (catalog.json is the source; any change must be re-synced to Supabase).
- Prepaid only, pay-at-home only, or both (both are built). Any prepaid discount?
- Refund & cancellation policy (window, who approves, partial refunds) — the refund page must match.
- GST invoices: GSTIN, invoice format/numbering, who issues them (Razorpay invoices vs. accounting system).
- Login duration (demo keeps you logged in 30 days; Pro allows time-box / inactivity timeout).
- Consent text and **grievance officer** name/email for the DPDP notice; data-retention period for reports.
