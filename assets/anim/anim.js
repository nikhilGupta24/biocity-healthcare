/* ═══════════════════════════════════════════════════
   BIOCITY — illustrated health scenes
   Painted 4:3 plates (WebP 480w/800w) with layered motion: slow push-in, a few px of scroll parallax, a soft glow
   breathing in the package family's colour, light sparkles and a caption chip.
   Markup: <div class="ba-box" data-ba="fam-heart" data-hue="rose"></div> — or BA.box(scene,o) / BA.pkgBox(pkg,o) from code.
   Nothing is fetched until a box nears the viewport (data-ba-eager: at once, high priority); motion runs only while
   it is on screen, and never with prefers-reduced-motion.
   ═══════════════════════════════════════════════════ */
(()=>{'use strict';
const d=document,w=window;
const BASE=(d.currentScript&&d.currentScript.src||'').replace(/anim\.js(\?.*)?$/,'')||'assets/anim/';
const RM=matchMedia('(prefers-reduced-motion: reduce)');

/* scene → [alt text, caption chip, glow focal point x/y %, default hue (icons.js HUE name, or a CSS colour)] */
const SCENES={
  'hiw-book':['A woman books a home blood test on her phone in a couple of minutes','Booked in 2 mins',[74,30],'emerald'],
  'hiw-visit':['A friendly phlebotomist arrives at the door with a sealed sample kit','Sealed, sterile kit',[62,40],'emerald'],
  'hiw-lab':['A lab scientist checks samples in an accredited laboratory','Quality-checked',[78,28],'emerald'],
  'hiw-report':['A family reads their health report on WhatsApp together','Report on WhatsApp',[72,32],'emerald'],
  'res-match':['A smiling doctor gives a thumbs-up for your recommended checkup',"Here's your match",[62,30],'emerald'],
  'book-done':['A happy family celebrates a confirmed home test booking','Booking confirmed',[55,22],'emerald'],
  'fam-fullbody':['Three generations of a family smiling together, ready for a full body checkup','Whole-family wellness',[80,22],'emerald'],
  'fam-heart':['A doctor listens to an older man\u2019s heart with a stethoscope','Keep it ticking',[45,20],'rose'],
  'fam-diabetes':['A smiling woman with a balanced Indian thali and a glucose meter','Small swaps, big difference',[55,30],'sky'],
  'fam-thyroid':['A doctor chats with a woman about her thyroid health','Find your balance',[65,20],'violet'],
  'fam-women':['Women of three generations share tea and wellness at home','Care that fits her life',[50,30],'pink'],
  'fam-men':['Two men of different ages after a morning walk, looking well','Strong, steady, checked',[50,25],'indigo'],
  'fam-couple':['A young couple talks with a friendly doctor about planning ahead','Planning together',[45,30],'pink'],
  'fam-kids':['A playful doctor high-fives a child while the parent smiles','High five, champ!',[55,20],'orange'],
  'fam-senior':['An older couple smiles with their caring daughter','For the ones who raised us',[50,30],'teal'],
  'fam-vitamins':['A woman enjoys a nourishing breakfast in the morning sun','Fuel from within',[40,35],'gold'],
  'fam-organs':['A couple cooks a fresh, healthy meal together','Liver & kidneys love this',[55,40],'brown'],
  'fam-fever':['A woman brings warm soup to a family member resting with a blanket','Rest, recover, re-check',[50,30],'red'],
  'fam-allergy':['A woman breathes easy on a walk with her dog among spring flowers','Breathe easy',[45,30],'lime'],
  'fam-cancer':['Two women share a hopeful, reassuring moment on a garden swing','Early checks, peace of mind',[50,30],'fuchsia'],
  'fam-lifestyle':['A woman and a man stretch and do yoga outdoors','Move a little, every day',[45,25],'lime'],
  'fam-corporate':['A health-camp staff member hands a sealed kit to office colleagues','Health at work',[55,35],'sky'],
  'bmi-under':['A grandmother serves a hearty home-cooked meal to a smiling young man','Nourish & build',[50,35],'sky'],
  'bmi-healthy':['A woman and a man rest on a park bench after a walk, one giving a thumbs-up','Keep it up!',[55,35],'emerald'],
  'bmi-over':['A couple walks happily home from the market with fresh fruit and vegetables','Small steps add up',[18,12],'amber'],
  'contact-team':['A friendly care team at a help desk, ready to answer your call','We\u2019re here to help',[65,35],'teal'],
  'lost-404':['A health assistant with a sealed kit studies a map at a fork in a leafy lane, a puppy beside him','A little lost?',[25,15],'teal']
};
/* icons.js resolver key (package families, then panel subjects and catalogue sections as fallbacks) → scene */
const GROUPS={
  'fam-fullbody':'fullbody comprehensive total advance platinum annual family festival lab cbc bloodgroup g6pd sec-body sec-family sec-microscope',
  'fam-heart':'heart cardiac bp stroke lipid coag sec-stethoscope',
  'fam-diabetes':'diabetes pancreas',
  'fam-thyroid':'thyroid hormone',
  'fam-women':'women pmos menopause female',
  'fam-men':'men testosterone prostate male semen',
  'fam-couple':'couple fertility pregnancy mfert sexual sec-couple',
  'fam-kids':'kids young',
  'fam-senior':'senior brain eye sec-elderly',
  'fam-vitamins':'vitamin vitd bone arthritis anemia iron hair skin',
  'fam-organs':'liver kidney gall stomach alcohol food gut ttg hepatitis electrolyte urine stool sec-kidneys',
  'fam-fever':'fever infection vector typhoid viral culture tb',
  'fam-allergy':'allergy autoimmune',
  'fam-cancer':'cancer breast',
  'fam-lifestyle':'weight gym lifestyle stress sleep smoker lung sec-running',
  'fam-corporate':'desk factory driver sec-laptop'
};
const FAMILY={};Object.keys(GROUPS).forEach(s=>GROUPS[s].split(' ').forEach(k=>FAMILY[k]=s));
const FALLBACK='fam-fullbody';

const hex=h=>{if(!h)return'';const H=w.BI&&w.BI.HUE;return H&&H[h]||h};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
/* {scene, hue, info} for anything icons.js can resolve: a package, a test, or a family key */
function forInfo(i){return i?{scene:FAMILY[i.key]||FALLBACK,hue:i.hue,info:i}:{scene:FALLBACK,hue:SCENES[FALLBACK][3],info:null}}
const forPkg=p=>forInfo(p&&w.BI?w.BI.pkg(p):null);

/* ---------- markup ---------- */
/* o: hue · label (true = scene alt, string = custom, omitted = decorative) · chip (false hides, string overrides)
   badge (icons.js info → small family badge) · eager (above the fold) · cls */
function box(scene,o){
  o=o||{};if(!SCENES[scene])scene=FALLBACK;const S=SCENES[scene],hue=hex(o.hue||S[3]);
  const alt=o.label===true?S[0]:typeof o.label==='string'?o.label:'';
  const chip=o.chip===false?'':typeof o.chip==='string'?o.chip:S[1];
  const badge=o.badge&&w.BI?`<span class="ba-badge" aria-hidden="true">${w.BI.badge(o.badge,'sm')}</span>`:'';
  return `<div class="ba-box${o.cls?' '+o.cls:''}" data-ba="${scene}"${hue?` style="--fam:${esc(hue)}"`:''}${alt?` data-ba-alt="${esc(alt)}"`:''}${chip!==S[1]?` data-ba-chip="${esc(chip)}"`:''}${o.eager?' data-ba-eager':''}>${badge}</div>`;
}
function pkgBox(p,o){const r=forPkg(p);return box(r.scene,Object.assign({hue:r.hue,badge:r.info},o))}

/* ---------- lifecycle: build near the viewport, play while visible ---------- */
const P=[[14,64,0],[30,22,1.3],[80,58,.6],[88,26,2.1],[56,80,2.8]];
function build(box){
  if(box._b)return;box._b=1;
  const s=box.dataset.ba,S=SCENES[s];if(!S)return;
  const motion=box._motion=!RM.matches,eager=box.hasAttribute('data-ba-eager');
  box.classList.toggle('ba-arm',motion);
  const chip=box.dataset.baChip!==undefined?box.dataset.baChip:S[1],alt=box.dataset.baAlt||'';
  const wd=Math.ceil(box.getBoundingClientRect().width)||480,u=BASE+'illus/'+s;
  const il=d.createElement('div');il.className='il';
  il.innerHTML=`<div class="il-bg"><img src="${u}-800.webp" srcset="${u}-480.webp 480w, ${u}-800.webp 800w" sizes="${wd}px" width="800" height="600" alt="${esc(alt)}" decoding="async" loading="${eager?'eager':'lazy'}" fetchpriority="${eager?'high':'low'}"></div>`
    +`<div class="il-glow" style="left:${S[2][0]}%;top:${S[2][1]}%"></div>`+P.map(p=>`<span class="il-p" style="left:${p[0]}%;top:${p[1]}%;--d:${p[2]}s"></span>`).join('')
    +(chip?`<span class="ba-chip">${esc(chip)}</span>`:'');
  box.insertBefore(il,box.firstChild);
  const img=il.querySelector('img');
  const ready=()=>{box.classList.add('ba-ready');if(box._vis)play(box)};
  img.complete&&img.naturalWidth?ready():(img.addEventListener('load',()=>(img.decode?img.decode().catch(()=>{}):Promise.resolve()).then(ready),{once:true}),img.addEventListener('error',()=>box.classList.add('ba-ready','ba-fail'),{once:true}));
}
function play(b){if(!b._motion||!b.classList.contains('ba-ready'))return;b.classList.add('ba-play','ba-live');px.add(b);tick()}
function pause(b){b.classList.remove('ba-live');px.delete(b)}
const near=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;near.unobserve(e.target);
  const g=e.target.closest('[data-ba-group]');(g?g.querySelectorAll('.ba-box[data-ba]'):[e.target]).forEach(x=>{near.unobserve(x);build(x)})}),{rootMargin:'320px 0px'});
