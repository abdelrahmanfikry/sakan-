/* «نفقات الشغل» v2 — سجّل اللي اشتريته للشغل بصورة الإيصال (بتدفع بعملة وترفع بعملة تانية)، وارفعه للشركة،
   والصور تتمسح بعد الرفع عشان المساحة المجانية.
   البيانات: wbooks/{uid صاحب الدفتر}  ← الإعدادات (cfg) + الأعضاء (emails)
             wbooks/{id}/items/{id}    ← النفقة + صورة مصغّرة صغيرة (thumb) + سعر التحويل وقت الدفع
             wbooks/{id}/imgs/{id}     ← صورة الإيصال الكاملة لوحدها (بتتحمّل وقت الحاجة وتتمسح بعد الرفع) */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, onSnapshot, getDoc, setDoc, updateDoc, deleteDoc, deleteField, writeBatch, query, where, arrayUnion, arrayRemove } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "../firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
// الكاش الدائم بيفشل في بعض المتصفحات (الخاص / جوه واتساب أو فيسبوك) — ساعتها نكمّل من غيره بدل ما الصفحة تقف
let db; try { db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); } catch (e) { console.warn("no persistent cache", e); db = initializeFirestore(app, {}); }
const root = document.getElementById("root");
const APP_V = +(new URL(import.meta.url).searchParams.get("v") || 0);

/* ================= أدوات ================= */
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const r2 = n => Math.round((+n || 0) * 100) / 100;
const r4 = n => Math.round((+n || 0) * 10000) / 10000;
const AR = { "٠":"0","١":"1","٢":"2","٣":"3","٤":"4","٥":"5","٦":"6","٧":"7","٨":"8","٩":"9","٫":".","،":",","٬":"," };
const toNum = t => r2(String(t || "").replace(/[٠-٩٫،٬]/g, c => AR[c]).replace(/(\d)[,](\d{3})(?!\d)/g, "$1$2").replace(",", "."));
const toRate = t => r4(String(t || "").replace(/[٠-٩٫،٬]/g, c => AR[c]).replace(",", "."));
const norm = s => String(s || "").replace(/[٠-٩٫،٬]/g, c => AR[c]).replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[ًٌٍَُِّْـ]/g, "").toLowerCase().trim();
const ymd = d => { d = new Date(d); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const today = () => ymd(new Date());
const yesterday = () => ymd(Date.now() - 864e5);
const fmtDate = d => d ? new Date(d + "T00:00:00").toLocaleDateString("ar-EG", { day: "numeric", month: "short", year: "numeric" }) : "";
const dayLbl = d => d === today() ? "النهارده" : d === yesterday() ? "امبارح" : new Date(d + "T00:00:00").toLocaleDateString("ar-EG", { weekday: "short", day: "numeric", month: "short" });
const monthName = m => { const [y, mm] = m.split("-"); return new Date(+y, +mm - 1, 1).toLocaleDateString("ar-EG", { month: "long", year: "numeric" }); };
const store = { get(k){ try{ return localStorage.getItem(k); }catch(_){ return null; } }, set(k,v){ try{ localStorage.setItem(k,v); }catch(_){} } };
const nid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const kb = n => n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";

const CURRENCIES = [["SAR","ر.س","ريال سعودي"],["EGP","ج.م","جنيه مصري"],["AED","د.إ","درهم إماراتي"],["KWD","د.ك","دينار كويتي"],["QAR","ر.ق","ريال قطري"],["USD","$","دولار"],["EUR","€","يورو"],["CNY","¥","يوان صيني"]];
const curSym = c => (CURRENCIES.find(x => x[0] === c) || [c, c])[1];
const curName = c => (CURRENCIES.find(x => x[0] === c) || [c, c, c])[2];
const fmtN = n => (+n || 0).toLocaleString("ar-EG", { maximumFractionDigits: 2 });
const fmtR = n => (+n || 0).toLocaleString("ar-EG", { maximumFractionDigits: 4 });
const money = (n, c) => fmtN(r2(n)) + " " + curSym(c);
const CAT_META = { "وقود": ["⛽","#d97706"], "مواصلات": ["🚕","#2563eb"], "وجبات": ["🍽","#db2777"], "إقامة": ["🏨","#7c3aed"], "أدوات ومستلزمات": ["🧰","#0d9488"],
  "اتصالات وإنترنت": ["📶","#0891b2"], "طباعة وأوراق": ["🖨","#64748b"], "ضيافة": ["☕","#b45309"], "شحن وتوصيل": ["📦","#16a34a"], "أخرى": ["🧾","#6b7280"] };
const PALETTE = ["#0d9488","#2563eb","#d97706","#db2777","#7c3aed","#16a34a","#dc2626","#0891b2","#65a30d","#9333ea"];
const catIcon = c => (CAT_META[c] || ["🧾"])[0];
const catColor = c => (CAT_META[c] || [])[1] || PALETTE[[...String(c)].reduce((a, ch) => a + ch.charCodeAt(0), 0) % PALETTE.length];
const DEF_CATS = ["وقود","مواصلات","وجبات","إقامة","أدوات ومستلزمات","اتصالات وإنترنت","طباعة وأوراق","ضيافة","شحن وتوصيل","أخرى"];
const CAT_WORDS = { "وقود": ["بنزين","سولار","وقود","بنزينه","تفويل"], "مواصلات": ["اوبر","كريم","تاكسي","مواصلات","مترو","ركنه","باركنج","كارته","اتوبيس","قطر","طيران","تذكره"],
  "وجبات": ["غدا","غداء","عشا","عشاء","فطار","اكل","وجبه","ساندوتش","مطعم"], "إقامة": ["فندق","اقامه","شقه"], "أدوات ومستلزمات": ["ادوات","عده","مسامير","كابل","فلاشه","ماوس","كيبورد","حبر"],
  "اتصالات وإنترنت": ["نت","انترنت","باقه","رصيد","شريحه","كارت"], "طباعة وأوراق": ["طباعه","تصوير","ورق","اوراق","ملفات"], "ضيافة": ["ضيافه","قهوه","شاي","عميل"], "شحن وتوصيل": ["شحن","توصيل","مندوب","بوسطه","ارامكس"] };
// cfg: currency = العملة اللي بتدفع بيها غالبًا · reportCurrency = العملة اللي بترفع بيها · rateMode: auto (سعر يوم الدفع) | fixed (سعر ثابت من الإعدادات)
const DEF_CFG = { currency: "EGP", reportCurrency: "SAR", currencies: ["EGP","SAR"], rateMode: "auto", fixedRates: {}, cats: DEF_CATS, deleteImgs: true, pdfImgs: true, askBeforeDelete: true, empName: "", company: "", empNo: "" };

/* ================= الحالة ================= */
const S = { user: null, myBook: null, shared: [], bookId: null, book: null, items: [], loaded: false, view: "home", unsubs: [], bookUnsubs: [], sel: new Set(), imgCache: {}, q: "", cat: "", repM: "" };
const cfg = () => ({ ...DEF_CFG, ...(S.book?.cfg || {}) });
const RC = () => cfg().reportCurrency || "SAR";
const isOwner = () => S.book && S.user && S.book.owner === S.user.uid;
const bookRef = id => doc(db, "wbooks", id || S.bookId);
const itemsCol = () => collection(db, "wbooks", S.bookId, "items");
const imgRef = id => doc(db, "wbooks", S.bookId, "imgs", id);
const pending = () => S.items.filter(i => i.status !== "submitted");
const submitted = () => S.items.filter(i => i.status === "submitted");
// قيمة النفقة بعملة الرفع: لو متسجّل معاها سعر بنستخدمه، ولو عملتها هي عملة الرفع يبقى زي ما هي
const inRC = i => { const rc = RC(), cu = i.currency || rc; if (cu === rc) return +i.amount; if (i.rcur === rc && i.amountR != null) return +i.amountR; return null; };
const totalRC = list => r2(list.reduce((a, i) => a + (inRC(i) ?? 0), 0));
const missingRate = list => list.filter(i => inRC(i) == null).length;
const sumBy = list => { const o = {}; list.forEach(i => { const c = i.currency || RC(); o[c] = r2((o[c] || 0) + (+i.amount || 0)); }); return o; };
const paidText = list => { const o = sumBy(list), ks = Object.keys(o); return ks.length && !(ks.length === 1 && ks[0] === RC()) ? ks.map(c => money(o[c], c)).join(" + ") : ""; };

/* ================= أسعار الصرف =================
   rateX = كام وحدة من العملة المدفوعة = 1 من عملة الرفع (مثلًا 1 ر.س = 14.40 ج.م). سعر اليوم أو تاريخ الدفع من مصادر مجانية، ومتخزّن على الجهاز. */
async function fetchRates(base, d){
  const key = `n-rate-${base}-${d}`, cached = store.get(key); if (cached) try { return JSON.parse(cached); } catch (_) {}
  const b = base.toLowerCase(); let rates = null;
  const tries = d === today() ? [`https://open.er-api.com/v6/latest/${base}`, `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/${b}.json`]
    : [`https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${d}/v1/currencies/${b}.json`, `https://${d}.currency-api.pages.dev/v1/currencies/${b}.json`];
  for (const u of tries) { try { const r = await fetch(u); if (!r.ok) continue; const j = await r.json(); const raw = j.rates || j[b];
      if (raw) { rates = {}; Object.entries(raw).forEach(([k, v]) => { rates[k.toUpperCase()] = +v; }); break; } } catch (_) {} }
  if (rates) store.set(key, JSON.stringify(rates));
  return rates;
}
// السعر لنفقة: الثابت من الإعدادات لو مختار، وإلا سعر يوم الدفع (ولو مش متاح لسه: سعر النهارده)
async function rateFor(cur, d){
  const c = cfg(), rc = RC(); if (cur === rc) return { rateX: 1, src: "same" };
  if (c.rateMode === "fixed" && +c.fixedRates?.[cur] > 0) return { rateX: +c.fixedRates[cur], src: "fixed" };
  let rs = await fetchRates(rc, d), src = d === today() ? "today" : "date";
  if (!rs?.[cur] && d !== today()) { rs = await fetchRates(rc, today()); src = "today"; }
  return rs?.[cur] ? { rateX: r4(rs[cur]), src } : null;
}
const SRC_LBL = { fixed: "سعر ثابت", today: "سعر النهارده", date: "سعر يوم الدفع", manual: "سعر يدوي", same: "" };

/* ================= الثيم ================= */
function applyTheme(){ const t = store.get("n-theme"); if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; }
applyTheme();

/* ================= الدخول والدفاتر ================= */
onAuthStateChanged(auth, async u => {
  [...S.unsubs, ...S.bookUnsubs].forEach(f => f()); S.unsubs = []; S.bookUnsubs = [];
  Object.assign(S, { user: u, myBook: null, shared: [], bookId: null, book: null, items: [], loaded: false, sel: new Set(), imgCache: {} });
  if (!u) return renderLogin();
  S.bootErr = ""; render();
  // دفتري: بنفتحه على طول. لو السيرفر قال إنه مش موجود (أول مرة) بنعمله
  const mine = bookRef(u.uid); let creating = false;
  S.unsubs.push(onSnapshot(mine, { includeMetadataChanges: true }, s => {
    if (!s.exists()) { if (!s.metadata.fromCache && !creating) { creating = true;
        setDoc(mine, { owner: u.uid, ownerName: u.displayName || "", ownerEmail: (u.email || "").toLowerCase(), emails: [], cfg: { ...DEF_CFG, empName: u.displayName || "" }, createdAt: new Date().toISOString() })
          .catch(e => { console.error(e); S.bootErr = e?.code || e?.message || "create"; render(); }); }
      return; }
    S.myBook = { id: s.id, ...s.data() }; S.bootErr = ""; migrate(); pickBook(); }, e => { console.error(e); S.bootErr = e?.code || e?.message || "read"; render(); }));
  // لو بعد 12 ثانية لسه مفيش دفتر: نوضّح السبب بدل التحميل اللي مابيخلصش
  clearTimeout(S.bootT); S.bootT = setTimeout(() => { if (S.user && !S.book) { S.bootErr = S.bootErr || (navigator.onLine ? "timeout" : "offline"); render(); } }, 12000);
  if (u.email) S.unsubs.push(onSnapshot(query(collection(db, "wbooks"), where("emails", "array-contains", u.email.toLowerCase())),
    s => { S.shared = s.docs.map(d => ({ id: d.id, ...d.data() })); pickBook(); }, e => console.error(e)));
});
function pickBook(){
  const want = store.get("n-book"), all = books();
  const id = all.some(b => b.id === want) ? want : S.myBook?.id || all[0]?.id || null;
  if (id !== S.bookId) openBook(id); else { S.book = all.find(b => b.id === id) || null; render(); }
}
// ترقية دفتر من النسخة الأولى (كان فيه عملة واحدة): الرفع بنفس العملة القديمة، والدفع بالجنيه
function migrate(){ const b = S.myBook; if (!b || b.cfg?.reportCurrency || S.migrated) return; S.migrated = true;
  const old = b.cfg?.currency || "SAR", c = { ...DEF_CFG, ...(b.cfg || {}), reportCurrency: old, currency: old === "EGP" ? "EGP" : "EGP", currencies: [...new Set(["EGP", old, ...(b.cfg?.currencies || [])])] };
  updateDoc(bookRef(b.id), { cfg: c }).catch(e => console.error(e)); }
const books = () => [S.myBook, ...S.shared].filter(Boolean);
function openBook(id){
  S.bookUnsubs.forEach(f => f()); S.bookUnsubs = []; S.bookId = id; S.items = []; S.loaded = false; S.sel = new Set(); S.imgCache = {};
  S.book = books().find(b => b.id === id) || null; if (!id) return render();
  store.set("n-book", id);
  S.bookUnsubs.push(onSnapshot(itemsCol(), s => {
    S.items = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.createdAt || "").localeCompare(a.createdAt || ""));
    S.loaded = true; render();
  }, e => { console.error(e); S.loaded = true; render(); toast("فيه مشكلة في تحميل النفقات"); }));
  render();
}
const LOGO = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12a1 1 0 0 1 1 1v17l-2.3-1.5L14.3 21 12 19.5 9.7 21l-2.4-1.5L5 21V4a1 1 0 0 1 1-1z" fill="currentColor"/><path d="M8.5 8h7M8.5 11.5h7M8.5 15h4" stroke="var(--logo-ink)" stroke-width="1.6" stroke-linecap="round"/></svg>`;
function renderLogin(){
  root.innerHTML = `<div class="login"><div class="login-card"><div class="logo big">${LOGO}</div>
    <h2>نفقات الشغل</h2><p>سجّل اللي اشتريته للشغل بصورة الإيصال — بالجنيه أو أي عملة — وطلّع تقرير بالريال ترفعه للشركة.</p>
    <ul class="feat"><li>📷 صورة الإيصال مع كل نفقة</li><li>💱 تحويل العملة بسعر يوم الدفع</li><li>📄 تقرير PDF وExcel جاهز للرفع</li><li>🧹 الصور تتمسح بعد الرفع وتوفّر المساحة</li></ul>
    <button class="google" id="login"><svg width="20" height="20" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>ادخل بحساب جوجل</button>
    <p class="tiny">النفقات بتاعتك محدش يشوفها غير اللي إنت تضيفه.</p></div></div>`;
  root.querySelector("#login").onclick = async () => { const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" });
    try { await signInWithPopup(auth, p); } catch (e) { if (String(e.code).includes("popup")) signInWithRedirect(auth, p); else { console.error(e); toast("ما قدرناش نسجّل الدخول"); } } };
}

