/* ═══ BIOCITY — mobile app shell runtime (≤820px only; loaded by boot.js)
   sheets · back-button history · tab bar · app bar · city / more / contact sheets · contextual CTA ·
   add-to-cart flight · install card · scroll memory · lazy page modules (home, tests, search, flow) ═══ */
(function(){
'use strict';
const d=document,de=d.documentElement,w=window;
const MQ=matchMedia(window.MA_MQ||'(max-width: 820px), (pointer: coarse) and (max-height: 500px)'),RM=matchMedia('(prefers-reduced-motion:reduce)');
const ROOT=/\/pages\//.test(location.pathname)?'../':'';
const FILE=(location.pathname.split('/').pop()||'index.html').toLowerCase();
const V=((d.currentScript&&d.currentScript.src)||'').split('?v=')[1]||'';
const B=w.BIO||{};
const $=(s,r)=>(r||d).querySelector(s),$$=(s,r)=>[...(r||d).querySelectorAll(s)];
const esc=B.esc||(s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])));
const inr=B.inr||(n=>'₹'+Number(n||0).toLocaleString('en-IN'));
const track=(n,p)=>{try{w.bioTrack&&w.bioTrack(n,p||{})}catch(e){}};
const buzz=ms=>{try{const u=navigator.userActivation;if(navigator.vibrate&&!RM.matches&&(!u||u.isActive))navigator.vibrate(ms||8)}catch(e){}};
const NS=(w.BIO_NS||'')+'ma_';
const store={get(k,f){try{const v=localStorage.getItem(NS+k);return v==null?f:JSON.parse(v)}catch(e){return f}},set(k,v){try{localStorage.setItem(NS+k,JSON.stringify(v))}catch(e){}}};
const ses={get(k,f){try{const v=sessionStorage.getItem(NS+k);return v==null?f:JSON.parse(v)}catch(e){return f}},set(k,v){try{sessionStorage.setItem(NS+k,JSON.stringify(v))}catch(e){}}};
const si=n=>B.ico?B.ico('i-'+n):`<svg class="ic"><use href="#i-${n}"/></svg>`;
const mi=n=>`<svg class="ma-ic" aria-hidden="true"><use href="#ma-i-${n}"/></svg>`;
const raw=(p,sw)=>`<svg class="ma-ic" viewBox="0 0 24 24" aria-hidden="true"${sw?` style="stroke-width:${sw}"`:''}>${p}</svg>`;
const IC={x:raw('<path d="M6 6l12 12M18 6 6 18"/>',2.2),filter:raw('<path d="M4 6.5h16M7 12h10M10 17.5h4"/>',2.1),up:raw('<path d="M15 5 8 12l7 7"/>',2.2),
  plus:raw('<path d="M12 5v14M5 12h14"/>',2.4),check:raw('<path d="M5 12.5l4.5 4.5L19 7.5"/>',2.6),arrow:raw('<path d="M5 12h14M13 6l6 6-6 6"/>',2.1)};
const MA=w.MA={d,ROOT,FILE,V,$,$$,esc,inr,track,buzz,store,ses,si,mi,IC,mods:{}};

/* ---------- lazy modules ---------- */
const loading={};
MA.need=name=>loading[name]||(loading[name]=new Promise((ok,no)=>{const s=d.createElement('script');s.src=ROOT+'assets/mobile/'+name+'.js'+(V?'?v='+V:'');s.async=true;s.onload=()=>ok(MA.mods[name]);s.onerror=no;d.head.appendChild(s)}));
MA.cat=()=>B.catalog?B.catalog():Promise.reject(new Error('no catalog'));

/* ---------- history: every overlay is one back-button step ---------- */
const H={stack:[],skip:0,wait:[]};
const settle=()=>{const q=H.wait;H.wait=[];q.forEach(f=>f())};
const pushNow=()=>{try{history.pushState(Object.assign({},history.state||{},{ma:H.stack.length}),'')}catch(e){}};
MA.hist={
  /* a push issued while a history.back() is still pending waits for it, so the back can't pop the new entry */
  push(entry){H.stack.push(entry);if(H.skip)H.wait.push(pushNow);else pushNow()},
  done(entry){const i=H.stack.indexOf(entry);if(i<0)return;H.stack.splice(i,1);H.skip++;history.back();setTimeout(()=>{if(H.skip){H.skip=0;settle()}},700)},
  settled(){return new Promise(r=>{if(!H.skip)r();else H.wait.push(r)})}
};
addEventListener('popstate',()=>{if(H.skip){H.skip--;if(!H.skip)settle();return}const top=H.stack.pop();if(top)top.close(true)});

