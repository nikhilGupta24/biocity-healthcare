window.BIO_LEADS_CONFIG={
  enabled:false,
  productionEndpoint:'https://web.biocityhealthcare.com/lead.php',
  localEndpoint:'http://127.0.0.1:8090/lead.php',
  localHosts:['127.0.0.1','localhost'],
  turnstileSiteKey:''
};
(function(c){
  var local=c.localHosts.indexOf(location.hostname)!==-1;
  window.BIO_LEADS_LOCAL=local;
  window.BIO_LEADS_ENABLED=c.enabled===true;
  window.BIO_LEADS_ENDPOINT=local?c.localEndpoint:(window.BIO_LEADS_ENABLED?c.productionEndpoint:'');
  window.BIO_TURNSTILE_SITE_KEY=window.BIO_LEADS_ENDPOINT?(c.turnstileSiteKey||''):'';
})(window.BIO_LEADS_CONFIG);
