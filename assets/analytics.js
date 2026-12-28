/* ═══ BIOCITY — analytics (every page, after analytics-config.js, before site.js)
   Microsoft Clarity + GA4 loaded after first paint · bioTrack(name, params) for site.js hooks ·
   delegated click / input / scroll instrumentation · Clarity masking · opt-out control (privacy page).
   Only catalog ids, names and fixed categories are ever sent — never form contents, names, phone numbers,
   emails, cities or free-text searches. Event dictionary: docs/ANALYTICS.md ═══ */
(function(){
'use strict';
const C=window.BIO_ANALYTICS||{active:false,reason:'no_config'},d=document,w=window;
const ON=!!C.active,DBG=!!C.debugOn,GA=ON&&/^G-[A-Z0-9]+$/i.test(C.ga4Id||''),CL=ON&&!!C.clarityId;
const say=(...a)=>{if(DBG)console.debug('[bio-analytics]',...a)};
const clip=(s,n)=>String(s==null?'':s).slice(0,n||100);
const file=(location.pathname.split('/').pop()||'').replace(/\.html?$/i,'')||'index';
const PAGE=(f=>f==='index'?'home':/^test-/.test(f)?'test':/^blog/.test(f)?'blog':f==='catalog'?'catalog'
  :/^(full-body-checkup|preventive-health-checkup|offers|condition-)/.test(f)?'package'
  :/^(about-us|certifications|awards|media-coverage|social-activities)$/.test(f)?'about':f==='contact'?'contact'
  :/^city-/.test(f)?'city':f==='bmi-calculator'?'tool':/^(privacy|terms|refund)$/.test(f)?'legal':C.variant==='demo'?'demo':'other')(file);

/* ---------- privacy guards: query keys / values that could carry personal data never reach GA ---------- */
const PII_KEY=/^(name|full_?name|first_?name|last_?name|phone|mobile|tel|whatsapp|email|e-?mail|city|address|pin(code)?|otp|dob|age|website)$/i;
const PII_VAL=/[^\s@]+@[^\s@]+\.[a-z]{2,}|^\+?\d[\d\s-]{8,}$/i;
function cleanUrl(){
  try{const u=new URL(location.href);[...u.searchParams.keys()].forEach(k=>{if(PII_KEY.test(k)||PII_VAL.test(u.searchParams.get(k)||'')||k==='analytics')u.searchParams.delete(k)});u.hash='';return u.toString()}
  catch(e){return location.href.split(/[?#]/)[0]}
}
function scrub(p){
  Object.keys(p).forEach(k=>{const v=p[k];
    if(v==null||v===''||PII_KEY.test(k))delete p[k];
    else if(typeof v==='string'){if(PII_VAL.test(v))delete p[k];else p[k]=clip(v)}
    else if(typeof v!=='number'&&typeof v!=='boolean'&&k!=='items')delete p[k];
  });
  return p;
}

/* ---------- vendors: queue stubs now, fetch the scripts once the page has painted and gone idle ---------- */
function inject(src){const s=d.createElement('script');s.async=true;s.src=src;s.onerror=()=>say('failed to load',src);(d.head||d.documentElement).appendChild(s)}
function afterPaint(fn){
  let done=false;const go=()=>{if(done)return;done=true;'requestIdleCallback'in w?requestIdleCallback(fn,{timeout:3000}):setTimeout(fn,1200)};
  if(d.readyState==='complete')go();else{addEventListener('load',go,{once:true});setTimeout(go,5000)}
}
if(GA){
  w.dataLayer=w.dataLayer||[];
  w.gtag=function(){w.dataLayer.push(arguments)};
  gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'granted'});
  gtag('js',new Date());
  gtag('set',{site_variant:C.variant,page_type:PAGE});
  gtag('set','user_properties',{site_variant:C.variant});
  const cfg={send_page_view:true,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:cleanUrl(),site_variant:C.variant,page_type:PAGE};
  if(DBG)cfg.debug_mode=true;
  gtag('config',C.ga4Id,cfg);
}
if(CL){
  w.clarity=w.clarity||function(){(w.clarity.q=w.clarity.q||[]).push(arguments)};
  clarity('consentv2',{ad_Storage:'denied',analytics_Storage:'granted'});
  clarity('set','site_variant',C.variant);clarity('set','page_type',PAGE);
}
if(GA||CL)afterPaint(()=>{
  if(CL)inject('https://www.clarity.ms/tag/'+encodeURIComponent(C.clarityId));
  if(GA)inject('https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(C.ga4Id));
  say('vendors requested',{clarity:CL,ga4:GA});
});
say(ON?'active':'inactive ('+C.reason+')',{variant:C.variant,page_type:PAGE,clarity:CL,ga4:GA});

/* ---------- catalog items (GA4 ecommerce shape) from catalog objects, cart items or "p12" / "t4508" keys ---------- */
function resolve(k){const K=w.CATALOG;k=String(k||'');if(!K||k.length<2)return null;return k[0]==='p'?K.pkg(k.slice(1)):k[0]==='t'?K.test(k.slice(1)):null}
function toItem(x){
  if(x==null)return null;
  if(typeof x!=='object'){const k=clip(x,40);x=resolve(k);if(!x)return k.length>1?{item_id:k}:null}
  else if(x.key&&!x.item_id)x=resolve(x.key)||x;
  if(x.item_id)return x;
  const B=w.BIO;
  if(x.num!=null)return{item_id:'p'+x.num,item_name:clip(x.name),item_category:clip(x.section_title||'Package'),item_variant:'package',item_brand:'Biocity',price:+x.offer_price||0,quantity:1};
  if(x.code||x.department)return{item_id:'t'+clip(x.code||x.name,40),item_name:clip(B&&B.splitName?B.splitName(x)[0]:x.name),item_category:clip(x.department||'Lab test'),item_variant:'test',item_brand:'Biocity',price:+x.offer_price||0,quantity:1};
  if(x.key)return{item_id:clip(x.key,40),item_name:clip(x.name),item_variant:x.type||'',price:+x.price||0,quantity:1};
  return null;
}

/* ---------- where on the page an interaction happened (static ids / landmarks only) ---------- */
const ZONES=[['#megaCk','mega_menu'],['#mmenu','mobile_menu'],['#nav','header'],['#pkm','package_popup'],['#cartDw','cart'],['#modal','booking_modal'],
  ['#cbar','callback_bar'],['#mbar','mobile_bar'],['.wa','floating_whatsapp'],['.lead-err','form_error'],['footer','footer'],['#recRes,#recommender','find_my_test'],
  ['.bmx-host,.bmx','bmi_result'],['#osearch,#osDrop','home_search'],['.cx-search','catalog_search'],['.cx-detail','catalog_detail']];
function where(el){
  if(!el||!el.closest)return'page';
  for(const z of ZONES)if(el.closest(z[0]))return z[1];
  const s=el.closest('section,article,main');
  if(s){if(s.id)return clip(s.id,40);const c=String(s.className||'').split(/\s+/).find(c=>c&&!/^(sr|sr-.*|sec|w|v|on|ctr)$/.test(c));if(c)return clip(c,40)}
  return'page';
}
let lastClick=null;
d.addEventListener('click',e=>{lastClick={src:where(e.target),t:Date.now()}},true);

/* ---------- bioTrack(name, params) ---------- */
const GA_NAME={package_view:'view_item',test_view:'view_item',package_detail_view:'view_item',test_detail_view:'view_item'};
const VALUE_EV=new Set(['package_view','test_view','package_detail_view','test_detail_view','add_to_cart','remove_from_cart','view_cart','begin_checkout','generate_lead']);
const SOURCE_EV=new Set(['add_to_cart','remove_from_cart','package_view','test_view','begin_checkout','view_cart']);
const CLARITY_TAG={package_view:'item_id',test_view:'item_id',package_detail_view:'item_id',test_detail_view:'item_id',add_to_cart:'item_id',book_now_click:'source',
  search:'search_term',form_start:'form_type',generate_lead:'form_type',bmi_calculated:'bmi_band',find_my_test_complete:'recommended_item',blog_read:'article',
  mega_menu_category:'category',faq_open:'question_id',call_click:'location',whatsapp_click:'location'};
const UPGRADE=new Set(['begin_checkout','generate_lead','callback_request','newsletter_signup']);
const THROTTLE={mega_menu_open:15000};
const lastSent={},log=[];
function track(name,params){
  name=clip(name,40);const p=Object.assign({},params||{});
  if(THROTTLE[name]){const k=name+'|'+(p.menu||'');if(Date.now()-(lastSent[k]||0)<THROTTLE[name])return;lastSent[k]=Date.now()}
  if(p.items!=null){
    p.items=[].concat(p.items).map(toItem).filter(Boolean).slice(0,25);
    if(!p.items.length)delete p.items;
    else{if(!p.item_id&&p.items.length===1)p.item_id=p.items[0].item_id;
      if(VALUE_EV.has(name)){if(p.value==null)p.value=Math.round(p.items.reduce((a,i)=>a+(+i.price||0)*(i.quantity||1),0));p.currency='INR'}}
  }
  if(p.source==null&&SOURCE_EV.has(name)&&lastClick&&Date.now()-lastClick.t<1000)p.source=lastClick.src;
  scrub(p);
  const ga=GA_NAME[name]||name;
  if(DBG){log.push({name,ga,params:p});if(log.length>300)log.shift();console.debug('[bio-analytics] event',name+(ga!==name?' → '+ga:'')+(ON?'':' (not sent: '+C.reason+')'),JSON.stringify(p))}
  if(!ON)return;
  if(GA&&w.gtag){const g=Object.assign({},p);if(ga!==name)g.bio_event=name;if(g.items)delete g.item_id;gtag('event',ga,g)}
  if(CL&&w.clarity){clarity('event',name);const k=CLARITY_TAG[name];if(k&&p[k]!=null)clarity('set',name,clip(p[k]));if(UPGRADE.has(name))clarity('upgrade',name)}
}
const timers={};
track.later=(key,ms,name,params)=>{clearTimeout(timers[key]);timers[key]=setTimeout(()=>track(name,params),ms)};
track.where=where;track.item=toItem;track.page=PAGE;track.variant=C.variant;track.active=ON;
if(DBG)track.log=log;
w.bioTrack=track;

/* ---------- Clarity masking safety net: every field, form, cart and result panel (static markup also carries the attribute) ---------- */
const MASK='form,input,textarea,select,[contenteditable],#cartDw,#modPkgInfo,.bmx-host,#recRes';
function mask(root){
  if(!root||root.nodeType!==1&&root!==d)return;
  if(root.matches&&root.matches(MASK)&&!root.hasAttribute('data-clarity-mask'))root.setAttribute('data-clarity-mask','true');
  root.querySelectorAll(MASK).forEach(el=>{if(!el.hasAttribute('data-clarity-mask'))el.setAttribute('data-clarity-mask','true')});
}
mask(d);
d.addEventListener('DOMContentLoaded',()=>{mask(d);if(CL&&'MutationObserver'in w)new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(mask))).observe(d.body,{childList:true,subtree:true})});

/* ---------- item ids from catalog-driven markup ---------- */
function idOf(el){
  const a=el.dataset||{};
  if(a.open)return'p'+a.open;
  if(a.act==='openp'&&a.v)return'p'+a.v;
  if(a.act==='opent'&&a.v)return't'+a.v;
  if(a.t&&a.id)return a.t+a.id;
  if(a.num)return'p'+a.num;
  const h=el.getAttribute('href')||'',oc=el.getAttribute('onclick')||'';let m;
  if((m=h.match(/[?&]pkg=(\d+)/)))return'p'+m[1];
  if((m=h.match(/[?&]test=([^&#]+)/)))return't'+decodeURIComponent(m[1]);
  if((m=oc.match(/Pkg\.open\((\d+)\)/)))return'p'+m[1];
  if((m=oc.match(/Pkg\.openTest\(['"]([^'"]+)/)))return't'+m[1];
  return'';
}
function bookContext(b){
  const nm=b.dataset.name||((b.getAttribute('onclick')||'').match(/openModal\((['"])(.*?)\1\)/)||[])[2]||'',K=w.CATALOG;
  if(!nm)return{booking_context:'general'};
  if(K){const l=nm.toLowerCase(),fx=s=>(w.BIO&&BIO.fix?BIO.fix(s):s).toLowerCase(),p=K.PKGS.find(x=>x.name.toLowerCase()===l),t=!p&&K.TESTS.find(x=>fx(x.name)===l||fx(x.name).startsWith(l));
    if(p||t){const it=toItem(p||t);return{booking_context:it.item_variant,item_id:it.item_id,item_name:it.item_name}}}
  return{booking_context:/corporate|camp/i.test(nm)?'corporate':'named'};
}

/* ---------- delegated clicks: contact links, booking CTAs, item selection, FAQ, galleries, callback bar ---------- */
const SELECT='[data-open],[data-act="openp"],[data-act="opent"],.os-res,.rr-alt,a[href*="catalog.html?pkg="],a[href*="catalog.html?test="],[onclick*="Pkg.open("]';
let cbOpen=false;
function callbackOpen(){if(cbOpen)return;cbOpen=true;track('cta_callback_open',{source:'callback_bar'})}
d.addEventListener('click',e=>{
  const t=e.target;if(!t||!t.closest)return;
  const a=t.closest('a[href]');
  if(a){const h=a.getAttribute('href')||'';
    if(/^tel:/i.test(h))track('call_click',{location:where(a)});
    else if(/^(https?:\/\/(wa\.me|api\.whatsapp\.com|(www\.)?whatsapp\.com)\/|whatsapp:)/i.test(h))track('whatsapp_click',{location:where(a)});
    else if(/^mailto:/i.test(h))track('email_click',{location:where(a)});
  }
  const b=t.closest('[data-act="book"],[onclick*="openModal"]');
  if(b)track('book_now_click',Object.assign({source:where(b)},bookContext(b)));
  const s=t.closest(SELECT);
  if(s){const id=idOf(s);if(id){const z=where(s);track('select_item',{item_list_id:z,item_list_name:z,items:[id]})}}
  const fq=t.closest('.faq-q,.fq-q');
  if(fq){const it=fq.closest('.faq-item,.fq-item');setTimeout(()=>{if(!it||!(it.classList.contains('on')||it.classList.contains('open')))return;
    const all=[...d.querySelectorAll(it.classList.contains('fq-item')?'.fq-item':'.faq-item')];track('faq_open',{question_id:it.id||'q'+(all.indexOf(it)+1),faq_topic:it.dataset.cat})},0)}
  const g=t.closest('.gal figure,.camp-i');
  if(g)track('gallery_open',{gallery_type:g.classList.contains('camp-i')?'camp':'photo',category:g.dataset.cat,location:where(g)});
  if(t.closest('#cbarForm button,#cbarForm input'))callbackOpen();
});
d.addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;const g=e.target.closest&&e.target.closest('.gal figure,.camp-i');if(g)track('gallery_open',{gallery_type:g.classList.contains('camp-i')?'camp':'photo',category:g.dataset.cat,location:where(g)})});

/* ---------- form_start (first input per form type) + search (debounced; catalog vocabulary only) ---------- */
function formType(f){
  if(f.closest('#modal')){const s=d.getElementById('modPkg'),o=s&&s.options[s.selectedIndex];return o&&o.value==='tmp'&&/^Cart \(/.test(o.textContent)?'cart':'booking'}
  return f.dataset.lead||(f.id==='cbarForm'?'callback':f.classList.contains('news-form')?'newsletter_home':f.classList.contains('nl-form')?'newsletter_blog':'other');
}
const started=new Set();
function onField(e){
  const el=e.target;if(!el||!el.closest||el.name==='website')return;
  const f=el.closest('form'),ft=f?formType(f):/^bmi[HW]$/.test(el.id)?'bmi':'';
  if(ft&&!started.has(ft)){started.add(ft);track('form_start',{form_type:ft})}
  if(ft==='callback')callbackOpen();
  const sc=scopeOf(el);if(sc){clearTimeout(sTimer[sc]);sTimer[sc]=setTimeout(()=>flushSearch(el,sc),1200)}
}
d.addEventListener('input',onField,true);
d.addEventListener('change',e=>{if(e.target&&e.target.tagName==='SELECT')onField(e)},true);
d.addEventListener('focusin',e=>{if(e.target.closest&&e.target.closest('#cbarForm input'))callbackOpen()});
d.addEventListener('focusout',e=>{const sc=e.target&&e.target.matches&&scopeOf(e.target);if(sc&&sTimer[sc])flushSearch(e.target,sc)});

const SCOPES=[['.mx-search input','mega_menu'],['#mmbQ','mobile_menu'],['#osInput','home'],['#cFind','home_finder'],['#cxQ','catalog']];
const LAB_QUICK=['cbc','thyroid','vitamin d','hba1c','lipid','liver','kidney','vitamin b12','urine'];
const sTimer={},sDone=new Set();let vocab=null;
function scopeOf(el){if(!el.matches)return'';for(const s of SCOPES)if(el.matches(s[0]))return s[1];return''}
function known(q){
  const K=w.CATALOG;if(!K)return LAB_QUICK.includes(q)?q:'';
  if(!vocab){const B=w.BIO,v=new Set(LAB_QUICK),add=s=>{if(s)v.add(String(s).toLowerCase().replace(/\s+/g,' ').trim())};
    K.PKGS.forEach(p=>add(p.name));K.SECTIONS.forEach(s=>{add(s.title);add(s.short)});K.DEPTS.forEach(x=>add(x.name));(K.AREAS||[]).forEach(a=>add(a[0]));
    K.TESTS.forEach(t=>{add(B&&B.fix?B.fix(t.name):t.name);if(B&&B.splitName)add(B.splitName(t)[0]);add(t.profile)});vocab=v}
  return vocab.has(q)?q:'';
}
function resultsBucket(q){
  const K=w.CATALOG;if(!K)return undefined;const ws=q.split(' ').filter(Boolean),hit=x=>ws.every(s=>(x._hay||'').includes(s));
  const n=K.PKGS.filter(hit).length+K.TESTS.filter(hit).length;return n===0?'0':n<=5?'1-5':n<=20?'6-20':'21+';
}
function flushSearch(el,sc){
  clearTimeout(sTimer[sc]);sTimer[sc]=0;
  const q=String(el.value||'').toLowerCase().replace(/\s+/g,' ').trim();if(q.length<2)return;
  const key=sc+'|'+q;if(sDone.has(key))return;sDone.add(key);
  track('search',{search_term:known(q)||'free_text',search_scope:sc,search_results:resultsBucket(q)});
}

/* ---------- view_item_list: catalog strips once they are on screen (re-sent when a strip shows a new set) ---------- */
const LISTS='[data-pkgs],#pkTrack,.bpk-grid,.cx-grid';
const seenLists=new Set(),watched=new WeakSet();
function listId(el){
  if(el.dataset.pkgs)return'pkgs_'+clip(el.dataset.pkgs,30);
  if(el.id==='pkTrack'){const t=d.querySelector('#tabbar .tab.on');return'home_strip_'+clip((t?t.textContent:'popular').trim().toLowerCase().replace(/\s+/g,'_'),30)}
  if(PAGE==='catalog'){const q=new URLSearchParams(location.search),k=['section','dept','pkg','test'].find(k=>q.get(k));return clip('catalog_'+(k?k+'_'+q.get(k).toLowerCase().replace(/[^a-z0-9]+/g,'_'):'index'),40)}
  return where(el);
}
function evalList(el){
  if(!el._vis)return;
  const ids=[];el.querySelectorAll('[data-open],[data-act="openp"],[data-act="opent"],[onclick*="Pkg.open("]').forEach(x=>{const id=idOf(x);if(id&&!ids.includes(id))ids.push(id)});
  if(!ids.length)return;const lid=listId(el),sig=lid+'|'+ids.join(',');if(seenLists.has(sig))return;seenLists.add(sig);
  track('view_item_list',{item_list_id:lid,item_list_name:lid,items:ids.slice(0,20)});
}
const io='IntersectionObserver'in w?new IntersectionObserver(es=>es.forEach(en=>{en.target._vis=en.isIntersecting;if(en.isIntersecting)evalList(en.target)}),{threshold:.25}):null;
const mo='MutationObserver'in w?new MutationObserver(ms=>ms.forEach(m=>{const el=m.target.closest?m.target.closest(LISTS):null;if(el)setTimeout(()=>evalList(el),150)})):null;
function scanLists(){if(!io)return;d.querySelectorAll(LISTS).forEach(el=>{if(watched.has(el))return;watched.add(el);io.observe(el);if(mo)mo.observe(el,{childList:true})})}

/* ---------- catalog ready: detail-page views + list watchers ---------- */
d.addEventListener('bio:catalog',()=>{
  setTimeout(()=>{
    const q=new URLSearchParams(location.search);
    if(PAGE==='catalog'&&q.get('pkg'))track('package_detail_view',{view_context:'detail_page',items:['p'+q.get('pkg')]});
    else if(PAGE==='catalog'&&q.get('test'))track('test_detail_view',{view_context:'detail_page',items:['t'+q.get('test')]});
    else if(PAGE==='test'){const el=d.querySelector('[data-test]');if(el)track('test_detail_view',{view_context:'landing_page',items:['t'+el.dataset.test]})}
    scanLists();
  },0);
  setTimeout(scanLists,1500);
});
d.addEventListener('DOMContentLoaded',scanLists);

/* ---------- blog articles: read depth 50% / 90% of the article body ---------- */
if(PAGE==='blog'&&/^blog-/.test(file)){
  const marks=[50,90];let tick=0;
  const chk=()=>{tick=0;const art=d.querySelector('article.art-body')||d.querySelector('article')||d.body,r=art.getBoundingClientRect(),h=art.offsetHeight||1;
    const pct=Math.max(0,Math.min(1,(innerHeight-r.top)/h))*100;
    while(marks.length&&pct>=marks[0])track('blog_read',{article:file,read_depth:marks.shift()});
    if(!marks.length)removeEventListener('scroll',on)};
  const on=()=>{if(!tick){tick=1;requestAnimationFrame(chk)}};
  addEventListener('scroll',on,{passive:true});
}

/* ---------- opt-out (privacy page control + any [data-analytics-pref] block) ---------- */
function optedOut(){try{return localStorage.getItem(C.optoutKey)==='1'}catch(e){return false}}
function clearCookies(){
  const hosts=[],parts=location.hostname.split('.');for(let i=0;i<parts.length-1;i++)hosts.push(parts.slice(i).join('.'));
  d.cookie.split(';').forEach(c=>{const n=c.split('=')[0].trim();if(!/^(_ga|_gid|_gat|_clck|_clsk)/.test(n))return;
    const x=n+'=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/';d.cookie=x;hosts.forEach(h=>{d.cookie=x+';domain='+h})});
}
function setOptOut(off){
  try{off?localStorage.setItem(C.optoutKey,'1'):localStorage.removeItem(C.optoutKey)}catch(e){}
  if(!off)return;
  if(C.ga4Id)w['ga-disable-'+C.ga4Id]=true;
  if(w.clarity)try{clarity('consent',false)}catch(e){}
  clearCookies();
  if(ON)setTimeout(()=>location.reload(),700);
}
C.optOut=setOptOut;
if(C.optout)clearCookies();
function prefUI(){
  d.querySelectorAll('[data-analytics-pref]').forEach(box=>{
    const st=box.querySelector('[data-analytics-state]'),b=box.querySelector('[data-analytics-toggle]');if(!b)return;
    const paint=()=>{const off=optedOut();
      if(st)st.textContent=off?'Analytics is off in this browser — Clarity and Google Analytics are not loaded.':C.gpc?'Your browser sends a Global Privacy Control signal, so analytics is already off.':'Analytics is on in this browser.';
      b.textContent=off?'Turn analytics back on':'Turn off analytics';b.setAttribute('aria-pressed',String(off))};
    paint();b.hidden=false;
    b.addEventListener('click',()=>{setOptOut(!optedOut());paint()});
  });
}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',prefUI);else prefUI();
})();
