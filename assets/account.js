/* ═══ BIOCITY — accounts (every page, loaded after site.js)
   one interface, two adapters: DemoAdapter (localStorage + simulated latency) · LiveAdapter (Supabase phone OTP,
   Postgres with RLS, Edge Functions) · header + mobile-menu account state · OTP login widget (login page + checkout) ═══ */
(function(){
'use strict';
const CFG=window.BIOCITY_CONFIG||{DEMO_MODE:true,OTP_CHANNEL:'sms'};
const B=window.BIO;if(!B)return;
const d=document,$=id=>d.getElementById(id);
const {esc,url,ico}=B;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const latency=()=>wait(320+Math.random()*520);
const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const clone=o=>o==null?o:JSON.parse(JSON.stringify(o));
const store={
  get(k,f){try{const v=localStorage.getItem(k);return v?JSON.parse(v):f}catch(e){return f}},
  set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},
  del(k){try{localStorage.removeItem(k)}catch(e){}}
};
class AccountError extends Error{constructor(code,message,extra){super(message);this.code=code;Object.assign(this,extra||{})}}

const NS=B.NS,HINT_KEY=NS+'biocity_acct_hint',DB_KEY=NS+'biocity_demo_db_v1',SES_KEY=NS+'biocity_demo_session_v1',GUARD_KEY=NS+'biocity_otp_guard',LIVE_KEY=NS+'biocity-auth';
const CONSENT_VERSION='2026-01';
const DEMO_OTP='123456',OTP_TTL=300,RESEND_AFTER=30,MAX_SENDS=4,SEND_WINDOW=600,MAX_FAILS=3,LOCK_FOR=120;
const STATUSES=[['booked','Booked'],['phlebo_assigned','Phlebotomist assigned'],['sample_collected','Sample collected'],['in_lab','In lab'],['report_ready','Report ready']];
const RELATIONS=['Self','Spouse','Mother','Father','Son','Daughter','Brother','Sister','Grandparent','Other'];

/* ---------- small shared helpers ---------- */
const pad=n=>String(n).padStart(2,'0');
const ymd=dt=>dt.getFullYear()+'-'+pad(dt.getMonth()+1)+'-'+pad(dt.getDate());
const parseYmd=s=>{const [y,m,dd]=String(s).split('-').map(Number);return new Date(y,m-1,dd)};
const fmtDate=(s,o)=>{const dt=/^\d{4}-\d{2}-\d{2}$/.test(s)?parseYmd(s):new Date(s);return dt.toLocaleDateString('en-IN',o||{day:'numeric',month:'short',year:'numeric'})};
const fmtH=h=>{const hh=h%12||12;return hh+(h<12?' AM':' PM')};
function slotLabel(w){const m=String(w||'').match(/^(\d{2}):\d{2}-(\d{2}):\d{2}$/);if(!m)return w||'';const a=+m[1],b=+m[2];return (a<12)===(b<12)&&b!==12?(a%12||12)+'–'+fmtH(b):fmtH(a)+'–'+fmtH(b)}
const maskPhone=p=>{const s=String(p||'').replace(/\D/g,'').slice(-10);return s.length===10?'+91 '+s.slice(0,2)+'•••• ••'+s.slice(8):''};
const prettyPhone=p=>{const s=String(p||'').replace(/\D/g,'').slice(-10);return '+91 '+s.slice(0,5)+' '+s.slice(5)};
const initials=n=>String(n||'').trim().split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0].toUpperCase()).join('');
const firstName=n=>String(n||'').trim().split(/\s+/)[0]||'';
const mmss=s=>{const t=Math.max(0,Math.ceil(s));return Math.floor(t/60)+':'+pad(t%60)};
const validPhone=p=>/^[6-9]\d{9}$/.test(p);
const rupees=paise=>Math.round(paise)/100;

/* ---------- catalog prices (the server recomputes again in create-order) ---------- */
async function priceOf(key){
  const C=await B.catalog();const k=String(key),v=k.slice(1);
  const x=k[0]==='p'?C.pkg(v):k[0]==='t'?C.test(v):null;
  if(!x)return null;
  return{key:k,kind:k[0]==='p'?'package':'test',name:k[0]==='p'?x.name:B.fix(x.name),price:Math.round(x.offer_price||0)};
}

/* ═══ DEMO ADAPTER — localStorage, any number, OTP 123456 ═══ */
const demoDb=()=>store.get(DB_KEY,{accounts:{}});
const demoSave=db=>store.set(DB_KEY,db);
const demoSession=()=>{const s=store.get(SES_KEY,null);return s&&s.exp>Date.now()?s:null};
function daysAgo(n,h){const dt=new Date();dt.setDate(dt.getDate()-n);dt.setHours(h==null?9:h,0,0,0);return dt}

