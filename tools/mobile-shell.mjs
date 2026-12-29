// Injects the mobile app shell (hidden on desktop; un-hidden by assets/mobile/app.css, which only applies ≤820px)
// into every page. Idempotent: re-running replaces the marked blocks.
// Usage: node tools/mobile-shell.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..');
const V = '20261229b';
const files = ['index.html', ...readdirSync(join(ROOT_DIR, 'pages')).filter(f => f.endsWith('.html')).map(f => 'pages/' + f)];

const ICONS = {
  home: '<path d="M3.5 10.2 12 3.5l8.5 6.7V19a1.5 1.5 0 0 1-1.5 1.5h-4.2v-5.8H9.2v5.8H5A1.5 1.5 0 0 1 3.5 19z"/>',
  tests: '<path d="M9 3.5h6M10 3.5v6L4.8 18.2A1.8 1.8 0 0 0 6.4 21h11.2a1.8 1.8 0 0 0 1.6-2.8L14 9.5v-6"/><path d="M7.2 14.5h9.6"/>',
  find: '<path d="M11 3.5l1.8 4.7 4.7 1.8-4.7 1.8L11 16.5l-1.8-4.7L4.5 10l4.7-1.8z"/><path d="M18.5 14.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
  cart: '<circle cx="9.5" cy="19.5" r="1.4"/><circle cx="17.5" cy="19.5" r="1.4"/><path d="M2.5 3.5h2.8l2.4 11.3a1.8 1.8 0 0 0 1.8 1.4h8.1a1.8 1.8 0 0 0 1.8-1.4L21 7.5H6.1"/>',
  more: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><circle cx="17" cy="17" r="3.5"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  pin: '<path d="M12 21s-6.5-5.8-6.5-11A6.5 6.5 0 0 1 18.5 10c0 5.2-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  chev: '<path d="m7 10 5 5 5-5"/>',
  back: '<path d="M15 5 8 12l7 7"/>',
};
const sprite = `<svg class="ma-sprite" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true" focusable="false">${Object.entries(ICONS).map(([k, v]) => `<symbol id="ma-i-${k}" viewBox="0 0 24 24">${v}</symbol>`).join('')}</svg>`;
const ic = k => `<svg class="ma-ic" aria-hidden="true" focusable="false"><use href="#ma-i-${k}"/></svg>`;
const ATOM = `<svg class="atom" viewBox="0 0 180 148" aria-hidden="true" focusable="false"><defs><linearGradient id="maAtomG" x1="0" y1="0" x2="0" y2="148" gradientUnits="userSpaceOnUse"><stop class="atom-s1" offset="0"/><stop class="atom-s2" offset="1"/></linearGradient></defs><g class="atom-rings" stroke="url(#maAtomG)"><g transform="rotate(-4 90 74)"><ellipse class="atom-o" cx="90" cy="74" rx="83" ry="27"/><circle class="atom-e atom-e1" r="8.5"/></g><g transform="rotate(62 90 74)"><ellipse class="atom-o" cx="90" cy="74" rx="83" ry="27"/><circle class="atom-e atom-e2" r="4.8"/></g><g transform="rotate(-58 90 74)"><ellipse class="atom-o" cx="90" cy="74" rx="83" ry="27"/><circle class="atom-e atom-e3" r="4.8"/></g></g><g class="atom-flask"><path class="atom-liq" d="M78.6 77h22.8l4.6 9q1 4-3 4H77q-4 0-3-4z"/><path class="atom-fl" d="M84 55v11l-10 20q-1 4 3 4h26q4 0 3-4L96 66V55M81.5 55h17"/><circle class="atom-in" cx="84.5" cy="84" r="1.7"/><circle class="atom-in" cx="92" cy="86.4" r="1.2"/><circle class="atom-in" cx="97.6" cy="81.6" r="1.4"/></g></svg>`;