const seen=new IntersectionObserver(es=>es.forEach(e=>{const b=e.target;b._vis=e.isIntersecting;e.isIntersecting?play(b):pause(b)}),{threshold:.2});

/* scroll parallax: at most 8px of counter-movement for plates on screen, written once per frame */
const px=new Set();let raf=0;
function tick(){if(raf)return;raf=requestAnimationFrame(()=>{raf=0;const vh=innerHeight;px.forEach(b=>{if(!b.isConnected){px.delete(b);return}
  const r=b.getBoundingClientRect(),k=Math.max(-1,Math.min(1,(r.top+r.height/2-vh/2)/vh));b.style.setProperty('--py',(k*-8).toFixed(1)+'px')})})}
addEventListener('scroll',()=>{if(px.size)tick()},{passive:true});

const boxes=new Set();
function scan(root){
  (root||d).querySelectorAll('.ba-box[data-ba]:not([data-ba-o])').forEach(b=>{
    if(!SCENES[b.dataset.ba])return;b.setAttribute('data-ba-o','');boxes.add(b);
    if(b.hasAttribute('data-ba-label')&&!b.dataset.baAlt)b.dataset.baAlt=SCENES[b.dataset.ba][0];
    if(!b.dataset.baAlt)b.setAttribute('aria-hidden','true');
    if(b.hasAttribute('data-ba-eager'))build(b);else near.observe(b);
    seen.observe(b);
  });
}
{let q=0;new MutationObserver(ms=>{if(q)return;for(const m of ms)if(m.addedNodes.length){q=requestAnimationFrame(()=>{q=0;scan();
  for(const b of boxes)if(!b.isConnected){boxes.delete(b);px.delete(b);near.unobserve(b);seen.unobserve(b)}});break}}).observe(d.body||d.documentElement,{childList:true,subtree:true})}