/* ================= الهيكل ================= */
const NAV = [["home","النفقات","M4 6h16M4 12h16M4 18h10"],["submit","ارفع","M12 19V5M5 12l7-7 7 7"],["history","السجل","M12 7v5l3 2M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9z"],["reports","التقارير","M4 20V10M10 20V4M16 20v-7M22 20H2"],["settings","الإعدادات","M4 7h10M18 7h2M4 17h4M12 17h8M14 5v4M8 15v4"]];
const ic = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
function render(){
  if (!S.user) return;
  const ae = document.activeElement; if (ae && root.contains(ae) && /INPUT|TEXTAREA|SELECT/.test(ae.tagName) && ae.closest("[data-keep]")) return;
  const bs = books(), y = scrollY;
  const view = !S.book && S.bootErr ? bootError() : !S.book ? skel("بيحمّل الدفتر…") : !S.loaded ? skel("بيحمّل النفقات…")
    : ({ home: vHome, submit: vSubmit, history: vHistory, reports: vReports, settings: vSettings }[S.view] || vHome)();
  root.innerHTML = `<div class="shell">
   <header class="top"><div class="logo">${LOGO}</div><div class="ttl"><h1>نفقات الشغل</h1>${bs.length > 1 ? `<select id="bookPick" class="book-pick" aria-label="الدفتر">${bs.map(b => `<option value="${b.id}" ${b.id === S.bookId ? "selected" : ""}>${b.id === S.user.uid ? "دفتري" : "دفتر " + esc(b.ownerName || b.ownerEmail || "")}</option>`).join("")}</select>` : `<span class="tiny">${esc(cfg().empName || S.user.displayName || "")}</span>`}</div>
    <button class="icon-btn" id="theme" title="الوضع الفاتح/الغامق" aria-label="الوضع">${ic("M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z")}</button>${S.user.photoURL ? `<img class="avatar" src="${esc(S.user.photoURL)}" alt="" referrerpolicy="no-referrer">` : ""}</header>
   <main class="main">${view}</main></div>
   <nav class="tabbar">${NAV.map(([k, l, d]) => `<button data-go="${k}" ${S.view === k ? 'aria-current="page"' : ""}>${ic(d)}<span>${l}</span>${k === "submit" && pending().length ? `<b class="badge">${pending().length}</b>` : ""}</button>`).join("")}</nav>
   ${S.view === "home" && S.book && S.loaded ? `<button class="fab" data-act="add" aria-label="نفقة جديدة">${ic("M12 5v14M5 12h14")}<span>نفقة</span></button>` : ""}`;
  if (y) scrollTo(0, y);
  root.querySelectorAll("[data-go]").forEach(b => b.onclick = () => { S.view = b.dataset.go; if (S.view === "submit" && !S.sel.size) S.sel = new Set(pending().map(i => i.id)); scrollTo(0, 0); render(); });
  root.querySelector("#theme").onclick = () => { const d = document.documentElement.dataset.theme === "dark" || (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches); store.set("n-theme", d ? "light" : "dark"); applyTheme(); };
  const bp = root.querySelector("#bookPick"); if (bp) bp.onchange = () => { store.set("n-book", bp.value); openBook(bp.value); };
  wireAll(root);
  const qi = root.querySelector("#q"); if (qi) qi.oninput = () => { S.q = qi.value; renderList(); };
  root.querySelectorAll("[data-cat]").forEach(b => b.onclick = () => { S.cat = S.cat === b.dataset.cat ? "" : b.dataset.cat; render(); });
  const rm = root.querySelector("#repM"); if (rm) rm.onchange = () => { S.repM = rm.value; render(); };
  const rn = root.querySelector("#rateNow"); if (rn) { const c = cfg(); fetchRates(RC(), today()).then(rs => { const parts = (c.currencies || []).filter(k => k !== RC() && rs?.[k]).map(k => `1 ${curSym(RC())} = ${fmtN(r4(rs[k]))} ${curSym(k)}`); rn.textContent = parts.length ? "سعر النهارده: " + parts.join(" · ") : "مش قادر أجيب السعر دلوقتي"; }); }
}
function wireAll(el){ el.querySelectorAll("[data-act]").forEach(b => b.onclick = e => act(b.dataset.act, b, e));
  el.querySelectorAll(".pick").forEach(c => c.onchange = () => { c.checked ? S.sel.add(c.dataset.id) : S.sel.delete(c.dataset.id); render(); }); }
