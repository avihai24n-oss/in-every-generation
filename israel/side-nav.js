/* side-nav.js: הלשונית בצד של הטאב "דמויות, לוקיישנים ורפרנסים".
 *
 * קופצים ממנה ישר לדמות או לסצנה של לוקיישנים, בלי לגלול. הבקשה מהשיחה עם עידו, 23.12.2026.
 * הרשימה נבנית לבד מהעמוד עצמו (הסעיפים, הקבוצות והכרטיסים), ולכן דמות או לוקיישן חדשים נכנסים אליה בלי לגעת כאן.
 * מסך רחב: רשימה קבועה בצד. מסך צר (עד 1099px): לשונית בקצה המסך שפותחת את הרשימה.
 */
(function () {
  'use strict';
  var pane = document.getElementById('p-elements');
  if (!pane || !pane.querySelector('section[id]')) return;
  var narrow = window.matchMedia('(max-width:1099px)');

  var st = document.createElement('style');
  st.textContent =
    '.sn{font-size:14.5px;line-height:1.35}' +
    '.sn button{display:block;width:100%;text-align:start;background:none;border:0;border-inline-start:3px solid transparent;border-radius:0;padding:5px 10px;cursor:pointer;font:inherit;color:#444}' +
    '.sn button:hover{background:#F3EFF8;color:#000}' +
    '.sn button.sn-h{font-family:var(--f-head);font-weight:600;font-stretch:75%;font-size:18px;color:#000;padding-block:6px}' +
    '.sn ul{list-style:none;margin:0 0 12px;padding:0!important}' +
    '.sn button[aria-current]{border-inline-start-color:#6A4A8C;background:#F3EFF8;color:#6A4A8C;font-weight:600}' +
    '.sn-tab{display:none}' +
    '@media (min-width:1100px){' +
      /* הרשימה צמודה לקצה המסך, והכרטיסים ממלאים את כל שאר הרוחב */
      'main.wrap:has(>#p-elements:not([hidden])){max-width:none}' +
      '#p-elements .crow .grid{grid-template-columns:repeat(auto-fill,minmax(340px,1fr))}' +
      /* שורה של שלושה כרטיסים ממלאת את הרוחב, בלי עמודה ריקה */
      '#p-elements .crow .grid:has(>.card:nth-child(3):last-child){grid-template-columns:repeat(auto-fit,minmax(340px,1fr))}' +
      '#p-elements{display:grid;grid-template-columns:216px minmax(0,1fr);column-gap:32px}' +
      '#p-elements>section{grid-column:2}' +
      '#p-elements>.sn{grid-column:1;grid-row:1/span 50;position:sticky;top:calc(var(--bar-h) + 16px);align-self:start;margin-top:48px;max-height:calc(100vh - var(--bar-h) - 32px);overflow-y:auto;scrollbar-width:thin}' +
      /* באנגלית הרשימה בצד שמאל, מעל כפתורי ההערות שבתחתית */
      'html.i18n-en #p-elements>.sn{max-height:calc(100vh - var(--bar-h) - 90px)}' +
    '}' +
    '@media (max-width:1099px){' +
      '.sn-tab{display:block;position:fixed;top:34%;inset-inline-start:0;z-index:18;writing-mode:vertical-rl;background:#6A4A8C;color:#fff;border:0;padding:12px 3px;height:max-content;font:600 13px/1.2 var(--f-body);cursor:pointer;border-radius:10px 0 0 10px;box-shadow:0 2px 10px rgba(0,0,0,.2)}' +
      '[dir="ltr"] .sn-tab{border-radius:0 10px 10px 0}' +
      '#p-elements>.sn{display:none;position:fixed;top:0;bottom:0;inset-inline-start:0;z-index:30;width:min(290px,84vw);background:#fff;overflow-y:auto;overscroll-behavior:contain;padding:14px 8px 90px;border-inline-end:1px solid var(--edge);box-shadow:0 0 30px rgba(0,0,0,.2);font-size:16px}' +
      '#p-elements>.sn.open{display:block}' +
      '.sn button{padding-block:9px}' +
    '}';
  document.head.appendChild(st);

  /* הטקסט של הכותרת בלי המונה שלידה */
  function label(h) { var t = ''; h.childNodes.forEach(function (n) { if (n.nodeType === 3) t += n.nodeValue; }); return t.trim(); }

  var nav = document.createElement('nav'), items = [];
  nav.className = 'sn'; nav.id = 'side-nav'; nav.setAttribute('aria-label', 'קפיצה מהירה');
  function btn(text, target, cls) {
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = text; if (cls) b.className = cls;
    b.addEventListener('click', function () { close(); jump(target); });
    items.push({ b: b, el: target });
    return b;
  }
  pane.querySelectorAll('section[id]').forEach(function (sec) {
    nav.appendChild(btn(label(sec.querySelector('.shead h2')), sec, 'sn-h'));
    if (sec.id !== 'cast' && sec.id !== 'locations') return;
    var ul = document.createElement('ul');
    function add(text, target) { var li = document.createElement('li'); li.appendChild(btn(text, target)); ul.appendChild(li); }
    sec.querySelectorAll('.crow').forEach(function (row) {
      /* שורה שמאגדת כמה דמויות של גיל אחד: כל דמות מקבלת שורה משלה */
      if (row.hasAttribute('data-each')) row.querySelectorAll('.card').forEach(function (c) { add(c.querySelector('.namerow h3').textContent.trim(), c); });
      else add(label(row.querySelector('.cgroup')), row);
    });
    nav.appendChild(ul);
  });

  var tab = document.createElement('button');
  tab.type = 'button'; tab.className = 'sn-tab'; tab.textContent = 'דמויות ולוקיישנים';
  tab.setAttribute('aria-controls', nav.id); tab.setAttribute('aria-expanded', 'false');
  function close() { nav.classList.remove('open'); tab.setAttribute('aria-expanded', 'false'); }
  tab.addEventListener('click', function () { nav.classList.add('open'); tab.setAttribute('aria-expanded', 'true'); mark(); });
  document.addEventListener('click', function (e) { if (nav.classList.contains('open') && !nav.contains(e.target) && e.target !== tab) close(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && nav.classList.contains('open')) { close(); tab.focus(); } });
  pane.prepend(nav, tab);

  /* אחרי קפיצה הפריט שנבחר נשאר מסומן, גם כשכמה כרטיסים באותה שורה או כשהעמוד נגמר, עד לגלילה ידנית */
  var picked = null;
  /* בטלפון הסרגל העליון בשתי שורות, ולכן מודדים אותו */
  function barH() { var b = document.querySelector('.bar'); return b ? b.offsetHeight : 0; }
  function jump(el) { picked = el; window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - barH() - 16); mark(); }
  ['wheel', 'touchmove', 'keydown'].forEach(function (t) { window.addEventListener(t, function () { picked = null; }, { passive: true }); });

  function mark() {
    if (pane.hidden) return;
    var line = barH() + 40, cur = null;
    if (picked) cur = items.filter(function (i) { return i.el === picked; })[0];
    else items.forEach(function (i) { if (i.el.getBoundingClientRect().top <= line && (!cur || i.el.getBoundingClientRect().top > cur.el.getBoundingClientRect().top)) cur = i; });
    items.forEach(function (i) {
      if (i !== cur) return i.b.removeAttribute('aria-current');
      if (i.b.hasAttribute('aria-current')) return;
      i.b.setAttribute('aria-current', 'true');
      /* שהפריט המסומן יישאר גלוי ברשימה, בלי להזיז את העמוד */
      var r = i.b.getBoundingClientRect(), n = nav.getBoundingClientRect();
      if (r.top < n.top) nav.scrollTop -= n.top - r.top + 40; else if (r.bottom > n.bottom) nav.scrollTop += r.bottom - n.bottom + 40;
    });
  }
  var wait = false;
  window.addEventListener('scroll', function () { if (!wait) { wait = true; requestAnimationFrame(function () { wait = false; mark(); }); } }, { passive: true });
  narrow.addEventListener('change', close);
  mark();
})();
