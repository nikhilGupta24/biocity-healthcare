/* ═══ BIOCITY — shared behaviour (every page) ═══
   theme · nav + catalog mega-menu · mobile double-nav · cart · booking modal ·
   package/test popup with up-sell · catalog-driven grids & prices · callback bar ·
   camp gallery + lightbox · reveal/counters · inner-page photo deck */
(function(){
'use strict';
const d=document,de=d.documentElement;
const $=id=>d.getElementById(id);
const ROOT=/\/pages\//.test(location.pathname)?'../':'';
/* the /mobile-preview/ copy shares an origin with the main preview: keep its cart and lead keys apart */
const NS=window.BIO_NS=/\/mobile-preview\//.test(location.pathname)?'mobile-preview:':'';
const url=p=>ROOT+p;
const inr=n=>'₹'+Number(n||0).toLocaleString('en-IN');
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fix=s=>String(s||'').replace(/Funtion/g,'Function').replace(/Diabeties/g,'Diabetes').replace(/Arthrities/g,'Arthritis').replace(/Testostrone/g,'Testosterone').replace(/Progestrone/g,'Progesterone');
const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- icon sprite: add any symbol the page doesn't already define ---------- */
const SYM={
stethoscope:'<path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6 6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.3.3 0 1 0 .3.3"/><path d="M8 15v1a6 6 0 0 0 6 6 6 6 0 0 0 6-6v-4"/><circle cx="20" cy="10" r="2"/>',
heart:'<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.29 1.51 4.04 3 5.5l7 7Z"/><path d="M3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.28"/>',
droplet:'<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
activity:'<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
shield:'<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
award:'<path d="m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526"/><circle cx="12" cy="8" r="6"/>',
bone:'<path d="M17 10c.7-.7 1.69 0 2.5 0a2.5 2.5 0 1 0 0-5 .5.5 0 0 1-.5-.5 2.5 2.5 0 1 0-5 0c0 .81.7 1.8 0 2.5l-7 7c-.7.7-1.69 0-2.5 0a2.5 2.5 0 0 0 0 5c.28 0 .5.22.5.5a2.5 2.5 0 1 0 5 0c0-.81-.7-1.8 0-2.5z"/>',
scan:'<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/>',
scale:'<path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>',
moon:'<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
gauge:'<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
home:'<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
clock:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
calendar:'<path d="M8 2v4M16 2v4"/><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/>',
mail:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
usercheck:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m16 11 2 2 4-4"/>',
users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
wallet:'<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
leaf:'<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
target:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
help:'<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
check:'<path d="M20 6 9 17l-5-5"/>',
x:'<path d="M18 6 6 18M6 6l12 12"/>',
arrow:'<path d="M5 12h14M12 5l7 7-7 7"/>',
chevron:'<path d="m6 9 6 6 6-6"/>',
phone:'<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/>',
cart:'<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>',
zoom:'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3M11 8v6M8 11h6"/>',
search:'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
flask:'<path d="M9 3h6M10 3v6l-4.5 8A2 2 0 0 0 7.3 20h9.4a2 2 0 0 0 1.8-3L14 9V3"/>',
pin:'<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
trend:'<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
plus:'<path d="M12 5v14M5 12h14"/>',
file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/>',
book:'<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
ig:'<rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><path d="M17.5 6.5h.01"/>'
};
const FILLED={
star:'<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
fb:'<path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>',
in:'<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6zM2 9h4v12H2z"/><circle cx="4" cy="4" r="2"/>',
wa:'<path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z"/>'
};
(function sprite(){
  let out='';
  for(const k in SYM)if(!$('i-'+k))out+=`<symbol id="i-${k}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${k==='check'||k==='x'||k==='arrow'?2.5:2}" stroke-linecap="round" stroke-linejoin="round">${SYM[k]}</symbol>`;
  for(const k in FILLED)if(!$('i-'+k))out+=`<symbol id="i-${k}" viewBox="0 0 24 24" fill="currentColor" stroke="none">${FILLED[k]}</symbol>`;
  if(!out)return;
  const w=d.createElement('div');w.setAttribute('aria-hidden','true');w.style.cssText='position:absolute;width:0;height:0;overflow:hidden';
  w.innerHTML='<svg width="0" height="0"><defs>'+out+'</defs></svg>';d.body.insertBefore(w,d.body.firstChild);
})();
const ico=(id,cls)=>`<svg class="ic${cls?' '+cls:''}"><use href="#${id}"/></svg>`;
/* package / test icons & illustrations (assets/icons/icons.js) — every helper degrades to '' if the module is absent */
const BI=window.BI||null;
const icB=(i,size,o)=>BI&&i?BI.badge(i,size,o):'';
const icG=(i,o)=>BI&&i?BI.glyph(i,o):'';
const icIll=(i,o)=>BI&&i?BI.illo(i,o):'';
const iPkg=p=>BI&&p?BI.pkg(p):null,iPanel=c=>BI?BI.panel(c):null,iTest=t=>BI&&t?BI.test(t):null,iSec=s=>BI&&s?BI.section(s):null,iDept=n=>BI?BI.dept(n):null,iArea=a=>BI?BI.area(a):null;

/* ---------- overlays: one scroll lock shared by menu, modals, drawer, popup, lightbox ---------- */
const locks=new Set();
function lock(key,on){on?locks.add(key):locks.delete(key);d.body.style.overflow=locks.size?'hidden':''}
function trap(root,e){
  const f=[...root.querySelectorAll('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter(x=>x.offsetParent!==null);
  if(!f.length)return;const a=f[0],z=f[f.length-1];
  if(e.shiftKey&&d.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&d.activeElement===z){e.preventDefault();a.focus()}
}

/* ---------- theme ---------- */
function syncThemeIcon(){const t=de.getAttribute('data-theme'),s=$('sunI'),m=$('moonI');if(s)s.style.display=t==='light'?'block':'none';if(m)m.style.display=t==='dark'?'block':'none'}
window.toggleTheme=function(){const n=de.getAttribute('data-theme')==='dark'?'light':'dark';de.setAttribute('data-theme',n);try{localStorage.setItem('theme',n)}catch(e){}syncThemeIcon()};
try{const s=localStorage.getItem('theme');if(s)de.setAttribute('data-theme',s)}catch(e){}
syncThemeIcon();

/* ---------- sticky bottom bar height → --sbar (body padding, floating buttons, mega-menu height) ---------- */
(function(){
  const bars=['mbar','cbar'].map($).filter(Boolean);if(!bars.length)return;
  let last=-1;
  function sync(){const h=Math.round(Math.max(0,...bars.map(b=>getComputedStyle(b).display==='none'?0:b.offsetHeight)));if(h!==last){last=h;de.style.setProperty('--sbar',h+'px')}}
  sync();
  if('ResizeObserver'in window){const ro=new ResizeObserver(sync);bars.forEach(b=>ro.observe(b))}
  addEventListener('resize',sync,{passive:true});
})();

/* ---------- floating WhatsApp steps aside while the hero CTAs are on screen on narrow layouts ---------- */
(function(){
  const wa=d.querySelector('.wa'),cta=d.querySelector('#hero-main .hero-act,.phero .hero-btns,.hero .hero-btns');
  if(!wa||!cta||!('IntersectionObserver'in window))return;
  const narrow=matchMedia('(max-width:1023px)');let seen=false;
  const sync=()=>wa.classList.toggle('tuck-h',seen&&narrow.matches);
  new IntersectionObserver(es=>{seen=es[es.length-1].isIntersecting;sync()}).observe(cta);
  narrow.addEventListener?narrow.addEventListener('change',sync):narrow.addListener(sync);
})();

/* ---------- scroll: solid nav once scrolled ---------- */
let ticking=false;
function onScroll(){const n=$('nav');if(n)n.classList.toggle('stuck',(de.scrollTop||pageYOffset)>40);ticking=false}
addEventListener('scroll',()=>{if(!ticking){requestAnimationFrame(onScroll);ticking=true}},{passive:true});
onScroll();

/* highlight the current top-level section in the header */
(function(){const f=location.pathname.split('/').pop()||'index.html';
  const company=/about-us|certifications|awards|media-coverage|social-activities|contact/.test(f),blog=/^blog/.test(f),cat=/catalog|full-body|preventive|offers|test-|condition-|city-|bmi/.test(f);
  d.querySelectorAll('.nav-links>.nl-item>.nl-btn,.nav-links>a.nl-btn').forEach(b=>{const t=b.textContent.trim().toLowerCase();if((company&&t.startsWith('company'))||(blog&&t==='blog')||(cat&&t.startsWith('checkups')))b.classList.add('on')});
})();

/* ---------- mobile menu ---------- */
window.toggleMenu=function(){const m=$('mmenu'),b=$('burger');if(!m)return;const on=!m.classList.contains('on');m.classList.toggle('on',on);if(b){b.classList.toggle('on',on);b.setAttribute('aria-expanded',on)}lock('menu',on);if(on)track('mega_menu_open',{menu:'mobile'})};
window.closeMenu=function(){const m=$('mmenu'),b=$('burger');if(!m||!m.classList.contains('on'))return;m.classList.remove('on');if(b){b.classList.remove('on');b.setAttribute('aria-expanded','false')}lock('menu',false);setTimeout(()=>{const x=$('mmBrowse');if(x&&x._reset)x._reset()},300)};
d.addEventListener('click',e=>{const a=e.target.closest('#mmenu a');if(a&&!a.getAttribute('href').startsWith('#'))closeMenu()});
(function(){const mq=matchMedia('(min-width:980px)'),f=e=>{if(e.matches)closeMenu()};mq.addEventListener?mq.addEventListener('change',f):mq.addListener(f)})();

/* ---------- toast ---------- */
function toast(m){let t=$('toast');if(!t){t=d.createElement('div');t.className='toast';t.id='toast';d.body.appendChild(t)}
  if(!t.querySelector('span'))t.innerHTML=ico('i-check')+'<span></span>';
  t.querySelector('span').textContent=m;t.classList.add('on');clearTimeout(toast._t);toast._t=setTimeout(()=>t.classList.remove('on'),2300)}
window.__toast=toast;

/* ---------- analytics hooks → bioTrack() in assets/analytics.js (catalog ids only; no-op when analytics is off) ---------- */
const track=(n,p)=>{const t=window.bioTrack;if(t)try{t(n,p||{})}catch(e){}};
const trackLater=(k,ms,n,p)=>{const t=window.bioTrack;if(t&&t.later)t.later(k,ms,n,p)};
const slug=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');

/* ═══ CATALOG ═══ */
const AREAS=[
  ['Blood count',/blood count|cbc|hemogram|haemogram|blood health|anemia|anaemia/i,'i-droplet'],
  ['Liver',/liver|\blft\b/i,'i-scan'],
  ['Kidney',/kidney|renal|\bkft\b/i,'i-scan'],
  ['Heart & lipids',/lipid|heart risk|cholesterol/i,'i-heart'],
  ['Cardiac markers',/cardiac/i,'i-heart'],
  ['Diabetes',/diab|glucose|sugar|insulin|hba1c|c-peptide/i,'i-droplet'],
  ['Thyroid',/thyroid/i,'i-gauge'],
  ['Vitamins',/vitamin/i,'i-leaf'],
  ['Iron',/iron/i,'i-activity'],
  ['Bone & minerals',/bone/i,'i-bone'],
  ['Arthritis',/arthrit/i,'i-bone'],
  ['Cancer markers',/cancer/i,'i-shield'],
  ['Hormones',/hormon|testoster|estrogen|prolactin/i,'i-scale'],
  ['Sexual health',/\bstd\b|sexual/i,'i-shield'],
  ['Pancreas',/pancrea|amylase|lipase/i,'i-activity'],
  ['Immunity & allergy',/immun|allerg/i,'i-shield'],
  ['Urine',/urin/i,'i-flask']
];
const SEC_ICONS=['i-shield','i-users','i-calendar','i-heart','i-activity','i-leaf','i-home','i-award','i-scan'];
const TAB_COLORS=['#10b981','#0ea5e9','#f59e0b','#8b5cf6','#ef4444','#14b8a6','#ec4899','#f97316','#6366f1','#059669'];
const MX_ICONS=['i-shield','i-heart','i-droplet','i-gauge','i-activity','i-bone','i-scan','i-moon','i-scale','i-leaf','i-award','i-usercheck','i-star','i-home'];

function priceInfo(offer,seed){const pcts=[72,68,65,62,70,60,66],off=pcts[seed%pcts.length];return{was:Math.round(offer/(1-off/100)/10)*10,off}}
function reportsWithin(offer){return offer>=3000?'6 hours':offer>=1500?'12 hours':'24 hours'}
function splitName(t){const n=fix(t.name||t),i=n.lastIndexOf(' - '),tail=n.slice(i+3);return i>0&&tail.length<40&&(tail.split('(').length===tail.split(')').length)?[n.slice(0,i),tail]:[n,'']}
function compName(c){return fix(String(c.test||'').split('(')[0].replace(/\s+-\s+.*$/,'').trim())}
function paramsOf(c){const m=String(c.test||'').match(/\(([\s\S]*)\)/);if(m)return m[1].split(',').map(x=>fix(x.trim())).filter(Boolean);const dash=String(c.test||'').split(/\s+-\s+/);return dash.length>1?[fix(dash.slice(1).join(' - ').trim())]:[]}
function paramCount(p){return (p.components||[]).reduce((a,c)=>a+(c.params||paramsOf(c).length||0),0)}
function testsLabel(p){return (p.claimed_tests||'').replace(/\bTest\b/i,'tests').trim()||paramCount(p)+' tests'}
function areasOf(p){const out=[];(p.components||[]).forEach(c=>{const n=compName(c);AREAS.forEach(a=>{if(a[1].test(n)&&!out.includes(a[0]))out.push(a[0])})});return out}
function hasArea(p,name){return areasOf(p).includes(name)}
function aboutParts(p){const a=String(p.about||'').trim();if(!a)return{lead:'',more:''};const m=a.match(/^[\s\S]+?[.](?=\s|$)/);const lead=(m?m[0]:a).trim();return{lead,more:a.slice(lead.length).trim()}}

let CAT=null,catP=null;
function catalog(){
  if(catP)return catP;
  catP=fetch(url('assets/data/catalog.json')).then(r=>{if(!r.ok)throw new Error('catalog '+r.status);return r.json()}).then(data=>{
    const SECTIONS=data.sections.map(s=>{const title=s.title||s.section;return{id:s.id,title,short:title.replace(/Packages?/i,'').trim()}});
    const PKGS=[];data.sections.forEach(s=>{const title=s.title||s.section,short=title.replace(/Packages?/i,'').trim();(s.packages||[]).forEach(p=>PKGS.push(Object.assign({},p,{section_id:s.id,section_title:title,section_short:short})))});
    const TESTS=(data.tests||[]).filter(t=>t.status!=='Inactive'&&t.offer_price);
    const dmap={};TESTS.forEach(t=>{const k=t.department||'Other';(dmap[k]=dmap[k]||[]).push(t)});
    const DEPTS=Object.keys(dmap).sort().map(name=>({name,tests:dmap[name]}));
    const SYN=[[/diab|hba1c|glucose|sugar/,'diabetes sugar blood sugar hba1c glucose'],[/lipid|cholesterol|triglyc/,'cholesterol lipid heart cardiac triglycerides'],[/thyroid|tsh|\bt3\b|\bt4\b/,'thyroid tsh t3 t4'],[/vitamin ?d|25.?oh/,'vitamin d bone'],[/b12|cobalamin/,'vitamin b12 fatigue'],[/haemogram|hemogram|\bcbc\b|complete blood/,'cbc blood count anemia'],[/creatinine|urea|\bkft\b|renal/,'kidney renal kft creatinine'],[/sgpt|sgot|bilirubin|\blft\b/,'liver lft'],[/prostate|\bpsa\b/,'prostate men'],[/testoster|estrogen|prolactin|\bpcod\b|\bpcos\b|\bpmos\b/,'hormone hormonal women pcos pmos'],[/uric/,'uric acid gout'],[/hiv|hbsag|vdrl/,'std infection']];
    const syn=s=>{const l=s.toLowerCase();return SYN.filter(x=>x[0].test(l)).map(x=>x[1]).join(' ')};
    PKGS.forEach(p=>{const raw=fix(p.name+' '+p.section_title+' '+(p.about||'')+' '+(p.claimed_tests||'')+' '+(p.components||[]).map(c=>c.test).join(' '));p._hay=(raw+' '+syn(raw)).toLowerCase()});
    TESTS.forEach(t=>{const raw=fix(t.name+' '+(t.profile||'')+' '+(t.department||'')+' '+(t.sample||''));t._hay=(raw+' '+syn(raw)).toLowerCase()});
    CAT={SECTIONS,PKGS,TESTS,DEPTS,inr,esc,fix,priceInfo,reportsWithin,paramCount,paramsOf,compName,testsLabel,areasOf,aboutParts,AREAS,
      pkg:n=>PKGS.find(p=>p.num==n),test:c=>TESTS.find(t=>(t.code||t.name)==c)};
    window.CATALOG=CAT;
    return CAT;
  });
  catP.catch(e=>console.error('Catalog failed to load',e));
  return catP;
}

/* ═══ MENU MODEL — shared by the header mega-menu and the mobile drill-down (no prices anywhere in either) ═══ */
const SEC_INTRO={
  1:'Head-to-toe screening that catches silent changes early.',
  2:'Women’s and men’s health — hormones, fertility, PCOS, prostate and more.',
  3:'The right checkup for every life stage, from kids to super seniors.',
  4:'Focused panels to screen for or monitor diabetes, heart, thyroid, liver and more.',
  5:'Deep-dive into one organ at a time — heart, liver, kidney, lungs and more.',
  6:'Built around how you live — desk jobs, night shifts, fitness, smoking, sleep.',
  7:'Checkups for couples, parents and the whole family, booked together.',
  8:'Workforce wellness programmes for offices, factories and fleets.',
  9:'Speciality screening — cancer, cardiac risk, allergy, autoimmune, hormones.'
};
const DEPT_INTRO={
  'Allergy':'Find out which foods, drugs or inhalants trigger your allergy.',
  'Chromatography':'Heavy-metal screening such as blood and urine lead levels.',
  'Clinical Biochemistry':'Sugar, cholesterol, liver, kidney, vitamins, hormones and more.',
  'Clinical Microbiology':'Cultures and smears that find an infection and the right antibiotic.',
  'Clinical Pathology':'Routine urine, stool and semen examinations.',
  'Cytogenetics':'Chromosome and malignant-cell studies.',
  'Cytology':'Cell-level screening, including Pap smear and FNAC.',
  'Endocrinology':'Specialised hormone tests such as renin activity.',
  'Flow Cytometry':'Immune-cell counts (CD4/CD8) and HLA-B27 typing.',
  'Hematology':'Blood counts, clotting and anaemia work-ups.',
  'Histopathology':'Biopsy and tissue examination by expert pathologists.',
  'Immunology and Serology':'Antibodies, infections, autoimmune and tumour markers.',
  'Molecular Biology':'PCR-based detection of viruses and genetic markers.'
};
/* keep in step with POPULAR in index.html (homepage "Popular" tab) */
const POP_PKGS=[1,2,10,18,31,34,39,28,23,43];
const POP_TEST_RX=[/complete blood count|haemogram|hemogram/i,/hba1c|glycated/i,/thyroid profile/i,/lipid profile/i,/25.?oh|25.?hydroxy/i,/b12|cobalamin/i,/liver function/i,/kidney function|renal function/i,/urine routine/i,/uric acid/i,/c.?reactive|\bcrp\b/i,/iron/i];
const AREA_SHORT={'Blood count':'CBC','Heart & lipids':'Lipids','Cardiac markers':'Cardiac','Diabetes':'Sugar','Bone & minerals':'Bone','Immunity & allergy':'Allergy','Sexual health':'STD'};
const nTests=p=>parseInt(p.claimed_tests,10)||paramCount(p);
const PKG_FILTERS=[
  {k:'women',label:'For women',rx:/women|pmos|pcod|pregnan|menopaus|breast/i},
  {k:'men',label:'For men',rx:/\bmen'?s\b|testoster|prostate/i},
  {k:'senior',label:'Seniors',rx:/senior|parents/i},
  {k:'kids',label:'Kids & teens',rx:/kids|school|teen|college|young/i},
  {k:'heart',label:'Diabetes & heart',rx:/diabet|heart|cardiac|hypertens|stroke/i},
  {k:'u50',label:'Under 50 tests',f:p=>nTests(p)<50},
  {k:'100',label:'100+ tests',f:p=>nTests(p)>=100}
];
const LAB_QUICK=['CBC','Thyroid','Vitamin D','HbA1c','Lipid','Liver','Kidney','Vitamin B12','Urine'];
function menuModel(C){
  if(C._menu)return C._menu;
  const hl=p=>areasOf(p).map(a=>AREA_SHORT[a]||a);
  const secPk=C.SECTIONS.map(s=>C.PKGS.filter(p=>p.section_id==s.id));
  const popRank=p=>{const i=POP_PKGS.indexOf(p.num);return i<0?99:i};
  const pickPkg=list=>list.slice().sort((a,b)=>popRank(a)-popRank(b)||areasOf(b).length-areasOf(a).length||paramCount(b)-paramCount(a))[0];
  const pickTest=list=>{for(const rx of POP_TEST_RX){const t=list.find(x=>rx.test(x.name));if(t)return t}return list.find(x=>x.nabl==='Yes')||list[0]};
  const popTests=[];POP_TEST_RX.forEach(rx=>{const t=C.TESTS.find(x=>rx.test(x.name)&&!popTests.includes(x));if(t)popTests.push(t)});
  const popPkgs=POP_PKGS.map(n=>C.pkg(n)).filter(Boolean);
  const filters=PKG_FILTERS.map(f=>{const test=f.f||(p=>f.rx.test(p.name));return Object.assign({},f,{test,n:C.PKGS.filter(test).length})}).filter(f=>f.n);
  const words=q=>String(q||'').toLowerCase().split(/\s+/).filter(Boolean);
  function find(list,q,name){const ws=words(q);if(!ws.length)return[];
    return list.filter(x=>ws.every(w=>(x._hay||'').includes(w))).map(x=>{const n=name(x).toLowerCase();return[x,n.startsWith(ws[0])?0:n.includes(ws[0])?1:2]}).sort((a,b)=>a[1]-b[1]).map(a=>a[0])}
  const testName=t=>splitName(t)[0];
  const sampleOf=t=>splitName(t)[1]||String(t.sample||'').replace(/\s*\([^)]*\)/g,'').trim()||'Blood';
  const fasting=t=>/yes/i.test(t.fasting||'');
  /* search rows say why a package matched ("Includes Vitamin D Total") instead of generic highlights */
  const hint=(p,q)=>{const w=words(q)[0];if(!w||p.name.toLowerCase().includes(w))return'';const c=(p.components||[]).find(c=>c.test.toLowerCase().includes(w));return c?'Includes '+compName(c):''};
  C._menu={hl,hint,secPk,pickPkg,pickTest,popTests,popPkgs,filters,testName,sampleOf,fasting,isPop:p=>POP_PKGS.includes(p.num),
    search:q=>({pk:find(C.PKGS,q,p=>p.name),ts:find(C.TESTS,q,testName)}),
    mark(s,q){s=String(s||'');const w=words(q)[0],i=w?s.toLowerCase().indexOf(w):-1;return i<0?esc(s):esc(s.slice(0,i))+'<mark>'+esc(s.slice(i,i+w.length))+'</mark>'+esc(s.slice(i+w.length))}};
  return C._menu;
}
/* chip rows that must stay within N lines: overflowing chips are hidden whole (never half-clipped, never tabbable) */
function fitChips(row,lines){
  if(!row)return;const ch=[...row.children].filter(x=>!x.classList.contains('mx-chl'));ch.forEach(x=>x.hidden=false);
  const tops=[];ch.forEach(x=>{const t=x.offsetTop;if(!tops.some(v=>Math.abs(v-t)<4))tops.push(t)});tops.sort((a,b)=>a-b);
  const lim=tops[(lines||1)-1];if(lim==null)return;ch.forEach(x=>{if(x.offsetTop>lim+4)x.hidden=true});
}

/* ═══ HEADER MEGA-MENU — tabs + search · category rail (painted once per segment, so it keeps its scroll) ·
   adaptive pane: ≤3 items tall cards + popular strip · 4–8 rich cards · 9+ dense list in a masked scroll area ·
   spotlight column (bottom band on narrow panes) ═══ */
function buildMega(C){
  const box=$('megaCk');if(!box)return;
  const M=menuModel(C),item=box.closest('.nl-item'),trig=item&&item.querySelector('.nl-btn');
  const st={seg:'chk',cat:0,filter:null,q:''};let intent,qT,rzT,left=true;
  const ph=()=>st.seg==='chk'?`Search ${C.PKGS.length} health checkups & ${C.TESTS.length} tests`:`Search ${C.TESTS.length} lab tests`;
  box.setAttribute('aria-label','Checkups and tests');
  box.innerHTML=`<div class="mx-top"><div class="mx-seg" role="tablist" aria-label="Browse" data-on="chk"><button type="button" role="tab" id="mxSegChk" aria-selected="true" class="on" data-seg="chk">${ico('i-shield')}<span>Health Checkups</span><small>${C.PKGS.length}</small></button><button type="button" role="tab" id="mxSegLab" aria-selected="false" tabindex="-1" data-seg="lab">${ico('i-droplet')}<span>Lab Tests</span><small>${C.TESTS.length}</small></button></div>
    <div class="mx-search">${ico('i-search')}<input type="search" placeholder="${ph()}" aria-label="Search checkups and lab tests" autocomplete="off" spellcheck="false" enterkeyhint="search"><button type="button" class="mx-sx" aria-label="Clear search" hidden>${ico('i-x')}</button></div></div>
    <div class="mx-body"><div class="mx-rail" role="tablist" aria-orientation="vertical" aria-label="Categories"></div><div class="mx-pane" id="mxPane" role="tabpanel"></div></div>
    <div class="mx-foot"><div class="mx-trust"><span>${ico('i-shield')}NABL-accredited lab</span><span>${ico('i-home')}Free home collection</span><span>${ico('i-clock')}Reports in 24 hrs</span></div><div class="mx-links"><a href="${url('pages/full-body-checkup.html')}">Full Body Checkup</a><a href="${url('pages/offers.html')}">Offers &amp; Packages</a><a href="${url('pages/bmi-calculator.html')}">BMI Calculator</a></div><a class="mx-foot-all" href="${url('pages/catalog.html')}">Browse full catalog ${ico('i-arrow')}</a></div>`;
  const rail=box.querySelector('.mx-rail'),pane=box.querySelector('.mx-pane'),seg=box.querySelector('.mx-seg'),inp=box.querySelector('.mx-search input'),sx=box.querySelector('.mx-sx');
  const cats=()=>st.seg==='chk'?C.SECTIONS.map((s,i)=>({label:s.short,count:M.secPk[i].length,i,inf:iSec(s)})):C.DEPTS.map((x,i)=>({label:x.name,count:x.tests.length,i,inf:iDept(x.name)}));
  const hue=(inf,i)=>inf&&BI?BI.hex(inf):TAB_COLORS[i%TAB_COLORS.length];

  function paintRail(){
    rail.innerHTML=cats().map(c=>{const on=c.i===st.cat&&!st.filter;return `<button type="button" role="tab" id="mxc-${c.i}" aria-controls="mxPane" aria-selected="${on}" tabindex="${c.i===st.cat?0:-1}" class="mx-cat${on?' on':''}" data-i="${c.i}" style="--tc:${hue(c.inf,c.i)}"><span class="mxc-ic">${c.inf?icG(c.inf):ico(MX_ICONS[c.i%MX_ICONS.length])}</span><span class="mxc-n"><span>${esc(c.label)}</span><span class="mxc-c">${c.count} ${st.seg==='chk'?(c.count===1?'package':'packages'):(c.count===1?'test':'tests')}</span></span>${ico('i-arrow','mxc-chev')}</button>`}).join('');
    rail.scrollTop=0;masks(rail);
  }
  function syncRail(){rail.classList.toggle('dim',!!st.q);rail.querySelectorAll('.mx-cat').forEach(b=>{const i=+b.dataset.i,on=i===st.cat&&!st.filter&&!st.q;b.classList.toggle('on',on);b.setAttribute('aria-selected',on);b.tabIndex=i===st.cat?0:-1})}

  /* ---- item renderers ---- */
  const pHref=p=>url('pages/catalog.html?pkg='+p.num),tHref=t=>url('pages/catalog.html?test='+encodeURIComponent(t.code||t.name));
  const eyeHTML=e=>{const i=e.search(/ (in|·) /);return i<0?esc(e):`<span>${esc(e.slice(0,i))}<span class="mx-sp-in">${esc(e.slice(i))}</span></span>`};
  const fitHl=a=>{let n=0;return a.filter((x,i)=>i<3&&(i===0||(n+x.length+3)<=26)&&(n+=x.length+3))};
  const go=`<span class="mx-go">View details ${ico('i-arrow')}</span>`;
  const tag=(on,lbl)=>on?`<span class="mx-tag">${ico('i-star')}${lbl}</span>`:'';
  const cardP=(p,k,top,lbl,hl)=>`<a class="mx-it mx-card" href="${pHref(p)}" data-nav style="--i:${k}">${icB(iPkg(p),'md')}<span class="mx-ct"><b>${esc(p.name)}</b><span class="mx-meta">${esc(testsLabel(p))} · ${(p.components||[]).length} panels${tag(top,lbl)}</span><span class="mx-hl">${fitHl((hl||M.hl)(p)).map(x=>`<i>${esc(x)}</i>`).join('')}</span></span>${go}</a>`;
  const rowP=(p,k,q,hl)=>{const h=(hl||M.hl)(p).slice(0,2),hn=q&&M.hint(p,q);return `<a class="mx-it mx-row" href="${pHref(p)}" data-nav style="--i:${k}">${icB(iPkg(p),'sm')}<span class="mx-ct"><b>${M.mark(p.name,q)}</b><span class="mx-meta">${esc(testsLabel(p))}${hn?' · '+M.mark(hn,q):h.length?' · '+esc(h.join(' · ')):''}</span></span>${ico('i-arrow','mx-ar')}</a>`};
  const tChips=t=>[t.tat?esc(t.tat):'24-48 hrs',M.fasting(t)?'Fasting':'No fasting',t.nabl==='Yes'?'NABL':''].filter(Boolean);
  const cardT=(t,k,top,lbl)=>`<a class="mx-it mx-card" href="${tHref(t)}" data-nav style="--i:${k}">${icB(iTest(t),'md')}<span class="mx-ct"><b>${esc(M.testName(t))}</b><span class="mx-meta">${esc(M.sampleOf(t))}${t.profile?' · '+esc(t.profile):''}${tag(top,lbl)}</span><span class="mx-hl">${tChips(t).map(x=>`<i>${x}</i>`).join('')}</span></span>${go}</a>`;
  const rowT=(t,k,q)=>`<a class="mx-it mx-row" href="${tHref(t)}" data-nav style="--i:${k}">${icB(iTest(t),'sm')}<span class="mx-ct"><b>${M.mark(M.testName(t),q)}</b><span class="mx-meta">${esc(M.sampleOf(t))} · ${esc(t.tat||'24-48 hrs')}</span></span>${ico('i-arrow','mx-ar')}</a>`;
  const CAP=48;
  function grid(list,kind,top,lbl,href){
    const n=list.length,many=n>8,show=list.slice(0,CAP),more=n-show.length;
    /* highlights: each package's least-common panels within this list first, so neighbouring cards don't all read "CBC · Liver" */
    const freq={};if(kind==='p')list.forEach(p=>M.hl(p).forEach(a=>{freq[a]=(freq[a]||0)+1}));
    const hl=p=>M.hl(p).map((a,i)=>[a,freq[a]*100+i]).sort((x,y)=>x[1]-y[1]).map(x=>x[0]);
    const html=show.map((x,k)=>many?(kind==='p'?rowP(x,k,'',hl):rowT(x,k)):(kind==='p'?cardP(x,k,x===top,lbl,hl):cardT(x,k,x===top,lbl))).join('')
      +(more>0?`<a class="mx-it mx-more" href="${href}" data-nav style="--i:${show.length}">${ico('i-plus')}<span><b>${more} more ${kind==='p'?'packages':'tests'}</b><small>View the complete list</small></span>${ico('i-arrow','mx-ar')}</a>`:'');
    return `<div class="mx-grid" data-kind="${many?'row':'card'}"${!many&&n<=3?` data-tall="${n}"`:''}${!many&&n>3&&n%2?' data-odd':''}>${html}</div>`;
  }
  function strip(kind,exclude,max){
    const list=(kind==='p'?M.popPkgs:M.popTests).filter(x=>!exclude.includes(x)).slice(0,max||4);
    return list.length?`<div class="mx-strip"><h5 class="mx-gh">${ico('i-star')}${kind==='p'?'Popular checkups':'Popular lab tests'}</h5><div class="mx-grid" data-kind="row" data-fixed>${list.map((x,k)=>kind==='p'?rowP(x,k+8):rowT(x,k+8)).join('')}</div></div>`:'';
  }
  function spotP(p,eye){
    if(!p)return'';const inf=iPkg(p),a=areasOf(p),cs=p.components||[];
    return `<aside class="mx-spot" style="--fc:${hue(inf,0)}" aria-label="${esc(eye)}"><span class="mx-sp-eye">${ico('i-star')}${eyeHTML(eye)}</span>
      <a class="mx-sp-ill" href="${pHref(p)}" tabindex="-1" aria-hidden="true">${icIll(inf,{parallax:false})||icB(inf,'lg')}</a>
      <div class="mx-sp-tx"><b>${esc(p.name)}</b><span>${esc(testsLabel(p))} · ${(p.components||[]).length} panels · Reports in ${reportsWithin(p.offer_price)}</span></div>
      <div class="mx-sp-chips">${a.map(x=>`<span>${icG(iArea(x),{tint:true})}${esc(x)}</span>`).join('')}</div>
      ${cs.length?`<div class="mx-sp-rel" data-total="${cs.length}"><small>What’s included</small>${cs.slice(0,4).map(c=>`<span>${icG(iPanel(c),{tint:true})||ico('i-check')}${esc(compName(c))}</span>`).join('')}<em></em></div>`:''}
      <div class="mx-sp-cta"><button type="button" class="mx-b2" data-act="openp" data-v="${p.num}" data-nav>View details</button><button type="button" class="mx-b1" data-act="book" data-name="${esc(p.name)}" data-nav>Book now ${ico('i-arrow')}</button></div></aside>`;
  }
  function spotT(t,eye){
    if(!t)return'';const inf=iTest(t),rel=C.TESTS.filter(x=>x!==t&&x.profile&&x.profile===t.profile).slice(0,3);
    return `<aside class="mx-spot" style="--fc:${hue(inf,0)}" aria-label="${esc(eye)}"><span class="mx-sp-eye">${ico('i-star')}${eyeHTML(eye)}</span>
      <a class="mx-sp-ill" href="${tHref(t)}" tabindex="-1" aria-hidden="true">${icIll(inf,{parallax:false})||icB(inf,'lg')}</a>
      <div class="mx-sp-tx"><b>${esc(M.testName(t))}</b><span>${esc(M.sampleOf(t))} · Reports ${esc(t.tat||'24-48 hrs')}</span></div>
      <div class="mx-sp-chips"><span>${ico('i-clock')}${M.fasting(t)?'Fasting required':'No fasting needed'}</span><span>${ico('i-home')}Home collection</span>${t.nabl==='Yes'?`<span>${ico('i-shield')}NABL scope</span>`:''}${t.profile?`<span>${ico('i-flask')}${esc(t.profile)}</span>`:''}</div>
      ${rel.length?`<div class="mx-sp-rel"><small>Often booked with</small>${rel.map(x=>`<a href="${tHref(x)}" data-nav>${esc(M.testName(x))}</a>`).join('')}</div>`:''}
      <div class="mx-sp-cta"><button type="button" class="mx-b2" data-act="opent" data-v="${esc(t.code||t.name)}" data-nav>View details</button><button type="button" class="mx-b1" data-act="book" data-name="${esc(fix(t.name))}" data-nav>Book now ${ico('i-arrow')}</button></div></aside>`;
  }
  const chipsP=()=>`<div class="mx-chips" role="group" aria-label="Quick filters"><span class="mx-chl">Quick filters</span>${M.filters.map(f=>`<button type="button" class="mx-chip${st.filter===f.k?' on':''}" data-f="${f.k}" aria-pressed="${st.filter===f.k}" data-nav>${esc(f.label)}<small>${f.n}</small></button>`).join('')}</div>`;
  const chipsT=()=>`<div class="mx-chips" role="group" aria-label="Popular searches"><span class="mx-chl">Popular searches</span>${LAB_QUICK.map(q=>`<button type="button" class="mx-chip" data-q="${esc(q)}" data-nav>${esc(q)}</button>`).join('')}</div>`;
  function frame(o){
    return `<div class="mx-view${o.spot?'':' no-spot'}"><div class="mx-main"><div class="mx-phead"><span class="mx-ph-ic" style="--tc:${o.tc||'var(--accent)'}">${o.ic||ico('i-search')}</span><div class="mx-ph-t"><b>${o.title}</b><span>${o.sub}</span></div>${o.clear?`<button type="button" class="mx-clear" data-clear data-nav>${ico('i-x')}Clear</button>`:''}${o.href?`<a class="mx-viewall" href="${o.href}" data-nav>${o.all} ${ico('i-arrow')}</a>`:''}</div>${o.chips||''}<div class="mx-scroll">${o.body}</div></div>${o.spot||''}</div>`;
  }
  function view(){
    if(st.q)return searchView();
    if(st.seg==='chk'){
      const f=st.filter&&M.filters.find(x=>x.k===st.filter),s=C.SECTIONS[st.cat],list=f?C.PKGS.filter(f.test):M.secPk[st.cat],top=M.pickPkg(list),inf=f?null:iSec(s);
      const popular=M.isPop(top),where=f?f.label.toLowerCase():s.short,eye=(popular?'Most popular ':'Recommended ')+(f?'· '+f.label:'in '+s.short),href=f?url('pages/catalog.html'):url('pages/catalog.html?section='+s.id);
      return frame({title:esc(f?f.label:s.title),sub:`${list.length} packages · ${esc(f?'Picked from every category':SEC_INTRO[s.id]||'Curated for '+where)}`,ic:inf?icG(inf):ico('i-users'),tc:hue(inf,st.cat),
        href,all:f?'Browse catalog':`View all ${list.length}`,clear:!!f,chips:chipsP(),body:grid(list,'p',top,popular?'Popular':'Top pick',href)+(list.length<=3?strip('p',list):''),spot:spotP(top,eye)});
    }
    const x=C.DEPTS[st.cat],top=M.pickTest(x.tests),inf=iDept(x.name),href=url('pages/catalog.html?dept='+encodeURIComponent(x.name));
    return frame({title:esc(x.name),sub:`${x.tests.length} ${x.tests.length===1?'test':'tests'} · ${esc(DEPT_INTRO[x.name]||'Individual lab tests with home sample collection.')}`,ic:inf?icG(inf):ico('i-flask'),tc:hue(inf,st.cat),
      href,all:`View all ${x.tests.length}`,chips:chipsT(),body:grid(x.tests,'t',top,'Popular',href)+(x.tests.length<=3?strip('t',x.tests):''),spot:spotT(top,'Popular in '+x.name)});
  }
  function searchView(){
    const q=st.q,r=M.search(q),total=r.pk.length+r.ts.length,qs=esc(q);
    if(!total)return frame({title:`No matches for “${qs}”`,sub:'Try a test name, an organ or a condition — or pick a popular search below.',clear:true,href:url('pages/catalog.html'),all:'Browse catalog',chips:chipsT(),
      body:strip('p',[],6)+strip('t',[],6),spot:st.seg==='chk'?spotP(M.popPkgs[0],'Most popular checkup'):spotT(M.popTests[0],'Most booked lab test')});
    const g=(kind,list)=>list.length?`<h5 class="mx-gh">${kind==='p'?ico('i-shield')+'Health checkups':ico('i-droplet')+'Lab tests'}<small>${list.length}</small></h5><div class="mx-grid" data-kind="row" data-fixed>${list.slice(0,kind==='p'?12:24).map((x,k)=>kind==='p'?rowP(x,k,q):rowT(x,k,q)).join('')}</div>${list.length>(kind==='p'?12:24)?`<a class="mx-gmore" href="${url('pages/catalog.html')}" data-nav>+${list.length-(kind==='p'?12:24)} more in the full catalog ${ico('i-arrow')}</a>`:''}`:'';
    const order=st.seg==='chk'?g('p',r.pk)+g('t',r.ts):g('t',r.ts)+g('p',r.pk);
    const lead=st.seg==='chk'?(r.pk[0]?spotP(r.pk[0],'Top match'):spotT(r.ts[0],'Top match')):(r.ts[0]?spotT(r.ts[0],'Top match'):spotP(r.pk[0],'Top match'));
    return frame({title:`${total} ${total===1?'match':'matches'} for “${qs}”`,sub:`${r.pk.length} health ${r.pk.length===1?'checkup':'checkups'} · ${r.ts.length} lab ${r.ts.length===1?'test':'tests'}`,clear:true,body:order,spot:lead});
  }

  /* ---- paint: crossfade the pane, keep its height fixed (no layout jump) ---- */
  function masks(sc){if(!sc)return;const up=sc.scrollTop>2,dn=sc.scrollTop+sc.clientHeight<sc.scrollHeight-2;sc.classList.toggle('m-up',up);sc.classList.toggle('m-dn',dn)}
  /* spotlight sheds extras (panel list, then chip rows) rather than scrolling its CTAs out of view */
  function fit(v){
    fitChips(v.querySelector('.mx-chips'),1);
    const sp=v.querySelector('.mx-spot');
    if(sp){const ch=sp.querySelector('.mx-sp-chips'),rel=sp.querySelector('.mx-sp-rel'),over=()=>sp.scrollHeight>sp.clientHeight+1;let n=getComputedStyle(sp).getPropertyValue('--lines').trim()|0||2;
      if(ch)fitChips(ch,n);
      if(rel){const it=[...rel.querySelectorAll('span')],em=rel.querySelector('em'),tot=+rel.dataset.total||it.length;rel.hidden=false;
        for(let k=it.length;k>=0;k--){it.forEach((x,j)=>x.hidden=j>=k);if(em){em.hidden=tot<=k;em.textContent=`+${tot-k} more panels`}if(!k){rel.hidden=true;break}if(!over())break}}
      while(ch&&n>1&&over())fitChips(ch,--n)}
    masks(v.querySelector('.mx-scroll'));
  }
  function paint(anim){
    const old=[...pane.children];
    pane.insertAdjacentHTML('beforeend',view());
    const v=pane.lastElementChild;fit(v);
    if(st.q){pane.setAttribute('aria-label','Search results');pane.removeAttribute('aria-labelledby')}
    else{pane.removeAttribute('aria-label');pane.setAttribute('aria-labelledby',st.filter?'mxSeg'+(st.seg==='chk'?'Chk':'Lab'):'mxc-'+st.cat)}
    if(anim===false||reduce||!old.length){old.forEach(o=>o.remove());return}
    v.classList.add('mx-in');old.forEach(o=>{o.classList.add('mx-out');o.setAttribute('aria-hidden','true');o.querySelectorAll('[data-nav]').forEach(x=>x.tabIndex=-1);setTimeout(()=>o.remove(),200)});
  }
  const cur=()=>{const v=pane.querySelectorAll('.mx-view:not(.mx-out)');return v[v.length-1]};
  /* hover selects a category within 70 ms, so only the one that stays selected is reported */
  const catEv=()=>trackLater('mxcat',900,'mega_menu_category',{category:st.seg==='chk'?C.SECTIONS[st.cat].short:C.DEPTS[st.cat].name,segment:st.seg==='chk'?'checkups':'lab_tests',menu:'desktop'});
  function select(i){if(i===st.cat&&!st.filter&&!st.q)return;st.cat=i;st.filter=null;if(st.q){st.q='';inp.value='';sx.hidden=true}syncRail();paint();catEv()}
  function setQ(v,now){st.q=v.trim();sx.hidden=!inp.value;clearTimeout(qT);qT=setTimeout(()=>{syncRail();paint()},now?0:90)}
  function setSeg(s){if(st.seg===s)return;st.seg=s;st.cat=0;st.filter=null;seg.dataset.on=s;seg.querySelectorAll('button').forEach(b=>{const on=b.dataset.seg===s;b.classList.toggle('on',on);b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1});inp.placeholder=ph();paintRail();syncRail();paint();catEv()}

  rail.addEventListener('mouseover',e=>{const b=e.target.closest('.mx-cat');if(!b||st.q)return;clearTimeout(intent);intent=setTimeout(()=>select(+b.dataset.i),70)});
  rail.addEventListener('mouseleave',()=>clearTimeout(intent));
  rail.addEventListener('click',e=>{const b=e.target.closest('.mx-cat');if(b){clearTimeout(intent);select(+b.dataset.i)}});
  rail.addEventListener('focusin',e=>{const b=e.target.closest('.mx-cat');if(b&&!st.q)select(+b.dataset.i)});
  seg.addEventListener('click',e=>{const b=e.target.closest('button');if(b)setSeg(b.dataset.seg)});
  inp.addEventListener('input',()=>setQ(inp.value));
  sx.addEventListener('click',()=>{inp.value='';setQ('',true);inp.focus()});
  pane.addEventListener('click',e=>{
    const f=e.target.closest('[data-f]'),q=e.target.closest('[data-q]'),c=e.target.closest('[data-clear]');
    if(f){st.filter=st.filter===f.dataset.f?null:f.dataset.f;syncRail();paint();if(st.filter)track('mega_menu_category',{category:'filter_'+st.filter,segment:'checkups',menu:'desktop'});const nb=cur().querySelector(`[data-f="${f.dataset.f}"]`);if(nb&&e.detail===0)nb.focus();return}
    if(q){inp.value=q.dataset.q;setQ(inp.value,true);return}
    if(c){if(st.q){inp.value='';setQ('',true);inp.focus()}else{st.filter=null;syncRail();paint();const b=rail.querySelector('.mx-cat.on');if(b)b.focus()}}
  });
  box.addEventListener('scroll',e=>{const t=e.target;if(t.classList&&(t.classList.contains('mx-scroll')||t===rail))masks(t)},true);
  /* leaving for a page, popup or booking form hides the menu until the pointer re-enters the trigger */
  box.addEventListener('click',e=>{if(!e.target.closest('a[href],[data-act]'))return;shut(false);if(e.detail&&d.activeElement&&d.activeElement.blur)d.activeElement.blur()});
  addEventListener('resize',()=>{clearTimeout(rzT);rzT=setTimeout(()=>{const v=cur();if(v)fit(v)},150)},{passive:true});

  /* ---- keyboard: arrows walk the rail and the pane (spatially), Enter opens, Esc clears search / closes ---- */
  const vis=el=>el&&!el.hidden&&el.offsetParent!==null;
  function spatial(list,from,dir){const r=from.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let best=null,bd=1e9;
    list.forEach(el=>{if(el===from)return;const b=el.getBoundingClientRect(),dx=b.left+b.width/2-cx,dy=b.top+b.height/2-cy,v=dir==='up'||dir==='down';
      if(!(dir==='down'?dy>6:dir==='up'?dy<-6:dir==='right'?dx>6:dx<-6))return;const s=(v?Math.abs(dy):Math.abs(dx))+(v?Math.abs(dx):Math.abs(dy))*2;if(s<bd){bd=s;best=el}});return best}
  const firstNav=()=>{const v=cur();return v&&[...v.querySelectorAll('.mx-scroll [data-nav]')].find(vis)};
  const railOn=()=>rail.querySelector(`.mx-cat[data-i="${st.cat}"]`);
  box.addEventListener('keydown',e=>{
    const k=e.key,t=e.target;
    if(k==='Escape'){e.preventDefault();e.stopPropagation();if(t===inp&&inp.value){inp.value='';setQ('',true);return}shut(true);return}
    const dir={ArrowDown:'down',ArrowUp:'up',ArrowLeft:'left',ArrowRight:'right'}[k];
    if(t.closest('.mx-seg')){if(k==='ArrowLeft'||k==='ArrowRight'){e.preventDefault();const b=seg.querySelector(`[data-seg="${st.seg==='chk'?'lab':'chk'}"]`);setSeg(b.dataset.seg);b.focus()}else if(k==='ArrowDown'){e.preventDefault();const b=railOn();if(b)b.focus()}return}
    if(t===inp){if(k==='ArrowDown'){e.preventDefault();const f=firstNav();if(f)f.focus()}else if(k==='Enter'){e.preventDefault();const f=firstNav();if(f&&st.q)f.click()}return}
    if(t.closest('.mx-rail')){
      const bs=[...rail.querySelectorAll('.mx-cat')],i=bs.indexOf(t.closest('.mx-cat'));let n=-1;
      if(k==='ArrowDown')n=Math.min(bs.length-1,i+1);else if(k==='ArrowUp')n=i-1;else if(k==='Home')n=0;else if(k==='End')n=bs.length-1;
      else if(k==='ArrowRight'){e.preventDefault();const f=firstNav();if(f)f.focus();return}
      if(k==='ArrowUp'&&i===0){e.preventDefault();inp.focus();return}
      if(n>=0){e.preventDefault();bs[n].focus()}return}
    if(t.closest('.mx-pane')&&(dir||k==='Home'||k==='End')){
      const v=cur();if(!v)return;const list=[...v.querySelectorAll('[data-nav]')].filter(vis);e.preventDefault();
      if(k==='Home'||k==='End'){(k==='Home'?list[0]:list[list.length-1]).focus();return}
      const nx=spatial(list,t,dir);if(nx){nx.focus();return}
      if(dir==='left'){const b=st.q?inp:railOn();if(b)b.focus()}else if(dir==='up')inp.focus();
    }
  });
  /* open / close state for the hover + focus-within disclosure */
  let wasOpen=false;
  function sync(){if(!trig)return;const on=!item.classList.contains('mx-shut')&&(item.matches(':hover')||item.matches(':focus-within'));trig.setAttribute('aria-expanded',on);if(on&&!wasOpen)track('mega_menu_open',{menu:'desktop'});wasOpen=on}
  function shut(ret){item.classList.add('mx-shut');left=false;clearTimeout(intent);if(ret&&trig)trig.focus();sync()}
  function unshut(){item.classList.remove('mx-shut');sync()}
  if(item&&trig){
    trig.removeAttribute('aria-haspopup');trig.setAttribute('aria-expanded','false');trig.setAttribute('aria-controls','megaCk');
    item.addEventListener('pointerenter',()=>{if(left&&item.classList.contains('mx-shut'))unshut();left=false;sync()});
    item.addEventListener('pointerleave',()=>{left=true;setTimeout(sync,0)});
    item.addEventListener('focusin',()=>setTimeout(sync,0));item.addEventListener('focusout',()=>setTimeout(sync,0));
    trig.addEventListener('click',unshut);
    trig.addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='Enter'||e.key===' '){e.preventDefault();unshut();
      const into=n=>{const b=railOn();if(!b)return;b.focus();if(d.activeElement!==b&&n)setTimeout(()=>into(n-1),60)};requestAnimationFrame(()=>into(3))}});
  }
  paintRail();paint(false);
}

/* ═══ MOBILE DOUBLE-NAV: sticky search · segment → category → featured pick + items ═══ */
function buildMobileNav(C){
  const box=$('mmBrowse');if(!box)return;const M=menuModel(C);let seg='chk',qT;
  const cats=()=>seg==='chk'?C.SECTIONS.map((s,i)=>({label:s.short,count:M.secPk[i].length,i,inf:iSec(s),intro:SEC_INTRO[s.id]})):C.DEPTS.map((x,i)=>({label:x.name,count:x.tests.length,i,inf:iDept(x.name),intro:DEPT_INTRO[x.name]}));
  const hue=(inf,i)=>inf&&BI?BI.hex(inf):TAB_COLORS[i%TAB_COLORS.length];
  const pIt=(p,q,hl)=>{const h=(hl||M.hl)(p).slice(0,3),hn=q&&M.hint(p,q);return{href:url('pages/catalog.html?pkg='+p.num),name:M.mark(p.name,q),sub:esc(testsLabel(p))+(hn?' · '+M.mark(hn,q):h.length?' · '+esc(h.join(' · ')):''),inf:iPkg(p)}};
  const tIt=(t,q)=>({href:url('pages/catalog.html?test='+encodeURIComponent(t.code||t.name)),name:M.mark(M.testName(t),q),sub:esc(M.sampleOf(t))+' · '+esc(t.tat||'24-48 hrs'),inf:iTest(t)});
  const row=it=>`<a class="mmb-item" href="${it.href}">${it.inf?icB(it.inf,'sm'):`<span class="mi-ic">${ico('i-shield')}</span>`}<span class="mi-t"><b>${it.name}</b><span>${it.sub}</span></span>${ico('i-arrow','mi-ar')}</a>`;
  function feat(x,kind,eye){
    if(!x)return'';const inf=kind==='p'?iPkg(x):iTest(x);
    const chips=kind==='p'?areasOf(x).slice(0,4).map(a=>`<span>${icG(iArea(a),{tint:true})}${esc(a)}</span>`).join(''):`<span>${ico('i-clock')}${M.fasting(x)?'Fasting required':'No fasting'}</span><span>${ico('i-home')}Home collection</span>`;
    return `<div class="mmb-feat" style="--fc:${hue(inf,0)}"><div class="mmf-hd">${icB(inf,'md')}<span class="mmf-t"><small>${ico('i-star')}${esc(eye)}</small><b>${esc(kind==='p'?x.name:M.testName(x))}</b><em>${kind==='p'?esc(testsLabel(x))+' · '+(x.components||[]).length+' panels':esc(M.sampleOf(x))+' · Reports '+esc(x.tat||'24-48 hrs')}</em></span></div><div class="mmf-chips">${chips}</div>
      <div class="mmf-cta"><button type="button" class="mmf-b2" data-act="${kind==='p'?'openp':'opent'}" data-v="${esc(kind==='p'?x.num:(x.code||x.name))}">View details</button><button type="button" class="mmf-b1" data-act="book" data-name="${esc(kind==='p'?x.name:fix(x.name))}">Book now ${ico('i-arrow')}</button></div></div>`;
  }
  box.innerHTML=`<div class="mmb-search">${ico('i-search')}<input type="search" id="mmbQ" placeholder="Search checkups &amp; ${C.TESTS.length} tests" aria-label="Search checkups and lab tests" autocomplete="off" spellcheck="false" enterkeyhint="search"><button type="button" class="mmb-sx" aria-label="Clear search" hidden>${ico('i-x')}</button></div>
    <div class="mmb-seg" id="mmbSeg"><button type="button" data-seg="chk" class="on" aria-pressed="true">${ico('i-shield')}Health Checkups</button><button type="button" data-seg="lab" aria-pressed="false">${ico('i-droplet')}Lab Tests</button></div>
    <div class="mmb-track"><div class="mmb-cats" id="mmbCats"></div><div class="mmb-p2" id="mmbP2" hidden></div><div class="mmb-res" id="mmbRes" hidden></div></div>`;
  const catsEl=$('mmbCats'),p2=$('mmbP2'),res=$('mmbRes'),q=$('mmbQ'),sxb=box.querySelector('.mmb-sx'),segEl=$('mmbSeg'),sc=()=>box.closest('.mm-scroll');
  const top=()=>{const s=sc();if(s){const y=box.offsetTop-12;if(s.scrollTop>y)s.scrollTop=y}};
  function paintCats(){catsEl.innerHTML=cats().map(c=>`<button type="button" class="mmb-cat" data-i="${c.i}" style="--tc:${hue(c.inf,c.i)}"><span class="mmc-ic">${c.inf?icG(c.inf):ico(MX_ICONS[c.i%MX_ICONS.length])}</span><span class="mmc-n"><span>${esc(c.label)}</span><span class="mmc-c">${c.count} ${seg==='chk'?(c.count===1?'package':'packages'):(c.count===1?'test':'tests')}</span></span>${ico('i-arrow','mmc-chev')}</button>`).join('');catsEl.querySelectorAll('.mmb-cat').forEach(b=>b.addEventListener('click',()=>openL2(+b.dataset.i)))}
  function backL1(){p2.hidden=true;catsEl.classList.remove('hide');top()}
  function openL2(i){
    let title,intro,all,href,items,ft,more=0;
    if(seg==='chk'){const s=C.SECTIONS[i],l=M.secPk[i],tp=M.pickPkg(l);title=s.short;intro=SEC_INTRO[s.id]||'';all=l.length;href=url('pages/catalog.html?section='+s.id);ft=feat(tp,'p',(M.isPop(tp)?'Most popular':'Recommended')+' in '+s.short);
      const freq={};l.forEach(p=>M.hl(p).forEach(a=>{freq[a]=(freq[a]||0)+1}));const hl=p=>M.hl(p).map((a,j)=>[a,freq[a]*100+j]).sort((x,y)=>x[1]-y[1]).map(x=>x[0]);
      items=l.map(p=>row(pIt(p,'',hl)))}
    else{const x=C.DEPTS[i],tp=M.pickTest(x.tests),l=x.tests.slice(0,30);title=x.name;intro=DEPT_INTRO[x.name]||'';all=x.tests.length;href=url('pages/catalog.html?dept='+encodeURIComponent(x.name));ft=feat(tp,'t','Popular in '+x.name);items=l.map(t=>row(tIt(t)));more=x.tests.length-l.length}
    p2.innerHTML=`<button class="mmb-back" type="button">${ico('i-arrow')}All ${seg==='chk'?'categories':'departments'}</button><div class="mmb-l2h"><div><b>${esc(title)}</b>${intro?`<p>${esc(intro)}</p>`:''}</div><a href="${href}">View all ${all} →</a></div>${ft}<div class="mmb-items">${items.join('')}${more>0?`<a class="mmb-more" href="${href}">${ico('i-plus')}${more} more tests — view the full list</a>`:''}</div>`;
    catsEl.classList.add('hide');p2.hidden=false;p2.querySelector('.mmb-back').addEventListener('click',backL1);top();
    track('mega_menu_category',{category:title,segment:seg==='chk'?'checkups':'lab_tests',menu:'mobile'});
  }
  function paintRes(){
    const v=q.value.trim();sxb.hidden=!q.value;
    if(!v){res.hidden=true;segEl.hidden=false;catsEl.parentNode.classList.remove('searching');return}
    const r=M.search(v),g=(kind,list)=>list.length?`<h5 class="mmb-gh">${kind==='p'?'Health checkups':'Lab tests'}<small>${list.length}</small></h5><div class="mmb-items">${list.slice(0,kind==='p'?10:20).map(x=>row(kind==='p'?pIt(x,v):tIt(x,v))).join('')}</div>`:'';
    res.innerHTML=r.pk.length||r.ts.length?(seg==='chk'?g('p',r.pk)+g('t',r.ts):g('t',r.ts)+g('p',r.pk))+`<a class="mmb-more" href="${url('pages/catalog.html')}">${ico('i-scan')}Browse the full catalog</a>`
      :`<div class="mmb-empty"><b>No matches for “${esc(v)}”</b><span>Try a test name, organ or condition:</span><div class="mmb-qk">${LAB_QUICK.map(x=>`<button type="button" data-q="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>`;
    res.hidden=false;segEl.hidden=true;catsEl.parentNode.classList.add('searching');
  }
  q.addEventListener('input',()=>{clearTimeout(qT);qT=setTimeout(paintRes,90)});
  q.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();q.blur()}});
  sxb.addEventListener('click',()=>{q.value='';paintRes();q.focus()});
  res.addEventListener('click',e=>{const b=e.target.closest('[data-q]');if(b){q.value=b.dataset.q;paintRes()}});
  segEl.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{seg=b.dataset.seg;segEl.querySelectorAll('button').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',x===b)});backL1();paintCats()}));
  box._reset=()=>{if(q.value){q.value='';paintRes()}backL1()};paintCats();
}