/* ---------- body scroll lock (shared count) ---------- */
let locks=0;
MA.lock=on=>{locks=Math.max(0,locks+(on?1:-1));de.classList.toggle('ma-lock',locks>0)};

/* ---------- drag to dismiss + snap points ---------- */
function drag(el,o){
  /* o: handle(el)·scroller(el)·close()·snaps([fractions of height, 0 = fully open])·onSnap */
  let y0=0,t0=0,dy=0,base=0,on=false,lockScroll=false;
  const H=()=>el.getBoundingClientRect().height;
  const set=v=>el.style.setProperty('--sy',Math.max(0,v)+'px');
  el.addEventListener('touchstart',e=>{
    if(e.touches.length>1)return;const t=e.target,inH=o.handle&&o.handle.some(h=>h&&h.contains(t)),sc=o.scroller&&o.scroller.contains(t)?o.scroller:null;
    if(!inH&&sc&&sc.scrollTop>2)return;if(!inH&&!sc&&!o.anywhere)return;
    if(t.closest('input,textarea,select,.ma-car,.pkm-chips,.ma-chiprow,.ma-cat-chips'))return;
    y0=e.touches[0].clientY;t0=Date.now();dy=0;base=parseFloat(getComputedStyle(el).getPropertyValue('--sy'))||0;on=true;lockScroll=inH;
  },{passive:true});
  el.addEventListener('touchmove',e=>{
    if(!on)return;dy=e.touches[0].clientY-y0;
    if(!lockScroll){if(dy<=4){if(dy<-4)on=false;return}lockScroll=true}
    if(e.cancelable)e.preventDefault();el.classList.add('ma-drag','drag');
    set(dy<0&&!o.snaps?base+dy/4:base+dy);
  },{passive:false});
  el.addEventListener('touchend',()=>{
    if(!on)return;on=false;el.classList.remove('ma-drag','drag');if(!lockScroll){return}
    const h=H(),v=dy/Math.max(1,Date.now()-t0),pos=base+dy;
    if(o.snaps&&o.snaps.length>1){
      const pts=o.snaps.map(f=>f*h);let target;
      if(v>.6)target=pts.find(p=>p>base+4);else if(v<-.6)target=[...pts].reverse().find(p=>p<base-4);
      if(target==null)target=pts.reduce((a,p)=>Math.abs(p-pos)<Math.abs(a-pos)?p:a,pts[0]);
      if(target===undefined||(pos>pts[pts.length-1]+h*.18||v>1.1&&base>=pts[pts.length-1]-2)){o.close();return}
      set(target);o.onSnap&&o.onSnap(target);return;
    }
    if(dy>Math.min(140,h*.28)||v>.55){o.close();return}
    set(base);
  });
}
MA.drag=drag;

/* ---------- focus trap ---------- */
function trap(root,e){const f=$$('a[href],button:not([disabled]),input:not([type=hidden]),select,textarea,[tabindex]:not([tabindex="-1"])',root).filter(x=>x.offsetParent!==null||x===d.activeElement);if(!f.length)return;const a=f[0],z=f[f.length-1];
  if(e.shiftKey&&d.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&d.activeElement===z){e.preventDefault();a.focus()}}
MA.trap=trap;

/* ═══ SHEET — reusable bottom sheet ═══ */
let sheetN=0;
MA.sheet=function(o){
  /* o: title·sub·body(html)·foot(html)·full·snaps·label·cls·onOpen(el)·onClose·key(analytics) */
  const id='maSh'+(++sheetN),ret=d.activeElement;
  const scrim=d.createElement('div');scrim.className='ma-scrim';
  const el=d.createElement('section');el.className='ma-sheet'+(o.full?' full':'')+(o.cls?' '+o.cls:'');
  el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-labelledby',id+'t');
  el.innerHTML=`<div class="ma-grab" aria-hidden="true"></div><div class="ma-sh-hd"><div style="flex:1;min-width:0"><h2 id="${id}t">${o.title||''}</h2>${o.sub?`<p>${o.sub}</p>`:''}</div><button class="ma-x" type="button" data-close aria-label="Close">${IC.x}</button></div><div class="ma-sh-bd">${o.body||''}</div>${o.foot?`<div class="ma-sh-ft">${o.foot}</div>`:''}`;
  d.body.append(scrim,el);MA.lock(true);
  const api={el,body:$('.ma-sh-bd',el),closed:false,
    close(fromPop){if(api.closed)return;api.closed=true;el.classList.remove('on');scrim.classList.remove('on');MA.lock(false);d.removeEventListener('keydown',key);
      if(!fromPop)MA.hist.done(api);setTimeout(()=>{el.remove();scrim.remove()},RM.matches?0:430);
      if(ret&&ret.focus&&d.contains(ret))ret.focus({preventScroll:true});o.onClose&&o.onClose()}};
  const key=e=>{if(e.key==='Escape'){e.preventDefault();api.close()}else if(e.key==='Tab')trap(el,e)};
  d.addEventListener('keydown',key);
  scrim.addEventListener('click',()=>api.close());
  el.addEventListener('click',e=>{if(e.target.closest('[data-close]'))api.close()});
  drag(el,{handle:[$('.ma-grab',el),$('.ma-sh-hd',el)],scroller:api.body,snaps:o.snaps,close:()=>api.close()});
  MA.hist.push(api);
  requestAnimationFrame(()=>requestAnimationFrame(()=>{el.classList.add('on');scrim.classList.add('on');const f=$('[autofocus]',el);el.tabIndex=-1;(f||el).focus({preventScroll:true})}));
  o.onOpen&&o.onOpen(api);
  if(o.key)track('sheet_open',{sheet:o.key});
  return api;
};