function bootError(){ const e = S.bootErr, why = e === "offline" ? "الموبايل مش متوصل بالنت." : String(e).includes("permission") ? "الحساب ده مالوش صلاحية — اتأكد إنك داخل بنفس الإيميل." : e === "timeout" ? "النت بطيء أو المتصفح ده بيمنع الحفظ (لو فاتح من جوه واتساب، افتح اللينك في Chrome أو Safari)." : "حصلت مشكلة في فتح الدفتر.";
  return `<section class="card"><div class="empty big-empty"><div class="e-ic">⚠️</div><b>الدفتر ما فتحش</b><p>${why}</p><p class="tiny" dir="ltr">${esc(e)} · ${esc(S.user?.email || "")}</p>
    <div class="actions" style="justify-content:center;margin-top:12px"><button class="btn primary" data-act="reload">جرّب تاني</button><button class="btn ghost" data-act="logout">خروج</button></div></div></section>`; }
const skel = t => `<div class="card skel"><div class="sk w60"></div><div class="sk w40"></div><p class="tiny">${t}</p></div>`;

/* ================= الشاشات ================= */
const thumbHtml = i => i.thumb ? `<span class="thumb"><img src="${i.thumb}" alt=""></span>` : `<span class="thumb cat" style="--c:${catColor(i.category)}">${catIcon(i.category)}</span>`;
function itemRow(i, selectable){
  const v = inRC(i), other = (i.currency || RC()) !== RC();
  return `<div class="item ${i.status === "submitted" ? "done" : ""}">
    ${selectable ? `<label class="pickwrap"><input type="checkbox" class="pick" data-id="${i.id}" ${S.sel.has(i.id) ? "checked" : ""} aria-label="اختار ${esc(i.title)}"></label>` : ""}
    <button class="item-main" data-act="edit" data-id="${i.id}">${thumbHtml(i)}
      <span class="grow"><b>${esc(i.title)}</b><span class="meta">${dayLbl(i.date)} · ${esc(i.category || "")}${i.byName && i.by !== S.user.uid ? " · " + esc(i.byName) : ""}${!i.hasImg && !i.imgDeleted ? ' <span class="tag warn">بدون إيصال</span>' : i.imgDeleted ? ' <span class="tag">الإيصال اتمسح</span>' : ""}</span></span>
      <span class="amts"><b>${v == null ? '<span class="warn">من غير سعر</span>' : money(v, RC())}</b>${other ? `<span class="tiny">${money(i.amount, i.currency)}</span>` : ""}</span></button></div>`;
}
const filtered = list => { const q = norm(S.q); return list.filter(i => (!S.cat || i.category === S.cat) && (!q || norm(i.title + " " + (i.note || "") + " " + i.category).includes(q))); };
function groupedList(list, selectable){
  if (!list.length) return `<div class="empty">${S.q || S.cat ? "مفيش نتايج للبحث ده." : "مفيش نفقات هنا."}</div>`;
  const g = {}; list.forEach(i => { const m = (i.date || "").slice(0, 7); (g[m] = g[m] || []).push(i); });
  return Object.keys(g).sort().reverse().map(m => `<div class="mgroup"><div class="mhead"><span>${monthName(m)}</span><span>${money(totalRC(g[m]), RC())}</span></div>
     <div class="list">${g[m].map(i => itemRow(i, selectable)).join("")}</div></div>`).join("");
}
function renderList(){ const box = root.querySelector("#plist"); if (box) { box.innerHTML = groupedList(filtered(pending())); wireAll(box); } }
function vHome(){
  const p = pending(), noImg = p.filter(i => !i.hasImg).length, miss = missingRate(p), cats = [...new Set(p.map(i => i.category))];
  const mo = today().slice(0, 7), thisM = S.items.filter(i => (i.date || "").startsWith(mo));
  return `${installCard()}
   <section class="hero"><div><span class="lbl">مستني يترفع</span><div class="big">${money(totalRC(p), RC())}</div>
      ${paidText(p) ? `<span class="sub">دفعت ${paidText(p)}</span>` : ""}
      <div class="pills"><span>${p.length} نفقة</span>${noImg ? `<span class="w">${noImg} بدون إيصال</span>` : ""}${miss ? `<span class="w">${miss} من غير سعر</span>` : ""}</div></div>
     ${p.length ? `<button class="btn light" data-act="goSubmit">${ic("M12 19V5M5 12l7-7 7 7")} ارفعهم</button>` : ""}</section>
   <div class="stats"><div class="stat"><span class="tiny">الشهر ده</span><b>${money(totalRC(thisM), RC())}</b></div>
     <div class="stat"><span class="tiny">إيصالات محفوظة</span><b>${fmtN(S.items.filter(i => i.hasImg).length)}</b></div>
     <div class="stat"><span class="tiny">اترفع قبل كده</span><b>${money(totalRC(submitted()), RC())}</b></div></div>
   <section class="card">
     ${p.length ? `<div class="search">${ic("M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16zM21 21l-4.3-4.3")}<input id="q" placeholder="دوّر في النفقات…" value="${esc(S.q)}" data-keep></div>
     ${cats.length > 1 ? `<div class="chips scroll">${cats.map(k => `<button class="chip ${S.cat === k ? "on" : ""}" data-cat="${esc(k)}" style="--c:${catColor(k)}">${catIcon(k)} ${esc(k)}</button>`).join("")}</div>` : ""}` : ""}
     <div id="plist">${p.length ? groupedList(filtered(p)) : `<div class="empty big-empty"><div class="e-ic">🧾</div><b>مفيش نفقات مستنية</b><p>دوس «نفقة» تحت وصوّر الإيصال — والمبلغ هيتحوّل لـ${curName(RC())} لوحده.</p></div>`}</div></section>`;
}
function vSubmit(){
  const p = pending(); [...S.sel].forEach(id => { if (!p.some(i => i.id === id)) S.sel.delete(id); });
  const chosen = p.filter(i => S.sel.has(i.id)), c = cfg(), imgs = chosen.filter(i => i.hasImg).length, miss = missingRate(chosen);
  return `<section class="card"><div class="row-h"><h3>اختار اللي هترفعه</h3><span class="actions"><button class="btn sm" data-act="selAll">الكل</button><button class="btn sm ghost" data-act="selNone">ولا حاجة</button></span></div>
     ${p.length ? groupedList(p, true) : `<div class="empty big-empty"><div class="e-ic">✅</div><b>مفيش نفقات مستنية</b></div>`}</section>
   ${p.length ? `<section class="card sumcard"><span class="tiny">المختار: ${chosen.length} نفقة</span><div class="big2">${money(totalRC(chosen), RC())}</div>${paidText(chosen) ? `<span class="tiny">دفعت ${paidText(chosen)}</span>` : ""}
     ${miss ? `<p class="warnbox">⚠️ ${miss} نفقة من غير سعر تحويل — افتحها واكتب السعر، وإلا مش هتتحسب في الإجمالي.</p>` : ""}
     <ol class="steps"><li><b>طلّع التقرير</b>: PDF${c.pdfImgs ? " فيه صور الإيصالات" : ""} أو Excel، وارفعه على سيستم الشغل.</li>
       <li><b>دوس «اترفعت»</b>: النفقات تتنقل للسجل${c.deleteImgs && imgs ? `، و<b>${imgs} صورة إيصال تتمسح</b> عشان المساحة` : ""}.</li></ol>
     <div class="actions grow-btns"><button class="btn primary" data-act="pdf" ${chosen.length ? "" : "disabled"}>📄 PDF</button><button class="btn" data-act="csv" ${chosen.length ? "" : "disabled"}>📊 Excel</button><button class="btn ok" data-act="markDone" ${chosen.length ? "" : "disabled"}>✅ اترفعت</button></div></section>` : ""}`;
}
function vHistory(){
  const groups = {}; submitted().forEach(i => { const k = i.batch || i.submittedAt?.slice(0, 10) || "?"; (groups[k] = groups[k] || []).push(i); });
  const ks = Object.keys(groups).sort().reverse();
  return ks.length ? ks.map(k => { const g = groups[k], at = g[0].submittedAt?.slice(0, 10);
      return `<section class="card"><div class="row-h"><div><h3>اترفع ${fmtDate(at)}</h3><span class="tiny">${g.length} نفقة${paidText(g) ? " · دفعت " + paidText(g) : ""}</span></div><b class="amt-b">${money(totalRC(g), RC())}</b></div>
        <div class="list">${g.map(i => itemRow(i)).join("")}</div>
        <div class="actions" style="margin-top:10px"><button class="btn sm" data-act="pdfBatch" data-batch="${esc(k)}">📄 PDF</button><button class="btn sm" data-act="csvBatch" data-batch="${esc(k)}">📊 Excel</button><button class="btn sm ghost" data-act="undoBatch" data-batch="${esc(k)}">رجّعهم «مستني يترفع»</button></div></section>`; }).join("")
    : `<section class="card"><div class="empty big-empty"><div class="e-ic">🗂</div><b>لسه مفيش حاجة اترفعت</b><p>بعد ما ترفع نفقات من «ارفع» هتلاقيها هنا بتاريخ الرفع.</p></div></section>`;
}
function vReports(){
  const months = [...new Set(S.items.map(i => (i.date || "").slice(0, 7)).filter(Boolean))].sort().reverse();
  const m = S.repM && months.includes(S.repM) ? S.repM : "";
  const list = m ? S.items.filter(i => (i.date || "").startsWith(m)) : S.items, tot = totalRC(list) || 1;
  const byCat = {}; list.forEach(i => { byCat[i.category] = r2((byCat[i.category] || 0) + (inRC(i) ?? 0)); });
  const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const last6 = months.slice(0, 6).reverse(), mt = last6.map(x => totalRC(S.items.filter(i => (i.date || "").startsWith(x)))), mx = Math.max(1, ...mt);
  return `<section class="card"><div class="row-h"><h3>التقارير</h3><select id="repM" class="mini"><option value="">كل الوقت</option>${months.map(x => `<option value="${x}" ${x === m ? "selected" : ""}>${monthName(x)}</option>`).join("")}</select></div>
     <div class="stats in"><div class="stat"><span class="tiny">الإجمالي</span><b>${money(totalRC(list), RC())}</b></div><div class="stat"><span class="tiny">اترفع</span><b>${money(totalRC(list.filter(i => i.status === "submitted")), RC())}</b></div><div class="stat"><span class="tiny">مستني</span><b>${money(totalRC(list.filter(i => i.status !== "submitted")), RC())}</b></div></div></section>
   <section class="card"><h3>حسب الفئة</h3>${cats.length ? `<div class="bars">${cats.map(([k, v]) => `<div class="bar-row"><span class="bl">${catIcon(k)} ${esc(k)}</span><span class="bt"><i style="width:${Math.max(3, v / tot * 100)}%;background:${catColor(k)}"></i></span><span class="bv">${money(v, RC())} <span class="tiny">${Math.round(v / tot * 100)}٪</span></span></div>`).join("")}</div>` : `<div class="empty">مفيش بيانات لسه.</div>`}</section>
   ${last6.length > 1 ? `<section class="card"><h3>آخر الشهور <span class="tiny" style="display:inline">بـ${curName(RC())}</span></h3><div class="cols">${last6.map((x, k) => `<div class="col"><span class="cv">${fmtN(Math.round(mt[k]))}</span><i style="height:${Math.max(4, mt[k] / mx * 120)}px"></i><span class="cl">${new Date(x + "-01T00:00:00").toLocaleDateString("ar-EG", { month: "short" })}</span></div>`).join("")}</div></section>` : ""}`;
}
function vSettings(){
  const c = cfg(), own = isOwner(), imgBytes = S.items.reduce((a, i) => a + (i.hasImg ? +i.imgSize || 0 : 0), 0), dis = own ? "" : "disabled", rc = RC();
  const sw = (k, t, sub) => `<label class="toggle"><span class="grow"><b>${t}</b>${sub ? `<span class="tiny">${sub}</span>` : ""}</span><input type="checkbox" class="sw" data-cfg="${k}" ${c[k] ? "checked" : ""} ${dis}></label>`;
  const payCurs = [...new Set([c.currency, ...(c.currencies || [])])].filter(k => k !== rc);
  return `${own ? "" : `<section class="card note">ده دفتر ${esc(S.book.ownerName || S.book.ownerEmail)} — الإعدادات بيغيّرها هو بس.</section>`}
   <section class="card"><h3>💱 العملات والتحويل</h3>
     <div class="two"><label class="lbl">بتدفع بإيه غالبًا<select id="cCur" ${dis}>${CURRENCIES.map(([k, s, n]) => `<option value="${k}" ${k === c.currency ? "selected" : ""}>${n} (${s})</option>`).join("")}</select></label>
      <label class="lbl">بترفع بإيه<select id="cRCur" ${dis}>${CURRENCIES.map(([k, s, n]) => `<option value="${k}" ${k === rc ? "selected" : ""}>${n} (${s})</option>`).join("")}</select></label></div>
     <div class="tiny" style="margin:12px 0 6px">العملات اللي تظهر في فورم النفقة</div>
     <div class="chips wrap">${CURRENCIES.map(([k, s, n]) => `<label class="chip check"><input type="checkbox" data-curr="${k}" ${(c.currencies || []).includes(k) || k === c.currency || k === rc ? "checked" : ""} ${own && k !== c.currency && k !== rc ? "" : "disabled"}> ${n}</label>`).join("")}</div>
     <div class="tiny" style="margin:14px 0 6px">سعر التحويل</div>
     <div class="seg"><button data-act="rateMode" data-v="auto" aria-pressed="${c.rateMode !== "fixed"}" ${dis}>تلقائي (سعر يوم الدفع)</button><button data-act="rateMode" data-v="fixed" aria-pressed="${c.rateMode === "fixed"}" ${dis}>سعر ثابت</button></div>
     ${c.rateMode === "fixed" ? `<div class="form" data-keep>${payCurs.map(k => `<label>1 ${curName(rc)} = كام ${curName(k)}؟<input data-fx="${k}" inputmode="decimal" value="${c.fixedRates?.[k] || ""}" placeholder="مثلًا 13.20" ${dis}></label>`).join("") || `<p class="tiny">اختار عملة دفع غير عملة الرفع.</p>`}
       ${own && payCurs.length ? `<button class="btn" data-act="saveFx">حفظ الأسعار</button>` : ""}</div>` : `<p class="tiny">كل نفقة بتاخد سعر يوم دفعها أوتوماتيك، وتقدر تعدّله بإيدك جوه النفقة.</p>${payCurs.length ? `<p class="rate-now" id="rateNow">بيجيب سعر النهارده…</p>` : ""}`}</section>
   <section class="card"><h3>🧹 بعد الرفع والتقرير</h3>
     ${sw("deleteImgs", "امسح صور الإيصالات بعد «اترفعت»", "بيوفّر المساحة المجانية — النفقة نفسها بتفضل في السجل")}
     ${sw("askBeforeDelete", "اسألني تاني قبل المسح", "")}
     ${sw("pdfImgs", "حط صور الإيصالات في الـPDF", "كل إيصال في صفحة لوحده بمبلغه وتاريخه")}
     <div class="meter"><span>الصور المحفوظة: <b>${S.items.filter(i => i.hasImg).length}</b> · حوالي <b>${kb(imgBytes)}</b></span><i style="width:${Math.min(100, imgBytes / (50 * 1048576) * 100)}%"></i></div></section>
   <section class="card" data-keep><h3>🪪 بياناتك في التقرير</h3><div class="form">
     <label>اسم الموظف<input id="cEmp" value="${esc(c.empName)}" ${dis}></label>
     <div class="two"><label>الرقم الوظيفي<input id="cNo" value="${esc(c.empNo)}" ${dis} inputmode="numeric"></label><label>الشركة / القسم<input id="cCo" value="${esc(c.company)}" ${dis}></label></div></div>
     ${own ? `<button class="btn primary" data-act="saveInfo">حفظ</button>` : ""}</section>
   <section class="card" data-keep><h3>🏷 الفئات</h3><p class="tiny">كل فئة في سطر.</p>
     <textarea id="cCats" rows="6" ${dis}>${esc((c.cats || DEF_CATS).join("\n"))}</textarea>
     ${own ? `<button class="btn" data-act="saveCats" style="margin-top:8px">حفظ الفئات</button>` : ""}</section>
   ${own ? `<section class="card" data-keep><h3>👥 مين معاك في الدفتر</h3><p class="tiny">اللي تضيف إيميله (جيميل) يقدر يسجّل نفقات ويرفع في دفترك. يدخل من نفس اللينك بحسابه.</p>
     <div class="list">${(S.book.emails || []).map(e => `<div class="mrow"><span dir="ltr">${esc(e)}</span><button class="btn sm ghost" data-act="rmEmail" data-email="${esc(e)}">شيل</button></div>`).join("") || `<p class="tiny">لسه محدش.</p>`}</div>
     <div class="inline"><input id="newEmail" type="email" dir="ltr" placeholder="name@gmail.com"><button class="btn" data-act="addEmail">ضيف</button></div></section>` : ""}
   <section class="card"><div class="actions">${canInstall() ? `<button class="btn" data-act="installApp">📲 ثبّت على الموبايل</button>` : ""}<button class="btn ghost" data-act="logout">خروج</button></div><p class="tiny" style="margin-top:8px">${esc(S.user.email || "")}</p></section>`;
}

