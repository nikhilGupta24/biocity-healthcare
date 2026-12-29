/* Analytics switches (every page, before analytics.js and site.js). See docs/ANALYTICS.md.
   GA4 stays off until ga4Id holds a measurement ID ("G-…"); Clarity runs whenever clarityId is set.
   The preview (GitHub Pages) and the /payment-login-demo/ and /mobile-preview/ copies use the top-level IDs; the live
   biocityhealthcare.com host uses only the IDs in `production` (empty = off there). */
window.BIO_ANALYTICS={
  clarityId:'zzzd29of9j',
  ga4Id:'G-T0QEMVVZLH',
  production:{clarityId:'',ga4Id:''},
  enabled:true,
  debug:false,
  productionHosts:['biocityhealthcare.com','www.biocityhealthcare.com'],
  localHosts:['localhost','127.0.0.1','0.0.0.0',''],
  blockedHosts:['web.biocityhealthcare.com'],
  demoPath:'/payment-login-demo/',
  mobilePreviewPath:'/mobile-preview/',
  optoutKey:'bio_analytics_optout'
};
(function(c){
  var h=location.hostname,q=location.search,ss=null,optout=false,gpc=false;
  try{ss=window.sessionStorage}catch(e){}
  /* ?analytics=debug turns analytics on for local dev and logs every event; it sticks for the tab until ?analytics=off */
  var flag=(q.match(/[?&]analytics=(debug|off)\b/)||[])[1];
  try{if(flag==='debug')ss.setItem('bio_analytics_debug','1');else if(flag==='off')ss.removeItem('bio_analytics_debug')}catch(e){}
  var dbg=flag==='debug';try{dbg=dbg||ss.getItem('bio_analytics_debug')==='1'}catch(e){}
  try{optout=localStorage.getItem(c.optoutKey)==='1'}catch(e){}
  gpc=navigator.globalPrivacyControl===true;
  var local=c.localHosts.indexOf(h)!==-1||location.protocol==='file:';
  c.variant=location.pathname.indexOf(c.demoPath)!==-1?'demo':location.pathname.indexOf(c.mobilePreviewPath)!==-1?'mobile-preview':c.productionHosts.indexOf(h)!==-1?'production':'preview';
  if(c.variant==='production'){var p=c.production||{};c.clarityId=p.clarityId||'';c.ga4Id=p.ga4Id||''}
  c.debugOn=c.debug===true||dbg;
  c.optout=optout;
  c.gpc=gpc;
  c.reason=c.enabled!==true?'disabled':optout?'opted_out':gpc?'global_privacy_control':c.blockedHosts.indexOf(h)!==-1?'blocked_host':local&&!dbg?'local_dev':'';
  c.active=!c.reason;
})(window.BIO_ANALYTICS);
