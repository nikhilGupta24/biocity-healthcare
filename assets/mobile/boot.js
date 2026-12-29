/* BIOCITY mobile boot — loads the app shell only on phones/small tablets (≤820px wide, or a touch screen ≤500px tall, i.e. a phone in landscape); handles the service-worker flag. */
(function(){
  'use strict';
  var cfg=window.BIO_APP||{},d=document,ROOT=/\/pages\//.test(location.pathname)?'../':'';
  var V=(d.currentScript&&d.currentScript.src.split('?v=')[1])||'';
  var MQ=window.MA_MQ='(max-width: 820px), (pointer: coarse) and (max-height: 500px)',mq=matchMedia(MQ);
  function load(){
    if(window.__maLoaded)return;window.__maLoaded=1;
    var s=d.createElement('script');s.src=ROOT+'assets/mobile/app.js'+(V?'?v='+V:'');s.async=true;d.head.appendChild(s);
  }
  /* anything the shell creates at runtime stays invisible outside the app-shell query (e.g. after a desktop window was narrowed) */
  var st=d.createElement('style'),guard=function(){st.media=mq.matches?'not all':'all'};guard();
  st.textContent='.ma-cta,.ma-scrim,.ma-sheet,.ma-srch,.ma-flow,.ma-top,.ma-fly,.art-prog,.ma-flow-host{display:none!important}';
  d.head.appendChild(st);
  if(mq.addEventListener)mq.addEventListener('change',function(e){guard();if(e.matches)setTimeout(function(){if(mq.matches)load()},400)});
  if(mq.matches)load();

  if(!('serviceWorker' in navigator)||location.protocol==='file:')return;
  addEventListener('load',function(){
    if(cfg.swEnabled){
      navigator.serviceWorker.register(ROOT+'sw.js?v='+encodeURIComponent(cfg.swVersion||'1'),{scope:ROOT||'./'}).catch(function(){});
    }else{
      navigator.serviceWorker.getRegistrations().then(function(rs){
        rs.forEach(function(r){var u=(r.active||r.waiting||r.installing||{}).scriptURL||'';if(/\/sw\.js/.test(u))r.unregister()});
      }).catch(function(){});
      if(window.caches&&caches.keys)caches.keys().then(function(ks){ks.forEach(function(k){if(/^biocity-/.test(k))caches.delete(k)})}).catch(function(){});
    }
  });
})();
