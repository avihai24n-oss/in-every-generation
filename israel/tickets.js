/* tickets.js: הטאב "טיקטים" (טיקטים מהעורך). נפרד מהטאב "תיקונים" (סבבי התיקונים).
 *
 * טיקט = הערה שאביחי כותב על טייק בעורך שלנו (הפרויקט המשותף "הסיפור של ישראל").
 * scripts/sync_tickets.py מושך אותם מהעורך וכותב את israel/tickets.json ואת israel/tickets/
 * (תצוגה מקדימה 480p של הטייק, פוסטר ותמונות).
 *
 * הטאב עצמו רשום ב-index.html (שורה ב-TABS ו-<div id="p-tickets">). כל השאר כאן.
 *
 * תוקן / לא תוקן:
 *  - בשרת המקומי (localhost:8642): POST /api/tickets/status כותב ישר לפרויקט בעורך, ואז מושך מחדש.
 *    יש שם גם "רענן טיקטים מהעורך" (POST /api/tickets/sync).
 *  - באוויר (GitHub Pages): אין גישה לעורך. הלחיצה נרשמת ב-israel/tickets-status.json בגיטהאב
 *    ({ ticketId: { status, by, at } }), באותה דרך שבה collab.js שומר (COLLAB.loadFile / saveFile),
 *    מוצגת מיד עם "ממתין לסנכרון", ונכנסת לעורך בריצה הבאה של sync_tickets.py.
 *
 * אנגלית: הטקסטים של הממשק נכתבים כאן בשתי השפות (T). טקסט ההערה עצמו עובר דרך i18n.js.
 */