async function seedAccount(phone){
  const id=uid('u_'),P=async k=>(await priceOf(k))||{key:k,kind:'package',name:k,price:0};
  const me={id:uid('pt_'),full_name:'',relation:'Self',age:null,gender:'',is_self:true};
  const mom={id:uid('pt_'),full_name:'Sunita',relation:'Mother',age:61,gender:'female',is_self:false};
  const dad={id:uid('pt_'),full_name:'Rakesh',relation:'Father',age:64,gender:'male',is_self:false};
  const home={id:uid('ad_'),label:'Home',line1:'B-204, Green Park Apartments',line2:'Sector 62',landmark:'Near Metro Station',city:'Noida',pincode:'201309',is_default:true};
  const [p1,p2,p4,diab,hba,lip]=await Promise.all(['p1','p2','p4','p31','t5482','t2640'].map(P));
  const ev=(base,upto)=>STATUSES.slice(0,upto).map(([s],i)=>({status:s,at:new Date(base.getTime()+[0,3,26,30,40][i]*36e5).toISOString()}));
  const bk=(ref,when,slot,lines,pay,upto)=>{const items=lines.map(([it,pts])=>({key:it.key,name:it.name,kind:it.kind,unit_price:it.price,patients:pts.map(p=>({id:p.id,name:p.full_name||'You'}))}));
    return{id:uid('bk_'),booking_ref:ref,created_at:new Date(when.getTime()-864e5).toISOString(),slot_date:ymd(when),slot_window:slot,address:clone(home),items,
      amount:items.reduce((a,i)=>a+i.unit_price*i.patients.length,0),pay_mode:pay,payment_status:pay==='online'?'paid':upto>=3?'paid':'pay_at_collection',
      payment_method:pay==='online'?'UPI':upto>=3?'Cash at collection':'',status:STATUSES[upto-1][0],events:ev(when,upto)}};
  const b1=bk('BC24A7Q2',daysAgo(668),'06:00-08:00',[[p1,[me]]],'online',5);
  const b2=bk('BC25F3K8',daysAgo(334),'08:00-10:00',[[p2,[me]]],'at_collection',5);
  const b3=bk('BC25M9X4',daysAgo(426),'06:00-08:00',[[diab,[mom]]],'online',5);
  const b4=bk('BC26C1R6',daysAgo(240),'08:00-10:00',[[p1,[dad]]],'online',5);
  const b5=bk('BC26H5N3',daysAgo(62),'06:00-08:00',[[diab,[mom]]],'online',5);
  const b6=bk('BC26P8D2',daysAgo(21),'06:00-08:00',[[p4,[me]]],'online',5);
  const b7=bk('BC26T4W7',daysAgo(1,7),'06:00-08:00',[[hba,[me]],[lip,[mom]]],'at_collection',3);
  b7.events.push({status:'in_lab',at:new Date().toISOString()});b7.status='in_lab';
  const m=(h,v,c)=>({hba1c:{value:h,unit:'%'},vitd:{value:v,unit:'ng/mL'},chol:{value:c,unit:'mg/dL'}});
  const rp=(pt,b,title,n,status,pdf,mk)=>({id:uid('rp_'),patient_id:pt.id,booking_ref:b.booking_ref,title,report_date:ymd(daysAgo(n)),status,pdf:pdf?'assets/demo/reports/'+pdf:'',markers:mk||{}});
  const reports=[
    rp(me,b7,hba.name,0,'processing','',null),
    rp(mom,b7,lip.name,0,'sample_collected','',null),
    rp(me,b6,p4.name,20,'ready','sample-report-advance-full-body.pdf',m(5.6,31.8,189)),
    rp(mom,b5,diab.name,61,'ready','sample-report-diabetes-care.pdf',m(6.5,24.1,221)),
    rp(dad,b4,p1.name,239,'ready','sample-report-full-body.pdf',m(5.8,19.4,205)),
    rp(me,b2,p2.name,333,'ready','sample-report-full-body.pdf',m(5.9,22.5,212)),
    rp(mom,b3,diab.name,425,'ready','sample-report-diabetes-care.pdf',m(6.9,12.6,243)),
    rp(me,b1,p1.name,667,'ready','sample-report-full-body.pdf',m(6.1,14.2,228))
  ];
  return{profile:{id,phone,full_name:'',email:'',consent_at:null,consent_version:'',created_at:new Date().toISOString()},
    patients:[me,mom,dad],addresses:[home],bookings:[b7,b6,b5,b4,b2,b3,b1],reports};
}
function demoTx(fn,write){
  return async(...a)=>{
    await latency();
    const s=demoSession();if(!s)throw new AccountError('auth','Your session has ended. Please log in again.');
    const db=demoDb(),acc=db.accounts[s.uid];if(!acc)throw new AccountError('auth','Your session has ended. Please log in again.');
    const r=await fn(acc,...a);if(write)demoSave(db);return clone(r);
  };
}
const pick=(o,keys)=>keys.reduce((a,k)=>{if(o[k]!==undefined)a[k]=o[k];return a},{});
const DemoAdapter={
  mode:'demo',
  async session(){const s=demoSession();return s?{user:{id:s.uid,phone:s.phone}}:null},
  async sendOtp(phone){await latency();const db=demoDb();db.otp={phone,exp:Date.now()+OTP_TTL*1000};demoSave(db);return{channel:CFG.OTP_CHANNEL,expiresIn:OTP_TTL}},
  async verifyOtp(phone,code){
    await latency();const db=demoDb();
    if(!db.otp||db.otp.phone!==phone||Date.now()>db.otp.exp)throw new AccountError('expired','This code has expired. Please request a new one.');
    if(code!==DEMO_OTP)throw new AccountError('invalid','That code isn’t right.');
    delete db.otp;
    let acc=Object.values(db.accounts).find(a=>a.profile.phone===phone);
    if(!acc){acc=await seedAccount(phone);db.accounts[acc.profile.id]=acc}
    demoSave(db);store.set(SES_KEY,{uid:acc.profile.id,phone,exp:Date.now()+30*864e5});
    return{user:{id:acc.profile.id,phone}};
  },
  async signOut(){await wait(250);store.del(SES_KEY)},
  getProfile:demoTx(acc=>acc.profile),
  updateProfile:demoTx((acc,p)=>{Object.assign(acc.profile,pick(p,['full_name','email']));const me=acc.patients.find(x=>x.is_self);if(me&&p.full_name)me.full_name=p.full_name;return acc.profile},true),
  recordConsent:demoTx(acc=>{if(!acc.profile.consent_at){acc.profile.consent_at=new Date().toISOString();acc.profile.consent_version=CONSENT_VERSION}return acc.profile},true),
  listPatients:demoTx(acc=>acc.patients),
  savePatient:demoTx((acc,p)=>{
    const f=pick(p,['full_name','relation','age','gender']);if(!String(f.full_name||'').trim())throw new AccountError('invalid','Please enter a name.');
    let x=p.id&&acc.patients.find(y=>y.id===p.id);
    if(x)Object.assign(x,f);else{if(acc.patients.length>=8)throw new AccountError('invalid','You can add up to 8 family members.');x=Object.assign({id:uid('pt_'),is_self:false},f);acc.patients.push(x)}
    if(x.is_self)acc.profile.full_name=x.full_name;return x},true),
  deletePatient:demoTx((acc,id)=>{const x=acc.patients.find(y=>y.id===id);if(!x||x.is_self)throw new AccountError('invalid','The account holder can’t be removed.');acc.patients=acc.patients.filter(y=>y.id!==id);return true},true),
  listAddresses:demoTx(acc=>acc.addresses),
  saveAddress:demoTx((acc,a)=>{
    const f=pick(a,['label','line1','line2','landmark','city','pincode','is_default']);
    let x=a.id&&acc.addresses.find(y=>y.id===a.id);
    if(x)Object.assign(x,f);else{x=Object.assign({id:uid('ad_')},f);acc.addresses.push(x)}
    if(x.is_default||acc.addresses.length===1){acc.addresses.forEach(y=>y.is_default=y===x)}return x},true),
  deleteAddress:demoTx((acc,id)=>{const was=acc.addresses.find(y=>y.id===id);acc.addresses=acc.addresses.filter(y=>y.id!==id);if(was&&was.is_default&&acc.addresses[0])acc.addresses[0].is_default=true;return true},true),
  listBookings:demoTx(acc=>acc.bookings.slice().sort((a,b)=>b.created_at.localeCompare(a.created_at))),
  getBooking:demoTx((acc,ref)=>acc.bookings.find(b=>b.booking_ref===ref)||null),
  listReports:demoTx(acc=>acc.reports.slice().sort((a,b)=>b.report_date.localeCompare(a.report_date))),
  async reportUrl(r){await wait(200);return r.pdf?url(r.pdf):''},
  createOrder:demoTx(async(acc,draft)=>{
    const pts=new Map(acc.patients.map(p=>[p.id,p]));
    const lines=[];
    for(const it of draft.items||[]){
      const pr=await priceOf(it.key);if(!pr)throw new AccountError('invalid','An item in your cart is no longer available.');
      const ids=(it.patient_ids||[]).filter(id=>pts.has(id));if(!ids.length)throw new AccountError('invalid','Choose who each test is for.');
      lines.push({key:pr.key,name:pr.name,kind:pr.kind,unit_price:pr.price,patients:ids.map(id=>({id,name:pts.get(id).full_name||'You'}))});
    }
    if(!lines.length)throw new AccountError('invalid','Your cart is empty.');
    let addr=draft.address_id?acc.addresses.find(a=>a.id===draft.address_id):draft.address;
    if(!addr)throw new AccountError('invalid','Add a collection address.');
    const amount=lines.reduce((a,l)=>a+l.unit_price*l.patients.length,0),online=draft.pay_mode==='online';
    let b=draft.booking_id&&acc.bookings.find(x=>x.id===draft.booking_id&&x.status==='pending_payment');
    const now=new Date().toISOString();
    if(b)Object.assign(b,{items:lines,amount,pay_mode:draft.pay_mode,slot_date:draft.slot_date,slot_window:draft.slot_window,address:clone(addr)});
    else{b={id:uid('bk_'),booking_ref:'BC'+Date.now().toString(36).slice(-6).toUpperCase(),created_at:now,slot_date:draft.slot_date,slot_window:draft.slot_window,address:clone(addr),items:lines,amount,pay_mode:draft.pay_mode,payment_status:'pending',status:'pending_payment',events:[]};acc.bookings.unshift(b)}
    if(!online){b.status='booked';b.payment_status='pay_at_collection';b.events=[{status:'booked',at:now}]}
    else b.order_id='order_demo_'+Math.random().toString(36).slice(2,12);
    return{booking_id:b.id,booking_ref:b.booking_ref,amount_paise:amount*100,currency:'INR',pay_mode:b.pay_mode,razorpay:online?{order_id:b.order_id,key_id:'',amount:amount*100,currency:'INR'}:null};
  },true),
  verifyPayment:demoTx((acc,p)=>{
    const b=acc.bookings.find(x=>x.id===p.booking_id);if(!b)throw new AccountError('invalid','Booking not found.');
    if(b.payment_status!=='paid'){b.payment_status='paid';b.payment_method=p.method||'Online';b.payment_id=p.razorpay_payment_id;b.status='booked';b.events=[{status:'booked',at:new Date().toISOString()}]}
    return{ok:true,booking_ref:b.booking_ref,status:'paid'};
  },true),
  paymentFailed:demoTx((acc,id,reason)=>{const b=acc.bookings.find(x=>x.id===id);if(b&&b.payment_status!=='paid'){b.payment_status='failed';b.last_error=reason||''}return true},true),
  exportData:demoTx(acc=>acc)
};

