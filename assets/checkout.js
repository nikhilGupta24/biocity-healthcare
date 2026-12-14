/* ═══ BIOCITY — checkout (pages/checkout.html)
   patients → address & slot → review → payment (inline OTP login first) → confirmation
   demo: simulated payment sheet · live: create-order → Razorpay Checkout.js → verify-payment ═══ */
(function(){
'use strict';
const A=window.BioAccount,B=window.BIO;if(!A||!B)return;
const d=document,$=id=>d.getElementById(id);
const {esc,ico,inr,toast,url}=B,U=A.util,api=A.api,CFG=A.cfg;
const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
const DRAFT_KEY=B.NS+'biocity_co_draft';
const steps=$('coSteps'),sum=$('coSum');
const S={step:1,lines:[],session:null,profile:null,patients:[],guests:[],addresses:[],mode:'all',all:[],per:{},addrId:null,newAddr:null,addrOpen:false,date:null,slot:null,pay:'online',booking:null,coupon:'',busy:false,adding:false};

const track=(ev,p)=>{if(!CFG.DEMO_MODE&&window.gtag)window.gtag('event',ev,p)};
const gaItems=()=>S.lines.map(l=>({item_id:l.key,item_name:l.name,price:l.price,quantity:Math.max(1,count(l))}));
const saveDraft=()=>{try{sessionStorage.setItem(DRAFT_KEY,JSON.stringify({keys:S.lines.map(l=>l.key),step:S.step,guests:S.guests,mode:S.mode,all:S.all,per:S.per,addrId:S.addrId,newAddr:S.newAddr,date:S.date,slot:S.slot,pay:S.pay,booking:S.booking,coupon:S.coupon}))}catch(e){}};
const loadDraft=()=>{try{return JSON.parse(sessionStorage.getItem(DRAFT_KEY)||'null')}catch(e){return null}};
const dropDraft=()=>{try{sessionStorage.removeItem(DRAFT_KEY)}catch(e){}};

const people=()=>S.session?S.patients:S.guests;
const who=id=>people().find(p=>p.id===id);
const label=p=>p?(p.is_self?(S.session&&p.full_name?p.full_name+' (You)':'Myself'):p.full_name):'';
const short=p=>p?(p.is_self?'You':U.firstName(p.full_name)):'';
const selFor=l=>(S.mode==='all'?S.all:(S.per[l.key]||[])).filter(id=>who(id));
const count=l=>selFor(l).length;
const total=()=>S.lines.reduce((a,l)=>a+l.price*count(l),0);
const mrp=()=>S.lines.reduce((a,l)=>a+(l.was||l.price)*count(l),0);
const needsFast=()=>S.lines.some(l=>l.fasting);

/* ---------- boot ---------- */
async function boot(){
  const ref=new URLSearchParams(location.search).get('booking');
  if(ref){
    const s=await api.session().catch(()=>null);
    if(s){const b=await api.getBooking(ref).catch(()=>null);if(b){confirmation(b,true);return}}
  }
  const C=await B.catalog().catch(()=>null);
  if(!C){steps.innerHTML=empty('We couldn’t load prices right now','Please refresh the page in a moment.');return}
  S.lines=B.Cart.items.map(it=>{
    const cur=B.itemFor(it.key);if(!cur)return null;
    const k=it.key[0],x=k==='p'?C.pkg(it.key.slice(1)):C.test(it.key.slice(1));
    const fasting=k==='p'?B.areasOf(x).some(a=>a==='Heart & lipids'||a==='Diabetes'):/yes/i.test(x.fasting||'');
    return Object.assign({},cur,{changed:Math.round(+it.price)!==Math.round(+cur.price),fasting});
  }).filter(Boolean);
  if(B.Cart.items.length>S.lines.length)toast('Some items are no longer available and were removed');
  if(!S.lines.length){renderEmpty();return}
  S.session=await api.session().catch(()=>null);
  S.guests=[{id:'g_self',full_name:'',relation:'Self',is_self:true,age:null,gender:''}];
  const dr=loadDraft();
  if(dr&&JSON.stringify(dr.keys)===JSON.stringify(S.lines.map(l=>l.key))){Object.assign(S,{guests:dr.guests||S.guests,mode:dr.mode||'all',all:dr.all||[],per:dr.per||{},addrId:dr.addrId,newAddr:dr.newAddr,date:dr.date,slot:dr.slot,pay:dr.pay||'online',booking:dr.booking,coupon:dr.coupon||''});S.step=Math.min(dr.step||1,4)}
  if(S.session){await loadAccount().catch(e=>{if(e.code==='auth')S.session=null})}
  if(!S.all.length){const me=people().find(p=>p.is_self);if(me)S.all=[me.id]}
  if(S.date&&S.date<U.ymd(new Date())){S.date=null;S.slot=null}
  render();
  track('begin_checkout',{currency:'INR',value:total(),items:gaItems()});
}
async function loadAccount(){
  [S.profile,S.patients,S.addresses]=await Promise.all([api.getProfile(),api.listPatients(),api.listAddresses()]);
  if(!S.addrId&&!S.newAddr){const def=S.addresses.find(a=>a.is_default)||S.addresses[0];if(def)S.addrId=def.id}
}
function empty(t,s,extra){return `<div class="acc-empty co-empty">${ico('i-cart')}<b>${esc(t)}</b><span>${esc(s)}</span>${extra||''}</div>`}
function renderEmpty(){
  $('coGrid').classList.add('solo');sum.hidden=true;
  steps.innerHTML=empty('Your cart is empty','Add a checkup or a lab test to book a free home sample collection.',`<div class="co-empty-acts"><a class="btn-s pri" href="full-body-checkup.html">Full body checkups</a><a class="btn-s" href="catalog.html">Browse all tests</a>${A.hint()?'<a class="btn-s" href="account.html#bookings">My bookings</a>':''}</div>`);
  progress(0);
}

/* ---------- layout ---------- */
const TITLES=['','Who is this for?','Address & collection slot','Review your booking','Payment'];
function render(){
  saveDraft();progress(S.step);
  steps.innerHTML=[1,2,3,4].map(n=>`<section class="cs${n===S.step?' on':n<S.step?' done':' todo'}" id="cs${n}" aria-labelledby="csT${n}">
    <header class="cs-h"><span class="cs-n">${n<S.step?ico('i-check'):n}</span><div class="cs-t"><h2 id="csT${n}">${TITLES[n]}</h2>${n<S.step?`<p>${esc(summaryOf(n))}</p>`:''}</div>${n<S.step&&!S.busy?`<button type="button" class="cs-edit" data-go="${n}">Edit</button>`:''}</header>
    ${n===S.step?`<div class="cs-b">${[null,step1,step2,step3,step4][n]()}</div>`:''}</section>`).join('');
  steps.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>go(+b.dataset.go)));
  [null,bind1,bind2,bind3,bind4][S.step]();
  summary();
}
function go(n){S.step=n;render();const el=$('cs'+n);if(!el)return;const t=el.getBoundingClientRect().top;if(t<70||t>innerHeight*.6)el.scrollIntoView({behavior:reduce?'auto':'smooth',block:'start'})}
function progress(n){$('coProg').querySelectorAll('li').forEach(li=>{const s=+li.dataset.s;li.className=n===5||s<n?'done':s===n?'on':'';if(s===n)li.setAttribute('aria-current','step');else li.removeAttribute('aria-current')})}
function summaryOf(n){
  if(n===1){const ids=[...new Set(S.lines.flatMap(selFor))];return ids.map(id=>short(who(id))).join(', ')+' · '+ids.length+' '+(ids.length===1?'person':'people')}
  if(n===2){const a=address();return (a?[a.label,a.line1,a.city].filter(Boolean).join(', ')+' · ':'')+(S.date?U.fmtDate(S.date,{weekday:'short',day:'numeric',month:'short'})+', '+U.slotLabel(S.slot):'')}
  if(n===3)return S.lines.length+' item'+(S.lines.length>1?'s':'')+' · '+inr(total());
  return '';
}
function summary(){
  const n=S.lines.reduce((a,l)=>a+Math.max(1,count(l)),0),sv=mrp()-total();
  const open=matchMedia('(min-width:1000px)').matches||sum.dataset.open==='1';
  sum.innerHTML=`<details class="co-sumd"${open?' open':''}><summary><span>${ico('i-cart')}Order summary <small>${n} test${n>1?'s':''}</small></span><b>${inr(total())}</b>${ico('i-chevron','co-chev')}</summary>
    <ul class="co-lines">${S.lines.map(l=>{const c=count(l);return `<li><span class="nm">${esc(l.name)}<small>${c>1?c+' × '+inr(l.price):c===1?esc(short(who(selFor(l)[0]))):'Choose who it’s for'}</small></span><b>${inr(l.price*(c||1))}</b></li>`}).join('')}</ul>
    <dl class="co-tot"><div><dt>Item total</dt><dd><s>${inr(mrp())}</s></dd></div>${sv>0?`<div class="sv"><dt>Discount</dt><dd>− ${inr(sv)}</dd></div>`:''}<div><dt>Home sample collection</dt><dd class="free">Free</dd></div><div class="grand"><dt>To pay</dt><dd>${inr(total())}</dd></div></dl>
    <ul class="co-trust"><li>${ico('i-shield')}NABL-accredited lab</li><li>${ico('i-home')}Certified phlebotomist at home</li><li>${ico('i-file')}Reports on WhatsApp, email &amp; your account</li></ul></details>`;
  sum.querySelector('details').addEventListener('toggle',e=>{sum.dataset.open=e.target.open?'1':''});
}
function err(msg){const e=steps.querySelector('.cs.on .cs-err');if(e){e.textContent=msg||'';e.classList.toggle('on',!!msg);if(msg)e.scrollIntoView({behavior:reduce?'auto':'smooth',block:'nearest'})}}

