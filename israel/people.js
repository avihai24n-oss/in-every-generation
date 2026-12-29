/* people.js: תיוג הדמויות, המקומות והחפצים בתסריט (רואים שומעים).
 *
 * בעמודת "מה רואים", האזכור הראשון של כל דמות, מקום או חפץ בכל שוט מקבל צבע (אחד לכולם) ותמונה קטנה, ולחיצה עליו פותחת כרטיס קצר בצד: מי זה, בן כמה, ומשפט או שניים.
 * התיוג הוא בתצוגה בלבד. הטקסט ב-seehear.json לא משתנה, ובזמן עריכה של שוט אין תיוג, כך שלא נשמר ממנו כלום.
 *
 * המתג "תיוגים" בסרגל העליון (רק בעמוד הזה) מכבה את התיוג. הבחירה נשמרת בדפדפן.
 *
 * הקישור אוטומטי: כל כרטיס בעמוד הדמויות והלוקיישנים שיש לו תמונה ושוטים (shots) מתויג לבד, לפי המילים שבשם שלו.
 * הסקיל israel-people-tags משלים את מה ששם הכרטיס לא תופס: דמות או חפץ = שורה ב-PEOPLE ושורה ב-RULES, מקום = שורה ב-PLACES.
 * מקום: השם, התמונות והטקסט נלקחים תמיד מהכרטיס. התמונה רחבה.
 * חפץ (ספר, אלבום): אותו דבר, עם item: 1. התמונה שלו מרובעת.
 * תמונה: קובץ ריבועי של הפנים, 280×280, ב-assets/characters/thumbs/<thumb>.jpg. כל עוד אין קובץ, מופיעה האות הראשונה.
 */