/* ═══ TAB BAR ═══ */
const tabs=$('#maTabs'),bar=$('#maBar');
const TAB_I={home:0,tests:1,find:2,cart:3,more:4};
const pageTab=(()=>{if(FILE==='index.html'||FILE==='')return 'home';
  if(/^(catalog|full-body|preventive|offers|test-|condition-|city-)/.test(FILE))return 'tests';return 'more'})();
MA.pageTab=pageTab;
function setTab(k,anim){if(!tabs)return;const i=TAB_I[k];tabs.style.setProperty('--ti',i);tabs.classList.add('has-ind');
  $$('.ma-tab',tabs).forEach(t=>{const on=t.dataset.tab===k;t.classList.toggle('on',on);if(on&&t.tagName==='A')t.setAttribute('aria-current','page');else t.removeAttribute('aria-current')})}
MA.setTab=setTab;MA.resetTab=()=>setTab(pageTab);
if(tabs){
  const prev=ses.get('ti',null);
  if(prev!=null&&prev!==TAB_I[pageTab]&&!RM.matches){const ind=$('.ma-ind',tabs);ind.style.transition='none';tabs.style.setProperty('--ti',prev);tabs.classList.add('has-ind');ind.offsetWidth;ind.style.transition='';requestAnimationFrame(()=>setTab(pageTab))}else setTab(pageTab);
  ses.set('ti',TAB_I[pageTab]);
  tabs.addEventListener('pointerdown',e=>{const t=e.target.closest('.ma-tab');if(t)t.classList.add('tap')});
  ['pointerup','pointercancel','pointerleave'].forEach(ev=>tabs.addEventListener(ev,()=>$$('.ma-tab.tap',tabs).forEach(t=>t.classList.remove('tap'))));
  tabs.addEventListener('click',e=>{
    const t=e.target.closest('.ma-tab');if(!t)return;const k=t.dataset.tab;
    t.classList.remove('pop');void t.offsetWidth;t.classList.add('pop');buzz(6);track('tab_click',{tab:k,from:pageTab});
    if(k==='cart'){e.preventDefault();openCart();return}
    if(k==='more'){e.preventDefault();openMore();return}
    if(k==='find'){e.preventDefault();openFind('tab');return}
    if(k===pageTab&&(k==='home'||(k==='tests'&&de.classList.contains('ma-tests')))){e.preventDefault();scrollTo({top:0,behavior:RM.matches?'auto':'smooth'});return}
    ses.set('ti',TAB_I[k]);
  });
}

/* ---------- cart badge(s) ---------- */
let lastN=-1;
function badges(){const n=(w.Cart&&Cart.items||[]).length;$$('[data-ma-badge]').forEach(b=>{b.textContent=n>9?'9+':n;b.classList.toggle('on',n>0);if(lastN>=0&&n>lastN){b.classList.remove('bump');void b.offsetWidth;b.classList.add('bump')}});
  const cb=$('.ma-tab[data-tab="cart"]');if(cb)cb.setAttribute('aria-label','Cart, '+n+' item'+(n===1?'':'s'));lastN=n}
if(w.Cart){Cart.listeners=Cart.listeners||[];Cart.listeners.push(badges)}
badges();

