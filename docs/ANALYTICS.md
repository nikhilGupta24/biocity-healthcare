# Analytics — Microsoft Clarity + Google Analytics 4

Internal notes (the `docs/` folder is excluded from the published site).

## Files

| File | Role |
| --- | --- |
| `assets/analytics-config.js` | IDs and switches, plus host rules. Loaded on every page before `analytics.js` and `site.js`. |
| `assets/analytics.js` | Loads Clarity and GA4 after first paint. Defines `window.bioTrack(name, params)`, the delegated listeners (clicks, fields, search, scroll), Clarity masking and the opt-out control. |
| `assets/site.js` | Feature code calls `track(...)` at the points where things actually happen: cart, popups, lead saves, menus, BMI. |
| `index.html` | Find My Test calls `bioTrack('find_my_test_complete', …)`. The old `G-XXXXXXXXXX` placeholder snippet is gone. |
| `pages/privacy.html#analytics` | Public notice and the opt-out button. Every footer links to it as "Analytics & cookies". |

Script order on every page: `icons.js` → `leads-config.js` → `analytics-config.js` → `analytics.js` → `site.js`.

## IDs and where they apply

```js
window.BIO_ANALYTICS = {
  clarityId: 'zzzd29of9j',                 // preview + demo (Clarity project "Biocity – Preview", developer-owned)
  ga4Id: '',                               // preview + demo GA4 measurement ID — GA is off while empty
  production: { clarityId: '', ga4Id: '' },// used *only* on biocityhealthcare.com / www (empty = off there)
  enabled: true,                           // master switch
  debug: false                             // true = log every event to the console everywhere
};
```

| Where | `site_variant` | IDs used | Loads? |
| --- | --- | --- | --- |
| GitHub Pages preview (`nikhilgupta24.github.io/biocity-healthcare/`) | `preview` | top-level | yes |
| Hostinger demo (`demo.biocityhealthcare.com`, `deploy-demo/.htaccess` CSP already allows Clarity + GA4) | `preview` | top-level | yes |
| `…/payment-login-demo/` | `demo` | top-level | yes, once the demo branch has these files (see "Demo" below) |
| `biocityhealthcare.com`, `www.` | `production` | `production.*` only | only when those are filled |
| `localhost`, `127.0.0.1`, `file://` | `preview` | top-level | **no**, unless `?analytics=debug` |
| `web.biocityhealthcare.com` (leads API / dashboard) | — | — | never (`blockedHosts`) |

Analytics never loads when:

- the visitor opted out (`localStorage.bio_analytics_optout = '1'`),
- the browser sends Global Privacy Control (`navigator.globalPrivacyControl`), or
- `enabled` is `false`.

`?analytics=debug` turns analytics on for local dev, logs every event with `console.debug('[bio-analytics] …')` and sends GA4 `debug_mode` so hits appear in DebugView. It sticks for the browser tab (sessionStorage) until `?analytics=off`.

### Add the GA4 measurement ID (preview)

