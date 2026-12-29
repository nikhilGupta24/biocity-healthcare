/* ═══ BIOCITY mobile — Tests tab (pages/catalog.html on ≤820px without ?pkg / ?test)
   segmented Checkups | Lab tests · topic / department chips · in-tab search · filter + sort sheet ·
   incremental (lazy) list rendering · URL-synced state · items open the detail sheet ═══ */
(function(){
'use strict';
const MA=window.MA,B=window.BIO,{d,$,$$,esc,inr,track,IC,si,mi}=MA;
const de=d.documentElement;
if(!de.classList.contains('ma-tests'))return;
const host=$('#maCatApp'),root=$('#maCat');if(!host||!root)return;
root.hidden=false;

const TOPICS=[['fullbody','Full body'],['heart','Heart'],['diabetes','Diabetes'],['thyroid','Thyroid'],['women','Women'],['men','Men'],['kids','Kids'],['senior','Seniors'],['vitamins','Vitamins'],['organs','Liver & kidney'],['fever','Fever'],['allergy','Allergy'],['cancer','Cancer'],['lifestyle','Lifestyle'],['couple','Couples'],['corporate','Corporate']];
const PRICES=[['u1000','Under ₹1,000',0,999],['1to25','₹1,000 – 2,500',1000,2500],['25to5','₹2,500 – 5,000',2501,5000],['o5000','Above ₹5,000',5001,1e9]];
const SORTS=[['pop','Popular'],['low','Price: low to high'],['high','Price: high to low'],['az','Name: A to Z']];
const POP=[1,2,10,18,31,34,39,28,23,43];
const qp=new URLSearchParams(location.search);
const S={seg:qp.get('tab')==='lab'||qp.get('dept')?'lab':'chk',topic:(qp.get('topic')||'').replace(/^fam-/,''),dept:qp.get('dept')||'',q:qp.get('q')||'',sort:qp.get('sort')||'pop',secs:new Set(qp.get('section')?[+qp.get('section')]:[]),price:qp.get('price')||'',fast:qp.get('fast')||''};
let C=null,list=[],shown=0;const PAGE=24;

host.innerHTML=`<div class="ma-cat-hd" style="padding-top:12px"><label class="ma-cat-q">${mi('search')}<input type="search" id="maCatQ" placeholder="Search checkups, tests, parameters" autocomplete="off" enterkeyhint="search" aria-label="Search the catalog"></label></div>
<div class="ma-sent" id="maCatSent"></div>
<div class="ma-cat-tools" id="maCatTools">
  <div class="ma-cat-row"><div class="ma-seg" role="tablist" aria-label="Catalog type"><i></i><button type="button" role="tab" data-seg="chk" aria-selected="false">${si('shield')}Checkups</button><button type="button" role="tab" data-seg="lab" aria-selected="false">${si('flask')}Lab tests</button></div>
  <button class="ma-fbtn" type="button" id="maCatF" aria-label="Filter and sort" aria-haspopup="dialog">${IC.filter}</button></div>
  <div class="ma-cat-chips" id="maCatChips" role="tablist" aria-label="Categories"></div>
</div>
<div class="ma-cat-meta" id="maCatMeta" aria-live="polite"></div>
<div class="ma-cat-list" id="maCatList" role="list"></div>
<div class="ma-more" id="maCatMore" hidden><button type="button">Show more</button></div>
<div class="ma-sent" id="maCatEnd"></div>`;
const q=$('#maCatQ'),tools=$('#maCatTools'),chips=$('#maCatChips'),listEl=$('#maCatList'),meta=$('#maCatMeta'),fbtn=$('#maCatF'),seg=$('.ma-seg',tools);
q.value=S.q;
listEl.innerHTML=Array.from({length:6},()=>'<div class="ma-item ma-sk" style="height:112px;border-color:transparent"></div>').join('');

const famOf=p=>window.BA?(B.iPkg&&window.BI?BA.forPkg(p).scene:'fam-fullbody').replace('fam-',''):'fullbody';
const famOfT=t=>window.BA&&window.BI?BA.forInfo(B.iTest(t)).scene.replace('fam-',''):'';
const thumb=k=>`${MA.ROOT}assets/mobile/story/fam-${['fullbody','heart','diabetes','thyroid','women','men','kids','senior','vitamins','organs','fever','allergy','cancer','lifestyle'].includes(k)?k:'fullbody'}.webp`;

function syncURL(){const u=new URLSearchParams();if(S.seg==='lab')u.set('tab','lab');if(S.topic)u.set('topic','fam-'+S.topic);if(S.dept)u.set('dept',S.dept);if(S.q)u.set('q',S.q);if(S.sort!=='pop')u.set('sort',S.sort);
  if(S.secs.size===1)u.set('section',[...S.secs][0]);if(S.price)u.set('price',S.price);if(S.fast)u.set('fast',S.fast);
  const s=u.toString();history.replaceState(history.state,'',location.pathname+(s?'?'+s:''))}
function nFilters(){return (S.secs.size?1:0)+(S.price?1:0)+(S.fast?1:0)+(S.sort!=='pop'?1:0)}

function renderChips(){
  if(S.seg==='chk'){const have=new Set(C.PKGS.map(famOf));
    chips.innerHTML=`<button class="ma-chip all" type="button" role="tab" data-topic="" aria-selected="${!S.topic}">All</button>`+TOPICS.filter(t=>have.has(t[0])).map(([k,l])=>`<button class="ma-chip" type="button" role="tab" data-topic="${k}" aria-selected="${S.topic===k}"><img src="${thumb(k)}" alt="" width="24" height="24" loading="lazy">${esc(l)}</button>`).join('');
  }else{
    chips.innerHTML=`<button class="ma-chip all" type="button" role="tab" data-dept="" aria-selected="${!S.dept}">All tests</button>`+C.DEPTS.map(x=>`<button class="ma-chip all" type="button" role="tab" data-dept="${esc(x.name)}" aria-selected="${S.dept===x.name}">${esc(x.name.replace('Immunology and Serology','Immunology'))}</button>`).join('');
  }
  const on=$('[aria-selected="true"]',chips);if(on)chips.scrollLeft=Math.max(0,on.offsetLeft-16);
}
function compute(){
  const words=S.q.toLowerCase().split(/\s+/).filter(Boolean),hit=x=>words.every(w=>x._hay.includes(w));
  const pr=PRICES.find(p=>p[0]===S.price);
  if(S.seg==='chk'){
    list=C.PKGS.filter(p=>(!S.topic||famOf(p)===S.topic)&&(!S.secs.size||S.secs.has(+p.section_id))&&(!pr||p.offer_price>=pr[2]&&p.offer_price<=pr[3])&&(!words.length||hit(p)));
    if(S.sort==='pop'){const r=p=>{const i=POP.indexOf(+p.num);return i<0?99+C.PKGS.indexOf(p):i};list.sort((a,b)=>r(a)-r(b))}
  }else{
    list=C.TESTS.filter(t=>(!S.dept||t.department===S.dept)&&(!S.fast||(S.fast==='yes')===/yes/i.test(t.fasting||''))&&(!pr||t.offer_price>=pr[2]&&t.offer_price<=pr[3])&&(!words.length||hit(t)));
  }
  const nm=x=>B.fix(x.name).toLowerCase();
  if(S.sort==='low')list.sort((a,b)=>a.offer_price-b.offer_price);else if(S.sort==='high')list.sort((a,b)=>b.offer_price-a.offer_price);else if(S.sort==='az')list.sort((a,b)=>nm(a)<nm(b)?-1:1);
}
function pkgItem(p,i){const {was,off}=B.priceInfo(p.offer_price,p.num),k=famOf(p);
  return `<div class="ma-item" role="listitem" tabindex="0" data-open-p="${p.num}" style="animation-delay:${Math.min(i%PAGE,8)*25}ms"><span class="ma-item-ic"><img src="${thumb(k)}" alt="" width="54" height="54" loading="lazy" decoding="async"></span>
  <div class="ma-item-tx"><b>${esc(p.name)}</b><small><span>${si('flask')}${esc(B.testsLabel(p))}</span><span>${si('clock')}${esc(B.reportsWithin(p.offer_price))}</span><span>${esc(p.section_short)}</span></small>
  <div class="ma-item-ft"><span class="ma-pr"><b>${inr(p.offer_price)}</b><s>${inr(was)}</s>${off?`<i>${off}% OFF</i>`:''}</span><button class="ma-add" type="button" data-k="p${p.num}" data-n="${esc(p.name)}"></button></div></div></div>`}
function testItem(t,i){const name=B.fix(t.name),mrp=t.mrp||t.offer_price,off=mrp>t.offer_price?Math.round((1-t.offer_price/mrp)*100):0,fast=/yes/i.test(t.fasting||'');
  return `<div class="ma-item" role="listitem" tabindex="0" data-open-t="${esc(t.code||t.name)}" style="animation-delay:${Math.min(i%PAGE,8)*25}ms"><span class="ma-item-ic">${B.icB(B.iTest(t),'md')}</span>
  <div class="ma-item-tx"><b>${esc(name)}</b><small><span>${si('flask')}${esc((t.sample||'Blood').split('(')[0].trim())}</span><span>${si('clock')}${esc(t.tat||'24 hrs')}</span>${fast?'<span>Fasting</span>':''}</small>
  <div class="ma-item-ft"><span class="ma-pr"><b>${inr(t.offer_price)}</b>${off?`<s>${inr(mrp)}</s><i>${off}% OFF</i>`:''}</span><button class="ma-add" type="button" data-k="t${esc(t.code||t.name)}" data-n="${esc(name)}"></button></div></div></div>`}
function more(){const next=list.slice(shown,shown+PAGE);listEl.insertAdjacentHTML('beforeend',next.map((x,i)=>S.seg==='chk'?pkgItem(x,shown+i):testItem(x,shown+i)).join(''));shown+=next.length;$('#maCatMore').hidden=shown>=list.length;MA.syncAdds(listEl)}
function render(scrollTop){
  compute();shown=0;listEl.innerHTML='';
  const label=S.seg==='chk'?'checkup':'lab test',tp=TOPICS.find(t=>t[0]===S.topic);
  meta.innerHTML=`<span><b>${list.length}</b> ${label}${list.length===1?'':'s'}${S.seg==='chk'&&tp?' · '+esc(tp[1]):''}${S.seg==='lab'&&S.dept?' · '+esc(S.dept):''}</span><span>${esc(SORTS.find(s=>s[0]===S.sort)[1])}</span>`;
  if(!list.length){listEl.innerHTML=`<div class="ma-empty"><b>No matches</b>Try another word or clear filters.<div class="ma-chiprow" style="justify-content:center;margin-top:14px"><button class="ma-chip" type="button" data-reset>Clear filters</button><button class="ma-chip" type="button" data-ma="contact" data-src="tests_empty">Ask an expert</button></div></div>`;$('#maCatMore').hidden=true}
  else more();
  const n=nFilters();fbtn.innerHTML=IC.filter+(n?`<b>${n}</b>`:'');
  syncURL();
  if(scrollTop){const y=root.getBoundingClientRect().top+scrollY+($('.ma-cat-hd',root).offsetHeight||0);if(scrollY>y)scrollTo({top:y,behavior:'auto'})}
}
function setSeg(s,silent){S.seg=s;$$('button',seg).forEach(b=>b.setAttribute('aria-selected',b.dataset.seg===s));MA.segInd(seg);if(!silent){S.topic='';S.dept='';S.secs.clear();S.fast='';track('tests_segment',{segment:s})}}

/* events */
seg.addEventListener('click',e=>{const b=e.target.closest('[data-seg]');if(!b||b.dataset.seg===S.seg)return;MA.buzz(5);setSeg(b.dataset.seg);renderChips();render(true)});
chips.addEventListener('click',e=>{const c=e.target.closest('.ma-chip');if(!c)return;MA.buzz(5);
  if(S.seg==='chk'){S.topic=c.dataset.topic;track('tests_filter',{type:'topic',value:S.topic||'all'})}else{S.dept=c.dataset.dept;track('tests_filter',{type:'department',value:S.dept||'all'})}
  $$('.ma-chip',chips).forEach(x=>x.setAttribute('aria-selected',x===c));const l=c.offsetLeft-(chips.clientWidth-c.offsetWidth)/2;chips.scrollTo({left:Math.max(0,l),behavior:'smooth'});render(true)});
let qt;q.addEventListener('input',()=>{clearTimeout(qt);qt=setTimeout(()=>{S.q=q.value.trim();render(false);if(S.q.length>2)track('search',{search_term:S.q.slice(0,40),source:'tests_tab',results:list.length})},140)});
q.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();q.blur()}});
listEl.addEventListener('click',e=>{if(e.target.closest('[data-reset]')){S.q='';q.value='';S.topic='';S.dept='';S.secs.clear();S.price='';S.fast='';S.sort='pop';renderChips();render(true);return}
  const it=e.target.closest('[data-open-p],[data-open-t]');if(!it||e.target.closest('.ma-add'))return;it.dataset.openP?B.Pkg.open(it.dataset.openP):B.Pkg.openTest(it.dataset.openT);track('card_open',{list:'tests_tab',segment:S.seg})});
