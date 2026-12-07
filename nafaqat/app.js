/* «نفقات الشغل» — سجّل اللي اشتريته للشغل بصورة الإيصال، وارفعه للشركة، والصور تتمسح بعد الرفع عشان المساحة المجانية.
   البيانات: wbooks/{uid صاحب الدفتر}  ← الإعدادات + الأعضاء (emails)
             wbooks/{id}/items/{id}    ← النفقة (من غير الصورة)
             wbooks/{id}/imgs/{id}     ← صورة الإيصال لوحدها (بتتحمّل وقت الحاجة بس وتتمسح بعد الرفع) */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, onSnapshot, getDoc, setDoc, updateDoc, deleteDoc, writeBatch, query, where, arrayUnion, arrayRemove } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "../firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
const root = document.getElementById("root");

/* ================= أدوات ================= */
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const r2 = n => Math.round((+n || 0) * 100) / 100;
const AR = { "٠":"0","١":"1","٢":"2","٣":"3","٤":"4","٥":"5","٦":"6","٧":"7","٨":"8","٩":"9","٫":".","،":",","٬":"," };
const toNum = t => r2(String(t || "").replace(/[٠-٩٫،٬]/g, c => AR[c]).replace(/(\d)[,](\d{3})(?!\d)/g, "$1$2").replace(",", "."));
const ymd = d => { d = new Date(d); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const today = () => ymd(new Date());
const fmtDate = d => d ? new Date(d + "T00:00:00").toLocaleDateString("ar-EG", { day: "numeric", month: "short", year: "numeric" }) : "";
const store = { get(k){ try{ return localStorage.getItem(k); }catch(_){ return null; } }, set(k,v){ try{ localStorage.setItem(k,v); }catch(_){} } };
const nid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const kb = n => n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";

const CURRENCIES = [["SAR","ر.س","ريال سعودي"],["EGP","ج.م","جنيه مصري"],["AED","د.إ","درهم إماراتي"],["KWD","د.ك","دينار كويتي"],["USD","$","دولار"],["EUR","€","يورو"],["CNY","¥","يوان صيني"]];
const curSym = c => (CURRENCIES.find(x => x[0] === c) || [c, c])[1];
const money = (n, c) => r2(n).toLocaleString("ar-EG", { maximumFractionDigits: 2 }) + " " + curSym(c || cfg().currency);
const DEF_CATS = ["وقود","مواصلات","وجبات","إقامة","أدوات ومستلزمات","اتصالات وإنترنت","طباعة وأوراق","ضيافة","أخرى"];
const DEF_CFG = { currency: "SAR", currencies: ["SAR"], cats: DEF_CATS, deleteImgs: true, pdfImgs: true, askBeforeDelete: true, empName: "", company: "", empNo: "" };

/* ================= الحالة ================= */
const S = { user: null, myBook: null, shared: [], bookId: null, book: null, items: [], loaded: false, view: "home", unsubs: [], bookUnsubs: [], sel: new Set(), imgCache: {} };
const cfg = () => ({ ...DEF_CFG, ...(S.book?.cfg || {}) });
const isOwner = () => S.book && S.user && S.book.owner === S.user.uid;
const bookRef = id => doc(db, "wbooks", id || S.bookId);
const itemsCol = () => collection(db, "wbooks", S.bookId, "items");
const imgRef = id => doc(db, "wbooks", S.bookId, "imgs", id);
const pending = () => S.items.filter(i => i.status !== "submitted");
const submitted = () => S.items.filter(i => i.status === "submitted");
const sumBy = list => { const o = {}; list.forEach(i => { const c = i.currency || cfg().currency; o[c] = r2((o[c] || 0) + (+i.amount || 0)); }); return o; };
const sumText = list => { const o = sumBy(list), ks = Object.keys(o); return ks.length ? ks.map(c => money(o[c], c)).join(" + ") : money(0); };

/* ================= الثيم ================= */
function applyTheme(){ const t = store.get("n-theme"); if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; }
applyTheme();

/* ================= الدخول والدفاتر ================= */
onAuthStateChanged(auth, async u => {
  [...S.unsubs, ...S.bookUnsubs].forEach(f => f()); S.unsubs = []; S.bookUnsubs = [];
  Object.assign(S, { user: u, myBook: null, shared: [], bookId: null, book: null, items: [], loaded: false, sel: new Set(), imgCache: {} });
  if (!u) return renderLogin();
  render();
  // دفتري: رقمه = رقم حسابي. لو مش موجود بنعمله أول مرة
  const mine = bookRef(u.uid);
  try { const s = await getDoc(mine); if (!s.exists()) await setDoc(mine, { owner: u.uid, ownerName: u.displayName || "", ownerEmail: (u.email || "").toLowerCase(), emails: [], cfg: { ...DEF_CFG, empName: u.displayName || "" }, createdAt: new Date().toISOString() }); }
  catch (e) { console.error(e); toast("مش قادر أفتح الدفتر — جرّب تاني"); }
  S.unsubs.push(onSnapshot(mine, s => { S.myBook = s.exists() ? { id: s.id, ...s.data() } : null; pickBook(); }, e => console.error(e)));
  // الدفاتر اللي صحابها ضافوني فيها بالإيميل
  if (u.email) S.unsubs.push(onSnapshot(query(collection(db, "wbooks"), where("emails", "array-contains", u.email.toLowerCase())),
    s => { S.shared = s.docs.map(d => ({ id: d.id, ...d.data() })); pickBook(); }, e => console.error(e)));
});
function pickBook(){
  const want = store.get("n-book"), all = books();
  const id = all.some(b => b.id === want) ? want : S.myBook?.id || all[0]?.id || null;
  if (id !== S.bookId) openBook(id); else { S.book = all.find(b => b.id === id) || null; render(); }
}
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
function renderLogin(){
  root.innerHTML = `<div class="center"><div class="hero"><div class="logo big">ن</div>
    <h2>نفقات الشغل</h2><p class="muted">سجّل اللي اشتريته للشغل بصورة الإيصال، وطلّع تقرير PDF ترفعه للشركة.</p>
    <button class="google" id="login"><svg width="20" height="20" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>ادخل بحساب جوجل</button>
    <p class="tiny" style="margin-top:14px">النفقات بتاعتك محدش يشوفها غير اللي إنت تضيفه.</p></div></div>`;
  root.querySelector("#login").onclick = async () => { const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" });
    try { await signInWithPopup(auth, p); } catch (e) { if (String(e.code).includes("popup")) signInWithRedirect(auth, p); else { console.error(e); toast("ما قدرناش نسجّل الدخول"); } } };
}

/* ================= الهيكل ================= */
const NAV = [["home","النفقات","🧾"],["submit","ارفع","📤"],["history","اللي اترفع","🗂"],["settings","الإعدادات","⚙"]];
function render(){
  if (!S.user) return;
  const ae = document.activeElement; if (ae && root.contains(ae) && /INPUT|TEXTAREA|SELECT/.test(ae.tagName) && ae.closest("[data-keep]")) return;
  const bs = books();
  const view = !S.book ? `<div class="card center-t"><p class="muted">بيحمّل الدفتر…</p></div>` : !S.loaded ? `<div class="card center-t"><p class="muted">بيحمّل النفقات…</p></div>`
    : ({ home: vHome, submit: vSubmit, history: vHistory, settings: vSettings }[S.view] || vHome)();
  root.innerHTML = `<div class="wrap">
   <header class="top"><div class="logo">ن</div><h1>نفقات الشغل${bs.length > 1 ? `<select id="bookPick" class="book-pick" aria-label="الدفتر">${bs.map(b => `<option value="${b.id}" ${b.id === S.bookId ? "selected" : ""}>${b.id === S.user.uid ? "دفتري" : "دفتر " + esc(b.ownerName || b.ownerEmail || "")}</option>`).join("")}</select>` : ""}</h1>
    <button class="icon-btn" id="theme" title="الوضع">◐</button>${S.user.photoURL ? `<img class="avatar" src="${esc(S.user.photoURL)}" alt="" referrerpolicy="no-referrer">` : ""}</header>
   ${view}</div>
   <nav class="tabbar">${NAV.map(([k, l, i]) => `<button data-go="${k}" ${S.view === k ? 'aria-current="page"' : ""}><span>${i}</span>${l}${k === "submit" && pending().length ? `<b class="badge">${pending().length}</b>` : ""}</button>`).join("")}</nav>
   ${S.view === "home" && S.book ? `<button class="fab" data-act="add" aria-label="نفقة جديدة">＋</button>` : ""}`;
  root.querySelectorAll("[data-go]").forEach(b => b.onclick = () => { S.view = b.dataset.go; if (S.view === "submit" && !S.sel.size) S.sel = new Set(pending().map(i => i.id)); scrollTo(0, 0); render(); });
  root.querySelector("#theme").onclick = () => { const d = document.documentElement.dataset.theme === "dark" || (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches); store.set("n-theme", d ? "light" : "dark"); applyTheme(); };
  const bp = root.querySelector("#bookPick"); if (bp) bp.onchange = () => { store.set("n-book", bp.value); openBook(bp.value); };
  root.querySelectorAll("[data-act]").forEach(b => b.onclick = e => act(b.dataset.act, b, e));
  wire();
}
let wire = () => {};

/* ================= الشاشات ================= */
function itemRow(i, selectable){
  return `<div class="row ${i.status === "submitted" ? "done" : ""}">
    ${selectable ? `<input type="checkbox" class="pick" data-id="${i.id}" ${S.sel.has(i.id) ? "checked" : ""} aria-label="اختار">` : ""}
    <button class="row-main" data-act="edit" data-id="${i.id}">
      <span class="ii">${i.hasImg ? "🧾" : i.imgDeleted ? "🗑" : "✏️"}</span>
      <span class="grow"><b>${esc(i.title)}</b><span class="tiny">${fmtDate(i.date)} · ${esc(i.category || "")}${i.byName && i.by !== S.user.uid ? " · " + esc(i.byName) : ""}${!i.hasImg && !i.imgDeleted ? ' · <span class="warn">من غير إيصال</span>' : ""}</span></span>
      <span class="amt">${money(i.amount, i.currency)}</span></button></div>`;
}
function vHome(){
  const p = pending();
  return `<section class="card hero-s"><div class="tiny">مستني يترفع</div><div class="kpi">${sumText(p)}</div>
     <div class="tiny">${p.length} نفقة${p.filter(i => !i.hasImg).length ? ` · ${p.filter(i => !i.hasImg).length} من غير إيصال` : ""}</div>
     ${p.length ? `<button class="btn primary" data-go2="submit" style="margin-top:12px">📤 ارفعهم</button>` : ""}</section>
   <section class="card"><div class="row-h"><h3>النفقات اللي لسه ما اترفعتش</h3></div>
     ${p.length ? `<div class="list">${p.map(i => itemRow(i)).join("")}</div>` : `<div class="empty"><p>مفيش نفقات مستنية.</p><p class="tiny">دوس ＋ وسجّل أول نفقة بصورة الإيصال.</p></div>`}</section>`;
}
wire = () => { root.querySelectorAll("[data-go2]").forEach(b => b.onclick = () => { S.view = b.dataset.go2; if (S.view === "submit") S.sel = new Set(pending().map(i => i.id)); render(); });
  root.querySelectorAll(".pick").forEach(c => c.onchange = () => { c.checked ? S.sel.add(c.dataset.id) : S.sel.delete(c.dataset.id); render(); }); };

function vSubmit(){
  const p = pending(); [...S.sel].forEach(id => { if (!p.some(i => i.id === id)) S.sel.delete(id); });
  const chosen = p.filter(i => S.sel.has(i.id)), c = cfg(), imgs = chosen.filter(i => i.hasImg).length;
  return `<section class="card"><div class="row-h"><h3>ارفع النفقات</h3><span class="actions"><button class="btn sm" data-act="selAll">الكل</button><button class="btn sm" data-act="selNone">ولا حاجة</button></span></div>
     ${p.length ? `<div class="list">${p.map(i => itemRow(i, true)).join("")}</div>` : `<div class="empty"><p>مفيش نفقات مستنية.</p></div>`}</section>
   ${p.length ? `<section class="card sticky-sum"><div class="tiny">المختار: ${chosen.length} نفقة</div><div class="kpi">${sumText(chosen)}</div>
     <ol class="steps"><li><b>طلّع التقرير</b> — PDF فيه الجدول${c.pdfImgs ? " وصور الإيصالات" : ""}، ترفعه على سيستم الشغل.</li>
       <li><b>دوس «اترفعت»</b> — النفقات تتنقل لـ «اللي اترفع»${c.deleteImgs && imgs ? ` و<b>${imgs} صورة إيصال تتمسح</b> عشان المساحة` : ""}.</li></ol>
     <div class="actions"><button class="btn primary" data-act="pdf" ${chosen.length ? "" : "disabled"}>📄 PDF</button><button class="btn" data-act="markDone" ${chosen.length ? "" : "disabled"}>✅ اترفعت</button></div></section>` : ""}`;
}

function vHistory(){
  const groups = {}; submitted().forEach(i => { const k = i.batch || i.submittedAt?.slice(0, 10) || "?"; (groups[k] = groups[k] || []).push(i); });
  const ks = Object.keys(groups).sort().reverse();
  return ks.length ? ks.map(k => { const g = groups[k], at = g[0].submittedAt?.slice(0, 10);
      return `<section class="card"><div class="row-h"><h3>اترفع ${fmtDate(at)}</h3><span class="tiny">${g.length} نفقة · ${sumText(g)}</span></div>
        <div class="list">${g.map(i => itemRow(i)).join("")}</div>
        <div class="actions" style="margin-top:10px"><button class="btn sm" data-act="pdfBatch" data-batch="${esc(k)}">📄 PDF</button><button class="btn sm ghost" data-act="undoBatch" data-batch="${esc(k)}">رجّعهم «مستني يترفع»</button></div></section>`; }).join("")
    : `<section class="card"><div class="empty"><p>لسه مفيش حاجة اترفعت.</p></div></section>`;
}

function vSettings(){
  const c = cfg(), own = isOwner(), imgBytes = S.items.reduce((a, i) => a + (i.hasImg ? +i.imgSize || 0 : 0), 0);
  const sw = (k, t, sub) => `<label class="toggle"><span class="grow"><b>${t}</b>${sub ? `<span class="tiny">${sub}</span>` : ""}</span><input type="checkbox" data-cfg="${k}" ${c[k] ? "checked" : ""} ${own ? "" : "disabled"}></label>`;
  return `${own ? "" : `<section class="card"><p class="tiny">ده دفتر ${esc(S.book.ownerName || S.book.ownerEmail)} — الإعدادات بيغيّرها هو بس.</p></section>`}
   <section class="card" data-keep><h3>بياناتك في التقرير</h3><div class="form">
     <label>اسم الموظف<input id="cEmp" value="${esc(c.empName)}" ${own ? "" : "disabled"}></label>
     <label>الرقم الوظيفي<input id="cNo" value="${esc(c.empNo)}" ${own ? "" : "disabled"} inputmode="numeric"></label>
     <label>الشركة / القسم<input id="cCo" value="${esc(c.company)}" ${own ? "" : "disabled"}></label></div>
     ${own ? `<button class="btn primary" data-act="saveInfo">حفظ</button>` : ""}</section>
   <section class="card"><h3>العملة</h3>
     <label class="lbl">العملة الافتراضية<select id="cCur" ${own ? "" : "disabled"}>${CURRENCIES.map(([k, s, n]) => `<option value="${k}" ${k === c.currency ? "selected" : ""}>${n} (${s})</option>`).join("")}</select></label>
     <div class="tiny" style="margin:10px 0 6px">العملات اللي تظهر في فورم النفقة:</div>
     <div class="chips">${CURRENCIES.map(([k, s, n]) => `<label class="chip"><input type="checkbox" data-curr="${k}" ${(c.currencies || []).includes(k) || k === c.currency ? "checked" : ""} ${own && k !== c.currency ? "" : "disabled"}> ${n}</label>`).join("")}</div></section>
   <section class="card"><h3>بعد الرفع والتقرير</h3>
     ${sw("deleteImgs", "امسح صور الإيصالات بعد «اترفعت»", "بيوفّر المساحة المجانية — النفقة نفسها بتفضل في السجل")}
     ${sw("askBeforeDelete", "اسألني قبل ما أمسح الصور", "")}
     ${sw("pdfImgs", "حط صور الإيصالات في الـPDF", "كل إيصال تحت الجدول بمبلغه وتاريخه")}
     <p class="tiny" style="margin-top:8px">الصور الموجودة دلوقتي: ${S.items.filter(i => i.hasImg).length} صورة · حوالي ${kb(imgBytes)}</p></section>
   <section class="card" data-keep><h3>الفئات</h3><p class="tiny">كل فئة في سطر.</p>
     <textarea id="cCats" rows="6" ${own ? "" : "disabled"}>${esc((c.cats || DEF_CATS).join("\n"))}</textarea>
     ${own ? `<button class="btn" data-act="saveCats">حفظ الفئات</button>` : ""}</section>
   ${own ? `<section class="card" data-keep><h3>مين معاك في الدفتر</h3><p class="tiny">اللي تضيف إيميله (جيميل) يقدر يسجّل نفقات ويشوف الدفتر ويرفع. يدخل من نفس اللينك بحسابه.</p>
     <div class="list">${(S.book.emails || []).map(e => `<div class="row"><span class="grow" dir="ltr" style="text-align:left">${esc(e)}</span><button class="btn sm ghost" data-act="rmEmail" data-email="${esc(e)}">شيل</button></div>`).join("") || `<p class="tiny">لسه محدش.</p>`}</div>
     <div class="inline"><input id="newEmail" type="email" dir="ltr" placeholder="name@gmail.com"><button class="btn" data-act="addEmail">ضيف</button></div></section>` : ""}
   <section class="card"><div class="actions"><button class="btn ghost" data-act="logout">خروج</button></div><p class="tiny" style="margin-top:8px">${esc(S.user.email || "")}</p></section>`;
}

/* ================= الأفعال ================= */
async function act(a, b){
  const id = b.dataset.id;
  if (a === "add") return itemModal();
  if (a === "edit") return itemModal(S.items.find(i => i.id === id));
  if (a === "selAll") { S.sel = new Set(pending().map(i => i.id)); return render(); }
  if (a === "selNone") { S.sel = new Set(); return render(); }
  if (a === "pdf") return makePdf(pending().filter(i => S.sel.has(i.id)));
  if (a === "pdfBatch") return makePdf(submitted().filter(i => (i.batch || i.submittedAt?.slice(0, 10)) === b.dataset.batch), true);
  if (a === "markDone") return markDone();
  if (a === "undoBatch") { const list = submitted().filter(i => (i.batch || i.submittedAt?.slice(0, 10)) === b.dataset.batch); if (!confirm(`ترجّع ${list.length} نفقة لـ «مستني يترفع»؟`)) return;
    const wb = writeBatch(db); list.forEach(i => wb.update(doc(itemsCol(), i.id), { status: "pending", submittedAt: null, batch: null })); return wb.commit().then(() => toast("رجعوا")).catch(err); }
  if (a === "saveInfo") return saveCfg({ empName: val("#cEmp"), empNo: val("#cNo"), company: val("#cCo") }, "اتحفظ");
  if (a === "saveCats") { const cs = [...new Set(val("#cCats").split(/\n+/).map(s => s.trim()).filter(Boolean))].slice(0, 30); if (!cs.length) return toast("لازم فئة واحدة على الأقل"); return saveCfg({ cats: cs }, "الفئات اتحفظت"); }
  if (a === "addEmail") { const e = val("#newEmail").toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return toast("الإيميل مش مظبوط"); if (e === (S.user.email || "").toLowerCase()) return toast("ده إيميلك");
    return updateDoc(bookRef(), { emails: arrayUnion(e) }).then(() => toast("اتضاف — يدخل من نفس اللينك بحسابه")).catch(err); }
  if (a === "rmEmail") { if (!confirm(`تشيل ${b.dataset.email} من الدفتر؟`)) return; return updateDoc(bookRef(), { emails: arrayRemove(b.dataset.email) }).then(() => toast("اتشال")).catch(err); }
  if (a === "logout") return signOut(auth);
}
document.addEventListener("change", e => {
  const t = e.target; if (!isOwner()) return;
  if (t.matches("[data-cfg]")) saveCfg({ [t.dataset.cfg]: t.checked });
  if (t.id === "cCur") saveCfg({ currency: t.value, currencies: [...new Set([...(cfg().currencies || []), t.value])] }, "اتغيّرت");
  if (t.matches("[data-curr]")) { const s = new Set(cfg().currencies || []); t.checked ? s.add(t.dataset.curr) : s.delete(t.dataset.curr); s.add(cfg().currency); saveCfg({ currencies: [...s] }); }
});
const val = s => (root.querySelector(s)?.value || "").trim();
const err = e => { console.error(e); toast(String(e?.code || "").includes("permission") ? "مالكش صلاحية على ده" : "حصلت مشكلة — جرّب تاني"); };
function saveCfg(patch, msg){ const c = { ...cfg(), ...patch }; return updateDoc(bookRef(), { cfg: c }).then(() => msg && toast(msg)).catch(err); }

/* ---------- فورم النفقة + صورة الإيصال ---------- */
async function compress(file){
  const url = URL.createObjectURL(file);
  try { const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
    let w = im.naturalWidth, h = im.naturalHeight, max = 1400; if (Math.max(w, h) > max) { const k = max / Math.max(w, h); w = Math.round(w * k); h = Math.round(h * k); }
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
    let q = .62, out = cv.toDataURL("image/jpeg", q); while (out.length > 380000 && q > .3) { q -= .08; out = cv.toDataURL("image/jpeg", q); }
    if (out.length > 380000) { cv.width = Math.round(w * .7); cv.height = Math.round(h * .7); cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height); out = cv.toDataURL("image/jpeg", .5); }
    return out;
  } finally { URL.revokeObjectURL(url); }
}
async function loadImg(id){
  if (S.imgCache[id]) return S.imgCache[id];
  try { const s = await getDoc(imgRef(id)); const d = s.exists() ? s.data().data : null; if (d) S.imgCache[id] = d; return d; } catch (e) { console.error(e); return null; }
}
function itemModal(it){
  const isNew = !it, c = cfg(), curs = [...new Set([c.currency, ...(c.currencies || []), it?.currency].filter(Boolean))];
  let newImg = null, dropImg = false;
  const cats = [...new Set([...(c.cats || DEF_CATS), it?.category].filter(Boolean))];
  const ov = modal(`<h3>${isNew ? "نفقة جديدة" : it.status === "submitted" ? "نفقة (اترفعت)" : "تعديل نفقة"}<button class="icon-btn" data-close>✕</button></h3>
    <div class="form">
     <div class="receipt" id="rcpt">${it?.hasImg ? `<div class="tiny">بيحمّل صورة الإيصال…</div>` : it?.imgDeleted ? `<div class="tiny">🗑 صورة الإيصال اتمسحت بعد الرفع</div>` : ""}</div>
     <label class="btn rc-btn"><input type="file" accept="image/*" capture="environment" id="fImg" hidden>📷 ${it?.hasImg ? "غيّر صورة الإيصال" : "صوّر الإيصال"}</label>
     <label>البيان<input id="fTitle" value="${esc(it?.title || "")}" maxlength="120" placeholder="مثلًا: بنزين للعربية"></label>
     <div class="two"><label>المبلغ<input id="fAmt" inputmode="decimal" value="${it ? it.amount : ""}" placeholder="0"></label>
      <label>العملة<select id="fCur">${curs.map(k => `<option value="${k}" ${k === (it?.currency || c.currency) ? "selected" : ""}>${curSym(k)}</option>`).join("")}</select></label></div>
     <div class="two"><label>التاريخ<input id="fDate" type="date" value="${it?.date || today()}" max="${today()}"></label>
      <label>الفئة<select id="fCat">${cats.map(k => `<option ${k === (it?.category || cats[0]) ? "selected" : ""}>${esc(k)}</option>`).join("")}</select></label></div>
     <label>ملاحظة<input id="fNote" value="${esc(it?.note || "")}" maxlength="200" placeholder="اختياري — مثلًا رقم الطلب أو المشروع"></label>
    </div>
    <div class="mfoot">${!isNew ? `<button class="btn ghost danger" id="fDel">حذف</button>` : ""}<button class="btn primary" id="fSave">حفظ</button></div>`);
  const q = s => ov.querySelector(s), box = q("#rcpt");
  const showImg = src => { box.innerHTML = `<img src="${src}" alt="صورة الإيصال"><button class="icon-btn rm" id="fRm" title="شيل الصورة">✕</button>`;
    q("#fRm").onclick = () => { newImg = null; dropImg = true; box.innerHTML = `<div class="tiny">الصورة هتتشال لما تحفظ</div>`; }; };
  if (it?.hasImg) loadImg(it.id).then(d => { if (d && ov.isConnected && !newImg && !dropImg) showImg(d); else if (!d && ov.isConnected) box.innerHTML = `<div class="tiny">مش لاقي الصورة</div>`; });
  q("#fImg").onchange = async () => { const f = q("#fImg").files[0]; if (!f) return; box.innerHTML = `<div class="tiny">بيصغّر الصورة…</div>`;
    try { newImg = await compress(f); dropImg = false; showImg(newImg); toast(`الصورة جاهزة — ${kb(newImg.length * .75)}`); } catch (e) { console.error(e); box.innerHTML = `<div class="tiny warn">الصورة ما اتقرتش — جرّب صورة تانية</div>`; } };
  q("#fSave").onclick = async () => {
    const amount = toNum(q("#fAmt").value), title = q("#fTitle").value.trim() || q("#fCat").value, date = q("#fDate").value || today();
    if (!(amount > 0)) return toast("اكتب المبلغ"); if (!newImg && !it?.hasImg && !it?.imgDeleted && !confirm("مفيش صورة إيصال — تحفظ من غيرها؟")) return;
    const iid = it?.id || nid(), ref = doc(itemsCol(), iid);
    const data = { title, amount, currency: q("#fCur").value, date, month: date.slice(0, 7), category: q("#fCat").value, note: q("#fNote").value.trim(), updatedAt: new Date().toISOString() };
    q("#fSave").disabled = true;
    try {
      if (newImg) { await setDoc(imgRef(iid), { data: newImg, at: new Date().toISOString() }); S.imgCache[iid] = newImg; Object.assign(data, { hasImg: true, imgSize: Math.round(newImg.length * .75), imgDeleted: false }); }
      else if (dropImg && it?.hasImg) { await deleteDoc(imgRef(iid)).catch(() => {}); delete S.imgCache[iid]; Object.assign(data, { hasImg: false, imgSize: 0 }); }
      if (isNew) await setDoc(ref, { ...data, hasImg: !!newImg, status: "pending", by: S.user.uid, byName: S.user.displayName || "", createdAt: new Date().toISOString() });
      else await updateDoc(ref, data);
      close(ov); toast(isNew ? "اتسجّلت ✅" : "اتعدّلت");
    } catch (e) { q("#fSave").disabled = false; err(e); }
  };
  if (!isNew) q("#fDel").onclick = async () => { if (!confirm(`تحذف «${it.title}»؟`)) return;
    try { if (it.hasImg) await deleteDoc(imgRef(it.id)).catch(() => {}); await deleteDoc(doc(itemsCol(), it.id)); close(ov); toast("اتحذفت"); } catch (e) { err(e); } };
}

