/* ---------------- كلب السكن 🐶 ----------------
   كلب كرتوني بيقعد في ركن الشاشة ويتفاعل مع الفلوس.
   كل الإعدادات لكل جهاز (localStorage) — كل واحد بيعمل كلبه بشكله: الشخصية (طيب/شرير)، اللون، الإكسسوار، والمزايا.
   التعديل السهل: الجمل كلها في LINES (الطيب) و EVIL (الشرير) تحت — زوّد أو غيّر براحتك. */

/* ---------- الإعدادات ---------- */
const DEF = { on: "1", sound: "0", talk: "1", name: "قرش", mood: "nice", color: "brown", acc: "none",
  feed: "1", level: "1", clock: "1", receipt: "1", game: "1", group: "1", sign: "1",
  others: "1", season: "1",
  tail: "long", ears: "floppy", scar: "none", teeth: "none", collar: "plain", build: "normal", run: "normal" };
const BOOL = ["on", "sound", "feed", "level", "clock", "receipt", "game", "group", "sign", "others", "season"];
const key = k => k === "on" ? "sakan-dog" : "sakan-dog-" + k;
const rd = k => { try { const v = localStorage.getItem(key(k)); return v == null ? DEF[k] : v; } catch (_) { return DEF[k]; } };
const wr = (k, v) => { try { localStorage.setItem(key(k), v); } catch (_) {} };
export const cfg = new Proxy({}, {
  get(_, k) { const v = rd(k); return BOOL.includes(k) ? v === "1" : k === "talk" ? +v : k === "name" ? (v || "قرش") : v; },
  set(_, k, v) { wr(k, BOOL.includes(k) ? (v ? "1" : "0") : k === "name" ? (String(v || "").trim().slice(0, 20) || "قرش") : String(v)); return true; },
});
export const TALK = ["هادي", "عادي", "رغّاي"];
export const COLORS = [["brown", "بني", "#c98b4f"], ["golden", "دهبي", "#f2b84b"], ["white", "أبيض", "#f1efec"], ["gray", "رمادي", "#9ca3af"], ["black", "أسود", "#3f3f46"], ["spot", "مبقّع", "#f1efec"]];
export const ACCS = [["none", "بدون"], ["fez", "طربوش"], ["glasses", "نضارة"], ["shades", "نضارة شمس"], ["scarf", "كوفية"], ["crown", "تاج"], ["bow", "بابيون"], ["cap", "كاب"], ["santa", "بابا نويل"], ["party", "طاقية عيد"], ["lantern", "فانوس"]];
/* تفاصيل الشكل — [مفتاح, عنوان, [[قيمة, اسم]...]] */
export const PARTS = [
  ["tail", "الديل", [["long", "طويل"], ["curl", "ملفوف"], ["stub", "مقطوع"]]],
  ["ears", "الودان", [["floppy", "مدلّية"], ["up", "واقفة"], ["crop", "مقصوصة"]]],
  ["scar", "الجروح", [["none", "بدون"], ["eye", "غرزة على العين"], ["cheek", "غرزة على الخد"], ["patch", "رقعة عين"]]],
  ["teeth", "السنان", [["none", "مقفول"], ["fangs", "أنياب"], ["snarl", "مكشّر"]]],
  ["collar", "الطوق", [["plain", "عادي"], ["spikes", "شوك"], ["chain", "سلسلة دهب"]]],
  ["build", "الجسم", [["normal", "عادي"], ["strong", "عضلات"]]],
  ["run", "وهو بيجري", [["normal", "عادي"], ["tired", "بيتعب 😮‍💨"], ["beast", "ما بيتعبش 🔥"]]],
];
export const FIERCE = { mood: "evil", color: "black", tail: "stub", ears: "crop", scar: "eye", teeth: "snarl", collar: "spikes", build: "strong", run: "beast", acc: "none" };
export const FEATS = [["feed", "الأكل والجوع", "كل تحويل يتأكد = عضمة · يجوع لو عدّى أسبوع من غير تحويلات"], ["level", "اللِّفل والترقية", "بيكبر ويترقّى مع التحويلات"],
  ["clock", "حسب الوقت", "صباح الفل الصبح · بينام بعد ١ بالليل"], ["receipt", "فين الإيصال؟", "بيبص بشك على مصروف كبير من غير صورة إيصال"],
  ["game", "لعبة العضمة", "عضمة جنبه — دوس عليها وهو يجري يجيبها"], ["group", "المطاردة الجماعية", "لو أكتر من واحد عليهم فلوس يجري وراهم كلهم"],
  ["sign", "رأيه في تقرير الأسبوع", "سطر بإمضائه في آخر التقرير"],
  ["others", "يعلّق على اللي بيعمله الباقي", "مصاريف كبيرة وتحويلات من الساكنين التانيين + ملخص من آخر زيارة"],
  ["season", "لبس المناسبات", "فانوس رمضان، طاقية العيد، بابا نويل، كوفية الشتا، نضارة الصيف — بيغطي على إكسسوارك"]];

/* ---------- المناسبات (الهجري بيتحسب من المتصفح) ---------- */
function hijri(d) { try { const p = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { month: "numeric", day: "numeric" }).formatToParts(d); return { m: +p.find(x => x.type === "month").value, d: +p.find(x => x.type === "day").value }; } catch (_) { return null; } }
export function occasion(d = new Date()) {
  const h = hijri(d), m = d.getMonth() + 1, day = d.getDate();
  if (h) { if (h.m === 9) return { k: "ramadan", acc: "lantern", t: "رمضان" }; if (h.m === 10 && h.d <= 3) return { k: "fitr", acc: "party", t: "عيد الفطر" }; if (h.m === 12 && h.d >= 10 && h.d <= 13) return { k: "adha", acc: "party", t: "عيد الأضحى" }; }
  if ((m === 12 && day >= 24) || (m === 1 && day === 1)) return { k: "xmas", acc: "santa", t: "رأس السنة" };
  if (m === 12 || m <= 2) return { k: "winter", acc: "scarf", t: "الشتا" };
  if (m >= 6 && m <= 8) return { k: "summer", acc: "shades", t: "الصيف" };
  return null;
}
const curAcc = () => (cfg.season && occasion()?.acc) || cfg.acc;
const LV = [[0, "جرو"], [5, "كلب البيت"], [20, "كلب حراسة"], [50, "ظابط الحسابات"], [100, "المدير المالي"]];
export const levelOf = n => { let i = 0; LV.forEach(([t], k) => { if (n >= t) i = k; }); return { lv: i, title: LV[i][1], next: LV[i + 1]?.[0] ?? null }; };