/* ---------- add-to-cart flight ---------- */
MA.fly=function(from){
  buzz(10);if(!from||RM.matches)return;
  const tab=$('.ma-tab[data-tab="cart"]');if(!tab)return;
  const a=from.getBoundingClientRect(),b=tab.getBoundingClientRect();
  const f=d.createElement('div');f.className='ma-fly';f.innerHTML=IC.plus;d.body.appendChild(f);
  const x0=a.left+a.width/2,y0=a.top+a.height/2,x1=b.left+b.width/2,y1=b.top+12;
  if(!f.animate){f.remove();return}
  f.animate([{transform:`translate(${x0}px,${y0}px) scale(.6)`,opacity:.4},{transform:`translate(${(x0+x1)/2}px,${Math.min(y0,y1)-90}px) scale(1.1)`,opacity:1,offset:.45},{transform:`translate(${x1}px,${y1}px) scale(.5)`,opacity:.7}],{duration:620,easing:'cubic-bezier(.5,0,.75,0)'}).onfinish=()=>{f.remove();const ic=$('.ma-ic',tab);ic&&ic.animate&&ic.animate([{transform:'scale(1)'},{transform:'scale(1.3)'},{transform:'scale(1)'}],{duration:350,easing:'ease-out'})};
};
MA.add=function(btn,kind,v){
  const key=(kind==='p'?'p':'t')+v,inC=w.Cart&&Cart.has&&Cart.has(key);
  if(inC){openCart();return}
  if(kind==='p')B.Pkg.addPkg(v);else B.Pkg.addTest(v);
  btn.classList.remove('burst');void btn.offsetWidth;btn.classList.add('burst');MA.fly(btn);
};
MA.syncAdds=function(root){(root||d).querySelectorAll('.ma-add[data-k]').forEach(b=>{const on=w.Cart&&Cart.has&&Cart.has(b.dataset.k);if(b.classList.contains('in')===!!on&&b._s)return;b._s=1;b.classList.toggle('in',!!on);
  b.innerHTML=on?IC.check+(b.dataset.short?'':'<span>Added</span>'):IC.plus+(b.dataset.short?'':'<span>Add</span>');b.setAttribute('aria-label',(on?'In cart: ':'Add to cart: ')+(b.dataset.n||''))})};
if(w.Cart)Cart.listeners.push(()=>MA.syncAdds());
d.addEventListener('click',e=>{const b=e.target.closest('.ma-add[data-k]');if(!b)return;e.preventDefault();e.stopPropagation();const k=b.dataset.k;MA.add(b,k[0],k.slice(1))},true);

/* ═══ EXISTING OVERLAYS → sheets with back-button + swipe ═══ */
function adopt(id,o){
  /* id: overlay element id · o: isOpen(el) · close() · card(el) · scroller(el) · handle(el) · tab */
  let entry=null,wired=false;
  const wire=el=>{if(wired)return;wired=true;
    new MutationObserver(()=>{const open=o.isOpen(el);
      if(open&&!entry){entry={close:()=>{entry=null;o.close()}};MA.hist.push(entry);if(o.tab)setTab(o.tab);track('sheet_open',{sheet:o.key})}
      else if(!open&&entry){const e=entry;entry=null;MA.hist.done(e);if(o.tab)MA.resetTab();const c=o.card(el);c&&c.style.removeProperty('--sy')}
    }).observe(el,{attributes:true,attributeFilter:['class']});
    const c=o.card(el);if(c)drag(c,{handle:[o.handle(el)],scroller:o.scroller(el),close:()=>o.close()});
    if(o.isOpen(el)){entry={close:()=>{entry=null;o.close()}};MA.hist.push(entry)}
  };
  const el=d.getElementById(id);if(el){wire(el);return}
  const mo=new MutationObserver(()=>{const x=d.getElementById(id);if(x){mo.disconnect();wire(x)}});mo.observe(d.body,{childList:true});
}
adopt('pkm',{key:'detail',isOpen:el=>el.classList.contains('on'),close:()=>B.Pkg&&B.Pkg.close(),card:el=>$('.pkm-card',el),scroller:el=>$('.pkm-body',el),handle:el=>$('.pkm-head',el)});
adopt('cartDw',{key:'cart',tab:'cart',isOpen:el=>el.classList.contains('on'),close:()=>w.Cart&&Cart.close(),card:el=>el,scroller:el=>$('.cart-items',el),handle:el=>$('.cart-hd',el)});
adopt('modal',{key:'booking',isOpen:el=>el.classList.contains('on'),close:()=>w.closeModal&&closeModal(),card:el=>$('.mod',el),scroller:el=>$('.mod',el),handle:el=>$('.mod h3',el)});

function openCart(){if(w.Cart)Cart.open()}
MA.openCart=openCart;