RM.addEventListener&&RM.addEventListener('change',()=>boxes.forEach(b=>{b._motion=!RM.matches;b.classList.toggle('ba-arm',b._motion);b._motion&&b._vis?play(b):pause(b)}));

/* static placements resolve scene + hue + badge through icons.js:
   <div class="ba-box" data-ba-family="diabetes"> (package family key) or data-ba-subject="Lipid Profile" (test name) */
function statics(){
  d.querySelectorAll('.ba-box:is([data-ba-family],[data-ba-subject]):not([data-ba])').forEach(b=>{
    if(!w.BI)return;const fk=b.dataset.baFamily,i=fk?w.BI.family(fk):w.BI.subject(b.dataset.baSubject)||w.BI.family('fullbody');
    const r=forInfo(i),tmp=d.createElement('div');
    tmp.innerHTML=box(r.scene,{hue:r.hue,badge:r.info,label:b.dataset.baAlt||true,eager:b.hasAttribute('data-ba-eager'),cls:b.className.replace(/\bba-box\b/,'').trim()});
    b.replaceWith(tmp.firstChild);
  });
}
/* how-it-works strip: on narrow screens the panels scroll-snap and dots follow the panel in view */
function strip(){
  d.querySelectorAll('.ba-strip').forEach(f=>{if(f._s)return;f._s=1;const steps=[...f.children].filter(x=>x.matches('.flow-step,.ba-step'));if(!steps.length)return;
    const dots=d.createElement('div');dots.className='ba-dots';dots.setAttribute('aria-hidden','true');dots.innerHTML=steps.map((_,i)=>`<i${i?'':' class="on"'}></i>`).join('');f.after(dots);
    let r=0;f.addEventListener('scroll',()=>{if(r)return;r=requestAnimationFrame(()=>{r=0;const x=f.scrollLeft,max=f.scrollWidth-f.clientWidth;
      const i=x>=max-4?steps.length-1:Math.min(steps.length-1,Math.round(x/(steps[1]?steps[1].offsetLeft-steps[0].offsetLeft:1)));
      dots.querySelectorAll('i').forEach((el,k)=>el.classList.toggle('on',k===i))})},{passive:true});
  });
}
function init(){statics();scan();strip()}
d.readyState==='loading'?d.addEventListener('DOMContentLoaded',init):init();

w.BA={box,pkgBox,forPkg,forInfo,scan,SCENES,FAMILY};
})();