/* ═══ STEP 1 — WHO ═══ */
function step1(){
  const ps=people(),multi=S.lines.length>1;
  return `<p class="cs-lead">Select everyone who needs ${multi?'these tests':'this test'}. Prices are per person and each person gets their own report.</p>
    <div class="who-g" role="group" aria-label="People">${ps.map(p=>{const on=S.all.includes(p.id);return `<button type="button" class="who${on?' on':''}" data-p="${p.id}" aria-pressed="${on}"><span class="who-av">${esc(p.is_self?(U.initials(p.full_name)||'Me'):U.initials(p.full_name))}</span><span class="who-t"><b>${esc(label(p))}</b><small>${esc(p.is_self?'Account holder':[p.relation,p.age?p.age+' yrs':''].filter(Boolean).join(' · '))}</small></span><span class="who-ck">${ico('i-check')}</span></button>`}).join('')}
      <button type="button" class="who who-add" id="whoAdd"${S.adding?' hidden':''}><span class="who-av">${ico('i-plus')}</span><span class="who-t"><b>Add family member</b><small>Parents, spouse, children…</small></span></button></div>
    <form class="who-form" id="whoForm" novalidate${S.adding?'':' hidden'}>
      <div class="mf-row"><div class="mf"><label for="wfName">Full name</label><input id="wfName" maxlength="80" autocomplete="off" placeholder="e.g. Sunita Sharma"></div><div class="mf"><label for="wfRel">Relation</label><select id="wfRel">${A.RELATIONS.filter(r=>r!=='Self').map(r=>`<option>${r}</option>`).join('')}</select></div></div>
      <div class="mf-row"><div class="mf"><label for="wfAge">Age</label><input id="wfAge" type="number" inputmode="numeric" min="0" max="120" placeholder="Years"></div><div class="mf"><span class="mf-l">Gender</span><div class="segc" role="radiogroup" aria-label="Gender">${['female','male','other'].map(g=>`<label><input type="radio" name="wfG" value="${g}"><span>${g[0].toUpperCase()+g.slice(1)}</span></label>`).join('')}</div></div></div>
      <div class="who-form-f"><button type="button" class="btn-s" id="wfCancel">Cancel</button><button type="submit" class="btn-s pri">Add person</button></div>
    </form>
    ${multi?`<label class="sw"><input type="checkbox" id="whoMode"${S.mode==='per'?' checked':''}><span class="sw-t"></span><span>Choose different people for each test</span></label>
      <div class="per"${S.mode==='per'?'':' hidden'}>${S.lines.map(l=>`<div class="per-r"><div class="per-n"><b>${esc(l.name)}</b><small>${inr(l.price)} per person</small></div><div class="per-c">${ps.map(p=>{const on=(S.per[l.key]||[]).includes(p.id);return `<button type="button" class="chip${on?' on':''}" data-k="${esc(l.key)}" data-p="${p.id}" aria-pressed="${on}">${esc(short(p))}</button>`}).join('')}</div></div>`).join('')}</div>`:''}
    <p class="cs-err" role="alert"></p>
    <div class="cs-f"><button type="button" class="co-next" id="n1">Continue to address &amp; slot${ico('i-arrow')}</button></div>`;
}
function bind1(){
  steps.querySelectorAll('.who[data-p]').forEach(b=>b.addEventListener('click',()=>{
    const id=b.dataset.p,i=S.all.indexOf(id);if(i>=0)S.all.splice(i,1);else S.all.push(id);
    b.classList.toggle('on',i<0);b.setAttribute('aria-pressed',i<0);err('');saveDraft();summary();
  }));
  const f=$('whoForm');
  $('whoAdd').addEventListener('click',()=>{S.adding=true;f.hidden=false;$('whoAdd').hidden=true;$('wfName').focus()});
  $('wfCancel').addEventListener('click',()=>{S.adding=false;f.hidden=true;$('whoAdd').hidden=false});
  f.addEventListener('submit',async e=>{
    e.preventDefault();
    const full_name=$('wfName').value.trim(),age=parseInt($('wfAge').value,10),g=f.querySelector('input[name="wfG"]:checked');
    if(full_name.length<2)return err('Please enter the person’s full name.');
    if(!(age>=0&&age<=120))return err('Please enter an age between 0 and 120.');
    if(!g)return err('Please choose a gender.');
    const p={full_name,relation:$('wfRel').value,age,gender:g.value,is_self:false};
    try{
      let saved;
      if(S.session){saved=await api.savePatient(p);S.patients.push(saved)}
      else{saved=Object.assign({id:'g_'+Date.now().toString(36)},p);S.guests.push(saved)}
      S.all.push(saved.id);if(S.mode==='per')S.lines.forEach(l=>{(S.per[l.key]=S.per[l.key]||[]).push(saved.id)});
      S.adding=false;toast(U.firstName(full_name)+' added');render();
    }catch(ex){err(ex.message)}
  });
  const m=$('whoMode');
  if(m)m.addEventListener('change',()=>{S.mode=m.checked?'per':'all';if(S.mode==='per')S.lines.forEach(l=>{if(!S.per[l.key]||!S.per[l.key].length)S.per[l.key]=S.all.slice()});
    steps.querySelectorAll('.chip[data-k]').forEach(c=>{const on=(S.per[c.dataset.k]||[]).includes(c.dataset.p);c.classList.toggle('on',on);c.setAttribute('aria-pressed',on)});steps.querySelector('.per').hidden=S.mode!=='per';steps.querySelector('.who-g').classList.toggle('dim',S.mode==='per');saveDraft();summary()});
  if(S.mode==='per')steps.querySelector('.who-g').classList.add('dim');
  steps.querySelectorAll('.chip[data-k]').forEach(b=>b.addEventListener('click',()=>{
    const k=b.dataset.k,id=b.dataset.p,arr=S.per[k]=S.per[k]||[],i=arr.indexOf(id);if(i>=0)arr.splice(i,1);else arr.push(id);
    b.classList.toggle('on',i<0);b.setAttribute('aria-pressed',i<0);err('');saveDraft();summary();
  }));
  $('n1').addEventListener('click',()=>{
    const bad=S.lines.find(l=>!count(l));
    if(bad)return err(S.mode==='all'?'Select at least one person.':'Choose who “'+bad.name+'” is for.');
    if(S.mode==='per'){const used=new Set(S.lines.flatMap(selFor));S.all=S.all.filter(id=>used.has(id)).concat([...used].filter(id=>!S.all.includes(id)))}
    go(2);
  });
}

