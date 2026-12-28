# Illustrated health scenes — asset sources & licences

Everything below is self-hosted under `assets/anim/` (no CDN, no third-party code; works with the demo's `default-src 'self'` CSP).

| Asset | Source | Licence |
|---|---|---|
| `anim.js`, `anim.css` | Biocity own work | Biocity |
| `illus/*-480.webp`, `illus/*-800.webp` (27 scenes, 4:3) | Generated for Biocity with an AI image tool (Cursor GenerateImage) from one fixed style template — warm painterly/flat editorial style, Indian characters across ages, genders and dress (hijab, turban, saree, kurta), soft daylight, brand teal/green with warm accents; negative list: no text or logos, no needles/syringes/blood, no diagnostic content, no distorted hands or faces. 1200×896 sources cropped to 4:3 and encoded with `cwebp` (q82, 480w ≤ 35 KB, 800w ≤ 60 KB) | Biocity-commissioned. Check the image tool's terms; **before production, Biocity brand and medical-tone sign-off is required**, ideally with a designer pass over small artefacts |

Every plate was reviewed at full size for hands, faces, stray text and brand marks; rejected takes (copied heart motif, a laptop logo, an outfit too casual for the brand) were regenerated.

## Scenes

| Scene | Used for | Alt text / caption chip |
|---|---|---|
| `hiw-book`, `hiw-visit`, `hiw-lab`, `hiw-report` | Home · How it works | decorative (the step heading says it) |
| `res-match` | Find My Test result | decorative; tinted by the matched package family |
| `fam-*` (16) | Package popup, catalog package/test page hero, test and checkup landing pages | `SCENES` in `anim.js` |
| `bmi-under`, `bmi-healthy`, `bmi-over` | BMI result (home + BMI calculator) | `SCENES` in `anim.js` |
| `contact-team` | Contact page hero | `SCENES` in `anim.js` |
| `book-done` | Booking confirmed sheet (booking modal) | `SCENES` in `anim.js` |
| `lost-404` | Demo 404 page (`deploy-demo/404.html`) | inline `alt` |

Package → scene mapping is data-driven from `assets/icons/icons.js` (family, panel-subject and section keys → `GROUPS` in `anim.js`; anything unmatched shows `fam-fullbody`). The tint is the family's exact `icons.js` `HUE` value.
