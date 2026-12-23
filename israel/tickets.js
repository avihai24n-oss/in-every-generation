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
 *    מוצגת מיד עם "ממתין לסנכרון", ונכנסת לעורך בריצה הבאה של tools/sync_tickets.py.
 *
 * הכפתור "רענן" (אחד, בשני המצבים) משווה בין העורך לדשבורד ומביא מה שהשתנה:
 *  - באוויר: מפעיל את ה-workflow "Tickets sync" בגיטהאב (.github/workflows/tickets-sync.yml) עם
 *    הטוקן שהדשבורד כבר שומר בדפדפן (צריך לו הרשאת Actions), עוקב אחרי הריצה, ואם משהו השתנה
 *    מחכה שהאתר יפרסם את tickets.json החדש. "אין שינויים" מזוהה כך: ה-sha של israel/tickets.json
 *    בגיטהאב לפני הריצה ואחריה זהה (הריצה לא עשתה קומיט).
 *  - בשרת המקומי: POST /api/tickets/sync מריץ את אותו סקריפט על המחשב.
 *
 * קישור לטיקט: #tickets/<ticketId> פותח את הטאב על הכרטיס שלו. הערת לקוח ב"תיקונים" מקשרת לשם
 * (window.TICKETS.link), והכרטיס מקשר חזרה להערה (window.FIXES.ofTicket ב-index.html).
 *
 * בשרת המקומי הדף גם מתעדכן לבד: כשנכנסים אליו (או חוזרים אליו) רץ אותו סנכרון ברקע, לכל היותר פעם
 * ב-AUTO_EVERY בכל הטאבים יחד, ומה שהשתנה מצויר בלי טעינה מחדש (autoSync). באוויר אין רענון אוטומטי.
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

  var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'tickets.css?v=6';
  document.head.appendChild(css);

  var DATA = null;      /* tickets.json, או null כשאין קובץ */
  var TITLES = {};      /* מספר שוט -> הכותרת שלו ב"רואים שומעים" */
  var filter = COLLECT ? 'all' : 'open';
  var busy = false, msg = '', info = '';
  var GH = 'https://api.github.com/repos/avihai24n-oss/in-every-generation', WF = '/actions/workflows/tickets-sync.yml';
  var RUNKEY = 'ieg-tickets-run', CHKKEY = 'ieg-tickets-checked';
  var lastRunAt = 0;    /* באוויר: מתי הסתיימה הריצה האחרונה של ה-workflow */
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  var PENDING = {};     /* באוויר: שינויי סטטוס שמחכים לסנכרון. ticketId -> { status, by, at } */
  var saving = {}, cardMsg = {};
  var loaded = false, stale = false, autoRun = null, focusId = '';   /* הטיקט שהקישור הצביע עליו */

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
  function shotLabel(t, shot) {
    var s = t.shot || shot;
    return s ? T('שוט ', 'Shot ') + '<bdi>' + esc(s) + '</bdi>' + (t.takeNo != null ? ' · ' + T('טייק ', 'Take ') + t.takeNo : '') : '';
  }
  /* הטקסט של הטיקט בלי שורת הזיהוי "לקוח · סבב 2 · נושא N" */
  function noteText(t) { return String(t.text || '').replace(/^[ \t]*לקוח · סבב .*$/gm, '').replace(/\n{3,}/g, '\n\n').trim(); }
  /* הקישור חזרה להערת הלקוח. שם הסבב והנושא באים מ-index.html, ו-i18n.js מתרגם אותם */
  function clientLink(t) {
    var c = window.FIXES && window.FIXES.ofTicket(t.id);
    return c ? '<a class="tk-client" href="' + esc(c.hash) + '">' + T('לקוח', 'Client') + ' · <span>' + esc(c.round) + '</span> · <span>' + esc(c.topic) + '</span></a>' : '';
  }
  function card(t, i) {
    var fixed = eff(t) === 'fixed', wait = pend(t), sv = !!saving[t.id];
    var label = shotLabel(t) || T('טייק בלי מספר שוט', 'Take without a shot number');
    var at = t.timeSec != null ? Math.max(0, t.timeSec) : 0;
    var media = t.video
      ? '<video controls playsinline preload="none"' + (t.poster ? ' poster="' + esc(t.poster) + '"' : '') + ' src="' + esc(t.video) + (at ? '#t=' + at : '') + '" data-at="' + at + '"></video>'
      /* כל הטיקטים של הטייק תוקנו: הסרטון ירד מהדשבורד, נשארה תמונה מהרגע של ההערה */
      : t.poster ? '<button type="button" class="tk-still" data-poster aria-label="' + T('הגדל את התמונה', 'Enlarge the picture') + '"><img loading="lazy" alt="" src="' + esc(t.poster) + '"></button>' +
        (t.videoRemoved ? '<div class="tk-gone">' + (fixed ? T('הסרטון הוסר אחרי התיקון', 'The video was removed after the fix') : T('הסרטון יחזור ברענון הבא', 'The video comes back on the next refresh')) + '</div>' : '')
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
    return '<article class="tk-card ' + (fixed ? 'fixed' : 'open') + (t.id === focusId ? ' focus' : '') + '" data-i="' + i + '" data-id="' + esc(t.id) + '">' +
      '<div class="tk-media">' + media + '</div>' +
      '<div class="tk-body"><div class="tk-top"><span class="tk-label">' + label + '</span>' + moment +
      (CAN ? '<span class="tk-seg" role="group" aria-label="' + T('סטטוס הטיקט', 'Ticket status') + '">' +
        '<button type="button" class="open" data-set="open" aria-pressed="' + !fixed + '"' + (sv ? ' disabled' : '') + '>' + T('לא תוקן', 'Not fixed') + '</button>' +
        '<button type="button" class="fixed" data-set="fixed" aria-pressed="' + fixed + '"' + (sv ? ' disabled' : '') + '>' + T('תוקן', 'Fixed') + '</button></span>'
        : '<span class="tk-chip ' + (fixed ? 'fixed' : 'open') + '">' + (fixed ? T('תוקן', 'Fixed') : T('לא תוקן', 'Not fixed')) + '</span>') +
      (sv ? '<span class="tk-wait">' + T('שומר…', 'Saving…') + '</span>' : wait ? '<span class="tk-wait" title="' + T('ייכנס לעורך בלחיצה הבאה על רענן', 'Goes into the editor on the next Refresh') + '">' + T('ממתין לסנכרון', 'Waiting for sync') + (wait.by ? ' · ' + esc(wait.by) : '') + '</span>' : '') + '</div>' +
      (cardMsg[t.id] ? '<div class="tk-msg" role="alert">' + esc(cardMsg[t.id]) + '</div>' : '') +
      clientLink(t) +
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
    setTimeout(paintRefresh, 0);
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
        : CAN ? T('לחיצה על "תוקן" או "לא תוקן" נרשמת כאן מיד, ונכנסת לעורך בלחיצה הבאה על "רענן".', 'A click on "Fixed" or "Not fixed" is recorded here at once, and goes into the editor on the next "Refresh".')
          : T('הסטטוס משתנה בעורך.', 'The status is changed in the editor.')) + '</p>' +
      '<div class="tk-bar">' + fb('open', 'פתוחים', 'Open', nOpen) + fb('fixed', 'תוקנו', 'Fixed', nFixed) + fb('all', 'הכול', 'All', list.length) +
      '<span class="tk-side"><span class="tk-sync"></span>' +
      (CANREFRESH ? '<button type="button" class="btn tk-refresh" title="' + T('משווה בין העורך לדשבורד ומביא מה שהשתנה', 'Compares the editor with the dashboard and brings what changed') + '">' + T('רענן', 'Refresh') + '</button>' : '') +
      '<span class="tk-rf" role="status" aria-live="polite"></span></span></div>' +
      '<div class="tk-list">' + body + '</div>';
    if (loaded) document.dispatchEvent(new CustomEvent('tickets-loaded'));
  }

  /* ---------- קישור ישיר לטיקט: #tickets/<ticketId> ---------- */
  window.TICKETS = {
    ready: function () { return loaded && !!DATA; },
    /* הקישור שמופיע ליד הערת לקוח. טיקט שכבר לא ברשימה: הטייק שלו ירד מהטיימליין */
    link: function (id, shot) {
      var t = byId(id);
      if (!t) return '<span class="tkl gone no-i18n"><span>' + (shot ? T('שוט ', 'Shot ') + '<bdi>' + esc(shot) + '</bdi>: ' : '') + T('הטייק ירד מהטיימליין', 'The take left the timeline') + '</span></span>';
      var fixed = eff(t) === 'fixed';
      return '<a class="tkl no-i18n ' + (fixed ? 'fixed' : 'open') + '" href="#tickets/' + esc(id) + '" title="' + esc(t.take) + '"><span>' + T('טיקט', 'Ticket') + ' · ' + (shotLabel(t, shot) || esc(t.take)) + '</span><i>' + (fixed ? T('תוקן', 'Fixed') : T('לא תוקן', 'Not fixed')) + '</i></a>';
    },
    /* מתחת להערת הלקוח: הקישור, והטקסט העדכני של הטיקט כפי שהוא כתוב בעורך */
    note: function (id, shot) {
      var t = byId(id), text = t ? noteText(t) : '';
      return '<div class="fx-tk"><div class="fx-tk-h">' + this.link(id, shot) + (t ? '<span class="fx-tk-s no-i18n">' + T('הנוסח בטיקט', 'As written in the ticket') + (stale ? ' · ' + T('לא התעדכן', 'not updated') : '') + '</span>' : '') + '</div>' +
        (text ? '<p class="fx-tk-t" dir="auto">' + esc(text) + '</p>' : '') + '</div>';
    }
  };
  function byId(id) { return (DATA && DATA.tickets.filter(function (x) { return x.id === id; })[0]) || null; }
  function hashId() { var h = location.hash.slice(1).split('/'); return h[0] === 'tickets' && h[1] ? h[1] : ''; }
  var stopScroll = 0;
  function goTicket() {
    var id = hashId(), had = focusId;
    focusId = id;
    if (!loaded || (!id && !had)) return;
    var t = id && byId(id);
    if (id && !t) { focusId = ''; draw(); say(T('הטיקט הזה כבר לא ברשימה.', 'This ticket is no longer in the list.')); return; }
    /* הסינון עובר ל"הכול" רק כשהוא מסתיר את הטיקט */
    if (t && filter !== 'all' && (filter === 'fixed') !== (eff(t) === 'fixed')) filter = 'all';
    draw();
    if (!t) return;
    /* התמונות של הכרטיסים שמעל נטענות אחרי הציור ומזיזות את הדף: חוזרים לכרטיס, עד שהמשתמש גולל בעצמו */
    var n = ++stopScroll;
    [0, 250, 700, 1400].forEach(function (d) { setTimeout(function () {
      var c = n === stopScroll && !pane.hidden && host.querySelector('.tk-card.focus');
      if (c) c.scrollIntoView({ block: 'center' });
    }, d); });
  }
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (ev) { window.addEventListener(ev, function () { stopScroll++; }, { passive: true, capture: true }); });
  window.addEventListener('hashchange', goTicket);

  host.addEventListener('click', function (e) {
    var f = e.target.closest('[data-f]');
    if (f) { filter = f.dataset.f; focusId = ''; draw(); return; }
    if (e.target.closest('.tk-refresh')) { refresh(); return; }
    var c = e.target.closest('.tk-card'); if (!c) return;
    /* "אחורה" בדפדפן חוזר לכרטיס הזה */
    if (e.target.closest('.tk-client')) { if (!e.metaKey && !e.ctrlKey && !e.shiftKey) history.replaceState(null, '', '#tickets/' + c.dataset.id); return; }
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
      return idle().then(function () { return fetch('/api/tickets/status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: t.id, status: status }) }); })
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
    }).catch(function () { DATA = null; }).then(loadPending).then(function () { loaded = true; draw(); });
  }
  /* ---------- רענן: משווה בין העורך לדשבורד ---------- */
  var CANREFRESH = LOCAL || !!CO;
  function checkedAt() { return Math.max(+lsGet(CHKKEY) || 0, lastRunAt, DATA ? ms(DATA.syncedAt) : 0); }
  /* שורת המצב ליד הכפתור מתעדכנת במקום, בלי לצייר מחדש את הרשימה (סרטון שמתנגן לא נקטע) */
  function paintRefresh() {
    var b = host.querySelector('.tk-refresh'), st = host.querySelector('.tk-rf'), sy = host.querySelector('.tk-sync');
    if (b) { b.disabled = busy; b.textContent = busy ? T('מרענן…', 'Refreshing…') : T('רענן', 'Refresh'); }
    if (sy) { var c = checkedAt(); sy.textContent = c ? T('נבדק לאחרונה: ', 'Last checked: ') + when(new Date(c).toISOString()) : ''; if (stale) sy.textContent += (c ? ' · ' : '') + T('לא התעדכן', 'not updated'); }
    if (st) {
      st.className = 'tk-rf' + (msg ? ' err' : '');
      st.innerHTML = msg || esc(info);
    }
  }
  function say(text) { info = text; msg = ''; paintRefresh(); }
  function fail(html) { busy = false; msg = html; info = ''; lsSet(RUNKEY, null); paintRefresh(); }
  /* "נוספו 3 הערות, עודכנה 1" */
  function describe(j) {
    var c = (j && j.changes) || (j && j.lastSync) || null;
    if (j && j.changed === false) return T('אין שינויים, הדשבורד מעודכן', 'No changes, the dashboard is up to date');
    if (!c) return T('הדשבורד עודכן', 'The dashboard was updated');
    var n = function (x) { return Array.isArray(x) ? x.length : +x || 0; }, parts = [];
    var a = n(c.added), ch = n(c.changed), st = n(c.statusChanged), rm = n(c.removed);
    if (a) parts.push(a === 1 ? T('נוספה הערה אחת', '1 note added') : T('נוספו ' + a + ' הערות', a + ' notes added'));
    if (ch) parts.push(ch === 1 ? T('עודכנה 1', '1 updated') : T('עודכנו ' + ch, ch + ' updated'));
    if (st) parts.push(T('שונה סטטוס של ' + st, st + ' changed status'));
    var off = n(c.retired); if (off) parts.push(off === 1 ? T('ירד 1 מהטיימליין', '1 left the timeline') : T('ירדו ' + off + ' מהטיימליין', off + ' left the timeline'));
    if (rm) parts.push(rm === 1 ? T('הוסרה 1', '1 removed') : T('הוסרו ' + rm, rm + ' removed'));
    return parts.length ? parts.join(', ') : T('הדשבורד עודכן', 'The dashboard was updated');
  }
  function done(text) { busy = false; lsSet(RUNKEY, null); lsSet(CHKKEY, String(Date.now())); info = text; msg = ''; return load(); }

  function refresh() {
    if (busy || !CANREFRESH) return;
    busy = true; say(T('בודק מה חדש בעורך…', 'Checking what is new in the editor…'));
    if (LOCAL) return refreshLocal();
    refreshLive();
  }
  function syncLocal() {
    return fetch('/api/tickets/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || j.error || j.ok === false) throw new Error(j.error || 'HTTP ' + r.status); return j; }); });
  }

  /* --- בשרת המקומי: רענון ברקע ---
     השרת מריץ סנכרון אחד בכל פעם. לכן לחיצה על "רענן" או "תוקן" מחכה שהריצה ברקע תסתיים (idle). */
  var AUTO_EVERY = 3 * 60000, AUTOKEY = 'ieg-tickets-auto', NEWKEY = 'ieg-tickets-new';
  function idle() { return (autoRun || Promise.resolve()).catch(function () {}); }
  function autoSync() {
    if (!LOCAL || COLLECT || busy || autoRun || document.hidden || Object.keys(saving).length) return;
    var now = Date.now(), last = +lsGet(AUTOKEY) || 0;
    if (last <= now && now - last < AUTO_EVERY) return;
    lsSet(AUTOKEY, String(now));   /* לפני הריצה: טאב אחר או טעינה מחדש לא יתחילו עוד אחת */
    autoRun = syncLocal().then(function (j) {
      var was = stale; stale = false;
      lsSet(CHKKEY, String(Date.now()));
      if (j.changed === false && !was) { paintRefresh(); return; }
      lsSet(NEWKEY, String(Date.now()));   /* טאבים אחרים של הדשבורד */
      return true;
    }, function () { stale = true; return true; }).then(function (redraw) {
      autoRun = null;
      if (CO && CO.refreshStatus) CO.refreshStatus();
      if (redraw) softLoad();
    });
  }
  /* מצייר את מה שהשתנה בלי לזוז: הגלילה נשארת על מה שרואים, וסרטון לא נקטע */
  var softTimer = 0;
  function playing() {
    return !!document.fullscreenElement || [].some.call(host.querySelectorAll('video'), function (v) { return !v.paused && !v.ended; });
  }
  function softLoad() {
    clearTimeout(softTimer);
    /* בשניות הראשונות הדף עוד חוזר למקום שלו, וסרטון שמתנגן מסתיים קודם */
    var hold = performance.now() < 3300 ? 3300 - performance.now() : playing() || busy || Object.keys(saving).length ? 1500 : 0;
    if (hold) { softTimer = setTimeout(softLoad, hold); return; }
    fetch('tickets.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (j) {
      if (playing() || busy || Object.keys(saving).length) { softTimer = setTimeout(softLoad, 1500); return; }
      if (j && Array.isArray(j.tickets)) { DATA = j; DATA.tickets.sort(cmp); }
      still(draw);
    });
  }
  /* מה שרואים עכשיו למעלה במסך נשאר באותו גובה, גם כשמשהו מעליו נעלם או התארך */
  function still(fn) {
    var sel = !pane.hidden ? '#tickets .tk-card' : '#fx-list .fx-ch li', root = document.documentElement;
    var key = function (e) { return e.dataset.id; }, seen = [].filter.call(document.querySelectorAll(sel), function (e) { var b = e.getBoundingClientRect(); return b.height && b.bottom > 70; })
      .map(function (e) { return { k: key(e), y: e.getBoundingClientRect().top }; });
    var y = window.scrollY, vids = {}, act = document.activeElement && host.contains(document.activeElement);
    [].forEach.call(host.querySelectorAll('.tk-card'), function (c) { var v = c.querySelector('video'); if (v) vids[key(c)] = v; });
    root.style.overflowAnchor = 'none';
    fn();
    /* הסרטון הקיים חוזר לכרטיס שלו: נשאר במקום שבו עצרו אותו, ולא נטען שוב */
    [].forEach.call(host.querySelectorAll('.tk-card'), function (c) {
      var v = c.querySelector('video'), o = vids[key(c)];
      if (v && o && o.getAttribute('src') === v.getAttribute('src')) v.parentNode.replaceChild(o, v);
    });
    if (y > 0) {
      var now = {}; [].forEach.call(document.querySelectorAll(sel), function (e) { now[key(e)] = e; });
      var left = seen.filter(function (x) { return now[x.k]; });
      /* עדיף משהו שהראש שלו נראה: כרטיס חתוך למעלה יכול להשתנות בגובה ולהזיז את מה שמתחתיו */
      var a = left.filter(function (x) { return x.y >= 70; })[0] || left[0];
      window.scrollTo(0, a ? window.scrollY + now[a.k].getBoundingClientRect().top - a.y : y);
    }
    if (act && !host.contains(document.activeElement)) { var b = host.querySelector('.tk-refresh'); if (b) b.focus({ preventScroll: true }); }
    requestAnimationFrame(function () { root.style.overflowAnchor = ''; });
  }
  if (LOCAL && !COLLECT) {
    document.addEventListener('visibilitychange', function () { if (!document.hidden && loaded) autoSync(); });
    window.addEventListener('storage', function (e) { if (e.key === NEWKEY && e.newValue && loaded) { stale = false; softLoad(); } });
  }
  function refreshLocal() {
    idle().then(syncLocal)
      .then(function (j) { stale = false; lsSet(AUTOKEY, String(Date.now())); return done(describe(j) + (j.warnings && j.warnings.length ? ' · ' + j.warnings.join(' · ') : '')); })
      .catch(function (e) { fail(esc(T('הרענון נכשל: ', 'The refresh failed: ') + e.message)); })
      .then(function () { if (CO && CO.refreshStatus) CO.refreshStatus(); });
  }

  /* --- באוויר: ה-workflow בגיטהאב --- */
  function tok() { return lsGet('ieg-github-token') || ''; }
  function gh(path, opt) {
    opt = opt || {};
    var h = { Accept: 'application/vnd.github+json' }, t = tok();
    if (t) h.Authorization = 'Bearer ' + t;
    if (opt.body) h['Content-Type'] = 'application/json';
    return fetch(GH + path, { method: opt.method || 'GET', headers: h, body: opt.body, cache: 'no-store' });
  }
  function ghJson(path) { return gh(path).then(function (r) { return r.ok ? r.json() : r.status === 404 ? null : Promise.reject(new Error('GitHub ' + r.status)); }); }
  function wait(msec) { return new Promise(function (res) { setTimeout(res, msec); }); }
  /* tickets.json כפי שהוא עכשיו בגיטהאב: ה-sha שלו, ומה שכתוב בו */
  function ghTickets() {
    return ghJson('/contents/israel/tickets.json?ref=main&t=' + Date.now()).then(function (j) {
      if (!j) return { sha: null, doc: null };
      var doc = null;
      try { var b = atob(String(j.content || '').replace(/\s/g, '')), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); doc = JSON.parse(new TextDecoder().decode(u)); } catch (e) {}
      return { sha: j.sha, doc: doc };
    });
  }
  var PERM = T('לטוקן של גיטהאב אין הרשאה להפעיל את הרענון. צריך טוקן עם הרשאת Actions (קריאה וכתיבה) על הריפו.', 'The GitHub token may not start the refresh. It needs the Actions permission (read and write) on the repository.');
  function refreshLive() {
    var before, lastId = 0;
    Promise.resolve(CO.ensureAuth ? CO.ensureAuth() : true).then(function () {
      if (!tok()) throw { say: T('כדי לרענן מהאתר צריך טוקן של גיטהאב (פעם אחת בדפדפן הזה).', 'Refreshing from the site needs a GitHub token (once in this browser).') };
      return ghTickets();
    }).then(function (t) {
      before = t.sha;
      return gh(WF + '/runs?per_page=1&t=' + Date.now());
    }).then(function (r) {
      if (r.status === 404) throw { say: T('הרענון עוד לא הותקן בריפו (ה-workflow "Tickets sync" חסר), או שלטוקן אין גישה אליו.', 'The refresh is not installed in the repository yet (the "Tickets sync" workflow is missing), or the token cannot see it.') };
      if (r.status === 401) throw { say: T('הטוקן של גיטהאב לא תקף.', 'The GitHub token is not valid.') };
      return r.ok ? r.json() : { workflow_runs: [] };
    }).then(function (j) {
      lastId = ((j.workflow_runs || [])[0] || {}).id || 0;
      return gh(WF + '/dispatches', { method: 'POST', body: JSON.stringify({ ref: 'main' }) });
    }).then(function (r) {
      if (r.status === 401) throw { say: T('הטוקן של גיטהאב לא תקף.', 'The GitHub token is not valid.') };
      if (r.status === 403 || r.status === 404) throw { say: PERM };
      if (!r.ok) throw new Error('GitHub ' + r.status);
      var run = { lastId: lastId, before: before || '', at: Date.now(), id: 0 };
      lsSet(RUNKEY, JSON.stringify(run));
      return follow(run);
    }).catch(function (e) { fail(esc(e && e.say ? e.say : T('הרענון נכשל: ', 'The refresh failed: ') + ((e && e.message) || e))); });
  }
  /* עוקב אחרי ריצה שהתחילה (גם אחרי טעינה מחדש של הדף) */
  function follow(run) {
    var link = function (r) { return r && r.html_url ? ' <a href="' + esc(r.html_url) + '" target="_blank" rel="noopener">' + T('לפרטי הריצה', 'Run details') + '</a>' : ''; };
    function step() {
      if (Date.now() - run.at > 15 * 60000) throw { say: T('הרענון לא הסתיים אחרי רבע שעה. נסה שוב.', 'The refresh did not finish after 15 minutes. Try again.') };
      if (!run.id) {
        return ghJson(WF + '/runs?event=workflow_dispatch&per_page=10&t=' + Date.now()).then(function (j) {
          var mine = ((j && j.workflow_runs) || []).filter(function (r) { return r.id > run.lastId; }).sort(function (a, b) { return a.id - b.id; })[0];
          if (mine) { run.id = mine.id; lsSet(RUNKEY, JSON.stringify(run)); }
          else if (Date.now() - run.at > 90000) throw { say: T('גיטהאב לא התחיל את הרענון. נסה שוב.', 'GitHub did not start the refresh. Try again.') };
          return wait(run.id ? 0 : 3000).then(step);
        });
      }
      return ghJson('/actions/runs/' + run.id + '?t=' + Date.now()).then(function (r) {
        if (!r) throw new Error('GitHub 404');
        if (r.status !== 'completed') {
          say(r.status === 'in_progress' ? T('בודק מה חדש בעורך…', 'Checking what is new in the editor…') : T('ממתין בתור בגיטהאב…', 'Waiting in line on GitHub…'));
          return wait(4000).then(step);
        }
        if (r.conclusion === 'success') return finish(run);
        /* נכשל: האם חסרים הסודות? */
        return ghJson('/actions/runs/' + run.id + '/jobs').catch(function () { return null; }).then(function (j) {
          var bad = '';
          ((j && j.jobs) || []).forEach(function (job) { (job.steps || []).forEach(function (s) { if (s.conclusion === 'failure' && !bad) bad = s.name; }); });
          throw { html: (/secrets/i.test(bad) ? T('הרענון נכשל: בריפו חסרים הסודות של העורך (OUR_EDITOR_API, OUR_EDITOR_CLIENT_ID, OUR_EDITOR_CLIENT_SECRET).', 'The refresh failed: the editor secrets are missing in the repository (OUR_EDITOR_API, OUR_EDITOR_CLIENT_ID, OUR_EDITOR_CLIENT_SECRET).')
            : r.conclusion === 'cancelled' ? T('הרענון בוטל.', 'The refresh was cancelled.') : T('הרענון נכשל בגיטהאב.', 'The refresh failed on GitHub.')) + link(r) };
        });
      });
    }
    return step().catch(function (e) { fail(e && e.html ? e.html : esc(e && e.say ? e.say : T('הרענון נכשל: ', 'The refresh failed: ') + ((e && e.message) || e))); });
  }
  /* הריצה הצליחה: אותו sha = אין שינויים. אחרת מחכים שהאתר יפרסם את הקובץ החדש */
  function finish(run) {
    return ghTickets().then(function (t) {
      lastRunAt = Date.now();
      if ((t.sha || '') === run.before) return done(describe({ changed: false }));
      var want = t.doc && t.doc.lastSync && t.doc.lastSync.at, line = describe(t.doc || {}), tries = 0;
      say(line + ' · ' + T('מחכה שהאתר יתעדכן…', 'waiting for the site to update…'));
      function published() {
        return fetch('tickets.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (j) {
          if (j && j.lastSync && want && j.lastSync.at === want) return done(line);
          if (++tries > 60) { busy = false; lsSet(RUNKEY, null); lsSet(CHKKEY, String(Date.now())); say(line + ' · ' + T('האתר יתעדכן בדקות הקרובות, ואז צריך לטעון את הדף מחדש.', 'the site will update in a few minutes; then reload the page.')); return; }
          return wait(5000).then(published);
        });
      }
      return published();
    });
  }
  /* בטעינה: ריצה שהתחילה לפני טעינה מחדש של הדף ממשיכה, ו"נבדק לאחרונה" מגיע מגיטהאב */
  function resume() {
    if (LOCAL || !CO) return;
    var run = null; try { run = JSON.parse(lsGet(RUNKEY) || 'null'); } catch (e) {}
    if (run && run.at && Date.now() - run.at < 15 * 60000 && tok()) { busy = true; info = T('בודק מה חדש בעורך…', 'Checking what is new in the editor…'); paintRefresh(); follow(run); }
    else lsSet(RUNKEY, null);
    ghJson(WF + '/runs?status=completed&per_page=1').then(function (j) {
      var r = j && (j.workflow_runs || [])[0];
      if (r && r.conclusion === 'success') { lastRunAt = ms(r.updated_at); paintRefresh(); }
    }).catch(function () {});
  }
  fetch('seehear.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
    ((j && j.chapters) || []).forEach(function (c) { (c.scenes || []).forEach(function (s) { if (s.id && s.title) TITLES[s.id] = String(s.title).replace(/<[^>]*>/g, ''); }); });
    if (DATA) draw();
  }).catch(function () {});
  load().then(function () { goTicket(); resume(); autoSync(); });
})();