/* ================= الأفعال ================= */
async function act(a, b){
  const id = b.dataset.id;
  if (a === "add") return itemModal();
  if (a === "edit") return itemModal(S.items.find(i => i.id === id));
  if (a === "goSubmit") { S.view = "submit"; S.sel = new Set(pending().map(i => i.id)); scrollTo(0, 0); return render(); }
  if (a === "selAll") { S.sel = new Set(pending().map(i => i.id)); return render(); }
  if (a === "selNone") { S.sel = new Set(); return render(); }
  const batchList = () => submitted().filter(i => (i.batch || i.submittedAt?.slice(0, 10)) === b.dataset.batch);
  if (a === "pdf") return makePdf(pending().filter(i => S.sel.has(i.id)));
  if (a === "pdfBatch") return makePdf(batchList(), true);
  if (a === "csv") return makeCsv(pending().filter(i => S.sel.has(i.id)));
  if (a === "csvBatch") return makeCsv(batchList());
  if (a === "markDone") return markDone();
  if (a === "undoBatch") { const list = batchList(); if (!confirm(`ترجّع ${list.length} نفقة لـ «مستني يترفع»؟`)) return;
    const wb = writeBatch(db); list.forEach(i => wb.update(doc(itemsCol(), i.id), { status: "pending", submittedAt: null, batch: null })); return wb.commit().then(() => toast("رجعوا")).catch(err); }
  if (a === "rateMode") return saveCfg({ rateMode: b.dataset.v });
  if (a === "saveFx") { const fx = { ...(cfg().fixedRates || {}) }; root.querySelectorAll("[data-fx]").forEach(x => { const v = toRate(x.value); if (v > 0) fx[x.dataset.fx] = v; else delete fx[x.dataset.fx]; }); return saveCfg({ fixedRates: fx }, "الأسعار اتحفظت"); }
  if (a === "saveInfo") return saveCfg({ empName: val("#cEmp"), empNo: val("#cNo"), company: val("#cCo") }, "اتحفظ");
  if (a === "saveCats") { const cs = [...new Set(val("#cCats").split(/\n+/).map(s => s.trim()).filter(Boolean))].slice(0, 30); if (!cs.length) return toast("لازم فئة واحدة على الأقل"); return saveCfg({ cats: cs }, "الفئات اتحفظت"); }
  if (a === "addEmail") { const e = val("#newEmail").toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return toast("الإيميل مش مظبوط"); if (e === (S.user.email || "").toLowerCase()) return toast("ده إيميلك");
    return updateDoc(bookRef(), { emails: arrayUnion(e) }).then(() => toast("اتضاف — يدخل من نفس اللينك بحسابه")).catch(err); }
  if (a === "rmEmail") { if (!confirm(`تشيل ${b.dataset.email} من الدفتر؟`)) return; return updateDoc(bookRef(), { emails: arrayRemove(b.dataset.email) }).then(() => toast("اتشال")).catch(err); }
  if (a === "installApp") return installApp();
  if (a === "installHide") { store.set("n-install-hide", "1"); return render(); }
  if (a === "reload") return location.reload();
  if (a === "logout") return signOut(auth);
}
document.addEventListener("change", e => {
  const t = e.target; if (!isOwner() || !root.contains(t)) return;
  if (t.matches("[data-cfg]")) saveCfg({ [t.dataset.cfg]: t.checked });
  if (t.id === "cCur") saveCfg({ currency: t.value, currencies: [...new Set([...(cfg().currencies || []), t.value])] }, "اتغيّرت");
  if (t.id === "cRCur") saveCfg({ reportCurrency: t.value, currencies: [...new Set([...(cfg().currencies || []), t.value])] }, "عملة الرفع اتغيّرت — النفقات القديمة بعملة تانية هتحتاج سعر");
  if (t.matches("[data-curr]")) { const s = new Set(cfg().currencies || []); t.checked ? s.add(t.dataset.curr) : s.delete(t.dataset.curr); s.add(cfg().currency); s.add(RC()); saveCfg({ currencies: [...s] }); }
});
const val = s => (root.querySelector(s)?.value || "").trim();
const err = e => { console.error(e); toast(String(e?.code || "").includes("permission") ? "مالكش صلاحية على ده" : "حصلت مشكلة — جرّب تاني"); };
function saveCfg(patch, msg){ const c = { ...cfg(), ...patch }; return updateDoc(bookRef(), { cfg: c }).then(() => msg && toast(msg)).catch(err); }

