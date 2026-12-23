/* collab.js: שמירה, הערות ודחיפה לאוויר בדשבורד "הסיפור של ישראל".
 *
 * שני מצבים:
 *  - מקומי (http://localhost:8642, scripts/dashboard_server.py): שמירה כותבת לדיסק,
 *    ובסוף העבודה "⬆ דחוף לאוויר" מעלה את מה שנבחר.
 *  - באוויר (GitHub Pages): שמירה דרך "השומר" (Google Apps Script עם סיסמה),
 *    ואם עוד לא הוגדר, דרך טוקן גיטהאב כמו קודם.
 * הערות תמיד בלייב: נשמרות ב-israel/comments.json בגיטהאב, מכל מצב.
 */
(function () {
  'use strict';
  /* כתובת השומר (Apps Script). כל עוד ריקה, באוויר עובדים עם טוקן גיטהאב. */
  var KEEPER = '';
  var REPO = 'avihai24n-oss/in-every-generation', BRANCH = 'main';
  var GHAPI = 'https://api.github.com/repos/' + REPO + '/contents/';
  var CFILE = 'israel/comments.json';
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && location.port === '8642';
  var K = { name: 'ieg-name', pass: 'ieg-pass', tok: 'ieg-github-token', seen: 'ieg-comments-seen' };

  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function b64dec(s) { var b = atob(s.replace(/\n/g, '')), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new TextDecoder().decode(u); }
  function b64enc(s) { var u = new TextEncoder().encode(s), b = ''; for (var i = 0; i < u.length; i++) b += String.fromCharCode(u[i]); return btoa(b); }
  function err(code, msg) { var e = new Error(msg); e.code = code; return e; }
  function jfetch(url, opt) {
    return fetch(url, opt).then(function (r) {
      return r.text().then(function (t) { var j = {}; try { j = t ? JSON.parse(t) : {}; } catch (e) { j = { error: t }; } return { r: r, j: j }; });
    });
  }

  /* לינק עם סיסמה: ...?k=<סיסמה> נשמר בדפדפן ונמחק מהכתובת */
  (function () {
    var m = location.search.match(/[?&]k=([^&]+)/);
    if (!m) return;
    ls(K.pass, decodeURIComponent(m[1]));
    var q = location.search.replace(/([?&])k=[^&]+&?/, '$1').replace(/[?&]$/, '');
    history.replaceState(null, '', location.pathname + q + location.hash);
  })();

  /* ---------- חלון שאלה קטן ---------- */
  var css = document.createElement('style');
  css.textContent =
    '.cb-ask,.cb-modal{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9500;display:flex;align-items:center;justify-content:center;padding:16px}' +
    '.cb-ask[hidden],.cb-modal[hidden]{display:none}' +
    '.cb-ask form,.cb-mbox{background:#fff;border-radius:14px;padding:20px;max-width:520px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,.25);direction:rtl;font-size:15px}' +
    '.cb-ask h4,.cb-mbox h4{margin:0 0 6px;font-size:17px}.cb-ask p{margin:0 0 12px;color:#666;font-size:13.5px}' +
    '.cb-ask input{width:100%;box-sizing:border-box;font:inherit;padding:9px 12px;border:1px solid #bbb;border-radius:8px;margin-bottom:12px}' +
    '.cb-row{display:flex;gap:8px;justify-content:flex-start;flex-wrap:wrap}' +
    '.cb-b{font:inherit;font-size:14px;padding:7px 14px;border:1px solid #000;border-radius:999px;background:#fff;cursor:pointer}' +
    '.cb-b.pri{background:#1F6F6B;border-color:#1F6F6B;color:#fff}.cb-b:disabled{opacity:.5;cursor:default}' +
    /* כפתור הערה ליד פריט */
    '.cm-btn{font:inherit;font-size:12px;line-height:1;border:1px solid #d5d5d5;background:#fff;border-radius:999px;padding:4px 7px;cursor:pointer;color:#666;white-space:nowrap;vertical-align:middle}' +
    '.cm-btn:hover{border-color:#1F6F6B;color:#1F6F6B}.cm-btn.has{background:#FFF4D6;border-color:#E2B33C;color:#7a5600;font-weight:600}' +
    '.cm-btn.new{box-shadow:0 0 0 2px #E2B33C}' +
    '#seehear td.n .cm-btn{display:block;margin-top:6px}' +
    '.card .namerow .cm-btn{margin-inline-start:auto}' +
    '.cm-flash{animation:cmflash 1.6s ease}@keyframes cmflash{0%,40%{background:#FFF4D6}100%{background:transparent}}' +
    /* מגירת ההערות */
    '.cm-drawer{position:fixed;top:0;bottom:0;left:0;width:min(420px,100vw);background:#fff;z-index:9200;box-shadow:4px 0 30px rgba(0,0,0,.18);display:flex;flex-direction:column;direction:rtl;font-size:15px;transform:translateX(-105%);transition:transform .2s ease}' +
    '.cm-drawer.open{transform:none}' +
    '.cm-head{display:flex;align-items:flex-start;gap:10px;padding:16px 18px;border-bottom:1px solid #eee}.cm-head h4{margin:0;font-size:16px;flex:1}.cm-head small{display:block;color:#888;font-weight:400;font-size:12.5px;margin-top:3px}' +
    '.cm-x{border:0;background:none;font-size:24px;line-height:1;cursor:pointer;color:#555}' +
    '.cm-tabs{display:flex;gap:6px;padding:10px 18px 0}.cm-tabs button{font:inherit;font-size:13px;border:1px solid #ccc;background:#fff;border-radius:999px;padding:4px 10px;cursor:pointer}.cm-tabs button[aria-pressed=true]{background:#000;color:#fff;border-color:#000}' +
    '.cm-list{flex:1;overflow:auto;padding:12px 18px}' +
    '.cm-th{border:1px solid #e6e6e6;border-radius:12px;padding:12px;margin-bottom:12px;background:#fff}.cm-th.res{background:#f6f6f6;opacity:.75}' +
    '.cm-th .cm-where{font-size:12.5px;color:#1F6F6B;margin-bottom:8px;cursor:pointer;text-decoration:underline;text-underline-offset:2px}' +
    '.cm-c{padding:6px 0}.cm-c+.cm-c{border-top:1px dashed #eee;margin-top:6px;padding-top:10px}' +
    '.cm-meta{font-size:12.5px;color:#888;display:flex;gap:8px;align-items:baseline}.cm-meta b{color:#222;font-size:13.5px}' +
    '.cm-tx{margin-top:4px;white-space:pre-wrap;word-break:break-word;line-height:1.5}' +
    '.cm-acts{display:flex;gap:12px;margin-top:8px;font-size:12.5px}.cm-acts button{font:inherit;border:0;background:none;color:#1F6F6B;cursor:pointer;padding:0}.cm-acts button.del{color:#a33}' +
    '.cm-reply{margin-top:8px}' +
    '.cm-form{border-top:1px solid #eee;padding:12px 18px 16px;display:grid;gap:8px}' +
    '.cm-form input,.cm-form textarea,.cm-reply textarea{font:inherit;font-size:14px;padding:8px 10px;border:1px solid #ccc;border-radius:8px;width:100%;box-sizing:border-box}' +
    '.cm-form textarea,.cm-reply textarea{min-height:64px;resize:vertical}' +
    '.cm-state{font-size:12.5px;color:#888;min-height:1em}.cm-empty{color:#999;font-size:14px;padding:20px 0;text-align:center}' +
    /* הסרגל הצף */
    '.cb-dock{position:fixed;left:16px;bottom:16px;z-index:9100;display:flex;gap:8px;flex-wrap:wrap;direction:rtl;align-items:center}' +
    '.cm-drawer.open~.cb-dock{left:calc(min(420px,100vw) + 16px)}@media(max-width:700px){.cm-drawer.open~.cb-dock{display:none}}' +
    '.cb-files .grp{margin-top:8px;padding-top:6px;border-top:1px solid #eee;font-size:12px;color:#888;direction:rtl;text-align:right}' +
    '.cb-dock .cb-b{box-shadow:0 4px 14px rgba(0,0,0,.12);background:#fff}.cb-dock .cb-b.pri{background:#1F6F6B}' +
    '.cb-dock .cb-mode{font-size:12px;color:#666;background:#fff;border:1px solid #ddd;border-radius:999px;padding:5px 10px}' +
    '.cb-dock .cb-dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#E2B33C;margin-inline-start:6px;vertical-align:middle}' +
    '.cb-files{max-height:46vh;overflow:auto;border:1px solid #eee;border-radius:8px;padding:6px 10px;margin:10px 0}' +
    '.cb-files label{display:flex;gap:8px;align-items:center;padding:4px 0;font-size:13px;direction:ltr;justify-content:flex-end}.cb-files code{font-size:12px}' +
    '.cb-files .st{font-size:11px;color:#888;min-width:20px}' +
    '.cb-out{font-size:13px;margin-top:10px;white-space:pre-wrap}' +
    '@media(max-width:700px){' +
        '.cb-dock{left:12px;bottom:calc(12px + env(safe-area-inset-bottom))}' +
        'body{padding-bottom:calc(64px + env(safe-area-inset-bottom))}' +
        '.cm-head{padding:calc(10px + env(safe-area-inset-top)) 14px 10px 8px;align-items:center}' +
        '.cm-x{width:44px;height:44px;font-size:28px}' +
        '.cm-tabs{padding:10px 14px 0}.cm-tabs button{padding:8px 14px;font-size:14px}' +
        '.cm-list{padding:12px 14px;overscroll-behavior:contain}' +
        '.cm-where{padding:6px 0;margin-bottom:2px}' +
        '.cm-acts{gap:4px;margin-top:4px;font-size:14px}.cm-acts button{min-height:40px;padding:0 8px}.cm-acts button:first-child{margin-inline-start:-8px}' +
        '.cm-form{padding:10px 14px calc(12px + env(safe-area-inset-bottom))}' +
        '.cm-form input,.cm-form textarea,.cm-reply textarea,.cb-ask input{font-size:16px}' +
        '.cb-b{min-height:40px}' +
        '.cm-btn{font-size:14px;padding:7px 10px}' +
        '.cb-ask{align-items:flex-start;padding-top:12vh}' +
      '}' +
      '@media print{.cm-btn,.cb-dock,.cm-drawer{display:none!important}}';
  document.head.appendChild(css);

  function ask(title, text, placeholder, type) {
    return new Promise(function (res) {
      var w = document.createElement('div'); w.className = 'cb-ask';
      w.innerHTML = '<form><h4>' + esc(title) + '</h4><p>' + text + '</p><input type="' + (type || 'text') + '" placeholder="' + esc(placeholder || '') + '" dir="auto"><div class="cb-row"><button class="cb-b pri" type="submit">אישור</button><button class="cb-b" type="button" data-x>ביטול</button></div></form>';
      document.body.appendChild(w);
      var inp = w.querySelector('input'); inp.focus();
      function done(v) { w.remove(); res(v); }
      w.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); done(inp.value.trim() || null); });
      w.querySelector('[data-x]').addEventListener('click', function () { done(null); });
      w.addEventListener('click', function (e) { if (e.target === w) done(null); });
    });
  }
  function ensureAuth() {
    if (LOCAL) return Promise.resolve(true);
    if (KEEPER) {
      if (ls(K.pass)) return Promise.resolve(true);
      return ask('סיסמת עריכה', 'פעם אחת בדפדפן הזה. אחר כך היא נזכרת.', 'הסיסמה', 'password').then(function (v) { if (v) ls(K.pass, v); return !!v; });
    }
    if (ls(K.tok)) return Promise.resolve(true);
    return ask('טוקן של גיטהאב', 'כדי לשמור מהאתר באוויר צריך טוקן (פעם אחת בדפדפן הזה).', 'github_pat_…', 'password').then(function (v) { if (v) ls(K.tok, v); return !!v; });
  }
  function ghHead() { var h = { Accept: 'application/vnd.github+json' }, t = ls(K.tok); if (t) h.Authorization = 'Bearer ' + t; return h; }
  function keeper(payload) {
    payload.pass = ls(K.pass) || '';
    return jfetch(KEEPER, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) }).then(function (x) {
      if (x.j && x.j.error === 'pass') { ls(K.pass, null); throw err('needauth', 'הסיסמה לא נכונה'); }
      if (!x.r.ok || (x.j && x.j.error)) throw err(x.j && x.j.code || 'fail', (x.j && x.j.error) || ('HTTP ' + x.r.status));
      return x.j;
    });
  }

  /* ---------- קבצים ---------- */
  function loadFile(path) {
    if (LOCAL) return fetch('/' + path, { cache: 'no-store' }).then(function (r) { if (r.status === 404) return null; if (!r.ok) throw err('fail', 'HTTP ' + r.status); return r.text().then(function (t) { return { text: t, sha: null }; }); });
    return jfetch(GHAPI + path + '?ref=' + BRANCH + '&t=' + Date.now(), { headers: ghHead(), cache: 'no-store' }).then(function (x) {
      if (x.r.status === 404) return null;
      if (!x.r.ok) throw err('fail', 'HTTP ' + x.r.status);
      return { text: b64dec(x.j.content), sha: x.j.sha };
    });
  }
  function saveFile(path, text, sha, message) {
    if (LOCAL) return jfetch('/api/file', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: path, content: text }) }).then(function (x) {
      if (!x.r.ok) throw err('fail', x.j.error || 'HTTP ' + x.r.status); refreshStatus(); return { sha: null, local: true };
    });
    return ensureAuth().then(function (ok) {
      if (!ok) throw err('cancel', 'בוטל');
      if (KEEPER) return keeper({ action: 'file', path: path, content: text, sha: sha, message: message }).then(function (j) { return { sha: j.sha }; });
      var body = { message: message || 'Edit from the dashboard', content: b64enc(text), branch: BRANCH };
      if (sha) body.sha = sha;
      return jfetch(GHAPI + path, { method: 'PUT', headers: Object.assign(ghHead(), { 'Content-Type': 'application/json' }), body: JSON.stringify(body) }).then(function (x) {
        if (x.r.ok) return { sha: x.j.content.sha };
        if (x.r.status === 409 || x.r.status === 422) throw err('conflict', 'מישהו שמר גרסה אחרת בינתיים');
        if (x.r.status === 401 || x.r.status === 403 || x.r.status === 404) { ls(K.tok, null); throw err('needauth', 'הטוקן לא עובד (' + x.r.status + ')'); }
        throw err('fail', x.j.message || 'HTTP ' + x.r.status);
      });
    });
  }

  /* ---------- הערות ---------- */
  var C = { items: {}, loaded: false, loading: null, pending: [] };
  function mergeOp(data, op) {
    data.items = data.items || {};
    if (op.type === 'add') data.items[op.item.id] = op.item;
    else if (op.type === 'update' && data.items[op.id]) Object.keys(op.fields).forEach(function (k) { data.items[op.id][k] = op.fields[k]; });
    return data;
  }
  function loadComments() {
    if (C.loading) return C.loading;
    var p = LOCAL ? jfetch('/api/comments', { cache: 'no-store' }).then(function (x) { if (!x.r.ok) throw err('fail', x.j.error); return x.j; })
      : KEEPER ? jfetch(KEEPER + '?action=comments&t=' + Date.now()).then(function (x) { if (!x.r.ok || x.j.error) throw err('fail', x.j.error || 'HTTP ' + x.r.status); return x.j; })
      : loadFile(CFILE).then(function (f) { return f ? JSON.parse(f.text) : { items: {} }; });
    C.loading = p.then(function (d) { C.items = (d && d.items) || {}; C.pending.forEach(function (op) { mergeOp(C, op); }); C.loaded = true; paintAll(); }).catch(function () {}).then(function () { C.loading = null; });
    return C.loading;
  }
  function sendOp(op) {
    C.pending.push(op); mergeOp(C, op); paintAll();
    return sendOp2(op).then(function (v) { C.pending.splice(C.pending.indexOf(op), 1); return v; }, function (e) { C.pending.splice(C.pending.indexOf(op), 1); throw e; });
  }
  function sendOp2(op) {
    if (LOCAL) return jfetch('/api/comments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: op }) }).then(function (x) {
      if (!x.r.ok) throw err('fail', x.j.error || 'HTTP ' + x.r.status); C.items = x.j.items || C.items; paintAll();
    });
    return ensureAuth().then(function (ok) {
      if (!ok) throw err('cancel', 'בוטל');
      if (KEEPER) return keeper({ action: 'comment', op: op }).then(function (j) { if (j.items) { C.items = j.items; paintAll(); } });
      /* בלי שומר: קריאה, מיזוג וכתיבה עם הטוקן, עם ניסיון חוזר אם מישהו שמר באותו רגע */
      var tries = 0;
      function attempt() {
        return loadFile(CFILE).then(function (f) {
          var d = f ? JSON.parse(f.text) : { items: {} };
          mergeOp(d, op);
          return saveFile(CFILE, JSON.stringify(d, null, 1), f && f.sha, 'Dashboard comment').then(function () { C.items = d.items; paintAll(); });
        }).catch(function (e) { if (e.code === 'conflict' && ++tries < 4) return attempt(); throw e; });
      }
      return attempt();
    });
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function myName() { return ls(K.name) || ''; }
  function seen() { try { return JSON.parse(ls(K.seen) || '{}'); } catch (e) { return {}; } }
  function markSeen(ids) { var s = seen(); ids.forEach(function (i) { s[i] = 1; }); ls(K.seen, JSON.stringify(s)); }
  /* אחראי על נושא בתיקונים: רשומה אחת לנושא באותו קובץ, עם מזהה קבוע. לא מוצגת כהערה */
  function isOwner(c) { return String(c.key || '').indexOf('owner:') === 0; }
  function owner(k) { var c = C.items['owner-' + k]; return c && !c.deleted ? c.text : null; }
  function setOwner(k, name, label) {
    return sendOp({ type: 'add', item: { id: 'owner-' + k, key: 'owner:' + k, label: label || '', parent: null, author: myName(), text: name, at: new Date().toISOString(), resolved: false } });
  }
  function list() { return Object.keys(C.items).map(function (k) { return C.items[k]; }).filter(function (c) { return !c.deleted && !isOwner(c); }); }
  function threads(key) {
    var all = list(), roots = all.filter(function (c) { return !c.parent && (!key || c.key === key); });
    roots.sort(function (a, b) { return a.at < b.at ? -1 : 1; });
    return roots.map(function (r) { return { root: r, replies: all.filter(function (c) { return c.parent === r.id; }).sort(function (a, b) { return a.at < b.at ? -1 : 1; }) }; });
  }
  function isNew(c) { return !seen()[c.id] && c.author !== myName(); }
  function when(iso) {
    var d = new Date(iso), s = (Date.now() - d) / 1000;
    if (s < 60) return 'עכשיו'; if (s < 3600) return 'לפני ' + Math.floor(s / 60) + ' דק׳'; if (s < 86400) return 'לפני ' + Math.floor(s / 3600) + ' שע׳';
    return d.getDate() + '.' + (d.getMonth() + 1) + ' ' + d.toTimeString().slice(0, 5);
  }

  /* כפתורי 💬 ליד שוטים וכרטיסים */
  function anchors() {
    var out = [];
    document.querySelectorAll('#seehear:not(.editing) tbody tr[data-id]').forEach(function (tr) {
      var id = tr.dataset.id, t = tr.querySelector('td[data-k="title"]');
      out.push({ el: tr, host: tr.querySelector('td.n'), key: 'shot:' + (tr.dataset.uid || id), label: 'שוט ' + id + (t ? ' · ' + t.textContent.replace(/EN .*$/, '').trim() : '') });
    });
    document.querySelectorAll('#p-elements article.card[data-ckey]').forEach(function (a) {
      out.push({ el: a, host: a.querySelector('.namerow'), key: a.dataset.ckey, label: a.dataset.clabel || '' });
    });
    return out;
  }
  function setIf(el, prop, v) { if (el[prop] !== v) el[prop] = v; }
  function paintAll() { paintButtons(); document.dispatchEvent(new CustomEvent('collab-loaded')); if (drawer.classList.contains('open')) renderDrawer(); }
  function paintButtons() {
    anchors().forEach(function (a) {
      if (!a.host) return;
      var b = a.host.querySelector('.cm-btn');
      if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'cm-btn'; a.host.appendChild(b); }
      if (b.dataset.key !== a.key) b.dataset.key = a.key; if (b.dataset.label !== a.label) b.dataset.label = a.label;
      var th = threads(a.key), open = th.filter(function (t) { return !t.root.resolved; }).length;
      var fresh = th.some(function (t) { return [t.root].concat(t.replies).some(isNew); });
      setIf(b, 'textContent', open ? '💬 ' + open : '💬');
      setIf(b, 'title', open ? open + ' הערות פתוחות' : 'הוסף הערה');
      if (b.classList.contains('has') !== open > 0) b.classList.toggle('has', open > 0);
      if (b.classList.contains('new') !== fresh) b.classList.toggle('new', fresh);
    });
    var openAll = threads().filter(function (t) { return !t.root.resolved; }), fresh = list().some(isNew);
    if (dockC) { var h = '💬 הערות' + (openAll.length ? ' · ' + openAll.length + ' פתוחות' : '') + (fresh ? '<span class="cb-dot" title="יש הערות חדשות"></span>' : ''); if (dockC.dataset.h !== h) { dockC.dataset.h = h; dockC.innerHTML = h; } }
  }

  /* מגירה */
  var drawer = document.createElement('aside'); drawer.className = 'cm-drawer'; drawer.setAttribute('aria-label', 'הערות');
  document.body.appendChild(drawer);
  if (window.visualViewport) { var vv = window.visualViewport, fitDrawer = function () { if (innerWidth > 700) { drawer.style.top = drawer.style.height = ''; return; } drawer.style.top = vv.offsetTop + 'px'; drawer.style.height = vv.height + 'px'; }; vv.addEventListener('resize', fitDrawer); vv.addEventListener('scroll', fitDrawer); }
  var D = { key: null, label: '', filter: 'open', replyTo: null };
  function openDrawer(key, label) { D.key = key; D.label = label || ''; D.replyTo = null; drawer.classList.add('open'); renderDrawer(); loadComments(); var ta = drawer.querySelector('.cm-form textarea'); if (ta && key && !matchMedia('(pointer:coarse)').matches) ta.focus(); }
  function closeDrawer() { drawer.classList.remove('open'); }
  function cHtml(c, isRoot, t) {
    var mine = c.author && c.author === myName();
    return '<div class="cm-c" data-id="' + esc(c.id) + '"><div class="cm-meta"><b>' + esc(c.author || 'אנונימי') + '</b><span>' + when(c.at) + '</span>' + (c.resolved && isRoot ? '<span>✓ טופל' + (c.resolvedBy ? ' (' + esc(c.resolvedBy) + ')' : '') + '</span>' : '') + '</div>' +
      '<div class="cm-tx" dir="auto">' + esc(c.text) + '</div><div class="cm-acts">' +
      (isRoot ? '<button type="button" data-a="reply">השב</button><button type="button" data-a="resolve">' + (c.resolved ? 'פתח מחדש' : '✓ טופל') + '</button>' : '') +
      (mine ? '<button type="button" class="del" data-a="del">מחק</button>' : '') + '</div>' +
      (isRoot && D.replyTo === c.id ? '<div class="cm-reply"><textarea dir="auto" placeholder="תגובה…"></textarea><div class="cb-row" style="margin-top:6px"><button type="button" class="cb-b pri" data-a="send-reply">שלח</button><button type="button" class="cb-b" data-a="cancel-reply">ביטול</button></div></div>' : '') + '</div>';
  }
  function renderDrawer() {
    /* שומר את מה שהוקלד, כדי שרענון ההערות ברקע לא ימחק אותו */
    var keep = {}, f0 = drawer.querySelector('.cm-form textarea'), r0 = drawer.querySelector('.cm-reply textarea'), n0 = drawer.querySelector('.cm-name');
    if (f0) keep.f = f0.value; if (r0) keep.r = r0.value; if (n0) keep.n = n0.value;
    var act = document.activeElement, focus = act && drawer.contains(act) ? (act === f0 ? 'f' : act === r0 ? 'r' : act === n0 ? 'n' : '') : '';
    var all = threads(D.key), shown = all.filter(function (t) { return D.filter === 'all' || !t.root.resolved; });
    var nRes = all.length - all.filter(function (t) { return !t.root.resolved; }).length;
    drawer.innerHTML = '<div class="cm-head"><h4>' + (D.key ? esc(D.label) + '<small>הערות על הפריט הזה</small>' : 'כל ההערות<small>' + (LOCAL ? 'נשמרות ישר באוויר, גם מהשרת המקומי' : 'כל מי שפותח את הדשבורד רואה אותן') + '</small>') + '</h4>' +
      (D.key ? '<button type="button" class="cb-b" data-a="all" style="font-size:12px;padding:4px 10px">כל ההערות</button>' : '') + '<button type="button" class="cm-x" data-a="close" aria-label="סגור">×</button></div>' +
      '<div class="cm-tabs"><button type="button" data-f="open" aria-pressed="' + (D.filter === 'open') + '">פתוחות</button><button type="button" data-f="all" aria-pressed="' + (D.filter === 'all') + '">הכול' + (nRes ? ' (כולל ' + nRes + ' שטופלו)' : '') + '</button></div>' +
      '<div class="cm-list">' + (!C.loaded ? '<p class="cm-empty">טוען…</p>' : shown.length ? shown.map(function (t) {
        return '<div class="cm-th' + (t.root.resolved ? ' res' : '') + '" data-root="' + esc(t.root.id) + '">' + (!D.key ? '<div class="cm-where" data-go="' + esc(t.root.key) + '">' + esc(t.root.label || t.root.key) + '</div>' : '') +
          cHtml(t.root, true, t) + t.replies.map(function (r) { return cHtml(r, false); }).join('') + '</div>';
      }).join('') : '<p class="cm-empty">' + (D.key ? 'אין עדיין הערות. כתוב את הראשונה למטה.' : 'אין הערות פתוחות.') + '</p>') + '</div>' +
      (D.key ? '<div class="cm-form">' + (myName() ? '' : '<input type="text" class="cm-name" placeholder="השם שלך (פעם אחת)" dir="auto">') +
        '<textarea dir="auto" placeholder="כתוב הערה על ' + esc(D.label) + '…"></textarea><div class="cb-row"><button type="button" class="cb-b pri" data-a="send">שלח הערה</button><span class="cm-state" aria-live="polite"></span></div></div>' : '');
    var f1 = drawer.querySelector('.cm-form textarea'), r1 = drawer.querySelector('.cm-reply textarea'), n1 = drawer.querySelector('.cm-name');
    if (f1 && keep.f) f1.value = keep.f; if (r1 && keep.r) r1.value = keep.r; if (n1 && keep.n) n1.value = keep.n;
    var fe = { f: f1, r: r1, n: n1 }[focus]; if (fe) fe.focus();
    markSeen(all.reduce(function (a, t) { return a.concat([t.root.id], t.replies.map(function (r) { return r.id; })); }, []));
    paintButtons();
  }
  function needName() {
    if (myName()) return Promise.resolve(myName());
    var inp = drawer.querySelector('.cm-name'), v = inp && inp.value.trim();
    if (v) { ls(K.name, v); return Promise.resolve(v); }
    return ask('איך קוראים לך?', 'השם יופיע ליד ההערות שלך. פעם אחת בדפדפן הזה.', 'למשל: עידו').then(function (n) { if (n) ls(K.name, n); return n; });
  }
  function state(msg) { var s = drawer.querySelector('.cm-state'); if (s) s.textContent = msg; }
  function fail(e) { if (e.code !== 'cancel') state('לא נשמר: ' + e.message); loadComments(); }
  drawer.addEventListener('click', function (e) {
    var f = e.target.closest('[data-f]'); if (f) { D.filter = f.dataset.f; renderDrawer(); return; }
    var go = e.target.closest('[data-go]'); if (go) { jump(go.dataset.go); return; }
    var b = e.target.closest('[data-a]'); if (!b) return;
    var a = b.dataset.a, th = b.closest('.cm-th'), root = th && th.dataset.root, cid = b.closest('.cm-c') && b.closest('.cm-c').dataset.id;
    if (a === 'close') return closeDrawer();
    if (a === 'all') { D.key = null; renderDrawer(); return; }
    if (a === 'reply') { D.replyTo = root; renderDrawer(); var r = drawer.querySelector('.cm-reply textarea'); if (r) r.focus(); return; }
    if (a === 'cancel-reply') { D.replyTo = null; renderDrawer(); return; }
    if (a === 'send' || a === 'send-reply') {
      var ta = a === 'send' ? drawer.querySelector('.cm-form textarea') : th.querySelector('.cm-reply textarea'), text = ta && ta.value.trim();
      if (!text) return;
      var rootItem = root && C.items[root];
      needName().then(function (name) {
        if (!name) return;
        var item = { id: uid(), key: a === 'send' ? D.key : rootItem.key, label: a === 'send' ? D.label : rootItem.label, parent: a === 'send' ? null : root, author: name, text: text, at: new Date().toISOString(), resolved: false };
        markSeen([item.id]); D.replyTo = null; ta.value = '';
        sendOp({ type: 'add', item: item }).then(function () { state('נשמר ✓'); }, fail);
      });
      return;
    }
    if (a === 'resolve') { var it = C.items[root]; needName().then(function (n) { sendOp({ type: 'update', id: root, fields: { resolved: !it.resolved, resolvedBy: n || '', resolvedAt: new Date().toISOString() } }).catch(fail); }); return; }
    if (a === 'del') { if (confirm('למחוק את ההערה?')) sendOp({ type: 'update', id: cid, fields: { deleted: true } }).catch(fail); }
  });
  drawer.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeDrawer();
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { var b = e.target.closest('.cm-reply') ? drawer.querySelector('[data-a="send-reply"]') : drawer.querySelector('[data-a="send"]'); if (b) b.click(); }
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.cm-btn'); if (!b) return;
    e.preventDefault(); e.stopPropagation(); openDrawer(b.dataset.key, b.dataset.label);
  }, true);

  /* קפיצה לפריט */
  function jump(key) {
    var tab = key.indexOf('shot:') === 0 ? 'seehear' : 'elements';
    if (!document.getElementById('p-' + tab)) { try { sessionStorage.setItem('ieg-jump', key); } catch (e) {} location.href = 'index.html#' + tab; return; }
    if (location.hash.slice(1).split('/')[0] !== tab) location.hash = tab;
    setTimeout(function () {
      var a = anchors().filter(function (x) { return x.key === key; })[0]; if (!a) return;
      var det = a.el.closest('details'); if (det && !det.open) det.open = true;
      a.el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      a.el.classList.remove('cm-flash'); void a.el.offsetWidth; a.el.classList.add('cm-flash');
      if (window.innerWidth < 900) closeDrawer();
    }, 80);
  }

  /* ---------- הסרגל הצף: הערות, ובמצב מקומי גם משיכה ודחיפה ---------- */
  var dock = document.createElement('div'); dock.className = 'cb-dock';
  var dockC = document.createElement('button'); dockC.type = 'button'; dockC.className = 'cb-b'; dockC.textContent = '💬 הערות';
  dockC.addEventListener('click', function () { if (drawer.classList.contains('open') && !D.key) closeDrawer(); else openDrawer(null); });
  dock.appendChild(dockC);
  var pullB, pushB, modeL;
  if (LOCAL) {
    modeL = document.createElement('span'); modeL.className = 'cb-mode'; modeL.textContent = '🖥 מקומי';
    pullB = document.createElement('button'); pullB.type = 'button'; pullB.className = 'cb-b'; pullB.textContent = '⬇ משוך מהאוויר';
    pushB = document.createElement('button'); pushB.type = 'button'; pushB.className = 'cb-b pri'; pushB.textContent = '⬆ דחוף לאוויר';
    dock.appendChild(pushB); dock.appendChild(pullB); dock.appendChild(modeL);
    pullB.addEventListener('click', doPull); pushB.addEventListener('click', openPush);
  }
  document.body.appendChild(dock);

  var ST = { files: [], behind: 0 };
  function refreshStatus() {
    if (!LOCAL) return;
    jfetch('/api/status', { cache: 'no-store' }).then(function (x) {
      if (!x.r.ok) return; ST = x.j;
      var n = ST.files.filter(function (f) { return f.code !== '??'; }).length || ST.ahead;
      pushB.textContent = '⬆ דחוף לאוויר' + (n ? ' (' + n + ')' : '');
      pullB.innerHTML = '⬇ משוך מהאוויר' + (ST.behind ? ' (' + ST.behind + ')<span class="cb-dot" title="יש באוויר עדכונים שאין אצלך"></span>' : '');
    }).catch(function () {});
  }
  function modal(html) {
    var w = document.createElement('div'); w.className = 'cb-modal';
    w.innerHTML = '<div class="cb-mbox" role="dialog" aria-modal="true">' + html + '</div>';
    document.body.appendChild(w);
    w.addEventListener('click', function (e) { if (e.target === w || e.target.closest('[data-x]')) w.remove(); });
    return w;
  }
  function isEditing() { return !!document.querySelector('#seehear.editing'); }
  function doPull() {
    if (isEditing() && !confirm('אתה באמצע עריכה. המשיכה תטען את הדף מחדש, ומה שלא נשמר יאבד. להמשיך?')) return;
    pullB.disabled = true; pullB.textContent = 'מושך…';
    jfetch('/api/pull', { method: 'POST' }).then(function (x) {
      if (!x.r.ok) { alert(x.j.error || 'המשיכה נכשלה'); pullB.disabled = false; refreshStatus(); return; }
      location.reload();
    });
  }
  function openPush() {
    jfetch('/api/status', { cache: 'no-store' }).then(function (x) {
      ST = x.j || ST;
      /* הכול מסומן מראש. קבצים חדשים מקובצים לפי תיקייה, כדי שיהיה קל להוריד סימון מעבודה שעוד לא מוכנה */
      var mod = (ST.files || []).filter(function (f) { return f.code !== '??'; }), fresh = (ST.files || []).filter(function (f) { return f.code === '??' && !/\.DS_Store$/.test(f.path); });
      var groups = {};
      fresh.forEach(function (f) { var d = f.path.split('/'), k = d.length > 3 ? d.slice(0, 3).join('/') + '/' : f.path; (groups[k] = groups[k] || []).push(f.path); });
      var files = mod.map(function (f) { return { path: f.path, code: f.code, on: true }; }).concat(['__sep__']).concat(Object.keys(groups).sort().map(function (k) {
        return { path: k, code: groups[k].length > 1 ? groups[k].length + ' חדשים' : 'חדש', on: true };
      }));
      if (!fresh.length) files.pop(); if (!mod.length && fresh.length) files.shift();
      var w = modal('<h4>⬆ דחוף לאוויר</h4>' + (files.length ? '<p style="color:#666;font-size:13.5px;margin:0">מה שמסומן יעלה לאתר. הורד סימון ממה שעוד לא מוכן.</p><div class="cb-files">' +
        files.map(function (f) { if (f === '__sep__') return '<div class="grp">קבצים ותיקיות חדשים:</div>'; return '<label><code>' + esc(f.path) + '</code><span class="st">' + esc(f.code) + '</span><input type="checkbox" value="' + esc(f.path) + '"' + (f.on ? ' checked' : '') + '></label>'; }).join('') +
        '</div>' : (ST.ahead ? '<p>יש ' + ST.ahead + ' קומיטים שמורים שעוד לא עלו.</p>' : '<p>אין שינויים מקומיים לדחוף.</p>')) +
        (ST.behind ? '<p style="font-size:13px;color:#7a5600">באוויר יש ' + ST.behind + ' עדכונים שאין אצלך. הם יימשכו לפני הדחיפה.</p>' : '') +
        '<div class="cb-row">' + (files.length || ST.ahead ? '<button type="button" class="cb-b pri" data-go>דחוף</button>' : '') + '<button type="button" class="cb-b" data-x>סגור</button></div><div class="cb-out" aria-live="polite"></div>');
      var go = w.querySelector('[data-go]'); if (!go) return;
      go.addEventListener('click', function () {
        var sel = [].map.call(w.querySelectorAll('.cb-files input:checked'), function (i) { return i.value; });
        if (!sel.length && !ST.ahead) return;
        go.disabled = true; w.querySelector('.cb-out').textContent = 'דוחף…';
        jfetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ files: sel, message: 'Update from the local dashboard' }) }).then(function (r) {
          if (!r.r.ok) { w.querySelector('.cb-out').textContent = '⚠️ ' + (r.j.error || 'הדחיפה נכשלה'); go.disabled = false; return; }
          w.querySelector('.cb-out').textContent = 'עלה ✓ (' + r.j.commit + '). האתר באוויר יתעדכן תוך דקה-שתיים.';
          go.remove(); refreshStatus();
        });
      });
    });
  }

  /* ---------- הפעלה ---------- */
  function ours(n) { return n.nodeType === 1 && (n.classList.contains('cm-btn') || drawer.contains(n) || dock.contains(n) || n.closest('.cb-ask,.cb-modal')); }
  var mo = new MutationObserver(function (recs) {
    var relevant = recs.some(function (r) {
      if (drawer.contains(r.target) || dock.contains(r.target) || (r.target.closest && r.target.closest('.cm-btn,.cb-ask,.cb-modal'))) return false;
      return [].some.call(r.addedNodes, function (n) { return n.nodeType === 1 && !ours(n); }) || [].some.call(r.removedNodes, function (n) { return n.nodeType === 1 && !n.classList.contains('cm-btn'); });
    });
    if (!relevant) return;
    clearTimeout(mo.t); mo.t = setTimeout(paintButtons, 60);
  });
  mo.observe(document.body, { childList: true, subtree: true });
  var POLL = LOCAL || KEEPER ? 45000 : 120000;
  function tick() { if (!document.hidden) loadComments(); }
  setInterval(tick, POLL);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { loadComments(); refreshStatus(); } });
  if (LOCAL) { refreshStatus(); setInterval(refreshStatus, 20000); }
  loadComments().then(function () {
    var j = null; try { j = sessionStorage.getItem('ieg-jump'); sessionStorage.removeItem('ieg-jump'); } catch (e) {}
    if (j) setTimeout(function () { jump(j); }, 300);
  });

  window.COLLAB = { local: LOCAL, keeper: !!KEEPER, loadFile: loadFile, saveFile: saveFile, ensureAuth: ensureAuth, refreshStatus: refreshStatus, owner: owner, setOwner: setOwner, reload: loadComments };
})();