/* ═══ APP BAR: hide on scroll down, show on scroll up ═══ */
let lastY=scrollY,acc=0,tick=false;
function onScroll(){tick=false;const y=Math.max(0,scrollY),dy=y-lastY;lastY=y;
  de.classList.toggle('ma-scrolled',y>4);
  if(locks||y<90){acc=0;de.classList.remove('ma-hide');return}
  if((dy>0)!==(acc>0))acc=0;acc+=dy;
  if(acc>24)de.classList.add('ma-hide');else if(acc<-18)de.classList.remove('ma-hide');
}
addEventListener('scroll',()=>{if(!tick){tick=true;requestAnimationFrame(onScroll)}},{passive:true});
onScroll();

/* back button on inner pages */
d.addEventListener('click',e=>{const b=e.target.closest('[data-ma="back"]');if(!b)return;
  let same=false;try{same=d.referrer&&new URL(d.referrer).origin===location.origin}catch(x){}
  if(same&&history.length>1)history.back();else location.href=ROOT+'index.html'});

/* ═══ CITY ═══ */
const CITIES=[['Delhi NCR','Delhi, Noida, Gurugram, Ghaziabad, Faridabad'],['Delhi'],['Noida'],['Greater Noida'],['Gurugram','Gurgaon'],['Ghaziabad'],['Faridabad'],['Lucknow'],['Chandigarh'],['Jaipur'],['Other city','60+ cities across UP, Punjab, Haryana & Rajasthan']];
function cityLabel(){const c=store.get('city','Delhi NCR');$$('[data-ma-city]').forEach(s=>s.textContent=c);return c}
cityLabel();
function prefillCity(){const c=store.get('city',null),s=$('#mCity');if(!c||!s||s.value)return;const m=[...s.options].find(o=>o.text===c||(c==='Gurugram'&&o.text==='Gurgaon'));if(m)s.value=m.value||m.text}
function openCity(){
  const cur=store.get('city','Delhi NCR');
  MA.sheet({key:'city',title:'Choose your city',sub:'Free home sample collection in 60+ cities',snaps:[0,.38],
    body:`<div class="ma-list" role="listbox" aria-label="Cities">${CITIES.map(c=>`<button class="ma-row${c[0]===cur?' on':''}" type="button" role="option" aria-selected="${c[0]===cur}" data-city="${esc(c[0])}"><span class="ma-ri">${mi('pin')}</span><span>${esc(c[0])}${c[1]?`<small>${esc(c[1])}</small>`:''}</span><span class="ma-chk">${IC.check}</span></button>`).join('')}</div>`,
    onOpen(s){s.body.addEventListener('click',e=>{const r=e.target.closest('[data-city]');if(!r)return;store.set('city',r.dataset.city);cityLabel();prefillCity();buzz(6);track('city_select',{city:r.dataset.city});
      B.toast&&B.toast('Home collection available in '+r.dataset.city);setTimeout(()=>s.close(),180)})}});
}
d.addEventListener('click',e=>{const a=e.target.closest('[data-ma]');if(!a)return;const k=a.dataset.ma;
  if(k==='city'){openCity()}else if(k==='search'){e.preventDefault();openSearch(a.dataset.q||'')}else if(k==='cart'){openCart()}else if(k==='more'){openMore()}else if(k==='contact'){openContact(a.dataset.src||'button')}else if(k==='find'){e.preventDefault();openFind(a.dataset.src||'link')}else if(k==='book'){e.preventDefault();w.openModal&&openModal(a.dataset.name||undefined)}});
const modal=$('#modal');if(modal)new MutationObserver(()=>{if(modal.classList.contains('on'))prefillCity()}).observe(modal,{attributes:true,attributeFilter:['class']});