/* ---------- صور ---------- */
async function loadBitmap(file){ const url = URL.createObjectURL(file);
  try { return await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; }); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); } }
function toJpeg(im, max, q){ let w = im.naturalWidth, h = im.naturalHeight; if (Math.max(w, h) > max) { const k = max / Math.max(w, h); w = Math.round(w * k); h = Math.round(h * k); }
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h); return cv.toDataURL("image/jpeg", q); }
async function compress(file){
  const im = await loadBitmap(file); let out = toJpeg(im, 1400, .62);
  for (let q = .54; out.length > 380000 && q > .3; q -= .08) out = toJpeg(im, 1400, q);
  if (out.length > 380000) out = toJpeg(im, 1000, .5);
  return { full: out, thumb: toJpeg(im, 120, .55) };
}
async function loadImg(id){
  if (S.imgCache[id]) return S.imgCache[id];
  try { const s = await getDoc(imgRef(id)); const d = s.exists() ? s.data().data : null; if (d) S.imgCache[id] = d; return d; } catch (e) { console.error(e); return null; }
}

/* ---------- مصروف بالصوت ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const AR_NUM = {"واحد":1,"وحده":1,"اتنين":2,"اثنين":2,"تلاته":3,"ثلاثه":3,"تلات":3,"اربعه":4,"اربع":4,"خمسه":5,"خمس":5,"سته":6,"ست":6,"سبعه":7,"سبع":7,"تمانيه":8,"ثمانيه":8,"تمن":8,"تسعه":9,"تسع":9,"عشره":10,"عشر":10,
 "حداشر":11,"اتناشر":12,"تلتاشر":13,"اربعتاشر":14,"خمستاشر":15,"ستاشر":16,"سبعتاشر":17,"تمنتاشر":18,"تسعتاشر":19,"عشرين":20,"تلاتين":30,"ثلاثين":30,"اربعين":40,"خمسين":50,"ستين":60,"سبعين":70,"تمانين":80,"ثمانين":80,"تسعين":90,
 "ميه":100,"مايه":100,"مائه":100,"مئه":100,"ميتين":200,"مئتين":200,"تلتميه":300,"ثلاثمائه":300,"ربعميه":400,"اربعمائه":400,"خمسميه":500,"خمسمائه":500,"ستميه":600,"سبعميه":700,"تمنميه":800,"تسعميه":900,"نص":.5};
function parseVoice(txt){
  let t = " " + norm(txt).replace(/جنيه|جنيها|ريال/g, " ") + " ", amount = null; const dm = t.match(/\d+(?:\.\d+)?/);
  if (dm) { amount = +dm[0]; t = t.replace(dm[0], " "); }
  else { let tot = 0, cur = 0, used = []; for (const w0 of t.split(/\s+/)) { const w = w0.replace(/^و(?=\S)/, "").replace(/^ب(?=(?:ال|الف|مي|خمس|تل|ربع|ست|سبع|تمن|تسع))/, "");
      if (["الف","الاف"].includes(w)) { tot += (cur || 1) * 1000; cur = 0; used.push(w0); continue; } if (w === "الفين") { tot += 2000; used.push(w0); continue; } if (AR_NUM[w] != null) { cur += AR_NUM[w]; used.push(w0); } }
    if (tot + cur > 0) { amount = tot + cur; used.forEach(u => { t = t.replace(" " + u + " ", " "); }); } }
  const curWord = /ريال/.test(txt) ? "SAR" : /جني/.test(txt) ? "EGP" : null;
  const title = String(txt).replace(/[0-9٠-٩][0-9٠-٩.,٫٬]*/g, "").replace(/جنيه|جنيها|جنية|ريال/g, "").replace(/\s+/g, " ").trim();
  return { amount, cur: curWord, category: guessCat(txt), title: amount != null && dm == null ? title.split(/\s+/).filter(w => AR_NUM[norm(w).replace(/^و/, "")] == null && !/^(ب?ال?[اأ]لف|ب?الفين)$/.test(norm(w))).join(" ") : title };
}