/* ═══ LIVE ADAPTER — Supabase Auth (phone OTP) + Postgres (RLS) + Edge Functions; Razorpay lives in checkout.js ═══ */
const SB_SRC='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js';
function loadScript(src){return new Promise((res,rej)=>{const s=d.createElement('script');s.src=src;s.async=true;s.onload=()=>res();s.onerror=()=>rej(new AccountError('network','Could not reach the server. Check your connection and try again.'));d.head.appendChild(s)})}
let sbP=null;
function sb(){
  return sbP||(sbP=loadScript(SB_SRC).then(()=>window.supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:LIVE_KEY}})));
}
function liveErr(e){
  if(!e)return null;if(e instanceof AccountError)return e;
  const st=e.status,code=String(e.code||''),msg=String(e.message||'');
  if(st===429||/rate|too many/i.test(code+msg))return new AccountError('rate_limited','Too many attempts. Please wait a minute and try again.',{retryIn:60});
  if(/otp_expired|invalid.*otp|token has expired/i.test(code+msg))return new AccountError('invalid','That code is incorrect or has expired.');
  if(/captcha/i.test(code+msg))return new AccountError('captcha','Please complete the security check and try again.');
  if(st===401||/jwt|not authenticated/i.test(msg))return new AccountError('auth','Your session has ended. Please log in again.');
  if(e.name==='AuthRetryableFetchError'||e.name==='TypeError'||/failed to fetch|network|load failed/i.test(msg))return new AccountError('network','Could not reach the server. Check your connection and try again.');
  return new AccountError('server',msg||'Something went wrong. Please try again.');
}
async function q(p){const {data,error}=await p;if(error)throw liveErr(error);return data}
async function liveUid(c){const {data}=await c.auth.getSession();const u=data&&data.session&&data.session.user;if(!u)throw new AccountError('auth','Your session has ended. Please log in again.');return u.id}
async function invoke(name,body){
  const c=await sb();const {data,error}=await c.functions.invoke(name,{body});
  if(error){let m=error.message;try{const j=await error.context.json();m=j.error||j.message||m}catch(e){}throw new AccountError(error.context&&error.context.status===401?'auth':'server',m)}
  return data;
}
const BOOKING_COLS='id,booking_ref,created_at,slot_date,slot_window,address,amount_paise,pay_mode,payment_status,status,booking_items(item_key,item_name,kind,unit_price_paise,patient_id,patient_name),booking_events(status,created_at),payments(status,method,created_at)';
function mapBooking(b){
  if(!b)return null;const items={};
  (b.booking_items||[]).forEach(it=>{const x=items[it.item_key]||(items[it.item_key]={key:it.item_key,name:it.item_name,kind:it.kind,unit_price:rupees(it.unit_price_paise),patients:[]});x.patients.push({id:it.patient_id,name:it.patient_name})});
  const paid=(b.payments||[]).filter(p=>p.status==='captured').sort((x,y)=>y.created_at.localeCompare(x.created_at))[0];
  return{id:b.id,booking_ref:b.booking_ref,created_at:b.created_at,slot_date:b.slot_date,slot_window:b.slot_window,address:b.address,items:Object.values(items),
    amount:rupees(b.amount_paise),pay_mode:b.pay_mode,payment_status:b.payment_status,payment_method:paid?paid.method:'',status:b.status,
    events:(b.booking_events||[]).map(e=>({status:e.status,at:e.created_at})).sort((x,y)=>x.at.localeCompare(y.at))};
}
const LiveAdapter={
  mode:'live',
  async session(){const c=await sb();const {data}=await c.auth.getSession();const u=data&&data.session&&data.session.user;return u?{user:{id:u.id,phone:String(u.phone||'').slice(-10)}}:null},
  async sendOtp(phone,o){
    const c=await sb();
    const {error}=await c.auth.signInWithOtp({phone:'+91'+phone,options:Object.assign({shouldCreateUser:true},o&&o.captchaToken?{captchaToken:o.captchaToken}:{})});
    if(error)throw liveErr(error);return{channel:CFG.OTP_CHANNEL,expiresIn:OTP_TTL};
  },
  async verifyOtp(phone,code){
    const c=await sb();const {data,error}=await c.auth.verifyOtp({phone:'+91'+phone,token:code,type:'sms'});
    if(error)throw liveErr(error);return{user:{id:data.user.id,phone}};
  },
  async signOut(){const c=await sb();await c.auth.signOut()},
  async getProfile(){const c=await sb(),id=await liveUid(c);return q(c.from('profiles').select('id,phone,full_name,email,consent_at,consent_version,created_at').eq('id',id).single())},
  async updateProfile(p){
    const c=await sb(),id=await liveUid(c);const row=await q(c.from('profiles').update(pick(p,['full_name','email'])).eq('id',id).select().single());
    if(p.full_name)await q(c.from('patients').update({full_name:p.full_name}).eq('account_id',id).eq('is_self',true));return row;
  },
  async recordConsent(){const c=await sb(),id=await liveUid(c);return q(c.from('profiles').update({consent_at:new Date().toISOString(),consent_version:CONSENT_VERSION}).eq('id',id).is('consent_at',null).select().maybeSingle())},
  async listPatients(){const c=await sb();return q(c.from('patients').select('id,full_name,relation,age,gender,is_self').order('is_self',{ascending:false}).order('created_at'))},
  async savePatient(p){
    const c=await sb(),id=await liveUid(c),f=pick(p,['full_name','relation','age','gender']);
    return p.id?q(c.from('patients').update(f).eq('id',p.id).select().single()):q(c.from('patients').insert(Object.assign({account_id:id},f)).select().single());
  },
  async deletePatient(pid){const c=await sb();await q(c.from('patients').delete().eq('id',pid).eq('is_self',false));return true},
  async listAddresses(){const c=await sb();return q(c.from('addresses').select('id,label,line1,line2,landmark,city,pincode,is_default').order('is_default',{ascending:false}).order('created_at'))},
  async saveAddress(a){
    const c=await sb(),id=await liveUid(c),f=pick(a,['label','line1','line2','landmark','city','pincode','is_default']);
    if(f.is_default)await q(c.from('addresses').update({is_default:false}).eq('account_id',id));
    return a.id?q(c.from('addresses').update(f).eq('id',a.id).select().single()):q(c.from('addresses').insert(Object.assign({account_id:id},f)).select().single());
  },
  async deleteAddress(aid){const c=await sb();await q(c.from('addresses').delete().eq('id',aid));return true},
  async listBookings(){const c=await sb();return (await q(c.from('bookings').select(BOOKING_COLS).neq('status','draft').order('created_at',{ascending:false}))).map(mapBooking)},
  async getBooking(ref){const c=await sb();return mapBooking(await q(c.from('bookings').select(BOOKING_COLS).eq('booking_ref',ref).maybeSingle()))},
  async listReports(){
    const c=await sb();const rows=await q(c.from('reports').select('id,patient_id,title,report_date,status,markers,storage_path,bookings(booking_ref)').order('report_date',{ascending:false}));
    return rows.map(r=>({id:r.id,patient_id:r.patient_id,booking_ref:r.bookings?r.bookings.booking_ref:'',title:r.title,report_date:r.report_date,status:r.status,pdf:r.storage_path?'signed':'',markers:r.markers||{}}));
  },
  async reportUrl(r,download){const res=await invoke('report-download',{report_id:r.id,download:!!download});return res.url},
  createOrder:draft=>invoke('create-order',draft),
  verifyPayment:p=>invoke('verify-payment',p),
  async paymentFailed(){return true},
  async exportData(){
    const [profile,patients,addresses,bookings,reports]=await Promise.all([LiveAdapter.getProfile(),LiveAdapter.listPatients(),LiveAdapter.listAddresses(),LiveAdapter.listBookings(),LiveAdapter.listReports()]);
    return{profile,patients,addresses,bookings,reports};
  }
};