/* ---------- الجمل — {a} المبلغ · {t} البند · {n} اسم الكلب · {w} اسم الشخص · {d} أيام · {p} نسبة · {h} الساعة · {l} اللقب ---------- */
const LINES = {
  big: ["يا نهار أبيض… {a} على «{t}»؟! 😱", "{a}؟! أنا هاكل عضم الشهر ده كله 🦴", "إستنى… {a}؟ حد يمسكني 🫨", "هو «{t}» ده كان بالدهب؟ 💸"],
  small: ["أيوه كده، اقتصاد! 👏", "{a} بس؟ إنت عسل 🐾", "ده الكلام… قرش على قرش 🪙"],
  normal: ["اتسجّل… أنا شايف كل حاجة 👀", "تمام، حطّيته في الدفتر 📒", "«{t}»… ماشي، عدّيها المرة دي"],
  receipt: ["{a} على «{t}»… وفين الإيصال؟ 🧐", "مصروف كبير من غير إيصال؟ أنا مش مصدّق 🧐", "صوّر الإيصال يا باشا… الثقة حلوة بس الورق أحلى 🧾"],
  paid: ["الحساب اتصفّى 🎉 هاو هاو!", "فلوووس! 💰 بحبكم كده", "أحلى صوت في الدنيا: صوت تحويل وصل 🪙"],
  eat: ["عضمة! 🦴 شكرًا يا كرام", "هم هم هم… التحويلات دي ألذ أكل 🦴"],
  click: ["مين عليه فلوس؟ أنا شامم ريحة دين 👃", "إنستاباي يا جماعة 🐾", "أنا {n}، حارس المحفظة 🛡️", "متلمسنيش… إلا لو معاك عضمة 🦴", "الإيجار قرّب… بقول بس 🏠", "سجّلوا كل حاجة، أنا بنسى بسرعة 🐶"],
  sleep: ["زززز… محدش سجّل حاجة من {d} أيام 😴", "صحّوني لما حد يصرف… زززز"],
  night: ["زززز… الساعة {h} يا عم، روح نام 😴", "مش وقت حسابات دلوقتي… زززز"],
  morning: ["صباح الفل ☀️ يلا نسجّل مصاريف النهارده", "صباح الخير! القهوة على مين النهارده؟ ☕"],
  evening: ["مساء الخير 🌙 حد عشّى ولا لسه؟", "مساء الفل… متنساش تسجّل العشا 🍽️"],
  hungry: ["أنا جعان… آخر عضمة كانت من {d} يوم 🦴🥺", "محدش حوّل من {d} يوم… بطني بتصوّت"],
  happy: ["الحسابات متصفّية… أنا شبعان ومبسوط 😋", "مفيش ديون؟ ده أنا هتخن من الفرحة"],
  sad: ["الديون كترت… أنا خاسس من القلق 🥺", "فيه {a} ديون مفتوحة… قلبي الصغير مش مستحمل"],
  level: ["أنا لِفل {v} — {l} ⭐", "رتبتي دلوقتي: {l} ⭐ كمّلوا تحويلات وهترقّى"],
  levelUp: ["اترقّيت! بقيت «{l}» 🎉⭐", "ترقية! من النهارده أنا «{l}» 🎖️"],
  fetch: ["جبتها! 🦴 تاني تاني!", "أنا أسرع كلب في السكن 🐕💨", "هات تاني… مش تعبان خالص 🐾"],
  chase: ["استنى يا {w}! عليك {a} 🐕💨", "{w} هات الـ{a} وأنا أسيبك 😤", "مش هتهرب يا {w}… {a} مش هتتنسي!"],
  chaseMe: ["إنت يا عم! عليك {a} 🐕💨 حوّل وأنا أهدى", "بجري وراك إنت… {a} يا معلم 😤"],
  chaseAll: ["استنوا يا {w}! محدش هيهرب 🐕💨", "{w}… الحساب يجمع وأنا وراكم 😤"],
  othersBig: ["{w} لسه صرف {a} على «{t}» 😱", "إلحقوا… {w} دفع {a} في «{t}» 💸"],
  othersPay: ["{w} حوّل {a} لـ {l} 💰 هاو هاو!", "تحويل! {w} ← {l} بـ {a} 🪙"],
  othersMany: ["حصلت حاجات كتير: {d} مصاريف بـ {a} و{p} تحويل 👀"],
  summary: ["من آخر مرة: {d} مصاريف بـ {a} و{p} تحويل 👀", "وإنت غايب: {d} مصاريف ({a}) و{p} تحويل 📋"],
  back: ["رجعت! 🐶 وحشتوني", "كنت مستخبي بس شايف كل حاجة 👀"],
  ramadan: ["رمضان كريم 🌙 الفطار النهارده على مين؟"], fitr: ["كل سنة وإنتو طيبين 🎉 العيدية فين؟"], adha: ["عيد أضحى مبارك 🐑 أنا مش هاكل الخروف… يمكن"],
  xmas: ["سنة جديدة سعيدة 🎄 نبدأها من غير ديون؟"], winter: ["الدنيا برد 🧣 متنسوش فاتورة الغاز"], summer: ["حر يا جدعان 😎 التكييف بيعدّ فلوس"],
  tired: ["هه… هه… استنى يا {w}… نَفَسي 😮‍💨", "{w} إنت سريع كده ليه… هه هه… المرة الجاية 😮‍💨"],
  beast: ["مفيش مهرب يا {w}… أنا ما بتعبش 🔥", "{w}! أنا أسرع من الإنستاباي نفسه 🔥🐕"],
  weekUp: ["الصرف زاد {p}٪ الأسبوع ده… 😵", "{p}٪ زيادة؟! هعمل نفسي مشفتش"],
  weekDown: ["وفّرنا {p}٪! أنا فخور بيكم 🥹", "−{p}٪… تستاهلوا عضمة كل واحد 🦴"],
  weekSame: ["أسبوع عادي… مش وحش 🙂"],
  opUp: ["الفلوس بتجري أسرع مني الأسبوع ده 🐕💨", "أنا قلقان… الصرف بيزيد وعضمي بيقل"],
  opDown: ["أسبوع محترم، أنا راضي عنكم 🦴", "وفّرتوا؟ ده أنا هنام مرتاح النهارده"],
  opSame: ["أسبوع هادي… زي ما بحب", "مفيش جديد… بس أنا مراقب 👀"],
};
const EVIL = {
  big: ["هاهاها… {a}؟ هسجّلها في الدفتر الأسود 😈", "{a} على «{t}»؟ ده أنا هستمتع بالمطاردة دي 😈", "صرف كده؟ ممتاز… ده معناه ديون أكتر لأطاردها 😈"],
  small: ["{a} بس؟ بخيل… عاجبني 😏", "توفير؟ متفكرش إن ده هيبعدني عنك 😈"],
  normal: ["اتسجّل… ومش هنسى 😈", "«{t}»… حطّيته في الملف بتاعك 📁😈"],
  receipt: ["{a} من غير إيصال؟ مشبوه… مشبوه جدًا 🧐😈", "الإيصال؟ ولا هنلعب لعبة الاختفاء؟ 😈"],
  paid: ["ماشي… المرة دي نجيت 😏", "دفعت؟ خسارة… كنت مستني أطاردك 😒"],
  eat: ["عضمة؟ هاخدها… بس لسه بعيني عليكم 😈", "هم… مش كفاية، هات كمان 🦴😈"],
  click: ["أنا مش كلب… أنا كابوس المديونين 😈", "بشم ريحة دين من هنا 👃😈", "متلمسنيش… إلا لو هتحوّل 😈", "أنا {n}… ومحدش بيهرب مني 😈", "بحب صوت التحويلات… وأكتر منه صوت الأعذار 😈"],
  sleep: ["نايم بعين واحدة… متتحركش 😈", "محدش صرف من {d} أيام؟ بتخططوا لإيه؟ 🧐"],
  night: ["الساعة {h}… وقت الصيد 🌙😈", "صاحي… الشر مبينامش 😈"],
  morning: ["صباح الشر ☀️😈 مين عليه فلوس النهارده؟", "صحيت… وأول حاجة فكرت فيها ديونكم 😈"],
  evening: ["الليل جه… وأنا بقيت أقوى 🌙😈"],
  hungry: ["جعان من {d} يوم… والجوع بيخليني شرير أكتر 🦴😈", "مفيش تحويلات؟ هاكل الشبشب بتاعكم 😈"],
  happy: ["متصفّيين؟ ممل… مفيش حد أطارده 😒", "مفيش ديون… مؤقتًا 😈"],
  sad: ["ديون في كل حتة… أخيرًا شغل 😈", "{a} ديون مفتوحة… الليلة دي حلوة 😈"],
  level: ["لِفل {v} — {l} 😈⭐", "رتبتي: {l}… والشر بيكبر 😈"],
  levelUp: ["اترقّيت… بقيت «{l}» والخوف بقى أكبر 😈🎖️"],
  fetch: ["جبتها… المرة الجاية هجيب حاجة من أوضتك 😈", "دي لعبة؟ أنا بتدرّب على المطاردة 😈"],
  chase: ["مفيش مهرب يا {w}… {a} 😈", "اجري يا {w}، اجري… {a} وراك 😈", "{w}! الـ{a} بتاعتي 😈🐕💨"],
  chaseMe: ["إنت… أيوه إنت. عليك {a} 😈", "فاكر نفسك هتفلت؟ {a} يا حلو 😈"],
  chaseAll: ["{w}… كلكم في القايمة السودا 😈🐕💨"],
  weekUp: ["زاد {p}٪… ديون جاية في الطريق 😈"], weekDown: ["وفّرتوا {p}٪؟ ده مش هيدوم 😈"], weekSame: ["أسبوع هادي… الهدوء اللي قبل العاصفة 😈"],
  opUp: ["الصرف زاد… وأنا مبسوط 😈 ديون أكتر = مطاردات أكتر", "كمّلوا صرف… أنا مستنيكم 😈"],
  opDown: ["وفّرتوا… متتعودوش 😒", "أسبوع نضيف… مشكوك فيه 🧐😈"],
  opSame: ["مراقبكم كلكم… واحد واحد 😈"],
  othersBig: ["{w} صرف {a} على «{t}»… سجّلته في الدفتر الأسود 😈"], othersPay: ["{w} حوّل لـ {l}… نجا المرة دي 😏"],
  summary: ["وإنت غايب… {d} مصاريف ({a}) و{p} تحويل. أنا كنت صاحي 😈"], back: ["رجعت… ومانسيتش حاجة 😈"],
};
const L = k => (cfg.mood === "evil" && EVIL[k]) ? EVIL[k] : LINES[k];
const pick = a => a[Math.floor(Math.random() * a.length)];
const fill = (s, v = {}) => s.replace(/\{(\w)\}/g, (_, k) => k === "n" ? cfg.name : (v[k] ?? ""));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* ---------- الرسمة — كلب أصلي بسيط (من قدّام) ---------- */
const SVG = `<svg viewBox="0 0 120 120" aria-hidden="true">
 <ellipse class="sh" cx="60" cy="112" rx="34" ry="5"/>
 <g class="body"><ellipse cx="60" cy="88" rx="30" ry="22" class="fur"/><ellipse cx="60" cy="93" rx="17" ry="13" class="belly"/>
  <g class="spots"><circle cx="40" cy="84" r="5"/><circle cx="80" cy="92" r="4"/><circle cx="70" cy="78" r="3"/></g>
  <ellipse cx="42" cy="106" rx="9" ry="6" class="fur2"/><ellipse cx="78" cy="106" rx="9" ry="6" class="fur2"/>
  <path class="tail t-long" d="M89 84 q16 -6 14 -22" fill="none" stroke-width="7" stroke-linecap="round"/>
  <path class="tail t-curl" d="M89 84 q14 -2 13 -14 q-1 -9 -9 -6 q-5 3 0 7" fill="none" stroke-width="6" stroke-linecap="round"/>
  <path class="tail t-stub" d="M89 87 q4 -1 5 -4" fill="none" stroke-width="7" stroke-linecap="round"/>
  <g class="muscle"><path d="M46 76 q14 8 28 0 M60 78 v10" fill="none" stroke-width="1.6" stroke-linecap="round"/></g></g>
 <g class="head"><g class="horns"><path d="M38 26 q-8 -12 -2 -20 q2 10 10 14z"/><path d="M82 26 q8 -12 2 -20 q-2 10 -10 14z"/></g>
  <path class="ear l e-floppy" d="M30 34 q-14 4 -12 28 q2 12 12 6 q6 -14 6 -30z"/><path class="ear r e-floppy" d="M90 34 q14 4 12 28 q-2 12 -12 6 q-6 -14 -6 -30z"/>
  <g class="e-up"><path class="ear" d="M33 32 Q24 12 30 0 Q46 8 53 22z"/><path class="ein" d="M36 27 Q30 14 33 7 Q42 13 47 22z"/><path class="ear" d="M87 32 Q96 12 90 0 Q74 8 67 22z"/><path class="ein" d="M84 27 Q90 14 87 7 Q78 13 73 22z"/></g>
  <g class="e-crop"><path class="ear" d="M35 30 Q31 18 34 10 Q44 14 50 22z"/><path class="ear" d="M85 30 Q89 18 86 10 Q76 14 70 22z"/></g>
  <ellipse cx="60" cy="46" rx="30" ry="27" class="fur"/><ellipse cx="60" cy="58" rx="17" ry="12" class="belly"/>
  <g class="spots"><circle cx="76" cy="32" r="5"/><circle cx="44" cy="30" r="3"/></g>
  <g class="eyes n"><circle cx="48" cy="44" r="4.2"/><circle cx="72" cy="44" r="4.2"/><circle cx="49.5" cy="42.5" r="1.3" class="gl"/><circle cx="73.5" cy="42.5" r="1.3" class="gl"/></g>
  <g class="eyes h"><path d="M43 45 q5 -6 10 0 M67 45 q5 -6 10 0" fill="none" stroke-width="3" stroke-linecap="round"/></g>
  <g class="eyes s"><circle cx="48" cy="43" r="6.5" class="wh"/><circle cx="72" cy="43" r="6.5" class="wh"/><circle cx="48" cy="44" r="2.6"/><circle cx="72" cy="44" r="2.6"/></g>
  <g class="eyes z"><path d="M43 45 h10 M67 45 h10" stroke-width="3" stroke-linecap="round"/></g>
  <g class="eyes d"><circle cx="48" cy="46" r="3.6"/><circle cx="72" cy="46" r="3.6"/><path d="M42 39 L52 35 M78 39 L68 35" stroke-width="2.6" stroke-linecap="round"/></g>
  <g class="eyes q"><path d="M43 45 h10" stroke-width="3" stroke-linecap="round"/><circle cx="72" cy="44" r="4.2"/><path d="M66 35 q6 -5 12 -1" fill="none" stroke-width="2.6" stroke-linecap="round"/></g>
  <g class="brows-evil"><path d="M41 36 L54 41 M79 36 L66 41" stroke-width="3.2" stroke-linecap="round"/></g>
  <ellipse cx="60" cy="54" rx="5.5" ry="4" class="nose"/>
  <path class="m n" d="M54 61 q6 5 12 0" fill="none" stroke-width="2.4" stroke-linecap="round"/>
  <path class="m h" d="M52 60 q8 10 16 0z" /><ellipse class="m s" cx="60" cy="63" rx="5" ry="6"/>
  <path class="m d" d="M54 64 q6 -5 12 0" fill="none" stroke-width="2.4" stroke-linecap="round"/>
  <path class="m q" d="M54 62 h12" fill="none" stroke-width="2.4" stroke-linecap="round"/>
  <path class="tongue" d="M57 64 q3 8 6 0z"/><path class="fang" d="M63 61 l2 5 l2 -5z"/>
  <g class="fangs"><path d="M53 61 l2 6 l2 -6z M63 61 l2 6 l2 -6z"/></g>
  <g class="snarl"><path d="M49 59 q11 -4 22 0 l-1 6 q-10 5 -20 0z" class="snarl-m"/><path d="M51 59.5 l2 3.5 l2 -3.5 l2 3.5 l2 -3.5 l2 3.5 l2 -3.5 l2 3.5 l2 -3.5 l2 3.5 l2 -3.5z M52 65 l2 -3 l2 3 l2 -3 l2 3 l2 -3 l2 3 l2 -3 l2 3 l2 -3 l2 3z" class="teeth"/><path d="M53 50 q2 -2 4 0 M63 50 q2 -2 4 0" fill="none" stroke-width="1.4" class="wrinkle"/></g>
  <g class="scar s-eye"><path d="M40 32 L57 54"/><path d="M43 34 l-3 3 M46.5 39 l-3 3 M50 44 l-3 3 M53.5 49 l-3 3"/></g>
  <g class="scar s-cheek"><path d="M70 52 L86 60"/><path d="M73 51 l-1.5 4 M77 53 l-1.5 4 M81 55 l-1.5 4"/></g>
  <g class="scar s-patch"><ellipse cx="72" cy="44" rx="8.5" ry="7.5" fill="#111"/><path d="M64 41 L36 28 M80 41 L88 34" stroke="#111" stroke-width="2"/></g>
  <circle cx="40" cy="55" r="4" class="blush"/><circle cx="80" cy="55" r="4" class="blush"/>
  <g class="acc fez"><path d="M46 23 l3 -14 h22 l3 14z" fill="#b91c1c"/><path d="M60 9 q8 2 8 12" fill="none" stroke="#111" stroke-width="1.6"/><circle cx="68" cy="22" r="2" fill="#111"/></g>
  <g class="acc cap"><path d="M34 30 q26 -26 52 0z" fill="#2563eb"/><path d="M30 30 h34 q-4 5 -34 3z" fill="#1d4ed8"/><circle cx="60" cy="10" r="2.5" fill="#1d4ed8"/></g>
  <g class="acc crown"><path d="M42 22 l3 -14 l8 8 l7 -12 l7 12 l8 -8 l3 14z" fill="#fbbf24" stroke="#b45309" stroke-width="1.5"/><circle cx="60" cy="16" r="2" fill="#dc2626"/></g>
  <g class="acc santa"><path d="M34 27 q26 -32 52 -2z" fill="#dc2626"/><path d="M82 20 q12 -6 14 8" stroke="#dc2626" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="96" cy="30" r="4.5" fill="#fff"/><rect x="32" y="22" width="56" height="8" rx="4" fill="#fff"/></g>
  <g class="acc party"><path d="M49 22 l11 -24 l11 24z" fill="#8b5cf6"/><path d="M52 15 l14 -5 M56 7 l8 -3" stroke="#fde047" stroke-width="2.5"/><circle cx="60" cy="-2" r="3.5" fill="#fde047"/></g>
  <g class="acc shades"><rect x="38" y="37" width="19" height="12" rx="5" fill="#111"/><rect x="63" y="37" width="19" height="12" rx="5" fill="#111"/><path d="M57 41 h6 M38 41 l-7 -3 M82 41 l7 -3" stroke="#111" stroke-width="2.4"/><path d="M42 40 h6 M67 40 h6" stroke="#fff" stroke-width="1.3" opacity=".55"/></g>
  <g class="acc glasses"><circle cx="48" cy="44" r="8" fill="rgba(255,255,255,.25)" stroke="#111" stroke-width="2.4"/><circle cx="72" cy="44" r="8" fill="rgba(255,255,255,.25)" stroke="#111" stroke-width="2.4"/><path d="M56 44 h8 M40 42 l-8 -3 M80 42 l8 -3" stroke="#111" stroke-width="2.4"/></g></g>
 <path d="M38 70 q22 10 44 0" class="collar" fill="none" stroke-width="5" stroke-linecap="round"/>
 <g class="chain"><circle cx="42" cy="72" r="2.6"/><circle cx="48" cy="74.6" r="2.6"/><circle cx="54" cy="76" r="2.6"/><circle cx="66" cy="76" r="2.6"/><circle cx="72" cy="74.6" r="2.6"/><circle cx="78" cy="72" r="2.6"/></g>
 <g class="spikes"><path d="M42 72 l2 -6 l3 6z M52 75 l2 -6 l3 6z M63 75 l2 -6 l3 6z M73 72 l2 -6 l3 6z"/></g>
 <circle cx="60" cy="77" r="6" class="coin"/><text x="60" y="80" class="coin-t">ج</text>
 <g class="acc scarf"><path d="M36 68 q24 14 48 0 l2 7 q-26 14 -52 0z" fill="#dc2626"/><path d="M70 76 l6 16 l7 -3 l-6 -15z" fill="#b91c1c"/><path d="M40 72 l-1 5 M50 76 v5 M60 78 v5" stroke="#fff" stroke-width="1.5"/></g>
 <g class="acc lantern"><path d="M100 64 v-5" stroke="#92400e" stroke-width="1.6"/><path d="M94 64 h12 l-2 16 h-8z" fill="#f59e0b" stroke="#92400e" stroke-width="1.2"/><rect x="97" y="67" width="6" height="10" rx="1" fill="#fde68a"/><path d="M96 80 h8 l-4 5z" fill="#92400e"/><path d="M94 64 l6 -4 l6 4" fill="#b45309"/></g>
 <g class="acc bow"><path d="M60 73 l-12 -7 v14z M60 73 l12 -7 v14z" fill="#7c3aed"/><circle cx="60" cy="73" r="3" fill="#5b21b6"/></g>
 <g class="zz"><text x="92" y="22">z</text><text x="100" y="12">z</text></g>
 <text class="held" x="60" y="70">🦴</text>
</svg>`;

