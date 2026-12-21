# Icon & illustration credits — `assets/icons/`

All package / panel / test icons and the composed hero illustrations are rendered from **`assets/icons/icons.js`**.
The symbols are bundled inline in that file (injected once per page as `<symbol id="hi-…">`); nothing is fetched from a CDN at runtime.

## Sources and licences

| Source | Licence | Used for |
| --- | --- | --- |
| [Healthicons](https://healthicons.org) — `resolvetosavelives/healthicons`, outline set (48 px), commit `df98bb1` (2026-11-26) | **CC0 1.0 Universal** (public domain) — no attribution required; credited here as good practice | 80 medical subject icons (organs, samples, conditions, people, devices) |
| [Lucide](https://lucide.dev) | **ISC** — © Lucide Contributors (and © Cole Bemis 2013–2022 for Feather-derived icons). Permission to use, copy, modify and distribute with or without fee is granted, provided the copyright notice and permission notice appear in copies. | Base shapes of 5 composites drawn for subjects Healthicons doesn't cover: `hi-lipid` (heart + droplet), `hi-vitd` (sun + "D"), `hi-ions` (droplet + bolt), `hi-sleep` (moon + z), `hi-gift` |

The composed hero illustrations (blobs, atom orbits, core disc, satellites, sparkles) are original Biocity artwork generated in code by `BI.illo()`; the orbit motif echoes the Biocity atom logo.

No stock photography is used.

## How the symbols were produced

1. Only the SVGs listed below were downloaded (sparse `git clone` of the Healthicons repository, read-only).
2. Each 48 px outline icon was scaled ×0.5 onto the site's **24 px grid** with the transform baked into the path data, hard-coded fills/strokes/clip paths removed so the glyph follows `currentColor`, and coordinates rounded to 0.1 px (SVGO 4, `preset-default`, multipass).
3. Line weight is unified at render time with a small `stroke-width` (`--bsw`, set per badge size in `site.css`) so thin outlines stay crisp at 16–18 px and light at 200 px.
4. The resulting markup is stored in the `SYM` table at the top of `icons.js` (one icon per line). To add an icon: optimise the SVG the same way and add a `key:'<path …/>'` line, then reference it from the `SUBJ` / `FAM` mapping tables.

Size: 85 symbols ≈ 55 KB of markup; the whole `icons.js` module is ≈ 82 KB raw / ≈ 31 KB gzip and is cached across pages.

## Symbol → source file (Healthicons `public/icons/svg/outline/…`)

| Symbol | Source |
| --- | --- |
| `hi-drop` | body/blood-drop |
| `hi-cells` | body/blood-cells |
| `hi-vessel` | body/blood-vessel |
| `hi-heart` | body/heart-organ |
| `hi-cardio` | symbols/heart-cardiogram |
| `hi-heartbeat` | symbols/heartbeat |
| `hi-liver` | body/liver |
| `hi-kidneys` | body/kidneys |
| `hi-thyroid` | body/thyroid |
| `hi-glucometer` | devices/diabetes-measure |
| `hi-sugar` | symbols/diabetes-blood-sample |
| `hi-pills` | medications/pills-2 |
| `hi-urine` | devices/urine-sample |
| `hi-sample` | devices/medical-sample |
| `hi-uterus` | body/female-reproductive_system |
| `hi-egg` | symbols/egg-cell |
| `hi-prostate` | body/prostate |
| `hi-male` | symbols/male |
| `hi-female` | symbols/female |
| `hi-bone` | body/bone |
| `hi-joints` | body/joints |
| `hi-thermo` | devices/thermometer |
| `hi-virus` | symbols/virus |
| `hi-bacteria` | body/bacteria |
| `hi-mosquito` | zoonoses/mosquito |
| `hi-sti` | conditions/sti |
| `hi-pregnant` | people/pregnant |
| `hi-allergy` | conditions/allergies |
| `hi-autoimmune` | conditions/autoimmune-disease |
| `hi-antibody` | body/antibody |
| `hi-ribbon` | conditions/ribbon |
| `hi-tumour` | body/tumour |
| `hi-gluten` | nutrition/gluten |
| `hi-pancreas` | body/pancreas |
| `hi-gall` | body/gallbladder |
| `hi-dna` | body/dna |
| `hi-microscope` | devices/microscope |
| `hi-cell` | body/cell-nuclei |
| `hi-tubes` | devices/test-tubes |
| `hi-lungs` | body/lungs |
| `hi-eye` | body/eye |
| `hi-brain` | body/neurology |
| `hi-stomach` | body/stomach |
| `hi-intestine` | body/intestine |
| `hi-biochem` | specialties/biochemistry-laboratory |
| `hi-hematology` | specialties/hematology |
| `hi-body` | body/body |
| `hi-woman` | people/woman |
| `hi-man` | people/man |
| `hi-child` | people/child-care |
| `hi-boy` | people/boy-0105y |
| `hi-girl` | people/girl-0105y |
| `hi-young` | people/young-people |
| `hi-elderly` | people/elderly |
| `hi-couple` | people/male-and_female |
| `hi-family` | people/people |
| `hi-officer` | people/officer |
| `hi-laptop` | objects/laptop |
| `hi-running` | exercise/running |
| `hi-weights` | exercise/weights |
| `hi-overweight` | conditions/overweight |
| `hi-scale` | devices/weight |
| `hi-smoking` | symbols/smoking |
| `hi-alcohol` | nutrition/alcohol |
| `hi-mind` | symbols/mental-health |
| `hi-fruits` | nutrition/fruits |
| `hi-factory` | people/factory-worker |
| `hi-driver` | people/truck-driver |
| `hi-srh` | symbols/sexual-reproductive_health |
| `hi-breast` | body/breast |
| `hi-bp` | devices/blood-pressure |
| `hi-hair` | body/hair |
| `hi-skin` | symbols/skin-layers |
| `hi-fever` | conditions/chills-fever |
| `hi-hepatology` | specialties/hepatology |
| `hi-nephrology` | specialties/nephrology |
| `hi-bmi` | symbols/body-mass_index |
| `hi-spine` | body/spine |
| `hi-stethoscope` | devices/stethoscope |
| `hi-health` | symbols/health |