const api=CFG.DEMO_MODE?DemoAdapter:LiveAdapter;

/* ═══ HEADER + MOBILE MENU STATE (painted from a tiny local hint, no network) ═══ */
function hasSession(){return CFG.DEMO_MODE?!!demoSession():!!store.get(LIVE_KEY,null)}
function hint(){const h=store.get(HINT_KEY,null);if(h&&!hasSession()){store.del(HINT_KEY);return null}return h}
function setHint(profile,phone){store.set(HINT_KEY,{name:profile&&profile.full_name||'',phone:String(phone||profile&&profile.phone||'').slice(-10)});paintHeader()}
function paintHeader(){
  const h=hint(),b=$('acctBtn'),m=$('mmAcct');
  if(b){
    b.classList.toggle('in',!!h);
    b.href=url(h?'pages/account.html':'pages/login.html');
    b.setAttribute('aria-label',h?'My account — reports, bookings and family':'Login to view reports and bookings');
    b.innerHTML=h?`<span class="acct-av">${esc(initials(h.name)||'Me')}</span><span class="acct-l">My Account</span>`:`${ico('i-user')}<span class="acct-l">Login</span>`;
  }
  if(m){
    m.href=b?b.href:url(h?'pages/account.html':'pages/login.html');
    m.innerHTML=h?`<span class="mma-av">${esc(initials(h.name)||'Me')}</span><span class="mma-t"><b>${esc(h.name?'Hi, '+firstName(h.name):'My Account')}</b><span>Reports, bookings &amp; family members</span></span>${ico('i-arrow','mma-chev')}`
      :`<span class="mma-av">${ico('i-user')}</span><span class="mma-t"><b>Login / Sign up</b><span>Reports, bookings &amp; family in one place</span></span>${ico('i-arrow','mma-chev')}`;
  }
}
addEventListener('storage',e=>{if(e.key===HINT_KEY||e.key===SES_KEY||e.key===LIVE_KEY)paintHeader()});
paintHeader();