/* رسمة جانبية للجري */
const RUN_DOG = `<svg viewBox="0 0 120 80" class="rd" aria-hidden="true">
 <g class="lg b1"><rect x="80" y="44" width="8" height="26" rx="4" class="fur"/></g><g class="lg f1"><rect x="40" y="44" width="8" height="26" rx="4" class="fur"/></g>
 <path class="tl t-long" d="M90 36 q16 -4 18 -20" fill="none" stroke-width="7" stroke-linecap="round"/>
 <path class="tl t-curl" d="M90 36 q14 -2 12 -14 q-2 -7 -8 -3" fill="none" stroke-width="6" stroke-linecap="round"/>
 <path class="tl t-stub" d="M90 36 q6 -2 7 -8" fill="none" stroke-width="7" stroke-linecap="round"/>
 <ellipse cx="62" cy="42" rx="31" ry="16" class="fur"/><ellipse cx="60" cy="49" rx="20" ry="7" class="belly"/>
 <g class="spots"><circle cx="72" cy="36" r="5"/><circle cx="52" cy="40" r="3"/></g>
 <g class="lg b2"><rect x="72" y="46" width="8" height="25" rx="4" class="fur2"/></g><g class="lg f2"><rect x="48" y="46" width="8" height="25" rx="4" class="fur2"/></g>
 <path d="M38 30 q4 12 2 22" class="collar" fill="none" stroke-width="5" stroke-linecap="round"/><circle cx="40" cy="54" r="4.5" class="coin"/>
 <path class="horn1" d="M34 12 q-2 -12 6 -14 q-4 8 2 14z"/>
 <circle cx="30" cy="26" r="16" class="fur"/><ellipse cx="16" cy="32" rx="10" ry="7.5" class="belly"/><circle cx="8" cy="29" r="3.8" class="nose"/>
 <circle cx="25" cy="21" r="3" class="eye"/><path d="M20 15 l9 2" stroke-width="2.4" stroke-linecap="round" class="brow"/>
 <path d="M11 37 q4 12 8 1z" class="tongue2"/><path class="ear e-floppy" d="M34 12 q12 2 10 24 q-6 4 -9 -2 q-4 -10 -1 -22z"/><path class="ear e-up" d="M32 14 L40 -8 L44 16z"/><path class="ear e-crop" d="M33 14 L38 2 L43 15z"/>
 <path class="r-scar" d="M20 14 L30 30 M22 19 l-3 2 M26 25 l-3 2" stroke-width="1.6"/><ellipse class="r-patch" cx="25" cy="21" rx="5.5" ry="5" fill="#111"/>
 <text class="r-sweat" x="40" y="4">💦</text><text class="r-dust" x="96" y="78">💨</text><path class="r-tongue" d="M12 37 q2 16 9 3z"/></svg>`;
