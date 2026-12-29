/* ═══ BIOCITY mobile — step-by-step flows: Find My Test · BMI
   one question per screen · progress · big tappable options · auto-advance on single choice ·
   animated result with illustration + recommended package (same matching rules as the desktop recommender) ═══ */
(function(){
'use strict';
const MA=window.MA,B=window.BIO,{d,$,$$,esc,inr,track,IC,si,mi}=MA;
const RM=matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- engine ---------- */
function engine(o){
  /* o: title · steps[{kicker,title,sub,html(S),ready(S),bind(el,S,ctx),auto}] · result(el,S,ctx) · inline(host) · onClose · key */
  const S={},inline=!!o.inline,ret=d.activeElement;
  const el=d.createElement('section');el.className='ma-flow'+(inline?' inline':'');
  if(!inline){el.setAttribute('role','dialog');el.setAttribute('aria-modal','true')}
  el.setAttribute('aria-label',o.title);
  const N=o.steps.length;
  el.innerHTML=`<div class="ma-fl-hd">${inline?'<span class="sp"></span>':`<button class="ma-x" type="button" data-fx aria-label="Close">${IC.x}</button>`}<b>${esc(o.title)}</b><span class="sp" data-cnt aria-live="polite" style="font-size:.76rem;color:var(--text3);font-weight:700;text-align:right"></span></div>
    <div class="ma-prog" role="progressbar" aria-valuemin="0" aria-valuemax="${N}"><i></i></div>
    <div class="ma-fl-steps">${o.steps.map((s,i)=>`<div class="ma-step next" data-i="${i}" aria-hidden="true"></div>`).join('')}<div class="ma-step next" data-i="${N}" aria-hidden="true"></div></div>
    <div class="ma-fl-ft"><button class="bk" type="button" data-bk aria-label="Previous question">${IC.up}</button><button class="go" type="button" data-go>Continue ${IC.arrow}</button></div>`;
  (inline?o.inline:d.body).appendChild(el);
  const panes=$$('.ma-step',el),go=$('[data-go]',el),bk=$('[data-bk]',el),prog=$('.ma-prog',el),cnt=$('[data-cnt]',el);
  let cur=-1,api;
  const ctx={next:()=>show(cur+1),refresh:()=>sync(),S,el};
  function sync(){const s=o.steps[cur];if(!s){return}go.disabled=s.ready?!s.ready(S):false}
  function show(i){
    if(i<0)return;const prev=cur;cur=i;
    panes.forEach((p,k)=>{p.classList.toggle('next',k>i);p.classList.toggle('prev',k<i);p.setAttribute('aria-hidden',k!==i);if(k===i)p.removeAttribute('inert');else p.setAttribute('inert','')});
    const pane=panes[i];prog.style.setProperty('--p',Math.round(Math.min(i,N)/N*100)+'%');$('i',prog).style.width=Math.round(Math.min(i,N)/N*100)+'%';prog.setAttribute('aria-valuenow',Math.min(i,N));
    if(i<N){const s=o.steps[i];cnt.textContent=`${i+1} of ${N}`;
      pane.innerHTML=`<span class="ma-step-k">${esc(s.kicker||'Step '+(i+1))}</span><h2 tabindex="-1">${s.title}</h2>${s.sub?`<p>${s.sub}</p>`:''}${s.html(S)}`;
      s.bind&&s.bind(pane,S,ctx);go.innerHTML=(i===N-1?(o.finish||'See my result'):'Continue')+IC.arrow;go.hidden=!!s.auto&&!(s.ready&&s.ready(S));bk.hidden=i===0;sync();
    }else{cnt.textContent='';go.hidden=true;bk.hidden=false;pane.innerHTML='';o.result(pane,S,ctx);track('flow_complete',{flow:o.key})}
    const h=$('h2',pane);if(h&&prev>=0)setTimeout(()=>h.focus({preventScroll:true}),inline?0:300);
    pane.scrollTop=0;if(inline&&prev>=0){const y=el.getBoundingClientRect().top+scrollY-60;if(scrollY>y)scrollTo({top:y,behavior:'smooth'})}
    track('flow_step',{flow:o.key,step:i+1});
  }
  go.addEventListener('click',()=>{if(!go.disabled){MA.buzz(6);show(cur+1)}});
  bk.addEventListener('click',()=>{MA.buzz(4);show(cur-1)});
  const key=e=>{if(e.key==='Escape'&&!inline){e.preventDefault();api.close()}else if(e.key==='Tab'&&!inline)MA.trap(el,e)};
  if(!inline){d.addEventListener('keydown',key);$('[data-fx]',el).addEventListener('click',()=>api.close());MA.lock(true)}
  api={el,closed:false,close(fromPop){if(api.closed)return;api.closed=true;el.classList.remove('on');MA.lock(false);d.removeEventListener('keydown',key);if(!fromPop)MA.hist.done(api);setTimeout(()=>el.remove(),RM?0:440);o.onClose&&o.onClose();if(ret&&ret.focus&&d.contains(ret))ret.focus({preventScroll:true})},restart:()=>{Object.keys(S).forEach(k=>delete S[k]);show(0)}};
  ctx.restart=api.restart;ctx.close=()=>api.close();
  if(!inline){MA.hist.push(api);requestAnimationFrame(()=>requestAnimationFrame(()=>el.classList.add('on')))}
  o.init&&o.init(S);show(0);
  track('flow_start',{flow:o.key});
  return api;
}
/* single / multi select option groups */
const opts=(name,list,S,multi,two)=>`<div class="ma-opts${two?' two':''}" role="group">${list.map(x=>{const on=multi?(S[name]||[]).includes(x.v):S[name]===x.v;
  return `<button class="ma-opt" type="button" data-n="${name}" data-v="${esc(x.v)}" aria-pressed="${on}"${x.h?` style="--h:${x.h}"`:''}>${x.i?`<i>${x.i}</i>`:''}<span>${esc(x.l)}${x.s?`<small>${esc(x.s)}</small>`:''}</span></button>`}).join('')}</div>`;
function bindOpts(el,S,ctx,multi,auto){el.addEventListener('click',e=>{const b=e.target.closest('.ma-opt');if(!b)return;const n=b.dataset.n,v=b.dataset.v;MA.buzz(5);
  if(multi){const a=S[n]=S[n]||[];const i=a.indexOf(v);i<0?a.push(v):a.splice(i,1);b.setAttribute('aria-pressed',i<0);ctx.refresh();$('[data-go]',ctx.el).hidden=false}
  else{S[n]=v;$$('.ma-opt',el).forEach(x=>x.setAttribute('aria-pressed',x===b));ctx.refresh();if(auto)setTimeout(ctx.next,RM?0:260);else $('[data-go]',ctx.el).hidden=false}})}
function confetti(host){if(RM)return;const c=d.createElement('div');c.className='ma-confetti';const col=['#10b981','#f07d1a','#0ea5e9','#eab308','#ec4899'];
  c.innerHTML=Array.from({length:28},(_,i)=>`<i style="left:${Math.random()*100}%;background:${col[i%5]};--dx:${(Math.random()-.5)*120}px;--r:${Math.random()*720}deg;animation-delay:${Math.random()*.3}s"></i>`).join('');host.appendChild(c);setTimeout(()=>c.remove(),2200)}

/* ═══ FIND MY TEST ═══ */
const CONCERN_KW={'Diabetes / Sugar':/diab|sugar|hba1c|glucose/i,'Heart / Cholesterol':/heart|cardiac|lipid|cholesterol/i,'Thyroid':/thyroid|tsh|\bt3\b|\bt4\b/i,'Fatigue / Weakness':/vitamin|iron|anaemia|anemia|\bb12\b|hemogram|\bcbc\b|complete blood/i,'Vitamin / Bone':/vitamin|bone|calcium|\bd3\b|arthrit/i,'Hormonal / PCOS':/hormon|testoster|estrogen|pcod|pcos|prolactin/i,'Liver / Kidney':/liver|kidney|renal|\blft\b|\bkft\b/i,'Cancer screening':/cancer|tumou?r|marker|psa|ca.?125/i};
const CONCERNS=[['General wellness',0,'activity','#10b981'],['Diabetes / Sugar',1,'droplet','#0ea5e9'],['Heart / Cholesterol',1,'heart','#e11d48'],['Thyroid',1,'gauge','#8b5cf6'],['Fatigue / Weakness',1,'moon','#f59e0b'],['Vitamin / Bone',1,'bone','#eab308'],['Hormonal / PCOS',2,'scale','#ec4899'],['Liver / Kidney',1,'shield','#c2410c'],['Cancer screening',3,'scan','#c026d3']];
function find(o){
  o=o||{};
  return engine({key:'find_my_test',title:'Find My Test',finish:'See my match',onClose:o.onClose,inline:o.inline,
    steps:[
      {kicker:'Question 1',title:'What’s your age group?',sub:'Health needs change with age — this sets the depth of your checkup.',auto:true,ready:S=>S.age!=null,
        html:S=>opts('age',[{v:'0',l:'Under 25',s:'Baseline wellness'},{v:'1',l:'25 – 35',s:'Busy-years essentials'},{v:'2',l:'35 – 45',s:'Early-risk screening'},{v:'2b',l:'45 – 60',s:'Deeper organ checks'},{v:'3',l:'60+',s:'Senior care'}].map((x,i)=>Object.assign(x,{i:`<b style="font:800 .88rem/1 'Plus Jakarta Sans',sans-serif">${esc(['<25','25+','35+','45+','60+'][i])}</b>`})),S),
        bind:(el,S,c)=>bindOpts(el,S,c,false,true)},
      {kicker:'Question 2',title:'Who is this checkup for?',sub:'Some tests differ for women and men.',auto:true,ready:S=>S.sex!=null,
        html:S=>opts('sex',[{v:'f',l:'A woman',s:'Hormones, iron, thyroid',i:si('usercheck'),h:'#ec4899'},{v:'m',l:'A man',s:'Heart, prostate, liver',i:si('usercheck'),h:'#6366f1'},{v:'',l:'Prefer not to say',s:'We’ll keep it general',i:si('users'),h:'#10b981'}],S),
        bind:(el,S,c)=>bindOpts(el,S,c,false,true)},
      {kicker:'Question 3',title:'Anything you’d like to check?',sub:'Pick all that apply — or skip for a general checkup.',ready:()=>true,
        html:S=>opts('c',CONCERNS.map(c=>({v:c[0],l:c[0],i:si(c[2]),h:c[3]})),S,true,true),bind:(el,S,c)=>bindOpts(el,S,c,true)}
    ],
    result(pane,S,ctx){
      MA.cat().then(C=>{
        const age=S.age==null?null:parseInt(S.age,10),chips=(S.c||[]);
        let tier=age==null?(chips.length?0:1):age;chips.forEach(k=>{const c=CONCERNS.find(x=>x[0]===k);if(c&&c[1]>tier)tier=c[1]});if(chips.length>=3&&tier<2)tier=2;if(tier>3)tier=3;
        const prev=C.PKGS.filter(p=>p.section_id==1).sort((a,b)=>a.offer_price-b.offer_price),pool=prev.length?prev:C.PKGS.slice().sort((a,b)=>a.offer_price-b.offer_price);
        const p=pool[Math.min(tier,pool.length-1)],{was,off}=B.priceInfo(p.offer_price,p.num);
        const ageTxt=['under 25','in the 25–35 range','35–60','60+'][Math.min(tier,3)];
        let why='Matched to your age ('+ageTxt+')';if(chips.length)why+=' and your focus on '+chips.slice(0,3).join(', ').toLowerCase();
        why+='. It covers '+(p.claimed_tests||(p.components||[]).length+' parameters')+' with a free home visit and reports in '+B.reportsWithin(p.offer_price)+'.';
        const seen=new Set([p.num]),alts=[];
        chips.forEach(k=>{const re=CONCERN_KW[k];if(!re)return;const m=C.PKGS.find(x=>!seen.has(x.num)&&(re.test(x.name)||re.test(x.section_title)||re.test(x._hay||'')));if(m){seen.add(m.num);alts.push([m,k])}});
        if(S.sex==='f'){const m=C.PKGS.find(x=>!seen.has(x.num)&&/women|female|gyn|pcod|pcos|ovar/i.test(x.name+' '+x.section_title));if(m){seen.add(m.num);alts.push([m,"Women's health"])}}
        if(S.sex==='m'){const m=C.PKGS.find(x=>!seen.has(x.num)&&/\bmen\b|male|prostate|testoster/i.test(x.name+' '+x.section_title));if(m){seen.add(m.num);alts.push([m,"Men's health"])}}
        const m=window.BA?BA.forPkg(p):null;
        pane.innerHTML=`<div class="ma-result">
          <div class="ma-res-art">${window.BA?BA.box('res-match',{hue:m.hue,badge:m.info,eager:true}):''}</div>
          <span class="ma-step-k">Your personalised match</span><h2 tabindex="-1">${esc(p.name)}</h2>
          <div class="ma-bmi-v" style="margin:6px 0 2px"><b style="font-size:2rem">${inr(p.offer_price)}</b><s style="color:var(--text3)">${inr(was)}</s><span>${off}% OFF</span></div>
          <p class="ma-why">${esc(why)}</p>
          <div class="ma-covers">${(p.components||[]).slice(0,6).map(c=>`<span>${esc(B.compName(c))}</span>`).join('')}${(p.components||[]).length>6?`<span>+${p.components.length-6} more</span>`:''}</div>
          <div style="display:flex;gap:10px;margin-top:14px"><button class="ma-add" type="button" data-k="p${p.num}" data-n="${esc(p.name)}" style="height:52px;flex:1;border-radius:16px;font-size:.92rem"></button><button class="ma-cbtn" type="button" data-ma="book" data-name="${esc(p.name)}" style="flex:1.3">${si('calendar')}Book this</button></div>
          <button class="ma-row" type="button" data-openp="${p.num}" style="margin-top:8px;justify-content:center;color:var(--accent);font-weight:800">See everything it covers ${IC.arrow}</button>
          ${alts.length?`<div class="ma-hl">Add-ons matched to your concerns</div>${alts.slice(0,3).map(([a,k])=>`<button class="ma-rec" type="button" data-openp="${a.num}"><span class="ma-item-ic">${B.icB(B.iPkg(a),'md')}</span><div><small>${esc(k)}</small><b>${esc(a.name)}</b></div><em>${inr(a.offer_price)}</em></button>`).join('')}`:''}
          <button class="ma-row" type="button" data-restart style="margin-top:14px;justify-content:center;color:var(--text3)">Start over</button></div>`;
        MA.syncAdds(pane);confetti(pane);
        pane.addEventListener('click',e=>{const a=e.target.closest('[data-openp]');if(a){B.Pkg.open(a.dataset.openp);return}if(e.target.closest('[data-restart]'))ctx.restart();if(e.target.closest('[data-ma="book"]')&&!o.inline)ctx.close()});
        track('find_my_test_complete',{age_band:age==null?'not_set':['under_25','25_35','35_60','60_plus'][age],sex:S.sex==null?'not_set':{f:'female',m:'male'}[S.sex]||'not_specified',
          concerns:chips.map(c=>c.toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'')).join('|')||'none',concern_count:chips.length,recommended_item:'p'+p.num,items:[p],view_context:'mobile_flow'});
      });
    }});
}

/* ═══ BMI ═══ */
function numStep(name,unit,min,max,def,alt){return {
  html:S=>{const v=S[name]||def;return `<div class="ma-num"><output aria-live="polite" data-out>${v}<small>${unit}</small></output><span class="alt" data-alt>${alt(v)}</span>
    <div class="ma-stepper"><button type="button" data-d="-1" aria-label="Decrease">−</button><input class="ma-range" type="range" min="${min}" max="${max}" step="1" value="${v}" aria-label="${name} in ${unit}" style="--v:${(v-min)/(max-min)*100}%"><button type="button" data-d="1" aria-label="Increase">+</button></div></div>`},
  bind:(el,S,c)=>{const r=$('.ma-range',el),out=$('[data-out]',el),al=$('[data-alt]',el);S[name]=S[name]||def;
    const set=v=>{v=Math.max(min,Math.min(max,Math.round(v)));S[name]=v;r.value=v;r.style.setProperty('--v',(v-min)/(max-min)*100+'%');out.innerHTML=v+`<small>${unit}</small>`;al.textContent=alt(v)};
    r.addEventListener('input',()=>set(+r.value));let hold;
    $$('[data-d]',el).forEach(b=>{const step=()=>{set(S[name]+ +b.dataset.d);MA.buzz(3)};b.addEventListener('click',step);
      b.addEventListener('pointerdown',()=>{hold=setTimeout(function rep(){step();hold=setTimeout(rep,70)},420)});['pointerup','pointerleave','pointercancel'].forEach(ev=>b.addEventListener(ev,()=>clearTimeout(hold)))})},
  ready:()=>true}}
const ftin=cm=>{const i=Math.round(cm/2.54);return `${Math.floor(i/12)} ft ${i%12} in`};
function bmi(o){
  o=o||{};
  return engine({key:'bmi',title:'BMI check',finish:'Calculate my BMI',inline:o.inline,onClose:o.onClose,
    steps:[
      {kicker:'Step 1',title:'How old are you?',sub:'Below 20, BMI is read on growth charts, not adult ranges.',auto:true,ready:S=>S.who!=null,
        html:S=>opts('who',[{v:'adult',l:'20 years & above',s:'Adult BMI ranges',i:si('usercheck'),h:'#10b981'},{v:'young',l:'Under 20',s:'BMI-for-age guidance',i:si('users'),h:'#f97316'}],S),bind:(el,S,c)=>bindOpts(el,S,c,false,true)},
      Object.assign({kicker:'Step 2',title:'Your height',sub:'Drag the slider or tap + / −. Stays on your phone.'},numStep('h','cm',120,215,165,ftin)),
      Object.assign({kicker:'Step 3',title:'Your weight',sub:'Your best recent reading is fine.'},numStep('w','kg',25,180,65,v=>Math.round(v*2.2046)+' lb'))
    ],
    result(pane,S,ctx){
      const v=S.w/((S.h/100)**2);
      pane.innerHTML=`<div class="ma-result"><div class="bmx-host" id="maBmx" data-clarity-mask="true"></div><button class="ma-row" type="button" data-restart style="margin-top:12px;justify-content:center;color:var(--text3)">Recalculate</button></div>`;
      B.bmiAdvice($('#maBmx',pane),v,S.who==='young');
      pane.addEventListener('click',e=>{if(e.target.closest('[data-restart]'))ctx.restart();if(e.target.closest('[data-act="book"]')&&!o.inline)ctx.close()});
      if(v>=18.5&&v<25&&S.who!=='young')confetti(pane);
    }});
}
function bmiInline(){
  const calc=$('#bmiH');const sec=calc&&calc.closest('section');const hero=$('.phero');if(!sec)return;
  const host=d.createElement('div');host.className='ma-flow-host';sec.parentNode.insertBefore(host,hero||sec);
  if(hero)hero.classList.add('ma-hide-m');sec.classList.add('ma-hide-m');
  bmi({inline:host});
}
MA.mods.flow={find,bmi,bmiInline};
})();
