/* Biocity Leads admin v2 — progressive enhancement only (every action also works without JS). Loaded in <head>; no inline JS (strict CSP). */
(function () {
  'use strict';
  var de = document.documentElement;
  try {
    var saved = localStorage.getItem('bcl-theme');
    de.setAttribute('data-theme', saved || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  } catch (e) {}

  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function typing(e) { var t = e.target; return t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)); }

  var toastBox;
  function toast(msg, bad) {
    if (!toastBox) {
      toastBox = document.createElement('div');
      toastBox.className = 'flash toast';
      toastBox.setAttribute('role', 'status');
      toastBox.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastBox);
    }
    toastBox.textContent = msg;
    toastBox.className = 'flash toast on ' + (bad ? 'flash-err' : 'flash-ok');
    clearTimeout(toastBox._t);
    toastBox._t = setTimeout(function () { toastBox.className = 'flash toast'; }, 3200);
  }

  function post(data) {
    var fd = new FormData();
    fd.append('_csrf', document.body.getAttribute('data-csrf') || '');
    Object.keys(data).forEach(function (k) { if (data[k] !== null && data[k] !== undefined) fd.append(k, data[k]); });
    return fetch('action.php', { method: 'POST', body: fd, credentials: 'same-origin', headers: { Accept: 'application/json' } })
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: 'Unexpected response (' + r.status + ')' }; }); });
  }

  /* Minutes inside the 06:00–22:00 IST window, so timers only tick when the SLA clock runs. */
  function istHour() { var d = new Date(Date.now() + (330 + new Date().getTimezoneOffset()) * 60000); return d.getHours(); }
  function fmtMin(m) { if (m < 60) return m + ' min'; if (m < 1440) return Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' m' : ''); return (m / 1440).toFixed(1).replace(/\.0$/, '') + ' d'; }

  document.addEventListener('DOMContentLoaded', function () {
    var body = document.body;

    /* theme */
    $$('[data-theme-toggle]').forEach(function (b) {
      b.addEventListener('click', function () {
        var n = de.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        de.setAttribute('data-theme', n);
        try { localStorage.setItem('bcl-theme', n); } catch (e) {}
      });
    });

    $$('select[data-autosubmit]').forEach(function (s) {
      s.addEventListener('change', function () {
        if (s.form) { s.form.classList.add('busy'); s.form.requestSubmit ? s.form.requestSubmit() : s.form.submit(); }
      });
    });
    $$('form[data-confirm]').forEach(function (f) {
      f.addEventListener('submit', function (e) { if (!confirm(f.getAttribute('data-confirm'))) e.preventDefault(); });
    });
    var flash = document.querySelector('.flash-ok');
    if (flash) setTimeout(function () { flash.classList.add('fade'); }, 4000);

    /* tooltips for chart elements */
    var tip = document.createElement('div');
    tip.className = 'tip';
    tip.setAttribute('aria-hidden', 'true');
    body.appendChild(tip);
    document.addEventListener('mouseover', function (e) {
      var t = e.target.closest && e.target.closest('[data-tip]');
      if (!t) { tip.classList.remove('on'); return; }
      tip.textContent = t.getAttribute('data-tip');
      tip.classList.add('on');
    });
    document.addEventListener('mousemove', function (e) {
      if (!tip.classList.contains('on')) return;
      var x = Math.min(e.clientX + 14, window.innerWidth - tip.offsetWidth - 8), y = e.clientY - tip.offsetHeight - 12;
      tip.style.transform = 'translate(' + Math.max(8, x) + 'px,' + (y < 8 ? e.clientY + 18 : y) + 'px)';
    });
    $$('svg title').forEach(function (t) { if (t.parentNode.hasAttribute('data-tip')) t.remove(); });

    /* skeleton shimmer while the next page loads */
    function loading() { body.classList.add('is-loading'); }
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var href = a.getAttribute('href');
      if (a.target || a.hasAttribute('download') || /^(#|tel:|mailto:|https?:)/.test(href)) return;
      if (!a.closest('.main, .side, .brand')) return;
      loading();
    });
    $$('form[method="get"]').forEach(function (f) { f.addEventListener('submit', loading); });
    window.addEventListener('pageshow', function () { body.classList.remove('is-loading'); });

    /* phones: collapse the filter panel unless a filter is active */
    if (window.matchMedia && matchMedia('(max-width: 760px)').matches) {
      $$('[data-fmain]').forEach(function (d) { if (!d.hasAttribute('data-active')) d.removeAttribute('open'); });
    }

    /* status → lost-reason field */
    $$('[data-lost-toggle]').forEach(function (sel) {
      var box = document.getElementById(sel.getAttribute('data-lost-toggle'));
      if (!box) return;
      function sync() { box.hidden = !/^(Not reachable|Junk)$/.test(sel.value); }
      sel.addEventListener('change', sync);
      sync();
    });

    /* live SLA timers */
    var timers = $$('[data-sla]');
    if (timers.length) {
      setInterval(function () {
        var h = istHour();
        if (h < 6 || h >= 22) return;
        timers.forEach(function (el) {
          var m = parseInt(el.getAttribute('data-sla'), 10) + 1;
          el.setAttribute('data-sla', m);
          var s = el.querySelector('span');
          if (s) s.textContent = 'waiting ' + fmtMin(m);
          el.className = 'sla' + (m > 30 ? ' sla-bad' : (m > 15 ? ' sla-warn' : ''));
        });
      }, 60000);
    }

    /* bulk selection (checkboxes belong to the bulk form via form="…") */
    var bulk = document.querySelector('[data-bulk]');
    var rows = $$('tr[data-href]');
    function syncBulk() {
      if (!bulk) return;
      var n = $$('.sel-row:checked').length;
      bulk.classList.toggle('on', n > 0);
      var c = bulk.querySelector('[data-bulk-count]');
      if (c) c.textContent = n + ' selected';
      $$('.sel-row').forEach(function (cb) { var tr = cb.closest('tr'); if (tr) tr.classList.toggle('is-sel', cb.checked); });
      var all = document.querySelector('.sel-all');
      if (all) { var tot = $$('.sel-row').length; all.checked = n > 0 && n === tot; all.indeterminate = n > 0 && n < tot; }
    }
    $$('.sel-row').forEach(function (cb) { cb.addEventListener('change', syncBulk); });
    var selAll = document.querySelector('.sel-all');
    if (selAll) selAll.addEventListener('change', function () { $$('.sel-row').forEach(function (cb) { cb.checked = selAll.checked; }); syncBulk(); });
    var bulkClear = document.querySelector('[data-bulk-clear]');
    if (bulkClear) bulkClear.addEventListener('click', function () { $$('.sel-row').forEach(function (cb) { cb.checked = false; }); syncBulk(); });
    if (bulk) {
      bulk.addEventListener('submit', function (e) {
        var op = e.submitter ? e.submitter.value : '';
        if (op === 'status') {
          var st = bulk.querySelector('[name="status"]');
          if (!st.value) { e.preventDefault(); toast('Pick a status first.', true); return; }
          if (st.value === 'Junk' && !confirm('Mark ' + $$('.sel-row:checked').length + ' leads as Junk?')) e.preventDefault();
        } else if (op === 'assign') {
          var u = bulk.querySelector('[name="user"]');
          if (u.value === '') { e.preventDefault(); toast('Pick who to assign to.', true); }
        }
      });
    }
    syncBulk();

    /* keyboard shortcuts */
    var cur = -1, gPending = false, gTimer;
    function focusRow(i) {
      if (!rows.length) return;
      cur = Math.max(0, Math.min(rows.length - 1, i));
      rows.forEach(function (r, j) { r.classList.toggle('is-cur', j === cur); });
      rows[cur].scrollIntoView({ block: 'nearest' });
      var a = rows[cur].querySelector('a.lid');
      if (a) a.focus({ preventScroll: true });
    }
    var help = document.getElementById('kbd-help');
    $$('[data-kbd-help]').forEach(function (b) { b.addEventListener('click', function () { if (help && help.showModal) help.showModal(); }); });
    document.addEventListener('keydown', function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e)) return;
      var k = e.key;
      if (gPending) {
        gPending = false;
        var go = { o: 'overview.php', l: 'index.php', p: 'pipeline.php', f: 'followups.php', t: 'team.php' }[k];
        if (go) { e.preventDefault(); loading(); location.href = go; }
        return;
      }
      if (k === 'g') { gPending = true; clearTimeout(gTimer); gTimer = setTimeout(function () { gPending = false; }, 1200); return; }
      if (k === '/') {
        var s = document.querySelector('[data-search]');
        if (s) { e.preventDefault(); s.focus(); s.select(); } else { e.preventDefault(); location.href = 'index.php'; }
      } else if (k === '?') {
        if (help && help.showModal) { e.preventDefault(); help.showModal(); }
      } else if ((k === 'j' || k === 'ArrowDown' && cur >= 0) && rows.length) {
        e.preventDefault(); focusRow(cur + 1);
      } else if ((k === 'k' || k === 'ArrowUp' && cur >= 0) && rows.length) {
        e.preventDefault(); focusRow(cur - 1);
      } else if (k === 'Enter' && cur >= 0 && rows[cur] && !(e.target.closest && e.target.closest('a,button'))) {
        e.preventDefault(); loading(); location.href = rows[cur].getAttribute('data-href');
      } else if (k === 'x' && cur >= 0 && rows[cur]) {
        var cb = rows[cur].querySelector('.sel-row');
        if (cb) { e.preventDefault(); cb.checked = !cb.checked; syncBulk(); }
      }
    });

    /* kanban drag & drop */
    var board = document.querySelector('[data-kanban]');
    if (!board) return;
    var dlg = document.getElementById('lost-dlg');
    var dragged = null;
    function counts() {
      $$('.kb-col', board).forEach(function (col) {
        var c = col.querySelector('[data-count]');
        if (c) {
          var base = parseInt(c.getAttribute('data-count'), 10) || 0;
          var shown = col.querySelectorAll('.kb-card').length;
          var orig = parseInt(c.getAttribute('data-shown'), 10) || 0;
          c.textContent = Math.max(0, base + shown - orig);
        }
        var empty = col.querySelector('.kb-empty');
        if (empty) empty.hidden = col.querySelectorAll('.kb-card').length > 0;
      });
    }
    function askReason(status) {
      return new Promise(function (resolve) {
        if (!dlg || !dlg.showModal) { resolve(''); return; }
        dlg.querySelector('[data-dlg-status]').textContent = status;
        var sel = dlg.querySelector('select');
        sel.value = '';
        dlg.returnValue = '';
        dlg.showModal();
        dlg.addEventListener('close', function once() {
          dlg.removeEventListener('close', once);
          resolve(dlg.returnValue === 'ok' ? sel.value : (dlg.returnValue === 'skip' ? '' : null));
        });
      });
    }
    function move(card, col, status) {
      var from = card.parentNode, next = card.nextSibling, prevStatus = card.getAttribute('data-status');
      if (prevStatus === status) return;
      var reasonP = /^(Not reachable|Junk)$/.test(status) ? askReason(status) : Promise.resolve('');
      reasonP.then(function (reason) {
        if (reason === null) return;
        var list = col.querySelector('.kb-list');
        list.insertBefore(card, list.firstChild);
        card.setAttribute('data-status', status);
        counts();
        post({ do: 'status', id: card.getAttribute('data-id'), status: status, lost_reason: reason || '' }).then(function (r) {
          if (!r.ok) throw new Error(r.error || 'Could not save');
          card.classList.add('moved');
          setTimeout(function () { card.classList.remove('moved'); }, 1000);
          var sel = card.querySelector('.kb-move select');
          if (sel) sel.value = status;
          toast(r.message || ('Moved to ' + status));
        }).catch(function (err) {
          from.insertBefore(card, next);
          card.setAttribute('data-status', prevStatus);
          counts();
          toast(err.message || 'Could not save — reload and try again.', true);
        });
      });
    }
    $$('.kb-card', board).forEach(function (card) {
      card.addEventListener('dragstart', function (e) {
        dragged = card;
        card.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', card.getAttribute('data-id'));
      });
      card.addEventListener('dragend', function () { card.classList.remove('dragging'); dragged = null; $$('.kb-col', board).forEach(function (c) { c.classList.remove('drop'); }); });
    });
    $$('.kb-col', board).forEach(function (col) {
      col.addEventListener('dragover', function (e) { if (dragged) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; col.classList.add('drop'); } });
      col.addEventListener('dragleave', function (e) { if (!col.contains(e.relatedTarget)) col.classList.remove('drop'); });
      col.addEventListener('drop', function (e) {
        e.preventDefault();
        col.classList.remove('drop');
        if (dragged) move(dragged, col, col.getAttribute('data-status'));
      });
    });
    /* fallback "Move to" selects: JS path moves in place; without JS the form posts normally */
    $$('.kb-move select', board).forEach(function (sel) {
      sel.addEventListener('change', function () {
        var card = sel.closest('.kb-card');
        var col = board.querySelector('.kb-col[data-status="' + sel.value + '"]');
        if (card && col) move(card, col, sel.value);
      });
      var btn = sel.form && sel.form.querySelector('button');
      if (btn) btn.hidden = true;
    });
  });
})();
