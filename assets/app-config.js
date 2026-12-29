/* ═══ BIOCITY — mobile app shell + PWA switches ═══
   swEnabled   false (default) → no service worker is registered, and any previously registered
               Biocity worker is unregistered and its caches deleted on the next visit (kill-switch).
               true → /sw.js is registered on mobile and desktop (network-first HTML, offline page).
               To enable: set swEnabled:true, bump swVersion, deploy. To roll back: set it to false and deploy.
   swVersion   bump on every deploy while the worker is enabled — it versions the cache name.
   install     show the inline "Add to Home Screen" card in the home feed (once per user, after engagement). */
window.BIO_APP={
  swEnabled:false,
  swVersion:'2026-12-29.1',
  install:true,
  breakpoint:820
};