(function () {
  'use strict';
  var A = 'assets/characters/';
  /* name, when = גיל ותקופה, who = משפט או שניים; en = אותו דבר באנגלית; imgs = התמונות המלאות */
  var PEOPLE = {
    eliyahu85: { thumb: 'eliyahu-85', name: 'סבא אליהו', when: 'בן 88 · היום', who: 'המספר של הסרט, סבא של יונתן. נולד ברובע היהודי, ורק בסוף מתגלה שהוא הילד מהסיפור.', imgs: ['eliyahu-85/eliyahu-85-closeup-448-4k.jpg', 'eliyahu-85/eliyahu-85-sheet-449-4k.jpg'],
      en: ['Grandpa Eliyahu', '88 · today', 'The storyteller, Yonatan\'s grandfather. Born in the Jewish Quarter. Only at the end do we learn that he is the boy in the story.'] },
    eliyahu7: { thumb: 'eliyahu-7', name: 'אליהו הילד', when: 'בן 10 · הרובע היהודי, 1948', who: 'סבא אליהו כשהיה ילד. אבא נלקח לשבי, והספר המשפחתי נשאר אצלו.', imgs: ['eliyahu-7/eliyahu-7-closeup-405-4k.jpg', 'eliyahu-7/eliyahu-7-sheet-414-4k.jpg'],
      en: ['Eliyahu as a boy', '10 · the Jewish Quarter, 1948', 'Grandpa Eliyahu as a child. His father is taken captive, and the family book stays with him.'] },
    eliyahu18: { thumb: 'eliyahu-18', name: 'אליהו הצעיר', when: 'בן 18 · 1956', who: 'סבא אליהו כחייל צנחן, בדרך הביתה לירושלים. פוגש את זוהרה בתחנת האוטובוס.', imgs: ['eliyahu-18/eliyahu-18-paratrooper-closeup-2k.jpg'],
      en: ['Young Eliyahu', '18 · 1956', 'Grandpa Eliyahu as a young paratrooper on his way home to Jerusalem. Meets Zohara at the bus station.'] },
    eliyahu20: { thumb: 'eliyahu-20', name: 'אליהו בששת הימים', when: 'בן 29 · 1967', who: 'סבא אליהו כחייל צנחן. נלחם בששת הימים.', imgs: ['eliyahu-20/eliyahu-26-closeup-431-4k.jpg', 'eliyahu-20/eliyahu-26-sheet-432-4k.jpg', 'eliyahu-20/eliyahu-29-uzi-1967-2k.jpg', 'eliyahu-20/eliyahu-29-home-closeup-2k.jpg', 'eliyahu-20/eliyahu-29-home-sheet-2k.jpg'],
      en: ['Eliyahu in 1967', '29 · 1967', 'Grandpa Eliyahu as a paratrooper. Fights in the Six-Day War.'] },
    yonatan: { thumb: 'yonatan', name: 'יונתן', when: 'בן 9 · היום', who: 'הנכד של סבא אליהו, הבן של יואב. השאלות שלו מניעות את הסיפור.', imgs: ['yonatan-9/yonatan-portrait.jpg', 'yonatan-9/yonatan-sheet.jpg'],
      en: ['Yonatan', '9 · today', 'Grandpa Eliyahu\'s grandson, Yoav\'s son. His questions move the story forward.'] },
    yonatanSister: { thumb: 'yonatan-sister', name: 'האחות של יונתן', when: 'בת 13 · היום', who: 'יושבת עם המשפחה בשולחן הסדר.', imgs: ['yonatan-sister-13/yonatan-sister-13-sheet-2k.jpg', 'yonatan-sister-13/yonatan-sister-13-portrait-2k.jpg'],
      en: ['Yonatan\'s sister', '13 · today', 'Sits with the family at the Seder table.'] },
    yoav: { thumb: 'yoav-51', name: 'יואב, אבא של יונתן', when: 'בן 51 · היום', who: 'הבן של סבא אליהו וסבתא זוהרה.', imgs: ['yoav-51/yoav-51-4k-234.jpg', 'yoav-51/yoav-51-sheet.jpg'],
      en: ['Yoav, Yonatan\'s father', '51 · today', 'The son of Grandpa Eliyahu and Grandma Zohara.'] },
    yonatanMother: { thumb: 'yonatan-mother', name: 'אמא של יונתן', when: 'בת 43 · היום', who: 'אשתו של יואב.', imgs: ['yonatan-mother-43/yonatan-mother-43-sheet-2k.jpg', 'yonatan-mother-43/yonatan-mother-43-portrait-2k.jpg'],
      en: ['Yonatan\'s mother', '43 · today', 'Yoav\'s wife.'] },
    zohara83: { thumb: 'zohara-83', name: 'סבתא זוהרה', when: 'בת 88 · היום', who: 'אשתו של סבא אליהו, סבתא של יונתן. הגיעה באונייה ממרוקו ב-1956.', imgs: ['zohara-83/zohara-83-sheet-2k.jpg'],
      en: ['Grandma Zohara', '88 · today', 'Grandpa Eliyahu\'s wife, Yonatan\'s grandmother. Came by ship from Morocco in 1956.'] },
    zohara18: { thumb: 'zohara-18', name: 'זוהרה הצעירה', when: 'בת 18 · 1956', who: 'מגיעה באונייה ממרוקו, ופוגשת את אליהו באוטובוס.', imgs: ['zohara-18/zohara-18-closeup-4k.jpg', 'zohara-18/zohara-18-anchor-4k.jpg'],
      en: ['Young Zohara', '18 · 1956', 'Comes by ship from Morocco, and meets Eliyahu on the bus.'] },
    zohara29: { thumb: 'zohara-29', name: 'זוהרה', when: 'בת 29 · 1967', who: 'אשתו של אליהו. עוזרת לו להתארגן למילואים, ומחכה לו בבית.', imgs: ['zohara-29/zohara-29-home-closeup-2k.jpg', 'zohara-29/zohara-29-home-sheet-2k.jpg'],
      en: ['Zohara', '29 · 1967', 'Eliyahu\'s wife. She helps him get ready for reserve duty, and waits for him at home.'] },
    natan: { thumb: 'natan', name: 'נתן', when: 'בן 17 · שקלוב, 1836', who: 'הבן של שמואל. עוזב חיים טובים ועולה עם המשפחה לירושלים. אב קדמון של סבא אליהו.', imgs: ['natan-17/natan-17-anchor-v3-nobelt-4k.jpg', 'natan-17/natan-17-sheet-nobelt-4k.jpg'],
      en: ['Natan', '17 · Shklov, 1836', 'Shmuel\'s son. Leaves a good life and goes up to Jerusalem with his family. An ancestor of Grandpa Eliyahu.'] },
    shmuel: { thumb: 'shmuel', name: 'שמואל', when: 'אבא של נתן · שקלוב, 1836', who: 'תלמיד הגר״א. מחליט לעלות עם המשפחה לארץ ישראל.', imgs: ['shmuel/shmuel-closeup-2k.jpg', 'shmuel/shmuel-sheet-nobelt-4k.jpg'],
      en: ['Shmuel', 'Natan\'s father · Shklov, 1836', 'A disciple of the Vilna Gaon. Decides to take the family to the Land of Israel.'] },
    brother: { thumb: 'brother-1945', name: 'יעקב, האח', when: 'בן 20 · 1945', who: 'ניצול שואה שמגיע באונייה עם אחותו. נכנס לעתלית בתור מורה כדי להוציא אותה.', imgs: ['brother-1945/yaakov-oleh-sheet-2k.jpg', 'brother-1945/yaakov-teacher-sheet-2k.jpg'],
      en: ['Yakov, the brother', '20 · 1945', 'A Holocaust survivor who arrives by ship with his sister. Enters Atlit as a teacher to get her out.'] },
    sister: { thumb: 'sister-1945', name: 'חנה, האחות', when: 'בת 17 · 1945', who: 'האחות של יעקב. הבריטים תופסים אותה בחוף, והיא כלואה בעתלית.', imgs: ['sister-1945/2-sister-17-sheet-2k-v2.jpg'],
      en: ['Hannah, the sister', '17 · 1945', 'The brother\'s sister. The British catch her on the beach, and she is held in Atlit.'] },
    commander: { thumb: 'commander-1945', name: 'המפקד', when: 'פלמ״ח · 1945', who: 'המפקד הבכיר, שמציג את תוכנית הפריצה לעתלית.', imgs: ['commander-1945/3-commander-sheet-2k.jpg'],
      en: ['The commander', 'Palmach · 1945', 'The senior commander, who presents the plan to break into Atlit.'] },
    teacherFighter: { thumb: 'teacher-fighter-1945', name: 'הלוחם שנכנס כמורה', when: 'בן 35 עד 40 · 1945', who: 'לוחם פלמ״ח שנכנס לעתלית עם האח, בתור מורה לעברית.', imgs: ['teacher-fighter-1945/4b-fighter-36-teacher-sheet-2k.jpg', 'teacher-fighter-1945/4-fighter-36-sheet-2k-v3.jpg'],
      en: ['The fighter posing as a teacher', '35 to 40 · 1945', 'A Palmach fighter who enters Atlit with the brother, as a Hebrew teacher.'] },
    palyam: { thumb: 'palyam-1945', name: 'לוחם הפלי״ם', when: 'על הסיפון · 1945', who: 'מלווה את העולים באונייה ומכין אותם לירידה לחוף.', imgs: ['palyam-1945/5-palyam-sheet-2k-v2.jpg'],
      en: ['The Palyam fighter', 'On deck · 1945', 'Escorts the immigrants on the ship and gets them ready to land.'] },
    gateGuard: { thumb: 'gate-guard-1945', name: 'השומר הבריטי בשער', when: 'עתלית · 1945', who: 'שוטר בריטי במשטרת המנדט. בודק את הניירות בשער המחנה.', imgs: ['gate-guard-1945/gate-guard-1945-sheet-2k.jpg', 'gate-guard-1945/gate-guard-1945-rifle-2k.jpg'],
      en: ['The British gate guard', 'Atlit · 1945', 'A British constable of the Palestine Police. He checks the papers at the camp gate.'] },
    sentry: { thumb: 'sentry-1945', name: 'הזקיף הבריטי בלילה', when: 'עתלית · 1945', who: 'חייל בריטי צעיר. יעקב והלוחם משתלטים עליו בשקט, בלי יריות.', imgs: ['sentry-1945/sentry-1945-sheet-2k.jpg', 'sentry-1945/sentry-1945-rifle-2k.jpg'],
      en: ['The British sentry', 'Atlit · 1945', 'A young British soldier. Yakov and the fighter overpower him quietly, without a shot.'] },
    beachFighter: { thumb: 'beach-fighter-1945', name: 'הלוחם בחוף', when: 'החוף · 1945', who: 'מחכה לעולים בחוף, ומושיט יד לניצול שיורד מהסירה.', imgs: ['beach-fighter-1945/6-beach-fighter-sheet-2k-v3.jpg', 'beach-fighter-1945/6b-beach-fighter-sten-2k.jpg'],
      en: ['The fighter on the beach', 'The beach · 1945', 'Waits for the immigrants on the beach, and gives a hand to the survivor getting off the boat.'] },
    survivor: { thumb: 'survivor-1945', name: 'ניצול השואה', when: 'החוף · 1945', who: 'הזקן שיורד מהסירה הראשונה, עם מספר מקועקע על הזרוע.', imgs: ['survivor-1945/survivor-sheet-2k-v2.jpg'],
      en: ['The Holocaust survivor', 'The beach · 1945', 'The old man who gets off the first boat, with a number tattooed on his arm.'] },
    benGurion: { thumb: 'ben-gurion', name: 'דוד בן-גוריון', when: 'בן 61 · 1948', who: 'מכריז על הקמת המדינה ב-14 במאי 1948, ונהיה ראש הממשלה הראשון.',
      en: ['David Ben-Gurion', '61 · 1948', 'Declares the state on May 14, 1948, and becomes the first prime minister.'] },
    father48: { thumb: 'father-1948', name: 'אבא של אליהו', when: 'בן 32 בערך · הרובע היהודי, 1948', who: 'נלקח לשבי הירדני, ומשאיר לאליהו את הספר המשפחתי.', imgs: ['father-1948/father-1948-sheet-2k.jpg'],
      en: ['Eliyahu\'s father', 'About 32 · the Jewish Quarter, 1948', 'Taken captive by the Jordanians, and leaves the family book with Eliyahu.'] },
    mother48: { thumb: 'mother-1948', name: 'אמא של אליהו', when: 'בת 30 בערך · הרובע היהודי, 1948', who: 'יוצאת מהרובע עם הילדים, אחרי שאבא נלקח לשבי.', imgs: ['mother-1948/mother-1948-sheet-2k.jpg'],
      en: ['Eliyahu\'s mother', 'About 30 · the Jewish Quarter, 1948', 'Leaves the Quarter with the children after the father is taken captive.'] },
    sister48: { thumb: 'sister-1948', name: 'האחות של אליהו', when: 'בת 8 בערך · הרובע היהודי, 1948', who: 'כמעט בגיל של אליהו. יוצאת איתו מהרובע.', imgs: ['sister-1948/sister-1948-sheet-2k.jpg'],
      en: ['Eliyahu\'s sister', 'About 8 · the Jewish Quarter, 1948', 'Almost Eliyahu\'s age. Leaves the Quarter with him.'] },
    jordanian: { thumb: 'jordanian-1948', name: 'החייל הירדני', when: 'הלגיון הערבי · 1948', who: 'חייל של הלגיון הערבי. מורה למשפחה לעזוב, ולוקח את אבא לשבי.', imgs: ['jordanian-1948/jordanian-1948-sheet-2k.jpg', 'jordanian-1948/jordanian-1948-rifle-2k.jpg'],
      en: ['The Jordanian soldier', 'Arab Legion · 1948', 'An Arab Legion soldier. Orders the family to leave, and takes the father captive.'] },
    friend67: { thumb: 'friend-1967', name: 'החבר של אליהו', when: 'בן 30 בערך · 1967', who: 'חייל מילואים. יושב ליד אליהו בשיירה שעולה לירושלים.', imgs: ['friend-1967/friend-1967-closeup-2k.jpg', 'friend-1967/friend-1967-sheet-2k.jpg', 'friend-1967/friend-1967-uzi-2k.jpg'],
      en: ['Eliyahu\'s friend', 'About 30 · 1967', 'A reserve soldier. He sits next to Eliyahu in the convoy going up to Jerusalem.'] },
    /* חפצים: item = תמונה מרובעת במקום עגולה, ו-imgs הם נתיבים מלאים */
    familyBook: { item: 1, thumb: 'family-book', name: 'הספר המשפחתי', when: 'חומש תורה · עובר מדור לדור', who: 'חומש ישן עם כריכת עור כהה. עובר במשפחה מהבית של נתן ועד סבא אליהו, ובעמוד הראשון כל דור כותב את שמו.', imgs: ['assets/props/siddur/siddur-torah-closed-872-4k.jpg', 'assets/props/siddur/siddur-torah-sheet-873-4k.jpg'],
      en: ['The family book', 'A Torah volume · passed down the generations', 'An old book with a dark leather cover. It passes through the family from Natan\'s home to Grandpa Eliyahu, and each generation writes its name on the first page.'] },
    album: { item: 1, thumb: 'saba-album', name: 'האלבום של סבא', when: 'החדר של יונתן · היום', who: 'אלבום ישן עם כריכת עץ זית, ובו תמונות מהעלייה הראשונה: יפו, גדרה ובית הספר העברי.', imgs: ['research/station-02/n-first-aliyah-album/01_cover.jpg', 'research/station-02/n-first-aliyah-album/02_album-open.jpg', 'research/station-02/n-first-aliyah-album/03a_album-right-page-close.jpg', 'research/station-02/n-first-aliyah-album/03b_album-left-page-close.jpg'],
      en: ['Grandpa\'s album', 'Yonatan\'s room · today', 'An old album with an olive-wood cover, with pictures from the First Aliyah: Jaffa, Gedera and the Hebrew school.'] },
    maapilimBoat: { item: 1, thumb: 'maapilim-boat', name: 'סירת המעפילים', when: '1945', who: 'סירת דייג ישנה מעץ, לפי ה"דלין". מביאה את המעפילים עד מול החוף.', imgs: ['assets/props/maapilim-boat/maapilim-boat-2k.jpg'],
      en: ['The immigrants\' boat', '1945', 'An old wooden fishing boat, based on the "Dalin". It brings the immigrants close to the shore.'] },
    halftrack: { item: 1, thumb: 'halftrack-1967', name: 'הזחל"ם בשיירה', when: '1967', who: 'רכב צבאי פתוח. אליהו והחבר יושבים מאחור, בדרך לירושלים.', imgs: ['assets/props/halftrack-1967/halftrack-1967-exterior-2k.jpg', 'assets/props/halftrack-1967/halftrack-1967-rear-2k.jpg', 'assets/props/halftrack-1967/halftrack-1967-interior-2k.jpg'],
      en: ['The half-track', '1967', 'An open army vehicle. Eliyahu and his friend sit in the back, on the way to Jerusalem.'] },
    rubberBoat: { item: 1, thumb: 'rubber-boat', name: 'סירת הגומי', when: '1945', who: 'סירה קטנה עם שני משוטים, שמורידה את האנשים לחוף. יש שתיים כאלה, ובכל אחת לוחם עם נשק.', imgs: ['assets/props/rubber-boat/rubber-boat-2k.jpg'],
      en: ['The rubber boat', '1945', 'A small boat with two oars that takes the people to the beach. There are two of them, each with an armed fighter.'] },
    olimBelongings: { item: 1, thumb: 'olim-belongings', name: 'מה העולים הביאו איתם', when: 'נמל חיפה · 1956', who: 'צרורות, שמיכות מגולגלות, שקים, סלי נצרים וסירים ברשת, לפי צילומים אמיתיים מהנמל. בלי מזוודות.', imgs: ['assets/props/olim-belongings/olim-belongings-2k.jpg', 'research/station-06/b-olim-belongings/01_mother-child-white-bundle_1951.jpg', 'research/station-06/b-olim-belongings/02_gangway-old-woman-bags_1948.jpg', 'research/station-06/b-olim-belongings/04_blanket-roll-and-bags_1948.jpg', 'research/station-06/b-olim-belongings/06_wicker-basket-demijohn_1948.jpg', 'research/station-06/b-olim-belongings/07_tied-sacks-close_1948.jpg'],
      en: ['What the immigrants brought', 'Haifa port · 1956', 'Bundles, rolled blankets, sacks, wicker baskets and pots in a net, based on real photographs from the port. No suitcases.'] }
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
    ['3 4', 'brother', 'יעקב|אח|נער', 'Yakov|brother'],
    ['3 4', 'sister', 'חנה|אחות|אחותו|אחותי', 'sister|Hannah'],
    ['3.2', 'palyam', 'לוחם', 'fighter'],
    ['3.2 3.4', 'palyam', 'לוחם פלי"ם|לוחם הפלי"ם', 'Palyam fighter'],
    ['3.5', 'beachFighter', 'חייל', 'soldier'],
    ['3.4 3.5', 'survivor', 'זקן', 'old Holocaust survivor|old man'],
    ['3', 'commander', 'מפקד הבכיר|מפקד', 'senior commander|commander'],
    ['4', 'teacherFighter', 'לוחם', 'fighter'],
    ['4.1', 'gateGuard', 'שומר', 'guard'],
    ['4.4', 'sentry', 'זקיף', 'sentry|guard'],
    ['מ4 מ5 מ6 מ8 9', 'zohara83', 'סבתא זוהרה|זוהרה|סבתא', 'Grandma Zohara|Zohara|Grandma'],
    ['מ4 מ5 מ6 מ8 9', 'yonatanSister', 'אחות של יונתן|אחות', 'Yonatan\'s sister|sister'],
    ['מ4 מ5 מ6 מ8 9', 'yonatanMother', 'אמא של יונתן|אמא', 'Yonatan\'s mother|mother'],
    ['מ4 מ5 מ6 מ8 9', 'yoav', 'אבא של יונתן|אבא|יואב', 'Yonatan\'s father|father|Yoav'],
    ['5 מ5', 'eliyahu7', 'אליהו', 'Eliyahu'],
    ['5', 'father48', 'אבא של אליהו|אבא', 'Eliyahu\'s father|father'],
    ['5', 'mother48', 'אמא', 'mother'],
    ['5', 'sister48', 'אחות|אחותו', 'sister'],
    ['5', 'jordanian', 'חייל ירדני|חייל', 'Jordanian soldier|soldier'],
    ['6', 'eliyahu18', 'אליהו', 'Eliyahu'],
    ['7', 'eliyahu20', 'אליהו', 'Eliyahu'],
    ['7.2', 'friend67', 'חבר', 'friend'],
    ['7.7 7.8', 'eliyahu7', 'ילד', 'boy|child'],
    ['6', 'zohara18', 'זוהרה', 'Zohara'],
    ['7', 'zohara29', 'זוהרה', 'Zohara'],
    ['', 'familyBook', 'ספר המשפחתי', 'family book'],
    ['5 מ5 6 מ6 7', 'familyBook', 'ספר', 'book'],
    ['מ2', 'album', 'אלבום', 'album'],
    ['3', 'maapilimBoat', 'סירת המעפילים', 'immigrants\' boat|immigrant boat|refugee boat'],
    ['3', 'rubberBoat', 'סירות גומי|סירת גומי|סירות הגומי|סירת הגומי', 'rubber boats|rubber boat|rubber dinghies|rubber dinghy|inflatable boats'],
    ['7.2', 'halftrack', 'רכבים צבאיים פתוחים|רכבים|רכב', 'open army vehicles|open military vehicles|army vehicles|military vehicles|vehicles|vehicle'],
    ['3.5 3.6 3.7', 'rubberBoat', 'סירה', 'boat'],
    ['6', 'olimBelongings', 'צרורות|צרור|שקים|שק|חפצים', 'bundles|bundle|sacks|sack|belongings'],
  ];
  /* מקומות: [פרקים או uid של שוטים, התיקייה של הכרטיס, מילים בעברית, מילים באנגלית, חלק משם הקובץ של התמונה שמתאימה לשוט, שם אחר לתיוג הזה, השם באנגלית].
   * כשאין בכרטיס תמונה כזאת, השורה מחכה ולא מתייגת. כשאותה מילה מופיעה פעמיים, האחרון קובע */
  var PLACES = [
    ['0 מ1 מ2 מ3 מ4.1 מ6 מ8', '00-frame/bedroom', 'חדר', 'bedroom|room'],
    ['1', '01-jerusalem-ages/second-temple', 'ירושלים|הר הבית|שער החומה|רחוב אבן', 'Jerusalem|Temple Mount|gate in the wall|stone street'],
    ['1.3', '01-jerusalem-ages/second-temple', 'רחוב אבן', 'stone street', 'market-street'],
    ['1.5', '01-jerusalem-ages/second-temple', 'הר הבית', 'Temple Mount', 'temple-corner'],
    ['1.6', '01-jerusalem-ages/second-temple', 'הר הבית', 'Temple Mount', 'temple-burning'],
    ['1.7', '01-jerusalem-ages/second-temple', 'שער החומה', 'gate in the wall', 'exile-gate'],
    ['2', '02-natan/shklov-town', 'שקלוב', 'Shklov'],
    ['2.2', '02-natan/shklov-town', 'רחוב', 'street'],
    ['2.3 2.7', '02-natan/shklov-home', 'בית', 'house'],
    ['2.5', '02-natan/shklov-home', 'חדר', 'room'],
    ['2.j8 2.j9 2.j10', '02-natan/jerusalem-1837', 'שער יפו|ירושלים', 'Jaffa Gate|Jerusalem'],
    ['2.j11', '02-natan/hurva-1864', 'חורבה', 'Hurva', 'ruin'],
    ['2.j13 5.2 5.3', '02-natan/hurva-1864', 'כיפת החורבה|חורבה', 'dome of the Hurva|Hurva', '1864'],
    ['3', '03-maapilim/beach', 'חולות|דיונות|דיונה', 'dunes|dune'],
    ['3.5', '03-maapilim/beach', 'חוף', 'beach|shore'],
    ['3', '03-aliyot/kibbutz-hut-1945', 'צריף', 'hut|cabin|shack', 'hut-exterior'],
    ['3.7a', '03-aliyot/kibbutz-hut-1945', 'מחנה', 'tent camp|camp', 'camp-aerial'],
    ['3.8b', '03-aliyot/kibbutz-hut-1945', 'צריף', 'hut|cabin|shack', 'hut-door-window'],
    ['3.8', '03-aliyot/kibbutz-hut-1945', 'פנים', 'inside', 'hut-interior'],
    ['3.8', '03-aliyot/kibbutz-hut-1945', 'מפה גדולה', 'large map|big map', 'atlit-map', 'מפת מחנה עתלית', 'Map of the Atlit camp'],
    ['4', '04-atlit/camp-1945', 'מחנה עתלית|מחנה|עתלית', 'Atlit detention camp|Atlit camp|Atlit|camp'],
    ['4.1', '04-atlit/camp-1945', 'מחנה עתלית|מחנה|עתלית', 'Atlit detention camp|Atlit camp|Atlit|camp', 'gate'],
    ['4.2', '04-atlit/camp-1945', 'צריפים', 'barracks|huts'],
    ['4.3', '04-atlit/camp-1945', 'צריף', 'barracks|barrack|hut', 'classroom'],
    ['4.j5', '04-atlit/camp-1945', 'גדר', 'fence', 'fence'],
    ['מ4.2', 'seder/dining-room', 'ליל הסדר', 'Seder night'],
    ['מ4.3', 'seder/dining-room', 'שולחן', 'table'],
    ['מ5 מ6', 'seder/dining-room', 'שולחן הסדר', 'Seder table'],
    ['5.2', '05-independence/quarter-home', 'שולחן שישי', 'Friday-night table|Friday table'],
    ['5.3', '05-independence/quarter-home', 'חלון', 'window'],
    ['5.4', '05-independence/quarter-home', 'בית', 'home'],
    ['5.5 7.7 7.8', '05-independence/quarter-ruin', 'חורבה ההרוסה|חורבה', 'ruined Hurva|Hurva'],
    ['6.1', '06-waves/ship', 'אונייה', 'ship', 'ship-sea'],
    ['6.2', '06-waves/ship', 'סיפון', 'deck', 'ship-deck'],
    ['6.3', '06-waves/ship', 'מדרגות', 'gangway|stairs|steps', 'ship-gangway'],
    ['6.4', '06-waves/bus', 'לאוטובוס|האוטובוס', 'for the bus|the bus', 'egged-bus'],
    ['6.5 6.6 6.6b', '06-waves/bus', 'אוטובוס', 'bus', 'egged-bus'],
    ['6.6 6.6b', '06-waves/jerusalem-station', 'תחנה', 'stop|station'],
    ['7.1', '07-six-day/home-1967', 'בית', 'home|house']
  ];
  /* כרטיסים שנשארו בעמוד אבל אינם בתסריט הנוכחי. אם אחד מהם חוזר לתסריט, מוחקים אותו מכאן */
  var NOT_IN_SCRIPT = ['natan-46', 'natan-73', 'sheindel-18', 'sheindel-42', 'sheindel'];

  /* ---------- קישור אוטומטי מהכרטיסים שבעמוד הדמויות והלוקיישנים ---------- */
  var AUTO = []; /* [שוטים לפי המספר בטבלה, מזהה, מילים בעברית, מילים באנגלית] */
  var LOC = 'assets/locations/', SMALL = /^(של|עם|על|את|לא|the|of|and|a|in|at)$/i;
  function has(scope, a, b) { var s = scope.split(' '); return s.indexOf(a) >= 0 || s.indexOf(b) >= 0; }
  function key(c) { return (c.path || c.name).replace(LOC, '').replace(/\/$/, ''); }
  function words(name) { /* "מחנה עתלית, 1945" => מחנה עתלית | מחנה | עתלית */
    var out = [];
    String(name).split(/[:,·()–]| - /).forEach(function (part) {
      part = part.replace(/\d+/g, '').replace(/\s+/g, ' ').trim(); if (!part) return;
      [part].concat(part.split(' ')).forEach(function (w) {
        [w, w.replace(/^ו?ה(?=[א-ת]{3})/, '')].forEach(function (x) { if (x.length > 2 && !SMALL.test(x) && out.indexOf(x) < 0) out.push(x); });
      });
    });
    return out.join('|');
  }
  function brief(t) { /* שני המשפטים הראשונים של הכרטיס */
    var s = String(t || '').replace(/<[^>]+>/g, '').match(/[^.!?]+(?:[.!?]+(?=\s|$)|[.!?]+|$)/g) || [], out = '';
    for (var i = 0; i < s.length && (i < 2 || out.length < 60) && (out + s[i]).length < 260; i++) out += s[i];
    return (out || s[0] || '').trim();
  }
  function link(sections, tr) {
    tr = tr || function (s) { return s; }; AUTO.length = 0;
    (sections || []).forEach(function (sec) {
      if (['cast', 'props', 'locations'].indexOf(sec.id) < 0) return;
      (sec.cards || []).forEach(function (c) {
        var id = key(c), last = id.split('/').pop(), ims = c.images || [], shots = c.shots || [];
        if (!ims.length || NOT_IN_SCRIPT.indexOf(last) >= 0) return;
        for (var k in PEOPLE) { /* כבר יש לו שורה ב-PEOPLE */
          var p = PEOPLE[k]; if (p.card) continue;
          if (p.name === c.name || p.thumb === last || (p.imgs || []).some(function (s) { return p.item ? ims.indexOf(s) >= 0 : s.split('/')[0] === last && sec.id === 'cast'; })) return;
        }
        var place = sec.id === 'locations', nm = tr(c.name);
        PEOPLE[id] = { card: 1, item: sec.id !== 'cast' ? 1 : 0, place: place ? 1 : 0, name: c.name, when: place ? '' : (c.role || ''), who: brief(c.text), shots: c.script || shots.join(', '), imgs: ims,
          en: [nm, place ? '' : tr(c.role || ''), brief(tr(c.text || ''))] };
        if (shots.length) AUTO.push([shots.join(' '), id, words(c.name), nm === c.name ? '' : words(nm)]);
      });
    });
  }
  function lead(id, view) { return view ? ((PEOPLE[id].imgs || []).filter(function (s) { return s.split('/').pop().indexOf(view) >= 0; })[0] || '') : PEOPLE[id].imgs[0]; }
  function thumbOf(id, img) { var p = PEOPLE[id]; return !p.card ? A + 'thumbs/' + p.thumb + '.jpg' : p.place ? LOC + 'thumbs/' + (id + '--' + img.split('/').pop().replace(/\.\w+$/, '')).replace(/\//g, '-') + '.jpg' : ''; }

  var WEB = typeof window !== 'undefined', EN = WEB && !!(window.I18N && window.I18N.en), COLLECT = WEB && /[?&]i18n=collect\b/.test(location.search);
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function re(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function info(id, as) { var p = PEOPLE[id]; return EN ? { name: as ? as[1] : p.en[0], when: p.en[1], who: p.en[2] } : { name: as ? as[0] : p.name, when: p.when, who: p.who }; }

  /* ---------- מי מוזכר: לפי הפרק והשוט. מה שכתוב ב-RULES גובר על PLACES, ושניהם על הקישור האוטומטי ---------- */
  var cache = {};
  function matcher(ch, uid, sid) {
    var k = ch + '|' + uid; if (cache[k]) return cache[k];
    var he = {}, en = {};
    function put(r, img, as) {
      var v = { id: r[1], img: img || '', as: as || null };
      r[2].split('|').forEach(function (n) { if (n) he[n] = v; });
      r[3].split('|').forEach(function (n) { if (n) en[n.toLowerCase()] = v; });
    }
    AUTO.forEach(function (r) { /* רק בשוט שאין לו שורה משלו ב-PLACES */
      if (has(r[0], sid) && !PLACES.some(function (q) { return q[1] === r[1] && has(q[0], ch, uid); })) put(r, PEOPLE[r[1]].imgs[0]);
    });
    PLACES.forEach(function (r) {
      if (!has(r[0], ch, uid) || !PEOPLE[r[1]]) return;
      var img = lead(r[1], r[4]); if (img) put(r, img, r[5] ? [r[5], r[6]] : null);
    });
    RULES.forEach(function (r) { if (!r[0] || has(r[0], ch, uid)) put(r); });
    function alt(o) { return Object.keys(o).sort(function (a, b) { return b.length - a.length; }).map(re).join('|'); }
    /* בעברית אותיות השימוש הן חלק מהמילה המתויגת (לסבא, כשהמפקד). קודם המילה הארוכה: "מחנה" לפני מ+חנה */
    var rx = new RegExp('(^|[^\\u0590-\\u05FFA-Za-z])(?:([ושהלבמכ]{0,3}?)(' + alt(he) + ')(?![\\u0590-\\u05FF])|(' + alt(en) + ')(?![A-Za-z]))', 'gi');
    return (cache[k] = { rx: rx, he: he, en: en });
  }
  function find(t, m, seen) { /* כל התיוגים בטקסט. פעם אחת בשוט מספיקה */
    var x, out = []; m.rx.lastIndex = 0;
    while ((x = m.rx.exec(t))) {
      var hit = x[3] ? m.he[x[3]] : m.en[x[4].toLowerCase()];
      if (!hit || (x[3] === 'חנה' && /מ$/.test(x[2]))) continue; /* "מחנה" הוא לא מ+חנה */
      var once = hit.id + (hit.as ? '|' + hit.as[0] : ''); if (seen[once]) continue;
      seen[once] = 1; out.push({ start: x.index + x[1].length, end: m.rx.lastIndex, hit: hit });
    }
    return out;
  }
  /* הבדיקה של הסקיל (check.js) רצה בלי דפדפן, עם אותם כללים בדיוק */
  if (!WEB) { module.exports = { PEOPLE: PEOPLE, RULES: RULES, PLACES: PLACES, AUTO: AUTO, NOT_IN_SCRIPT: NOT_IN_SCRIPT, link: link, matcher: matcher, find: find, thumbOf: thumbOf, lead: lead, key: key }; return; }
  /* global PROJECT */
  if (typeof PROJECT !== 'undefined') link(PROJECT.elements.sections, EN ? window.I18N.tr : null);

  function tagNode(n, m, seen) {
    var t = n.nodeValue, last = 0, out = null;
    find(t, m, seen).forEach(function (f) {
      var hit = f.hit, id = hit.id;
      out = out || document.createDocumentFragment();
      if (f.start > last) out.appendChild(document.createTextNode(t.slice(last, f.start)));
      var s = document.createElement('span'), inf = info(id, hit.as), p = PEOPLE[id];
      s.className = 'pt no-i18n' + (p.item ? ' it' : '') + (p.place ? ' pl' : ''); s.dataset.p = id; s.tabIndex = 0; s.setAttribute('role', 'button');
      if (p.card) { s.dataset.im = hit.img; if (hit.as) s.dataset.as = hit.as[EN ? 1 : 0]; picture(id, hit.img); }
      s.title = inf.name + (inf.when ? ' · ' + inf.when : '');
      var a = document.createElement('i'); a.className = 'pt-a'; a.dataset.l = inf.name.charAt(0); a.setAttribute('aria-hidden', 'true');
      s.appendChild(a); s.appendChild(document.createTextNode(t.slice(f.start, f.end)));
      out.appendChild(s); last = f.end;
    });
    if (!out) return;
    if (last < t.length) out.appendChild(document.createTextNode(t.slice(last)));
    n.parentNode.replaceChild(out, n);
  }
  function tagAll(root) {
    [].forEach.call(root.querySelectorAll('tbody tr[data-id]'), function (tr) {
      var ch = tr.closest('.ch').dataset.ch, m = matcher(ch, tr.dataset.uid, tr.dataset.id);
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
  sw.title = EN ? 'Show or hide the character, location and prop tags in the script' : 'הצגה או הסתרה של תיוג הדמויות, המקומות והחפצים בתסריט';
  sw.innerHTML = '<span>' + (EN ? 'Tags' : 'תיוגים') + '</span><i aria-hidden="true"></i>';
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
    '.pt.pl .pt-a{width:30px}.pcard.pl .pt-a{display:block;width:100%;height:auto;aspect-ratio:16/9;margin-bottom:10px}.pcard.pl .pc-top{display:block;padding:0}.pcard.pl .pc-x{z-index:1;top:18px;inset-inline-end:18px;background:rgba(255,255,255,.9)}' +
    '.pcard{position:absolute;z-index:15;box-sizing:border-box;background:#fff;border:1px solid var(--edge);border-top:3px solid var(--pc);border-radius:var(--r);box-shadow:0 10px 30px rgba(0,0,0,.14);padding:14px;font-size:14.5px;line-height:1.55}' +
    '.pcard[hidden]{display:none}.pcard .pc-top{display:flex;gap:12px;align-items:center;margin-bottom:8px;padding-inline-end:22px}' +
    '.pcard .pt-a{flex:0 0 auto;width:64px;height:64px;margin:0;top:0;font-size:26px;line-height:64px}.pcard a.pt-a{cursor:zoom-in}' +
    '.pcard b{display:block;font-size:16.5px;line-height:1.3}.pcard .pc-when{color:var(--pc);font-size:13px;line-height:1.4}.pcard p{margin:0}.pcard .pc-wait{color:var(--faint);font-size:12.5px;margin-top:6px}' +
    '.pcard .pc-x{position:absolute;top:6px;inset-inline-end:6px;width:32px;height:32px;border:0;background:none;font-size:20px;line-height:1;color:#666;cursor:pointer;border-radius:50%}.pcard .pc-x:hover{background:#f2f2f2}' +
    '.pcard.sheet{position:fixed;inset:auto 12px 66px;width:auto!important;max-width:420px;margin-inline:auto;z-index:60}';
  document.head.appendChild(css);
  var ready = {};
  function picture(id, img) {
    var k = id + '|' + (img || ''); if (ready[k]) return; ready[k] = 1;
    var im = new Image(), sel = '[data-p="' + id + '"]' + (img ? '[data-im="' + img + '"]' : '') + ' .pt-a', big = PEOPLE[id].card && img;
    im.onload = function () { css.sheet.insertRule(sel + '{background-image:url("' + im.src + '")}', css.sheet.cssRules.length); css.sheet.insertRule(sel + '::before{content:none}', css.sheet.cssRules.length); };
    im.onerror = function () { if (big) { var b = big; big = ''; im.src = b; } }; /* עוד אין תמונה מוקטנת: התמונה המלאה */
    im.src = thumbOf(id, img || '') || big;
  }
  Object.keys(PEOPLE).forEach(function (id) { if (!PEOPLE[id].wait && !PEOPLE[id].card) picture(id); });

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
    var id = tag.dataset.p, p = PEOPLE[id], f = info(id, tag.dataset.as ? [tag.dataset.as, tag.dataset.as] : null), im0 = tag.dataset.im;
    if (from === tag) { closeCard(); return; }
    closeCard(); from = tag; tag.classList.add('on');
    var imgs = (p.imgs || []).map(function (s) { return p.item || p.card ? s : A + s; }), when = esc(f.when);
    if (im0) imgs = [im0].concat(imgs.filter(function (s) { return s !== im0; })); /* קודם התמונה שמתאימה לשוט */
    if (p.place) when = (EN ? 'Location' : 'לוקיישן') + (p.shots ? ' · ' + (EN ? 'shots ' : 'שוטים ') + '<bdi dir="ltr">' + esc(p.shots) + '</bdi>' : '');
    card.classList.toggle('it', !!p.item); card.classList.toggle('pl', !!p.place);
    card.dataset.im = im0 || ''; card.dataset.p = id; card.setAttribute('aria-label', f.name);
    card.innerHTML = '<button type="button" class="pc-x" aria-label="' + (EN ? 'Close' : 'סגירה') + '">×</button><div class="pc-top">' +
      (imgs.length ? '<a class="pt-a" data-lb href="' + esc(imgs[0]) + '" data-l="' + esc(f.name.charAt(0)) + '" aria-label="' + (EN ? 'Large picture' : 'תמונה גדולה') + '"></a>' : '<span class="pt-a" data-l="' + esc(f.name.charAt(0)) + '"></span>') +
      '<div><b>' + esc(f.name) + '</b><span class="pc-when">' + when + '</span></div></div><p>' + esc(f.who) + '</p>' +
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