/* ---------- فورم النفقة ---------- */
function guessCat(text){ const n = norm(text), ws = n.split(/\s+/).map(w => w.replace(/^ال/, "")), cs = cfg().cats || DEF_CATS;
  const own = cs.find(c => n.includes(norm(c))); if (own) return own;
  for (const [c, list] of Object.entries(CAT_WORDS)) if (cs.includes(c) && ws.some(w => list.includes(w))) return c; return null; }
function itemModal(it, dup){
  const isNew = !it || !!dup, c = cfg(), rc = RC();
  const curs = [...new Set([c.currency, rc, ...(c.currencies || []), it?.currency].filter(Boolean))];
  const cats = [...new Set([...(c.cats || DEF_CATS), it?.category].filter(Boolean))];
  let newImg = null, dropImg = false, catSel = it?.category || store.get("n-lastcat") || cats[0], cur = it?.currency || c.currency, catTouched = !!it;
  let rate = it && (it.currency || rc) !== rc && it.rateX ? { rateX: it.rateX, src: it.rateSrc || "date" } : null, rateReq = 0, manualRate = !!(it && it.rateSrc === "manual" && !dup);
  const ov = modal(`<div class="m-head"><h3>${dup ? "نفقة مكررة" : isNew ? "نفقة جديدة" : it.status === "submitted" ? "نفقة (اترفعت)" : "تعديل نفقة"}</h3>
      <span class="m-tools">${SR ? `<button class="icon-btn" id="fMic" title="سجّل بالصوت" aria-label="سجّل بالصوت">${ic("M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3")}</button>` : ""}<button class="icon-btn" data-close aria-label="قفل">${ic("M6 6l12 12M18 6 6 18")}</button></span></div>
    <div class="amt-box"><input id="fAmt" inputmode="decimal" value="${it ? it.amount : ""}" placeholder="0" aria-label="المبلغ" autocomplete="off">
      <select id="fCur" aria-label="العملة">${curs.map(k => `<option value="${k}" ${k === cur ? "selected" : ""}>${curSym(k)}</option>`).join("")}</select></div>
    <div class="conv" id="conv"></div>
    <div class="receipt" id="rcpt"></div>
    <label class="rc-btn"><input type="file" accept="image/*" capture="environment" id="fImg" hidden>${ic("M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z")}<span>${it?.hasImg && !dup ? "غيّر صورة الإيصال" : "صوّر الإيصال"}</span></label>
    <div class="form">
     <label>البيان<input id="fTitle" value="${esc(it?.title || "")}" maxlength="120" placeholder="مثلًا: بنزين للعربية"></label>
     <div><div class="flbl">الفئة</div><div class="chips wrap" id="fCats">${cats.map(k => `<button type="button" class="chip ${k === catSel ? "on" : ""}" data-c="${esc(k)}" style="--c:${catColor(k)}">${catIcon(k)} ${esc(k)}</button>`).join("")}</div></div>
     <div class="two"><label>التاريخ<input id="fDate" type="date" value="${dup ? today() : it?.date || today()}" max="${today()}"></label>
      <label>ملاحظة<input id="fNote" value="${esc(it?.note || "")}" maxlength="200" placeholder="اختياري"></label></div>
    </div>
    <div class="mfoot">${!isNew ? `<button class="btn ghost danger" id="fDel">حذف</button><button class="btn ghost" id="fDup">تكرار</button>` : `<button class="btn" id="fSaveNew">حفظ وجديد</button>`}<button class="btn primary" id="fSave">حفظ</button></div>`);
  const q = s => ov.querySelector(s), box = q("#rcpt");
  // التحويل: كل ما المبلغ/العملة/التاريخ يتغيّر بنعرض القيمة بعملة الرفع، والسعر يتعدّل بإيدك
  const askRate = cu => { const n = toRate(prompt(`1 ${curName(rc)} = كام ${curName(cu)}؟`, rate?.rateX || "")); if (n > 0) { rate = { rateX: n, src: "manual" }; manualRate = true; showConv(); } };
  const showConv = () => { const a = toNum(q("#fAmt").value), cu = q("#fCur").value, el = q("#conv");
    if (cu === rc) { el.innerHTML = ""; return; }
    if (!rate) { el.innerHTML = `<span class="tiny">بيجيب سعر ${curName(cu)}…</span>`; return; }
    el.innerHTML = `<span class="eq">= <b>${a > 0 ? money(a / rate.rateX, rc) : "— " + curSym(rc)}</b></span><button type="button" class="rate-btn" id="rEdit">1 ${curSym(rc)} = ${fmtR(rate.rateX)} ${curSym(cu)} · ${SRC_LBL[rate.src] || ""} ✎</button>`;
    q("#rEdit").onclick = () => askRate(cu); };
  const getRate = async () => { const cu = q("#fCur").value, d = q("#fDate").value || today(); if (cu === rc) { rate = { rateX: 1, src: "same" }; cur = cu; return showConv(); }
    if (manualRate && rate && cu === cur) return showConv(); manualRate = false; cur = cu; rate = null; showConv(); const my = ++rateReq;
    const r = await rateFor(cu, d); if (my !== rateReq || !ov.isConnected) return;
    if (r) { rate = r; return showConv(); }
    q("#conv").innerHTML = `<span class="warn tiny">مش قادر أجيب السعر (مفيش نت؟)</span><button type="button" class="rate-btn" id="rEdit2">اكتب السعر ✎</button>`; q("#rEdit2").onclick = () => askRate(cu); };
  q("#fAmt").oninput = showConv; q("#fCur").onchange = () => { manualRate = false; getRate(); }; q("#fDate").onchange = () => { if (!manualRate) getRate(); };
  if (rate && !dup) showConv(); else getRate();
  const markCat = () => ov.querySelectorAll("#fCats .chip").forEach(x => x.classList.toggle("on", x.dataset.c === catSel));
  q("#fTitle").oninput = () => { if (catTouched) return; const g = guessCat(q("#fTitle").value); if (g && g !== catSel) { catSel = g; markCat(); } };
  ov.querySelectorAll("#fCats .chip").forEach(x => x.onclick = () => { catSel = x.dataset.c; catTouched = true; markCat(); });
  // الصورة
  const showImg = src => { box.innerHTML = `<img src="${src}" alt="صورة الإيصال"><button type="button" class="icon-btn rm" id="fRm" title="شيل الصورة">${ic("M6 6l12 12M18 6 6 18")}</button>`; box.classList.add("has");
    q("#fRm").onclick = () => { newImg = null; dropImg = true; box.innerHTML = ""; box.classList.remove("has"); }; };
  if (it?.hasImg && !dup) { box.classList.add("has"); box.innerHTML = it.thumb ? `<img src="${it.thumb}" alt="" class="blur">` : `<div class="tiny">بيحمّل الإيصال…</div>`;
    loadImg(it.id).then(d => { if (d && ov.isConnected && !newImg && !dropImg) showImg(d); }); }
  else if (it?.imgDeleted && !dup) box.innerHTML = `<div class="tiny gone">🗑 صورة الإيصال اتمسحت بعد الرفع</div>`;
  q("#fImg").onchange = async () => { const f = q("#fImg").files[0]; if (!f) return; box.classList.add("has"); box.innerHTML = `<div class="tiny">بيصغّر الصورة…</div>`;
    try { newImg = await compress(f); dropImg = false; showImg(newImg.full); toast(`الإيصال جاهز — ${kb(newImg.full.length * .75)}`); } catch (e) { console.error(e); box.innerHTML = `<div class="tiny warn">الصورة ما اتقرتش — جرّب صورة تانية</div>`; } };
  // المايك
  if (SR) q("#fMic").onclick = () => { const btn = q("#fMic"); if (S.rec) { try { S.rec.stop(); } catch (_) {} return; }
    const rec = new SR(); S.rec = rec; rec.lang = "ar-EG"; rec.interimResults = false; btn.classList.add("rec-on"); toast("🎤 اتكلّم… مثلًا: بنزين 500 جنيه");
    rec.onresult = e => { const t = e.results[0][0].transcript, r = parseVoice(t);
      if (r.title) q("#fTitle").value = r.title; if (r.amount != null) q("#fAmt").value = r.amount;
      if (r.cur && curs.includes(r.cur)) q("#fCur").value = r.cur; if (r.category) { catSel = r.category; catTouched = true; markCat(); }
      manualRate = false; getRate(); toast(r.amount != null ? `سمعت: «${t}» — راجع واحفظ` : `سمعت: «${t}» — اكتب المبلغ`); };
    rec.onerror = e => toast(e.error === "not-allowed" ? "اسمح للموقع يستخدم المايك" : "ماسمعتش — جرّب تاني");
    rec.onend = () => { S.rec = null; btn.classList.remove("rec-on"); }; try { rec.start(); } catch (_) { S.rec = null; btn.classList.remove("rec-on"); } };
  // حفظ
  const save = async again => {
    const amount = toNum(q("#fAmt").value), cu = q("#fCur").value, date = q("#fDate").value || today(), title = q("#fTitle").value.trim() || catSel;
    if (!(amount > 0)) { q("#fAmt").focus(); return toast("اكتب المبلغ"); }
    if (cu !== rc && !rate) return toast("استنى السعر ثانية — أو اكتبه بإيدك");
    if (!newImg && !(it?.hasImg && !dup && !dropImg) && !(it?.imgDeleted && !dup) && !confirm("مفيش صورة إيصال — تحفظ من غيرها؟")) return;
    const iid = isNew ? nid() : it.id, ref = doc(itemsCol(), iid), rX = cu === rc ? 1 : rate.rateX;
    const data = { title, amount, currency: cu, rcur: rc, rateX: r4(rX), rateSrc: cu === rc ? "same" : rate.src, amountR: r2(amount / rX), date, month: date.slice(0, 7), category: catSel, note: q("#fNote").value.trim(), updatedAt: new Date().toISOString() };
    q("#fSave").disabled = true;
    try {
      if (newImg) { await setDoc(imgRef(iid), { data: newImg.full, at: new Date().toISOString() }); S.imgCache[iid] = newImg.full; Object.assign(data, { hasImg: true, imgSize: Math.round(newImg.full.length * .75), thumb: newImg.thumb, imgDeleted: false }); }
      else if (dropImg && it?.hasImg && !dup) { await deleteDoc(imgRef(iid)).catch(() => {}); delete S.imgCache[iid]; Object.assign(data, { hasImg: false, imgSize: 0, thumb: deleteField() }); }
      if (isNew) await setDoc(ref, { ...data, hasImg: !!newImg, status: "pending", by: S.user.uid, byName: S.user.displayName || "", createdAt: new Date().toISOString() });
      else await updateDoc(ref, data);
      store.set("n-lastcat", catSel); close(ov); toast(isNew ? `اتسجّلت ✅${cu !== rc ? " = " + money(data.amountR, rc) : ""}` : "اتعدّلت");
      if (again) itemModal();
    } catch (e) { q("#fSave").disabled = false; err(e); }
  };
  q("#fSave").onclick = () => save(false);
  if (isNew) q("#fSaveNew").onclick = () => save(true);
  else { q("#fDup").onclick = () => { close(ov); itemModal(it, true); };
    q("#fDel").onclick = async () => { if (!confirm(`تحذف «${it.title}»؟`)) return;
      try { if (it.hasImg) await deleteDoc(imgRef(it.id)).catch(() => {}); await deleteDoc(doc(itemsCol(), it.id)); close(ov); toast("اتحذفت"); } catch (e) { err(e); } }; }
  if (isNew && !dup) setTimeout(() => q("#fAmt").focus(), 250);
}