/* ═══ CART ═══ */
const CART_KEY=NS+'biocity_cart_v4';
const Cart={
  items:(()=>{try{return JSON.parse(localStorage.getItem(CART_KEY)||'[]')}catch(e){return[]}})(),
  listeners:[],
  save(){try{localStorage.setItem(CART_KEY,JSON.stringify(this.items))}catch(e){}this.render();this.listeners.forEach(f=>f())},
  has(k){return this.items.some(i=>i.key===k)},
  add(it){if(this.has(it.key)){toast('Already in your cart');return false}this.items.push(it);this.save();track('add_to_cart',{items:[it]});toast(it.name.slice(0,30)+' added to cart');const b=$('cartBtn');if(b&&b.animate)b.animate([{transform:'scale(1)'},{transform:'scale(1.25)'},{transform:'scale(1)'}],{duration:340});return true},
  remove(k){const it=this.items.find(i=>i.key===k);this.items=this.items.filter(i=>i.key!==k);this.save();if(it)track('remove_from_cart',{items:[it]})},
  open(){ensureCart();$('cartDw').classList.add('on');$('cartOv').classList.add('on');lock('cart',true);this.render();track('view_cart',{items:this.items,cart_size:this.items.length});setTimeout(()=>{const x=$('cartDw').querySelector('button');if(x)x.focus()},60)},
  close(){const w=$('cartDw');if(!w||!w.classList.contains('on'))return;w.classList.remove('on');$('cartOv').classList.remove('on');lock('cart',false)},
  total(){return this.items.reduce((a,i)=>a+(+i.price||0),0)},
  saved(){return this.items.reduce((a,i)=>a+((+i.was||+i.price||0)-(+i.price||0)),0)},
  checkout(){if(!this.items.length)return;track('begin_checkout',{items:this.items});this.close();openModal('Cart ('+this.items.length+' item'+(this.items.length>1?'s':'')+' · '+inr(this.total())+')');modCart=true},
  render(){
    const n=this.items.length,b=$('cartBadge');if(b){b.textContent=n;b.classList.toggle('on',n>0)}
    const box=$('cartItems');if(!box)return;
    const inf=i=>!CAT?null:i.type==='package'?iPkg(CAT.pkg(String(i.key).slice(1))):iTest(CAT.test(String(i.key).slice(1)));
    box.innerHTML=n?this.items.map(i=>`<div class="cart-item">${icB(inf(i),'sm')}<div class="ci-tx"><b>${esc(i.name)}</b><span>${esc(i.sub||'')}</span><br><button class="cart-rm" type="button" data-k="${esc(i.key)}">Remove</button></div><div class="ci-pr">${inr(i.price)}</div></div>`).join(''):'<div class="cart-empty">Your cart is empty.<br>Add a checkup or test to get started.</div>';
    box.querySelectorAll('.cart-rm').forEach(x=>x.addEventListener('click',()=>this.remove(x.dataset.k)));
    $('cartCo').disabled=!n;
    $('cartTot').innerHTML=inr(this.total())+(this.saved()>0?` <span class="sv">You save ${inr(this.saved())}</span>`:'');
  }
};
function ensureCart(){
  if($('cartDw'))return;
  d.body.insertAdjacentHTML('beforeend',`<div class="cart-ov" id="cartOv"></div><aside class="cart-dw" id="cartDw" aria-label="Cart" role="dialog" aria-modal="true" data-clarity-mask="true"><div class="cart-hd"><h3>Your Cart</h3><button class="mod-x" type="button" style="position:static" aria-label="Close cart">${ico('i-x')}</button></div><div class="cart-items" id="cartItems"></div><div class="cart-ft"><div class="cart-tot"><span>Total</span><span id="cartTot">₹0</span></div><button class="cart-co" id="cartCo" type="button">Proceed to Book</button></div></aside>`);
  $('cartOv').addEventListener('click',()=>Cart.close());$('cartDw').querySelector('.cart-hd button').addEventListener('click',()=>Cart.close());$('cartCo').addEventListener('click',()=>Cart.checkout());
}
window.Cart=Cart;
const keyP=p=>'p'+p.num,keyT=t=>'t'+(t.code||t.name);
function addPkg(num){const p=CAT&&CAT.pkg(num);if(!p)return;Cart.add({key:keyP(p),type:'package',name:p.name,sub:testsLabel(p)+' · '+p.section_title,price:p.offer_price,was:priceInfo(p.offer_price,p.num).was})}
function addTest(code){const t=CAT&&CAT.test(code);if(!t)return;Cart.add({key:keyT(t),type:'test',name:fix(t.name),sub:t.department||'Lab test',price:t.offer_price||0,was:t.mrp||t.offer_price||0})}