1. GA4 → Admin → Data streams → Web → copy the measurement ID (`G-XXXXXXXXXX`).
2. Paste it into `ga4Id` in `assets/analytics-config.js`. Nothing else changes.
3. In the same data stream → Enhanced measurement:
   - keep **page views**, **scrolls** and **outbound clicks** (outbound clicks are not tracked in code);
   - turn **off "Form interactions"**, because we send our own `form_start` and GA's automatic one would duplicate it;
   - "Site search" can stay on (it is unused, since our search boxes don't put terms in the URL).
4. Admin → Data settings → Data collection: leave **Google signals off**. Data retention: 14 months.
5. Admin → Custom definitions → register the event-scoped dimensions you want in reports: `site_variant`, `page_type`, `view_context`, `source`, `location`, `form_type`, `search_scope`, `search_results`, `bmi_band`, `age_group`, `age_band`, `sex`, `concerns`, `recommended_item`, `article`, `read_depth`, `question_id`, `faq_topic`, `gallery_type`, `category`, `segment`, `menu`, `booking_context`, `error`, `bio_event`. Also register `site_variant` as a user-scoped dimension.
6. Admin → Events → mark as key events: `generate_lead`, `callback_request`, and optionally `newsletter_signup` and `begin_checkout`.

### Go-live: switch to Biocity's production IDs

The live site today uses GTM `GTM-TKV29LX2` and GA4 `G-J2C1GQYPLT`.

1. Put `G-J2C1GQYPLT` in `production.ga4Id`. Keep the preview on its own GA4 property or stream, so preview and QA traffic never lands in Biocity's data.
2. Create a Clarity project under Biocity's own Microsoft account (for example "Biocity Healthcare") and put its ID in `production.clarityId`. Alternatively, add Biocity as an admin on `zzzd29of9j` and transfer it, but a separate production project keeps preview recordings out.
3. **GTM:** this build calls `gtag.js` directly. Do not also load `GTM-TKV29LX2` with a GA4 Configuration/Google tag for `G-J2C1GQYPLT` inside it, because every page view and event would be counted twice. If marketing still needs GTM (Ads conversions, Meta pixel and so on), load the GTM container for those tags only and remove the GA4 tag from it, or move everything into GTM and set `production.ga4Id` to `''`.
4. **CSP:** the production `.htaccess` on `golive/prep` (`deploy/htaccess.production`, currently Report-Only) must allow:
   - `script-src`: `https://www.clarity.ms https://scripts.clarity.ms` (GA's `https://www.googletagmanager.com` is already listed)
   - `connect-src`: `https://*.clarity.ms` (GA's `*.google-analytics.com` / `*.analytics.google.com` are already listed)
   - `img-src`: `https://*.clarity.ms https://c.bing.com https://*.google-analytics.com https://*.googletagmanager.com`

   No page on `main` has a CSP `<meta>` tag, so nothing else needs changing.
5. Link Clarity ↔ GA4 (next section) on the production projects.

### Link Clarity ↔ GA4

In Clarity go to Settings → Setup → Google Analytics integration → **Get started**, and sign in with a Google account that has Editor access to the GA4 property. Clarity then adds a `Clarity` dimension to GA4 with a replay link for each session, and GA4 segments become usable as Clarity filters. Do this once the GA4 ID is live; it needs no code change.

## Event dictionary

All events go through `bioTrack(name, params)`. GA4 receives the GA name below, with `bio_event` = dictionary name whenever the two differ. Clarity receives `clarity('event', name)`, plus a session tag (`clarity('set', name, value)`) for the key parameter. Every event also carries `site_variant` and `page_type` (set globally).

Item-bearing events use the GA4 ecommerce `items` array: `item_id` (`p<num>` for a package, `t<code>` for a test), `item_name`, `item_category` (section or department), `item_variant` (`package` | `test`), `item_brand`, `price` (INR, from `catalog.json`), `quantity`. View, cart, checkout and lead events add `value` and `currency: 'INR'`.

| Event (dictionary) | GA4 event | When | Params |
| --- | --- | --- | --- |
| `book_now_click` | `book_now_click` | Any Book Now / Book Home Visit CTA (`[data-act=book]`, `onclick=openModal…`) | `source` (zone or section id), `booking_context` (`general` · `package` · `test` · `corporate` · `named`), `item_id`/`item_name` when the CTA names a catalog item |
| `package_view` | `view_item` | Package popup opens | `view_context: popup`, `items`, `value`, `currency`, `source` |
| `test_view` | `view_item` | Test popup opens | as above |
| `package_detail_view` | `view_item` | `catalog.html?pkg=N` | `view_context: detail_page`, `items`, `value`, `currency` |
| `test_detail_view` | `view_item` | `catalog.html?test=CODE`, or a `test-*.html` landing page | `view_context: detail_page` · `landing_page`, `items`, `value` |
| `view_item_list` | `view_item_list` | A package or test strip is ≥25% on screen; re-sent when it shows a new set (home tabs) | `item_list_id`/`item_list_name` (`home_strip_<tab>`, `pkgs_<spec>`, `catalog_section_1`, …), `items` (≤20) |
| `select_item` | `select_item` | Click on a package or test card, link or search result | `item_list_id` (zone), `items` |
| `add_to_cart` / `remove_from_cart` | same | Cart add / remove | `items`, `value`, `currency`, `source` |
| `view_cart` | `view_cart` | Cart drawer opens | `items`, `cart_size`, `value` |
| `begin_checkout` | `begin_checkout` | "Proceed to Book" from the cart | `items`, `value`, `currency` |
| `search` | `search` | Mega menu, mobile menu, home search, home finder or catalog search; sent after a 1.2 s pause or on blur, once per term | `search_term` (**only if it exactly matches a catalog package, test, section, department or quick-search name**, otherwise `free_text`), `search_scope`, `search_results` (`0` · `1-5` · `6-20` · `21+`) |
| `find_my_test_complete` | same | Find My Test result shown | `age_band`, `sex` (`female` · `male` · `not_specified` · `not_set`), `concerns` (chip slugs joined by `\|`), `concern_count`, `recommended_item`, `items` |
| `bmi_calculated` | same | BMI result (home + BMI page) | `bmi_band` (`underweight` · `healthy_weight` · `overweight` · `obese_class_i` · `obese_class_ii` · `young_bmi_for_age`), `age_group`, `recommended_item`. Never height, weight or the BMI value. |
| `mega_menu_open` | same | Desktop mega menu opens (throttled to once per 15 s) / mobile menu opens | `menu` (`desktop` · `mobile`) |
| `mega_menu_category` | same | A category stays selected for 0.9 s (desktop hover), a category is opened (mobile), or a quick filter is clicked | `category`, `segment` (`checkups` · `lab_tests`), `menu` |
| `call_click` / `whatsapp_click` / `email_click` | same | `tel:` / `wa.me` / `mailto:` links | `location` (zone: `header`, `footer`, `mobile_bar`, `callback_bar`, `floating_whatsapp`, `form_error`, section id…) |
| `faq_open` | same | An FAQ item opens (home FAQ + inner-page FAQs) | `question_id` (`q<n>`, position on the page), `faq_topic` (home categories) |
| `gallery_open` | same | Camp gallery or photo gallery opens the lightbox | `gallery_type` (`camp` · `photo`), `category`, `location` |
| `blog_read` | same | Article body read to 50% and to 90% | `article` (file slug), `read_depth` (`50` · `90`) |
| `cta_callback_open` | same | First focus or click in the callback bar | `source: callback_bar` |
| `form_start` | same | First keystroke or selection in a form type, once per page | `form_type` (`booking` · `cart` · `contact` · `callback` · `newsletter_home` · `newsletter_blog` · `bmi`) |
| `form_error` | same | Lead API rejected or unreachable | `form_type`, `error` (`validation` · `rate_limited` · `captcha` · `network` · …) |
| `generate_lead` | `generate_lead` | Booking, cart or contact form **saved by the leads API** | `form_type`, `items` + `value` when a package was chosen or the cart was booked |
| `callback_request` | same | Callback **saved** | `form_type: callback` |
| `newsletter_signup` | same | Newsletter **saved** | `form_type`, `marketing_opt_in` |
| outbound clicks | `click` | GA4 enhanced measurement (no code) | — |

Clarity session tags: `site_variant`, `page_type` on every page; per-event tags for item views, add to cart, search, form starts, leads, BMI band, Find My Test pick, blog article, mega-menu category, FAQ question, CTA source and contact-link location. Sessions with `begin_checkout`, `generate_lead`, `callback_request` or `newsletter_signup` are prioritised with `clarity('upgrade', …)`.

## Privacy measures

- **No personal data in analytics.** Events carry only catalog IDs, names, prices and fixed categories. `bioTrack` also scrubs any param whose key looks personal (`name`, `phone`, `email`, `city`, …) or whose value looks like an email or phone number. Free-text search terms are reduced to `free_text`.
- **Clean URLs.** GA4's `page_location` drops query params named like personal fields, values that look like an email or phone number, and `analytics`. UTM parameters are kept. Every lead form is `method="post"`, and the lead inputs only get `name` attributes from JavaScript, so details can't end up in a URL even if JavaScript fails.
- **Clarity masking.** `data-clarity-mask="true"` is in the markup of every form (booking modal, callback bar, contact form, both newsletters), on the BMI inputs and the BMI result, and on the cart drawer template. At runtime `analytics.js` also masks every `form`, `input`, `select`, `textarea`, the cart drawer, the booking package summary, the BMI result and the Find My Test result, including elements added later (MutationObserver). Masking holds whatever the project's masking mode is. Also set **Settings → Masking → Strict or Balanced** in the Clarity project.
- **No advertising use.** GA4: `allow_google_signals: false`, `allow_ad_personalization_signals: false`, and Consent Mode defaults `ad_storage`/`ad_user_data`/`ad_personalization: denied`, `analytics_storage: granted` (hits carry `npa=1`, `gcs=G101`). Clarity: `consentv2` with `ad_Storage: denied`. Microsoft's Clarity tag loader still always requests `c.clarity.ms/c.gif`, which redirects to `c.bing.com` (Microsoft `MUID` sync). That can't be switched off from the page, so the privacy notice mentions it.
- **Opt-out.** The privacy page button sets `localStorage.bio_analytics_optout = '1'`. It then clears `_ga*`/`_gid`/`_clck`/`_clsk` cookies, sets `ga-disable-<id>` and reloads; from then on neither vendor is loaded at all. "Turn analytics back on" removes the flag. Global Privacy Control is honoured automatically.
- **No banner.** The disclosure is the privacy-page section plus the "Analytics & cookies" footer link on every page (the client removed popups). Revisit this if the site starts targeting EEA/UK visitors.

## Performance

`analytics.js` is about 20 KB unminified (8 KB gzipped) and does no network work up front. The vendor scripts are injected asynchronously after the `load` event, via `requestIdleCallback` (3 s timeout; fallback `setTimeout` 1.2 s; hard cap 5 s after start). Nothing is inserted into the layout, so there is no layout shift.

## Demo (`/payment-login-demo/`)

The demo is deployed from `feature/accounts-payments`, which has no analytics files until `main` is merged into it. After that merge it reports with `site_variant = demo` (Clarity tag + GA4 param) to the same preview IDs.

## Verify

**Local:**

```
python3 -m http.server 8010
open "http://127.0.0.1:8010/index.html?analytics=debug"
```

DevTools → Console (Verbose level) shows `[bio-analytics] active …` followed by one `[bio-analytics] event …` line per event. In the Network tab, filter on `clarity` to see `www.clarity.ms/tag/zzzd29of9j`, `scripts.clarity.ms/…/clarity.js` and `*.clarity.ms/collect`. Without `?analytics=debug`, localhost makes no analytics requests.

**GA4 DebugView:** open any page with `?analytics=debug` (it sets `debug_mode`), then GA4 → Admin → DebugView. Or use the Google Tag Assistant extension.

**GA4 Realtime:** Reports → Realtime, filtered by the `site_variant` dimension.

**Clarity:** Dashboard / Recordings, which take about 30 min to 2 h to show up. Filter by Custom tags → `site_variant` / `page_type`, or by Smart events → Custom events (the names in the table above). In a replay, every form field should show as masked.

**In the console**, with debug on: `bioTrack.log` holds the last 300 events and `BIO_ANALYTICS` shows the resolved state (`variant`, `active`, `reason`).
