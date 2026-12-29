# Mobile app shell

On phones the site runs as an app: top app bar, 5-tab bottom bar (Home · Tests · Find My Test · Cart · More),
bottom sheets, universal search, Home feed, Tests tab, step-by-step Find My Test / BMI, PWA install card.
Desktop is untouched.

## When it applies

`(max-width: 820px), (pointer: coarse) and (max-height: 500px)` — ≤820px wide, or a touch screen ≤500px
tall (a phone in landscape). The string lives in `assets/mobile/boot.js` (`window.MA_MQ`),
`tools/mobile-shell.mjs` (stylesheet `media` + the catalog inline script) and `assets/mobile/app.js` (fallback).
Change all three together.

## How desktop stays identical

- Shell markup is injected into every page with the `hidden` attribute (marker comments `<!--ma:head-->`,
  `<!--ma:top-->`, `<!--ma:bottom-->`, `<!--ma:feed-->` in index, `<!--ma:cat-->` in catalog).
- `assets/mobile/app.css` is linked with the media query above and is the only stylesheet that un-hides it.
- `assets/mobile/boot.js` (deferred, ~1 KB gzip) loads `app.js` only when the query matches. `app.js` lazy-loads
  `home.js`, `tests.js`, `search.js`, `flow.js`. A guard style hides runtime UI (sheets, overlays) outside the query.
- The SVG sprite is 0×0 absolutely positioned (`hidden` does not hide `<svg>`).

## Editing the shell markup

Edit `tools/mobile-shell.mjs`, then run it (idempotent — replaces everything between the markers):

```sh
node tools/mobile-shell.mjs
```

Bump `V` in that file whenever `assets/mobile/*` changes, so browsers fetch the new files.

## Service worker (off by default)

`assets/app-config.js`:

- `swEnabled:false` (default) — no worker is registered. Any previously registered Biocity worker is
  unregistered and its `biocity-*` caches are deleted on the next visit (kill-switch).
- To enable: set `swEnabled:true`, bump `swVersion`, deploy. `sw.js` is network-first for HTML (offline
  fallback `offline.html`), stale-while-revalidate for static assets, cache name versioned by `swVersion`.
- To roll back: set `swEnabled:false` and deploy. Bump `swVersion` on every deploy while it is on.

`install:false` hides the inline "Add to Home Screen" card (shown once per user, after engagement, never as a modal).

## Analytics

Events go through the existing `bioTrack` (no PII): `tab_click`, `sheet_open`, `quick_action`, `story_open`,
`search_open`, `search`, `search_select`, `section_jump`, `promo_click`, `card_open`, `tests_segment`,
`tests_filter`, `city_select`, `flow_start`, `flow_step`, `flow_complete`, `find_my_test_complete`, `faq_open`,
`back_to_top`, `article_progress`, `theme_change`, `pwa_install_*`, plus the existing cart/booking events.
