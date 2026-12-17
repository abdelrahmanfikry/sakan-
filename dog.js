/* ---------------- كلب السكن 🐶 ----------------
   كلب كرتوني بيقعد في ركن الشاشة ويتفاعل مع الفلوس.
   الإعدادات لكل جهاز (localStorage): تشغيل/إيقاف، الصوت، مستوى الرغي، الاسم.
   التعديل السهل: الجمل كلها في LINES تحت — زوّد أو غيّر براحتك. */

const K = { on: "sakan-dog", sound: "sakan-dog-sound", talk: "sakan-dog-talk", name: "sakan-dog-name" };
const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (_) { return d; } };
const set = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };

export const cfg = {
  get on() { return get(K.on, "1") === "1"; }, set on(v) { set(K.on, v ? "1" : "0"); },
  get sound() { return get(K.sound, "0") === "1"; }, set sound(v) { set(K.sound, v ? "1" : "0"); },
  get talk() { return +get(K.talk, "1"); }, set talk(v) { set(K.talk, String(v)); },   // 0 هادي · 1 عادي · 2 رغّاي
  get name() { return get(K.name, "قرش") || "قرش"; }, set name(v) { set(K.name, String(v || "").trim().slice(0, 20) || "قرش"); },
};
export const TALK = ["هادي", "عادي", "رغّاي"];

/* الجمل — {a} المبلغ · {t} اسم البند · {n} اسم الكلب */
const LINES = {
  big: ["يا نهار أبيض… {a} على «{t}»؟! 😱", "{a}؟! أنا هاكل عضم الشهر ده كله 🦴", "إستنى… {a}؟ حد يمسكني 🫨", "هو «{t}» ده كان بالدهب؟ 💸"],
  small: ["أيوه كده، اقتصاد! 👏", "{a} بس؟ إنت عسل 🐾", "ده الكلام… قرش على قرش 🪙"],
  normal: ["اتسجّل… أنا شايف كل حاجة 👀", "تمام، حطّيته في الدفتر 📒", "«{t}»… ماشي، عدّيها المرة دي"],
  paid: ["الحساب اتصفّى 🎉 هاو هاو!", "فلوووس! 💰 بحبكم كده", "أحلى صوت في الدنيا: صوت تحويل وصل 🪙"],
  click: ["مين عليه فلوس؟ أنا شامم ريحة دين 👃", "إنستاباي يا جماعة 🐾", "أنا {n}، حارس المحفظة 🛡️", "متلمسنيش… إلا لو معاك عضمة 🦴", "الإيجار قرّب… بقول بس 🏠", "شايف المصاريف؟ أنا شايفها 👀", "سجّلوا كل حاجة، أنا بنسى بسرعة 🐶"],
  sleep: ["زززز… محدش سجّل حاجة من {d} أيام 😴", "صحّوني لما حد يصرف… زززز"],
  happy: ["الحسابات متصفّية… أنا شبعان ومبسوط 😋", "مفيش ديون؟ ده أنا هتخن من الفرحة"],
  sad: ["الديون كترت… أنا خاسس من القلق 🥺", "فيه {a} ديون مفتوحة… قلبي الصغير مش مستحمل"],
  weekUp: ["الصرف زاد {p}٪ الأسبوع ده… 😵", "{p}٪ زيادة؟! هعمل نفسي مشفتش"],
  weekDown: ["وفّرنا {p}٪! أنا فخور بيكم 🥹", "−{p}٪… تستاهلوا عضمة كل واحد 🦴"],
  weekSame: ["أسبوع عادي… مش وحش 🙂"],
  chase: ["استنى يا {w}! عليك {a} 🐕💨", "{w} هات الـ{a} وأنا أسيبك 😤", "مش هتهرب يا {w}… {a} مش هتتنسي!"],
  chaseMe: ["إنت يا عم! عليك {a} 🐕💨 حوّل وأنا أهدى", "بجري وراك إنت… {a} يا معلم 😤"],
};
/* مشهد المطاردة — رسمة جانبية: الكلب بيجري ورا واحد شايل شنطة فلوس */
const RUN_DOG = `<svg viewBox="0 0 120 80" class="rd" aria-hidden="true">
 <g class="lg b1"><rect x="80" y="44" width="8" height="26" rx="4"/></g><g class="lg f1"><rect x="40" y="44" width="8" height="26" rx="4"/></g>
 <path class="tl" d="M90 36 q16 -4 18 -20" fill="none" stroke-width="7" stroke-linecap="round"/>
 <ellipse cx="62" cy="42" rx="31" ry="16" class="fur"/><ellipse cx="60" cy="49" rx="20" ry="7" class="belly"/>
 <g class="lg b2"><rect x="72" y="46" width="8" height="25" rx="4" class="fur2"/></g><g class="lg f2"><rect x="48" y="46" width="8" height="25" rx="4" class="fur2"/></g>
 <path d="M38 30 q4 12 2 22" class="collar" fill="none" stroke-width="5" stroke-linecap="round"/><circle cx="40" cy="54" r="4.5" class="coin"/>
 <circle cx="30" cy="26" r="16" class="fur"/><ellipse cx="16" cy="32" rx="10" ry="7.5" class="belly"/><circle cx="8" cy="29" r="3.8" class="nose"/>
 <circle cx="25" cy="21" r="3" class="eye"/><path d="M20 15 l9 2" stroke-width="2.4" stroke-linecap="round" class="brow"/>
 <path d="M11 37 q4 12 8 1z" class="tongue2"/><path class="ear" d="M34 12 q12 2 10 24 q-6 4 -9 -2 q-4 -10 -1 -22z"/></svg>`;
