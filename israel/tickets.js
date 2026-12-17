/* tickets.js: האזור "טיקטים" בטאב תיקונים.
 *
 * טיקט = הערה שאביחי כותב על טייק בעורך שלנו (הפרויקט המשותף "הסיפור של ישראל").
 * scripts/sync_tickets.py מושך אותם מהעורך וכותב את israel/tickets.json ואת israel/tickets/
 * (תצוגה מקדימה קטנה של הטייק, פוסטר ותמונות). הקובץ הזה רק מציג: הסטטוס (תוקן / לא תוקן)
 * משתנה בעורך בלבד.
 *
 * בשרת המקומי (localhost:8642) יש גם כפתור "רענן טיקטים מהעורך" (POST /api/tickets/sync).
 * אנגלית: הטקסטים של הממשק נכתבים כאן בשתי השפות (T). טקסט ההערה עצמו עובר דרך i18n.js.
 */
(function () {
  'use strict';
  var pane = document.getElementById('p-fixes');
  if (!pane) return;
  var EN = !!(window.I18N && window.I18N.en);
  var COLLECT = /[?&]i18n=collect\b/.test(location.search);
  var LOCAL = !!(window.COLLAB && window.COLLAB.local);
  function T(he, en) { return EN ? en : he; }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function clock(s) { s = Math.max(0, s); var m = Math.floor(s / 60), r = Math.floor(s % 60); return m + ':' + pad(r); }
  function when(iso) {
    var d = iso ? new Date(iso) : null;
    if (!d || isNaN(d)) return '';
    return pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'tickets.css?v=1';
  document.head.appendChild(css);

  var DATA = null;      /* tickets.json, או null כשאין קובץ */
  var TITLES = {};      /* מספר שוט -> הכותרת שלו ב"רואים שומעים" */
  var filter = COLLECT ? 'all' : 'open';
  var busy = false, msg = '';

  var host = document.createElement('section'); host.id = 'tickets';
  function mount() {
    if (pane.firstChild !== host) pane.insertBefore(host, pane.firstChild);
  }
  new MutationObserver(mount).observe(pane, { childList: true });

  /* ---------- סדר: לפי מספר שוט, ואז טייק, ואז הרגע בשוט ---------- */
  function shotKey(s) {
    if (!s) return [2, 0, 0];
    var room = s.charAt(0) === 'מ', p = s.replace(/^מ/, '').split('.');
    /* חלק מעבר (מ1) בא אחרי הפרק שלפניו */
    return [0, +p[0] + (room ? 0.5 : 0), +(p[1] || 0)];
  }
  function cmp(a, b) {
    var x = shotKey(a.shot), y = shotKey(b.shot);
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2] || (a.takeNo || 0) - (b.takeNo || 0) ||
      String(a.take).localeCompare(String(b.take)) || (a.timeSec == null ? -1 : a.timeSec) - (b.timeSec == null ? -1 : b.timeSec);
  }

  /* ---------- ציור ---------- */
  function card(t, i) {
    var fixed = t.status === 'fixed';
    var label = t.shot ? T('שוט ', 'Shot ') + '<bdi>' + esc(t.shot) + '</bdi>' + (t.takeNo != null ? ' · ' + T('טייק ', 'Take ') + t.takeNo : '') : T('טייק בלי מספר שוט', 'Take without a shot number');
    var at = t.timeSec != null ? Math.max(0, t.timeSec) : 0;
    var media = t.video
      ? '<video controls playsinline preload="none"' + (t.poster ? ' poster="' + esc(t.poster) + '"' : '') + ' src="' + esc(t.video) + (at ? '#t=' + at : '') + '" data-at="' + at + '"></video>'
      : '<div class="tk-novid">' + T('אין תצוגה מקדימה לטייק הזה', 'No preview for this take') + '</div>';
    var moment = t.timeSec != null
      ? (t.video ? '<button type="button" class="tk-time no-i18n" data-seek="' + at + '" title="' + T('נגן מהרגע של ההערה', 'Play from the moment of the note') + '">▶ ' + clock(at) + '</button>' : '<span class="tk-time no-i18n">' + clock(at) + '</span>')
      : '<span class="tk-time">' + T('כל הטייק', 'Whole take') + '</span>';
    var meta = [t.author ? esc(t.author) : '', when(t.date), t.onTimeline ? T('בטיימליין', 'On the timeline') : T('לא בטיימליין', 'Not on the timeline'), fixed && t.fixedAt ? T('תוקן ב-', 'Fixed on ') + when(t.fixedAt) : ''].filter(Boolean).join(' · ');
    var imgs = (t.images || []).map(function (im, k) {
      return '<button type="button" data-img="' + k + '" aria-label="' + T('הגדל תמונה ', 'Enlarge picture ') + (k + 1) + '"><img loading="lazy" alt="" src="' + esc(im.src) + '"></button>';
    }).join('');
    return '<article class="tk-card ' + (fixed ? 'fixed' : 'open') + '" data-i="' + i + '">' +
      '<div class="tk-media">' + media + '</div>' +
      '<div class="tk-body"><div class="tk-top"><span class="tk-label">' + label + '</span>' + moment +
      '<span class="tk-chip ' + (fixed ? 'fixed' : 'open') + '">' + (fixed ? T('תוקן', 'Fixed') : T('לא תוקן', 'Not fixed')) + '</span></div>' +
      '<p class="tk-text" dir="auto">' + esc(t.text) + '</p>' +
      (imgs ? '<div class="tk-imgs">' + imgs + '</div>' : '') +
      '<div class="tk-meta">' + meta + '</div>' +
      (t.take ? '<div class="tk-file no-i18n">' + esc(t.take) + '</div>' : '') +
      '</div></article>';
  }

  function draw() {
    var list = DATA ? DATA.tickets : [];
    var nOpen = list.filter(function (t) { return t.status !== 'fixed'; }).length, nFixed = list.length - nOpen;
    if (!DATA && !LOCAL) { host.innerHTML = ''; host.hidden = true; paintStat(); return; }
    host.hidden = false;
    var shown = list.filter(function (t) { return filter === 'all' || (filter === 'fixed') === (t.status === 'fixed'); });
    var fb = function (id, he, en, n) { return '<button type="button" class="btn" data-f="' + id + '" aria-pressed="' + (filter === id) + '">' + T(he, en) + '<i>' + n + '</i></button>'; };
    var groups = [], by = {};
    shown.forEach(function (t) {
      var k = t.shot || '';
      if (!by[k]) { by[k] = { shot: t.shot, items: [] }; groups.push(by[k]); }
      by[k].items.push(t);
    });
    var body = groups.map(function (g) {
      var n = g.items.length;
      return '<div class="tk-shot"><div class="fx-head">' + (g.shot ? '<span class="n"><bdi>' + esc(g.shot) + '</bdi></span><h3>' + esc(TITLES[g.shot] || T('שוט ', 'Shot ') + g.shot) + '</h3>' : '<h3>' + T('בלי מספר שוט', 'No shot number') + '</h3>') +
        '<span class="cnt">' + (n === 1 ? T('טיקט אחד', '1 ticket') : n + T(' טיקטים', ' tickets')) + '</span></div>' +
        g.items.map(function (t) { return card(t, list.indexOf(t)); }).join('') + '</div>';
    }).join('');
    if (!body) {
      body = '<p class="tk-empty">' + (!DATA ? T('עוד לא נמשכו טיקטים מהעורך.', 'No tickets have been pulled from the editor yet.')
        : !list.length ? T('אין טיקטים. הערה שנכתבת על טייק בעורך תופיע כאן.', 'No tickets. A note written on a take in the editor will show here.')
          : filter === 'open' ? T('אין טיקטים פתוחים. הכול תוקן.', 'No open tickets. Everything is fixed.') : T('עוד אין טיקטים שתוקנו.', 'No fixed tickets yet.')) + '</p>';
    }
    host.innerHTML = '<div class="shead"><h2>' + T('טיקטים', 'Tickets') + '</h2><span class="count">' + nOpen + T(' פתוחים', ' open') + ' · ' + nFixed + T(' תוקנו', ' fixed') + '</span></div><div class="rule"></div>' +
      '<p class="sintro">' + T('הערות שאביחי כותב על טייקים בעורך, עם הסרטון והרגע בשוט. הסטטוס משתנה בעורך בלבד: כאן רק רואים אותו.', 'Notes Avihai writes on takes in the editor, with the video and the moment in the shot. The status is changed in the editor only: here it is read-only.') + '</p>' +
      '<div class="tk-bar">' + fb('open', 'פתוחים', 'Open', nOpen) + fb('fixed', 'תוקנו', 'Fixed', nFixed) + fb('all', 'הכול', 'All', list.length) +
      '<span class="tk-side">' + (DATA && DATA.syncedAt ? '<span class="tk-sync">' + T('עודכן לאחרונה: ', 'Last updated: ') + when(DATA.syncedAt) + '</span>' : '') +
      (LOCAL ? '<button type="button" class="btn tk-refresh"' + (busy ? ' disabled' : '') + '>' + (busy ? T('מרענן…', 'Refreshing…') : T('רענן טיקטים מהעורך', 'Refresh tickets from the editor')) + '</button>' : '') +
      (msg ? '<span class="tk-msg" role="alert">' + esc(msg) + '</span>' : '') + '</span></div>' +
      '<div class="tk-list">' + body + '</div>';
    paintStat();
  }

  host.addEventListener('click', function (e) {
    var f = e.target.closest('[data-f]');
    if (f) { filter = f.dataset.f; draw(); return; }
    if (e.target.closest('.tk-refresh')) { refresh(); return; }
    var c = e.target.closest('.tk-card'); if (!c) return;
    var s = e.target.closest('[data-seek]');
    if (s) { var v = c.querySelector('video'); if (v) { seekPlay(v, +s.dataset.seek); } return; }
    var b = e.target.closest('[data-img]');
    if (b) { var t = DATA.tickets[+c.dataset.i]; openLb(t.images.map(function (im) { return im.src; }), +b.dataset.img); }
  });
  function seekPlay(v, at) {
    var go = function () { try { v.currentTime = at; } catch (e) {} var p = v.play(); if (p && p.catch) p.catch(function () {}); };
    if (v.readyState >= 1) go(); else { v.addEventListener('loadedmetadata', go, { once: true }); v.load(); }
  }
  /* נגן אחד בכל פעם */
  host.addEventListener('play', function (e) {
    [].forEach.call(host.querySelectorAll('video'), function (v) { if (v !== e.target) v.pause(); });
  }, true);

  /* ---------- תמונה גדולה ---------- */
  var lb = null, lbList = [], lbIdx = 0;
  function lbShow(i) { lbIdx = (i + lbList.length) % lbList.length; lb.querySelector('img').src = lbList[lbIdx]; lb.querySelector('.c').textContent = (lbIdx + 1) + ' / ' + lbList.length; }
  function closeLb() { if (lb) { lb.remove(); lb = null; } }
  function openLb(list, i) {
    closeLb(); lbList = list;
    lb = document.createElement('div'); lb.className = 'tk-lb' + (list.length < 2 ? ' single' : '');
    lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true');
    lb.innerHTML = '<img alt=""><button type="button" class="x" aria-label="' + T('סגירה', 'Close') + '">×</button>' +
      '<button type="button" class="p" aria-label="' + T('התמונה הקודמת', 'Previous picture') + '">›</button><button type="button" class="n" aria-label="' + T('התמונה הבאה', 'Next picture') + '">‹</button><span class="c"></span>';
    lb.addEventListener('click', function (e) {
      if (e.target.closest('.p')) return lbShow(lbIdx - 1);
      if (e.target.closest('.n')) return lbShow(lbIdx + 1);
      closeLb();
    });
    document.body.appendChild(lb); lbShow(i); lb.querySelector('.x').focus();
  }
  document.addEventListener('keydown', function (e) {
    if (!lb) return;
    if (e.key === 'Escape') { e.stopPropagation(); closeLb(); }
    else if (e.key === 'ArrowRight') lbShow(lbIdx - 1);
    else if (e.key === 'ArrowLeft') lbShow(lbIdx + 1);
  }, true);

  /* ---------- הספירה בכרטיס "תיקונים" בעמוד הבית ---------- */
  function paintStat() {
    var el = document.querySelector('[data-stat="fixes"]');
    if (!el) return;
    var old = el.querySelector('.tk-stat');
    if (!DATA || !DATA.tickets.length) { if (old) old.remove(); return; }
    var n = DATA.tickets.filter(function (t) { return t.status !== 'fixed'; }).length;
    var text = ' · ' + (n === 1 ? T('טיקט פתוח אחד', '1 open ticket') : n + T(' טיקטים פתוחים', ' open tickets'));
    if (old && old.textContent === text && el.lastChild === old) return;
    if (old) old.remove();
    var sp = document.createElement('span'); sp.className = 'tk-stat no-i18n'; sp.textContent = text;
    el.appendChild(sp);
  }
  (function watchStat() {
    var el = document.querySelector('[data-stat="fixes"]');
    if (el) new MutationObserver(paintStat).observe(el, { childList: true });
  })();

  /* ---------- טעינה ורענון ---------- */
  function load() {
    return fetch('tickets.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      DATA = j && Array.isArray(j.tickets) ? j : null;
      if (DATA) DATA.tickets.sort(cmp);
    }).catch(function () { DATA = null; }).then(function () { draw(); mount(); });
  }
  function refresh() {
    if (busy || !LOCAL) return;
    busy = true; msg = ''; draw();
    fetch('/api/tickets/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || j.error || j.ok === false) throw new Error(j.error || 'HTTP ' + r.status); return j; }); })
      .then(function (j) { if (j.warnings && j.warnings.length) msg = j.warnings.join(' · '); })
      .catch(function (e) { msg = T('הרענון נכשל: ', 'The refresh failed: ') + e.message; })
      .then(function () { busy = false; return load(); })
      .then(function () { if (window.COLLAB && window.COLLAB.refreshStatus) window.COLLAB.refreshStatus(); });
  }
  fetch('seehear.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
    ((j && j.chapters) || []).forEach(function (c) { (c.scenes || []).forEach(function (s) { if (s.id && s.title) TITLES[s.id] = String(s.title).replace(/<[^>]*>/g, ''); }); });
    if (DATA) draw();
  }).catch(function () {});
  load();
})();