/* ═══ CONTACT + MORE ═══ */
const TEL='tel:+918860606141',WA='https://wa.me/918860606141?text=Hi%2C%20I%20want%20to%20book%20a%20health%20checkup';
const contactBtns=src=>`<div class="ma-contact"><a class="ma-cbtn" href="${TEL}" data-loc="${src}">${si('phone')}Call free</a><a class="ma-cbtn ma-wa" href="${WA}" target="_blank" rel="noopener" data-loc="${src}">${si('wa')}WhatsApp</a></div>`;
MA.contactBtns=contactBtns;
d.addEventListener('click',e=>{const a=e.target.closest('a[href^="tel:"],a[href*="wa.me/"]');if(!a||!a.closest('.ma-sheet,.ma-feed,.ma-cta,.ma-flow,.ma-srch'))return;track(a.href.startsWith('tel:')?'call_click':'whatsapp_click',{location:'app_'+(a.dataset.loc||'shell')})});
function openContact(src){
  MA.sheet({key:'contact',title:'Talk to a health advisor',sub:'6 AM – 10 PM, every day · free consultation',
    body:`${contactBtns('contact_sheet')}<div class="ma-hl">Or</div><div class="ma-list">
      <button class="ma-row" type="button" data-ma="book" data-close><span class="ma-ri">${si('calendar')}</span><span>Book a home visit<small>Confirmed within 30 minutes</small></span></button>
      <a class="ma-row" href="${ROOT}pages/contact.html"><span class="ma-ri">${si('home')}</span><span>Visit or email us<small>Jagriti Enclave, Delhi · care@biocityhealthcare.com</small></span></a></div>`});
  track('quick_action',{action:'contact',source:src});
}
MA.openContact=openContact;
function openMore(){
  setTab('more');
  const P=ROOT+'pages/',t=(h,l,ic,hue)=>`<a class="ma-tile" href="${h}" style="--h:${hue}"><i>${ic}</i>${l}</a>`;
  const dark=de.getAttribute('data-theme')==='dark';
  MA.sheet({key:'more',title:'More',sub:'Everything Biocity, one tap away',full:false,onClose:MA.resetTab,
    body:`${contactBtns('more_sheet')}
    <div class="ma-hl">Explore</div><div class="ma-grid">
      ${t(P+'about-us.html','About us',si('usercheck'),'#10b981')}${t(P+'certifications.html','Certifications',si('shield'),'#0ea5e9')}${t(P+'awards.html','Awards',si('award'),'#f59e0b')}
      ${t(P+'blog.html','Health blog',si('file'),'#8b5cf6')}${t(P+'offers.html','Offers',si('star'),'#f07d1a')}${t(P+'bmi-calculator.html','BMI check',si('scale'),'#06b6d4')}
      ${t(P+'contact.html','Contact',si('phone'),'#0d9488')}${t(P+'media-coverage.html','In the press',si('scan'),'#6366f1')}${t(P+'social-activities.html','Medical camps',si('leaf'),'#22c55e')}
    </div>
    <div class="ma-theme"><b>Appearance</b><div class="ma-seg" role="group" aria-label="Theme"><i></i><button type="button" data-th="light" aria-pressed="${!dark}">${si('sun')}Light</button><button type="button" data-th="dark" aria-pressed="${dark}">${si('moon')}Dark</button></div></div>
    <div id="maMoreInstall"></div>
    <div class="ma-legal"><a href="${P}privacy.html">Privacy</a><a href="${P}terms.html">Terms</a><a href="${P}refund.html">Refunds</a><a href="${P}privacy.html#analytics">Analytics &amp; cookies</a><span>© 2026 Biocity Health Care LLP</span></div>`,
    onOpen(s){const seg=$('.ma-seg',s.el);segInd(seg);seg.addEventListener('click',e=>{const b=e.target.closest('[data-th]');if(!b)return;
        if(de.getAttribute('data-theme')!==b.dataset.th&&w.toggleTheme)toggleTheme();$$('button',seg).forEach(x=>x.setAttribute('aria-pressed',x===b));segInd(seg);themeColor();track('theme_change',{theme:b.dataset.th,source:'more_sheet'})});
      installRow($('#maMoreInstall',s.el))}});
}
MA.openMore=openMore;
function segInd(seg){const i=$('i',seg),on=$('button[aria-pressed="true"],button[aria-selected="true"]',seg);if(!i||!on)return;i.style.width=on.offsetWidth+'px';i.style.transform=`translateX(${on.offsetLeft-3}px)`}
MA.segInd=segInd;

/* theme-color follows the app bar */
function themeColor(){let m=$('meta[name="theme-color"]');if(!m){m=d.createElement('meta');m.name='theme-color';d.head.appendChild(m)}m.content=de.getAttribute('data-theme')==='light'?'#eef6f0':'#020604'}
themeColor();new MutationObserver(themeColor).observe(de,{attributes:true,attributeFilter:['data-theme']});

/* ═══ SEARCH + FLOWS (lazy) ═══ */
function openSearch(q){track('search_open',{source:pageTab});MA.need('search').then(m=>m.open(q)).catch(()=>{location.href=ROOT+'pages/catalog.html'})}
MA.openSearch=openSearch;
function openFind(src){setTab('find');track('quick_action',{action:'find_my_test',source:src});MA.need('flow').then(m=>m.find({onClose:MA.resetTab})).catch(()=>{MA.resetTab()})}
MA.openFind=openFind;
d.addEventListener('click',e=>{const a=e.target.closest('a[href$="#recommender"],a[href$="#find"]');if(!a||a.closest('#maTabs'))return;e.preventDefault();openFind('link')});
if(location.hash==='#find'||location.hash==='#recommender'){history.replaceState(history.state,'',location.pathname+location.search);setTimeout(()=>openFind('deeplink'),60)}
else if(location.hash==='#search'){history.replaceState(history.state,'',location.pathname+location.search);setTimeout(()=>openSearch(''),60)}
else if(location.hash==='#book'){history.replaceState(history.state,'',location.pathname+location.search);setTimeout(()=>w.openModal&&openModal(),200)}