async function signOut(){try{await api.signOut()}finally{store.del(HINT_KEY);paintHeader()}}

/* ═══ OTP GUARD — client-side UX limits (the server enforces its own) ═══ */
const Guard={
  read(){const g=store.get(GUARD_KEY,{});g.sends=g.sends||{};g.fails=g.fails||{};g.locks=g.locks||{};return g},
  sendBlock(phone){const g=this.read(),now=Date.now(),list=(g.sends[phone]||[]).filter(t=>now-t<SEND_WINDOW*1000);return list.length>=MAX_SENDS?Math.ceil((list[0]+SEND_WINDOW*1000-now)/1000):0},
  noteSend(phone){const g=this.read(),now=Date.now();g.sends[phone]=(g.sends[phone]||[]).filter(t=>now-t<SEND_WINDOW*1000).concat(now);g.fails[phone]=0;store.set(GUARD_KEY,g)},
  lockLeft(phone){const g=this.read();return Math.max(0,Math.ceil(((g.locks[phone]||0)-Date.now())/1000))},
  noteFail(phone){const g=this.read();g.fails[phone]=(g.fails[phone]||0)+1;let left=MAX_FAILS-g.fails[phone];if(left<=0){g.locks[phone]=Date.now()+LOCK_FOR*1000;g.fails[phone]=0;left=0}store.set(GUARD_KEY,g);return left},
  clear(phone){const g=this.read();delete g.fails[phone];delete g.locks[phone];delete g.sends[phone];store.set(GUARD_KEY,g)}
};

