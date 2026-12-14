/* ═══ BIOCITY — My Account (pages/account.html): reports + trends · bookings + timeline · family · profile ═══ */
(function(){
'use strict';
const A=window.BioAccount,B=window.BIO;if(!A||!B)return;
const d=document,$=id=>d.getElementById(id);
const {esc,ico,url,inr,toast}=B,U=A.util,api=A.api;
const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;

const MARKERS={
  hba1c:{label:'HbA1c',unit:'%',lo:4,hi:5.6,dp:1,lowerBetter:true,note:'Below 5.7% is normal. 5.7–6.4% is the pre-diabetes range.'},
  vitd:{label:'Vitamin D',unit:'ng/mL',lo:30,hi:100,dp:1,lowerBetter:false,note:'30–100 ng/mL is sufficient. Below 20 ng/mL is deficient.'},
  chol:{label:'Total cholesterol',unit:'mg/dL',lo:0,hi:200,dp:0,lowerBetter:true,note:'Below 200 mg/dL is desirable for adults.'}
};
const RSTAT={ready:['Ready','ok'],processing:['Processing','warn'],sample_collected:['Sample collected','info']};
const BSTAT={pending_payment:['Payment pending','warn'],booked:['Booked','info'],phlebo_assigned:['Phlebotomist assigned','info'],sample_collected:['Sample collected','info'],in_lab:['In lab','warn'],report_ready:['Report ready','ok'],cancelled:['Cancelled','bad']};
const PAY={paid:['Paid online','ok'],pay_at_collection:['Pay at collection','info'],pending:['Awaiting payment','warn'],failed:['Payment failed','bad'],refunded:['Refunded','info'],partially_refunded:['Partly refunded','info']};
const S={profile:null,patients:[],addresses:[],bookings:[],reports:[],tab:'reports',who:'all',marker:'hba1c'};
const main=$('accMain');

const pill=(t,c)=>`<span class="pill ${c}">${esc(t)}</span>`;
const pname=p=>p?(p.is_self?(p.full_name?p.full_name+' (You)':'You'):p.full_name):'Unknown';
const pshort=p=>p?(p.is_self?'You':U.firstName(p.full_name)):'—';
const patient=id=>S.patients.find(p=>p.id===id);
const fail=e=>{toast(e&&e.message||'Something went wrong');if(e&&e.code==='auth')setTimeout(()=>location.replace('login.html?next=account.html'),900)};

/* ---------- boot ---------- */
async function boot(){
  if(!await A.requireLogin())return;
  try{
    [S.profile,S.patients,S.addresses,S.bookings,S.reports]=await Promise.all([api.getProfile(),api.listPatients(),api.listAddresses(),api.listBookings(),api.listReports()]);
  }catch(e){main.innerHTML=`<div class="acc-empty">${ico('i-help')}<b>We couldn’t load your account</b><span>${esc(e.message)}</span><button class="btn-s pri" type="button" onclick="location.reload()">Try again</button></div>`;if(e.code==='auth')fail(e);return}
  A.setHint(S.profile);
  head();route();
  addEventListener('hashchange',route);
  $('accLogout').addEventListener('click',logout);
  let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(S.tab==='reports')chart()},150)},{passive:true});
}
function head(){
  const p=S.profile,n=p.full_name||'there';
  $('accHead').innerHTML=`<div class="acc-hi"><span class="acc-av">${esc(U.initials(p.full_name)||'Me')}</span><div><h1>Hi, ${esc(U.firstName(n))}</h1><span>${esc(U.maskPhone(p.phone))} · ${S.patients.length} ${S.patients.length===1?'profile':'family profiles'}${A.demo?' · <em class="demo-tag">Demo data</em>':''}</span></div></div>
    <a class="btn-s pri" href="catalog.html">${ico('i-plus')}Book a test</a>`;
}
function route(){
  const t=(location.hash||'#reports').slice(1);
  S.tab=['reports','bookings','family','profile'].includes(t)?t:'reports';
  $('accNav').querySelectorAll('[data-tab]').forEach(a=>{const on=a.dataset.tab===S.tab;a.classList.toggle('on',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  ({reports,bookings,family,profile})[S.tab]();
  main.classList.remove('in');void main.offsetWidth;main.classList.add('in');
}

/* ═══ MY REPORTS ═══ */
function reports(){
  const counts=S.patients.map(p=>[p,S.reports.filter(r=>r.patient_id===p.id).length]).filter(x=>x[1]);
  if(S.who!=='all'&&!patient(S.who))S.who='all';
  const list=S.reports.filter(r=>S.who==='all'||r.patient_id===S.who);
  const groups=S.patients.map(p=>[p,list.filter(r=>r.patient_id===p.id)]).filter(g=>g[1].length);
  main.innerHTML=`<div class="acc-sec-h"><div><h2>My Reports</h2><p>Reports for you and your family. PDFs unlock as soon as a pathologist signs them off.</p></div></div>
    <div class="chips" role="group" aria-label="Filter by family member"><button type="button" data-who="all" class="${S.who==='all'?'on':''}" aria-pressed="${S.who==='all'}">Everyone <small>${S.reports.length}</small></button>${counts.map(([p,n])=>`<button type="button" data-who="${p.id}" class="${S.who===p.id?'on':''}" aria-pressed="${S.who===p.id}"><span class="cav">${esc(U.initials(p.full_name)||'Me')}</span>${esc(pshort(p))}${p.is_self?'':` <em>${esc(p.relation)}</em>`} <small>${n}</small></button>`).join('')}</div>
    <div class="trend" id="trend"></div>
    ${groups.length?groups.map(([p,rs])=>`<div class="rp-g"><h3 class="rp-gh"><span class="cav">${esc(U.initials(p.full_name)||'Me')}</span>${esc(pname(p))}${p.is_self?'':`<em>${esc(p.relation)}${p.age?' · '+p.age+' yrs':''}</em>`}</h3><div class="rp-list">${rs.map(rcard).join('')}</div></div>`).join('')
      :`<div class="acc-empty">${ico('i-file')}<b>No reports yet</b><span>Reports from your bookings will appear here.</span><a class="btn-s pri" href="catalog.html">Book a test</a></div>`}`;
  main.querySelectorAll('[data-who]').forEach(b=>b.addEventListener('click',()=>{S.who=b.dataset.who;reports()}));
  main.querySelectorAll('[data-rv]').forEach(b=>b.addEventListener('click',()=>openReport(b.dataset.rv,false,b)));
  main.querySelectorAll('[data-rd]').forEach(b=>b.addEventListener('click',()=>openReport(b.dataset.rd,true,b)));
  chart();
}
function rcard(r){
  const [st,c]=RSTAT[r.status]||[r.status,'info'],ready=r.status==='ready'&&r.pdf;
  const mk=Object.keys(MARKERS).filter(k=>r.markers&&r.markers[k]).map(k=>{const m=MARKERS[k],v=r.markers[k].value,out=v<m.lo||v>m.hi;return `<span class="mk${out?' out':''}">${esc(m.label)} <b>${(+v).toFixed(m.dp)}${m.unit==='%'?'%':' '+m.unit}</b></span>`}).join('');
  return `<article class="rp${ready?'':' wait'}"><span class="rp-ic">${ico('i-file')}</span>
    <div class="rp-tx"><b>${esc(r.title)}</b><span>${esc(U.fmtDate(r.report_date))}${r.booking_ref?' · Booking '+esc(r.booking_ref):''}</span>${mk?`<div class="mks">${mk}</div>`:''}</div>
    <div class="rp-st">${pill(st,c)}</div>
    <div class="rp-act">${ready?`<button type="button" class="btn-s" data-rv="${r.id}">${ico('i-eye')}View</button><button type="button" class="btn-s pri" data-rd="${r.id}">${ico('i-download')}Download PDF</button>`:`<span class="rp-wait">${ico('i-clock')}${r.status==='processing'?'Usually ready within 24 hours':'Being transported to the lab'}</span>`}</div></article>`;
}
async function openReport(id,download,btn){
  const r=S.reports.find(x=>x.id===id);if(!r)return;
  const w=download||A.demo?null:window.open('about:blank','_blank');
  btn.disabled=true;
  try{
    const link=await api.reportUrl(r,download);if(!link)throw new Error('This report isn’t available yet.');
    if(download){const a=d.createElement('a');a.href=link;a.download=(r.title+' '+r.report_date).replace(/[^\w-]+/g,'-')+'.pdf';a.rel='noopener';d.body.appendChild(a);a.click();a.remove();toast('Downloading report')}
    else if(w){w.opener=null;w.location.href=link}
    else window.open(link,'_blank','noopener');
  }catch(e){if(w)w.close();fail(e)}
  finally{btn.disabled=false}
}

/* trend chart — dependency-free inline SVG */
function chart(){
  const box=$('trend');if(!box)return;
  const p=S.who==='all'?S.patients.find(x=>x.is_self&&S.reports.some(r=>r.patient_id===x.id&&r.status==='ready'))||S.patients.find(x=>S.reports.some(r=>r.patient_id===x.id&&r.status==='ready')):patient(S.who);
  const m=MARKERS[S.marker],fmt=v=>(+v).toFixed(m.dp);
  const pts=p?S.reports.filter(r=>r.patient_id===p.id&&r.status==='ready'&&r.markers&&r.markers[S.marker]).map(r=>({t:U.parseYmd(r.report_date).getTime(),v:+r.markers[S.marker].value,date:r.report_date})).sort((a,b)=>a.t-b.t):[];
  const seg=`<div class="seg" role="group" aria-label="Marker">${Object.keys(MARKERS).map(k=>`<button type="button" data-mk="${k}" class="${k===S.marker?'on':''}" aria-pressed="${k===S.marker}">${esc(MARKERS[k].label)}</button>`).join('')}</div>`;
  const headHTML=`<div class="trend-h"><div><b>${ico('i-trend')}Health trends</b><span>${p?esc(pname(p))+' · '+pts.length+' result'+(pts.length===1?'':'s'):'No completed reports yet'}</span></div>${seg}</div>`;
  if(pts.length<2){
    box.innerHTML=headHTML+`<div class="trend-empty">${ico('i-activity')}<span>${pts.length?'One result so far — your trend line appears after the next report with '+esc(m.label)+'.':'No '+esc(m.label)+' results yet for this person.'}</span></div>`;
  }else{
    const svgFor=(W,H)=>{
    const pl=42,pr=18,pt=22,pb=34,vals=pts.map(x=>x.v),vMin=Math.min(...vals),vMax=Math.max(...vals),lo0=Math.min(vMin,m.lo>0&&vMin<m.lo*1.15?m.lo:Infinity),hi0=Math.max(vMax,vMax>m.hi*.85&&m.hi<vMax*1.5?m.hi:0);
    const span=(hi0-lo0)||1,yMin=Math.max(0,lo0-span*.18),yMax=hi0+span*.18;
    const t0=pts[0].t,t1=pts[pts.length-1].t,X=t=>pl+(t1===t0?.5:(t-t0)/(t1-t0))*(W-pl-pr),Y=v=>pt+(1-(v-yMin)/(yMax-yMin))*(H-pt-pb);
    const line=pts.map((x,i)=>(i?'L':'M')+X(x.t).toFixed(1)+' '+Y(x.v).toFixed(1)).join(' ');
    const area=line+` L${X(t1).toFixed(1)} ${H-pb} L${X(t0).toFixed(1)} ${H-pb} Z`;
    const by=Y(Math.min(m.hi,yMax)),bh=Y(Math.max(m.lo,yMin))-by;
    const ticks=[0,1,2,3].map(i=>yMin+(yMax-yMin)*i/3);
    return `<svg class="tchart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(m.label)} trend: ${pts.map(x=>U.fmtDate(x.date,{month:'short',year:'numeric'})+' '+fmt(x.v)+' '+m.unit).join(', ')}">
      <defs><linearGradient id="tgA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".28"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient>
      <linearGradient id="tgL" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="var(--accent2)"/><stop offset="1" stop-color="var(--accent)"/></linearGradient></defs>
      ${bh>0?`<rect class="tband" x="${pl}" y="${by.toFixed(1)}" width="${W-pl-pr}" height="${bh.toFixed(1)}" rx="6"/>${m.hi<yMax?`<line class="tband-e" x1="${pl}" x2="${W-pr}" y1="${by.toFixed(1)}" y2="${by.toFixed(1)}"/>`:''}${m.lo>yMin?`<line class="tband-e" x1="${pl}" x2="${W-pr}" y1="${(by+bh).toFixed(1)}" y2="${(by+bh).toFixed(1)}"/>`:''}<text class="tband-l" x="${W-pr-6}" y="${(by+13).toFixed(1)}" text-anchor="end">Normal range</text>`:''}
      ${ticks.map(v=>`<line class="tgrid" x1="${pl}" x2="${W-pr}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text class="tax" x="${pl-8}" y="${(Y(v)+4).toFixed(1)}" text-anchor="end">${fmt(v)}</text>`).join('')}
      <path class="tarea" d="${area}" fill="url(#tgA)"/>
      <path class="tline" d="${line}" stroke="url(#tgL)" pathLength="1"/>
      ${pts.map((x,i)=>{const out=x.v<m.lo||x.v>m.hi;return `<g class="tpt${out?' out':''}" style="--i:${i}"><circle cx="${X(x.t).toFixed(1)}" cy="${Y(x.v).toFixed(1)}" r="5.5"/><text class="tval" x="${X(x.t).toFixed(1)}" y="${(Y(x.v)-12).toFixed(1)}" text-anchor="middle">${fmt(x.v)}</text><text class="tax" x="${X(x.t).toFixed(1)}" y="${H-12}" text-anchor="${i===0?'start':i===pts.length-1?'end':'middle'}">${esc(U.fmtDate(x.date,{month:'short',year:'2-digit'}))}</text></g>`}).join('')}
    </svg>`;
    };
    const last=pts[pts.length-1],prev=pts[0],delta=last.v-prev.v,better=m.lowerBetter?delta<0:delta>0,inRange=last.v>=m.lo&&last.v<=m.hi;
    box.innerHTML=headHTML+`<div class="trend-b"><div class="trend-c"></div><div class="trend-side"><small>Latest · ${esc(U.fmtDate(last.date,{month:'short',year:'numeric'}))}</small><b>${fmt(last.v)}<span>${esc(m.unit)}</span></b>
      <span class="delta ${Math.abs(delta)<1e-9?'':better?'good':'bad'}">${delta>0?'▲':delta<0?'▼':'•'} ${fmt(Math.abs(delta))} ${esc(m.unit)} since ${esc(U.fmtDate(prev.date,{month:'short',year:'numeric'}))}</span>
      ${pill(inRange?'In normal range':'Outside normal range',inRange?'ok':'warn')}<p>${esc(m.note)}</p></div></div>
      <p class="trend-note">${ico('i-shield')}For information only — please discuss your results with your doctor.</p>`;
    const c=box.querySelector('.trend-c');c.innerHTML=svgFor(Math.max(260,c.clientWidth||520),innerWidth>700?230:200);
    if(!reduce)c.querySelector('.tchart').classList.add('anim');
  }
  box.querySelectorAll('[data-mk]').forEach(b=>b.addEventListener('click',()=>{S.marker=b.dataset.mk;chart()}));
}

/* ═══ MY BOOKINGS ═══ */
function bookings(){
  const up=S.bookings.filter(b=>['pending_payment','booked','phlebo_assigned','sample_collected','in_lab'].includes(b.status));
  const past=S.bookings.filter(b=>!up.includes(b));
  main.innerHTML=`<div class="acc-sec-h"><div><h2>My Bookings</h2><p>Track every home collection from booking to report.</p></div><a class="btn-s" href="catalog.html">${ico('i-plus')}New booking</a></div>
    ${S.bookings.length?'':`<div class="acc-empty">${ico('i-calendar')}<b>No bookings yet</b><span>Book a checkup and track it here.</span><a class="btn-s pri" href="catalog.html">Browse tests</a></div>`}
    ${up.length?`<h3 class="acc-sub">Active</h3><div class="bk-list">${up.map(bcard).join('')}</div>`:''}
    ${past.length?`<h3 class="acc-sub">Past</h3><div class="bk-list">${past.map(bcard).join('')}</div>`:''}`;
  main.querySelectorAll('[data-rebook]').forEach(b=>b.addEventListener('click',()=>rebook(b.dataset.rebook)));
  main.querySelectorAll('[data-goreports]').forEach(b=>b.addEventListener('click',()=>{location.hash='#reports'}));
}
function bcard(b){
  const [st,sc]=BSTAT[b.status]||[b.status,'info'],[pt,pc]=PAY[b.payment_status]||['',''];
  const idx=A.STATUSES.findIndex(s=>s[0]===b.status),ev={};(b.events||[]).forEach(e=>{ev[e.status]=e.at});
  const names=[...new Set(b.items.flatMap(i=>i.patients.map(p=>p.name)))];
  const a=b.address||{};
  const tl=b.status==='pending_payment'||b.status==='cancelled'?'':`<ol class="tl" aria-label="Booking progress">${A.STATUSES.map(([k,l],i)=>`<li class="${i<idx?'done':i===idx?'now':''}"><i>${i<=idx?ico('i-check'):''}</i><span><b>${esc(l)}</b>${ev[k]?`<small>${esc(new Date(ev[k]).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}))}</small>`:''}</span></li>`).join('')}</ol>`;
  const help=`https://wa.me/${A.cfg.SUPPORT_WHATSAPP}?text=${encodeURIComponent('Hi, I need help with my Biocity booking '+b.booking_ref)}`;
  return `<article class="bk"><div class="bk-h"><div><small>Booking ID</small><b>${esc(b.booking_ref)}</b></div><div class="bk-pills">${pill(st,sc)}${pt?pill(pt+(b.payment_method&&b.payment_status==='paid'&&b.pay_mode!=='online'?' · '+b.payment_method:''),pc):''}</div></div>
    <div class="bk-meta"><span>${ico('i-calendar')}${esc(U.fmtDate(b.slot_date,{weekday:'short',day:'numeric',month:'short',year:'numeric'}))} · ${esc(U.slotLabel(b.slot_window))}</span><span>${ico('i-pin')}${esc([a.line1,a.city].filter(Boolean).join(', '))}</span><span>${ico('i-users')}${esc(names.join(', '))}</span></div>
    <ul class="bk-items">${b.items.map(i=>`<li><span>${esc(i.name)}<small>${i.patients.length>1?i.patients.length+' × '+inr(i.unit_price)+' · ':''}${esc(i.patients.map(p=>p.name).join(', '))}</small></span><b>${inr(i.unit_price*i.patients.length)}</b></li>`).join('')}</ul>
    ${tl}
    <div class="bk-f"><span class="bk-tot">Total <b>${inr(b.amount)}</b></span><div class="bk-acts"><a class="btn-s" href="${help}" target="_blank" rel="noopener">${ico('i-wa')}Help</a>${b.status==='report_ready'?`<button type="button" class="btn-s" data-goreports="1">${ico('i-file')}Reports</button>`:''}<button type="button" class="btn-s pri" data-rebook="${b.id}">${ico('i-refresh')}${b.status==='pending_payment'?'Complete booking':'Rebook'}</button></div></div></article>`;
}
function rebook(id){
  const b=S.bookings.find(x=>x.id===id);if(!b)return;
  B.catalog().then(()=>{
    const items=b.items.map(i=>B.itemFor(i.key)).filter(Boolean);
    if(!items.length){toast('These tests are no longer available online');return}
    const n=B.Cart.put(items);
    toast(n?n+' item'+(n>1?'s':'')+' added to your cart':'Already in your cart');
    B.Cart.open();
  });
}

/* ═══ FAMILY ═══ */
function family(){
  main.innerHTML=`<div class="acc-sec-h"><div><h2>Family members</h2><p>Book tests and keep reports for up to 8 people under one login.</p></div><button type="button" class="btn-s pri" id="famAdd">${ico('i-plus')}Add member</button></div>
    <div class="fam-g">${S.patients.map(p=>`<article class="fam"><span class="fam-av">${esc(U.initials(p.full_name)||'Me')}</span><div class="fam-tx"><b>${esc(pname(p))}</b><span>${esc(p.is_self?'Account holder':p.relation)}${p.age?' · '+p.age+' yrs':''}${p.gender?' · '+esc(p.gender[0].toUpperCase()+p.gender.slice(1)):''}</span><small>${S.reports.filter(r=>r.patient_id===p.id).length} reports</small></div>
      <div class="fam-acts"><button type="button" class="ib" data-edit="${p.id}" aria-label="Edit ${esc(pname(p))}">${ico('i-edit')}</button>${p.is_self?'':`<button type="button" class="ib" data-del="${p.id}" aria-label="Remove ${esc(pname(p))}">${ico('i-trash')}</button>`}</div></article>`).join('')}
      <button type="button" class="fam fam-new" id="famAdd2">${ico('i-plus')}<b>Add a family member</b><span>Parents, spouse, children…</span></button></div>`;
  [$('famAdd'),$('famAdd2')].forEach(b=>b.addEventListener('click',()=>memberForm()));
  main.querySelectorAll('[data-edit]').forEach(b=>b.addEventListener('click',()=>memberForm(patient(b.dataset.edit))));
  main.querySelectorAll('[data-del]').forEach(b=>b.addEventListener('click',async()=>{
    const p=patient(b.dataset.del);if(!p||!confirm('Remove '+p.full_name+' from your family members? Their past reports stay in your records.'))return;
    try{await api.deletePatient(p.id);S.patients=S.patients.filter(x=>x.id!==p.id);toast(p.full_name+' removed');family();head()}catch(e){fail(e)}
  }));
}
function memberForm(p){
  const isSelf=p&&p.is_self;
  form({title:p?'Edit '+(isSelf?'your details':p.full_name):'Add a family member',
    body:`<div class="mf"><label for="fmName">Full name</label><input id="fmName" required maxlength="80" autocomplete="off" value="${esc(p?p.full_name:'')}"></div>
      <div class="mf-row"><div class="mf"><label for="fmRel">Relation</label><select id="fmRel"${isSelf?' disabled':''}>${(isSelf?['Self']:A.RELATIONS.filter(r=>r!=='Self')).map(r=>`<option${p&&p.relation===r?' selected':''}>${r}</option>`).join('')}</select></div>
      <div class="mf"><label for="fmAge">Age</label><input id="fmAge" type="number" inputmode="numeric" min="0" max="120" value="${p&&p.age!=null?p.age:''}" required></div></div>
      <div class="mf"><span class="mf-l">Gender</span><div class="segc" role="radiogroup" aria-label="Gender">${['female','male','other'].map(g=>`<label><input type="radio" name="fmG" value="${g}"${p&&p.gender===g?' checked':''}><span>${g[0].toUpperCase()+g.slice(1)}</span></label>`).join('')}</div></div>`,
    submit:p?'Save changes':'Add member',
    async onSubmit(f){
      const full_name=f.querySelector('#fmName').value.trim(),age=parseInt(f.querySelector('#fmAge').value,10),g=f.querySelector('input[name="fmG"]:checked');
      if(full_name.length<2)throw new Error('Please enter a name.');
      if(!(age>=0&&age<=120))throw new Error('Please enter an age between 0 and 120.');
      if(!g)throw new Error('Please choose a gender.');
      const saved=await api.savePatient({id:p&&p.id,full_name,relation:isSelf?'Self':f.querySelector('#fmRel').value,age,gender:g.value});
      const i=S.patients.findIndex(x=>x.id===saved.id);if(i>=0)S.patients[i]=saved;else S.patients.push(saved);
      if(saved.is_self){S.profile.full_name=saved.full_name;A.setHint(S.profile)}
      toast(p?'Saved':full_name+' added');family();head();
    }});
}

/* ═══ PROFILE ═══ */
function profile(){
  const p=S.profile;
  main.innerHTML=`<div class="acc-sec-h"><div><h2>Profile</h2><p>Your details, saved addresses and privacy choices.</p></div></div>
    <form class="card pf" id="pfForm" novalidate>
      <div class="mf-row"><div class="mf"><label for="pfName">Full name</label><input id="pfName" maxlength="80" autocomplete="name" value="${esc(p.full_name||'')}"></div>
      <div class="mf"><label for="pfEmail">Email</label><input id="pfEmail" type="email" maxlength="120" autocomplete="email" placeholder="you@example.com" value="${esc(p.email||'')}"></div></div>
      <div class="mf"><label for="pfPhone">Mobile number</label><div class="ro"><input id="pfPhone" value="${esc(U.prettyPhone(p.phone))}" readonly><span class="pill ok">${ico('i-check')}Verified</span></div></div>
      <p class="otp-err" role="alert"></p>
      <button class="btn-s pri" type="submit">Save profile</button>
    </form>
    <div class="acc-sec-h sm"><div><h3>Saved addresses</h3><p>Used for home sample collection at checkout.</p></div><button type="button" class="btn-s" id="adAdd">${ico('i-plus')}Add address</button></div>
    <div class="ad-g">${S.addresses.length?S.addresses.map(a=>`<article class="ad${a.is_default?' def':''}"><span class="ad-ic">${ico('i-pin')}</span><div class="ad-tx"><b>${esc(a.label||'Address')}${a.is_default?' <em>Default</em>':''}</b><span>${esc([a.line1,a.line2,a.landmark].filter(Boolean).join(', '))}</span><span>${esc(a.city)} ${esc(a.pincode)}</span></div>
      <div class="fam-acts"><button type="button" class="ib" data-aedit="${a.id}" aria-label="Edit address">${ico('i-edit')}</button><button type="button" class="ib" data-adel="${a.id}" aria-label="Delete address">${ico('i-trash')}</button></div></article>`).join(''):`<div class="acc-empty sm">${ico('i-pin')}<span>No saved addresses yet.</span></div>`}</div>
    <div class="card priv"><div><h3>${ico('i-shield')}Privacy &amp; your data</h3><p>${p.consent_at?'You gave consent on '+esc(U.fmtDate(p.consent_at))+' (notice version '+esc(p.consent_version||'—')+'). ':''}You can download a copy of your data or ask us to delete your account at any time. Medical records may be retained where the law requires.</p></div>
      <div class="priv-acts"><button type="button" class="btn-s" id="pvExport">${ico('i-download')}Download my data</button><a class="btn-s" href="mailto:care@biocityhealthcare.com?subject=${encodeURIComponent('Account deletion request')}&body=${encodeURIComponent('Please delete my Biocity account registered to '+U.maskPhone(p.phone)+'.')}">${ico('i-trash')}Request deletion</a><button type="button" class="btn-s danger" id="pvLogout">${ico('i-logout')}Logout</button></div></div>`;
  $('pfForm').addEventListener('submit',async e=>{
    e.preventDefault();const f=e.target,er=f.querySelector('.otp-err'),btn=f.querySelector('button[type="submit"]');
    const full_name=$('pfName').value.trim(),email=$('pfEmail').value.trim();
    er.textContent='';
    if(full_name.length<2){er.textContent='Please enter your full name.';return}
    if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)){er.textContent='That email doesn’t look right.';return}
    btn.disabled=true;
    try{S.profile=Object.assign(S.profile,await api.updateProfile({full_name,email}));const me=S.patients.find(x=>x.is_self);if(me)me.full_name=full_name;A.setHint(S.profile);head();toast('Profile saved')}catch(ex){er.textContent=ex.message}
    finally{btn.disabled=false}
  });
  $('adAdd').addEventListener('click',()=>addressForm());
  main.querySelectorAll('[data-aedit]').forEach(b=>b.addEventListener('click',()=>addressForm(S.addresses.find(a=>a.id===b.dataset.aedit))));
  main.querySelectorAll('[data-adel]').forEach(b=>b.addEventListener('click',async()=>{
    if(!confirm('Delete this address?'))return;
    try{await api.deleteAddress(b.dataset.adel);S.addresses=await api.listAddresses();toast('Address deleted');profile()}catch(e){fail(e)}
  }));
  $('pvExport').addEventListener('click',async()=>{
    try{const data=await api.exportData();const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const a=d.createElement('a');a.href=URL.createObjectURL(blob);a.download='biocity-my-data.json';d.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}catch(e){fail(e)}
  });
  $('pvLogout').addEventListener('click',logout);
}
function addressForm(a){
  form({title:a?'Edit address':'Add an address',body:A.addr.fields(a)+`<label class="ck"><input type="checkbox" id="afDef"${!a||a.is_default?' checked':''}> Use as my default address</label>`,submit:a?'Save address':'Add address',
    async onSubmit(f){const x=A.addr.read(f);x.is_default=f.querySelector('#afDef').checked;await api.saveAddress(Object.assign({id:a&&a.id},x));S.addresses=await api.listAddresses();toast('Address saved');profile()}});
}

/* ---------- small modal form (reuses the booking-modal styles) ---------- */
function form(o){
  let m=$('accForm');
  if(!m){d.body.insertAdjacentHTML('beforeend','<div class="mod-bg acm" id="accForm" role="dialog" aria-modal="true" aria-labelledby="acmT"><div class="mod"></div></div>');m=$('accForm');
    m.addEventListener('click',e=>{if(e.target===m)close()});
    m.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();close()}else if(e.key==='Tab')B.trap(m.querySelector('.mod'),e)})}
  const ret=d.activeElement;
  m.querySelector('.mod').innerHTML=`<button class="mod-x" type="button" aria-label="Close">${ico('i-x')}</button><h3 id="acmT">${esc(o.title)}</h3><form novalidate>${o.body}<p class="otp-err" role="alert"></p><button class="m-go" type="submit">${esc(o.submit)}</button></form>`;
  m.classList.add('on');B.lock('accform',true);
  m.querySelector('.mod-x').addEventListener('click',close);
  const f=m.querySelector('form');
  f.addEventListener('submit',async e=>{e.preventDefault();const er=f.querySelector('.otp-err'),btn=f.querySelector('.m-go');er.textContent='';btn.disabled=true;
    try{await o.onSubmit(f);close()}catch(ex){er.textContent=ex.message}finally{btn.disabled=false}});
  setTimeout(()=>{const x=f.querySelector('input:not([readonly]),select');if(x)x.focus()},60);
  function close(){m.classList.remove('on');B.lock('accform',false);if(ret&&ret.focus)ret.focus({preventScroll:true})}
}

async function logout(){
  try{await A.signOut()}catch(e){}
  try{sessionStorage.setItem(B.NS+'biocity_bye','1')}catch(e){}
  location.replace('login.html');
}

boot();
})();