(function () {
  'use strict';
  var pane = document.getElementById('p-tickets');
  if (!pane) return;
  var EN = !!(window.I18N && window.I18N.en);
  var COLLECT = /[?&]i18n=collect\b/.test(location.search);
  var CO = window.COLLAB || null;
  var LOCAL = !!(CO && CO.local);
  var SFILE = 'israel/tickets-status.json', LSKEY = 'ieg-tickets-pending';
  /* העורך שלנו בענן (הפרויקט המשותף חי שם, גם כשהדשבורד מקומי). ?project=&ticket= פותח את הפרויקט על הטיקט. */
  var EDITOR_URL = 'https://our-editor-api.todo-ai31.workers.dev/';
  function T(he, en) { return EN ? en : he; }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function clock(s) { s = Math.max(0, s); var m = Math.floor(s / 60), r = Math.floor(s % 60); return m + ':' + pad(r); }
  function when(iso) {
    var d = iso ? new Date(iso) : null;
    if (!d || isNaN(d)) return '';
    return pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'tickets.css?v=3';
  document.head.appendChild(css);

  var DATA = null;      /* tickets.json, או null כשאין קובץ */
  var TITLES = {};      /* מספר שוט -> הכותרת שלו ב"רואים שומעים" */
  var filter = COLLECT ? 'all' : 'open';
  var busy = false, msg = '';
  var PENDING = {};     /* באוויר: שינויי סטטוס שמחכים לסנכרון. ticketId -> { status, by, at } */
  var saving = {}, cardMsg = {};

  var host = document.createElement('section'); host.id = 'tickets';
  pane.appendChild(host);

  /* ---------- הטאב והכרטיס בעמוד הבית (index.html מצייר אותם בעברית ובלי אייקון) ---------- */
  var tabBtn = document.querySelector('.tab[data-tab="tickets"]');
  var tile = document.querySelector('.tile[data-go="tickets"]');
  if (EN && tabBtn) tabBtn.textContent = 'Tickets';
  if (tile) {
    if (EN) { tile.querySelector('h2').textContent = 'Tickets'; tile.querySelector('p').textContent = 'Notes on takes from the editor: the video, the note, and fixed or not.'; }
    var ic = tile.querySelector('.tile-ic');
    if (ic && !ic.firstChild) ic.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="m9 10 2 2 4-4"/></svg>';
  }

  /* ---------- הסטטוס בפועל: מה שבעורך, ובאוויר גם שינוי שמחכה לסנכרון ---------- */
  function ms(iso) { var d = iso ? new Date(iso).getTime() : 0; return isNaN(d) ? 0 : d; }
  /* שינוי שמחכה תקף רק אם נעשה אחרי השינוי האחרון של הטיקט בעורך (אחרת העורך קובע) */
  function pend(t) {
    var p = !LOCAL && PENDING[t.id];
    if (!p || (p.status !== 'fixed' && p.status !== 'open') || p.status === t.status) return null;
    return ms(p.at) + 1000 > Math.max(ms(t.date), ms(t.fixedAt)) ? p : null;
  }
  function eff(t) { var p = pend(t); return p ? p.status : (t.status === 'fixed' ? 'fixed' : 'open'); }
  function lsPending(v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(LSKEY) || '{}') || {}; localStorage.setItem(LSKEY, JSON.stringify(v)); } catch (e) {} return {}; }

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
  /* אפשר לשנות סטטוס: בשרת המקומי תמיד, באוויר דרך מנגנון השמירה של collab.js */
  var CAN = LOCAL || !!(CO && CO.loadFile && CO.saveFile);
  function card(t, i) {
    var fixed = eff(t) === 'fixed', wait = pend(t), sv = !!saving[t.id];
    var label = t.shot ? T('שוט ', 'Shot ') + '<bdi>' + esc(t.shot) + '</bdi>' + (t.takeNo != null ? ' · ' + T('טייק ', 'Take ') + t.takeNo : '') : T('טייק בלי מספר שוט', 'Take without a shot number');
    var at = t.timeSec != null ? Math.max(0, t.timeSec) : 0;
    var media = t.video
      ? '<video controls playsinline preload="none"' + (t.poster ? ' poster="' + esc(t.poster) + '"' : '') + ' src="' + esc(t.video) + (at ? '#t=' + at : '') + '" data-at="' + at + '"></video>'
      /* כל הטיקטים של הטייק תוקנו: הסרטון ירד מהדשבורד, נשארה תמונה מהרגע של ההערה */
      : t.poster ? '<button type="button" class="tk-still" data-poster aria-label="' + T('הגדל את התמונה', 'Enlarge the picture') + '"><img loading="lazy" alt="" src="' + esc(t.poster) + '"></button>' +
        (t.videoRemoved ? '<div class="tk-gone">' + (fixed ? T('הסרטון הוסר אחרי התיקון', 'The video was removed after the fix') : T('הסרטון יחזור בסנכרון הבא', 'The video comes back on the next sync')) + '</div>' : '')
        : '<div class="tk-novid">' + T('אין תצוגה מקדימה לטייק הזה', 'No preview for this take') + '</div>';
    var edit = DATA && DATA.projectId
      ? '<a class="btn tk-edit" target="_blank" rel="noopener" href="' + esc(EDITOR_URL + '?project=' + encodeURIComponent(DATA.projectId) + '&ticket=' + encodeURIComponent(t.id)) + '">' + T('פתח בעורך', 'Open in editor') + ' ↗</a>' : '';
    var moment = t.timeSec != null
      ? (t.video ? '<button type="button" class="tk-time no-i18n" data-seek="' + at + '" title="' + T('נגן מהרגע של ההערה', 'Play from the moment of the note') + '">▶ ' + clock(at) + '</button>' : '<span class="tk-time no-i18n">' + clock(at) + '</span>')
      : '<span class="tk-time">' + T('כל הטייק', 'Whole take') + '</span>';
    var meta = [t.author ? esc(t.author) : '', when(t.date), t.onTimeline ? T('בטיימליין', 'On the timeline') : T('לא בטיימליין', 'Not on the timeline'), fixed && !wait && t.fixedAt ? T('תוקן ב-', 'Fixed on ') + when(t.fixedAt) : ''].filter(Boolean).join(' · ');
    var imgs = (t.images || []).map(function (im, k) {
      return '<button type="button" data-img="' + k + '" aria-label="' + T('הגדל תמונה ', 'Enlarge picture ') + (k + 1) + '"><img loading="lazy" alt="" src="' + esc(im.src) + '"></button>';
    }).join('');
    return '<article class="tk-card ' + (fixed ? 'fixed' : 'open') + '" data-i="' + i + '" data-id="' + esc(t.id) + '">' +
      '<div class="tk-media">' + media + '</div>' +
      '<div class="tk-body"><div class="tk-top"><span class="tk-label">' + label + '</span>' + moment +
      (CAN ? '<span class="tk-seg" role="group" aria-label="' + T('סטטוס הטיקט', 'Ticket status') + '">' +
        '<button type="button" class="open" data-set="open" aria-pressed="' + !fixed + '"' + (sv ? ' disabled' : '') + '>' + T('לא תוקן', 'Not fixed') + '</button>' +
        '<button type="button" class="fixed" data-set="fixed" aria-pressed="' + fixed + '"' + (sv ? ' disabled' : '') + '>' + T('תוקן', 'Fixed') + '</button></span>'
        : '<span class="tk-chip ' + (fixed ? 'fixed' : 'open') + '">' + (fixed ? T('תוקן', 'Fixed') : T('לא תוקן', 'Not fixed')) + '</span>') +
      (sv ? '<span class="tk-wait">' + T('שומר…', 'Saving…') + '</span>' : wait ? '<span class="tk-wait" title="' + T('ייכנס לעורך בסנכרון הבא', 'Goes into the editor on the next sync') + '">' + T('ממתין לסנכרון', 'Waiting for sync') + (wait.by ? ' · ' + esc(wait.by) : '') + '</span>' : '') + '</div>' +
      (cardMsg[t.id] ? '<div class="tk-msg" role="alert">' + esc(cardMsg[t.id]) + '</div>' : '') +
      '<p class="tk-text" dir="auto">' + esc(t.text) + '</p>' +
      (imgs ? '<div class="tk-imgs">' + imgs + '</div>' : '') +
      '<div class="tk-meta">' + meta + '</div>' +
      (t.take ? '<div class="tk-file no-i18n">' + esc(t.take) + '</div>' : '') +
      (edit ? '<div class="tk-acts">' + edit + '</div>' : '') +
      '</div></article>';
  }

  function draw() {
    var list = DATA ? DATA.tickets : [];
    var nOpen = list.filter(function (t) { return eff(t) !== 'fixed'; }).length, nFixed = list.length - nOpen;
    paintStat(list.length, nOpen);
    var shown = list.filter(function (t) { return filter === 'all' || (filter === 'fixed') === (eff(t) === 'fixed'); });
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
      '<p class="sintro">' + T('הערות שאביחי כותב על טייקים בעורך, עם הסרטון והרגע בשוט. ', 'Notes Avihai writes on takes in the editor, with the video and the moment in the shot. ') +
      (LOCAL ? T('לחיצה על "תוקן" או "לא תוקן" נשמרת ישר בעורך.', 'A click on "Fixed" or "Not fixed" is saved straight into the editor.')
        : CAN ? T('לחיצה על "תוקן" או "לא תוקן" נרשמת כאן מיד, ונכנסת לעורך בסנכרון הבא מהמחשב של אביחי.', 'A click on "Fixed" or "Not fixed" is recorded here at once, and goes into the editor on the next sync from Avihai\'s computer.')
          : T('הסטטוס משתנה בעורך.', 'The status is changed in the editor.')) + '</p>' +
      '<div class="tk-bar">' + fb('open', 'פתוחים', 'Open', nOpen) + fb('fixed', 'תוקנו', 'Fixed', nFixed) + fb('all', 'הכול', 'All', list.length) +
      '<span class="tk-side">' + (DATA && DATA.syncedAt ? '<span class="tk-sync">' + T('עודכן לאחרונה: ', 'Last updated: ') + when(DATA.syncedAt) + '</span>' : '') +
      (LOCAL ? '<button type="button" class="btn tk-refresh"' + (busy ? ' disabled' : '') + '>' + (busy ? T('מרענן…', 'Refreshing…') : T('רענן טיקטים מהעורך', 'Refresh tickets from the editor')) + '</button>' : '') +
      (msg ? '<span class="tk-msg" role="alert">' + esc(msg) + '</span>' : '') + '</span></div>' +
      '<div class="tk-list">' + body + '</div>';
  }

  host.addEventListener('click', function (e) {
    var f = e.target.closest('[data-f]');
    if (f) { filter = f.dataset.f; draw(); return; }
    if (e.target.closest('.tk-refresh')) { refresh(); return; }
    var c = e.target.closest('.tk-card'); if (!c) return;
    var st = e.target.closest('[data-set]');
    if (st) { if (st.getAttribute('aria-pressed') !== 'true') setStatus(DATA.tickets[+c.dataset.i], st.dataset.set); return; }
    var s = e.target.closest('[data-seek]');
    if (s) { var v = c.querySelector('video'); if (v) { seekPlay(v, +s.dataset.seek); } return; }
    if (e.target.closest('[data-poster]')) { openLb([DATA.tickets[+c.dataset.i].poster], 0); return; }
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

  /* ---------- הספירה בכרטיס "טיקטים" בעמוד הבית ---------- */
  function paintStat(all, open) {
    var el = document.querySelector('[data-stat="tickets"]');
    if (!el) return;
    el.textContent = !DATA ? T('עוד אין טיקטים', 'No tickets yet')
      : (open === 1 ? T('טיקט פתוח אחד', '1 open ticket') : open + T(' פתוחים', ' open')) + ' · ' + (all - open) + T(' תוקנו', ' fixed');
  }

  /* ---------- שינוי סטטוס ---------- */
  function setStatus(t, status) {
    if (!t || saving[t.id] || !CAN) return;
    saving[t.id] = true; delete cardMsg[t.id]; draw();
    var done = function (e) {
      delete saving[t.id];
      if (e && e.code !== 'cancel') cardMsg[t.id] = T('הסטטוס לא נשמר: ', 'The status was not saved: ') + (e.message || e);
    };
    if (LOCAL) {
      return fetch('/api/tickets/status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: t.id, status: status }) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || j.error || j.ok === false) throw new Error(j.error || 'HTTP ' + r.status); }); })
        .then(function () { done(); }, done).then(load)
        .then(function () { if (CO && CO.refreshStatus) CO.refreshStatus(); });
    }
    /* באוויר: קריאה, מיזוג וכתיבה של tickets-status.json בגיטהאב, עם ניסיון חוזר אם מישהו שמר באותו רגע */
    var name = ''; try { name = localStorage.getItem('ieg-name') || ''; } catch (e) {}
    var ent = { status: status, by: name, at: new Date().toISOString() }, tries = 0;
    function attempt() {
      return CO.loadFile(SFILE).then(function (f) {
        var d = {}; try { d = f ? JSON.parse(f.text) || {} : {}; } catch (e) { d = {}; }
        d[t.id] = ent;
        return CO.saveFile(SFILE, JSON.stringify(d, null, 1) + '\n', f && f.sha, 'Ticket status from the dashboard').then(function () { return d; });
      }).catch(function (e) { if (e && e.code === 'conflict' && ++tries < 4) return attempt(); throw e; });
    }
    return attempt().then(function (d) {
      PENDING = d; var mine = lsPending(); mine[t.id] = ent; lsPending(mine); done();
    }, done).then(draw);
  }
  function loadPending() {
    if (LOCAL) return Promise.resolve();
    return fetch('tickets-status.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }).then(function (d) {
      PENDING = d && typeof d === 'object' ? d : {};
      /* מה שנלחץ בדפדפן הזה ועוד לא הגיע לעותק שבאוויר (גיטהאב מפרסם בדקה איחור) */
      var mine = lsPending(), synced = DATA ? ms(DATA.syncedAt) : 0, keep = {};
      Object.keys(mine).forEach(function (id) {
        var m = mine[id]; if (!m || ms(m.at) <= synced) return;
        keep[id] = m; if (!PENDING[id] || ms(PENDING[id].at) < ms(m.at)) PENDING[id] = m;
      });
      lsPending(keep);
    });
  }

  /* ---------- טעינה ורענון ---------- */
  function load() {
    return fetch('tickets.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      DATA = j && Array.isArray(j.tickets) ? j : null;
      if (DATA) DATA.tickets.sort(cmp);
    }).catch(function () { DATA = null; }).then(loadPending).then(draw);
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
