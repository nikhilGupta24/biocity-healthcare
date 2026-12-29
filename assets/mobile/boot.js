/* BIOCITY mobile boot — loads the app shell only on ≤820px viewports; handles the service-worker flag. */
(function(){
  'use strict';
  var cfg=window.BIO_APP||{},d=document,ROOT=/\/pages\//.test(location.pathname)?'../':'';
  var V=(d.currentScript&&d.currentScript.src.split('?v=')[1])||'';
  var mq=matchMedia('(max-width:'+(cfg.breakpoint||820)+'px)');
  function load(){
    if(window.__maLoaded)return;window.__maLoaded=1;
    var s=d.createElement('script');s.src=ROOT+'assets/mobile/app.js'+(V?'?v='+V:'');s.async=true;d.head.appendChild(s);
  }
  /* anything the shell creates at runtime stays invisible above the breakpoint (e.g. after a desktop window was narrowed) */
  var st=d.createElement('style');st.media='(min-width:'+((cfg.breakpoint||820)+1)+'px)';
  st.textContent='.ma-cta,.ma-scrim,.ma-sheet,.ma-srch,.ma-flow,.ma-top,.ma-fly,.art-prog,.ma-flow-host{display:none!important}';
  d.head.appendChild(st);
  if(mq.matches)load();
  else if(mq.addEventListener)mq.addEventListener('change',function(e){if(e.matches)setTimeout(function(){if(mq.matches)load()},400)});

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