/* ═══ LEADS — every form posts through postLead() to leads-api (endpoint set in assets/leads-config.js) ═══ */
const LEAD_CV='2026-12-v1',LEAD_FT=NS+'bio_ft',LEAD_ATTR=['utm_source','utm_medium','utm_campaign','utm_term','utm_content','gclid','fbclid'];
(function(){try{
  if(sessionStorage.getItem(LEAD_FT))return;
  const q=new URLSearchParams(location.search),o={};
  LEAD_ATTR.forEach(k=>{const v=q.get(k);if(v)o[k]=v.slice(0,255)});
  const r=d.referrer;if(/^https?:/i.test(r)&&new URL(r).origin!==location.origin)o.referrer=r.slice(0,500);
  sessionStorage.setItem(LEAD_FT,JSON.stringify(o));
}catch(e){}})();
/* Cloudflare Turnstile — only when leads-config.js sets turnstileSiteKey: script loads on first use, one widget per form */
const TS_KEY=window.BIO_TURNSTILE_SITE_KEY||'';let tsLib=null;
function tsLoad(){return tsLib||(tsLib=new Promise((ok,no)=>{window.bioTsOnload=()=>ok(window.turnstile);const s=d.createElement('script');s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=bioTsOnload';s.async=true;s.onerror=()=>{tsLib=null;no(new Error('turnstile'))};d.head.appendChild(s)}))}
function tsInit(f){
  if(!TS_KEY||!f)return Promise.resolve();
  return f._ts||(f._ts=tsLoad().then(ts=>{const box=d.createElement('div'),b=f.querySelector('[type=submit]');box.className='lead-ts';if(b)b.before(box);else f.appendChild(box);
    f._tsId=ts.render(box,{sitekey:TS_KEY,action:'lead',appearance:'interaction-only',size:'flexible',callback:t=>{f._tsTok=t},'expired-callback':()=>{f._tsTok=''},'error-callback':()=>{f._tsTok=''}})},()=>{f._ts=null}));
}
/* waits up to 10 s for the widget's token; without one the lead is still sent (the API decides whether it is required) */
function tsToken(f){
  if(!TS_KEY||!f)return Promise.resolve('');
  return tsInit(f).then(()=>f._tsId==null?'':new Promise(res=>{const t0=Date.now();(function w(){if(f._tsTok||Date.now()-t0>10000)res(f._tsTok||'');else setTimeout(w,150)})()}));
}
function tsReset(f){if(f&&f._tsId!=null&&window.turnstile){f._tsTok='';try{turnstile.reset(f._tsId)}catch(e){}}}
function postLead(payload,form){
  const ep=window.BIO_LEADS_ENDPOINT;
  /* published before the API is switched on (leads-config.js enabled:false): behave like the old static forms */
  if(!ep&&window.BIO_LEADS_ENABLED===false)return Promise.resolve({ok:true,inert:true});
  if(!ep||!window.fetch)return Promise.resolve({ok:false,error:'config'});
  let ft={};try{ft=JSON.parse(sessionStorage.getItem(LEAD_FT)||'{}')}catch(e){}
  const body=Object.assign({},ft,{page_url:location.href.split('#')[0].slice(0,500),consent_version:LEAD_CV},payload);
  return tsToken(form).then(tok=>{
    if(tok)body.turnstile=tok;
    const ac=window.AbortController?new AbortController():null,tm=setTimeout(()=>{if(ac)ac.abort()},15000);
    /* text/plain keeps this a "simple" CORS request (no preflight); lead.php decodes the JSON body either way */
    return fetch(ep,{method:'POST',mode:'cors',credentials:'omit',cache:'no-store',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify(body),signal:ac?ac.signal:undefined})
      .then(r=>r.json().then(j=>j&&typeof j==='object'?j:{},()=>({error:'http'})))
      .catch(()=>({error:'network'}))
      .then(j=>{clearTimeout(tm);tsReset(form);return j.ok===true?j:Object.assign({},j,{ok:false})});
  });
}
window.postLead=postLead;
function leadData(f){const o={};new FormData(f).forEach((v,k)=>{if(typeof v==='string')o[k]=v.trim()});return o}
function leadBusy(b,on,label){if(!b)return;if(on){b._t=b.innerHTML;b.disabled=true;b.setAttribute('aria-busy','true');if(label!==false)b.textContent='Sending…'}else{b.disabled=false;b.removeAttribute('aria-busy');if(b._t!=null)b.innerHTML=b._t}}
const LEAD_MSG={phone:'Please enter a valid 10-digit mobile number.',name:'Please enter your name (letters only).',email:'Please enter a valid email address.',consent_contact:'Please tick the consent box so we can contact you.'};
function leadErr(f,res){
  let box=f._err;
  if(!box||!box.isConnected){box=d.createElement('div');box.className='lead-err';box.setAttribute('role','alert');f._err=box;if(f.dataset.errAfter)f.after(box);else f.appendChild(box)}
  const fields=res&&res.fields||{},k=Object.keys(fields).find(x=>LEAD_MSG[x]);
  const msg=res&&res.error==='validation'&&k?LEAD_MSG[k]
    :res&&res.error==='rate_limited'?'Too many requests from this device. Please call or WhatsApp us and we\u2019ll help right away:'
    :res&&res.error==='captcha'?'Please complete the quick security check above and try again, or reach us directly:'
    :'Sorry, we couldn\u2019t send this just now. Your details are still here \u2014 please try again, or reach us directly:';
  box.innerHTML=`<span>${esc(msg)}</span><span class="lead-alt"><a href="tel:+918860606141">${ico('i-phone')}Call +91 8860-606-141</a><a href="https://wa.me/918860606141?text=${encodeURIComponent('Hi, I want to book a health checkup')}" target="_blank" rel="noopener">${ico('i-wa')}WhatsApp us</a></span>`;
  box.hidden=false;
  const bad=Object.keys(fields).map(n=>f.querySelector(`[name="${n}"]`)).filter(Boolean);
  bad.forEach(x=>x.setAttribute('aria-invalid','true'));if(bad[0])bad[0].focus();
}
function leadErrClear(f){if(f._err)f._err.hidden=true;f.querySelectorAll('[aria-invalid]').forEach(x=>x.removeAttribute('aria-invalid'))}
/* name attributes, honeypot ("website" — lead.php drops anything that fills it) and the consent notice */
function leadPrep(f,o){
  if(!f||f.dataset.leadReady)return;f.dataset.leadReady='1';
  if(TS_KEY)f.addEventListener('focusin',()=>tsInit(f),{once:true});
  Object.entries(o.names||{}).forEach(([sel,n])=>{const x=f.querySelector(sel);if(x&&!x.name)x.name=n});
  f.insertAdjacentHTML('beforeend','<div class="lead-hp" aria-hidden="true"><label>Leave this field empty<input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>');
  const priv=`<a href="${url('pages/privacy.html')}" target="_blank" rel="noopener">Privacy Policy</a>`,b=f.querySelector('[type=submit]');
  if(o.consent==='contact'&&b)b.insertAdjacentHTML('beforebegin',`<label class="lead-cs"><input type="checkbox" name="consent_contact" value="1" required><span>I agree that Biocity Healthcare may call, WhatsApp or email me about this request. My details are used only for this and handled as per the ${priv}.</span></label>`);
  if(o.consent==='call'&&b)b.insertAdjacentHTML('beforebegin',`<label class="cbar-cs"><input type="checkbox" name="consent_contact" value="1" required><span>OK to call me · <a href="${url('pages/privacy.html')}" target="_blank" rel="noopener">Privacy</a></span></label>`);
  if(o.consent==='marketing'){f.dataset.errAfter='1';f.insertAdjacentHTML('afterend',`<label class="lead-cs lead-cs-nl"><input type="checkbox" name="consent_marketing" value="1"><span>Also send me offers &amp; screening reminders (optional). Unsubscribe anytime \u00b7 ${priv}</span></label>`);f._mk=f.nextElementSibling}
}

/* ═══ BOOKING MODAL ═══ */
let modReturn=null,modCart=false;
function fillModalOptions(C){
  const s=$('modPkg');if(!s)return;
  const keep=['Custom / Prescription'];
  const prev=C.PKGS.filter(p=>p.section_id==1);
  s.innerHTML='<option value="">Select package</option>'+prev.map(p=>`<option value="p${p.num}">${esc(p.name)} — ${inr(p.offer_price)}</option>`).join('')+'<option value="other">Other package / lab test</option>'+keep.map(k=>`<option value="custom">${k}</option>`).join('');
}
function showModalSummary(p){
  const box=$('modPkgInfo');if(!box)return;
  if(!p){box.hidden=true;return}
  $('modPkgName').innerHTML=icB(iPkg(p),'sm')+'<span>'+esc(p.name)+'</span>';$('modPkgPrice').textContent=inr(p.offer_price);
  const ul=$('modTests');ul.innerHTML=(p.components||[]).slice(0,6).map(c=>`<li>${icG(iPanel(c),{tint:true})||ico('i-check')}<span>${esc(compName(c))}${c.params?' — '+c.params+' params':''}</span></li>`).join('')+((p.components||[]).length>6?`<li>${ico('i-check')}<span>+${p.components.length-6} more panels</span></li>`:'');
  const bl=$('modBlog');if(bl)bl.setAttribute('href',url('pages/catalog.html?pkg='+p.num));
  box.hidden=false;
}
function openModal(name){
  const m=$('modal');if(!m)return;
  modReturn=d.activeElement;modCart=false;m.classList.add('on');lock('modal',true);
  const s=$('modPkg');let p=null;
  if(name&&CAT){p=CAT.PKGS.find(x=>x.name===name)||CAT.PKGS.find(x=>x.name.toLowerCase().startsWith(String(name).toLowerCase()));}
  if(s){
    [...s.querySelectorAll('option[data-tmp]')].forEach(o=>o.remove());
    if(p&&s.querySelector(`option[value="p${p.num}"]`))s.value='p'+p.num;
    else if(name){const o=d.createElement('option');o.dataset.tmp='1';o.value='tmp';o.textContent=p?p.name+' — '+inr(p.offer_price):String(name);s.insertBefore(o,s.options[1]||null);s.value='tmp'}
    else s.value='';
  }
  showModalSummary(p);
  setTimeout(()=>{const f=m.querySelector('input');if(f)f.focus()},80);
}
function closeModal(){const m=$('modal');if(!m||!m.classList.contains('on'))return;m.classList.remove('on');lock('modal',false);if(modReturn&&modReturn.focus)modReturn.focus();
  const dn=m.querySelector('.ba-done');if(dn)setTimeout(()=>{if(m.classList.contains('on'))return;dn.remove();m.querySelector('.mod').classList.remove('is-done')},450)}
/* booking confirmed: a small celebratory sheet replaces the form until the modal closes */
function showBooked(f){
  const mod=f.closest('.mod');if(!mod||!window.BA)return false;
  mod.insertAdjacentHTML('beforeend',`<div class="ba-done" role="status">${BA.box('book-done',{eager:true,label:true,chip:false})}<h3>You’re booked!</h3><p>Our team will call you within 30 minutes to confirm your home visit.</p></div>`);
  mod.classList.add('is-done');const x=mod.querySelector('.mod-x');if(x)x.focus({preventScroll:true});return true;
}
window.openModal=openModal;window.closeModal=closeModal;
window.onModPkgChange=function(){const s=$('modPkg');if(!s||!CAT)return;const v=s.value;showModalSummary(v&&v[0]==='p'?CAT.pkg(v.slice(1)):null)};
/* Booking modal (every page, cart checkout too) and the contact page form; success only after the API saved the lead */
window.submitForm=function(e){
  e.preventDefault();const f=e.target,b=f.querySelector('[type=submit]');if(!b||f._busy)return;
  const inModal=!!f.closest('#modal'),kind=f.dataset.lead||(inModal?(modCart&&Cart.items.length?'cart':'booking'):'contact');
  const p=Object.assign(leadData(f),{source_form:kind});
  if(inModal){const s=$('modPkg');p.package=s&&s.value?s.options[s.selectedIndex].textContent.trim():'';
    if(kind==='cart')p.cart=Cart.items.map(i=>({key:i.key,type:i.type,name:i.name,price:i.price}))}
  const sel=inModal&&$('modPkg')?$('modPkg').value:'',leadItems=kind==='cart'?Cart.items.slice():/^p\d+$/.test(sel)?[sel]:null;
  leadErrClear(f);f._busy=1;leadBusy(b,true);
  postLead(p,f).then(r=>{
    f._busy=0;leadBusy(b,false);
    if(!r.ok){leadErr(f,r);track('form_error',{form_type:kind,error:slug(r.error||'unknown')});return}
    const t=b.textContent;b.textContent=inModal?'Confirmed! ✓':'Message sent! ✓';b.style.background='var(--accentH)';
    track('generate_lead',{form_type:kind,items:leadItems});
    if(kind==='cart'){Cart.items=[];Cart.save()}
    const done=inModal&&showBooked(f);
    setTimeout(()=>{if(inModal)closeModal();b.textContent=t;b.style.background='';f.reset();if(inModal)showModalSummary(null)},done?4200:2400);
  });
};
leadPrep(d.querySelector('#modal form'),{consent:'contact',names:{'#mName':'name','#mPhone':'phone','#mCity':'city','#modPkg':'package'}});
d.querySelectorAll('form[data-lead="contact"]').forEach(f=>leadPrep(f,{consent:'contact'}));

/* Newsletters (home bento + blog) — email only, marketing opt-in is optional */
function newsSubmit(e,kind,done){
  e.preventDefault();const f=e.target,b=f.querySelector('button');if(f._busy)return;
  const mk=f._mk&&f._mk.querySelector('input'),p=Object.assign(leadData(f),{source_form:kind,consent_marketing:!!(mk&&mk.checked)});
  leadErrClear(f);f._busy=1;leadBusy(b,true,false);
  postLead(p,f).then(r=>{
    f._busy=0;leadBusy(b,false);
    if(!r.ok){leadErr(f,r);track('form_error',{form_type:kind,error:slug(r.error||'unknown')});return}
    track('newsletter_signup',{form_type:kind,marketing_opt_in:!!(mk&&mk.checked)});
    done(b);f.reset();if(mk)mk.checked=false;
  });
}
window.subscribeNews=e=>newsSubmit(e,'newsletter_home',()=>{const n=$('newsNote');if(n){n.textContent='You\u2019re in! Watch your inbox for our next issue.';n.classList.add('ok')}});
window.subNL=e=>newsSubmit(e,'newsletter_blog',b=>{b.textContent='Subscribed! ✓';b.style.background='var(--accentH)';setTimeout(()=>{b.textContent='Subscribe';b.style.background=''},2500)});
d.querySelectorAll('.news-form,.nl-form').forEach(f=>leadPrep(f,{consent:'marketing',names:{'input[type=email]':'email'}}));
(function(){const m=$('modal');if(!m)return;m.addEventListener('click',e=>{if(e.target===m)closeModal()});m.addEventListener('keydown',e=>{if(e.key==='Tab')trap(m.querySelector('.mod'),e)})})();

/* ═══ PACKAGE / TEST POPUP (about · every parameter · prep · up-sell · cross-sell) ═══ */
const CROSS=[43,39,34,44,41,31,37,36];
const LADDER={1:2,2:3,3:4,4:5,9:10,18:19,28:29,29:30,32:31,23:25,25:26};
const LADDER_TARGETED=/kids|school|teen|college|young|senior|women|men'?s|pregnan|newly|parents|couple/i;
let pkmReturn=null;
function ensurePkm(){
  if($('pkm'))return $('pkm');
  d.body.insertAdjacentHTML('beforeend',`<div class="pkm" id="pkm" role="dialog" aria-modal="true" aria-labelledby="pkmTitle" aria-hidden="true"><div class="pkm-card" id="pkmCard"></div></div>`);
  const m=$('pkm');
  m.addEventListener('click',e=>{if(e.target===m)Pkg.close()});
  m.addEventListener('keydown',e=>{if(e.key==='Tab')trap($('pkmCard'),e)});
  return m;
}
d.addEventListener('click',e=>{
  const t=e.target.closest('[data-act]');if(!t)return;const a=t.dataset.act,v=t.dataset.v;
  if(a==='close')Pkg.close();
  else if(a==='more'){const pn=t.closest('.pkm-panel');pn.classList.toggle('open');t.textContent=pn.classList.contains('open')?'Show less':t.dataset.label}
  else if(a==='about'){const mo=t.closest('.pkm-about').querySelector('.more');mo.hidden=!mo.hidden;t.setAttribute('aria-expanded',!mo.hidden);t.firstChild.textContent=mo.hidden?'Read full overview ':'Show less '}
  else if(a==='addp'){addPkg(v);syncAddButtons()}
  else if(a==='addt'){addTest(v);syncAddButtons()}
  else if(a==='openp')Pkg.open(v);
  else if(a==='opent')Pkg.openTest(v);
  else if(a==='book'){Pkg.close();openModal(t.dataset.name)}
});
function syncAddButtons(){
  if(!CAT)return;
  d.querySelectorAll('[data-act="addp"],[data-act="addt"]').forEach(b=>{const p=b.dataset.act==='addp'?CAT.pkg(b.dataset.v):CAT.test(b.dataset.v);if(!p)return;const inC=Cart.has(b.dataset.act==='addp'?keyP(p):keyT(p));b.classList.toggle('in',inC);if(b.classList.contains('pkm-add'))b.innerHTML=inC?ico('i-check')+'Added to cart':ico('i-cart')+'Add to cart';else b.textContent=inC?'✓ Added':'Add'});
}
function showPkm(html){
  const m=ensurePkm();$('pkmCard').innerHTML=html;
  if(!m.classList.contains('on')){pkmReturn=d.activeElement;m.classList.add('on');m.setAttribute('aria-hidden','false');lock('pkm',true)}
  const b=$('pkmCard').querySelector('.pkm-body');if(b)b.scrollTop=0;
  syncAddButtons();
  setTimeout(()=>{const x=$('pkmCard').querySelector('.pkm-x');if(x)x.focus({preventScroll:true})},60);
}
function upsellFor(p){
  const pc=paramCount(p);
  const up=LADDER[p.num]?CAT.pkg(LADDER[p.num]):CAT.PKGS.filter(x=>x.section_id==p.section_id&&x.num!==p.num&&x.offer_price>p.offer_price&&paramCount(x)>pc&&!LADDER_TARGETED.test(x.name)).sort((a,b)=>a.offer_price-b.offer_price)[0];
  const covered=new Set(areasOf(p));
  const pool=CROSS.map(n=>CAT.pkg(n)).filter(x=>x&&x.num!==p.num&&(!up||x.num!==up.num));
  const fresh=pool.filter(x=>areasOf(x).some(a=>!covered.has(a)));
  const sib=CAT.PKGS.filter(x=>x.section_id==p.section_id&&x.num!==p.num&&(!up||x.num!==up.num)&&!fresh.includes(x)&&!LADDER_TARGETED.test(x.name)).sort((a,b)=>Math.abs(a.offer_price-p.offer_price)-Math.abs(b.offer_price-p.offer_price));
  return{up,cross:fresh.concat(sib).slice(0,3)};
}
function xsCard(x,label){return `<div class="pkm-xs"><div class="xs-hd">${icB(iPkg(x),'sm')}<small>${label}</small></div><b>${esc(x.name)}</b><span>${esc(testsLabel(x))} · ${esc(x.section_short)}</span><div class="xs-row"><span class="xs-pr">${inr(x.offer_price)}</span><span class="xs-btns"><button type="button" data-act="openp" data-v="${x.num}">View</button><button type="button" class="add" data-act="addp" data-v="${x.num}">Add</button></span></div></div>`}
function recoHTML(p){
  const {up,cross}=upsellFor(p);let h='';
  if(up){const extra=paramCount(up)-paramCount(p),diff=up.offer_price-p.offer_price,newA=areasOf(up).filter(a=>!areasOf(p).includes(a));
    h+=`<div class="pkm-up">${BI?icB(iPkg(up),'md',{cls:'bi-inv'}):`<span class="u-ic">${ico('i-trend')}</span>`}<span class="u-tx"><small>Upgrade &amp; check more</small><b>${esc(up.name)} — ${inr(up.offer_price)}</b><span>+${extra} more parameters${newA.length?' incl. '+esc(newA.slice(0,3).join(', ').toLowerCase()):''} for just ${inr(diff)} more.</span></span><button type="button" data-act="openp" data-v="${up.num}">See upgrade</button></div>`}
  if(cross.length)h+=`<div class="pkm-sh" style="margin-top:6px"><h4>Frequently added together</h4><span>Complete your picture</span></div><div class="pkm-x-sell">${cross.map(x=>xsCard(x,areasOf(x).find(a=>!areasOf(p).includes(a))||x.section_short)).join('')}</div>`;
  return h;
}
function pkgParts(p){
  const {off}=priceInfo(p.offer_price,p.num),pc=paramCount(p),ab=aboutParts(p),areas=areasOf(p),comps=p.components||[];
  const fasting=areas.some(a=>a==='Heart & lipids'||a==='Diabetes'),urine=areas.includes('Urine');
  const panels=comps.map((c,i)=>{const ps=paramsOf(c),n=c.params||ps.length||1,cut=8;
    return `<div class="pkm-panel"><div class="pkm-ph">${BI?icB(iPanel(c),'sm'):`<span class="pkm-n">${i+1}</span>`}<b>${esc(compName(c))}</b><em>${n} ${n===1?'test':'tests'}</em></div>${ps.length?`<ul class="pkm-pl">${ps.map((x,j)=>`<li${j>=cut?' class="x"':''}>${esc(x)}</li>`).join('')}</ul>${ps.length>cut?`<button type="button" class="pkm-more" data-act="more" data-label="+${ps.length-cut} more">+${ps.length-cut} more</button>`:''}`:''}</div>`}).join('');
  return{
    chips:`<div class="pkm-chips"><span class="pkm-chip">${ico('i-activity')}${esc(testsLabel(p))}</span><span class="pkm-chip">${ico('i-file')}${comps.length} panels</span><span class="pkm-chip">${ico('i-clock')}Reports in ${reportsWithin(p.offer_price)}</span><span class="pkm-chip">${ico('i-home')}Free home collection</span><span class="pkm-chip off">${off}% OFF</span></div>`,
    about:ab.lead?`<div class="pkm-about"><p class="lead">${esc(ab.lead)}</p>${ab.more?`<p class="more" hidden>${esc(ab.more)}</p><button type="button" class="pkm-toggle" data-act="about" aria-expanded="false">Read full overview ${ico('i-chevron')}</button>`:''}${areas.length?`<div class="pkm-detects">${areas.map(a=>`<span>${icG(iArea(a),{tint:true})}${esc(a)}</span>`).join('')}</div>`:''}</div>`:'',
    panels:`<div class="pkm-sh"><h4>Tests included</h4><span>${comps.length} panels · ${pc} parameters</span></div><div class="pkm-grid">${panels||'<p class="pkm-pi">Full panel details are shared on booking.</p>'}</div>`,
    prep:`<div class="pkm-sh"><h4>Preparation &amp; collection</h4><span>NABL-accredited lab</span></div>
          <div class="pkm-prep">
            <div class="pkm-pi"><span class="i">${ico('i-clock')}</span><div><b>${fasting?'8–12 hrs fasting':'Fasting as advised'}</b><span>${fasting?'Overnight fast recommended — water is fine.':'We confirm any preparation on your booking call.'}</span></div></div>
            <div class="pkm-pi"><span class="i">${ico('i-flask')}</span><div><b>${urine?'Blood + urine sample':'Blood sample'}</b><span>Collected at home by a certified phlebotomist.</span></div></div>
            <div class="pkm-pi"><span class="i">${ico('i-file')}</span><div><b>Reports in ${reportsWithin(p.offer_price)}</b><span>Digital report on email &amp; WhatsApp.</span></div></div>
            <div class="pkm-pi"><span class="i">${ico('i-usercheck')}</span><div><b>Expert guidance</b><span>Free walk-through of your results.</span></div></div>
          </div>`
  };
}
const Pkg={
  open(num){
    catalog().then(C=>{
      const p=C.pkg(num);if(!p)return;
      const {was}=priceInfo(p.offer_price,p.num),x=pkgParts(p);
      const scene=window.BA?BA.pkgBox(p,{eager:true}):'',ill=scene||icIll(iPkg(p),{parallax:false});
      showPkm(`<div class="pkm-head${scene?' has-scene':ill?' has-ill':''}">${ill?`<div class="${scene?'pkm-scene':'pkm-hill'}">${ill}</div>`:''}<div class="pkm-htx"><span class="pkm-eye">${esc(p.section_title)}</span><h3 id="pkmTitle">${esc(p.name)}</h3></div>${x.chips}
        <button class="pkm-x" type="button" data-act="close" aria-label="Close details">${ico('i-x')}</button></div>
        <div class="pkm-body">${x.about}${x.panels}${x.prep}${recoHTML(p)}<a class="pkm-full" href="${url('pages/catalog.html?pkg='+p.num)}">Open full package page ${ico('i-arrow')}</a></div>
        <div class="pkm-foot"><div class="pkm-price"><small>Inclusive price</small><span class="now">${inr(p.offer_price)}</span><span class="was">${inr(was)}</span></div>
          <div class="pkm-acts"><button type="button" class="pkm-add" data-act="addp" data-v="${p.num}">${ico('i-cart')}Add to cart</button><button type="button" class="pkm-book" data-act="book" data-name="${esc(p.name)}">Book now ${ico('i-arrow')}</button></div></div>`);
      track('package_view',{view_context:'popup',items:[p]});
    });
  },
  openTest(code){
    catalog().then(C=>{
      const t=C.test(code);if(!t)return;
      const off=t.offer_price||0,mrp=t.mrp||off,pct=mrp>off?Math.round((1-off/mrp)*100):0,name=fix(t.name);
      const prof=String(t.profile||'').toLowerCase(),kw=prof.split(/[\s/()]+/).filter(w=>w.length>3);
      const pk=C.PKGS.filter(p=>kw.length&&(p.components||[]).some(c=>kw.some(w=>compName(c).toLowerCase().includes(w)))).sort((a,b)=>a.offer_price-b.offer_price).slice(0,2);
      const rel=C.TESTS.filter(x=>x!==t&&x.profile&&x.profile===t.profile).slice(0,3);
      const cross=pk.map(p=>xsCard(p,'Save with a package')).join('')+rel.map(x=>`<div class="pkm-xs"><div class="xs-hd">${icB(iTest(x),'sm')}<small>${esc(x.profile)}</small></div><b>${esc(splitName(x)[0])}</b><span>${esc(x.sample||x.department||'')}</span><div class="xs-row"><span class="xs-pr">${inr(x.offer_price)}</span><span class="xs-btns"><button type="button" data-act="opent" data-v="${esc(x.code||x.name)}">View</button><button type="button" class="add" data-act="addt" data-v="${esc(x.code||x.name)}">Add</button></span></div></div>`).join('');
      const sc=window.BA&&BI?BA.forInfo(iTest(t)):null,scene=sc?BA.box(sc.scene,{hue:sc.hue,badge:sc.info,eager:true}):'';
      const ill=scene||icIll(iTest(t),{parallax:false});
      showPkm(`<div class="pkm-head${scene?' has-scene':ill?' has-ill':''}">${ill?`<div class="${scene?'pkm-scene':'pkm-hill'}">${ill}</div>`:''}<div class="pkm-htx"><span class="pkm-eye">${esc(t.department||'Lab test')}</span><h3 id="pkmTitle">${esc(name)}</h3></div>
        <div class="pkm-chips"><span class="pkm-chip">${ico('i-flask')}${esc(t.sample||'Blood')}</span><span class="pkm-chip">${ico('i-clock')}Reports ${esc(t.tat||'24-48 hrs')}</span><span class="pkm-chip">${ico('i-home')}Free home collection</span>${pct?`<span class="pkm-chip off">${pct}% OFF</span>`:''}</div>
        <button class="pkm-x" type="button" data-act="close" aria-label="Close details">${ico('i-x')}</button></div>
        <div class="pkm-body">
          <div class="pkm-about"><p class="lead">${t.profile?`Part of our <b>${esc(t.profile)}</b> panel in ${esc(t.department||'the lab')}.`:`An individual ${esc(t.department||'lab')} test.`} Processed on a ${esc(t.machine||'fully automated analyser')}${t.nabl==='Yes'?' within our NABL-accredited scope':''}.</p></div>
          <div class="pkm-sh"><h4>Preparation &amp; collection</h4><span>Home sample collection</span></div>
          <div class="pkm-prep">
            <div class="pkm-pi"><span class="i">${ico('i-clock')}</span><div><b>${/yes/i.test(t.fasting||'')?'Fasting required':'No fasting needed'}</b><span>${esc(t.special||(/yes/i.test(t.fasting||'')?'Overnight fast — water is fine.':'Eat and drink normally before your sample.'))}</span></div></div>
            <div class="pkm-pi"><span class="i">${ico('i-flask')}</span><div><b>${esc(t.sample||'Blood sample')}</b><span>Collected at home by a certified phlebotomist.</span></div></div>
            <div class="pkm-pi"><span class="i">${ico('i-file')}</span><div><b>Reports ${esc(t.tat||'24-48 hrs')}</b><span>Digital report on email &amp; WhatsApp.</span></div></div>
          </div>
          ${cross?`<div class="pkm-sh"><h4>You may also need</h4><span>Recommended with this test</span></div><div class="pkm-x-sell">${cross}</div>`:''}
        </div>
        <div class="pkm-foot"><div class="pkm-price"><small>Inclusive price</small><span class="now">${inr(off)}</span>${mrp>off?`<span class="was">${inr(mrp)}</span>`:''}</div>
          <div class="pkm-acts"><button type="button" class="pkm-add" data-act="addt" data-v="${esc(t.code||t.name)}">${ico('i-cart')}Add to cart</button><button type="button" class="pkm-book" data-act="book" data-name="${esc(name)}">Book now ${ico('i-arrow')}</button></div></div>`);
      track('test_view',{view_context:'popup',items:[t]});
    });
  },
  close(){const m=$('pkm');if(!m||!m.classList.contains('on'))return;m.classList.remove('on');m.setAttribute('aria-hidden','true');lock('pkm',false);if(pkmReturn&&pkmReturn.focus)pkmReturn.focus({preventScroll:true})},
  addPkg,addTest,recoHTML:p=>recoHTML(p),parts:p=>pkgParts(p),sync:()=>syncAddButtons()
};
window.Pkg=Pkg;
window.Detail={openPkg:n=>Pkg.open(n),openTest:c=>Pkg.openTest(c),addPkg,addTest,close:()=>Pkg.close()};
Cart.listeners.push(syncAddButtons);

/* ═══ CATALOG-DRIVEN PACKAGE GRIDS + PRICE SYNC (single source of truth: catalog.json) ═══ */
function bpkHTML(p,i,star){
  const {was,off}=priceInfo(p.offer_price,p.num),comps=p.components||[],inC=Cart.has(keyP(p));
  return `<article class="bpk${star?' star':''}"><div class="bpk-top">${BI?icB(iPkg(p),'md'):`<span class="bpk-ic">${ico(SEC_ICONS[i%SEC_ICONS.length])}</span>`}${star?'<span class="bpk-badge">Popular</span>':`<span class="bpk-badge o">${off}% off</span>`}</div>
    <h3>${esc(p.name)}</h3><div class="bpk-meta"><span>${ico('i-activity')}${esc(testsLabel(p))}</span><span>${ico('i-clock')}${reportsWithin(p.offer_price)}</span></div>
    <ul class="bpk-li">${comps.slice(0,4).map(c=>`<li>${icG(iPanel(c),{tint:true})||ico('i-check')}${esc(compName(c))}</li>`).join('')}${comps.length>4?`<li class="more">+${comps.length-4} more panels</li>`:''}</ul>
    <div class="bpk-pr"><span class="now">${inr(p.offer_price)}</span><span class="was">${inr(was)}</span><span class="off">Save ${off}%</span></div>
    <div class="bpk-btns"><button type="button" class="v" data-open="${p.num}">View details</button><button type="button" class="b${inC?' in':''}" data-add="${p.num}">${inC?'✓ Added':'Add to cart'}</button></div></article>`;
}
function renderGrids(C){
  d.querySelectorAll('[data-pkgs]').forEach(el=>{
    const spec=el.dataset.pkgs;const ids=spec==='preventive'?C.PKGS.filter(p=>p.section_id==1).slice(0,5).map(p=>p.num):spec.split(',').map(Number);
    const star=+el.dataset.star||0;
    el.innerHTML=ids.map(n=>C.pkg(n)).filter(Boolean).map((p,i)=>bpkHTML(p,i,p.num===star)).join('');
    if(el._bound)return;el._bound=true;
    el.addEventListener('click',e=>{const v=e.target.closest('[data-open]'),a=e.target.closest('[data-add]');if(v)Pkg.open(v.dataset.open);if(a){addPkg(a.dataset.add)}});
  });
}
function syncPrices(C){
  d.querySelectorAll('[data-count]').forEach(el=>{el.textContent={tests:C.TESTS.length,pkgs:C.PKGS.length}[el.dataset.count]||el.textContent});
  d.querySelectorAll('[data-pkg][data-f]').forEach(el=>{const p=C.pkg(el.dataset.pkg);if(!p)return;const {was,off}=priceInfo(p.offer_price,p.num);
    el.textContent={now:inr(p.offer_price),was:inr(was),off:off+'% OFF',save:'SAVE '+off+'%',tests:testsLabel(p),name:p.name,book:'Book — '+inr(p.offer_price)}[el.dataset.f]||el.textContent});
  d.querySelectorAll('[data-test][data-f]').forEach(el=>{const t=C.test(el.dataset.test);if(!t)return;const off=t.offer_price||0,mrp=t.mrp||off,pct=mrp>off?Math.round((1-off/mrp)*100):0;
    el.textContent={now:inr(off),was:inr(mrp),save:'SAVE '+pct+'%',book:'Book Now — '+inr(off)}[el.dataset.f]||el.textContent});
}
Cart.listeners.push(()=>{if(CAT)renderGrids(CAT)});

/* ═══ BMI → WHAT IT MEANS, WHAT TO CHECK, WHICH PACKAGE (home + BMI page) ═══ */
const TEST_RX={cbc:/blood count|blood health|cbc|hemogram/i,iron:/iron/i,b12:/b ?12/i,vitd:/vit\w*\.? ?d\b|25.?hydroxy/i,thyroid:/thyroid|tsh/i,liver:/liver|sgpt/i,kidney:/kidney|creatinine/i,
  sugar:/diab|sugar|glucose/i,hba1c:/hba1c|glycated/i,lipid:/lipid|cholesterol|heart risk/i,insulin:/insulin|homa/i,urine:/urin/i,arthritis:/arthrit/i};
const BMI_BANDS=[
  {max:18.5,label:'Underweight',col:'#0ea5e9',rec:2,alt:3,
   means:'Your BMI is below the healthy adult range. For some people that is simply their build, but a low weight is sometimes linked with anaemia or low iron, vitamin B12 or vitamin D deficiency, or an overactive thyroid.',
   tests:[['Blood count & iron','Looks for anaemia and low iron stores','i-droplet',['cbc','iron']],['Vitamin B12 & D','Common deficiencies behind tiredness and weak bones','i-leaf',['b12','vitd']],['Thyroid profile','An overactive thyroid can cause weight loss','i-gauge',['thyroid']],['Liver & kidney function','A baseline of how your organs are doing','i-scan',['liver','kidney']]]},
  {max:25,label:'Healthy weight',col:'#10b981',rec:1,alt:8,
   means:'You are in the healthy adult range — well done. A yearly baseline checkup helps you stay here and catches silent changes in sugar, cholesterol or organ function early.',
   tests:[['Blood count','Overall blood health','i-droplet',['cbc']],['Blood sugar','An early signal of diabetes risk','i-activity',['sugar']],['Lipid profile','Cholesterol and heart health','i-heart',['lipid']],['Liver & kidney function','How your organs are coping','i-scan',['liver','kidney']]]},
  {max:30,label:'Overweight',col:'#f59e0b',rec:2,alt:61,
   means:'A little above the healthy range — very common and very manageable. Extra weight is linked with higher blood sugar, cholesterol, fatty liver and low vitamin D, and sometimes with an underactive thyroid, so these are worth checking now.',
   tests:[['HbA1c & blood sugar','Spots pre-diabetes early','i-droplet',['hba1c']],['Lipid profile','Cholesterol and triglycerides','i-heart',['lipid']],['Liver function','Early signs of fatty liver','i-scan',['liver']],['Thyroid profile','An underactive thyroid can add weight','i-gauge',['thyroid']],['Vitamin D','Often low with higher body weight','i-leaf',['vitd']]]},
  {max:35,label:'Obese · class I',col:'#f97316',rec:62,alt:3,
   means:'In this range the risk of type 2 diabetes, high cholesterol and fatty liver goes up. A checkup gives you a clear starting point — and small, steady changes make a real difference.',
   tests:[['HbA1c & insulin resistance','How your body handles sugar','i-droplet',['hba1c','insulin']],['Lipid profile','Heart-risk cholesterol markers','i-heart',['lipid']],['Liver function','Fatty-liver screening','i-scan',['liver']],['Thyroid profile','Rules out a thyroid cause','i-gauge',['thyroid']],['Urine routine','Sugar or protein in urine','i-flask',['urine']]]},
  {max:Infinity,label:'Obese · class II+',col:'#ef4444',rec:3,alt:2,
   means:'At this level it is worth taking a thorough look. Higher weight is linked with diabetes, heart risk, fatty liver, kidney strain, low vitamin D and joint pain — a full panel plus a conversation with a doctor is the best next step.',
   tests:[['HbA1c & blood sugar','Diabetes screening','i-droplet',['hba1c']],['Lipid profile','Heart-risk markers','i-heart',['lipid']],['Liver & kidney function','Fatty liver and kidney strain','i-scan',['liver','kidney']],['Thyroid profile','Metabolism check','i-gauge',['thyroid']],['Vitamin D','Bone and muscle health','i-leaf',['vitd']],['Arthritis markers','Joint inflammation','i-bone',['arthritis']]]}
];
const BMI_YOUNG={label:'Check BMI-for-age',col:'#10b981',rec:25,alt:null,
  means:'Below 20, BMI is read against age-and-sex growth charts (BMI-for-age), not the adult ranges, so this number on its own can mislead. Please talk it through with your paediatrician or our doctor.',
  tests:[['Blood count & iron','Growth, energy and anaemia','i-droplet',['cbc','iron']],['Vitamin D','Bone health','i-leaf',['vitd']],['Thyroid profile','Growth and metabolism','i-gauge',['thyroid']]]};
function covers(p,keys){const hay=(p.components||[]).map(c=>c.test).join(' ');return keys.every(k=>TEST_RX[k].test(hay))}
function bmiAdvice(host,bmi,young){
  if(!host)return;
  catalog().then(C=>{
    const b=young?BMI_YOUNG:BMI_BANDS.find(x=>bmi<x.max),pos=Math.max(0,Math.min(100,(bmi-15)/25*100));
    const card=(num,tag,rec)=>{const p=C.pkg(num);if(!p)return'';const {was}=priceInfo(p.offer_price,p.num),n=b.tests.filter(t=>covers(p,t[3])).length;
      return `<article class="bmx-card${rec?' is-rec':''}"><div class="bmx-hd"><span class="bmx-tag">${tag}</span>${icB(iPkg(p),'md')}</div><b>${esc(p.name)}</b><span class="bmx-sub">${esc(testsLabel(p))} · covers ${n===b.tests.length?'all '+n:n+' of '+b.tests.length} key tests</span>
        <div class="bmx-pr"><span class="now">${inr(p.offer_price)}</span><span class="was">${inr(was)}</span></div>
        <div class="bmx-btns"><button type="button" class="v" data-act="openp" data-v="${p.num}">View details</button><button type="button" class="b" data-act="book" data-name="${esc(p.name)}">Book now</button></div></article>`};
    const sc=!window.BA?'':young?BA.box('fam-kids',{hue:'emerald',chip:'Growing well'}):BA.box(bmi<18.5?'bmi-under':bmi<25?'bmi-healthy':'bmi-over',{label:true,hue:b.col});
    host.innerHTML=`<div class="bmx" style="--bc:${b.col}">
      <div class="bmx-top${sc?' has-scene':''}">${sc?`<div class="bmx-scene">${sc}</div><div class="bmx-main">`:''}<div class="bmx-score"><small>Your BMI</small><b>${bmi.toFixed(1)}</b><span class="bmx-band">${esc(b.label)}</span></div>
        ${young?`<p class="bmx-young">${ico('i-help')}Adult ranges don't apply below 20 — a paediatric BMI-for-age chart does.</p>`:`<div class="bmx-meter" aria-hidden="true"><div class="bmx-bar"><i style="left:${pos}%"></i></div><div class="bmx-ticks"><span style="left:14%">18.5</span><span style="left:40%">25</span><span style="left:60%">30</span><span style="left:80%">35</span></div></div>`}${sc?'</div>':''}</div>
      <p class="bmx-means">${esc(b.means)}</p>
      <div class="bmx-cols"><div><h4 class="bmx-h">Worth checking</h4><ul class="bmx-tests">${b.tests.map(t=>`<li>${BI?icB(iArea(t[0]),'sm'):`<span class="i">${ico(t[2])}</span>`}<span><b>${esc(t[0])}</b><small>${esc(t[1])}</small></span></li>`).join('')}</ul></div>
        <div><h4 class="bmx-h">Suggested for you</h4><div class="bmx-pk">${card(b.rec,young?'Gentle basic checkup':'Best match',true)}${b.alt?card(b.alt,'Also consider',false):''}</div></div></div>
      <p class="bmx-note">${ico('i-shield')}Guidance only, not a diagnosis. BMI doesn't account for muscle, age or body build — please discuss your results with a doctor.</p></div>`;
    host.hidden=false;
    track('bmi_calculated',{bmi_band:young?'young_bmi_for_age':slug(b.label),age_group:young?'under_20':'adult',recommended_item:'p'+b.rec});
    if(host.getBoundingClientRect().top>innerHeight*.7)host.scrollIntoView({behavior:reduce?'auto':'smooth',block:'nearest'});
  });
}

/* ═══ CALLBACK BAR — always present, no dismiss ═══ */
(function(){
  const bar=$('cbar');if(!bar)return;const inner=bar.querySelector('.cbar-in');
  leadPrep($('cbarForm'),{consent:'call',names:{'input[type=tel]':'phone'}});
  const tpl=inner.innerHTML;
  bar.addEventListener('submit',e=>{
    const f=e.target;if(!f.closest('#cbarForm'))return;e.preventDefault();if(f._busy)return;
    const inp=f.querySelector('input[type=tel]'),fld=f.querySelector('.cbar-fld'),cs=f.querySelector('[name=consent_contact]'),v=(inp.value||'').replace(/\D/g,'');
    leadErrClear(f);fld.style.borderColor='';
    if(v.length<10){fld.style.borderColor='#ef4444';inp.focus();return}
    if(cs&&!cs.checked){leadErr(f,{error:'validation',fields:{consent_contact:'required'}});return}
    const b=f.querySelector('[type=submit]');f._busy=1;leadBusy(b,true);
    postLead(Object.assign(leadData(f),{source_form:'callback'}),f).then(r=>{
      f._busy=0;leadBusy(b,false);
      if(!r.ok){leadErr(f,r);track('form_error',{form_type:'callback',error:slug(r.error||'unknown')});return}
      inner.innerHTML=`<div class="cbar-ok">${ico('i-check')}Thank you! Our health advisor will call you within 5 minutes.</div>`;
      track('callback_request',{form_type:'callback'});
      setTimeout(()=>{inner.innerHTML=tpl},5000);
    });
  });
})();

/* ═══ LIGHTBOX (camp gallery + photo galleries) ═══ */
const LB={items:[],i:0,ret:null,
  build(){if($('clb'))return;d.body.insertAdjacentHTML('beforeend',`<div class="clb" id="clb" role="dialog" aria-modal="true" aria-label="Photo viewer" aria-hidden="true"><span class="clb-n" id="clbN"></span><figure class="clb-fig"><img id="clbImg" alt=""><figcaption class="clb-cap" id="clbCap"></figcaption></figure><button class="clb-x" type="button" aria-label="Close">${ico('i-x')}</button><button class="clb-p" type="button" aria-label="Previous photo"><svg class="ic" style="transform:rotate(180deg)"><use href="#i-arrow"/></svg></button><button class="clb-nx" type="button" aria-label="Next photo">${ico('i-arrow')}</button></div>`);
    const m=$('clb');m.addEventListener('click',e=>{if(e.target===m||e.target.classList.contains('clb-fig'))this.close()});
    m.querySelector('.clb-x').addEventListener('click',()=>this.close());m.querySelector('.clb-p').addEventListener('click',()=>this.go(-1));m.querySelector('.clb-nx').addEventListener('click',()=>this.go(1));
    m.addEventListener('keydown',e=>{if(e.key==='Tab')trap(m,e)});
    let sx=0;m.addEventListener('touchstart',e=>{sx=e.touches[0].clientX},{passive:true});m.addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>50)this.go(dx<0?1:-1)},{passive:true})},
  open(items,i){this.build();this.items=items;this.ret=d.activeElement;const m=$('clb');m.classList.add('on');m.setAttribute('aria-hidden','false');lock('lb',true);this.show(i);setTimeout(()=>m.querySelector('.clb-x').focus(),60)},
  show(i){this.i=(i+this.items.length)%this.items.length;const it=this.items[this.i],img=$('clbImg');img.classList.remove('ld');img.onload=()=>img.classList.add('ld');img.src=it.src;img.alt=it.alt||it.title||'';
    $('clbCap').innerHTML=(it.tag?`<small>${esc(it.tag)}</small>`:'')+(it.title?`<b>${esc(it.title)}</b>`:'')+(it.place?`<span>${esc(it.place)}</span>`:'');$('clbN').textContent=(this.i+1)+' / '+this.items.length;if(img.complete&&img.naturalWidth)img.classList.add('ld')},
  go(n){this.show(this.i+n)},
  close(){const m=$('clb');if(!m||!m.classList.contains('on'))return;m.classList.remove('on');m.setAttribute('aria-hidden','true');lock('lb',false);if(this.ret&&this.ret.focus)this.ret.focus({preventScroll:true})}
};
d.querySelectorAll('.gal').forEach(g=>{const figs=[...g.querySelectorAll('figure')];figs.forEach((f,i)=>{f.tabIndex=0;f.setAttribute('role','button');
  const open=()=>LB.open(figs.map(x=>{const im=x.querySelector('img');return{src:im.dataset.full||im.currentSrc||im.src,title:(x.querySelector('figcaption')||{}).textContent||im.alt,alt:im.alt}}),i);
  f.addEventListener('click',open);f.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}})})});