/* ---------- اترفعت: نقل للسجل + مسح الصور ---------- */
async function markDone(){
  const list = pending().filter(i => S.sel.has(i.id)); if (!list.length) return;
  const c = cfg(), withImg = list.filter(i => i.hasImg), del = c.deleteImgs && withImg.length;
  if (!confirm(`تعلّم ${list.length} نفقة (${sumText(list)}) إنها اترفعت؟${del ? `\n\nوهيتمسح ${withImg.length} صورة إيصال (${kb(withImg.reduce((a, i) => a + (+i.imgSize || 0), 0))}). اتأكد إنك طلّعت الـPDF الأول.` : ""}`)) return;
  if (del && c.askBeforeDelete && !confirm("متأكد؟ الصور مش هترجع تاني بعد المسح.")) return;
  const at = new Date().toISOString(), batch = at.slice(0, 16).replace("T", " ");
  try {
    const items = list.map(i => ({ ref: doc(itemsCol(), i.id), patch: { status: "submitted", submittedAt: at, batch, ...(del && i.hasImg ? { hasImg: false, imgSize: 0, imgDeleted: true } : {}) } }));
    for (let k = 0; k < items.length; k += 200) { const wb = writeBatch(db); items.slice(k, k + 200).forEach(x => wb.update(x.ref, x.patch)); await wb.commit(); }
    if (del) for (let k = 0; k < withImg.length; k += 200) { const wb = writeBatch(db); withImg.slice(k, k + 200).forEach(i => { wb.delete(imgRef(i.id)); delete S.imgCache[i.id]; }); await wb.commit(); }
    S.sel = new Set(); toast(`اترفعوا ✅${del ? ` واتمسحت ${withImg.length} صورة` : ""}`); S.view = "history"; render();
  } catch (e) { err(e); }
}

