/* ═══ BIOCITY mobile — universal search overlay
   instant results across checkups + lab tests (catalog.json), pages and FAQ · recent searches · popular chips ·
   arrow-key navigation (listbox) · results open detail sheets ═══ */
(function(){
'use strict';
const MA=window.MA,B=window.BIO,{d,$,$$,esc,inr,track,store,IC,si,mi,ROOT}=MA;
const P=ROOT+'pages/';
const PAGES=[
  ['Full body checkup','full-body-checkup.html','full body checkup complete annual whole body','shield'],['Preventive health checkup','preventive-health-checkup.html','preventive annual screening','shield'],
  ['Diabetes screening','condition-diabetes.html','diabetes sugar hba1c glucose','droplet'],['Offers & packages','offers.html','offers discount deals price packages','star'],
  ['Full catalog','catalog.html','catalog all tests packages browse','scan'],['BMI calculator','bmi-calculator.html','bmi weight height obesity body mass','scale'],
  ['About Biocity','about-us.html','about company doctors team story founder','usercheck'],['Certifications','certifications.html','nabl iso certificates accreditation quality','shield'],
  ['Awards','awards.html','awards recognition','award'],['In the press','media-coverage.html','media press news coverage','scan'],['Medical camps & CSR','social-activities.html','camps corporate social csr activities','leaf'],
  ['Contact us','contact.html','contact phone email address call whatsapp location','phone'],['Health blog','blog.html','blog articles tips health reading','file'],
  ['Home collection in Noida','city-noida.html','noida city home collection','home'],['Privacy policy','privacy.html','privacy data cookies analytics','file'],['Terms of service','terms.html','terms conditions','file'],['Refund & cancellation','refund.html','refund cancel cancellation reschedule money back','file'],
  ['Complete Blood Count (CBC)','test-cbc.html','cbc blood count haemogram hemoglobin','droplet'],['Lipid profile','test-lipid-profile.html','lipid cholesterol heart triglycerides','heart'],['Thyroid profile','test-thyroid.html','thyroid tsh t3 t4','gauge'],
  ['Vitamin D test','test-vitamin-d.html','vitamin d bone 25 oh','bone'],['Kidney function test (KFT)','test-kidney-kft.html','kidney kft creatinine urea renal','activity'],['Blood sugar test','test-blood-sugar.html','sugar glucose fasting pp diabetes','droplet'],['Haemoglobin test','test-haemoglobin.html','haemoglobin hemoglobin anemia anaemia iron','droplet'],
  ['Balance hormones naturally','blog-how-to-balance-hormones-naturally-diet-exercise.html','blog hormones diet exercise women','file'],['Managing anaemia naturally','blog-managing-anemia-naturally-diet-lifestyle-tips.html','blog anemia anaemia iron diet','file'],
  ['PCOS diet plan','blog-pcos-diet-plan-what-to-eat-and-avoid.html','blog pcos pcod diet women hormones','file'],['Thyroid test in pregnancy','blog-thyroid-test-in-pregnancy.html','blog thyroid pregnancy women','file'],
  ['Vitamin D deficiency','blog-vitamin-d-deficiency.html','blog vitamin d deficiency bone sun','file'],["Women's health checkup at home",'blog-womens-health-checkup-at-home.html','blog women health checkup home','file'],["Women's kidney health",'blog-womens-kidney-health-signs-risks-prevention.html','blog kidney women','file']
];
const POPULAR=['Full body checkup','Thyroid','Vitamin D','HbA1c','CBC','Lipid profile','Women','Fever','Liver','Kidney'];
let C=null,FAQ=null,el,inp,bd,api=null,sel=-1,items=[];

function loadFaq(){if(FAQ)return Promise.resolve(FAQ);
  const parse=txt=>{const out=[];const re=/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;let m;while((m=re.exec(txt))){try{const j=JSON.parse(m[1]);if(j['@type']==='FAQPage')j.mainEntity.forEach(q=>out.push({q:q.name,a:q.acceptedAnswer.text}))}catch(e){}}return out};
  const local=$$('script[type="application/ld+json"]').map(s=>s.textContent).join('');
  if(/FAQPage/.test(local))return Promise.resolve(FAQ=parse('<script type="application/ld+json">'+$$('script[type="application/ld+json"]').map(s=>s.textContent).join('</script><script type="application/ld+json">')+'</script>'));
  return fetch(ROOT+'index.html').then(r=>r.text()).then(t=>FAQ=parse(t)).catch(()=>FAQ=[])}

function score(name,hay,words,q){const n=name.toLowerCase();let s=0;if(n===q)s+=100;if(n.startsWith(q))s+=50;if(n.includes(q))s+=25;
  for(const w of words){if(!hay.includes(w))return 0;if(new RegExp('\\b'+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).test(n))s+=8;else if(n.includes(w))s+=4;else s+=1}return s-n.length/200}
const mark=(t,words)=>{let h=esc(t);words.forEach(w=>{if(w.length<2)return;h=h.replace(new RegExp('('+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')','ig'),'<mark>$1</mark>')});return h};

function build(){
  el=d.createElement('div');el.className='ma-srch';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','Search');
  el.innerHTML=`<div class="ma-srch-hd"><button class="ma-ib" type="button" data-x aria-label="Close search">${mi('back')}</button>
    <label class="ma-srch-f">${mi('search')}<input type="search" id="maSq" role="combobox" aria-expanded="true" aria-controls="maSres" aria-autocomplete="list" placeholder="Search tests, checkups, symptoms" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"></label>
    <button class="ma-srch-clr" type="button" data-clr aria-label="Clear search" hidden>${IC.x}</button></div>
    <div class="ma-srch-bd" id="maSres" role="listbox" aria-label="Search results"></div>`;
  d.body.appendChild(el);inp=$('#maSq',el);bd=$('#maSres',el);
  let t;inp.addEventListener('input',()=>{$('[data-clr]',el).hidden=!inp.value;clearTimeout(t);t=setTimeout(run,90)});
  $('[data-clr]',el).addEventListener('click',()=>{inp.value='';$('[data-clr]',el).hidden=true;run();inp.focus()});
  $('[data-x]',el).addEventListener('click',()=>close());
  inp.addEventListener('keydown',e=>{
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!items.length)return;sel=(sel+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;focusSel()}
    else if(e.key==='Enter'){e.preventDefault();const it=items[sel>=0?sel:0];if(it)it.click();else if(inp.value.trim())remember(inp.value.trim())}
  });
  el.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close()}else if(e.key==='Tab')MA.trap(el,e)});
  bd.addEventListener('click',e=>{
    const c=e.target.closest('[data-q]');if(c){inp.value=c.dataset.q;$('[data-clr]',el).hidden=false;run();inp.focus();return}
    if(e.target.closest('[data-clear-recent]')){store.set('recent',[]);run();return}
    const r=e.target.closest('.ma-res');if(!r)return;pick(r)});
  bd.addEventListener('scroll',()=>{if(d.activeElement===inp)inp.blur()},{passive:true});
}
function focusSel(){items.forEach((x,i)=>x.setAttribute('aria-selected',i===sel));const it=items[sel];if(it){inp.setAttribute('aria-activedescendant',it.id);it.scrollIntoView({block:'nearest'})}}
function remember(q){q=q.slice(0,40);const r=store.get('recent',[]).filter(x=>x.toLowerCase()!==q.toLowerCase());r.unshift(q);store.set('recent',r.slice(0,6))}
function pick(r){
  const q=inp.value.trim(),k=r.dataset.kind;if(q)remember(q);
  track('search_select',{result_type:k,search_term:q.slice(0,40)});
  if(k==='page'){location.href=r.dataset.href;return}
  close();
  MA.hist.settled().then(()=>{
    if(k==='pkg')B.Pkg.open(r.dataset.v);
    else if(k==='test')B.Pkg.openTest(r.dataset.v);
    else if(k==='faq'){const f=FAQ[+r.dataset.v];MA.sheet({key:'faq',title:esc(f.q),body:`<div class="ma-faq-a"><p>${esc(f.a)}</p></div><div class="ma-hl">Still have a question?</div>${MA.contactBtns('faq_sheet')}`});track('faq_open',{question_id:'search_'+r.dataset.v})}
    else if(k==='all')location.href=r.dataset.href;
  });
}
function row(id,kind,v,icon,title,sub,price,extra){return `<button class="ma-res" type="button" role="option" id="maR${id}" aria-selected="false" data-kind="${kind}" data-v="${esc(v)}"${extra||''}><span class="ma-res-ic">${icon}</span><span class="ma-res-tx"><b>${title}</b><small>${sub}</small></span>${price?`<span class="ma-res-pr">${price}</span>`:''}</button>`}
function run(){
  const raw=(inp.value||'').trim(),q=raw.toLowerCase(),words=q.split(/\s+/).filter(Boolean);sel=-1;inp.removeAttribute('aria-activedescendant');
  if(!q){
    const rec=store.get('recent',[]);
    bd.innerHTML=(rec.length?`<div class="ma-res-sec"><span>Recent</span><button type="button" data-clear-recent style="color:var(--accent);font-weight:800;letter-spacing:0;text-transform:none">Clear</button></div><div class="ma-chiprow">${rec.map(r=>`<button class="ma-chip" type="button" data-q="${esc(r)}">${si('clock')}${esc(r)}</button>`).join('')}</div>`:'')
      +`<div class="ma-res-sec"><span>Popular searches</span></div><div class="ma-chiprow">${POPULAR.map(p=>`<button class="ma-chip" type="button" data-q="${esc(p)}">${esc(p)}</button>`).join('')}</div>
      <div class="ma-res-sec"><span>Quick links</span></div>
      ${row('q1','all','',si('shield'),'Browse all health checkups',C?C.PKGS.length+' packages, from '+inr(Math.min(...C.PKGS.map(p=>p.offer_price))):'85 packages','',` data-href="${P}catalog.html"`)}
      ${row('q2','all','',si('flask'),'Browse all lab tests',C?C.TESTS.length+' individual tests':'488 tests','',` data-href="${P}catalog.html?tab=lab"`)}
      ${row('q3','page','',mi('find'),'Find My Test','Answer 3 questions, get a match','',` data-href="${ROOT}index.html#find"`)}`;
    items=$$('.ma-res',bd);items.forEach(b=>{if(b.dataset.href)b.dataset.href=b.getAttribute('data-href')});return;
  }
  if(!C){bd.innerHTML='<div class="ma-empty">Loading…</div>';return}
  const pk=C.PKGS.map(p=>[p,score(p.name,p._hay,words,q)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
  const ts=C.TESTS.map(t=>[t,score(B.fix(t.name),t._hay,words,q)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
  const pg=PAGES.map((p,i)=>[p,score(p[0],(p[0]+' '+p[2]).toLowerCase(),words,q)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
  const fq=(FAQ||[]).map((f,i)=>[i,score(f.q,(f.q+' '+f.a).toLowerCase(),words,q)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
  let h='',n=0;
  if(pk.length){h+=`<div class="ma-res-sec"><span>Checkups</span><span>${pk.length}</span></div>`+pk.slice(0,5).map(([p])=>row(n++,'pkg',p.num,B.icB(B.iPkg(p),'sm')||si('shield'),mark(p.name,words),esc(B.testsLabel(p)+' · '+p.section_short),inr(p.offer_price))).join('');
    if(pk.length>5)h+=row(n++,'all','',IC.arrow,`See all ${pk.length} checkups`,'In the Tests tab','',` data-href="${P}catalog.html?q=${encodeURIComponent(raw)}"`)}
  if(ts.length){h+=`<div class="ma-res-sec"><span>Lab tests</span><span>${ts.length}</span></div>`+ts.slice(0,6).map(([t])=>row(n++,'test',t.code||t.name,B.icB(B.iTest(t),'sm')||si('flask'),mark(B.fix(t.name),words),esc((t.department||'Lab test')+' · '+(t.sample||'Blood').split('(')[0]),inr(t.offer_price))).join('');
    if(ts.length>6)h+=row(n++,'all','',IC.arrow,`See all ${ts.length} lab tests`,'In the Tests tab','',` data-href="${P}catalog.html?tab=lab&q=${encodeURIComponent(raw)}"`)}
  if(fq.length)h+=`<div class="ma-res-sec"><span>Answers</span></div>`+fq.slice(0,3).map(([i])=>row(n++,'faq',i,si('help'),mark(FAQ[i].q,words),esc(FAQ[i].a.slice(0,80))+'…')).join('');
  if(pg.length)h+=`<div class="ma-res-sec"><span>Pages</span></div>`+pg.slice(0,4).map(([p])=>row(n++,'page','',si(p[3]),mark(p[0],words),'Biocity · '+esc(p[1].replace('.html','').replace(/-/g,' ')),'',` data-href="${P}${p[1]}"`)).join('');
  bd.innerHTML=h||`<div class="ma-empty"><b>No results for “${esc(raw)}”</b>Try a test name, a symptom or a body part — or ask our team.<div style="margin-top:16px">${MA.contactBtns('search_empty')}</div></div>`;
  items=$$('.ma-res',bd);items.forEach(b=>{const h=b.getAttribute('data-href');if(h)b.dataset.href=h});
  clearTimeout(run._t);run._t=setTimeout(()=>track('search',{search_term:raw.slice(0,40),source:'app_search',results:pk.length+ts.length}),1200);
}
function open(q){
  if(api)return;if(!el)build();
  inp.value=q||'';$('[data-clr]',el).hidden=!inp.value;run();
  el.hidden=false;MA.lock(true);d.documentElement.classList.remove('ma-hide');
  requestAnimationFrame(()=>{el.classList.add('on');inp.focus({preventScroll:true})});
  api={close:fromPop=>close(fromPop)};MA.hist.push(api);
  MA.cat().then(c=>{C=c;if(inp.value)run();else run()});loadFaq().then(()=>{if(inp.value)run()});
}
function close(fromPop){if(!api)return;const a=api;api=null;el.classList.remove('on');MA.lock(false);if(!fromPop)MA.hist.done(a);inp.blur();setTimeout(()=>{if(!api)el.hidden=true},260)}
MA.mods.search={open,close};
})();