function head(R) {
  return `<!--ma:head-->
<link rel="manifest" href="${R}manifest.webmanifest">
<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Biocity"><meta name="apple-mobile-web-app-status-bar-style" content="default">
<link rel="stylesheet" href="${R}assets/mobile/app.css?v=${V}" media="(max-width: 820px), (pointer: coarse) and (max-height: 500px)">
<!--/ma:head-->`;
}
function top(R, file) {
  const home = file === 'index.html';
  return `<!--ma:top-->
${sprite}
<header class="ma-bar" id="maBar" hidden>
  ${home ? '' : `<button class="ma-ib ma-back" type="button" data-ma="back" aria-label="Back">${ic('back')}</button>`}
  <a class="ma-logo" href="${R}index.html" aria-label="Biocity Healthcare — home">${ATOM}<img class="ma-wm" src="${R}assets/brand/biocity-wordmark.svg" alt="" width="306" height="73"></a>
  <button class="ma-city" type="button" data-ma="city" aria-haspopup="dialog" aria-label="Choose your city">${ic('pin')}<span data-ma-city>Delhi NCR</span>${ic('chev')}</button>
  <button class="ma-ib" type="button" data-ma="search" aria-label="Search tests and checkups">${ic('search')}</button>
  <button class="ma-ib" type="button" data-ma="cart" aria-label="Open cart">${ic('cart')}<b class="ma-badge" data-ma-badge aria-hidden="true"></b></button>
</header>
<!--/ma:top-->`;
}
function bottom(R) {
  const tab = (k, label, href, extra = '') => href
    ? `<a class="ma-tab" data-tab="${k}" href="${href}"${extra}>${ic(k)}<span>${label}</span></a>`
    : `<button class="ma-tab" data-tab="${k}" type="button" aria-haspopup="dialog"${extra}>${ic(k)}<span>${label}</span>${k === 'cart' ? '<b class="ma-badge" data-ma-badge aria-hidden="true"></b>' : ''}</button>`;
  return `<!--ma:bottom-->
<div class="ma-cta" id="maCta" hidden></div>
<nav class="ma-tabs" id="maTabs" aria-label="App" hidden><span class="ma-ind" aria-hidden="true"></span>
  ${tab('home', 'Home', R + 'index.html')}
  ${tab('tests', 'Tests', R + 'pages/catalog.html')}
  ${tab('find', 'Find My Test', R + 'index.html#find')}
  ${tab('cart', 'Cart')}
  ${tab('more', 'More')}
</nav>
<script src="${R}assets/app-config.js?v=${V}"></script>
<script src="${R}assets/mobile/boot.js?v=${V}" defer></script>
<!--/ma:bottom-->`;
}