/* ═══ STEP 2 — ADDRESS & SLOT ═══ */
function address(){return S.addrId?S.addresses.find(a=>a.id===S.addrId):S.newAddr}
function days(){const out=[],t=new Date();for(let i=0;i<(CFG.BOOKING_DAYS||7);i++){const x=new Date(t.getFullYear(),t.getMonth(),t.getDate()+i);out.push(x)}return out}
function slots(){const out=[],a=CFG.SLOT_START_HOUR||6,z=CFG.SLOT_END_HOUR||22,h=CFG.SLOT_HOURS||2;for(let s=a;s+h<=z;s+=h)out.push(U.pad(s)+':00-'+U.pad(s+h)+':00');return out}
function slotOpen(date,w){if(date!==U.ymd(new Date()))return true;const start=+w.slice(0,2),now=new Date();return start*60>now.getHours()*60+now.getMinutes()+120}
function step2(){
  const saved=S.session?S.addresses:[],showForm=!saved.length||S.addrOpen||(!S.addrId&&S.newAddr);
  const ds=days(),today=U.ymd(new Date());
  if(!S.date||!ds.some(x=>U.ymd(x)===S.date)){S.date=ds.map(U.ymd).find(x=>slots().some(w=>slotOpen(x,w)))}
  const groups=[['Morning','sun',w=>+w.slice(0,2)<12],['Afternoon','clock',w=>+w.slice(0,2)>=12&&+w.slice(0,2)<16],['Evening','moon',w=>+w.slice(0,2)>=16]];
  return `<h3 class="cs-sub">${ico('i-pin')}Collection address</h3>
    ${saved.length?`<div class="ad-pick" role="radiogroup" aria-label="Saved addresses">${saved.map(a=>`<label class="adp${S.addrId===a.id?' on':''}"><input type="radio" name="adp" value="${a.id}"${S.addrId===a.id?' checked':''}><span class="adp-r"></span><span class="adp-t"><b>${esc(a.label||'Address')}${a.is_default?' <em>Default</em>':''}</b><span>${esc([a.line1,a.line2,a.landmark,a.city,a.pincode].filter(Boolean).join(', '))}</span></span></label>`).join('')}
      <label class="adp adp-new${!S.addrId?' on':''}"><input type="radio" name="adp" value=""${!S.addrId?' checked':''}><span class="adp-r"></span><span class="adp-t"><b>${ico('i-plus')}Use a new address</b></span></label></div>`:''}
    <div class="ad-form" id="adForm"${showForm&&!S.addrId?'':' hidden'}>${A.addr.fields(S.newAddr||{label:'Home',city:'Noida'},'co')}</div>
    <h3 class="cs-sub">${ico('i-calendar')}Collection date</h3>
    <div class="dates" role="radiogroup" aria-label="Collection date">${ds.map((x,i)=>{const v=U.ymd(x),open=slots().some(w=>slotOpen(v,w));return `<button type="button" class="date${S.date===v?' on':''}" data-d="${v}" role="radio" aria-checked="${S.date===v}"${open?'':' disabled'}><small>${i===0?'Today':i===1?'Tomorrow':x.toLocaleDateString('en-IN',{weekday:'short'})}</small><b>${x.getDate()}</b><span>${x.toLocaleDateString('en-IN',{month:'short'})}</span></button>`}).join('')}</div>
    <h3 class="cs-sub">${ico('i-clock')}Time slot <small>Phlebotomist arrives within your window · 6 AM – 10 PM, all days</small></h3>
    ${needsFast()?`<p class="fast">${ico('i-leaf')}Some tests need 8–12 hours of fasting — a morning slot (6–10 AM) is easiest. Water is fine.</p>`:''}
    <div class="slots">${groups.map(([g,ic,fn])=>`<div class="slot-g"><span class="slot-l">${ico('i-'+ic)}${g}</span><div class="slot-c">${slots().filter(fn).map(w=>{const open=slotOpen(S.date,w);return `<button type="button" class="slot${S.slot===w&&open?' on':''}" data-w="${w}" role="radio" aria-checked="${S.slot===w}"${open?'':' disabled'}>${esc(U.slotLabel(w))}${+w.slice(0,2)<10&&needsFast()?'<em>Fasting</em>':''}</button>`}).join('')}</div></div>`).join('')}</div>
    ${S.date===today?'<p class="cs-note">Same-day slots need at least 2 hours’ notice.</p>':''}
    <p class="cs-err" role="alert"></p>
    <div class="cs-f"><button type="button" class="co-back">Back</button><button type="button" class="co-next" id="n2">Review booking${ico('i-arrow')}</button></div>`;
}
function bind2(){
  steps.querySelectorAll('input[name="adp"]').forEach(r=>r.addEventListener('change',()=>{
    S.addrId=r.value||null;S.addrOpen=!r.value;
    steps.querySelectorAll('.adp').forEach(l=>l.classList.toggle('on',l.contains(r)));
    $('adForm').hidden=!!S.addrId;if(!S.addrId)$('coL1').focus();saveDraft();err('');
  }));
  steps.querySelectorAll('.date').forEach(b=>b.addEventListener('click',()=>{S.date=b.dataset.d;if(S.slot&&!slotOpen(S.date,S.slot))S.slot=null;captureAddr();render()}));
  steps.querySelectorAll('.slot').forEach(b=>b.addEventListener('click',()=>{S.slot=b.dataset.w;steps.querySelectorAll('.slot').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-checked',x===b)});err('');saveDraft()}));
  steps.querySelectorAll('.co-back').forEach(b=>b.addEventListener('click',()=>{captureAddr();go(1)}));
  $('coPin').addEventListener('input',e=>{e.target.value=e.target.value.replace(/\D/g,'').slice(0,6)});
  $('n2').addEventListener('click',()=>{
    if(!S.addrId){try{S.newAddr=A.addr.read($('adForm'),'co')}catch(ex){return err(ex.message)}}
    if(!S.date||!S.slot)return err('Please pick a collection date and time slot.');
    if(!slotOpen(S.date,S.slot))return err('That slot is no longer available — please pick another.');
    go(3);
  });
}
function captureAddr(){const f=$('adForm');if(!f||f.hidden)return;const v=id=>(f.querySelector('#co'+id)||{}).value||'';S.newAddr={label:v('Label'),pincode:v('Pin'),line1:v('L1'),line2:v('L2'),landmark:v('Lm'),city:v('City')}}

/* ═══ STEP 3 — REVIEW ═══ */
function step3(){
  const a=address(),changed=S.lines.some(l=>l.changed);
  return `<div class="rv">${S.lines.map(l=>{const ids=selFor(l);return `<div class="rv-r"><span class="rv-ic">${ico(l.type==='package'?'i-shield':'i-droplet')}</span><div class="rv-t"><b>${esc(l.name)}</b><small>${esc(l.sub||'')}</small><div class="rv-p">${ids.map(id=>`<span class="chip on sm">${esc(short(who(id)))}</span>`).join('')}</div></div><div class="rv-a"><b>${inr(l.price*ids.length)}</b>${ids.length>1?`<small>${ids.length} × ${inr(l.price)}</small>`:''}${l.was>l.price?`<s>${inr(l.was*ids.length)}</s>`:''}</div></div>`}).join('')}</div>
    ${changed?`<p class="cs-note">${ico('i-help')}Prices were refreshed from our current catalog.</p>`:''}
    <div class="rv-meta"><div>${ico('i-pin')}<span><small>Collection at</small><b>${esc([a.label,a.line1].filter(Boolean).join(' · '))}</b>${esc([a.line2,a.city,a.pincode].filter(Boolean).join(', '))}</span></div><div>${ico('i-calendar')}<span><small>Slot</small><b>${esc(U.fmtDate(S.date,{weekday:'long',day:'numeric',month:'short'}))}</b>${esc(U.slotLabel(S.slot))}</span></div></div>
    <form class="coupon" id="cpForm" novalidate><label for="cpIn" class="sr-only">Coupon code</label><input id="cpIn" placeholder="Have a coupon code?" maxlength="20" autocomplete="off" value="${esc(S.coupon)}"><button type="submit" class="btn-s">Apply</button></form>
    <p class="cp-msg" id="cpMsg" role="status"></p>
    <div class="rv-tot"><span>Total payable</span><b>${inr(total())}</b></div>
    <p class="cs-err" role="alert"></p>
    <div class="cs-f"><button type="button" class="co-back">Back</button><button type="button" class="co-next" id="n3">${S.session?'Continue to payment':'Continue — verify mobile'}${ico('i-arrow')}</button></div>`;
}
function bind3(){
  steps.querySelectorAll('.co-back').forEach(b=>b.addEventListener('click',()=>go(2)));
  $('cpForm').addEventListener('submit',e=>{e.preventDefault();const v=$('cpIn').value.trim().toUpperCase();S.coupon=v;const m=$('cpMsg');
    m.className='cp-msg on';m.innerHTML=v?`${ico('i-help')}Coupons switch on at launch — your best online price is already applied.`:'Enter a code to apply it.';saveDraft()});
  $('n3').addEventListener('click',()=>go(4));
}

/* ═══ STEP 4 — LOGIN (if needed) + PAYMENT ═══ */
function step4(){
  if(!S.session)return `<div class="co-login"><div id="coLogin"></div></div>`;
  const t=inr(total());
  return `<div class="pm" role="radiogroup" aria-label="Payment method">
      <label class="pmo${S.pay==='online'?' on':''}"><input type="radio" name="pm" value="online"${S.pay==='online'?' checked':''}><span class="adp-r"></span><span class="pmo-t"><b>Pay online <em>Instant confirmation</em></b><span>UPI, debit/credit cards, net banking or wallets</span><span class="pmo-ic"><i>UPI</i><i>VISA</i><i>RuPay</i><i>Mastercard</i><i>NetBanking</i></span></span></label>
      <label class="pmo${S.pay==='at_collection'?' on':''}"><input type="radio" name="pm" value="at_collection"${S.pay==='at_collection'?' checked':''}><span class="adp-r"></span><span class="pmo-t"><b>Pay at home collection</b><span>Pay by cash or UPI when the phlebotomist arrives</span></span></label>
    </div>
    <p class="co-terms">${ico('i-lock')}By confirming you agree to our <a href="terms.html" target="_blank" rel="noopener">Terms</a> and <a href="refund.html" target="_blank" rel="noopener">Refund &amp; cancellation policy</a>. Free rescheduling until the phlebotomist is dispatched.</p>
    <p class="cs-err" role="alert"></p>
    <div class="cs-f"><button type="button" class="co-back">Back</button><button type="button" class="co-next co-pay" id="n4">${S.pay==='online'?ico('i-lock')+'Pay '+t+' securely':'Confirm booking · '+t}</button></div>
    ${S.pay==='online'?`<p class="co-rzp">${CFG.DEMO_MODE?'Demo checkout — no money will be charged. ':''}Payments by Razorpay (when live). Card details are never stored by Biocity.</p>`:''}`;
}
function bind4(){
  if(!S.session){
    A.mountLogin($('coLogin'),{title:'Verify your mobile to continue',sub:'We’ll save this booking to your account so you can track it and download reports. Your cart is kept.',onDone:async()=>{
      steps.querySelector('.co-login').classList.add('ld');
      try{await afterLogin()}catch(e){toast(e.message)}
      render();
    }});
    setTimeout(()=>{const i=$('otpPhone');if(i)i.focus({preventScroll:true})},80);
    return;
  }
  steps.querySelectorAll('input[name="pm"]').forEach(r=>r.addEventListener('change',()=>{S.pay=r.value;track('add_payment_info',{payment_type:S.pay,currency:'INR',value:total()});render()}));
  steps.querySelectorAll('.co-back').forEach(b=>b.addEventListener('click',()=>go(3)));
  $('n4').addEventListener('click',place);
}
async function afterLogin(){
  S.session=await api.session();
  await loadAccount();
  const map={},self=S.patients.find(p=>p.is_self);
  if(self)map.g_self=self.id;
  for(const g of S.guests.filter(x=>!x.is_self)){
    const same=S.patients.find(p=>!p.is_self&&p.relation===g.relation&&U.firstName(p.full_name).toLowerCase()===U.firstName(g.full_name).toLowerCase());
    if(same){map[g.id]=same.id;continue}
    const sv=await api.savePatient({full_name:g.full_name,relation:g.relation,age:g.age,gender:g.gender});S.patients.push(sv);map[g.id]=sv.id;
  }
  const re=arr=>[...new Set((arr||[]).map(id=>map[id]||id))];
  S.all=re(S.all);Object.keys(S.per).forEach(k=>{S.per[k]=re(S.per[k])});S.guests=[];
  if(!S.addrId&&S.newAddr){const a=await api.saveAddress(Object.assign({},S.newAddr,{is_default:!S.addresses.length}));S.addresses=await api.listAddresses();S.addrId=a.id;S.newAddr=null}
}

async function place(){
  if(S.busy)return;
  const btn=$('n4');S.busy=true;btn.disabled=true;btn.classList.add('ld');err('');
  try{
    const a=address();
    const draft={items:S.lines.map(l=>({key:l.key,patient_ids:selFor(l)})),slot_date:S.date,slot_window:S.slot,pay_mode:S.pay,coupon:S.coupon||undefined,booking_id:S.booking&&S.booking.booking_id||undefined};
    if(S.addrId)draft.address_id=S.addrId;else draft.address=a;
    const order=await api.createOrder(draft);
    S.booking=order;saveDraft();
    if(order.pay_mode!=='online'){await finish(order,'Pay at collection');return}
    track('add_payment_info',{payment_type:'online',currency:'INR',value:total()});
    const res=CFG.DEMO_MODE?await DemoPay.open(order):await razorpay(order);
    const v=await api.verifyPayment({booking_id:order.booking_id,razorpay_order_id:res.razorpay_order_id,razorpay_payment_id:res.razorpay_payment_id,razorpay_signature:res.razorpay_signature,method:res.method});
    if(!v||!v.ok)throw new A.Error('server','We couldn’t confirm your payment yet. If money was debited, it will be auto-confirmed or refunded — please contact us.');
    await finish(order,res.method||'Online');
  }catch(e){
    S.busy=false;btn.disabled=false;btn.classList.remove('ld');
    if(e.code==='switch_cod'){S.pay='at_collection';render();err('Pay at home selected — tap “Confirm booking” to finish. Your slot is held.');return}
    if(e.code==='dismissed')err('Payment wasn’t completed. Your slot is held — try again or choose “Pay at home collection”.');
    else if(e.code==='auth'){S.session=null;render();toast('Please verify your mobile again')}
    else err(e.message||'Something went wrong. Please try again.');
  }
}
async function finish(order,method){
  const b=await api.getBooking(order.booking_ref).catch(()=>null);
  track('purchase',{transaction_id:order.booking_ref,currency:'INR',value:rupeesOf(order),items:gaItems()});
  B.Cart.clear();dropDraft();S.busy=false;
  confirmation(b||{booking_ref:order.booking_ref,amount:rupeesOf(order),slot_date:S.date,slot_window:S.slot,address:address(),pay_mode:order.pay_mode,payment_status:order.pay_mode==='online'?'paid':'pay_at_collection',payment_method:method,items:S.lines.map(l=>({name:l.name,unit_price:l.price,patients:selFor(l).map(id=>({name:short(who(id))}))}))},false);
}
const rupeesOf=o=>Math.round(o.amount_paise)/100;

/* ---------- live: Razorpay Checkout.js (order created server-side by create-order) ---------- */
async function razorpay(order){
  await A.loadScript('https://checkout.razorpay.com/v1/checkout.js');
  const r=order.razorpay||{};
  return new Promise((resolve,reject)=>{
    const rzp=new window.Razorpay({
      key:r.key_id||CFG.RAZORPAY_KEY_ID,amount:r.amount,currency:r.currency||'INR',order_id:r.order_id,
      name:CFG.BRAND_NAME,description:'Home sample collection · '+order.booking_ref,image:new URL(url('assets/brand/biocity-mark.png'),location.href).href,
      prefill:{name:S.profile&&S.profile.full_name||'',email:S.profile&&S.profile.email||'',contact:S.profile&&S.profile.phone?'+91'+String(S.profile.phone).slice(-10):''},
      notes:{booking_ref:order.booking_ref},theme:{color:CFG.BRAND_COLOR},retry:{enabled:true,max_count:3},
      modal:{confirm_close:true,ondismiss:()=>reject(new A.Error('dismissed','Payment was not completed.'))},
      handler:resp=>resolve(Object.assign({method:'Online'},resp))
    });
    rzp.on('payment.failed',()=>{});
    rzp.open();
  });
}

/* ═══ DEMO PAYMENT SHEET — looks and behaves like a hosted checkout; nothing is charged or stored ═══ */
const BANKS=[['SBI','State Bank of India','#1a4f9c'],['HDFC','HDFC Bank','#004c8f'],['ICICI','ICICI Bank','#b02a30'],['AXIS','Axis Bank','#97144d'],['KOTAK','Kotak Mahindra Bank','#ed1c24'],['YES','Yes Bank','#0060aa']];
const MORE_BANKS=['Bank of Baroda','Canara Bank','IDFC FIRST Bank','IndusInd Bank','Punjab National Bank','Union Bank of India','Federal Bank','AU Small Finance Bank'];
const UPI_APPS=[['GPay','Google Pay','#4285f4'],['PhPe','PhonePe','#5f259f'],['Paytm','Paytm','#00b9f1'],['BHIM','BHIM','#f47b20']];
const WALLETS=[['Paytm','Paytm Wallet','#00b9f1'],['PhPe','PhonePe Wallet','#5f259f'],['aPay','Amazon Pay','#ff9900'],['MobiK','MobiKwik','#2f5bea'],['FreeC','Freecharge','#f05a28'],['Airtel','Airtel Payments','#e40000']];
const luhn=n=>{let s=0,alt=false;for(let i=n.length-1;i>=0;i--){let x=+n[i];if(alt){x*=2;if(x>9)x-=9}s+=x;alt=!alt}return s%10===0};
const brandOf=n=>/^3[47]/.test(n)?'amex':/^(5[1-5]|2[2-7])/.test(n)?'mastercard':/^4/.test(n)?'visa':/^(60|65|81|82|508|353|356)/.test(n)?'rupay':/^(36|38|30[0-5])/.test(n)?'diners':'';
const BRAND_NAME={visa:'VISA',mastercard:'Mastercard',rupay:'RuPay',amex:'AMEX',diners:'Diners'};
function qrSvg(seed){
  let h=2166136261;for(const ch of seed)h=Math.imul(h^ch.charCodeAt(0),16777619);
  const N=25,cell=[];for(let i=0;i<N*N;i++){h^=h<<13;h^=h>>>17;h^=h<<5;cell.push((h>>>0)%100<47)}
  const finder=(x,y)=>`<rect x="${x}" y="${y}" width="7" height="7" rx="1.6" fill="none" stroke="currentColor" stroke-width="1"/><rect x="${x+2}" y="${y+2}" width="3" height="3" rx=".8"/>`;
  const inF=(x,y)=>(x<8&&y<8)||(x>N-9&&y<8)||(x<8&&y>N-9);
  let r='';for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(cell[y*N+x]&&!inF(x,y))r+=`<rect x="${x}" y="${y}" width="1" height="1"/>`;
  return `<svg viewBox="-1 -1 ${N+2} ${N+2}" aria-hidden="true" fill="currentColor"><g transform="translate(.5 .5)">${finder(0,0)}${finder(N-7,0)}${finder(0,N-7)}</g>${r}</svg>`;
}
const DemoPay={
  open(order){
    return new Promise((resolve,reject)=>{
      const amt=inr(rupeesOf(order)),ret=d.activeElement;
      d.body.insertAdjacentHTML('beforeend',`<div class="pay" id="pay" role="dialog" aria-modal="true" aria-labelledby="payT">
        <div class="pay-card">
          <div class="pay-demo">${ico('i-help')}Demo checkout — no money will be charged</div>
          <header class="pay-h"><img class="pay-logo" src="${url('assets/brand/biocity-mark.png')}" alt="" width="40" height="40"><div class="pay-who"><b id="payT">${esc(CFG.BRAND_NAME)}</b><span>Booking ${esc(order.booking_ref)}</span></div><div class="pay-amt"><small>Amount</small><b>${amt}</b></div><button type="button" class="pay-x" aria-label="Cancel payment">${ico('i-x')}</button></header>
          <div class="pay-body">
            <nav class="pay-m" role="tablist" aria-label="Payment methods">
              <button type="button" role="tab" data-m="upi" class="on" aria-selected="true">${ico('i-qr')}<span><b>UPI</b><small>GPay, PhonePe, Paytm</small></span></button>
              <button type="button" role="tab" data-m="card" aria-selected="false">${ico('i-card')}<span><b>Cards</b><small>Credit, debit, RuPay</small></span></button>
              <button type="button" role="tab" data-m="nb" aria-selected="false">${ico('i-bank')}<span><b>Netbanking</b><small>All major banks</small></span></button>
              <button type="button" role="tab" data-m="wal" aria-selected="false">${ico('i-wallet')}<span><b>Wallets</b><small>Paytm, Amazon Pay…</small></span></button>
            </nav>
            <div class="pay-p">
              <section class="pp on" data-p="upi" role="tabpanel">
                <h4>Pay with a UPI app</h4>
                <div class="tiles">${UPI_APPS.map(([s,n,c])=>`<button type="button" class="tile" data-app="${esc(n)}"><i style="--c:${c}">${esc(s)}</i><span>${esc(n)}</span></button>`).join('')}</div>
                <div class="pay-or"><span>or pay using UPI ID</span></div>
                <form class="pay-row" data-f="upi" novalidate><input id="pUpi" placeholder="yourname@okbank" autocomplete="off" autocapitalize="none" spellcheck="false" aria-label="UPI ID"><button type="submit" class="pay-btn">Verify &amp; pay</button></form>
                <p class="pay-e" role="alert"></p>
                <div class="qr"><div class="qr-c">${qrSvg(order.booking_ref)}<span class="qr-tag">DEMO</span></div><div><b>Scan &amp; pay</b><span>Scan with any UPI app. This demo QR can’t receive money.</span><button type="button" class="btn-s" data-scan="1">Simulate scan</button></div></div>
                <p class="pay-hint">Demo: any valid UPI ID succeeds. Use <code>fail@demo</code> to see a failed payment.</p>
              </section>
              <section class="pp" data-p="card" role="tabpanel">
                <div class="cardv"><div class="cardv-in"><span class="cardv-chip"></span><span class="cardv-br" id="pBr"></span><b class="cardv-no" id="pNoV">•••• •••• •••• ••••</b><div class="cardv-f"><span id="pNmV">NAME ON CARD</span><span id="pExV">MM/YY</span></div></div></div>
                <form class="pay-card-f" data-f="card" novalidate>
                  <div class="pf"><label for="pNo">Card number</label><div class="pf-in"><input id="pNo" inputmode="numeric" autocomplete="off" placeholder="1234 5678 9012 3456" maxlength="23"><span class="pf-br" id="pBr2"></span></div></div>
                  <div class="pf-row"><div class="pf"><label for="pEx">Expiry</label><input id="pEx" inputmode="numeric" autocomplete="off" placeholder="MM / YY" maxlength="7"></div><div class="pf"><label for="pCv">CVV</label><input id="pCv" inputmode="numeric" autocomplete="off" placeholder="•••" maxlength="4" type="password"></div></div>
                  <div class="pf"><label for="pNm">Name on card</label><input id="pNm" autocomplete="off" maxlength="40" placeholder="As printed on the card"></div>
                  <p class="pay-e" role="alert"></p>
                  <button type="submit" class="pay-btn wide">${ico('i-lock')}Pay ${amt}</button>
                </form>
                <p class="pay-hint">Demo: <code>4111 1111 1111 1111</code> succeeds, <code>4000 0000 0000 0002</code> is declined. Any future expiry and CVV. Card details stay on this page and are never stored.</p>
              </section>
              <section class="pp" data-p="nb" role="tabpanel">
                <h4>Popular banks</h4>
                <div class="tiles banks">${BANKS.map(([s,n,c])=>`<button type="button" class="tile" data-bank="${esc(n)}"><i style="--c:${c}">${esc(s)}</i><span>${esc(n.replace(/ Bank$/,''))}</span></button>`).join('')}</div>
                <div class="pf"><label for="pBank">All banks</label><select id="pBank"><option value="">Select your bank</option>${BANKS.map(b=>b[1]).concat(MORE_BANKS).sort().map(n=>`<option>${esc(n)}</option>`).join('')}</select></div>
                <p class="pay-e" role="alert"></p>
                <button type="button" class="pay-btn wide" data-go="nb">${ico('i-lock')}Pay ${amt}</button>
              </section>
              <section class="pp" data-p="wal" role="tabpanel">
                <h4>Choose a wallet</h4>
                <div class="tiles">${WALLETS.map(([s,n,c])=>`<button type="button" class="tile" data-wal="${esc(n)}"><i style="--c:${c}">${esc(s)}</i><span>${esc(n)}</span></button>`).join('')}</div>
                <p class="pay-e" role="alert"></p>
                <button type="button" class="pay-btn wide" data-go="wal">${ico('i-lock')}Pay ${amt}</button>
              </section>
            </div>
          </div>
          <footer class="pay-f"><span>${ico('i-lock')}Secured checkout · Payments by Razorpay (when live)</span><label class="pay-sim"><input type="checkbox" id="pSim"><span class="sw-t"></span>Simulate failure</label></footer>
          <div class="pay-st" aria-live="assertive" hidden></div>
        </div></div>`);
      const m=$('pay'),card=m.querySelector('.pay-card'),stEl=m.querySelector('.pay-st');
      let busy=false,choice={nb:'',wal:''},settled=false;
      lockOn(true);
      requestAnimationFrame(()=>m.classList.add('on'));
      setTimeout(()=>{const f=m.querySelector('.pay-m .on');if(f)f.focus()},80);

      function close(fn){m.classList.remove('on');lockOn(false);setTimeout(()=>{m.remove();if(ret&&ret.focus)ret.focus({preventScroll:true})},reduce?0:380);if(!settled){settled=true;fn()}}
      function lockOn(on){B.lock('pay',on)}
      const perr=(sec,msg)=>{const e=m.querySelector(`.pp[data-p="${sec}"] .pay-e`);e.textContent=msg||'';e.classList.toggle('on',!!msg)};
      function tab(k){m.querySelectorAll('.pay-m button').forEach(b=>{const on=b.dataset.m===k;b.classList.toggle('on',on);b.setAttribute('aria-selected',on)});m.querySelectorAll('.pp').forEach(p=>p.classList.toggle('on',p.dataset.p===k))}
      m.querySelectorAll('.pay-m button').forEach(b=>b.addEventListener('click',()=>tab(b.dataset.m)));
      m.querySelector('.pay-x').addEventListener('click',()=>{if(busy)return;close(()=>reject(new A.Error('dismissed','Payment was not completed.')))});
      m.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();if(!busy)close(()=>reject(new A.Error('dismissed','Payment was not completed.')))}else if(e.key==='Tab')B.trap(card,e)});

      function state(kind,o){
        stEl.hidden=false;stEl.className='pay-st '+kind;
        if(kind==='proc')stEl.innerHTML=`<div class="ps-spin" aria-hidden="true"></div><b>${esc(o.title)}</b><span>${esc(o.sub)}</span>${o.bar?'<div class="ps-bar"><i></i></div>':''}<small>Please don’t close this window.</small>`;
        else if(kind==='ok')stEl.innerHTML=`<svg class="ps-ok" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-15"/></svg><b>Payment successful</b><span>${amt} paid via ${esc(o.method)}</span><small>Confirming your booking…</small>`;
        else stEl.innerHTML=`<svg class="ps-bad" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M18 18l16 16M34 18L18 34"/></svg><b>Payment failed</b><span>${esc(o.reason)}</span><small>No money was deducted. If it was, it will be refunded automatically.</small>
          <div class="ps-acts"><button type="button" class="pay-btn" data-retry="1">${ico('i-refresh')}Try again</button><button type="button" class="btn-s" data-cod="1">Pay at home instead</button></div>`;
        if(kind==='bad'){stEl.querySelector('[data-retry]').addEventListener('click',()=>{stEl.hidden=true;busy=false;m.querySelector('.pay-m .on').focus()});
          stEl.querySelector('[data-cod]').addEventListener('click',()=>{close(()=>reject(new A.Error('switch_cod','Switching to pay at collection.')))});setTimeout(()=>stEl.querySelector('[data-retry]').focus(),60)}
      }
      function pay(method,shouldFail,proc,reason){
        if(busy)return;busy=true;
        const fail=shouldFail||$('pSim').checked;
        state('proc',proc);
        setTimeout(()=>{
          if(fail){
            state('bad',{reason:reason||'Your bank declined this transaction. Please try another method.'});
            api.paymentFailed(order.booking_id,reason||'declined').catch(()=>{});
            return;
          }
          state('ok',{method});
          setTimeout(()=>close(()=>resolve({method,razorpay_order_id:order.razorpay&&order.razorpay.order_id,razorpay_payment_id:'pay_demo_'+Math.random().toString(36).slice(2,12),razorpay_signature:'demo'})),reduce?400:1500);
        },proc.ms||1900);
      }

      m.querySelectorAll('[data-app]').forEach(b=>b.addEventListener('click',()=>pay('UPI · '+b.dataset.app,false,{title:'Opening '+b.dataset.app+'…',sub:'Approve the payment request of '+amt+' in the app.',bar:true,ms:2600})));
      m.querySelector('[data-scan]').addEventListener('click',()=>pay('UPI QR',false,{title:'Waiting for payment…',sub:'Complete the payment in your UPI app.',bar:true,ms:2400}));
      m.querySelector('[data-f="upi"]').addEventListener('submit',e=>{e.preventDefault();const v=$('pUpi').value.trim().toLowerCase();
        if(!/^[a-z0-9.\-_]{2,256}@[a-z][a-z0-9]{1,63}$/.test(v)){perr('upi','Enter a valid UPI ID, e.g. name@okbank');$('pUpi').focus();return}perr('upi','');
        pay('UPI · '+v,/^fail@/.test(v),{title:'Request sent to '+v,sub:'Open your UPI app and approve '+amt+'.',bar:true,ms:2600},'The UPI request was declined by the payer’s bank.')});

      const no=$('pNo'),ex=$('pEx'),cv=$('pCv'),nm=$('pNm');
      no.addEventListener('input',()=>{const raw=no.value.replace(/\D/g,'').slice(0,19),br=brandOf(raw);
        no.value=br==='amex'?raw.replace(/^(\d{0,4})(\d{0,6})(\d{0,5}).*/,(_,a,b,c)=>[a,b,c].filter(Boolean).join(' ')):raw.replace(/(\d{4})(?=\d)/g,'$1 ');
        cv.maxLength=br==='amex'?4:3;
        const lbl=BRAND_NAME[br]||'';$('pBr').textContent=lbl;$('pBr2').textContent=lbl;$('pBr2').className='pf-br'+(br?' on '+br:'');m.querySelector('.cardv').dataset.brand=br;
        $('pNoV').textContent=(no.value||'•••• •••• •••• ••••').padEnd(19,'•').replace(/\d(?=.{5})/g,'•');perr('card','')});
      ex.addEventListener('input',e=>{let v=ex.value.replace(/\D/g,'').slice(0,4);if(v.length===1&&+v>1)v='0'+v;ex.value=v.length>2?v.slice(0,2)+' / '+v.slice(2):(v.length===2&&e.inputType!=='deleteContentBackward'?v+' / ':v);$('pExV').textContent=v.length>2?v.slice(0,2)+'/'+v.slice(2):'MM/YY'});
      cv.addEventListener('input',()=>{cv.value=cv.value.replace(/\D/g,'')});
      cv.addEventListener('focus',()=>m.querySelector('.cardv').classList.add('flip'));cv.addEventListener('blur',()=>m.querySelector('.cardv').classList.remove('flip'));
      nm.addEventListener('input',()=>{$('pNmV').textContent=nm.value.toUpperCase()||'NAME ON CARD'});
      m.querySelector('[data-f="card"]').addEventListener('submit',e=>{e.preventDefault();
        const n=no.value.replace(/\D/g,''),br=brandOf(n),[mm,yy]=ex.value.split('/').map(x=>parseInt(x,10)),now=new Date(),exp=new Date(2000+yy,mm,0,23,59);
        if(n.length<13||!luhn(n)){perr('card','That card number doesn’t look right.');no.focus();return}
        if(!(mm>=1&&mm<=12)||!(yy>=0)||exp<now){perr('card','Enter a valid expiry date in the future.');ex.focus();return}
        if(cv.value.length!==(br==='amex'?4:3)){perr('card','Enter the '+(br==='amex'?4:3)+'-digit CVV.');cv.focus();return}
        if(nm.value.trim().length<2){perr('card','Enter the name printed on the card.');nm.focus();return}
        perr('card','');
        const label=(BRAND_NAME[br]||'Card')+' •••• '+n.slice(-4);
        no.value='';cv.value='';
        pay(label,n==='4000000000000002',{title:'Verifying with your bank…',sub:'Securely authorising '+amt+' (3-D Secure).',ms:2200},'Card declined by the issuing bank (demo code 4000 0000 0000 0002).');
      });

      m.querySelectorAll('[data-bank]').forEach(b=>b.addEventListener('click',()=>{choice.nb=b.dataset.bank;$('pBank').value=b.dataset.bank;m.querySelectorAll('[data-bank]').forEach(x=>x.classList.toggle('on',x===b));perr('nb','')}));
      $('pBank').addEventListener('change',e=>{choice.nb=e.target.value;m.querySelectorAll('[data-bank]').forEach(x=>x.classList.toggle('on',x.dataset.bank===choice.nb));perr('nb','')});
      m.querySelector('[data-go="nb"]').addEventListener('click',()=>{if(!choice.nb){perr('nb','Choose your bank to continue.');return}pay('Netbanking · '+choice.nb,false,{title:'Redirecting to '+choice.nb+'…',sub:'Log in to your bank to authorise '+amt+'.',bar:true,ms:2400})});
      m.querySelectorAll('[data-wal]').forEach(b=>b.addEventListener('click',()=>{choice.wal=b.dataset.wal;m.querySelectorAll('[data-wal]').forEach(x=>x.classList.toggle('on',x===b));perr('wal','')}));
      m.querySelector('[data-go="wal"]').addEventListener('click',()=>{if(!choice.wal){perr('wal','Choose a wallet to continue.');return}pay(choice.wal,false,{title:'Connecting to '+choice.wal+'…',sub:'Confirm '+amt+' in your wallet.',ms:2000})});
    });
  }
};