/* ═══ MEDICAL CAMP GALLERY — filters, reveal-more, lightbox ═══ */
d.querySelectorAll('.camp').forEach(root=>{
  const items=[...root.querySelectorAll('.camp-i')],btns=[...root.querySelectorAll('.camp-f button')],more=root.querySelector('[data-camp-more]');
  btns.forEach(b=>{const f=b.dataset.f,n=f==='all'?items.length:items.filter(i=>i.dataset.cat===f).length;const s=b.querySelector('small');if(s)s.textContent=n});
  function apply(f){items.forEach(i=>i.classList.toggle('hide',f!=='all'&&i.dataset.cat!==f));if(f!=='all')root.classList.add('all');syncMore()}
  function syncMore(){if(!more)return;const hidden=items.filter(i=>i.classList.contains('later')&&!i.classList.contains('hide')).length;more.hidden=root.classList.contains('all')||!hidden}
  btns.forEach(b=>b.addEventListener('click',()=>{btns.forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',x===b)});apply(b.dataset.f)}));
  if(more)more.addEventListener('click',()=>{root.classList.add('all');syncMore()});
  items.forEach(it=>{it.tabIndex=0;it.setAttribute('role','button');
    const open=()=>{const vis=items.filter(x=>x.offsetParent!==null);LB.open(vis.map(x=>{const im=x.querySelector('img');return{src:im.currentSrc||im.src,alt:im.alt,title:x.dataset.title,place:x.dataset.place,tag:x.dataset.tag}}),vis.indexOf(it))};
    it.addEventListener('click',open);it.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}})});
  syncMore();
});

