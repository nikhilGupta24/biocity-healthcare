/* Biocity Leads admin — theme, auto-submit selects, confirm prompts. Loaded in <head>; no inline JS (strict CSP). */
(function () {
  'use strict';
  var de = document.documentElement;
  try {
    var saved = localStorage.getItem('bcl-theme');
    de.setAttribute('data-theme', saved || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  } catch (e) {}

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('[data-theme-toggle]').forEach(function (b) {
      b.addEventListener('click', function () {
        var n = de.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        de.setAttribute('data-theme', n);
        try { localStorage.setItem('bcl-theme', n); } catch (e) {}
      });
    });
    document.querySelectorAll('select[data-autosubmit]').forEach(function (s) {
      s.addEventListener('change', function () {
        if (s.form) { s.form.classList.add('busy'); s.form.requestSubmit ? s.form.requestSubmit() : s.form.submit(); }
      });
    });
    document.querySelectorAll('form[data-confirm]').forEach(function (f) {
      f.addEventListener('submit', function (e) { if (!confirm(f.getAttribute('data-confirm'))) e.preventDefault(); });
    });
    var flash = document.querySelector('.flash-ok');
    if (flash) setTimeout(function () { flash.classList.add('fade'); }, 4000);
  });
})();