const RUNNER = `<svg viewBox="0 0 70 100" class="rp" aria-hidden="true">
 <g class="pl b1"><path d="M34 62 l0 30" stroke-width="8" stroke-linecap="round"/></g><g class="pa b1"><path d="M34 36 l0 20" stroke-width="6" stroke-linecap="round"/></g>
 <rect x="24" y="30" width="22" height="36" rx="10" class="shirt"/>
 <g class="pl f1"><path d="M36 62 l0 30" stroke-width="8" stroke-linecap="round"/></g>
 <circle cx="34" cy="18" r="12" class="skin"/><path d="M22 14 q12 -14 26 -2 l-2 4 h-24z" class="hair"/><circle cx="28" cy="18" r="2"/><path d="M25 25 q3 -3 6 0" fill="none" stroke-width="2"/>
 <text x="44" y="14" class="sw">💦</text>
 <g class="pa f1"><path d="M36 36 l0 20" stroke-width="6" stroke-linecap="round"/><text x="42" y="66" class="bag">💰</text></g></svg>`;
let chasing = false;
export function chase(who, amount, isMe) {
  if (!cfg.on || chasing || matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  ensure(); chasing = true; el.style.visibility = "hidden";
  const w = document.createElement("div"); w.className = "dog-chase";
  w.innerHTML = `<div class="ch-row"><div class="ch-p"><span class="ch-n">${esc(isMe ? "إنت" : who)}</span>${RUNNER}</div><div class="ch-gap"></div><div class="ch-d">${RUN_DOG}</div></div>`;
  document.body.appendChild(w); say.classList.add("up"); woof(); setTimeout(woof, 900); setTimeout(woof, 1900);
  setTimeout(() => speak(pick(isMe ? LINES.chaseMe : LINES.chase), { w: who, a: amount }, "s", 4200), 300);
  setTimeout(() => { w.remove(); chasing = false; say?.classList.remove("up"); if (el) { el.style.visibility = ""; anim("jump"); } }, 4300);
  return true;
}
const pick = a => a[Math.floor(Math.random() * a.length)];
const fill = (s, v = {}) => s.replace(/\{(\w)\}/g, (_, k) => k === "n" ? cfg.name : (v[k] ?? ""));

/* الرسمة — كلب أصلي بسيط: ودان مدلّية، طوق فيه قرش دهب */
const SVG = `<svg viewBox="0 0 120 120" aria-hidden="true">
 <ellipse class="sh" cx="60" cy="112" rx="34" ry="5"/>
 <g class="body"><ellipse cx="60" cy="88" rx="30" ry="22" class="fur"/><ellipse cx="60" cy="93" rx="17" ry="13" class="belly"/>
  <ellipse cx="42" cy="106" rx="9" ry="6" class="fur2"/><ellipse cx="78" cy="106" rx="9" ry="6" class="fur2"/>
  <path class="tail" d="M89 84 q16 -6 14 -22" fill="none" stroke-width="7" stroke-linecap="round"/></g>
 <g class="head"><path class="ear l" d="M30 34 q-14 4 -12 28 q2 12 12 6 q6 -14 6 -30z"/><path class="ear r" d="M90 34 q14 4 12 28 q-2 12 -12 6 q-6 -14 -6 -30z"/>
  <ellipse cx="60" cy="46" rx="30" ry="27" class="fur"/><ellipse cx="60" cy="58" rx="17" ry="12" class="belly"/>
  <g class="eyes n"><circle cx="48" cy="44" r="4.2"/><circle cx="72" cy="44" r="4.2"/><circle cx="49.5" cy="42.5" r="1.3" class="gl"/><circle cx="73.5" cy="42.5" r="1.3" class="gl"/></g>
  <g class="eyes h"><path d="M43 45 q5 -6 10 0 M67 45 q5 -6 10 0" fill="none" stroke-width="3" stroke-linecap="round"/></g>
  <g class="eyes s"><circle cx="48" cy="43" r="6.5" class="wh"/><circle cx="72" cy="43" r="6.5" class="wh"/><circle cx="48" cy="44" r="2.6"/><circle cx="72" cy="44" r="2.6"/></g>
  <g class="eyes z"><path d="M43 45 h10 M67 45 h10" stroke-width="3" stroke-linecap="round"/></g>
  <g class="eyes d"><circle cx="48" cy="46" r="3.6"/><circle cx="72" cy="46" r="3.6"/><path d="M42 39 L52 35 M78 39 L68 35" stroke-width="2.6" stroke-linecap="round"/></g>
  <ellipse cx="60" cy="54" rx="5.5" ry="4" class="nose"/>
  <path class="m n" d="M54 61 q6 5 12 0" fill="none" stroke-width="2.4" stroke-linecap="round"/>
  <path class="m h" d="M52 60 q8 10 16 0z" /><ellipse class="m s" cx="60" cy="63" rx="5" ry="6"/>
  <path class="m d" d="M54 64 q6 -5 12 0" fill="none" stroke-width="2.4" stroke-linecap="round"/>
  <path class="tongue" d="M57 64 q3 8 6 0z"/>
  <circle cx="40" cy="55" r="4" class="blush"/><circle cx="80" cy="55" r="4" class="blush"/></g>
 <path d="M38 70 q22 10 44 0" class="collar" fill="none" stroke-width="5" stroke-linecap="round"/>
 <circle cx="60" cy="77" r="6" class="coin"/><text x="60" y="80" class="coin-t">ج</text>
 <g class="zz"><text x="92" y="22">z</text><text x="100" y="12">z</text></g>
</svg>`;

const CSS = `
#dog{position:fixed;z-index:30;right:max(14px,env(safe-area-inset-right,0px));bottom:calc(var(--tab,0px) + 14px + env(safe-area-inset-bottom,0px));width:78px;height:78px;cursor:pointer;-webkit-tap-highlight-color:transparent;user-select:none;transition:transform .2s}
@media (min-width:901px){#dog{right:auto;left:24px;bottom:22px;width:92px;height:92px}}
#dog svg{width:100%;height:100%;overflow:visible;filter:drop-shadow(0 6px 10px rgba(0,0,0,.18))}
#dog .fur{fill:#c98b4f}#dog .fur2{fill:#b07339}#dog .belly{fill:#fbe9d3}#dog .ear{fill:#7a4a24}
#dog .eyes,#dog .m{display:none}#dog .eyes *{fill:#2b1a10;stroke:#2b1a10}#dog .gl{fill:#fff!important;stroke:none!important}#dog .wh{fill:#fff!important;stroke:#2b1a10!important;stroke-width:1.5}
#dog .m{fill:#5b2a1a;stroke:#2b1a10}#dog .nose{fill:#2b1a10}#dog .tongue{fill:#ef6f7b;display:none}#dog .blush{fill:#f59e9e;opacity:.45}
#dog .collar{stroke:#dc2626}#dog .coin{fill:#fbbf24;stroke:#b45309;stroke-width:1.5}#dog .coin-t{font:bold 8px sans-serif;fill:#92400e;text-anchor:middle}
#dog .sh{fill:rgba(0,0,0,.12)}#dog .zz{display:none;font:bold 13px sans-serif;fill:var(--muted,#64748b)}
#dog[data-face=n] .eyes.n,#dog[data-face=n] .m.n{display:inline}
#dog[data-face=h] .eyes.h,#dog[data-face=h] .m.h,#dog[data-face=h] .tongue{display:inline}
#dog[data-face=s] .eyes.s,#dog[data-face=s] .m.s{display:inline}
#dog[data-face=z] .eyes.z,#dog[data-face=z] .m.n,#dog[data-face=z] .zz{display:inline}
#dog[data-face=d] .eyes.d,#dog[data-face=d] .m.d{display:inline}
#dog .body{transform-origin:60px 100px;transition:transform .5s}
#dog[data-size=fat] .body{transform:scaleX(1.22)}#dog[data-size=thin] .body{transform:scaleX(.8)}
#dog .tail{stroke:#b07339;transform-origin:89px 84px;animation:dogWag 1.6s ease-in-out infinite}
#dog[data-face=h] .tail,#dog.wag .tail{animation-duration:.25s}#dog[data-face=z] .tail,#dog[data-face=d] .tail{animation:none}
#dog .head{transform-origin:60px 70px;animation:dogBreath 3.2s ease-in-out infinite}
#dog[data-face=z] .zz text{animation:dogZ 2.4s ease-in-out infinite}#dog[data-face=z] .zz text+text{animation-delay:1.2s}
#dog.jump{animation:dogJump .5s ease}#dog.shake{animation:dogShake .45s ease}
#dog .ear.l{transform-origin:30px 34px;animation:dogEar 3.2s ease-in-out infinite}#dog .ear.r{transform-origin:90px 34px;animation:dogEar 3.2s ease-in-out infinite reverse}
@keyframes dogWag{0%,100%{transform:rotate(-12deg)}50%{transform:rotate(16deg)}}
@keyframes dogBreath{0%,100%{transform:translateY(0)}50%{transform:translateY(1.5px)}}
@keyframes dogEar{0%,100%{transform:rotate(0)}50%{transform:rotate(4deg)}}
@keyframes dogZ{0%{opacity:0;transform:translateY(6px)}40%{opacity:1}100%{opacity:0;transform:translateY(-10px)}}
@keyframes dogJump{0%,100%{transform:translateY(0)}40%{transform:translateY(-22px) rotate(-6deg)}}
@keyframes dogShake{0%,100%{transform:none}20%{transform:translateX(-5px) rotate(-4deg)}40%{transform:translateX(5px) rotate(4deg)}60%{transform:translateX(-4px)}80%{transform:translateX(3px)}}
#dogSay{position:fixed;z-index:31;max-width:min(240px,calc(100vw - 120px));background:var(--surface,#fff);color:var(--ink,#0f172a);border:1px solid var(--line,#e2e8f0);border-radius:16px;padding:9px 13px;font-size:.88rem;line-height:1.55;box-shadow:0 10px 24px -10px rgba(0,0,0,.3);right:calc(max(14px,env(safe-area-inset-right,0px)) + 84px);bottom:calc(var(--tab,0px) + 52px + env(safe-area-inset-bottom,0px));opacity:0;transform:translateY(6px) scale(.96);transition:opacity .2s,transform .2s;pointer-events:none}
#dogSay.on{opacity:1;transform:none}#dogSay.up{left:auto;bottom:calc(var(--tab,0px) + 120px + env(safe-area-inset-bottom,0px));right:50%;transform:translateX(50%)}#dogSay.up:not(.on){transform:translate(50%,6px)}#dogSay b{color:var(--accent,#0d6f69)}
@media (min-width:901px){#dogSay{right:auto;left:126px;bottom:64px}}
.dog-coin{position:fixed;z-index:29;top:-30px;font-size:24px;pointer-events:none;animation:dogFall linear forwards}
@keyframes dogFall{to{transform:translateY(calc(100vh + 60px)) rotate(540deg)}}
.dog-chase{position:fixed;z-index:29;left:0;right:0;bottom:calc(var(--tab,0px) + 6px + env(safe-area-inset-bottom,0px));height:96px;pointer-events:none;overflow:hidden}
.ch-row{position:absolute;bottom:0;left:0;display:flex;align-items:flex-end;direction:ltr;animation:chRun 4.2s linear forwards}
@keyframes chRun{from{transform:translateX(100vw)}to{transform:translateX(-340px)}}
.ch-gap{width:38px;animation:chGap 1.1s ease-in-out infinite}@keyframes chGap{50%{width:12px}}
.ch-p{position:relative;width:62px;height:90px;animation:chBob .3s ease-in-out infinite}.ch-d{width:116px;height:78px;animation:chBob .22s ease-in-out infinite}
@keyframes chBob{50%{transform:translateY(-6px)}}
.ch-n{position:absolute;top:-20px;left:50%;transform:translateX(-50%);background:#dc2626;color:#fff;font:600 12px "Readex Pro",sans-serif;padding:1px 8px;border-radius:9px;white-space:nowrap}
.dog-chase svg{width:100%;height:100%;overflow:visible}
.rd .fur{fill:#c98b4f}.rd .fur2{fill:#b07339}.rd .belly{fill:#fbe9d3}.rd .ear{fill:#7a4a24}.rd .nose,.rd .eye{fill:#2b1a10}.rd .brow{stroke:#2b1a10}.rd .lg rect{fill:#c98b4f}.rd .lg.b2 rect,.rd .lg.f2 rect{fill:#b07339}
.rd .tl{stroke:#b07339;transform-origin:90px 36px;animation:dogWag .2s ease-in-out infinite}.rd .collar{stroke:#dc2626}.rd .coin{fill:#fbbf24;stroke:#b45309;stroke-width:1.2}.rd .tongue2{fill:#ef6f7b}
.rd .lg{animation:legA .22s ease-in-out infinite alternate}.rd .lg.f1{transform-origin:44px 44px}.rd .lg.f2{transform-origin:52px 46px;animation-name:legB}.rd .lg.b1{transform-origin:84px 44px;animation-name:legB}.rd .lg.b2{transform-origin:76px 46px}
@keyframes legA{from{transform:rotate(38deg)}to{transform:rotate(-38deg)}}@keyframes legB{from{transform:rotate(-38deg)}to{transform:rotate(38deg)}}
.rp .shirt{fill:#2563eb}.rp .skin{fill:#f1c27d}.rp .hair{fill:#3b2414}.rp circle:not(.skin){fill:#2b1a10}.rp path{stroke:#1e293b}.rp .pl path{stroke:#334155}.rp .pa path{stroke:#f1c27d}
.rp .pl{animation:legA .3s ease-in-out infinite alternate}.rp .pl.f1{animation-name:legB}.rp .pl.b1,.rp .pl.f1{transform-origin:35px 62px}
.rp .pa{animation:legB .3s ease-in-out infinite alternate}.rp .pa.f1{animation-name:legA}.rp .pa{transform-origin:35px 36px}
.rp .sw{font-size:12px;animation:dogZ .6s linear infinite}.rp .bag{font-size:17px}
@media (prefers-reduced-motion:reduce){#dog *,#dog{animation:none!important}.dog-coin,.dog-chase{display:none}}`;

let el, say, sayT, idleT, chatT, base = { face: "n", size: "" }, getStats = () => ({});

function ensure() {
  if (el) return;
  const st = document.createElement("style"); st.id = "dogCss"; st.textContent = CSS; document.head.appendChild(st);
  el = document.createElement("div"); el.id = "dog"; el.setAttribute("role", "button"); el.setAttribute("aria-label", "كلب السكن"); el.innerHTML = SVG;
  say = document.createElement("div"); say.id = "dogSay"; say.setAttribute("aria-live", "polite");
  document.body.append(el, say);
  el.addEventListener("click", () => { const s = getStats() || {}; const d = s.debtor;
    if (d && d.amount >= 1 && !chasing && Math.random() < .4 && chase(d.name, s.fmt ? s.fmt(d.amount) : d.amount, d.isMe)) return;
    anim("jump"); woof(); speak(pick(LINES.click), {}, "h", 3500); });
}
function remove() { el?.remove(); say?.remove(); document.getElementById("dogCss")?.remove(); el = say = null; clearInterval(chatT); chatT = null; }

function face(f) { if (el) el.dataset.face = f; }
function anim(c) { if (!el) return; el.classList.remove(c); void el.offsetWidth; el.classList.add(c); setTimeout(() => el?.classList.remove(c), 600); }
function speak(line, v, f, ms = 4200) {
  if (!el) return; clearTimeout(sayT);
  say.innerHTML = `<b>${esc(cfg.name)}:</b> ${esc(fill(line, v))}`; say.classList.add("on"); if (f) face(f);
  sayT = setTimeout(() => { say?.classList.remove("on"); face(base.face); }, ms);
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

let ac;
function woof() {
  if (!cfg.sound) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const t = ac.currentTime;
    [0, .17].forEach((d, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = "sawtooth";
      o.frequency.setValueAtTime(i ? 300 : 340, t + d); o.frequency.exponentialRampToValueAtTime(150, t + d + .12);
      g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(.18, t + d + .02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + .14);
      o.connect(g).connect(ac.destination); o.start(t + d); o.stop(t + d + .16); });
  } catch (_) {}
}
function coins(n = 14) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (let i = 0; i < n; i++) { const c = document.createElement("div"); c.className = "dog-coin"; c.textContent = Math.random() < .7 ? "🪙" : "💵";
    c.style.left = Math.random() * 100 + "vw"; c.style.animationDuration = 1.4 + Math.random() * 1.4 + "s"; c.style.animationDelay = Math.random() * .6 + "s";
    document.body.appendChild(c); setTimeout(() => c.remove(), 3600); }
}