/* ═══ KEYBOARD: Esc closes the top-most layer; arrows drive the lightbox ═══ */
addEventListener('keydown',e=>{
  const lb=$('clb');
  if(lb&&lb.classList.contains('on')){if(e.key==='Escape')LB.close();else if(e.key==='ArrowLeft')LB.go(-1);else if(e.key==='ArrowRight')LB.go(1);return}
  if(e.key!=='Escape')return;
  const pk=$('pkm');if(pk&&pk.classList.contains('on')){Pkg.close();return}
  const mo=$('modal');if(mo&&mo.classList.contains('on')){closeModal();return}
  const cd=$('cartDw');if(cd&&cd.classList.contains('on')){Cart.close();return}
  closeMenu();
});

/* ═══ REVEAL + COUNTERS + SMOOTH ANCHORS + CURSOR GLOW ═══ */
function animateCounters(scope){
  (scope||d).querySelectorAll('.ni-v[data-to]').forEach(el=>{
    if(el.dataset.done)return;el.dataset.done='1';const to=+el.dataset.to,dur=2200,start=performance.now(),lakh=to>=100000,thou=!lakh&&to>=1000;
    const fin=lakh?(to/100000).toFixed(1).replace(/\.0$/,'')+'L+':thou?to.toLocaleString('en-IN')+'+':to+'+';
    (function f(now){const p=Math.min((now-start)/dur,1),e=1-Math.pow(1-p,4);if(p>=1){el.textContent=fin;return}
      el.textContent=lakh?(e*to/100000).toFixed(1)+'L+':thou?Math.floor(e*to).toLocaleString('en-IN')+'+':Math.floor(e*to)+'+';requestAnimationFrame(f)})(start);
  });
}
window.animateCounters=animateCounters;
const io=new IntersectionObserver(es=>es.forEach(en=>{if(!en.isIntersecting)return;en.target.classList.add('v');const n=en.target.closest('.nums');if(n)animateCounters(n);io.unobserve(en.target)}),{threshold:.08,rootMargin:'0px 0px -40px 0px'});
d.querySelectorAll('.sr').forEach(el=>io.observe(el));
d.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(!a)return;const id=a.getAttribute('href');if(id==='#'||id.length<2)return;const t=d.querySelector(id);if(!t)return;e.preventDefault();t.scrollIntoView({behavior:reduce?'auto':'smooth',block:'start'});closeMenu()});
(function(){const g=$('cg');if(!g||matchMedia('(pointer:coarse)').matches)return;let raf=0;addEventListener('mousemove',e=>{if(raf)return;raf=requestAnimationFrame(()=>{g.style.left=e.clientX+'px';g.style.top=e.clientY+'px';g.classList.add('on');raf=0})},{passive:true});d.addEventListener('mouseleave',()=>g.classList.remove('on'))})();
(function(){if(matchMedia('(pointer:coarse)').matches)return;d.querySelectorAll('.tilt').forEach(c=>{c.addEventListener('mousemove',e=>{const r=c.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;c.style.transform='perspective(800px) rotateY('+x*5+'deg) rotateX('+-y*5+'deg) translateY(-6px)'},{passive:true});c.addEventListener('mouseleave',()=>{c.style.transform=''})})})();
window.togFaq=function(btn){const it=btn.closest('.faq-item'),w=it.classList.contains('on');d.querySelectorAll('.faq-item').forEach(i=>{i.classList.remove('on');const a=i.querySelector('.faq-a'),q=i.querySelector('.faq-q');if(a)a.style.maxHeight=null;if(q&&q.hasAttribute('aria-expanded'))q.setAttribute('aria-expanded','false')});if(!w){it.classList.add('on');const a=it.querySelector('.faq-a');a.style.maxHeight=a.scrollHeight+'px';if(btn.hasAttribute('aria-expanded'))btn.setAttribute('aria-expanded','true')}};

