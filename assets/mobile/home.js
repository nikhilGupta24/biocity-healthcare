/* ═══ BIOCITY mobile — home feed: greeting · search hints · quick actions · stories · promo carousel ·
   popular packages / top tests carousels (catalog.json) · sticky section chips with scroll-spy · back to top ═══ */
(function(){
'use strict';
const MA=window.MA,B=window.BIO,{d,$,$$,esc,inr,track,store,IC,si}=MA;
const RM=matchMedia('(prefers-reduced-motion:reduce)').matches;

/* greeting by IST */
const ist=new Date(Date.now()+(330+new Date().getTimezoneOffset())*60000).getHours();
const g=$('#maGreet');if(g)g.textContent=ist>=5&&ist<12?'Good morning':ist>=12&&ist<17?'Good afternoon':'Good evening';

/* rotating search hints */
const hint=$('#maHint');
if(hint&&!RM){const H=['tests, checkups, symptoms','“thyroid profile”','“vitamin D”','“full body checkup”','“HbA1c”','“women’s health”','“fever panel”'];let i=0,vis=true;
  new IntersectionObserver(es=>{vis=es[0].isIntersecting}).observe(hint);
  setInterval(()=>{if(!vis||d.hidden)return;i=(i+1)%H.length;hint.textContent=H[i];hint.style.animation='none';void hint.offsetWidth;hint.style.animation=''},2800)}

/* quick actions + stories */
d.addEventListener('click',e=>{const q=e.target.closest('[data-qa]');if(q&&!q.dataset.ma)track('quick_action',{action:q.dataset.qa,source:'home_grid'});else if(q&&q.dataset.qa==='book')track('quick_action',{action:'book',source:'home_grid'})});
const seen=new Set(store.get('stories',[]));
$$('.ma-story').forEach(s=>{if(seen.has(s.dataset.story))s.classList.add('seen');s.addEventListener('click',()=>{seen.add(s.dataset.story);store.set('stories',[...seen]);track('story_open',{topic:s.dataset.story})})});
/* unseen first, so the row always leads with something new */
(()=>{const row=$('.ma-stories');if(!row||!seen.size)return;const items=$$('.ma-story',row);items.filter(s=>s.classList.contains('seen')).forEach(s=>row.appendChild(s))})();

/* promo carousel: swipe (scroll-snap) · dots · auto-advance · pauses on touch and off-screen */
(()=>{const tr=$('#maPromo'),dots=$('#maDots');if(!tr||!dots)return;const sl=$$('.ma-slide',tr);
  dots.innerHTML=sl.map((_,i)=>`<button type="button" role="tab" aria-label="Highlight ${i+1} of ${sl.length}"></button>`).join('');
  const db=$$('button',dots);let cur=0,hold=0,vis=false,timer;
  const go=i=>{cur=(i+sl.length)%sl.length;tr.scrollTo({left:sl[cur].offsetLeft-16,behavior:RM?'auto':'smooth'})};
  const mark=()=>db.forEach((b,i)=>{b.classList.toggle('on',i===cur);b.setAttribute('aria-selected',i===cur)});
  let st=false;tr.addEventListener('scroll',()=>{if(st)return;st=true;requestAnimationFrame(()=>{st=false;const w=sl[0].offsetWidth+10;const i=Math.round(tr.scrollLeft/w);if(i!==cur){cur=Math.min(sl.length-1,i);mark()}})},{passive:true});
  db.forEach((b,i)=>b.addEventListener('click',()=>{go(i);hold=Date.now()+8000}));
  ['touchstart','pointerdown'].forEach(ev=>tr.addEventListener(ev,()=>{hold=Date.now()+7000},{passive:true}));
  new IntersectionObserver(es=>{vis=es[0].isIntersecting}).observe(tr);
  if(!RM)timer=setInterval(()=>{if(vis&&!d.hidden&&Date.now()>hold){go(cur+1)}},4500);
  mark();
  tr.addEventListener('click',e=>{const s=e.target.closest('.ma-slide');if(!s)return;track('promo_click',{promo:s.dataset.promo});if(s.dataset.openPkg){B.Pkg.open(s.dataset.openPkg)}});
})();

/* sticky chips: scroll-spy + stuck shadow */
(()=>{const nav=$('#maChips');if(!nav)return;const tr=$('.ma-chips-tr',nav),ch=$$('.ma-chip',nav);
  const map=new Map();ch.forEach(c=>{const t=d.getElementById(c.getAttribute('href').slice(1));if(t)map.set(t,c)});
  const vis=new Map();
  const setOn=c=>{ch.forEach(x=>{const on=x===c;x.classList.toggle('on',on);on?x.setAttribute('aria-current','true'):x.removeAttribute('aria-current')});
    if(c){const l=c.offsetLeft-(tr.clientWidth-c.offsetWidth)/2;tr.scrollTo({left:Math.max(0,l),behavior:RM?'auto':'smooth'})}};
  const io=new IntersectionObserver(es=>{es.forEach(e=>vis.set(e.target,e.isIntersecting));let best=null;for(const [t,c] of map)if(vis.get(t)){best=c;break}if(best)setOn(best)},{rootMargin:'-40% 0px -55% 0px'});
  map.forEach((c,t)=>io.observe(t));
  const top=$('#maFeed');new IntersectionObserver(es=>{const past=!es[0].isIntersecting;nav.classList.toggle('stuck',past);if(!past)setOn(null)},{rootMargin:'-120px 0px 0px 0px'}).observe(top);
  nav.addEventListener('click',e=>{const c=e.target.closest('.ma-chip');if(!c)return;e.preventDefault();const t=d.getElementById(c.getAttribute('href').slice(1));if(!t)return;
    track('section_jump',{section:c.getAttribute('href').slice(1)});MA.buzz(5);
    d.documentElement.classList.remove('ma-hide');
    const y=t.getBoundingClientRect().top+scrollY-(parseFloat(getComputedStyle(d.documentElement).scrollPaddingTop)||110)+2;
    scrollTo({top:y,behavior:RM?'auto':'smooth'});setOn(c);history.replaceState(history.state,'','#'+t.id)});
})();

/* compact FAQ: first six questions, the rest one tap away (any topic filter or search shows everything) */
(()=>{const f=$('#faq');if(!f)return;const items=$$('.fq-item',f);if(items.length<8)return;const last=items[items.length-1];
  const w=d.createElement('div');w.className='ma-faq-all';w.innerHTML=`<button type="button">Show all ${items.length} questions</button>`;last.parentNode.insertBefore(w,last.nextSibling);
  const all=()=>f.classList.add('ma-all');w.firstChild.addEventListener('click',()=>{all();track('faq_show_all',{})});
  f.addEventListener('input',all,true);f.addEventListener('click',e=>{if(e.target.closest('button:not(.fq-q):not(.ma-faq-all button),[role=tab]'))all()},true)})();

/* back to top */
(()=>{const b=d.createElement('button');b.type='button';b.className='ma-top';b.setAttribute('aria-label','Back to top');b.innerHTML=IC.up;d.body.appendChild(b);
  let t=false;addEventListener('scroll',()=>{if(t)return;t=true;requestAnimationFrame(()=>{t=false;b.classList.toggle('on',scrollY>innerHeight*2)})},{passive:true});
  b.addEventListener('click',()=>{scrollTo({top:0,behavior:RM?'auto':'smooth'});track('back_to_top',{})})})();

/* carousels from the catalog */
const POP=[1,2,10,18,31,34,39,28,23,43];
const POP_T=[/complete blood count|haemogram|hemogram/i,/hba1c|glycated/i,/thyroid profile/i,/lipid profile/i,/25.?oh|25.?hydroxy/i,/b12|cobalamin/i,/liver function/i,/kidney function|\bkft\b|renal function/i,/urine routine|urine r\/m|urine examination/i,/c.?reactive|\bcrp\b/i];
const pcCard=(p,i)=>{const {was,off}=B.priceInfo(p.offer_price,p.num),hue=(window.BA&&BA.forPkg(p).hue)||'';
  return `<div class="ma-pc" role="button" tabindex="0" data-open-p="${p.num}" aria-label="${esc(p.name)}, ${inr(p.offer_price)}"${hue?` style="--h:${esc(window.BI&&BI.hex?BI.hex(hue)||hue:hue)}"`:''}>
    <div class="ma-pc-art">${window.BA?BA.pkgBox(p,{chip:false}):''}<span class="ma-pc-tag">${esc(p.section_short)}</span>${off?`<span class="ma-pc-tag off">${off}% OFF</span>`:''}</div>
    <div class="ma-pc-bd"><b>${esc(p.name)}</b><small>${si('flask')}${esc(B.testsLabel(p))} · ${si('clock')}${esc(B.reportsWithin(p.offer_price))}</small>
    <div class="ma-pc-ft"><span class="ma-pr"><b>${inr(p.offer_price)}</b><s>${inr(was)}</s></span><button class="ma-add" type="button" data-k="p${p.num}" data-n="${esc(p.name)}"></button></div></div></div>`};
const tcCard=t=>{const name=B.splitName(t)[0],mrp=t.mrp||t.offer_price;
  return `<div class="ma-tc" role="button" tabindex="0" data-open-t="${esc(t.code||t.name)}" aria-label="${esc(name)}, ${inr(t.offer_price)}">${B.icB(B.iTest(t),'sm')}<b>${esc(name)}</b><small>${esc(t.sample||'Blood')} · ${esc(t.tat||'24 hrs')}</small>
    <div class="ma-pc-ft"><span class="ma-pr"><b>${inr(t.offer_price)}</b>${mrp>t.offer_price?`<s>${inr(mrp)}</s>`:''}</span><button class="ma-add" type="button" data-k="t${esc(t.code||t.name)}" data-n="${esc(name)}" data-short="1"></button></div></div>`};
MA.cat().then(C=>{
  const pk=POP.map(n=>C.pkg(n)).filter(Boolean),pc=$('#maPkgs');
  if(pc)pc.innerHTML=pk.map(pcCard).join('')+`<a class="ma-pc" href="pages/catalog.html" style="justify-content:center;align-items:center;text-align:center;gap:10px;padding:20px;flex-basis:160px"><span class="ma-ri" style="width:52px;height:52px;border-radius:50%;display:grid;place-items:center;background:var(--accentS);color:var(--accent)">${IC.arrow}</span><b>All ${C.PKGS.length} checkups</b></a>`;
  const seenT=new Set(),ts=[];POP_T.forEach(rx=>{const t=C.TESTS.find(x=>rx.test(x.name)&&!seenT.has(x));if(t){seenT.add(t);ts.push(t)}});
  const tc=$('#maTestsCar');if(tc)tc.innerHTML=ts.map(tcCard).join('')+`<a class="ma-tc" href="pages/catalog.html?tab=lab" style="justify-content:center;align-items:center;text-align:center"><span style="width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:var(--accentS);color:var(--accent)">${IC.arrow}</span><b>All ${C.TESTS.length} lab tests</b></a>`;
  const p1=C.pkg(1);if(p1)$$('[data-ma-price="1"]').forEach(s=>s.textContent=inr(p1.offer_price));
  MA.syncAdds();
  const open=e=>{const c=e.target.closest('[data-open-p],[data-open-t]');if(!c||e.target.closest('.ma-add'))return;if(e.type==='keydown'&&e.key!=='Enter'&&e.key!==' ')return;e.preventDefault();
    c.dataset.openP?B.Pkg.open(c.dataset.openP):B.Pkg.openTest(c.dataset.openT);track('card_open',{list:c.dataset.openP?'home_popular':'home_tests'})};
  [pc,tc].forEach(x=>{if(x){x.addEventListener('click',open);x.addEventListener('keydown',open)}});
  requestAnimationFrame(()=>{MA.restore();MA.maybeInstallCard()});
}).catch(()=>{});
})();
