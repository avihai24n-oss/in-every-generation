/* i18n.js: English version of the Israel dashboard.
 *
 * The Hebrew page is the source. In English mode this script swaps every Hebrew text
 * (text nodes, title/placeholder/aria-label/alt) for its translation from
 * i18n/en.js (window.I18N_EN), and keeps doing it for content that renders later.
 * Editing is switched off in English so that English text is never saved over the Hebrew.
 *
 * The language: ?lang=en / ?lang=he in the URL, then the button at the top.
 * The choice is kept in the browser (localStorage 'ieg-lang').
 *
 * The dictionary is made on Avihai's computer by scripts/translate_dashboard.py
 * (before each push and at the end of the day). A text with no translation stays in Hebrew.
 *
 * ?i18n=collect : the script lists every Hebrew text that has no translation yet
 * in <pre id="i18n-missing"> (used by the translation script, in headless Chrome).
 */
(function () {
  'use strict';
  var KEY = 'ieg-lang', HEB = /[֐-׿]/, NUM = /\d+(?:[.,:]\d+)*/g;
  var q = location.search;
  var m = q.match(/[?&]lang=(en|he)\b/);
  function ls(v) { try { if (v === undefined) return localStorage.getItem(KEY); localStorage.setItem(KEY, v); } catch (e) {} return null; }
  if (m) ls(m[1]);
  var COLLECT = /[?&]i18n=collect\b/.test(q);
  var EN = COLLECT || ls() === 'en';
  var EMBED = window.self !== window.top;
  var D = window.I18N_EN || {};
  var missing = {};

  /* ---------- lookup ---------- */
  function norm(s) { var i = 0; return s.replace(NUM, function () { return '{' + (i++) + '}'; }); }
  /* arrows the translation only copied (← between two steps) point the other way in English */
  function arrows(src, out) {
    var a = (src.match(/[←→]/g) || []).join(''), b = (out.match(/[←→]/g) || []).join('');
    return a && a === b ? out.replace(/[←→]/g, function (c) { return c === '←' ? '→' : '←'; }) : out;
  }
  function one(t) {
    if (!HEB.test(t)) return t;
    if (D[t] != null) return arrows(t, D[t]);
    var nums = t.match(NUM);
    if (nums) {
      var tpl = D[norm(t)];
      if (tpl != null) return arrows(t, tpl.replace(/\{(\d+)\}/g, function (_, k) { return nums[+k] != null ? nums[+k] : ''; }));
    }
    return null;
  }
  var VALS = {}; for (var vk in D) VALS[D[vk]] = 1; /* text that is already a translation */
  function note(t) { if (/^(https?:\/\/|docs\/)/.test(t) || VALS[t]) return; var k = t.match(NUM) ? norm(t) : t; if (!D[k]) missing[k] = 1; }
  /* the whole text, then the parts between " · " */
  function tr(s) {
    var t = s.replace(/\s+/g, ' ').trim();
    if (!t || !HEB.test(t)) return null;
    var r = one(t);
    if (r == null && t.indexOf(' · ') > 0) {
      var parts = t.split(' · '), hit = false;
      parts = parts.map(function (p) { var x = one(p); if (x != null && x !== p) hit = true; else if (HEB.test(p) && COLLECT) note(p); return x == null ? p : x; });
      if (hit) r = parts.join(' · ');
    } else if (r == null && COLLECT) note(t);
    if (r == null) return null;
    var lead = s.match(/^\s*/)[0], tail = s.match(/\s*$/)[0];
    return lead + r + tail;
  }

  /* ---------- walking the page ---------- */
  var ATTRS = ['title', 'placeholder', 'aria-label', 'alt'];
  function skip(el) { return el && el.closest && el.closest('[contenteditable="true"],textarea,script,style,.no-i18n,.cm-tx'); }
  function doText(n) {
    if (!HEB.test(n.nodeValue) || skip(n.parentNode)) return;
    var r = tr(n.nodeValue); if (r != null && r !== n.nodeValue) n.nodeValue = r;
  }
  function doEl(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var v = el.getAttribute && el.getAttribute(ATTRS[i]);
      if (v && HEB.test(v)) { var r = tr(v); if (r != null && r !== v) el.setAttribute(ATTRS[i], r); }
    }
  }
  function walk(root) {
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1 || skip(root)) return;
    doEl(root);
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT), n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doEl(n); }
  }
  function doTitle() { var r = tr(document.title); if (r != null && r !== document.title) document.title = r; }

  /* ---------- English look ---------- */
  var CSS =
    'html.i18n-en body{direction:ltr}' +
    'html.i18n-en th,html.i18n-en td{text-align:left}' +
    'html.i18n-en ul,html.i18n-en ol{padding-right:0;padding-left:20px}' +
    'html.i18n-en blockquote{border-right:0;border-left:3px solid var(--accent,#1E5A8A)}' +
    /* no editing in English: the Hebrew stays the source */
    'html.i18n-en .sh-tools,html.i18n-en .row-edit,html.i18n-en .row-tools,html.i18n-en .addrow,html.i18n-en .sh-add,html.i18n-en .sh-del{display:none!important}' +
    'html.i18n-en #seehear tbody tr[data-id] td[data-k="see"]::before{content:"What we see"}' +
    'html.i18n-en #seehear tbody tr[data-id] td[data-k="vo_en"]::before{content:"Narration (English)";direction:ltr;text-align:left}' +
    'html.i18n-en #seehear tbody tr[data-id] td[data-k="vo_he"]::before{content:"Narration (Hebrew)";direction:ltr;text-align:left}' +
    'html.i18n-en #seehear tbody tr[data-id] td[data-k]::before{direction:ltr;text-align:left}' +
    '.i18n-btn{display:inline-flex!important;align-items:center;gap:8px;align-self:center;height:36px!important;min-height:0!important;box-sizing:border-box;font:600 13px/1 -apple-system,"Heebo",sans-serif!important;border:1px solid #d0d3d8;background:#fff;color:#16181D;border-radius:999px!important;padding:0 14px 0 10px!important;cursor:pointer;white-space:nowrap;flex:0 0 auto;direction:ltr}' +
    '.i18n-btn svg{width:22px;height:15px;border-radius:2px;box-shadow:0 0 0 1px rgba(0,0,0,.12);flex:0 0 auto}' +
    '.i18n-btn:hover{background:#f3f4f6}' +
    /* the button stays on the left in both languages */
    'html.i18n-en .i18n-inbar{order:-1;margin:0!important}' +
    'html:not(.i18n-en) .i18n-inbar{margin:0!important}' +
    '.i18n-float{position:fixed;top:10px;left:12px;z-index:50;box-shadow:0 1px 4px rgba(0,0,0,.08)}';

  /* flags as SVG (flag emojis don't show on Windows) */
  var US = '<svg viewBox="0 0 38 20" aria-hidden="true"><rect width="38" height="20" fill="#B22234"/>' +
    [1, 3, 5, 7, 9, 11].map(function (i) { return '<rect y="' + (i * 20 / 13).toFixed(2) + '" width="38" height="' + (20 / 13).toFixed(2) + '" fill="#fff"/>'; }).join('') +
    '<rect width="15.2" height="10.77" fill="#3C3B6E"/>' +
    (function () { var d = ''; for (var r = 0; r < 5; r++) for (var c = 0; c < 6; c++) if ((r + c) % 2 === 0) d += '<circle cx="' + (1.4 + c * 2.5).toFixed(1) + '" cy="' + (1.3 + r * 2.05).toFixed(2) + '" r=".55" fill="#fff"/>'; return d; })() + '</svg>';
  var IL = '<svg viewBox="0 0 220 160" aria-hidden="true"><rect width="220" height="160" fill="#fff"/><rect y="15" width="220" height="25" fill="#0038B8"/><rect y="120" width="220" height="25" fill="#0038B8"/>' +
    '<path d="M110 52 L134.2 94 L85.8 94 Z M110 108 L85.8 66 L134.2 66 Z" fill="none" stroke="#0038B8" stroke-width="5.5" stroke-linejoin="miter"/></svg>';

  function addCss() { var st = document.createElement('style'); st.textContent = CSS; (document.head || document.documentElement).appendChild(st); }

  function button() {
    if (EMBED || COLLECT) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'i18n-btn no-i18n'; b.lang = EN ? 'he' : 'en';
    b.innerHTML = EN ? IL + '<span>עברית</span>' : US + '<span>English</span>';
    b.title = EN ? 'Switch to Hebrew' : 'Switch to English';
    b.addEventListener('click', function () { ls(EN ? 'he' : 'en'); var u = location.href.replace(/([?&])lang=(en|he)&?/, '$1').replace(/[?&]$/, ''); if (u !== location.href) location.href = u; else location.reload(); });
    var bar = document.querySelector('header.bar .wrap') || document.querySelector('body > .bar');
    if (bar) { b.classList.add('i18n-inbar'); bar.appendChild(b); }
    else { b.classList.add('i18n-float'); document.body.appendChild(b); }
  }

  if (EN) {
    document.documentElement.classList.add('i18n-en');
    addCss();
  } else addCss();

  function start() {
    button();
    if (!EN) return;
    document.documentElement.lang = 'en'; document.documentElement.dir = 'ltr';
    walk(document.body); doTitle();
    var busy = false;
    new MutationObserver(function (list) {
      if (busy) return; busy = true;
      try {
        list.forEach(function (r) {
          if (r.type === 'characterData') doText(r.target);
          else if (r.type === 'attributes') doEl(r.target);
          else r.addedNodes.forEach(walk);
        });
        doTitle();
      } finally { busy = false; }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    new MutationObserver(doTitle).observe(document.querySelector('title') || document.head, { childList: true, subtree: true, characterData: true });
    if (COLLECT) collect();
  }

  /* ---------- collect mode: open everything, list what is missing ---------- */
  function collect() {
    var steps = 0;
    function tick() {
      [].forEach.call(document.querySelectorAll('details'), function (d) { d.open = true; });
      var tabs = document.querySelectorAll('.tab[data-tab]');
      if (tabs[steps]) tabs[steps].click();
      walk(document.body); doTitle();
      if (++steps < Math.max(tabs.length, 1) + 2) return setTimeout(tick, 400);
      walk(document.body);
      var pre = document.createElement('pre'); pre.id = 'i18n-missing'; pre.className = 'no-i18n';
      pre.textContent = JSON.stringify(Object.keys(missing));
      document.body.appendChild(pre);
    }
    setTimeout(tick, 800);
  }

  window.I18N = { en: EN, tr: function (s) { if (!EN) return s; var r = tr(String(s)); return r == null ? s : r; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