/* ---------- اترفعت: نقل للسجل + مسح الصور ---------- */
async function markDone(){
  const list = pending().filter(i => S.sel.has(i.id)); if (!list.length) return;
  const c = cfg(), withImg = list.filter(i => i.hasImg), del = c.deleteImgs && withImg.length;
  if (!confirm(`تعلّم ${list.length} نفقة (${money(totalRC(list), RC())}) إنها اترفعت؟${del ? `\n\nوهيتمسح ${withImg.length} صورة إيصال (${kb(withImg.reduce((a, i) => a + (+i.imgSize || 0), 0))}). اتأكد إنك طلّعت الـPDF الأول.` : ""}`)) return;
  if (del && c.askBeforeDelete && !confirm("متأكد؟ الصور مش هترجع تاني بعد المسح.")) return;
  const at = new Date().toISOString(), batch = at.slice(0, 16).replace("T", " ");
  try {
    const items = list.map(i => ({ ref: doc(itemsCol(), i.id), patch: { status: "submitted", submittedAt: at, batch, ...(del && i.hasImg ? { hasImg: false, imgSize: 0, imgDeleted: true, thumb: deleteField() } : {}) } }));
    for (let k = 0; k < items.length; k += 200) { const wb = writeBatch(db); items.slice(k, k + 200).forEach(x => wb.update(x.ref, x.patch)); await wb.commit(); }
    if (del) for (let k = 0; k < withImg.length; k += 200) { const wb = writeBatch(db); withImg.slice(k, k + 200).forEach(i => { wb.delete(imgRef(i.id)); delete S.imgCache[i.id]; }); await wb.commit(); }
    S.sel = new Set(); toast(`اترفعوا ✅${del ? ` واتمسحت ${withImg.length} صورة` : ""}`); S.view = "history"; scrollTo(0, 0); render();
  } catch (e) { err(e); }
}