const RUNNER = `<svg viewBox="0 0 70 100" class="rp" aria-hidden="true">
 <g class="pl b1"><path d="M34 62 l0 30" stroke-width="8" stroke-linecap="round"/></g><g class="pa b1"><path d="M34 36 l0 20" stroke-width="6" stroke-linecap="round"/></g>
 <rect x="24" y="30" width="22" height="36" rx="10" class="shirt"/>
 <g class="pl f1"><path d="M36 62 l0 30" stroke-width="8" stroke-linecap="round"/></g>
 <circle cx="34" cy="18" r="12" class="skin"/><path d="M22 14 q12 -14 26 -2 l-2 4 h-24z" class="hair"/><circle cx="28" cy="18" r="2"/><path d="M25 25 q3 -3 6 0" fill="none" stroke-width="2"/>
 <text x="44" y="14" class="sw">💦</text>
 <g class="pa f1"><path d="M36 36 l0 20" stroke-width="6" stroke-linecap="round"/><text x="42" y="66" class="bag">💰</text></g></svg>`;
const SHIRTS = ["#2563eb", "#16a34a", "#ea580c"];

const CSS = `
[data-dogc]{--fur:#c98b4f;--fur2:#b07339;--ear:#7a4a24;--belly:#fbe9d3;--eye:#2b1a10}
[data-dogc=golden]{--fur:#f2b84b;--fur2:#d99a2b;--ear:#a8641c;--belly:#fff3d6}
[data-dogc=white],[data-dogc=spot]{--fur:#f1efec;--fur2:#dedad4;--ear:#cfc8bf;--belly:#ffffff}
[data-dogc=spot]{--ear:#2b2b2b}
[data-dogc=gray]{--fur:#9ca3af;--fur2:#6b7280;--ear:#4b5563;--belly:#e5e7eb}
[data-dogc=black]{--fur:#3f3f46;--fur2:#27272a;--ear:#18181b;--belly:#a1a1aa}
[data-evil]{--eye:#dc2626}
#dog{position:fixed;z-index:30;right:max(14px,env(safe-area-inset-right,0px));bottom:calc(var(--tab,0px) + 14px + env(safe-area-inset-bottom,0px));width:78px;height:78px;cursor:pointer;-webkit-tap-highlight-color:transparent;user-select:none}
@media (min-width:901px){#dog{right:auto;left:24px;bottom:22px;width:92px;height:92px}}
.dogv svg{width:100%;height:100%;overflow:visible;filter:drop-shadow(0 6px 10px rgba(0,0,0,.18));transition:transform .4s}
.dogv[data-lv="0"] svg{transform:scale(.8) translateY(10%)}.dogv[data-lv="1"] svg{transform:scale(.9) translateY(5%)}.dogv[data-lv="3"] svg,.dogv[data-lv="4"] svg{transform:scale(1.08)}
.dogv .fur{fill:var(--fur)}.dogv .fur2{fill:var(--fur2)}.dogv .belly{fill:var(--belly)}.dogv .ear{fill:var(--ear)}.dogv .spots,.dogv .horns,.dogv .spikes,.dogv .brows-evil,.dogv .fang,.dogv .acc,.dogv .held{display:none}
.dogv .spots{fill:#2b2b2b}[data-dogc=spot] .spots{display:inline}
.dogv .eyes,.dogv .m{display:none}.dogv .eyes *{fill:var(--eye);stroke:#2b1a10}.dogv .gl{fill:#fff!important;stroke:none!important}.dogv .wh{fill:#fff!important;stroke:#2b1a10!important;stroke-width:1.5}
.dogv .m{fill:#5b2a1a;stroke:#2b1a10}.dogv .nose{fill:#2b1a10}.dogv .tongue{fill:#ef6f7b;display:none}.dogv .blush{fill:#f59e9e;opacity:.45}
.dogv .collar{stroke:#dc2626}.dogv .coin{fill:#fbbf24;stroke:#b45309;stroke-width:1.5}.dogv .coin-t{font:bold 8px sans-serif;fill:#92400e;text-anchor:middle}
.dogv .sh{fill:rgba(0,0,0,.12)}.dogv .zz{display:none;font:bold 13px sans-serif;fill:var(--muted,#64748b)}
.dogv .held{font-size:16px;text-anchor:middle}.dogv.holding .held{display:inline}
.dogv[data-face=n] .eyes.n,.dogv[data-face=n] .m.n{display:inline}
.dogv[data-face=h] .eyes.h,.dogv[data-face=h] .m.h,.dogv[data-face=h] .tongue{display:inline}
.dogv[data-face=s] .eyes.s,.dogv[data-face=s] .m.s{display:inline}
.dogv[data-face=z] .eyes.z,.dogv[data-face=z] .m.n,.dogv[data-face=z] .zz{display:inline}
.dogv[data-face=d] .eyes.d,.dogv[data-face=d] .m.d{display:inline}
.dogv[data-face=q] .eyes.q,.dogv[data-face=q] .m.q{display:inline}
.dogv[data-evil] .horns{display:inline;fill:#7f1d1d}.dogv[data-evil] .spikes{display:inline;fill:#d4d4d8;stroke:#52525b;stroke-width:.8}.dogv[data-evil] .collar{stroke:#18181b}
.dogv[data-evil] .fang{display:inline;fill:#fff;stroke:#2b1a10;stroke-width:.6}.dogv[data-evil] .blush{display:none}
.dogv[data-evil][data-face=n] .brows-evil,.dogv[data-evil][data-face=h] .brows-evil{display:inline}.dogv[data-evil] .brows-evil *{stroke:#2b1a10}
.dogv[data-evil] .eyes.n circle:not(.gl){filter:drop-shadow(0 0 2px #ef4444)}
.dogv[data-acc=santa] .acc.santa,.dogv[data-acc=party] .acc.party,.dogv[data-acc=shades] .acc.shades,.dogv[data-acc=lantern] .acc.lantern,.dogv[data-acc=fez] .acc.fez,.dogv[data-acc=cap] .acc.cap,.dogv[data-acc=crown] .acc.crown,.dogv[data-acc=glasses] .acc.glasses,.dogv[data-acc=scarf] .acc.scarf,.dogv[data-acc=bow] .acc.bow{display:inline}
.dogv[data-acc=scarf] .coin,.dogv[data-acc=scarf] .coin-t,.dogv[data-acc=bow] .coin,.dogv[data-acc=bow] .coin-t{display:none}
.dogv .body{transform-origin:60px 100px;transition:transform .5s}
.dogv[data-size=fat] .body{transform:scaleX(1.22)}.dogv[data-size=thin] .body{transform:scaleX(.8)}
.dogv .tail{stroke:var(--fur2);transform-origin:89px 84px;animation:dogWag 1.6s ease-in-out infinite}
.dogv[data-face=h] .tail,#dog.wag .tail{animation-duration:.25s}.dogv[data-face=z] .tail,.dogv[data-face=d] .tail{animation:none}
.dogv .head{transform-origin:60px 70px;animation:dogBreath 3.2s ease-in-out infinite}
.dogv[data-face=z] .zz text{animation:dogZ 2.4s ease-in-out infinite}.dogv[data-face=z] .zz text+text{animation-delay:1.2s}
#dog.jump{animation:dogJump .5s ease}#dog.shake{animation:dogShake .45s ease}
.dogv .ear.l{transform-origin:30px 34px;animation:dogEar 3.2s ease-in-out infinite}.dogv .ear.r{transform-origin:90px 34px;animation:dogEar 3.2s ease-in-out infinite reverse}
@keyframes dogWag{0%,100%{transform:rotate(-12deg)}50%{transform:rotate(16deg)}}
@keyframes dogBreath{0%,100%{transform:translateY(0)}50%{transform:translateY(1.5px)}}
@keyframes dogEar{0%,100%{transform:rotate(0)}50%{transform:rotate(4deg)}}
@keyframes dogZ{0%{opacity:0;transform:translateY(6px)}40%{opacity:1}100%{opacity:0;transform:translateY(-10px)}}
@keyframes dogJump{0%,100%{transform:translateY(0)}40%{transform:translateY(-22px) rotate(-6deg)}}
@keyframes dogShake{0%,100%{transform:none}20%{transform:translateX(-5px) rotate(-4deg)}40%{transform:translateX(5px) rotate(4deg)}60%{transform:translateX(-4px)}80%{transform:translateX(3px)}}
#dogLv{position:absolute;top:-4px;left:-4px;min-width:20px;height:20px;border-radius:10px;background:#fbbf24;color:#78350f;font:700 11px/20px sans-serif;text-align:center;padding:0 5px;box-shadow:0 2px 6px rgba(0,0,0,.2);pointer-events:none}
#dogBone{position:fixed;z-index:30;right:calc(max(14px,env(safe-area-inset-right,0px)) + 62px);bottom:calc(var(--tab,0px) + 10px + env(safe-area-inset-bottom,0px));width:44px;height:44px;border:0;background:none;font-size:22px;cursor:pointer;padding:0;transition:transform .2s}
#dogBone:hover{transform:rotate(-20deg) scale(1.15)}
@media (min-width:901px){#dogBone{right:auto;left:108px;bottom:18px}}
#dogSay{position:fixed;z-index:31;max-width:min(240px,calc(100vw - 120px));background:var(--surface,#fff);color:var(--ink,#0f172a);border:1px solid var(--line,#e2e8f0);border-radius:16px;padding:9px 13px;font-size:.88rem;line-height:1.55;box-shadow:0 10px 24px -10px rgba(0,0,0,.3);right:calc(max(14px,env(safe-area-inset-right,0px)) + 84px);bottom:calc(var(--tab,0px) + 52px + env(safe-area-inset-bottom,0px));opacity:0;transform:translateY(6px) scale(.96);transition:opacity .2s,transform .2s;pointer-events:none}
#dogSay.on{opacity:1;transform:none}#dogSay.up{left:auto;bottom:calc(var(--tab,0px) + 120px + env(safe-area-inset-bottom,0px));right:50%;transform:translateX(50%)}#dogSay.up:not(.on){transform:translate(50%,6px)}#dogSay b{color:var(--accent,#0d6f69)}
@media (min-width:901px){#dogSay{right:auto;left:126px;bottom:64px}}
.dog-coin,.dog-fly{position:fixed;z-index:29;pointer-events:none}
.dog-coin{top:-30px;font-size:24px;animation:dogFall linear forwards}
@keyframes dogFall{to{transform:translateY(calc(100vh + 60px)) rotate(540deg)}}
.dog-fly{font-size:26px;transition:left .8s cubic-bezier(.3,.7,.4,1),bottom .8s cubic-bezier(.2,1.6,.5,1),transform .8s}
.dog-chase{position:fixed;z-index:29;left:0;right:0;bottom:calc(var(--tab,0px) + 6px + env(safe-area-inset-bottom,0px));height:96px;pointer-events:none;overflow:hidden}
.ch-row{position:absolute;bottom:0;left:0;display:flex;align-items:flex-end;direction:ltr;animation:chRun var(--dur,4.2s) linear forwards}
@keyframes chRun{from{transform:translateX(100vw)}to{transform:translateX(calc(-100% - 40px))}}
.ch-gap{width:38px;animation:chGap 1.1s ease-in-out infinite}.ch-sp{width:14px}@keyframes chGap{50%{width:12px}}
.ch-p{position:relative;width:62px;height:90px;animation:chBob .3s ease-in-out infinite}.ch-d{width:116px;height:78px;animation:chBob .22s ease-in-out infinite}
@keyframes chBob{50%{transform:translateY(-6px)}}
.ch-n{position:absolute;top:-20px;left:50%;transform:translateX(-50%);background:#dc2626;color:#fff;font:600 12px "Readex Pro",sans-serif;padding:1px 8px;border-radius:9px;white-space:nowrap}
.dog-chase svg{width:100%;height:100%;overflow:visible}
.rd .fur{fill:var(--fur)}.rd .fur2{fill:var(--fur2)}.rd .belly{fill:var(--belly)}.rd .ear{fill:var(--ear)}.rd .nose{fill:#2b1a10}.rd .eye{fill:var(--eye)}.rd .brow{stroke:#2b1a10}.rd .spots,.rd .horn1{display:none}
[data-dogc=spot] .rd .spots{display:inline;fill:#2b2b2b}[data-evil] .rd .horn1{display:inline;fill:#7f1d1d}
.rd .tl{stroke:var(--fur2);transform-origin:90px 36px;animation:dogWag .2s ease-in-out infinite}.rd .collar{stroke:#dc2626}[data-evil] .rd .collar{stroke:#18181b}.rd .coin{fill:#fbbf24;stroke:#b45309;stroke-width:1.2}.rd .tongue2{fill:#ef6f7b}
.rd .lg{animation:legA .22s ease-in-out infinite alternate}.rd .lg.f1{transform-origin:44px 44px}.rd .lg.f2{transform-origin:52px 46px;animation-name:legB}.rd .lg.b1{transform-origin:84px 44px;animation-name:legB}.rd .lg.b2{transform-origin:76px 46px}
@keyframes legA{from{transform:rotate(38deg)}to{transform:rotate(-38deg)}}@keyframes legB{from{transform:rotate(-38deg)}to{transform:rotate(38deg)}}
.rp .skin{fill:#f1c27d}.rp .hair{fill:#3b2414}.rp circle:not(.skin){fill:#2b1a10}.rp path{stroke:#1e293b}.rp .pl path{stroke:#334155}.rp .pa path{stroke:#f1c27d}
.rp .pl{animation:legA .3s ease-in-out infinite alternate}.rp .pl.f1{animation-name:legB}.rp .pl.b1,.rp .pl.f1{transform-origin:35px 62px}
.rp .pa{animation:legB .3s ease-in-out infinite alternate}.rp .pa.f1{animation-name:legA}.rp .pa{transform-origin:35px 36px}
.rp .sw{font-size:12px;animation:dogZ .6s linear infinite}.rp .bag{font-size:17px}
.dog-prev{width:88px;height:88px;margin-inline:auto}
.dog-sw{width:34px;height:34px;min-height:34px;border-radius:50%;border:2px solid var(--line,#e2e8f0);padding:0;cursor:pointer}.dog-sw.on{outline:3px solid var(--accent,#0d6f69);outline-offset:2px}
.dogv .t-curl,.dogv .t-stub,.dogv .e-up,.dogv .e-crop,.dogv .fangs,.dogv .snarl,.dogv .scar,.dogv .chain,.dogv .muscle{display:none}
.dogv[data-tail=curl] .t-long,.dogv[data-tail=stub] .t-long{display:none}.dogv[data-tail=curl] .t-curl,.dogv[data-tail=stub] .t-stub{display:inline}
.dogv .t-curl{transform-origin:89px 84px}.dogv .t-stub{transform-origin:88px 86px}
.dogv[data-ears=up] .e-floppy,.dogv[data-ears=crop] .e-floppy{display:none}.dogv[data-ears=up] .e-up,.dogv[data-ears=crop] .e-crop{display:inline}
.dogv .e-up *,.dogv .e-crop *{animation:none!important}.dogv .ein{fill:#e9a99a;opacity:.7}
.dogv[data-teeth=fangs] .fangs{display:inline;fill:#fff;stroke:#2b1a10;stroke-width:.6}
.dogv[data-teeth=snarl][data-face=n] .snarl,.dogv[data-teeth=snarl][data-face=d] .snarl,.dogv[data-teeth=snarl][data-face=q] .snarl{display:inline}
.dogv[data-teeth=snarl][data-face=n] .m.n,.dogv[data-teeth=snarl][data-face=d] .m.d,.dogv[data-teeth=snarl][data-face=q] .m.q,.dogv[data-teeth=snarl] .fang{display:none!important}
.dogv .snarl-m{fill:#5b1a1a;stroke:#2b1a10;stroke-width:.8}.dogv .teeth{fill:#fff;stroke:#a8a29e;stroke-width:.4}.dogv .wrinkle{stroke:#2b1a10}
.dogv .scar path{fill:none;stroke:#7f1d1d;stroke-width:1.8;stroke-linecap:round}
.dogv[data-scar=eye] .s-eye,.dogv[data-scar=cheek] .s-cheek,.dogv[data-scar=patch] .s-patch{display:inline}
.dogv[data-collar=spikes] .spikes{display:inline;fill:#d4d4d8;stroke:#52525b;stroke-width:.8}.dogv[data-collar=spikes] .collar{stroke:#18181b}
.dogv[data-collar=chain] .chain{display:inline;fill:none;stroke:#eab308;stroke-width:1.8}.dogv[data-collar=chain] .collar{stroke:transparent}
.dogv[data-build=strong] .muscle{display:inline;stroke:var(--fur2)}
.dogv[data-build=strong]{--bs:1.16}.dogv[data-size=fat]{--sz:1.22}.dogv[data-size=thin]{--sz:.8}
.dogv .body{transform:scale(calc(var(--sz,1)*var(--bs,1)),var(--bs,1))!important}
.rd .t-curl,.rd .t-stub,.rd .e-up,.rd .e-crop,.rd .r-scar,.rd .r-patch,.rd .r-sweat,.rd .r-dust,.rd .r-tongue{display:none}
[data-tail=curl] .rd .t-long,[data-tail=stub] .rd .t-long{display:none}[data-tail=curl] .rd .t-curl,[data-tail=stub] .rd .t-stub{display:inline}
[data-ears=up] .rd .e-floppy,[data-ears=crop] .rd .e-floppy{display:none}[data-ears=up] .rd .e-up,[data-ears=crop] .rd .e-crop{display:inline}
[data-scar=eye] .rd .r-scar,[data-scar=cheek] .rd .r-scar{display:inline;stroke:#7f1d1d;fill:none}[data-scar=patch] .rd .r-patch{display:inline}
[data-run=tired] .rd .r-sweat,[data-run=tired] .rd .r-tongue{display:inline}.rd .r-sweat{font-size:13px;animation:dogZ .5s linear infinite}.rd .r-tongue{fill:#ef6f7b}
[data-run=tired] .rd .tongue2{display:none}[data-run=tired] .ch-gap{animation:chTired var(--dur,4.2s) ease-in forwards}[data-run=tired] .ch-d{animation-duration:.45s}
[data-run=tired] .rd .lg{animation-duration:.4s}
@keyframes chTired{0%{width:30px}55%{width:60px}70%{width:150px}80%{width:150px}100%{width:110px}}
[data-run=beast] .rd .r-dust{display:inline;font-size:20px;animation:dogDust .25s linear infinite}[data-run=beast] .ch-gap{animation:chBeast var(--dur,4.2s) ease-out forwards}
[data-run=beast] .rd .lg{animation-duration:.14s}[data-run=beast] .ch-d{animation-duration:.14s}[data-run=beast] .rd .eye{filter:drop-shadow(0 0 3px #ef4444)}
@keyframes chBeast{from{width:60px}to{width:2px}}@keyframes dogDust{from{opacity:1;transform:translateX(0)}to{opacity:0;transform:translateX(14px)}}
#dog{touch-action:none}#dog.dragging{transition:none!important;cursor:grabbing;scale:1.12}
#dogPaw{position:fixed;z-index:30;right:0;bottom:calc(var(--tab,0px) + 96px + env(safe-area-inset-bottom,0px));width:38px;height:46px;border:1px solid var(--line,#e2e8f0);border-right:0;border-radius:14px 0 0 14px;background:var(--surface,#fff);font-size:20px;cursor:pointer;opacity:.85;box-shadow:0 4px 12px -6px rgba(0,0,0,.3);padding:0}
.dog-kb #dog,.dog-kb #dogBone,.dog-kb #dogSay,.dog-kb #dogPaw{display:none!important}
@media (prefers-reduced-motion:reduce){.dogv *,#dog{animation:none!important}.dog-coin,.dog-chase,.dog-fly{display:none}}`;