listEl.addEventListener('keydown',e=>{if(e.key!=='Enter')return;const it=e.target.closest('[data-open-p],[data-open-t]');if(it&&e.target===it){it.click()}});
$('#maCatMore button').addEventListener('click',more);
new IntersectionObserver(es=>{if(es[0].isIntersecting&&C&&shown<list.length)more()},{rootMargin:'600px 0px'}).observe($('#maCatEnd'));
new IntersectionObserver(es=>tools.classList.toggle('stuck',!es[0].isIntersecting&&es[0].boundingClientRect.top<0),{rootMargin:'-60px 0px 0px 0px'}).observe($('#maCatSent'));

/* filter + sort sheet */
fbtn.addEventListener('click',()=>{
  const chk=S.seg==='chk',ch=(attr,v,l,on)=>`<button class="ma-chip" type="button" ${attr}="${esc(v)}" aria-pressed="${on}">${esc(l)}</button>`;
  const body=`<div class="ma-fgrp"><h3>Sort by</h3><div class="ma-chiprow">${SORTS.map(s=>ch('data-sort',s[0],s[1],S.sort===s[0])).join('')}</div></div>
    ${chk?`<div class="ma-fgrp"><h3>Category</h3><div class="ma-chiprow">${C.SECTIONS.map(s=>ch('data-sec',s.id,s.short,S.secs.has(+s.id))).join('')}</div></div>`
      :`<div class="ma-fgrp"><h3>Preparation</h3><div class="ma-chiprow">${ch('data-fast','','Any',!S.fast)}${ch('data-fast','no','No fasting',S.fast==='no')}${ch('data-fast','yes','Fasting needed',S.fast==='yes')}</div></div>`}
    <div class="ma-fgrp"><h3>Price</h3><div class="ma-chiprow">${ch('data-price','','Any price',!S.price)}${PRICES.map(p=>ch('data-price',p[0],p[1],S.price===p[0])).join('')}</div></div>`;
  const T={sort:S.sort,secs:new Set(S.secs),price:S.price,fast:S.fast};
  MA.sheet({key:'tests_filter',title:'Filter &amp; sort',sub:chk?'Health checkups':'Lab tests',body,
    foot:`<button class="ma-cbtn lite" type="button" data-clear>Reset</button><button class="ma-cbtn" type="button" data-apply>Show results</button>`,
    onOpen(sh){const el=sh.el,count=()=>{const keep={...S,secs:S.secs};Object.assign(S,{sort:T.sort,secs:T.secs,price:T.price,fast:T.fast});compute();const n=list.length;Object.assign(S,keep);$('[data-apply]',el).textContent=`Show ${n} result${n===1?'':'s'}`};
      el.addEventListener('click',e=>{const b=e.target.closest('.ma-chip');
        if(b){if('sort'in b.dataset){T.sort=b.dataset.sort;$$('[data-sort]',el).forEach(x=>x.setAttribute('aria-pressed',x===b))}
          else if('sec'in b.dataset){const v=+b.dataset.sec;T.secs.has(v)?T.secs.delete(v):T.secs.add(v);b.setAttribute('aria-pressed',T.secs.has(v))}
          else if('price'in b.dataset){T.price=b.dataset.price;$$('[data-price]',el).forEach(x=>x.setAttribute('aria-pressed',x===b))}
          else if('fast'in b.dataset){T.fast=b.dataset.fast;$$('[data-fast]',el).forEach(x=>x.setAttribute('aria-pressed',x===b))}
          MA.buzz(4);count();return}
        if(e.target.closest('[data-clear]')){T.sort='pop';T.secs=new Set();T.price='';T.fast='';$$('.ma-chip',el).forEach(x=>x.setAttribute('aria-pressed',x.dataset.sort==='pop'||x.dataset.price===''||x.dataset.fast===''));count();return}
        if(e.target.closest('[data-apply]')){Object.assign(S,T);track('tests_filter',{type:'sheet',sort:S.sort,sections:S.secs.size,price:S.price||'any',fasting:S.fast||'any'});render(true);sh.close()}});
      count()}});
});

MA.cat().then(c=>{C=c;setSeg(S.seg,true);renderChips();render(false);requestAnimationFrame(()=>{MA.segInd(seg);MA.restore()})}).catch(()=>{listEl.innerHTML='<div class="ma-empty"><b>Catalog unavailable</b>Please refresh the page.</div>'});
addEventListener('resize',()=>MA.segInd(seg),{passive:true});
})();