/* الحالة العامة: بتتحسب من getStats() اللي التطبيق بيبعتها */
function mood() {
  const s = getStats() || {}; let f = "n", size = "", line = null;
  if (s.idleDays >= 3) { f = "z"; line = [pick(LINES.sleep), { d: s.idleDays }]; }
  else if (s.openDebt < 50) { f = "h"; size = "fat"; line = [pick(LINES.happy), {}]; }
  else if (s.openDebt >= s.sadAt) { f = "d"; size = "thin"; line = [pick(LINES.sad), { a: s.fmt?.(s.openDebt) || s.openDebt }]; }
  base = { face: f, size }; if (el) { el.dataset.size = size; if (!say.classList.contains("on")) face(f); }
  return line;
}

/* ---------- API للتطبيق ---------- */
export function init(statsFn) { getStats = statsFn || getStats; refresh(true); }
export function refresh(first) {
  if (!cfg.on) return remove();
  const isNew = !el; ensure(); const line = mood();
  if (isNew && first && line && cfg.talk >= 1) setTimeout(() => speak(line[0], line[1], null, 5000), 1500);
  clearInterval(chatT); chatT = null;
  if (cfg.talk === 2) chatT = setInterval(() => { if (document.hidden || say?.classList.contains("on")) return; const l = mood(); Math.random() < .5 && l ? speak(l[0], l[1]) : speak(pick(LINES.click), {}); }, 75000);
}
export function onExpense(e, s = {}) {
  if (!cfg.on || !el || cfg.talk < 1) return;
  const a = +e.amount || 0, v = { a: s.fmt ? s.fmt(a) : a, t: e.title || "" };
  if (a >= (s.bigAt || 500)) { anim("shake"); woof(); speak(pick(LINES.big), v, "s", 5000); }
  else if (a > 0 && a <= (s.smallAt || 20)) { anim("jump"); speak(pick(LINES.small), v, "h"); }
  else speak(pick(LINES.normal), v, "n", 3000);
}
export function onPaid() {
  if (!cfg.on || !el) return;
  coins(); anim("jump"); woof(); el.classList.add("wag"); setTimeout(() => el?.classList.remove("wag"), 3000);
  speak(pick(LINES.paid), {}, "h", 4500);
}
export function onWeek(pct) {
  if (!cfg.on || !el || cfg.talk < 1 || pct == null) return;
  if (pct >= 10) { anim("shake"); speak(pick(LINES.weekUp), { p: pct }, "s"); }
  else if (pct <= -10) { anim("jump"); speak(pick(LINES.weekDown), { p: -pct }, "h"); }
  else speak(pick(LINES.weekSame), {}, "n");
}
export function test() { if (!el) return; woof(); coins(8); anim("jump"); speak(pick(LINES.click), {}, "h"); }