/* ═══ CONTEXTUAL CTA ═══ */
const cta=$('#maCta');
MA.cta=function(html,mode){if(!cta)return;cta.className='ma-cta '+(mode||'pill');cta.innerHTML=html;cta.hidden=!html};
MA.ctaShow=on=>{if(cta)cta.classList.toggle('off',!on)};
function pillCTA(name){return `<a class="ma-pill ghost" href="${WA}" target="_blank" rel="noopener" data-loc="cta_pill" aria-label="WhatsApp us">${si('wa')}</a><button class="ma-pill" type="button" data-ma="book"${name?` data-name="${esc(name)}"`:''}>${si('calendar')}Book home visit</button>`}
function buyCTA(kind,v,name,price,was){const k=kind+v;
  return `<div class="ma-buy"><div class="ma-buy-pr"><b>${inr(price)}</b>${was>price?`<s>${inr(was)}</s>`:'<small>FREE HOME COLLECTION</small>'}</div><button class="ma-add add" type="button" data-k="${esc(k)}" data-n="${esc(name)}"></button><button class="book" type="button" data-ma="book" data-name="${esc(name)}">${si('calendar')}Book</button></div>`}
function setupCTA(){
  if(!cta)return;const qp=new URLSearchParams(location.search);
  if(FILE==='catalog.html'&&(qp.get('pkg')||qp.get('test'))){
    MA.cat().then(C=>{const p=qp.get('pkg')?C.pkg(qp.get('pkg')):null,t=!p&&qp.get('test')?C.test(qp.get('test')):null;
      if(p)MA.cta(buyCTA('p',p.num,p.name,p.offer_price,B.priceInfo(p.offer_price,p.num).was),'bar');
      else if(t)MA.cta(buyCTA('t',t.code||t.name,B.fix(t.name),t.offer_price,t.mrp||t.offer_price),'bar');
      MA.syncAdds(cta)});return}
  const tn=$('[data-test][data-f="now"]');
  if(tn){MA.cat().then(C=>{const t=C.TESTS.find(x=>String(x.code)===tn.dataset.test);if(t){MA.cta(buyCTA('t',t.code||t.name,B.fix(t.name),t.offer_price,t.mrp||t.offer_price),'bar');MA.syncAdds(cta)}});return}
  if(de.classList.contains('ma-tests')||/^(contact|privacy|terms|refund|bmi-calculator)/.test(FILE))return;
  const h1=$('main h1,.hero h1,.phero h1,h1');
  MA.cta(pillCTA(FILE==='index.html'?'':''),'pill');MA.ctaShow(false);
  const foot=$('.foot'),qa=$('#maFeed .ma-qa');let nearFoot=false,pastTop=false;
  const sync=()=>MA.ctaShow(pastTop&&!nearFoot&&!locks);
  if('IntersectionObserver'in w){
    if(foot)new IntersectionObserver(es=>{nearFoot=es[0].isIntersecting;sync()}).observe(foot);
    const anchor=qa||h1;if(anchor)new IntersectionObserver(es=>{const e=es[0];pastTop=!e.isIntersecting&&e.boundingClientRect.top<0;sync()}).observe(anchor);else{pastTop=true;sync()}
  }
}
setupCTA();