/* ═══ TURNSTILE (renders only when a site key is configured) ═══ */
let tsP=null;
function turnstile(){return tsP||(tsP=loadScript('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit').then(()=>window.turnstile))}

/* ═══ OTP LOGIN WIDGET ═══ */
const chanName=()=>CFG.OTP_CHANNEL==='whatsapp'?'WhatsApp':'SMS';
function mountLogin(host,opts){
  opts=opts||{};
  const st={phone:'',sentAt:0,expAt:0,timer:0,tsToken:'',tsId:null,busy:false};
  const chIco=CFG.OTP_CHANNEL==='whatsapp'?ico('i-wa'):ico('i-mail');
  const demo=CFG.DEMO_MODE?`<div class="otp-demo" role="note">${ico('i-help')}<span><b>Demo mode</b> — use any mobile number and code <b>123456</b>. No message is sent.</span></div>`:'';
  host.innerHTML=`<div class="otp" data-step="phone">
    <form class="otp-step otp-s1" novalidate>
      <h2 class="otp-h">${esc(opts.title||'Login or sign up')}</h2>
      <p class="otp-sub">${esc(opts.sub||'Use your mobile number. We’ll send a one-time code on '+chanName()+' — no password needed.')}</p>
      ${demo}
      <label class="otp-lbl" for="otpPhone">Mobile number</label>
      <div class="otp-tel"><span class="cc">+91</span><input id="otpPhone" type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="10" placeholder="10-digit mobile number" aria-describedby="otpErr1"></div>
      <label class="otp-consent"><input type="checkbox" id="otpConsent"><span>I agree that Biocity Health Care LLP may use my mobile number to verify me and to manage my bookings, reports and family profiles, as explained in the <a href="${url('pages/privacy.html')}" target="_blank" rel="noopener">Privacy Policy</a> (Digital Personal Data Protection Act, 2023). I can withdraw consent or ask for deletion at any time.</span></label>
      <div class="otp-ts" hidden></div>
      <p class="otp-err" id="otpErr1" role="alert"></p>
      <button class="otp-go" type="submit"><span>Send code on ${chanName()}</span>${ico('i-arrow')}</button>
      <p class="otp-fine">${ico('i-lock')}Your number is used only to log you in and send booking updates.</p>
    </form>
    <form class="otp-step otp-s2" novalidate hidden>
      <button type="button" class="otp-back">${ico('i-arrow')}Change number</button>
      <h2 class="otp-h">Enter the 6-digit code</h2>
      <p class="otp-sub otp-sent"></p>
      ${demo}
      <div class="otp-boxes" role="group" aria-label="6-digit one-time code">${[1,2,3,4,5,6].map(i=>`<input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="6" ${i===1?'autocomplete="one-time-code"':'autocomplete="off"'} aria-label="Digit ${i} of 6">`).join('')}</div>
      <div class="otp-meta"><span class="otp-exp" aria-live="polite"></span><button type="button" class="otp-resend" disabled></button></div>
      <p class="otp-err" role="alert"></p>
      <button class="otp-go" type="submit"><span>Verify &amp; continue</span>${ico('i-arrow')}</button>
    </form>
    <form class="otp-step otp-s3" novalidate hidden>
      <span class="otp-ok">${ico('i-check')}</span>
      <h2 class="otp-h">Welcome to Biocity</h2>
      <p class="otp-sub">Your number is verified. What should we call you?</p>
      <div class="mf"><label for="otpName">Full name</label><input id="otpName" type="text" autocomplete="name" placeholder="As it should appear on reports" maxlength="80"></div>
      <div class="mf"><label for="otpEmail">Email <small>(optional — for report copies)</small></label><input id="otpEmail" type="email" autocomplete="email" placeholder="you@example.com" maxlength="120"></div>
      <p class="otp-err" role="alert"></p>
      <button class="otp-go" type="submit"><span>Continue</span>${ico('i-arrow')}</button>
    </form>
  </div>`;
  const root=host.querySelector('.otp'),s1=root.querySelector('.otp-s1'),s2=root.querySelector('.otp-s2'),s3=root.querySelector('.otp-s3');
  const phoneIn=s1.querySelector('#otpPhone'),consent=s1.querySelector('#otpConsent'),boxes=[...s2.querySelectorAll('.otp-boxes input')];
  const err=(form,m)=>{const e=form.querySelector('.otp-err');e.textContent=m||'';e.classList.toggle('on',!!m)};
  const busy=(form,on)=>{st.busy=on;const b=form.querySelector('.otp-go');b.disabled=on;b.classList.toggle('ld',on)};
  const show=(form)=>{[s1,s2,s3].forEach(f=>f.hidden=f!==form);root.dataset.step=form===s1?'phone':form===s2?'code':'profile';const f=form===s2?boxes[0]:form.querySelector('input');if(f)setTimeout(()=>f.focus({preventScroll:true}),40)};
  phoneIn.addEventListener('input',()=>{phoneIn.value=phoneIn.value.replace(/\D/g,'').replace(/^(91|0)(?=\d{10})/,'').slice(0,10);err(s1,'')});

  if(CFG.TURNSTILE_SITE_KEY){
    const box=s1.querySelector('.otp-ts');box.hidden=false;
    turnstile().then(T=>{st.tsId=T.render(box,{sitekey:CFG.TURNSTILE_SITE_KEY,theme:d.documentElement.getAttribute('data-theme')==='light'?'light':'dark',callback:t=>{st.tsToken=t},'expired-callback':()=>{st.tsToken=''}})}).catch(()=>{});
  }

  function tick(){
    const now=Date.now(),exp=s2.querySelector('.otp-exp'),rs=s2.querySelector('.otp-resend');
    const lock=Guard.lockLeft(st.phone),block=Guard.sendBlock(st.phone),resendIn=Math.ceil((st.sentAt+RESEND_AFTER*1000-now)/1000),left=(st.expAt-now)/1000;
    boxes.forEach(b=>b.disabled=lock>0||left<=0);
    s2.querySelector('.otp-go').disabled=st.busy||lock>0||left<=0;
    if(lock>0){exp.className='otp-exp bad';exp.textContent='Locked — try again in '+mmss(lock)}
    else if(left<=0){exp.className='otp-exp bad';exp.textContent='Code expired — request a new one'}
    else{exp.className='otp-exp';exp.textContent='Code expires in '+mmss(left)}
    if(block>0){rs.disabled=true;rs.textContent='Resend available in '+mmss(block)}
    else if(resendIn>0){rs.disabled=true;rs.textContent='Resend code in '+mmss(resendIn)}
    else{rs.disabled=lock>0&&left>0;rs.textContent='Resend code'}
  }
  function startTimer(){clearInterval(st.timer);tick();st.timer=setInterval(()=>{if(!d.body.contains(root)){clearInterval(st.timer);return}tick()},500)}

  async function send(isResend){
    const form=isResend?s2:s1;
    const block=Guard.sendBlock(st.phone);
    if(block>0){err(form,'You’ve requested too many codes. For your security, please wait '+mmss(block)+' before trying again.');return false}
    if(CFG.TURNSTILE_SITE_KEY&&!st.tsToken){err(form,'Please complete the security check above.');return false}
    busy(form,true);err(form,'');
    try{
      await api.sendOtp(st.phone,{captchaToken:st.tsToken});
      Guard.noteSend(st.phone);st.sentAt=Date.now();st.expAt=st.sentAt+OTP_TTL*1000;
      s2.querySelector('.otp-sent').innerHTML=`Sent on <b class="ch">${chIco}${chanName()}</b> to <b>${esc(prettyPhone(st.phone))}</b>`;
      boxes.forEach(b=>{b.value='';b.classList.remove('bad')});
      if(isResend&&window.__toast)window.__toast('New code sent on '+chanName());
      return true;
    }catch(e){
      const ex=liveErr(e);err(form,ex.code==='rate_limited'?'Too many codes requested. Please wait a minute and try again.':ex.message);return false;
    }finally{
      busy(form,false);
      if(CFG.TURNSTILE_SITE_KEY&&window.turnstile&&st.tsId!==null){window.turnstile.reset(st.tsId);st.tsToken=''}
    }
  }
  s1.addEventListener('submit',async e=>{
    e.preventDefault();if(st.busy)return;
    const p=phoneIn.value;
    if(!validPhone(p)){err(s1,'Enter a valid 10-digit Indian mobile number.');phoneIn.focus();return}
    if(!consent.checked){err(s1,'Please tick the consent box to continue.');consent.focus();return}
    st.phone=p;
    const lock=Guard.lockLeft(p);
    if(lock>0){show(s2);s2.querySelector('.otp-sent').innerHTML=`Code for <b>${esc(prettyPhone(p))}</b>`;st.expAt=Date.now()+lock*1000;startTimer();err(s2,'Too many incorrect attempts. Please try again in '+mmss(lock)+'.');return}
    if(await send(false)){show(s2);startTimer()}
  });
  s2.querySelector('.otp-back').addEventListener('click',()=>{clearInterval(st.timer);err(s2,'');show(s1)});
  s2.querySelector('.otp-resend').addEventListener('click',async()=>{if(await send(true)){err(s2,'');tick();boxes[0].focus()}});

  const code=()=>boxes.map(b=>b.value).join('');
  function fill(from,str){const digits=str.replace(/\D/g,'').split('');let i=from;digits.forEach(ch=>{if(i<6)boxes[i++].value=ch});boxes[Math.min(i,5)].focus();return i}
  boxes.forEach((b,i)=>{
    b.addEventListener('input',()=>{
      b.classList.remove('bad');err(s2,'');
      const v=b.value.replace(/\D/g,'');
      if(v.length>1){fill(i,v)}else{b.value=v;if(v&&i<5)boxes[i+1].focus()}
      if(code().length===6)s2.requestSubmit?s2.requestSubmit():s2.dispatchEvent(new Event('submit',{cancelable:true}));
    });
    b.addEventListener('keydown',e=>{
      if(e.key==='Backspace'&&!b.value&&i>0){boxes[i-1].value='';boxes[i-1].focus();e.preventDefault()}
      else if(e.key==='ArrowLeft'&&i>0){boxes[i-1].focus();e.preventDefault()}
      else if(e.key==='ArrowRight'&&i<5){boxes[i+1].focus();e.preventDefault()}
    });
    b.addEventListener('paste',e=>{const t=(e.clipboardData||window.clipboardData).getData('text');if(!t)return;e.preventDefault();fill(i,t);if(code().length===6)s2.requestSubmit?s2.requestSubmit():s2.dispatchEvent(new Event('submit',{cancelable:true}))});
    b.addEventListener('focus',()=>b.select());
  });
  s2.addEventListener('submit',async e=>{
    e.preventDefault();if(st.busy)return;
    const c=code();
    if(Guard.lockLeft(st.phone)>0)return;
    if(c.length!==6){err(s2,'Enter all 6 digits.');boxes[c.length].focus();return}
    if(Date.now()>st.expAt){err(s2,'This code has expired. Tap “Resend code” for a new one.');return}
    busy(s2,true);err(s2,'');
    try{
      const sess=await api.verifyOtp(st.phone,c);
      Guard.clear(st.phone);clearInterval(st.timer);
      await api.recordConsent();
      const prof=await api.getProfile();
      setHint(prof,st.phone);
      if(!prof.full_name){show(s3);busy(s2,false);return}
      done(sess,prof);
    }catch(ex){
      busy(s2,false);
      const x=liveErr(ex);
      if(x.code==='invalid'){
        const left=Guard.noteFail(st.phone);
        boxes.forEach(b=>{b.value='';b.classList.add('bad')});
        root.querySelector('.otp-boxes').animate&&root.querySelector('.otp-boxes').animate([{transform:'translateX(0)'},{transform:'translateX(-8px)'},{transform:'translateX(8px)'},{transform:'translateX(-4px)'},{transform:'translateX(0)'}],{duration:360});
        if(left>0){err(s2,'That code isn’t right. '+left+' attempt'+(left>1?'s':'')+' left.');boxes[0].focus()}
        else{st.expAt=Date.now()+LOCK_FOR*1000;err(s2,'Too many incorrect attempts. For your security, login is locked for '+mmss(LOCK_FOR)+'. Request a new code after that.')}
        tick();
      }else if(x.code==='expired'){st.expAt=0;tick();err(s2,x.message)}
      else err(s2,x.message);
    }
  });
  s3.addEventListener('submit',async e=>{
    e.preventDefault();if(st.busy)return;
    const name=s3.querySelector('#otpName').value.trim(),email=s3.querySelector('#otpEmail').value.trim();
    if(name.length<2){err(s3,'Please enter your full name.');s3.querySelector('#otpName').focus();return}
    if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)){err(s3,'That email doesn’t look right.');s3.querySelector('#otpEmail').focus();return}
    busy(s3,true);
    try{const prof=await api.updateProfile({full_name:name,email});setHint(prof,st.phone);done(await api.session(),prof)}
    catch(ex){busy(s3,false);err(s3,liveErr(ex).message)}
  });
  function done(sess,prof){if(window.__toast)window.__toast(prof.full_name?'Welcome, '+firstName(prof.full_name)+'!':'You’re logged in');if(opts.onDone)opts.onDone(sess,prof)}
  return{focus(){phoneIn.focus()}};
}