let paw, el, say, bone, sayT, chatT, base = { face: "n", size: "" }, getStats = () => ({}), busy = false;

function look(node) { node.dataset.dogc = cfg.color; if (cfg.mood === "evil") node.dataset.evil = "1"; else delete node.dataset.evil;
  ["tail", "ears", "scar", "teeth", "collar", "build", "run"].forEach(k => { node.dataset[k] = cfg[k]; }); node.dataset.acc = curAcc(); }
function ensureCss() { if (!document.getElementById("dogCss")) { const st = document.createElement("style"); st.id = "dogCss"; st.textContent = CSS; document.head.appendChild(st); } }
function ensure() {
  ensureCss(); if (el) return;
  el = document.createElement("div"); el.id = "dog"; el.className = "dogv"; el.setAttribute("role", "button"); el.setAttribute("aria-label", "كلب السكن"); el.innerHTML = SVG + `<span id="dogLv" hidden></span>`;
  say = document.createElement("div"); say.id = "dogSay"; say.setAttribute("aria-live", "polite");
  document.body.append(el, say);
  el.addEventListener("click", onClick); bindDrag(); applyPos();
}
/* ---------- السحب والإخفاء ---------- */
const POS = "sakan-dog-pos", HID = "sakan-dog-hidden";
const getPos = () => { try { return JSON.parse(localStorage.getItem(POS) || "null"); } catch (_) { return null; } };
const isHidden = () => { try { return localStorage.getItem(HID) === "1"; } catch (_) { return false; } };
function applyPos() {
  if (!el) return; const p = getPos();
  if (!p) { el.style.left = el.style.right = el.style.top = el.style.bottom = ""; }
  else { const w = el.offsetWidth || 78, y = Math.max(60, Math.min(innerHeight - w - 70, p.y * innerHeight)); el.style.top = y + "px"; el.style.bottom = "auto";
    if (p.side === "l") { el.style.left = "8px"; el.style.right = "auto"; } else { el.style.right = "8px"; el.style.left = "auto"; } }
  placeBone();
}
function placeBone() {
  if (!bone || !el) return; const p = getPos();
  if (!p) { bone.style.left = bone.style.right = bone.style.top = bone.style.bottom = ""; return; }
  const r = el.getBoundingClientRect(); bone.style.top = (r.bottom - 44) + "px"; bone.style.bottom = "auto";
  if (p.side === "l") { bone.style.left = (r.right + 2) + "px"; bone.style.right = "auto"; } else { bone.style.right = (innerWidth - r.left + 2) + "px"; bone.style.left = "auto"; }
}
function placeSay() {
  if (!say || !el) return; const p = getPos();
  if (!p || say.classList.contains("up")) { say.style.left = say.style.right = say.style.top = say.style.bottom = ""; return; }
  const r = el.getBoundingClientRect(); say.style.bottom = (innerHeight - r.top + 6) + "px"; say.style.top = "auto";
  if (p.side === "l") { say.style.left = "10px"; say.style.right = "auto"; } else { say.style.right = "10px"; say.style.left = "auto"; }
}
let drag = null, suppress = false, lpT, bound = false;
function bindDrag() {
  el.addEventListener("pointerdown", e => { if (busy) return; drag = { x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
    clearTimeout(lpT); lpT = setTimeout(() => { if (drag && !drag.moved) { drag = null; suppress = true; hide(); } }, 650); });
  if (bound) return; bound = true;
  addEventListener("pointermove", e => {
    if (!drag || !el || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 8) return;
    if (!drag.moved) { drag.moved = true; clearTimeout(lpT); el.classList.add("dragging"); say.classList.remove("on"); if (bone) bone.style.visibility = "hidden"; }
    const w = el.offsetWidth; el.style.left = (e.clientX - w / 2) + "px"; el.style.top = (e.clientY - w / 2) + "px"; el.style.right = "auto"; el.style.bottom = "auto";
  });
  const end = () => { clearTimeout(lpT); if (!drag || !el) return; const m = drag.moved; drag = null; if (!m) return; suppress = true;
    el.classList.remove("dragging"); const r = el.getBoundingClientRect(), side = (r.left + r.width / 2) < innerWidth / 2 ? "l" : "r";
    try { localStorage.setItem(POS, JSON.stringify({ side, y: r.top / innerHeight })); } catch (_) {}
    applyPos(); if (bone) bone.style.visibility = ""; anim("jump"); setTimeout(() => { suppress = false; }, 50); };
  addEventListener("pointerup", end); addEventListener("pointercancel", end); addEventListener("resize", applyPos);
  addEventListener("focusin", e => { if (e.target.matches?.("input:not([type=checkbox]):not([type=radio]):not([type=button]),textarea,select")) document.body.classList.add("dog-kb"); });
  addEventListener("focusout", () => setTimeout(() => { if (!document.activeElement?.matches?.("input,textarea,select")) document.body.classList.remove("dog-kb"); }, 60));
}
function hide() { try { localStorage.setItem(HID, "1"); } catch (_) {} syncHidden(); }
function unhide() { try { localStorage.removeItem(HID); } catch (_) {} syncHidden(); }
function syncHidden() {
  if (!el) return; const h = isHidden(); el.hidden = h; if (bone) bone.hidden = h;
  if (h) { say.classList.remove("on");
    if (!paw) { paw = document.createElement("button"); paw.id = "dogPaw"; paw.type = "button"; paw.textContent = "🐾"; paw.setAttribute("aria-label", "رجّع الكلب");
      paw.onclick = () => { unhide(); anim("jump"); speak(pick(L("back")), {}, "h", 3000); }; document.body.appendChild(paw); } }
  else if (paw) { paw.remove(); paw = null; }
}
function remove() { [el, say, bone, paw].forEach(x => x?.remove()); el = say = bone = paw = null; clearInterval(chatT); chatT = null; }
function face(f) { if (el) el.dataset.face = f; }
function anim(c) { if (!el) return; el.classList.remove(c); void el.offsetWidth; el.classList.add(c); setTimeout(() => el?.classList.remove(c), 600); }
function speak(line, v, f, ms = 4200) {
  if (!el || el.hidden) return; clearTimeout(sayT); placeSay();
  say.innerHTML = `<b>${esc(cfg.name)}:</b> ${esc(fill(line, v))}`; say.classList.add("on"); if (f) face(f);
  sayT = setTimeout(() => { say?.classList.remove("on"); face(base.face); }, ms);
}

/* الصوت: نباح وزمجرة حقيقيين (sounds/ — المصادر في sounds/CREDITS.txt) */
const SND = {}; let lastGrowl = 0;
function snd(n) { if (!SND[n]) { const a = new Audio(new URL(`sounds/${n}.mp3`, import.meta.url).href); a.preload = "auto"; SND[n] = a; } return SND[n]; }
function play(n, rate = 1, vol = .8) { try { const a = snd(n).cloneNode(); a.volume = vol; a.playbackRate = rate; a.preservesPitch = false; a.play().catch(() => {}); } catch (_) {} }
function woof() {
  if (!cfg.sound) return;
  if (cfg.mood === "evil") { if (Date.now() - lastGrowl > 2500) { lastGrowl = Date.now(); play("growl", 1, .9); } else play("bark", .72, .9); }
  else play("bark", .95 + Math.random() * .15);
}
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function coins(n = 14) {
  if (calm()) return;
  for (let i = 0; i < n; i++) { const c = document.createElement("div"); c.className = "dog-coin"; c.textContent = Math.random() < .7 ? "🪙" : "💵";
    c.style.left = Math.random() * 100 + "vw"; c.style.animationDuration = 1.4 + Math.random() * 1.4 + "s"; c.style.animationDelay = Math.random() * .6 + "s";
    document.body.appendChild(c); setTimeout(() => c.remove(), 3600); }
}

/* ---------- الحالة العامة (من getStats() اللي التطبيق بيبعتها) ---------- */
function stats() { return getStats() || {}; }
function mood() {
  const s = stats(), h = new Date().getHours(); let f = "n", size = "", line = null;
  if (cfg.clock && h >= 1 && h < 6) { f = "z"; line = [pick(L("night")), { h }]; }
  else if (s.idleDays >= 3) { f = "z"; line = [pick(L("sleep")), { d: s.idleDays }]; }
  else if (cfg.feed && s.lastPayDays != null && s.lastPayDays >= 7) { f = "d"; size = "thin"; line = [pick(L("hungry")), { d: s.lastPayDays }]; }
  else if (s.openDebt < 50) { f = "h"; size = "fat"; line = [pick(L("happy")), {}]; }
  else if (s.openDebt >= s.sadAt) { f = "d"; size = "thin"; line = [pick(L("sad")), { a: s.fmt?.(s.openDebt) || s.openDebt }]; }
  base = { face: f, size };
  if (el) { el.dataset.size = size; if (!say.classList.contains("on")) face(f); }
  return line;
}
function syncLevel(announce) {
  if (!el) return; const lb = el.querySelector("#dogLv");
  if (!cfg.level) { delete el.dataset.lv; lb.hidden = true; return; }
  const { lv, title } = levelOf(stats().bones || 0); el.dataset.lv = lv; lb.hidden = false; lb.textContent = "⭐" + (lv + 1);
  let prev = null; try { prev = localStorage.getItem("sakan-dog-lvseen"); } catch (_) {}
  try { localStorage.setItem("sakan-dog-lvseen", lv); } catch (_) {}
  if (announce && prev != null && lv > +prev) setTimeout(() => { coins(10); anim("jump"); woof(); speak(pick(L("levelUp")), { l: title }, "h", 5000); }, 2200);
}
function syncBone() {
  if (cfg.game && !bone) { bone = document.createElement("button"); bone.id = "dogBone"; bone.type = "button"; bone.textContent = "🦴"; bone.setAttribute("aria-label", "ارمي العضمة للكلب"); bone.addEventListener("click", fetchBone); document.body.appendChild(bone); }
  else if (!cfg.game && bone) { bone.remove(); bone = null; }
  placeBone();
}

/* ---------- لعبة العضمة ---------- */
function fetchBone() {
  if (!el || busy) return; busy = true; bone.style.visibility = "hidden";
  const r = el.getBoundingClientRect(), vw = innerWidth, x = vw * (.12 + Math.random() * .5);
  const fly = document.createElement("div"); fly.className = "dog-fly"; fly.textContent = "🦴";
  fly.style.left = (r.left - 30) + "px"; fly.style.bottom = (innerHeight - r.bottom + 10) + "px"; document.body.appendChild(fly);
  requestAnimationFrame(() => requestAnimationFrame(() => { fly.style.left = x + "px"; fly.style.transform = "rotate(720deg)"; }));
  woof();
  setTimeout(() => {
    const dx = x - r.left - r.width / 2 + 14; el.style.transition = "transform .7s ease-in"; el.style.transform = `translateX(${dx}px)`; face("h"); el.classList.add("wag");
    setTimeout(() => { fly.remove(); el.classList.add("holding"); el.style.transition = "transform .8s ease-out"; el.style.transform = "";
      setTimeout(() => { el.classList.remove("holding", "wag"); el.style.transition = ""; anim("jump"); speak(pick(L("fetch")), {}, "h", 3200); if (bone) bone.style.visibility = ""; busy = false; }, 820);
    }, 720);
  }, 850);
}

/* ---------- المطاردة ---------- */
export function chase(list) {
  if (typeof list === "string") list = [{ name: list, amountText: arguments[1], isMe: arguments[2] }];
  if (!cfg.on || busy || calm() || !list?.length) return false;
  ensure(); busy = true; el.style.visibility = "hidden"; if (bone) bone.style.visibility = "hidden";
  const w = document.createElement("div"); w.className = "dog-chase"; look(w);
  const runners = list.slice(0, 3).map((p, i) => `<div class="ch-p"><span class="ch-n">${esc(p.isMe ? "إنت" : p.name)}</span>${RUNNER.replace('class="rp"', `class="rp" style="--sh:${SHIRTS[i]}"`).replace('class="shirt"', `class="shirt" fill="${SHIRTS[i]}"`)}</div>`).join('<div class="ch-sp"></div>');
  const dur = (4.2 + (list.length - 1) * .7) * (cfg.run === "beast" ? .75 : cfg.run === "tired" ? 1.25 : 1);
  w.innerHTML = `<div class="ch-row" style="--dur:${dur}s">${runners}<div class="ch-gap"></div><div class="ch-d">${RUN_DOG}</div></div>`;
  document.body.appendChild(w); say.classList.add("up"); woof(); setTimeout(woof, 900); setTimeout(woof, 1900);
  const one = list.length === 1 ? list[0] : null, nm = list.slice(0, 3).map(p => p.isMe ? "إنت" : p.name).join(" و");
  if (cfg.run === "tired") setTimeout(() => speak(pick(L("tired")), { w: nm }, "d", 2200), dur * 600);
  setTimeout(() => cfg.run === "beast" && Math.random() < .5 ? speak(pick(L("beast")), { w: nm }, "s", dur * 1000) : one ? speak(pick(L(one.isMe ? "chaseMe" : "chase")), { w: one.name, a: one.amountText }, "s", dur * 1000)
    : speak(pick(L("chaseAll")), { w: list.slice(0, 3).map(p => p.isMe ? "إنت" : p.name).join(" و") }, "s", dur * 1000), 300);
  setTimeout(() => { w.remove(); busy = false; say?.classList.remove("up"); if (el) { el.style.visibility = ""; anim("jump"); } if (bone) bone.style.visibility = ""; }, dur * 1000 + 100);
  return true;
}
function onClick() {
  if (suppress) { suppress = false; return; }
  if (busy) return; const s = stats(), ds = (s.debtors || []).filter(d => d.amount >= 1);
  if (ds.length && Math.random() < .4) { const list = (cfg.group && ds.length > 1 ? ds.slice(0, 3) : ds.slice(0, 1)).map(d => ({ ...d, amountText: s.fmt ? s.fmt(d.amount) : d.amount })); if (chase(list)) return; }
  anim("jump"); woof();
  if (cfg.level && Math.random() < .25) { const l = levelOf(s.bones || 0); return speak(pick(L("level")), { v: l.lv + 1, l: l.title }, "h", 3500); }
  speak(pick(L("click")), {}, "h", 3500);
}

/* ---------- API للتطبيق ---------- */
export function init(statsFn) {
  getStats = statsFn || getStats; refresh(true);
}
export function refresh(first) {
  if (!cfg.on) return remove();
  const isNew = !el; ensure(); look(el); const line = mood(); syncLevel(first); syncBone(); syncHidden();
  if (isNew && first && cfg.talk >= 1) {
    const h = new Date().getHours(); let g = line;
    const oc = cfg.season ? occasion() : null, ok = oc ? "sakan-dog-occ-" + oc.k + new Date().getFullYear() : null;
    let seen = true; try { seen = !ok || localStorage.getItem(ok) === "1"; if (ok) localStorage.setItem(ok, "1"); } catch (_) {}
    if (!seen && L(oc.k)) g = [pick(L(oc.k)), {}];
    if (cfg.clock && !(h >= 1 && h < 6) && !g) { if (h >= 5 && h < 12) g = [pick(L("morning")), {}]; else if (h >= 18) g = [pick(L("evening")), {}]; }
    if (g) setTimeout(() => speak(g[0], g[1], null, 5000), 1500);
  }
  clearInterval(chatT); chatT = null;
  if (cfg.talk === 2) chatT = setInterval(() => { if (document.hidden || busy || say?.classList.contains("on")) return; const l = mood(); Math.random() < .5 && l ? speak(l[0], l[1]) : speak(pick(L("click")), {}); }, 75000);
}
export function onExpense(e, s = {}) {
  if (!cfg.on || !el || cfg.talk < 1) return;
  const a = +e.amount || 0, v = { a: s.fmt ? s.fmt(a) : a, t: e.title || "" };
  if (cfg.receipt && !e.receiptId && a >= (s.receiptAt || 200)) { anim("shake"); speak(pick(L("receipt")), v, "q", 5000); }
  else if (a >= (s.bigAt || 500)) { anim("shake"); woof(); speak(pick(L("big")), v, "s", 5000); }
  else if (a > 0 && a <= (s.smallAt || 20)) { anim("jump"); speak(pick(L("small")), v, "h"); }
  else speak(pick(L("normal")), v, "n", 3000);
}
let lastOther = 0, pend = [], othersT;
export function onOthers(evs, s = {}) {
  if (!cfg.on || !el || !cfg.others || cfg.talk < 1 || !evs?.length) return;
  pend.push(...evs); flushOthers(s);
}
function flushOthers(s) {
  const now = Date.now(), wait = 60000 - (now - lastOther);
  if (busy || (!s.force && (wait > 0 || say?.classList.contains("on")))) { clearTimeout(othersT); othersT = setTimeout(() => flushOthers(s), Math.max(3000, wait)); return; }
  const ev = pend.splice(0); if (!ev.length) return; lastOther = now; const f = s.fmt || (x => x);
  const pays = ev.filter(e => e.kind === "pay"), exps = ev.filter(e => e.kind === "exp");
  if (ev.length > 2) return speak(pick(L("othersMany")), { d: exps.length, a: f(exps.reduce((a, e) => a + e.amount, 0)), p: pays.length }, "n", 5000);
  if (pays.length) { const p = pays[0]; coins(8); return speak(pick(L("othersPay")), { w: p.from, l: p.to, a: f(p.amount) }, "h", 4500); }
  const e = exps[0]; anim("shake"); speak(pick(L("othersBig")), { w: e.who, a: f(e.amount), t: e.title }, "s", 4500);
}
export function onSummary(x, s = {}) {
  if (!cfg.on || !cfg.others || cfg.talk < 1 || !(x.n || x.p)) return; const f = s.fmt || (v => v); lastOther = Date.now();
  setTimeout(() => speak(pick(L("summary")), { d: x.n, a: f(x.total), p: x.p }, "n", 6000), 3800);
}
export function onPaid() {
  if (!cfg.on || !el) return;
  coins(); anim("jump"); woof(); el.classList.add("wag"); setTimeout(() => el?.classList.remove("wag"), 3000);
  speak(pick(L(cfg.feed ? "eat" : "paid")), {}, "h", 4500);
  setTimeout(() => syncLevel(true), 1500);
}
export function onWeek(pct) {
  if (!cfg.on || !el || cfg.talk < 1 || pct == null) return;
  if (pct >= 10) { anim("shake"); speak(pick(L("weekUp")), { p: pct }, "s"); }
  else if (pct <= -10) { anim("jump"); speak(pick(L("weekDown")), { p: -pct }, "h"); }
  else speak(pick(L("weekSame")), {}, "n");
}
/* سطر رأي الكلب في آخر تقرير الأسبوع (ثابت لنفس الأسبوع) */
export function opinion(pct, seed = "") {
  if (!cfg.on || !cfg.sign) return "";
  const arr = L(pct == null ? "opSame" : pct >= 10 ? "opUp" : pct <= -10 ? "opDown" : "opSame");
  const i = Math.abs([...String(seed)].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 3)) % arr.length;
  return `🐶 رأي ${cfg.name}: ${arr[i]}`;
}
export function test() { if (!el) return; woof(); coins(8); anim("jump"); speak(pick(L("click")), {}, "h"); }