const si = n => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const WA = 'https://wa.me/918860606141?text=Hi%2C%20I%20want%20to%20book%20a%20health%20checkup';
const STORIES = [['fullbody', 'Full body', '#10b981'], ['heart', 'Heart', '#e11d48'], ['diabetes', 'Diabetes', '#0ea5e9'], ['thyroid', 'Thyroid', '#8b5cf6'], ['women', 'Women', '#ec4899'], ['men', 'Men', '#6366f1'], ['kids', 'Kids', '#f97316'], ['senior', 'Seniors', '#0d9488'], ['vitamins', 'Vitamins', '#eab308'], ['organs', 'Liver &amp; kidney', '#c2410c'], ['fever', 'Fever', '#dc2626'], ['allergy', 'Allergy', '#65a30d'], ['cancer', 'Cancer', '#c026d3'], ['lifestyle', 'Lifestyle', '#65a30d']];
function feed() {
  const sk = (cls, n) => Array.from({ length: n }, () => `<div class="${cls} ma-sk" aria-hidden="true"></div>`).join('');
  return `<!--ma:feed-->
<section class="ma-feed" id="maFeed" hidden aria-label="Home">
  <div class="ma-hello">
    <div class="ma-hello-tx"><p class="ma-greet"><i></i><span id="maGreet">Hello</span></p><h1 class="ma-h1">Health checks that <em>come to you.</em></h1></div>
    <div class="ma-qc"><a href="tel:+918860606141" aria-label="Call us free" data-loc="feed_header">${si('phone')}</a><a class="ma-wa" href="${WA}" target="_blank" rel="noopener" aria-label="WhatsApp us" data-loc="feed_header">${si('wa')}</a></div>
  </div>
  <button class="ma-sbox" type="button" data-ma="search" aria-label="Search tests, checkups and health topics">${ic('search')}<span>Search <em id="maHint">tests, checkups, symptoms</em></span><b>Search</b></button>
  <div class="ma-trustline"><span>${si('shield')}NABL · ISO 15189</span><span>${si('star')}4.9 · 3,300+ reviews</span><span>${si('home')}Free home collection</span><span>${si('clock')}Reports in 24 hrs</span></div>
  <div class="ma-qa">
    <button class="hero-qa" type="button" data-ma="book" data-qa="book" style="--h:#ffffff"><i>${si('calendar')}</i><span>Book home visit<small>Takes 2 minutes</small></span></button>
    <a href="pages/full-body-checkup.html" data-qa="fullbody" style="--h:#10b981"><i>${si('shield')}</i><span>Full body checkups<small>From <span data-ma-price="1">₹759</span></small></span></a>
    <button type="button" data-ma="find" data-src="quick_action" data-qa="find" style="--h:#f07d1a"><i>${ic('find')}</i><span>Find My Test<small>3 quick taps</small></span></button>
    <a href="pages/bmi-calculator.html" data-qa="bmi" style="--h:#0ea5e9"><i>${si('scale')}</i><span>BMI check<small>Know your number</small></span></a>
    <a href="pages/offers.html" data-qa="offers" style="--h:#e11d48"><i>${si('star')}</i><span>Offers<small>Packages that save</small></span></a>
    <button type="button" data-ma="contact" data-src="quick_action" data-qa="contact" style="--h:#0d9488"><i>${si('phone')}</i><span>Call / WhatsApp<small>Free advice</small></span></button>
  </div>
  <div class="ma-stories" aria-label="Browse by health topic">
    ${STORIES.map(([k, l, h]) => `<a class="ma-story" href="pages/catalog.html?topic=fam-${k}" data-story="${k}" style="--h:${h}"><span><img src="assets/mobile/story/fam-${k}.webp" alt="" width="64" height="64" decoding="async" fetchpriority="low"${STORIES.findIndex(s => s[0] === k) > 4 ? ' loading="lazy"' : ''}></span>${l}</a>`).join('\n    ')}
  </div>
  <div class="ma-promo" aria-roledescription="carousel" aria-label="Highlights">
    <div class="ma-promo-tr" id="maPromo">
      <button class="ma-slide" type="button" data-promo="bestseller" data-open-pkg="1" style="--a:#065f46;--b:#10b981"><img src="assets/anim/illus/fam-fullbody-480.webp" alt="" width="480" height="360" loading="lazy" decoding="async" fetchpriority="low"><small>Bestseller</small><b>Full Body Checkup at <span data-ma-price="1">₹759</span></b><span>85+ tests · free home collection</span><em>View details</em></button>
      <button class="ma-slide" type="button" data-promo="finder" data-ma="find" data-src="promo" style="--a:#9a3412;--b:#f59e0b"><img src="assets/anim/illus/res-match-480.webp" alt="" width="480" height="360" loading="lazy" decoding="async" fetchpriority="low"><small>Smart finder</small><b>Not sure which test?</b><span>Answer 3 quick questions — we'll match you.</span><em>Find my test</em></button>
      <button class="ma-slide" type="button" data-promo="visit" data-ma="book" style="--a:#075985;--b:#0ea5e9"><img src="assets/anim/illus/hiw-visit-480.webp" alt="" width="480" height="360" loading="lazy" decoding="async" fetchpriority="low"><small>Home collection</small><b>We come to you, 6 AM – 10 PM</b><span>Certified phlebotomist · sealed kits · 60+ cities</span><em>Book a visit</em></button>
      <a class="ma-slide" href="pages/catalog.html?topic=fam-women" data-promo="women" style="--a:#9d174d;--b:#ec4899"><img src="assets/anim/illus/fam-women-480.webp" alt="" width="480" height="360" loading="lazy" decoding="async" fetchpriority="low"><small>For her</small><b>Women's health checkups</b><span>Hormones, thyroid, PCOS, iron &amp; more</span><em>Explore</em></a>
    </div>
    <div class="ma-dots" id="maDots" role="tablist" aria-label="Choose highlight"></div>
  </div>
</section>
<nav class="ma-chips" id="maChips" hidden aria-label="Jump to section"><div class="ma-chips-tr">
  <a class="ma-chip" href="#ma-packages">Packages</a><a class="ma-chip" href="#ma-tests">Lab tests</a><a class="ma-chip" href="#how">How it works</a><a class="ma-chip" href="#reviews">Reviews</a><a class="ma-chip" href="#faq">FAQ</a><a class="ma-chip" href="#blog">Blog</a><a class="ma-chip" href="#connect">Contact</a>
</div></nav>
<section class="ma-sec" id="ma-packages" hidden aria-labelledby="maPkH"><div class="ma-sh"><div><h2 id="maPkH">Popular checkups</h2><p>Most-booked by Biocity families</p></div><a href="pages/catalog.html">See all${si('arrow')}</a></div><div class="ma-car" id="maPkgs">${sk('ma-pc', 4)}</div></section>
<section class="ma-sec" id="ma-tests" hidden aria-labelledby="maTsH"><div class="ma-sh"><div><h2 id="maTsH">Top lab tests</h2><p>Single tests · reports in 24 hrs</p></div><a href="pages/catalog.html?tab=lab">See all${si('arrow')}</a></div><div class="ma-car" id="maTestsCar">${sk('ma-tc', 4)}</div></section>
<section class="ma-isec" id="maInstallSec" hidden></section>
<section class="ma-sec" id="ma-trust" hidden aria-labelledby="maTrH"><div class="ma-sh"><div><h2 id="maTrH">Why families trust us</h2></div></div><div class="ma-trust">
  <div><i>${si('shield')}</i><span><b>NABL &amp; ISO 15189</b><small>Accredited, pathologist-reviewed</small></span></div>
  <div><i>${si('clock')}</i><span><b>Reports in 24 hrs</b><small>On WhatsApp &amp; email</small></span></div>
  <div><i>${si('home')}</i><span><b>Free home visit</b><small>6 AM – 10 PM, 7 days</small></span></div>
  <div><i>${si('users')}</i><span><b>50 lakh+ families</b><small>4.9★ · 3,300+ reviews</small></span></div>
</div></section>
<!--/ma:feed-->`;
}
const CAT = `<!--ma:cat-->
<script>if(matchMedia('(max-width: 820px), (pointer: coarse) and (max-height: 500px)').matches&&!/[?&](pkg|test)=/.test(location.search))document.documentElement.classList.add('ma-tests')</script>
<section class="ma-cat" id="maCat" hidden aria-label="Checkups and lab tests"><div class="ma-cat-hd"><h1>Checkups &amp; tests</h1><p>85 health packages · 488 lab tests · free home collection</p></div><div id="maCatApp"></div></section>
<!--/ma:cat-->`;

const strip = (html, tag) => html.replace(new RegExp(`\\n?<!--ma:${tag}-->[\\s\\S]*?<!--/ma:${tag}-->`, 'g'), '');
let n = 0;
for (const f of files) {
  const p = join(ROOT_DIR, f);
  let h = readFileSync(p, 'utf8');
  const R = f.startsWith('pages/') ? '../' : '';
  for (const t of ['head', 'top', 'bottom', 'feed', 'cat']) h = strip(h, t);
  if (f === 'index.html') h = h.replace('<!-- HOME HERO', feed() + '\n<!-- HOME HERO');
  if (f === 'pages/catalog.html') h = h.replace('<main class="catwrap"', CAT + '\n<main class="catwrap"');
  h = h.replace(/<link rel="apple-touch-icon" href="[^"]*">/, `<link rel="apple-touch-icon" href="${R}assets/brand/app-icon-180.png">`);
  h = h.replace('</head>', head(R) + '\n</head>');
  h = h.replace(/<body([^>]*)>/, m => m + '\n' + top(R, f));
  h = h.replace(/<\/body>(?![\s\S]*<\/body>)/, bottom(R) + '\n</body>');
  writeFileSync(p, h); n++;
}
console.log('shell injected into', n, 'pages');