/* ═══ CONFIRMATION ═══ */
function confirmation(b,reload){
  $('coGrid').classList.add('solo');sum.hidden=true;progress(5);
  $('coTitle').textContent=b.payment_status==='paid'||b.pay_mode==='online'?'Booking confirmed':'Booking received';
  if(!reload)history.replaceState(null,'','checkout.html?booking='+encodeURIComponent(b.booking_ref));
  const a=b.address||{},names=[...new Set((b.items||[]).flatMap(i=>(i.patients||[]).map(p=>p.name)))];
  const paid=b.payment_status==='paid',when=U.fmtDate(b.slot_date,{weekday:'long',day:'numeric',month:'long'})+', '+U.slotLabel(b.slot_window);
  const share=`My Biocity Healthcare home sample collection is booked for ${when}. Booking ID: ${b.booking_ref}.`;
  steps.innerHTML=`<div class="cf"><svg class="cf-ok" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-15"/></svg>
    <h2>${paid?'You’re all set!':'Booking received'}</h2><p class="cf-sub">${paid?'Payment received. ':''}We’ll send a confirmation on ${esc(A.cfg.OTP_CHANNEL==='whatsapp'?'WhatsApp':'SMS')} and assign a phlebotomist shortly.</p>
    <div class="cf-id"><small>Booking ID</small><b>${esc(b.booking_ref)}</b><button type="button" class="ib" id="cfCopy" aria-label="Copy booking ID">${ico('i-file')}</button></div>
    <dl class="cf-g">
      <div><dt>${ico('i-calendar')}Collection slot</dt><dd>${esc(when)}</dd></div>
      <div><dt>${ico('i-pin')}Address</dt><dd>${esc([a.line1,a.line2,a.city,a.pincode].filter(Boolean).join(', '))}</dd></div>
      <div><dt>${ico('i-users')}Patients</dt><dd>${esc(names.join(', '))}</dd></div>
      <div><dt>${ico('i-wallet')}Amount</dt><dd>${inr(b.amount)} · <span class="pill ${paid?'ok':'info'}">${paid?'Paid'+(b.payment_method?' · '+esc(b.payment_method):''):'Pay at collection'}</span></dd></div>
    </dl>
    <ul class="cf-items">${(b.items||[]).map(i=>`<li><span>${esc(i.name)}<small>${esc((i.patients||[]).map(p=>p.name).join(', '))}</small></span><b>${inr(i.unit_price*(i.patients||[]).length)}</b></li>`).join('')}</ul>
    <div class="cf-acts"><button type="button" class="btn-s" id="cfIcs">${ico('i-calendar')}Add to calendar</button><a class="btn-s" href="https://wa.me/?text=${encodeURIComponent(share)}" target="_blank" rel="noopener">${ico('i-wa')}Share on WhatsApp</a><a class="btn-s pri" href="account.html#bookings">${ico('i-arrow')}View my bookings</a></div>
    <p class="cf-prep">${ico('i-leaf')}Fasting tests? Have only water for 8–12 hours before your slot. Keep a photo ID handy for the phlebotomist.</p>
    ${A.demo?'<p class="cf-demo">Demo booking — saved in this browser only. No sample will be collected.</p>':''}</div>`;
  $('cfIcs').addEventListener('click',()=>ics(b,names));
  $('cfCopy').addEventListener('click',()=>{(navigator.clipboard?navigator.clipboard.writeText(b.booking_ref):Promise.reject()).then(()=>toast('Booking ID copied')).catch(()=>toast(b.booking_ref))});
  scrollTo({top:0,behavior:reduce?'auto':'smooth'});
}
function ics(b,names){
  const [y,mo,dd]=b.slot_date.split('-').map(Number),h1=+b.slot_window.slice(0,2),h2=+b.slot_window.slice(6,8);
  const z=h=>{const t=new Date(Date.UTC(y,mo-1,dd,h,0)-330*60000);return t.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')};
  const e=s=>String(s||'').replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/[,;]/g,m=>'\\'+m);
  const a=b.address||{},stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
  const body=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Biocity Healthcare//Home collection//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH','BEGIN:VEVENT',
    'UID:'+b.booking_ref+'@biocityhealthcare.com','DTSTAMP:'+stamp,'DTSTART:'+z(h1),'DTEND:'+z(h2),
    'SUMMARY:'+e('Biocity home sample collection ('+b.booking_ref+')'),
    'DESCRIPTION:'+e('Booking '+b.booking_ref+'\nPatients: '+names.join(', ')+'\nTests: '+(b.items||[]).map(i=>i.name).join(', ')+'\nFasting tests: water only for 8–12 hours before.\nHelp: '+A.cfg.SUPPORT_PHONE),
    'LOCATION:'+e([a.line1,a.line2,a.city,a.pincode].filter(Boolean).join(', ')),
    'BEGIN:VALARM','TRIGGER:-PT12H','ACTION:DISPLAY','DESCRIPTION:'+e('Biocity sample collection tomorrow — remember to fast if required'),'END:VALARM','END:VEVENT','END:VCALENDAR'];
  const blob=new Blob([body.join('\r\n')+'\r\n'],{type:'text/calendar;charset=utf-8'}),link=d.createElement('a');
  link.href=URL.createObjectURL(blob);link.download='biocity-'+b.booking_ref+'.ics';d.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),2000);
}

boot().catch(e=>{steps.innerHTML=empty('Something went wrong',e.message||'Please refresh the page.')});
})();