/* ═══ INNER-PAGE PHOTO COVERFLOW (.deck-wrap) ═══ */
d.querySelectorAll('.deck-wrap').forEach(root=>{
  const deck=root.querySelector('.deck');if(!deck)return;const cards=[...deck.querySelectorAll('.dcard')],dots=root.querySelector('.deck-dots');let i=0,timer;
  if(dots){dots.innerHTML=cards.map((_,k)=>`<i data-i="${k}"></i>`).join('');dots.querySelectorAll('i').forEach(x=>x.addEventListener('click',()=>{i=+x.dataset.i;render();reset()}))}
  cards.forEach((c,k)=>c.addEventListener('click',()=>{if(k!==i){i=k;render();reset()}}));
  function render(){const n=cards.length,w=root.clientWidth||900,step=Math.max(70,Math.min(230,w*.27)),depth=Math.min(280,w*.32);
    cards.forEach((c,k)=>{let o=k-i;if(o>n/2)o-=n;if(o<-n/2)o+=n;const a=Math.abs(o);c.style.transform=`translateX(${o*step}px) translateZ(${-a*depth}px) rotateY(${o*-38}deg) scale(${1-a*.12})`;c.style.opacity=a>2?0:1;c.style.zIndex=100-a;c.style.filter=a===0?'none':`brightness(${1-a*.18})`;c.style.pointerEvents=a>2?'none':'auto'});
    if(dots)dots.querySelectorAll('i').forEach((x,k)=>x.classList.toggle('on',k===i))}
  function go(n){i=(i+n+cards.length)%cards.length;render();reset()}
  function reset(){clearInterval(timer);if(!reduce)timer=setInterval(()=>go(1),4500)}
  const pv=root.querySelector('.deck-prev'),nx=root.querySelector('.deck-next');if(pv)pv.addEventListener('click',()=>go(-1));if(nx)nx.addEventListener('click',()=>go(1));
  let rz;const later=()=>{clearTimeout(rz);rz=setTimeout(render,120)};
  if('ResizeObserver'in window)new ResizeObserver(later).observe(root);else addEventListener('resize',later,{passive:true});
  if(matchMedia('(pointer:coarse)').matches){let sx=0;deck.addEventListener('touchstart',e=>{sx=e.touches[0].clientX},{passive:true});deck.addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>40)go(dx<0?1:-1)},{passive:true})}
  render();reset();
});

/* ═══ BOOT ═══ */
window.BIO={ROOT,url,inr,esc,fix,catalog,Cart,Pkg,toast,openModal,closeModal,lock,priceInfo,reportsWithin,paramCount,paramsOf,compName,testsLabel,areasOf,ico,splitName,bpk:bpkHTML,bmiAdvice,icB,icG,icIll,iPkg,iPanel,iTest,iSec,iDept,iArea};
Cart.render();
catalog().then(C=>{buildMega(C);buildMobileNav(C);fillModalOptions(C);renderGrids(C);syncPrices(C);Cart.render();d.dispatchEvent(new CustomEvent('bio:catalog',{detail:C}))}).catch(()=>{const m=$('megaCk');if(m)m.querySelector('.mx-panel')&&(m.querySelector('.mx-panel').textContent='Catalog unavailable — please refresh.')});
})();