/* ---------- تقرير PDF (نافذة الطباعة ← حفظ كـ PDF) ---------- */
async function makePdf(list, old){
  if (!list.length) return toast("اختار نفقات الأول"); const c = cfg();
  list = [...list].sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  const need = c.pdfImgs ? list.filter(i => i.hasImg) : [];
  if (need.length) toast(`بيجهّز ${need.length} صورة…`);
  const imgs = {}; await Promise.all(need.map(async i => { imgs[i.id] = await loadImg(i.id); }));
  const n = (k => list.indexOf(k) + 1);
  const pr = document.getElementById("printRoot");
  pr.innerHTML = `<div class="rep">
    <div class="rh"><div><h1>تقرير نفقات عمل</h1><div class="rs">${esc(c.empName || S.user.displayName || "")}${c.empNo ? " · رقم " + esc(c.empNo) : ""}${c.company ? " · " + esc(c.company) : ""}</div>
      <div class="rs">من ${fmtDate(list[0].date)} إلى ${fmtDate(list[list.length - 1].date)} · ${list.length} نفقة${old ? " · اترفع " + fmtDate(list[0].submittedAt?.slice(0, 10)) : ""}</div></div><div class="rl">ن</div></div>
    <table><thead><tr><th>#</th><th>التاريخ</th><th class="t">البيان</th><th>الفئة</th><th>المبلغ</th><th>إيصال</th></tr></thead><tbody>
    ${list.map(i => `<tr><td>${n(i)}</td><td>${esc(i.date)}</td><td class="t">${esc(i.title)}${i.note ? `<div class="nt">${esc(i.note)}</div>` : ""}</td><td>${esc(i.category || "")}</td><td class="a">${money(i.amount, i.currency)}</td><td>${imgs[i.id] ? "✔︎ مرفق #" + n(i) : i.imgDeleted ? "اتمسح" : i.hasImg ? "✔︎" : "—"}</td></tr>`).join("")}
    </tbody><tfoot>${Object.entries(sumBy(list)).map(([cur, v]) => `<tr><td colspan="4" class="t">الإجمالي (${esc((CURRENCIES.find(x => x[0] === cur) || [0, 0, cur])[2])})</td><td class="a">${money(v, cur)}</td><td></td></tr>`).join("")}</tfoot></table>
    <div class="sig"><div>توقيع الموظف: ..................</div><div>اعتماد المدير: ..................</div></div>
    ${list.filter(i => imgs[i.id]).map(i => `<div class="rcp"><div class="rcp-h">إيصال #${n(i)} — ${esc(i.title)} · ${money(i.amount, i.currency)} · ${esc(i.date)}</div><img src="${imgs[i.id]}" alt=""></div>`).join("")}
  </div>`;
  await Promise.all([...pr.querySelectorAll("img")].map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; })));
  const t = document.title; document.title = `نفقات ${c.empName || ""} ${today()}`.trim();
  // على الموبايل الطباعة مش بتستنى — فمحتوى التقرير بيفضل (مخفي على الشاشة) لحد التقرير الجاي
  setTimeout(() => { window.print(); setTimeout(() => { document.title = t; }, 60e3); }, 150);
}

/* ================= نافذة + رسالة ================= */
function modal(html){ const ov = document.createElement("div"); ov.className = "overlay"; ov.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  ov.addEventListener("click", e => { if (e.target === ov || e.target.closest("[data-close]")) close(ov); }); document.body.appendChild(ov); document.body.classList.add("noscroll"); return ov; }
function close(ov){ ov.remove(); if (!document.querySelector(".overlay")) document.body.classList.remove("noscroll"); }
let tt; function toast(m){ let t = document.querySelector(".toast"); if (!t) { t = document.createElement("div"); t.className = "toast"; document.body.appendChild(t); } t.textContent = m; t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), 3200); }

if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("./sw.js").catch(() => {});