/* ---------- تقرير PDF (نافذة الطباعة ← حفظ كـ PDF) ---------- */
async function makePdf(list, old){
  if (!list.length) return toast("اختار نفقات الأول"); const c = cfg(), rc = RC();
  list = [...list].sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  const need = c.pdfImgs ? list.filter(i => i.hasImg) : [];
  if (need.length) toast(`بيجهّز ${need.length} إيصال…`);
  const imgs = {}; await Promise.all(need.map(async i => { imgs[i.id] = await loadImg(i.id); }));
  const n = k => list.indexOf(k) + 1, foreign = list.filter(i => (i.currency || rc) !== rc), multi = foreign.length > 0;
  const fxNames = [...new Set(foreign.map(i => curName(i.currency)))].join(" / ");
  document.getElementById("printRoot").innerHTML = `<div class="rep">
    <div class="rh"><div><h1>تقرير نفقات عمل</h1><div class="rs">${esc(c.empName || S.user.displayName || "")}${c.empNo ? " · رقم " + esc(c.empNo) : ""}${c.company ? " · " + esc(c.company) : ""}</div>
      <div class="rs">من ${fmtDate(list[0].date)} إلى ${fmtDate(list[list.length - 1].date)} · ${list.length} نفقة · العملة: ${curName(rc)}${old ? " · اترفع " + fmtDate(list[0].submittedAt?.slice(0, 10)) : ""}</div></div><div class="rl">${LOGO}</div></div>
    <table><thead><tr><th>#</th><th>التاريخ</th><th class="t">البيان</th><th>الفئة</th>${multi ? "<th>المدفوع</th><th>السعر</th>" : ""}<th>المبلغ (${curSym(rc)})</th><th>إيصال</th></tr></thead><tbody>
    ${list.map(i => { const v = inRC(i), oth = (i.currency || rc) !== rc; return `<tr><td>${n(i)}</td><td>${esc(i.date)}</td><td class="t">${esc(i.title)}${i.note ? `<div class="nt">${esc(i.note)}</div>` : ""}</td><td>${esc(i.category || "")}</td>${multi ? `<td class="a">${money(i.amount, i.currency || rc)}</td><td class="r">${oth && i.rateX ? fmtR(i.rateX) : "—"}</td>` : ""}<td class="a">${v == null ? "؟" : money(v, rc)}</td><td>${imgs[i.id] ? "✔︎ مرفق #" + n(i) : i.imgDeleted ? "اتمسح" : i.hasImg ? "✔︎" : "—"}</td></tr>`; }).join("")}
    </tbody><tfoot><tr><td colspan="${multi ? 6 : 4}" class="t">الإجمالي (${curName(rc)})${multi ? ` <span class="nt">— المدفوع: ${paidText(list)}</span>` : ""}</td><td class="a">${money(totalRC(list), rc)}</td><td></td></tr></tfoot></table>
    ${multi ? `<p class="fx">السعر = كام ${fxNames} مقابل 1 ${curName(rc)}، ${[...new Set(foreign.map(i => ({ date: "بسعر يوم الدفع", today: "بسعر يوم التسجيل", fixed: "بالسعر الثابت المعتمد", manual: "بسعر مكتوب يدويًا" })[i.rateSrc] || "بسعر يوم الدفع"))].join(" / ")}.</p>` : ""}
    <div class="sig"><div>توقيع الموظف: ..................</div><div>اعتماد المدير: ..................</div></div>
    ${list.filter(i => imgs[i.id]).map(i => `<div class="rcp"><div class="rcp-h">إيصال #${n(i)} — ${esc(i.title)} · ${money(i.amount, i.currency || rc)}${(i.currency || rc) !== rc && inRC(i) != null ? " = " + money(inRC(i), rc) : ""} · ${esc(i.date)}</div><img src="${imgs[i.id]}" alt=""></div>`).join("")}
  </div>`;
  await Promise.all([...document.querySelectorAll("#printRoot img")].map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; })));
  const t = document.title; document.title = `نفقات ${c.empName || ""} ${today()}`.trim();
  // على الموبايل الطباعة مش بتستنى — محتوى التقرير بيفضل (مخفي على الشاشة) لحد التقرير الجاي
  setTimeout(() => { window.print(); setTimeout(() => { document.title = t; }, 60e3); }, 150);
}
/* ---------- Excel (CSV بيتفتح في إكسل وجوجل شيتس) ---------- */
function makeCsv(list){
  if (!list.length) return toast("اختار نفقات الأول"); const rc = RC();
  list = [...list].sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  const cell = v => { const s = String(v ?? ""); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const rows = [["#","التاريخ","البيان","الفئة","المبلغ المدفوع","العملة المدفوعة","السعر (مقابل 1 " + curSym(rc) + ")","المبلغ بـ" + curName(rc),"ملاحظة","إيصال"]];
  list.forEach((i, k) => rows.push([k + 1, i.date, i.title, i.category, i.amount, i.currency || rc, (i.currency || rc) === rc ? 1 : i.rateX || "", inRC(i) ?? "", i.note || "", i.hasImg ? "مرفق" : i.imgDeleted ? "اتمسح" : "لا"]));
  rows.push(["","","الإجمالي","","","","",totalRC(list),"",""]);
  const blob = new Blob(["﻿" + rows.map(r => r.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `nafaqat-${today()}.csv`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast("نزل ملف Excel");
}

/* ================= تثبيت + تحديث ================= */
let installEvt = null;
const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const canInstall = () => !isStandalone() && (!!installEvt || isIOS());
addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; if (S.user) render(); });
addEventListener("appinstalled", () => { installEvt = null; store.set("n-install-hide", "1"); toast("اتثبّت ✅"); render(); });
function installCard(){ if (!canInstall() || store.get("n-install-hide") === "1") return "";
  return `<section class="card install"><span class="i-ic">📲</span><div class="grow"><b>ثبّت «نفقات» على موبايلك</b><span class="tiny">يفتح كتطبيق والكاميرا قريبة منك.</span></div><button class="btn sm primary" data-act="installApp">ثبّت</button><button class="btn sm ghost" data-act="installHide" aria-label="بعدين">✕</button></section>`; }
function installApp(){
  if (installEvt) { const e = installEvt; installEvt = null; e.prompt(); return e.userChoice.then(r => { if (r.outcome === "accepted") store.set("n-install-hide", "1"); render(); }).catch(() => {}); }
  modal(`<div class="m-head"><h3>ثبّت «نفقات»</h3><span class="m-tools"><button class="icon-btn" data-close>${ic("M6 6l12 12M18 6 6 18")}</button></span></div>
   <ol class="steps">${isIOS() ? `<li>افتح الموقع من <b>Safari</b>.</li><li>دوس زرار <b>المشاركة</b> ⬆︎ تحت.</li><li>اختار <b>«إضافة إلى الشاشة الرئيسية»</b> ثم «إضافة».</li>` : `<li>افتح الموقع من <b>Chrome</b>.</li><li>دوس النقط التلاتة ⋮ فوق.</li><li>اختار <b>«تثبيت التطبيق»</b>.</li>`}</ol>
   <button class="btn primary" data-close style="width:100%">تمام</button>`); }
let updShown = false, updLast = 0;
async function checkUpdate(force){ if (updShown || !APP_V || location.protocol !== "https:") return; const now = Date.now(); if (!force && now - updLast < 60e3) return; updLast = now;
  try { const h = await (await fetch("./index.html?u=" + now, { cache: "no-store" })).text(); const m = /app\.js\?v=(\d+)/.exec(h); if (m && +m[1] > APP_V) showUpdate(); } catch (_) {} }
function showUpdate(){ if (updShown) return; updShown = true; const b = document.createElement("div"); b.className = "upd-bar";
  b.innerHTML = `<span>✨ في تحديث جديد</span><button class="btn sm primary">حدّث</button><button class="btn sm ghost" aria-label="بعدين">✕</button>`;
  const [u, l] = b.querySelectorAll("button"); u.onclick = () => location.reload(); l.onclick = () => { b.remove(); updShown = false; updLast = Date.now() + 30 * 60e3; };
  document.body.appendChild(b); }
document.addEventListener("visibilitychange", () => { if (!document.hidden) checkUpdate(); });
setInterval(() => { if (!document.hidden) checkUpdate(true); }, 15 * 60e3); setTimeout(() => checkUpdate(true), 20e3);

/* ================= نافذة + رسالة ================= */
function modal(html){ const ov = document.createElement("div"); ov.className = "overlay"; ov.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  ov.addEventListener("click", e => { if (e.target === ov || e.target.closest("[data-close]")) close(ov); }); document.body.appendChild(ov); document.body.classList.add("noscroll"); return ov; }
function close(ov){ ov.remove(); if (!document.querySelector(".overlay")) document.body.classList.remove("noscroll"); }
let tt; function toast(m){ let t = document.querySelector(".toast"); if (!t) { t = document.createElement("div"); t.className = "toast"; document.body.appendChild(t); } t.textContent = m; t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), 3400); }

if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("./sw.js").catch(() => {});