/* ═══ INSTALL (PWA) — inline card, once per user, after engagement; never a modal ═══ */
let deferred=null;
const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
const iOS=/iphone|ipad|ipod/i.test(navigator.userAgent)&&!w.MSStream;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;maybeInstallCard()});
addEventListener('appinstalled',()=>{store.set('inst','installed');track('pwa_installed',{})});
const views=store.get('views',0)+1;store.set('views',views);
function canInstall(){return(w.BIO_APP||{}).install!==false&&!standalone&&(deferred||iOS)}
function doInstall(src){
  track('pwa_install_click',{source:src,platform:iOS?'ios':'android'});
  if(deferred){deferred.prompt();deferred.userChoice.then(r=>{track('pwa_install_choice',{outcome:r.outcome});deferred=null;store.set('inst',r.outcome)}).catch(()=>{});return}
  MA.sheet({key:'install_ios',title:'Add Biocity to your Home Screen',sub:'Opens full-screen, like an app — no download',
    body:`<div class="ma-list">
      <div class="ma-row"><span class="ma-ri">1</span><span>Tap the <b>Share</b> button<small>The square with an arrow, in Safari's toolbar</small></span></div>
      <div class="ma-row"><span class="ma-ri">2</span><span>Choose <b>Add to Home Screen</b><small>Scroll the share sheet if you don't see it</small></span></div>
      <div class="ma-row"><span class="ma-ri">3</span><span>Tap <b>Add</b><small>Biocity appears next to your other apps</small></span></div></div>`});
}
function installRow(host){if(!host||!canInstall()||store.get('inst',null)==='installed')return;
  host.innerHTML=`<button class="ma-row" type="button" style="margin-top:12px"><span class="ma-ri"><img src="${ROOT}assets/brand/app-icon-192.png" alt="" width="38" height="38" style="border-radius:12px"></span><span>Install the Biocity app<small>Faster booking, works full-screen</small></span></button>`;
  $('button',host).addEventListener('click',()=>doInstall('more_sheet'))}
function maybeInstallCard(){
  const sec=$('#maInstallSec');if(!sec||!canInstall()||store.get('inst',null))return;
  const engaged=views>=2||ses.get('eng',0)>=1;if(!engaged)return;
  sec.innerHTML=`<div class="ma-install" role="region" aria-label="Install the app"><img src="${ROOT}assets/brand/app-icon-192.png" alt="" width="48" height="48"><div><b>Get the Biocity app</b><small>${iOS?'Add to your Home Screen for one-tap booking':'Install for one-tap booking — no app store needed'}</small></div><button class="go" type="button">${iOS?'How to':'Install'}</button><button class="no" type="button" aria-label="Not now">${IC.x}</button></div>`;
  sec.hidden=false;store.set('inst','shown');track('pwa_install_card',{platform:iOS?'ios':'android'});
  $('.go',sec).addEventListener('click',()=>doInstall('feed_card'));
  $('.no',sec).addEventListener('click',()=>{sec.hidden=true;store.set('inst','dismissed');track('pwa_install_dismiss',{})});
}
MA.maybeInstallCard=maybeInstallCard;
addEventListener('scroll',function eng(){if(scrollY>innerHeight*1.5){ses.set('eng',1);removeEventListener('scroll',eng)}},{passive:true});

/* ═══ SCROLL MEMORY (returning from a detail page) ═══ */
try{history.scrollRestoration='manual'}catch(e){}
const SKEY='sy:'+location.pathname+location.search;
addEventListener('pagehide',()=>ses.set(SKEY,Math.round(scrollY)));
const navType=(performance.getEntriesByType&&performance.getEntriesByType('navigation')[0]||{}).type;
MA.restore=function(){const y=ses.get(SKEY,0);if(navType==='back_forward'&&y>40&&!location.hash)scrollTo(0,y)};
if(!$('#maFeed')&&!de.classList.contains('ma-tests'))requestAnimationFrame(MA.restore);
else if(navType!=='back_forward'&&!location.hash)scrollTo(0,0);

/* ═══ READING PROGRESS (articles) ═══ */
if($('.art-hero')){const art=$('.prose')||$('article')||d.body,pb=d.createElement('div');pb.className='art-prog';pb.innerHTML='<i></i>';d.body.appendChild(pb);
  let rt=false,sent=false;const upd=()=>{rt=false;const r=art.getBoundingClientRect(),p=Math.min(1,Math.max(0,(innerHeight*.35-r.top)/Math.max(1,r.height-innerHeight*.5)));pb.style.setProperty('--rp',p.toFixed(3));if(p>.9&&!sent){sent=true;track('article_progress',{percent:90})}};
  addEventListener('scroll',()=>{if(!rt){rt=true;requestAnimationFrame(upd)}},{passive:true});upd()}

/* ═══ PAGE MODULES ═══ */
if($('#maFeed'))MA.need('home');
if(FILE==='catalog.html')MA.need('tests');
if(FILE==='bmi-calculator.html')MA.need('flow').then(m=>m.bmiInline&&m.bmiInline());

/* leaving the mobile breakpoint: release locks so desktop layout is untouched */
(MQ.addEventListener?MQ.addEventListener.bind(MQ,'change'):MQ.addListener.bind(MQ))(e=>{if(!e.matches){de.classList.remove('ma-hide','ma-lock','ma-scrolled');locks=0}});
d.dispatchEvent(new CustomEvent('ma:ready'));
})();