/* ═══ ADDRESS FORM (account profile + checkout) ═══ */
const CITIES=['Delhi','Noida','Greater Noida','Ghaziabad','Gurugram','Faridabad','Lucknow','Chandigarh','Jaipur','Other'];
function addressFields(a,idp){
  idp=idp||'af';a=a||{};
  return `<div class="mf-row"><div class="mf"><label for="${idp}Label">Save as</label><select id="${idp}Label">${['Home','Work','Parents','Other'].map(x=>`<option${a.label===x?' selected':''}>${x}</option>`).join('')}</select></div>
    <div class="mf"><label for="${idp}Pin">Pincode</label><input id="${idp}Pin" inputmode="numeric" maxlength="6" autocomplete="postal-code" value="${esc(a.pincode||'')}" placeholder="6 digits"></div></div>
    <div class="mf"><label for="${idp}L1">Flat / house no., building</label><input id="${idp}L1" maxlength="120" autocomplete="address-line1" value="${esc(a.line1||'')}"></div>
    <div class="mf"><label for="${idp}L2">Street, area or sector</label><input id="${idp}L2" maxlength="120" autocomplete="address-line2" value="${esc(a.line2||'')}"></div>
    <div class="mf-row"><div class="mf"><label for="${idp}Lm">Landmark <small>(optional)</small></label><input id="${idp}Lm" maxlength="80" value="${esc(a.landmark||'')}"></div>
    <div class="mf"><label for="${idp}City">City</label><select id="${idp}City">${CITIES.map(c=>`<option${a.city===c?' selected':''}>${c}</option>`).join('')}</select></div></div>`;
}
function readAddress(f,idp){
  idp=idp||'af';const v=id=>f.querySelector('#'+idp+id).value.trim();
  const a={label:v('Label'),pincode:v('Pin'),line1:v('L1'),line2:v('L2'),landmark:v('Lm'),city:v('City')};
  if(a.line1.length<3)throw new Error('Please enter your flat / house number and building.');
  if(a.line2.length<3)throw new Error('Please enter the street, area or sector.');
  if(!/^[1-9]\d{5}$/.test(a.pincode))throw new Error('Please enter a valid 6-digit pincode.');
  return a;
}

/* ═══ PUBLIC API ═══ */
window.BioAccount={
  cfg:CFG,demo:!!CFG.DEMO_MODE,api,Error:AccountError,STATUSES,RELATIONS,
  hint,setHint,paintHeader,signOut,mountLogin,priceOf,loadScript,addr:{fields:addressFields,read:readAddress,CITIES},
  util:{ymd,parseYmd,fmtDate,slotLabel,maskPhone,prettyPhone,initials,firstName,mmss,validPhone,pad,store},
  async requireLogin(){const s=await api.session().catch(()=>null);if(!s){store.del(HINT_KEY);paintHeader();location.replace(url('pages/login.html?next='+encodeURIComponent(location.pathname.split('/').pop()+location.search+location.hash)));return null}return s}
};
d.dispatchEvent(new CustomEvent('bio:account',{detail:window.BioAccount}));
})();