/* ---------- واجهة الإعدادات (التطبيق بيحطها في «حسابي») ----------
   كل زرار عليه data-act="dogSet" data-id="مفتاح:قيمة" — والتطبيق بينادي setOpt(id) */
export function setOpt(id) {
  const [k, v] = String(id).split(":");
  if (k === "preset") { const P = v === "fierce" ? FIERCE : Object.fromEntries(["mood", "color", "acc", ...PARTS.map(p => p[0])].map(x => [x, DEF[x]])); Object.entries(P).forEach(([a, b]) => { cfg[a] = b; }); return; }
  if (k === "pos") { if (v === "reset") { try { localStorage.removeItem(POS); } catch (_) {} applyPos(); } else if (v === "hide") hide(); else unhide(); return; }
  if (!(k in DEF)) return; cfg[k] = v === undefined ? !cfg[k] : v; }
export function settingsHtml() {
  ensureCss(); const s = stats(), l = levelOf(s.bones || 0);
  const b = (id, t, on, extra = "") => `<button type="button" class="btn sm ${on ? "primary" : ""}" data-act="dogSet" data-id="${id}" ${extra}>${t}</button>`;
  const tg = (k, t, sub) => `<label class="toggle"><span class="grow">${t}${sub ? `<span class="tiny" style="display:block">${sub}</span>` : ""}</span><span class="switch"><input type="checkbox" data-act="dogSet" data-id="${k}" ${cfg[k] ? "checked" : ""}><span></span></span></label>`;
  const da = PARTS.map(p => p[0]).map(k => `data-${k}="${cfg[k]}"`).join(" ") + ` data-acc="${curAcc()}"`;
  const oc = cfg.season ? occasion() : null;
  const prev = `<div class="dogv dog-prev" data-face="n" data-dogc="${cfg.color}" ${da} ${cfg.mood === "evil" ? 'data-evil="1"' : ""} ${cfg.level ? `data-lv="${l.lv}"` : ""}>${SVG}</div>`;
  return `<div class="np-list">
   ${prev}
   ${cfg.level ? `<p class="tiny" style="text-align:center;margin:0">⭐ لِفل ${l.lv + 1} — ${l.title}${cfg.feed ? ` · أكل ${s.bones || 0} عضمة` : ""}${l.next != null ? ` · فاضل ${l.next - (s.bones || 0)} للترقية` : ""}</p>` : ""}
   <div class="toggle"><span class="grow">الشخصية</span><div class="actions">${b("mood:nice", "😇 طيب", cfg.mood !== "evil")}${b("mood:evil", "😈 شرير", cfg.mood === "evil")}</div></div>
   <div class="toggle"><span class="grow">اللون</span><div class="actions">${COLORS.map(([k, t, c]) => `<button type="button" class="dog-sw ${cfg.color === k ? "on" : ""}" data-act="dogSet" data-id="color:${k}" title="${t}" aria-label="${t}" style="background:${k === "spot" ? `radial-gradient(circle at 30% 35%,#222 18%,transparent 20%),radial-gradient(circle at 70% 65%,#222 14%,transparent 16%),${c}` : c}"></button>`).join("")}</div></div>
   <div class="actions" style="justify-content:center">${b("preset:fierce", "🔥 شرس جدًا", false)}${b("preset:cute", "🐶 كيوت", false)}</div>
   ${PARTS.map(([k, t, opts]) => `<div class="toggle"><span class="grow">${t}</span><div class="actions">${opts.map(([v, n]) => b(k + ":" + v, n, cfg[k] === v)).join("")}</div></div>`).join("")}
   <div class="toggle"><span class="grow">الإكسسوار${oc ? `<span class="tiny" style="display:block">دلوقتي لابس لبس ${oc.t} — اقفل «لبس المناسبات» عشان يلبس اختيارك</span>` : ""}</span><div class="actions">${ACCS.map(([k, t]) => b("acc:" + k, t, cfg.acc === k)).join("")}</div></div>
   <div class="toggle"><span class="grow">المكان<span class="tiny" style="display:block">اسحبه لأي مكان · ضغطة طويلة عليه تخفيه</span></span><div class="actions">${b("pos:reset", "رجّعه مكانه", false)}${isHidden() ? b("pos:show", "إظهار", true) : b("pos:hide", "اخفيه", false)}</div></div>
   ${tg("sound", "صوت نباح حقيقي", "الطيب بينبح · الشرير بيزمجر")}
   <div class="toggle"><span class="grow">مستوى الرغي</span><div class="actions">${TALK.map((t, i) => b("talk:" + i, t, cfg.talk === i)).join("")}</div></div>
   <div class="toggle"><span class="grow">الاسم</span><div class="actions"><input id="dogName" value="${esc(cfg.name)}" maxlength="20" style="width:120px"><button type="button" class="btn sm" data-act="dogName">حفظ</button></div></div>
   ${FEATS.map(([k, t, sub]) => tg(k, t, sub)).join("")}
  </div><button type="button" class="btn sm" data-act="dogTest" style="margin-top:8px">🐾 جرّبه</button>`;
}
