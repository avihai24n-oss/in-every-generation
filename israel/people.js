/* people.js: תיוג הדמויות והחפצים בתסריט (רואים שומעים).
 *
 * בעמודת "מה רואים", האזכור הראשון של כל דמות בכל שוט מקבל צבע (אחד לכולם) ותמונה עגולה קטנה, ולחיצה עליו פותחת כרטיס קצר בצד: מי זה, בן כמה, ומשפט או שניים.
 * התיוג הוא בתצוגה בלבד. הטקסט ב-seehear.json לא משתנה, ובזמן עריכה של שוט אין תיוג, כך שלא נשמר ממנו כלום.
 *
 * המתג "דמויות וחפצים" בסרגל העליון (רק בעמוד הזה) מכבה את התיוג. הבחירה נשמרת בדפדפן.
 *
 * דמות חדשה: הסקיל israel-people-tags בודק מה חסר. מוסיפים שורה ב-PEOPLE ושורה ב-RULES.
 * חפץ (ספר, אלבום): אותו דבר, עם item: 1. התמונה שלו מרובעת.
 * תמונה: קובץ ריבועי של הפנים, 280×280, ב-assets/characters/thumbs/<thumb>.jpg. כל עוד אין קובץ, מופיעה האות הראשונה.
 */
(function () {
  'use strict';
  var A = 'assets/characters/';
  /* name, when = גיל ותקופה, who = משפט או שניים; en = אותו דבר באנגלית; imgs = התמונות המלאות */
  var PEOPLE = {
    eliyahu85: { thumb: 'eliyahu-85', name: 'סבא אליהו', when: 'בן 85 · היום', who: 'המספר של הסרט, סבא של יונתן. נולד ברובע היהודי, ורק בסוף מתגלה שהוא הילד מהסיפור.', imgs: ['eliyahu-85/eliyahu-85-closeup-448-4k.jpg', 'eliyahu-85/eliyahu-85-sheet-449-4k.jpg'],
      en: ['Grandpa Eliyahu', '85 · today', 'The storyteller, Yonatan\'s grandfather. Born in the Jewish Quarter. Only at the end do we learn that he is the boy in the story.'] },
    eliyahu7: { thumb: 'eliyahu-7', name: 'אליהו הילד', when: 'בן 7 · הרובע היהודי, 1948', who: 'סבא אליהו כשהיה ילד. אבא נלקח לשבי, והספר המשפחתי נשאר אצלו.', imgs: ['eliyahu-7/eliyahu-7-closeup-405-4k.jpg', 'eliyahu-7/eliyahu-7-sheet-414-4k.jpg'],
      en: ['Eliyahu as a boy', '7 · the Jewish Quarter, 1948', 'Grandpa Eliyahu as a child. His father is taken captive, and the family book stays with him.'] },
    eliyahu20: { thumb: 'eliyahu-20', name: 'אליהו הצעיר', when: 'בן 20 עד 26 · 1961–1967', who: 'סבא אליהו כחייל צנחן. מתחתן עם זוהרה ונלחם בששת הימים.', imgs: ['eliyahu-20/eliyahu-26-closeup-431-4k.jpg', 'eliyahu-20/eliyahu-26-sheet-432-4k.jpg'],
      en: ['Young Eliyahu', '20 to 26 · 1961–1967', 'Grandpa Eliyahu as a paratrooper. Marries Zohara and fights in the Six-Day War.'] },
    yonatan: { thumb: 'yonatan', name: 'יונתן', when: 'בן 9 · היום', who: 'הנכד של סבא אליהו, הבן של יואב. השאלות שלו מניעות את הסיפור.', imgs: ['yonatan-9/yonatan-portrait.jpg', 'yonatan-9/yonatan-sheet.jpg'],
      en: ['Yonatan', '9 · today', 'Grandpa Eliyahu\'s grandson, Yoav\'s son. His questions move the story forward.'] },
    yonatanSister: { thumb: 'yonatan-sister', name: 'האחות של יונתן', when: 'בת 13 · היום', who: 'יושבת עם המשפחה בשולחן הסדר.', imgs: ['yonatan-sister-13/yonatan-sister-13-sheet-2k.jpg', 'yonatan-sister-13/yonatan-sister-13-portrait-2k.jpg'],
      en: ['Yonatan\'s sister', '13 · today', 'Sits with the family at the Seder table.'] },
    yoav: { thumb: 'yoav-51', name: 'יואב, אבא של יונתן', when: 'בן 51 · היום', who: 'הבן של סבא אליהו וסבתא זוהרה.', imgs: ['yoav-51/yoav-51-4k-234.jpg', 'yoav-51/yoav-51-sheet.jpg'],
      en: ['Yoav, Yonatan\'s father', '51 · today', 'The son of Grandpa Eliyahu and Grandma Zohara.'] },
    yonatanMother: { thumb: 'yonatan-mother', name: 'אמא של יונתן', when: 'בת 43 · היום', who: 'אשתו של יואב.', imgs: ['yonatan-mother-43/yonatan-mother-43-sheet-2k.jpg', 'yonatan-mother-43/yonatan-mother-43-portrait-2k.jpg'],
      en: ['Yonatan\'s mother', '43 · today', 'Yoav\'s wife.'] },
    zohara83: { thumb: 'zohara-83', name: 'סבתא זוהרה', when: 'בת 83 · היום', who: 'אשתו של סבא אליהו, סבתא של יונתן. הגיעה באונייה ממרוקו ב-1961.', imgs: ['zohara-83/zohara-83-sheet-2k.jpg'],
      en: ['Grandma Zohara', '83 · today', 'Grandpa Eliyahu\'s wife, Yonatan\'s grandmother. Came by ship from Morocco in 1961.'] },
    zohara18: { thumb: 'zohara-18', name: 'זוהרה הצעירה', when: 'בת 18 עד 24 · 1961–1967', who: 'מגיעה באונייה ממרוקו, ומתחתנת עם אליהו ב-1964.', imgs: ['zohara-18/zohara-18-closeup-4k.jpg', 'zohara-18/zohara-18-anchor-4k.jpg'],
      en: ['Young Zohara', '18 to 24 · 1961–1967', 'Comes by ship from Morocco, and marries Eliyahu in 1964.'] },
    natan: { thumb: 'natan', name: 'נתן', when: 'בן 17 · שקלוב, 1836', who: 'הבן של שמואל. עוזב חיים טובים ועולה עם המשפחה לירושלים. אב קדמון של סבא אליהו.', imgs: ['natan-17/natan-17-anchor-v3-nobelt-4k.jpg', 'natan-17/natan-17-sheet-nobelt-4k.jpg'],
      en: ['Natan', '17 · Shklov, 1836', 'Shmuel\'s son. Leaves a good life and goes up to Jerusalem with his family. An ancestor of Grandpa Eliyahu.'] },
    shmuel: { thumb: 'shmuel', name: 'שמואל', when: 'אבא של נתן · שקלוב, 1836', who: 'תלמיד הגר״א. מחליט לעלות עם המשפחה לארץ ישראל.', imgs: ['shmuel/shmuel-closeup-2k.jpg', 'shmuel/shmuel-sheet-nobelt-4k.jpg'],
      en: ['Shmuel', 'Natan\'s father · Shklov, 1836', 'A disciple of the Vilna Gaon. Decides to take the family to the Land of Israel.'] },
    brother: { thumb: 'brother-1945', name: 'האח', when: 'בן 20 · 1945', who: 'ניצול שואה שמגיע באונייה עם אחותו. נכנס לעתלית בתור מורה כדי להוציא אותה.', imgs: ['brother-1945/1b-brother-20-oleh-sheet-2k-v2.jpg', 'brother-1945/1c-brother-20-teacher-sheet-2k.jpg'],
      en: ['The brother', '20 · 1945', 'A Holocaust survivor who arrives by ship with his sister. Enters Atlit as a teacher to get her out.'] },
    sister: { thumb: 'sister-1945', name: 'האחות', when: 'בת 17 · 1945', who: 'האחות של העולה. הבריטים תופסים אותה בחוף, והיא כלואה בעתלית.', imgs: ['sister-1945/2-sister-17-sheet-2k-v2.jpg'],
      en: ['The sister', '17 · 1945', 'The brother\'s sister. The British catch her on the beach, and she is held in Atlit.'] },
    commander: { thumb: 'commander-1945', name: 'המפקד', when: 'פלמ״ח · 1945', who: 'המפקד הבכיר, שמציג את תוכנית הפריצה לעתלית.', imgs: ['commander-1945/3-commander-sheet-2k.jpg'],
      en: ['The commander', 'Palmach · 1945', 'The senior commander, who presents the plan to break into Atlit.'] },
    teacherFighter: { thumb: 'teacher-fighter-1945', name: 'הלוחם שנכנס כמורה', when: 'בן 35 עד 40 · 1945', who: 'לוחם פלמ״ח שנכנס לעתלית עם האח, בתור מורה לעברית.', imgs: ['teacher-fighter-1945/4b-fighter-36-teacher-sheet-2k.jpg', 'teacher-fighter-1945/4-fighter-36-sheet-2k-v3.jpg'],
      en: ['The fighter posing as a teacher', '35 to 40 · 1945', 'A Palmach fighter who enters Atlit with the brother, as a Hebrew teacher.'] },
    palyam: { thumb: 'palyam-1945', name: 'לוחם הפלי״ם', when: 'על הסיפון · 1945', who: 'מלווה את העולים באונייה ומכין אותם לירידה לחוף.', imgs: ['palyam-1945/5-palyam-sheet-2k-v2.jpg', 'palyam-1945/5b-palyam-webley-2k.jpg'],
      en: ['The Palyam fighter', 'On deck · 1945', 'Escorts the immigrants on the ship and gets them ready to land.'] },
    beachFighter: { thumb: 'beach-fighter-1945', name: 'הלוחם בחוף', when: 'החוף · 1945', who: 'מחכה לעולים בחוף, ומושיט יד לניצול שיורד מהסירה.', imgs: ['beach-fighter-1945/6-beach-fighter-sheet-2k-v3.jpg', 'beach-fighter-1945/6b-beach-fighter-sten-2k.jpg'],
      en: ['The fighter on the beach', 'The beach · 1945', 'Waits for the immigrants on the beach, and gives a hand to the survivor getting off the boat.'] },
    survivor: { thumb: 'survivor-1945', name: 'ניצול השואה', when: 'החוף · 1945', who: 'הזקן שיורד מהסירה הראשונה, עם מספר מקועקע על הזרוע.', imgs: ['survivor-1945/7-survivor-sheet-2k.jpg'],
      en: ['The Holocaust survivor', 'The beach · 1945', 'The old man who gets off the first boat, with a number tattooed on his arm.'] },
    benGurion: { thumb: 'ben-gurion', name: 'דוד בן-גוריון', when: 'בן 61 · 1948', who: 'מכריז על הקמת המדינה ב-14 במאי 1948, ונהיה ראש הממשלה הראשון.',
      en: ['David Ben-Gurion', '61 · 1948', 'Declares the state on May 14, 1948, and becomes the first prime minister.'] },
    father48: { thumb: 'father-1948', name: 'אבא של אליהו', when: 'בן 32 בערך · הרובע היהודי, 1948', who: 'נלקח לשבי הירדני, ומשאיר לאליהו את הספר המשפחתי.', imgs: ['father-1948/father-1948-sheet-2k.jpg'],
      en: ['Eliyahu\'s father', 'About 32 · the Jewish Quarter, 1948', 'Taken captive by the Jordanians, and leaves the family book with Eliyahu.'] },
    mother48: { thumb: 'mother-1948', name: 'אמא של אליהו', when: 'בת 30 בערך · הרובע היהודי, 1948', who: 'יוצאת מהרובע עם הילדים, אחרי שאבא נלקח לשבי.', imgs: ['mother-1948/mother-1948-sheet-2k.jpg'],
      en: ['Eliyahu\'s mother', 'About 30 · the Jewish Quarter, 1948', 'Leaves the Quarter with the children after the father is taken captive.'] },
    sister48: { thumb: 'sister-1948', name: 'האחות של אליהו', when: 'בת 8 בערך · הרובע היהודי, 1948', who: 'כמעט בגיל של אליהו. יוצאת איתו מהרובע.', imgs: ['sister-1948/sister-1948-sheet-2k.jpg'],
      en: ['Eliyahu\'s sister', 'About 8 · the Jewish Quarter, 1948', 'Almost Eliyahu\'s age. Leaves the Quarter with him.'] },
    jordanian: { thumb: 'jordanian-1948', name: 'החייל הירדני', when: 'הלגיון הערבי · 1948', who: 'חייל של הלגיון הערבי. מורה למשפחה לעזוב, ולוקח את אבא לשבי.', imgs: ['jordanian-1948/jordanian-1948-sheet-2k.jpg'],
      en: ['The Jordanian soldier', 'Arab Legion · 1948', 'An Arab Legion soldier. Orders the family to leave, and takes the father captive.'] },
    /* חפצים: item = תמונה מרובעת במקום עגולה, ו-imgs הם נתיבים מלאים */
    familyBook: { item: 1, thumb: 'family-book', name: 'הספר המשפחתי', when: 'חומש תורה · עובר מדור לדור', who: 'חומש ישן עם כריכת עור כהה. עובר במשפחה מהבית של נתן ועד סבא אליהו, ובעמוד הראשון כל דור כותב את שמו.', imgs: ['assets/props/siddur/siddur-torah-closed-872-4k.jpg', 'assets/props/siddur/siddur-torah-sheet-873-4k.jpg'],
      en: ['The family book', 'A Torah volume · passed down the generations', 'An old book with a dark leather cover. It passes through the family from Natan\'s home to Grandpa Eliyahu, and each generation writes its name on the first page.'] },
    album: { item: 1, thumb: 'saba-album', name: 'האלבום של סבא', when: 'החדר של יונתן · היום', who: 'אלבום ישן עם כריכת עץ זית, ובו תמונות מהעלייה הראשונה: יפו, גדרה ובית הספר העברי.', imgs: ['research/station-02/n-first-aliyah-album/01_cover.jpg', 'research/station-02/n-first-aliyah-album/02_album-open.jpg', 'research/station-02/n-first-aliyah-album/03a_album-right-page-close.jpg', 'research/station-02/n-first-aliyah-album/03b_album-left-page-close.jpg'],
      en: ['Grandpa\'s album', 'Yonatan\'s room · today', 'An old album with an olive-wood cover, with pictures from the First Aliyah: Jaffa, Gedera and the Hebrew school.'] }
  };
  /* [פרקים או uid של שוטים (ריק = כל הסרט), הדמות, שמות בעברית, שמות באנגלית]. כשאותה מילה מופיעה פעמיים, הכלל האחרון קובע */
  var RULES = [
    ['', 'eliyahu85', 'סבא אליהו|סבא', 'Grandpa Eliyahu|Saba Eliyahu|Grandpa|Saba'],
    ['', 'yonatan', 'יונתן', 'Yonatan'],
    ['', 'natan', '', 'Natan'],
    ['1 מ1 2 מ2 3 5', 'natan', 'נתן', ''],
    ['', 'shmuel', 'שמואל', 'Shmuel'],
    ['2', 'shmuel', 'אבא שלו|אבא', 'his father|father|Dad'],
    ['', 'benGurion', 'בן-גוריון', 'Ben-Gurion'],
    ['3 4', 'brother', 'אח|נער', 'brother'],
    ['3 4', 'sister', 'אחות|אחותו|אחותי', 'sister'],
    ['3.2 3.3', 'palyam', 'לוחם פלי"ם|לוחם הפלי"ם|לוחם', 'Palyam fighter|fighter'],
    ['3.5', 'beachFighter', 'חייל', 'soldier'],
    ['3.5', 'survivor', 'זקן', 'old man'],
    ['3', 'commander', 'מפקד הבכיר|מפקד', 'senior commander|commander'],
    ['4', 'teacherFighter', 'לוחם', 'fighter'],
    ['מ4 מ5 מ6 מ8 9', 'zohara83', 'סבתא זוהרה|זוהרה|סבתא', 'Grandma Zohara|Zohara|Grandma'],
    ['מ4 מ5 מ6 מ8 9', 'yonatanSister', 'אחות של יונתן|אחות', 'Yonatan\'s sister|sister'],
    ['מ4 מ5 מ6 מ8 9', 'yonatanMother', 'אמא של יונתן|אמא', 'Yonatan\'s mother|mother'],
    ['מ4 מ5 מ6 מ8 9', 'yoav', 'אבא של יונתן|אבא|יואב', 'Yonatan\'s father|father|Yoav'],
    ['5 מ5', 'eliyahu7', 'אליהו', 'Eliyahu'],
    ['5', 'father48', 'אבא של אליהו|אבא', 'Eliyahu\'s father|father'],
    ['5', 'mother48', 'אמא', 'mother'],
    ['5', 'sister48', 'אחות|אחותו', 'sister'],
    ['5', 'jordanian', 'חייל ירדני|חייל', 'Jordanian soldier|soldier'],
    ['6 7', 'eliyahu20', 'אליהו', 'Eliyahu'],
    ['6 7', 'zohara18', 'זוהרה', 'Zohara'],
    ['', 'familyBook', 'ספר המשפחתי', 'family book'],
    ['5 מ5', 'familyBook', 'ספר', 'book'],
    ['מ2', 'album', 'אלבום', 'album']
  ];

  var EN = !!(window.I18N && window.I18N.en), COLLECT = /[?&]i18n=collect\b/.test(location.search);
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function re(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function info(id) { var p = PEOPLE[id]; return EN ? { name: p.en[0], when: p.en[1], who: p.en[2] } : p; }

  /* ---------- מי מוזכר: לפי הפרק והשוט ---------- */
  var cache = {};
  function matcher(ch, uid) {
    var k = ch + '|' + uid; if (cache[k]) return cache[k];
    var he = {}, en = {};
    RULES.forEach(function (r) {
      var on = r[0] ? r[0].split(' ') : null; if (on && on.indexOf(ch) < 0 && on.indexOf(uid) < 0) return;
      r[2].split('|').forEach(function (n) { if (n) he[n] = r[1]; });
      r[3].split('|').forEach(function (n) { if (n) en[n.toLowerCase()] = r[1]; });
    });
    function alt(o) { return Object.keys(o).sort(function (a, b) { return b.length - a.length; }).map(re).join('|'); }
    /* בעברית אותיות השימוש הן חלק מהמילה המתויגת (לסבא, כשהמפקד) */
    var rx = new RegExp('(^|[^\\u0590-\\u05FFA-Za-z])(?:([ושהלבמכ]{0,3})(' + alt(he) + ')(?![\\u0590-\\u05FF])|(' + alt(en) + ')(?![A-Za-z]))', 'gi');
    return (cache[k] = { rx: rx, he: he, en: en });
  }
  function tagNode(n, m, seen) {
    var t = n.nodeValue, last = 0, out = null, x; m.rx.lastIndex = 0;
    while ((x = m.rx.exec(t))) {
      var id = x[3] ? m.he[x[3]] : m.en[x[4].toLowerCase()], start = x.index + x[1].length, end = m.rx.lastIndex;
      if (!id || seen[id]) continue;
      seen[id] = 1; /* פעם אחת בשוט מספיקה */
      out = out || document.createDocumentFragment();
      if (start > last) out.appendChild(document.createTextNode(t.slice(last, start)));
      var s = document.createElement('span'), inf = info(id);
      s.className = 'pt no-i18n' + (PEOPLE[id].item ? ' it' : ''); s.dataset.p = id; s.tabIndex = 0; s.setAttribute('role', 'button');
      s.title = inf.name + ' · ' + inf.when;
      var a = document.createElement('i'); a.className = 'pt-a'; a.dataset.l = inf.name.charAt(0); a.setAttribute('aria-hidden', 'true');
      s.appendChild(a); s.appendChild(document.createTextNode(t.slice(start, end)));
      out.appendChild(s); last = end;
    }
    if (!out) return;
    if (last < t.length) out.appendChild(document.createTextNode(t.slice(last)));
    n.parentNode.replaceChild(out, n);
  }
  function tagAll(root) {
    [].forEach.call(root.querySelectorAll('tbody tr[data-id]'), function (tr) {
      var ch = tr.closest('.ch').dataset.ch, m = matcher(ch, tr.dataset.uid);
      [].forEach.call(tr.querySelectorAll('td[data-k="see"]'), function (td) {
        if (td.isContentEditable || td.getAttribute('contenteditable') === 'true') return;
        var w = document.createTreeWalker(td, NodeFilter.SHOW_TEXT), list = [], seen = {}, n;
        while ((n = w.nextNode())) if (!n.parentNode.closest('.pt,.vo-t,button')) list.push(n);
        list.forEach(function (x) { tagNode(x, m, seen); });
      });
    });
  }
  function untagAll(root) {
    [].forEach.call(root.querySelectorAll('.pt'), function (s) { var up = s.parentNode; up.replaceChild(document.createTextNode(s.textContent), s); up.normalize(); });
  }
  /* באנגלית התרגום של הדף (i18n.js) רץ קודם, כי הוא מתרגם משפט שלם ולא חלקים */
  var KEY = 'dash-people-tags', on = true, table = null, after = null;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) {}
  function apply(root, done) {
    if (COLLECT || !root) return;
    table = root; after = done; closeCard();
    if (!on) return;
    if (!EN) { tagAll(root); return; }
    (function wait() {
      if (document.readyState !== 'complete') return setTimeout(wait, 60);
      setTimeout(function () { if (!on || !root.isConnected) return; tagAll(root); if (done) done(); }, 60);
    })();
  }

  /* ---------- המתג בסרגל העליון: רק ב"רואים שומעים" (body.wide) ---------- */
  var sw = document.createElement('button');
  sw.type = 'button'; sw.className = 'pt-sw no-i18n'; sw.setAttribute('role', 'switch'); sw.setAttribute('aria-checked', on);
  sw.title = EN ? 'Show or hide the character and object tags in the script' : 'הצגה או הסתרה של תיוג הדמויות והחפצים בתסריט';
  sw.innerHTML = '<span>' + (EN ? 'Characters & props' : 'דמויות וחפצים') + '</span><i aria-hidden="true"></i>';
  var bar = document.querySelector('header.bar .wrap'); if (bar && !COLLECT) bar.appendChild(sw);
  sw.addEventListener('click', function () {
    on = !on; sw.setAttribute('aria-checked', on); try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) {}
    closeCard(); if (!table || !table.isConnected) return;
    /* השורה שקוראים נשארת במקום, גם אם הגובה של השורות מעליה השתנה */
    var top = document.querySelector('.bar').getBoundingClientRect().bottom, rows = [].filter.call(table.querySelectorAll('tr[data-id]'), function (r) { return r.getBoundingClientRect().bottom > top; }),
      row = rows.filter(function (r) { var t = r.getBoundingClientRect().top; return t >= top && t < window.innerHeight; })[0] || rows[0], y = row && row.getBoundingClientRect().top;
    untagAll(table); if (on) tagAll(table); if (after) after();
    if (row) window.scrollBy(0, row.getBoundingClientRect().top - y);
  });

  /* ---------- תמונות: נטענות פעם אחת לכל דמות ---------- */
  var css = document.createElement('style');
  css.textContent =
    ':root{--pc:#1F6F6B}' +
    '.pt-sw{display:none;align-self:center;align-items:center;gap:8px;flex:0 0 auto;height:36px;padding:0 4px;border:0;background:none;font:600 13px/1 var(--f-body);cursor:pointer;white-space:nowrap}body.wide .pt-sw{display:inline-flex}@media (max-width:760px){.pt-sw{position:absolute;top:' + (EN ? 41 : 3) + 'px;inset-inline-end:20px}}' +
    '.pt-sw i{position:relative;width:34px;height:20px;border-radius:999px;background:#c4c8cc;transition:background .15s}.pt-sw i::after{content:"";position:absolute;top:2px;inset-inline-start:2px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25);transition:inset-inline-start .15s}' +
    '.pt-sw[aria-checked="true"] i{background:var(--pc)}.pt-sw[aria-checked="true"] i::after{inset-inline-start:16px}' +
    '.pt{color:var(--pc);background:color-mix(in srgb,var(--pc) 9%,#fff);border-radius:999px;padding:1px 7px 1px 2px;font-weight:500;cursor:pointer;white-space:nowrap;transition:background .15s}' +
    '[dir="rtl"] .pt,.pt{padding-inline:2px 7px}' +
    '.pt:hover,.pt.on{background:color-mix(in srgb,var(--pc) 20%,#fff)}.pt:focus-visible{outline:2px solid var(--pc);outline-offset:1px}' +
    '.pt-a{display:inline-block;overflow:hidden;width:18px;height:18px;border-radius:50%;margin-inline-end:4px;vertical-align:middle;position:relative;top:-1px;background:var(--pc) center/cover no-repeat;color:#fff;font:600 10px/18px var(--f-body);text-align:center}' +
    '.pt-a::before{content:attr(data-l)}.pt.it,.pt.it .pt-a{border-radius:5px}.pcard.it .pt-a{border-radius:8px}' +
    '.pcard{position:absolute;z-index:15;box-sizing:border-box;background:#fff;border:1px solid var(--edge);border-top:3px solid var(--pc);border-radius:var(--r);box-shadow:0 10px 30px rgba(0,0,0,.14);padding:14px;font-size:14.5px;line-height:1.55}' +
    '.pcard[hidden]{display:none}.pcard .pc-top{display:flex;gap:12px;align-items:center;margin-bottom:8px;padding-inline-end:22px}' +
    '.pcard .pt-a{flex:0 0 auto;width:64px;height:64px;margin:0;top:0;font-size:26px;line-height:64px}.pcard a.pt-a{cursor:zoom-in}' +
    '.pcard b{display:block;font-size:16.5px;line-height:1.3}.pcard .pc-when{color:var(--pc);font-size:13px;line-height:1.4}.pcard p{margin:0}.pcard .pc-wait{color:var(--faint);font-size:12.5px;margin-top:6px}' +
    '.pcard .pc-x{position:absolute;top:6px;inset-inline-end:6px;width:32px;height:32px;border:0;background:none;font-size:20px;line-height:1;color:#666;cursor:pointer;border-radius:50%}.pcard .pc-x:hover{background:#f2f2f2}' +
    '.pcard.sheet{position:fixed;inset:auto 12px 66px;width:auto!important;max-width:420px;margin-inline:auto;z-index:60}';
  document.head.appendChild(css);
  var ready = {};
  Object.keys(PEOPLE).forEach(function (id) {
    if (PEOPLE[id].wait) return; /* עוד אין תמונה מאושרת */
    var im = new Image(), src = A + 'thumbs/' + PEOPLE[id].thumb + '.jpg';
    im.onload = function () { ready[id] = src; css.sheet.insertRule('[data-p="' + id + '"] .pt-a{background-image:url("' + src + '")}', css.sheet.cssRules.length); css.sheet.insertRule('[data-p="' + id + '"] .pt-a::before{content:none}', css.sheet.cssRules.length); };
    im.src = src;
  });

  /* ---------- הכרטיס: בצד, מעל עמודת ההערות, בגובה השורה שקוראים ---------- */
  var card = document.createElement('aside'), from = null;
  card.className = 'pcard no-i18n'; card.hidden = true; card.setAttribute('role', 'dialog');
  document.body.appendChild(card);
  function closeCard(refocus) { if (from) { from.classList.remove('on'); if (refocus && from.isConnected) from.focus({ preventScroll: true }); } from = null; card.hidden = true; }
  function place(tag) {
    var td = tag.closest('tr').querySelector('td.notes'), r = td && td.getBoundingClientRect(), tr = tag.getBoundingClientRect(), W = document.documentElement.clientWidth;
    var side = r && r.width >= 200 && r.left >= -1 && r.right <= W + 1 && (tr.left >= r.right || tr.right <= r.left);
    card.classList.toggle('sheet', !side); card.style.cssText = '';
    if (!side) return;
    card.style.width = Math.min(300, r.width - 12) + 'px';
    card.style.left = (r.left + window.scrollX + (r.width - card.offsetWidth) / 2) + 'px';
    var bar = document.querySelector('.bar'), min = (bar ? bar.getBoundingClientRect().bottom : 0) + 8, max = window.innerHeight - card.offsetHeight - 70;
    card.style.top = (window.scrollY + Math.max(min, Math.min(tr.top - 14, max))) + 'px';
  }
  function openCard(tag) {
    var id = tag.dataset.p, p = PEOPLE[id], f = info(id);
    if (from === tag) { closeCard(); return; }
    closeCard(); from = tag; tag.classList.add('on');
    var imgs = (p.imgs || []).map(function (s) { return p.item ? s : A + s; });
    card.classList.toggle('it', !!p.item);
    card.dataset.p = id; card.setAttribute('aria-label', f.name);
    card.innerHTML = '<button type="button" class="pc-x" aria-label="' + (EN ? 'Close' : 'סגירה') + '">×</button><div class="pc-top">' +
      (imgs.length ? '<a class="pt-a" data-lb href="' + esc(imgs[0]) + '" data-l="' + esc(f.name.charAt(0)) + '" aria-label="' + (EN ? 'Large picture' : 'תמונה גדולה') + '"></a>' : '<span class="pt-a" data-l="' + esc(f.name.charAt(0)) + '"></span>') +
      '<div><b>' + esc(f.name) + '</b><span class="pc-when">' + esc(f.when) + '</span></div></div><p>' + esc(f.who) + '</p>' +
      (p.wait ? '<p class="pc-wait">' + (EN ? 'Picture not approved yet.' : 'עוד אין תמונה מאושרת.') + '</p>' : '') +
      imgs.slice(1).map(function (s) { return '<a data-lb href="' + esc(s) + '" hidden></a>'; }).join('');
    card.hidden = false; place(tag);
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest('.pt');
    if (t) { e.preventDefault(); openCard(t); return; }
    if (card.hidden) return;
    if (e.target.closest('.pc-x')) { closeCard(true); return; }
    if (!e.target.closest('.pcard,.llb')) closeCard();
  });
  document.addEventListener('keydown', function (e) {
    var t = e.target.closest && e.target.closest('.pt');
    if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openCard(t); return; }
    if (e.key === 'Escape' && !card.hidden) closeCard(true);
  });
  window.addEventListener('resize', function () { if (from && from.isConnected) place(from); else closeCard(); });

  window.PEOPLE_TAGS = { apply: apply, people: PEOPLE };
})();
