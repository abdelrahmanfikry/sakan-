import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, onSnapshot, getDocs, getCountFromServer, where, addDoc as fbAdd, setDoc as fbSet, updateDoc as fbUpd, deleteDoc as fbDel, getDoc, writeBatch, deleteField, query, orderBy, limit } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";
import * as C from "./core.js?v=7";
import * as Dog from "./dog.js?v=5";
const { esc, r2, today, monthOf, monthName, iso, fmtDT, safeUrl, waPhone, icon, FUND } = C;

const root = document.getElementById("root");
// فتح «مصروف سريع» مباشرة: من اختصار الأيقونة (?quick=1) أو #quick أو من «مشاركة» رسالة للتطبيق
let pendingFast=null, pendingGo=null;
{ const qs=new URLSearchParams(location.search); pendingGo=qs.get("go"); const shared=[qs.get("title"),qs.get("text"),qs.get("url")].filter(Boolean).join("\n").trim();
  if(shared) pendingFast={text:shared}; else if(qs.has("quick")||location.hash==="#quick") pendingFast={text:""};
  if(pendingFast||pendingGo) history.replaceState(null,"",location.pathname); }
const configured = firebaseConfig && firebaseConfig.apiKey && !/PASTE|ضع/i.test(firebaseConfig.apiKey);

/* ---------------- theme ---------------- */
const store = { get(k){ try{ return localStorage.getItem(k); }catch(_){ return null; } }, set(k,v){ try{ localStorage.setItem(k,v); }catch(_){} } };
function applyTheme(){ const t=store.get("sakan-theme"); if(t) document.documentElement.dataset.theme=t; else delete document.documentElement.dataset.theme; }
applyTheme();
function isDark(){ const t=document.documentElement.dataset.theme; return t ? t==="dark" : matchMedia("(prefers-color-scheme: dark)").matches; }
function toggleTheme(){ const t=isDark()?"light":"dark"; store.set("sakan-theme",t); applyTheme(); render(); if(S.user) fbSet(doc(db,"memberships",S.user.uid),{prefs:{theme:t}},{merge:true}).catch(()=>{}); }

/* ---------------- toast / copy / modal ---------------- */
// رجّة خفيفة على الموبايل: نبضة قصيرة للنجاح، نبضتين للغلط — تتقفل من «حسابي»
let toastErr=false;
const hapticOn = () => store.get("sakan-haptic")!=="0";
function buzz(p){ try{ if(hapticOn()&&navigator.vibrate) navigator.vibrate(p); }catch(_){} }
function toast(msg){ buzz(toastErr?[25,45,25]:12); toastErr=false; document.querySelectorAll(".toast").forEach(t=>t.remove()); const t=document.createElement("div"); t.className="toast"; t.textContent=msg; document.body.appendChild(t); setTimeout(()=>t.remove(),2800); }
function fail(e){ console.error(e); toastErr=true; const c=e&&e.code||"";
  if(c.includes("permission")) toast("مش مسموحلك تعمل ده — الصلاحية مقفولة أو الشهر مقفول");
  else if(c.includes("unavailable")) toast("مفيش نت — التعديل هيتحفظ أول ما النت يرجع");
  else toast("حصلت مشكلة — جرّب تاني"); }
async function copy(text,msg){ try{ await navigator.clipboard.writeText(text); toast(msg||"اتنسخ"); }
  catch(_){ modal(`<h3>انسخ النص</h3><textarea id="cpT" rows="6">${esc(text)}</textarea><div class="mfoot"><button class="btn" data-close>تمام</button></div>`,ov=>{const t=ov.querySelector("#cpT");t.focus();t.select();}); } }
function modal(html,onMount,wide){ const mr=document.getElementById("modalRoot"); mr.innerHTML=`<div class="overlay" role="dialog" aria-modal="true"><div class="modal ${wide?"wide":""}">${html}</div></div>`;
  const ov=mr.firstElementChild; ov.addEventListener("click",e=>{ if(e.target===ov||e.target.closest("[data-close]")) closeModal(); const c=e.target.closest("[data-copy]"); if(c) copy(c.dataset.copy,c.dataset.msg); });
  onMount&&onMount(ov); const f=ov.querySelector("input:not([type=checkbox]):not([type=file]),select,textarea"); f&&f.focus({preventScroll:true}); return ov; }
function closeModal(){ document.getElementById("modalRoot").innerHTML=""; if(S.dirty){ S.dirty=false; render(); } }
document.addEventListener("keydown",e=>{ if(e.key==="Escape") closeModal(); });
function confirmBox(title,btn,fn,body="الخطوة دي مش هتترجع."){ modal(`<h3>${esc(title)}</h3><p class="sub" style="margin:0">${esc(body)}</p><div class="mfoot"><button class="btn danger" id="cOk">${esc(btn)}</button><button class="btn" data-close>إلغاء</button></div>`,ov=>ov.querySelector("#cOk").onclick=async()=>{ closeModal(); await fn(); }); }

/* ---------------- not configured ---------------- */
if(!configured){
  root.innerHTML=`<div class="center"><div class="welcome"><div class="logo">${icon("home")}</div><h1>سكن</h1>
  <p>الموقع محتاج يتربط بمشروع Firebase الأول.</p>
  <div class="card" style="text-align:right"><b>المطلوب:</b><ol style="margin:8px 0 0;padding-inline-start:20px;line-height:2">
  <li>اعمل مشروع مجاني على console.firebase.google.com</li><li>فعّل Authentication ← Google، وFirestore Database</li>
  <li>انسخ إعدادات الويب في ملف <code>firebase-config.js</code></li><li>انسخ محتوى <code>firestore.rules</code> في Firestore ← Rules</li></ol>
  <p class="sub" style="margin-top:10px">التفاصيل خطوة بخطوة في ملف README.md</p></div></div></div>`;
  throw new Error("Firebase not configured");
}

/* ---------------- firebase ---------------- */
const fb = initializeApp(firebaseConfig);
const auth = getAuth(fb);
let db; try{ db = initializeFirestore(fb,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})}); }catch(_){ db = initializeFirestore(fb,{}); }
const H = (...p) => doc(db,"houses",S.hid,...p);
const HC = name => collection(db,"houses",S.hid,name);

/* ---------------- audited writes ---------------- */
const AUDIT_SKIP=new Set(["audit","receipts"]);
function auditInfo(ref){ const p=ref.path.split("/"); if(p[0]!=="houses"||!S.hid||p[1]!==S.hid) return null; if(p.length===2) return {col:"house",id:S.hid}; if(p.length===4&&!AUDIT_SKIP.has(p[2])) return {col:p[2],id:p[3]}; return null; }
function beforeOf(col,id){ if(col==="house") return S.house; if(col==="users") return S.users[id]||null; const a=S[col]; return Array.isArray(a)?(a.find(x=>x.id===id)||null):null; }
const slim=o=>{ if(!o) return null; const c={}; for(const [k,v] of Object.entries(o)){ if(["id","log","votes","seenAt"].includes(k)) continue; c[k]=v; } return JSON.parse(JSON.stringify(c)); };
async function audit(action,info,before,after){ if(!info||!S.user||!S.house) return; try{ await fbAdd(collection(db,"houses",S.hid,"audit"),{at:iso(),uid:S.user.uid,action,col:info.col,refId:info.id,before:slim(before),after:slim(after)}); }catch(e){ console.warn("audit",e); } }
const quiet=(info,patch)=>info&&((info.col==="users"&&Object.keys(patch||{}).every(k=>["seenAt","lastActive","notifiedAt","device"].includes(k)||k.startsWith("push.")||k.startsWith("notifPrefs")))||(info.col==="house"&&Object.keys(patch||{}).every(k=>["lastBackupAt","backups"].includes(k))));
async function addDoc(colRef,data){ const r=await fbAdd(colRef,data); const p=colRef.path.split("/"); if(p[0]==="houses"&&p[1]===S.hid&&p.length===3&&!AUDIT_SKIP.has(p[2])){ audit("create",{col:p[2],id:r.id},null,data); pushHook(p[2],data,null,r.id); } return r; }
async function updateDoc(ref,patch){ const info=auditInfo(ref); const b=info?beforeOf(info.col,info.id):null; await fbUpd(ref,patch); if(info&&!quiet(info,patch)){ audit("update",info,b,patch); pushHook(info.col,patch,b); } }
async function deleteDoc(ref){ const info=auditInfo(ref); const b=info?beforeOf(info.col,info.id):null; await fbDel(ref); if(info) audit("delete",info,b,null); }
async function setDoc(ref,d,o){ const info=auditInfo(ref); const b=info?beforeOf(info.col,info.id):null; await fbSet(ref,d,o); if(info) audit(b?"update":"create",info,b,d); }

/* ---------------- state ---------------- */
const LISTS=["users","roster","expenses","payments","fund","shopping","chores","notes","polls","meters","items","contacts","guests","loans","audit","closings","prices","jar","bookings","claims"];
const S = { user:null, memberships:{}, hid:null, house:null, users:{}, roster:[], expenses:[], payments:[], fund:[], shopping:[], chores:[], notes:[], polls:[], meters:[], items:[], contacts:[],
  guests:[], loans:[], audit:[], closings:[], prices:[], jar:[], bookings:[], weekOff:0, bk:{res:"",day:0}, autoRec:new Set(), seenBefore:null,
  loaded:{}, unsubs:[], view:"home", f:{month:"",cat:"",mem:"",q:""}, showBought:false, dirty:false, booting:true };
const guestCats = () => S.house?.guestCats || [...new Set(C.GUEST_CATS.map(mapCat).concat(cats().filter(c=>["سوبرماركت","بقالة"].includes(c))))].filter(c=>c!=="أخرى");
const cats = () => (S.house?.categories?.length ? S.house.categories : C.CATS);
const F = k => ({...C.DEFAULT_FEATURES, ...(S.house?.features||{})})[k] !== false;
const PM = k => { const p={...C.DEFAULT_PERMS, ...(S.house?.perms||{})}; return p[k]; };
const me = () => S.users[S.user?.uid] || {};
// الأدوار: سوبر أدمن (المالك دايمًا سوبر) ← مدير ← عضو ← مشاهد
const isOwner0 = () => S.house?.ownerUid && S.house.ownerUid === S.user?.uid;
const role = () => isOwner0() ? "super" : (me().role || "viewer");
const isSuper = () => role()==="super";
const isAdmin = () => role()==="admin" || isSuper();
const canWrite = () => isAdmin() || role()==="member";
const HIGH = r => r==="admin" || r==="super";
// السوبر يقدر يغيّر أي حد (غير المالك) لأي دور — المدير يقدر بس على العضو/المشاهد
const canManageUser = (uid,x) => uid!==S.house?.ownerUid && (isSuper() || (isAdmin() && !HIGH(x?.role)));
const myMember = () => me().memberId || null;
const isOwner = () => S.house?.ownerUid === S.user?.uid;
const cur = () => S.house?.currency || "ج.م";
const money = n => r2(n).toLocaleString("ar-EG",{maximumFractionDigits:2})+" "+cur();
const active = () => S.roster.filter(m=>m.active!==false);
const mName = id => id===FUND ? "الصندوق" : (S.roster.find(m=>m.id===id)||{}).name || "عضو محذوف";
const locked = d => (S.house?.lockedMonths||[]).includes(monthOf(d));
const uidOf = mid => Object.keys(S.users).find(u=>S.users[u].memberId===mid) || null;

/* ---------------- إشعارات حقيقية (Web Push عن طريق Worker الفطار على Cloudflare) ----------------
   بتوصل حتى لو الموقع مقفول. اشتراك كل جهاز بيتحفظ في houses/{hid}/users/{uid}.push.{key}
   واللي بيعمل الحدث بيبعت للـWorker اشتراكات الناس اللي يخصّهم. */
const PUSH_URL = "https://office-breakfast-push.abdelrahme222.workers.dev";
const VAPID_PUBLIC = "BCfpE-xr3tSJSFP0UmI6sCsWnnxZMUI6-MrEpQisx9GA65Zl5IPibUMVzWXy8sIoIa1PNSD4gbSLGodQ2P5OQrI";
const pushOk = () => location.protocol==="https:" && "PushManager" in window && "serviceWorker" in navigator && "Notification" in window;
const pushKey = ep => { let h=0; for(const c of ep) h=(h*31+c.charCodeAt(0))|0; return "d"+(h>>>0).toString(36); };
const u8 = b64 => { const s=atob(b64.replace(/-/g,"+").replace(/_/g,"/")+"===".slice((b64.length+3)%4)); return Uint8Array.from(s,c=>c.charCodeAt(0)); };
async function pushSubscribe(){
  if(!pushOk()||Notification.permission!=="granted"||!S.user||!S.hid) return false;
  try{ const reg=await navigator.serviceWorker.ready;
    const sub=(await reg.pushManager.getSubscription())||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:u8(VAPID_PUBLIC)});
    const j=sub.toJSON(), k=pushKey(j.endpoint); S.pushKey=k; S.pushErr="";
    if(!me().push?.[k]) await updateDoc(H("users",S.user.uid),{["push."+k]:{endpoint:j.endpoint,keys:j.keys,at:Date.now()}});
    return true;
  }catch(e){ console.warn("push subscribe",e); S.pushErr=(e&&(e.name+": "+e.message))||"unknown"; return false; }
}
const subsOf = uid => Object.values(S.users[uid]?.push||{}).filter(v=>v?.endpoint&&v.keys).map(v=>({endpoint:v.endpoint,keys:v.keys}));
// أنواع الإشعارات — كل ساكن يقدر يقفل أي نوع من صفحة الإشعارات (notifPrefs.<نوع> = false)
const PUSH_TYPES=[["exp","🧾 مصروف جديد عليّ فيه نصيب"],["pay","💸 التحويلات (وصلك / اتسجّل / اتأكد)"],["remind","⏰ تذكير بالتسوية"],["monthly","📋 كشف حساب أول الشهر"],["bills","🏠 الفواتير الثابتة (قبلها بيوم ويومها)"],["budget","⚠️ الميزانية قربت تخلص / خلصت"],["poll","🗳 تصويت جديد"],["admin","📣 رسايل المدير"]];
const wants=(u,type)=>!type||S.users[u]?.notifPrefs?.[type]!==false;
async function pushSend(uids,title,body,go,type){
  const subs=[...new Set(uids)].filter(u=>u&&(u!==S.user?.uid||go==="__self")&&wants(u,type)).flatMap(subsOf);
  if(!subs.length) return {sent:0,none:true};
  try{ const tok=await auth.currentUser?.getIdToken().catch(()=>"");
    const r=await fetch(PUSH_URL,{method:"POST",headers:{"Content-Type":"application/json",...(tok?{Authorization:"Bearer "+tok}:{})},body:JSON.stringify({subs,title,body,hash:"#go="+(go==="__self"?"notifs":go)})});
    const j=await r.json(); if(j?.dead?.length) cleanDead(j.dead); return j;
  }catch(e){ console.warn("push send",e); return {error:String(e)}; }
}
function cleanDead(dead){ const ds=new Set(dead);
  for(const [uid,u] of Object.entries(S.users)){ if(uid!==S.user?.uid&&!isAdmin()) continue; const upd={};
    for(const [k,v] of Object.entries(u.push||{})) if(v?.endpoint&&ds.has(v.endpoint)) upd["push."+k]=deleteField();
    if(Object.keys(upd).length) fbUpd(H("users",uid),upd).catch(()=>{}); } }
// تذكير الفواتير الثابتة: قبل ميعادها بيوم وفي يومها. مفيش سيرفر — أول جهاز يفتح التطبيق في اليوم ده هو اللي يبعت.
// القفل: مستند في سجل التعديلات باسم ثابت (bill_الشهر_البند_النوع) — السجل إضافة بس، فلو اتعمل قبل كده الكتابة تترفض ومحدش يبعت تاني.
/* ---------------- تنبيه الديون بهزار ----------------
   أي حد عليه أكتر من الحد اللي السوبر/المدير حاطّه (افتراضي 500) بيوصله إشعار لطيف كل 3 أيام بالكتير،
   وكارت بهزار في الرئيسية بتاعته. القفل بمستند ثابت في audit عشان مايتبعتش مرتين من جهازين. */
const debtCfg = () => ({on:true, limit:500, ...(S.house?.debtNudge||{})});
const DEBT_JOKES=[
  (n,a,t)=>[`💸 يا ${n}… الفلوس وحشتنا`,`عليك ${a}${t} — مش بنستعجلك، بس الحصالة بدأت تعيّط 😢`],
  (n,a,t)=>[`🫣 ${n}، إحنا عارفين إنك ناسي`,`${a}${t} مستنيين يرجعوا البيت. سدّد وريّح ضميرك وضميرنا 😂`],
  (n,a,t)=>[`🏃‍♂️ ${n} بيجري من الحساب؟`,`عليك ${a}${t}. محدش هيقول لحد… غير الإشعار ده 🤐`],
  (n,a,t)=>[`🧾 تقرير سرّي جدًا عن ${n}`,`المتهم مديون بـ ${a}${t}. الحكم: تحويل فوري وكوباية شاي للجميع ☕`],
  (n,a,t)=>[`📢 أخبار عاجلة يا ${n}`,`رصيدك نزل تحت الصفر بـ ${a}${t}. الشقة كلها بتدعيلك تسدّد 🤲`],
  (n,a,t)=>[`🦸 ${n} بطل… بس مديون`,`الأبطال بيسدّدوا ${a}${t} 💪 إنستاباي فاتحلك دراعاته`],
  (n,a,t)=>[`🍳 ${n}، الفطار عليك؟`,`لأ هزار 😅 بس فعلًا عليك ${a}${t}. خلّصها وتعالى نفطر`],
];
const debtTo = mid => C.settlePlan(C.balances(data(),"")).filter(p=>p.from===mid).map(p=>mName(p.to).split(" ")[0]);
function debtJoke(mid,seed){ const b=C.balances(data(),"")[mid]; const a=money(Math.abs(b?.net||0)); const to=debtTo(mid); const t=to.length?` لـ ${to.slice(0,3).join(" و")}`:"";
  return DEBT_JOKES[Math.abs(seed)%DEBT_JOKES.length]((mName(mid)||"").split(" ")[0],a,t); }
function debtCard(){ const mine=myMember(), c=debtCfg(); if(!mine||!c.on) return ""; const net=C.balances(data(),"")[mine]?.net||0; if(net>-(+c.limit||500)) return "";
  const [t,b]=debtJoke(mine,Math.floor(Date.now()/864e5)); const plan=C.settlePlan(C.balances(data(),"")).find(p=>p.from===mine);
  return `<section class="debt-card"><div class="dc-emoji">😅</div><div class="grow"><b>${esc(t)}</b><span>${esc(b)}</span></div>${plan&&F("payments")?`<button class="btn sm" data-go="payments">سدّد ${icon("swap")}</button>`:""}</section>`; }
async function debtNudges(){
  if(S.debtChecked||!F("notifications")||!isAdmin()) return; S.debtChecked=true; const c=debtCfg(); if(!c.on) return;
  const b=C.balances(data(),""), slot=Math.floor(Date.now()/(3*864e5));
  for(const m of active()){ const net=b[m.id]?.net||0, u=uidOf(m.id); if(!u||net>-(+c.limit||500)) continue;
    const lockId=`debt_${m.id}_${slot}`;
    try{ await fbSet(H("audit",lockId),{at:iso(),uid:S.user.uid,action:"notify",col:"debt",refId:m.id,before:null,after:{amount:r2(-net)}}); }catch(_){ continue; }
    const [t,body]=debtJoke(m.id,slot+m.id.length); pushSend([u],t,body,"payments","remind"); }
}
/* ---------------- الإيجار والتحصيل ----------------
   rentCfg = {on, amount, dueDay, collector, members:[ids], mode:"equal"|"custom", custom:{id:مبلغ}, remindDays, autoExp, notifyCollector}
   - قبل الميعاد بـ remindDays يوم: إشعار لكل واحد لسه ما حوّلش نصيبه للمسؤول عن التجميع.
   - يوم الميعاد: (اختياري) بيتضاف مصروف الإيجار تلقائيًا باسم المسؤول ومتقسّم على الأعضاء، فتحويلاتهم بتصفّيه.
   - «حوّل» = مجموع تحويلاته للمسؤول من 25 يوم قبل الميعاد لـ 10 أيام بعده. */
const rentCfg = () => ({on:false, amount:0, dueDay:1, collector:"", members:null, mode:"equal", custom:{}, remindDays:3, autoExp:true, notifyCollector:true, ...(S.house?.rentCfg||{})});
const addDays=(d,n)=>{ const x=new Date(d+"T00:00:00Z"); x.setUTCDate(x.getUTCDate()+n); return x.toISOString().slice(0,10); };
function rentCycle(c=rentCfg(), t=today()){
  const dd=String(Math.min(28,Math.max(1,+c.dueDay||1))).padStart(2,"0"); let due=t.slice(0,8)+dd;
  if(t>addDays(due,10)){ const x=new Date(due+"T00:00:00Z"); x.setUTCMonth(x.getUTCMonth()+1); due=x.toISOString().slice(0,10); }
  return {due, from:addDays(due,-25), to:addDays(due,10), left:C.daysBetween(t,due), id:due.slice(0,7)}; }
function rentShares(c=rentCfg()){
  const ms=(c.members&&c.members.length?c.members:active().map(m=>m.id)).filter(id=>S.roster.some(m=>m.id===id&&m.active!==false));
  if(c.mode==="custom") return Object.fromEntries(ms.map(id=>[id,r2(+c.custom?.[id]||0)]));
  const each=(+c.amount||0)/(ms.length||1); return Object.fromEntries(ms.map(id=>[id,r2(each)])); }
function rentStatus(){
  const c=rentCfg(), cy=rentCycle(c), sh=rentShares(c);
  const rows=Object.entries(sh).map(([id,share])=>{ if(id===c.collector) return {id,share,sent:share,pend:0,done:true,self:true};
    const ps=S.payments.filter(p=>p.from===id&&p.to===c.collector&&p.date>cy.from&&p.date<=cy.to);
    const sent=r2(ps.filter(C.confirmed).reduce((a,p)=>a+(+p.amount||0),0)), pend=r2(ps.filter(p=>!C.confirmed(p)).reduce((a,p)=>a+(+p.amount||0),0));
    return {id,share,sent,pend,done:sent+pend>=share-0.5}; });
  return {c,cy,rows,total:r2(Object.values(sh).reduce((a,v)=>a+v,0))}; }
function homeRent(){
  const c=rentCfg(); if(!c.on||!(+c.amount>0)||!c.collector) return ""; const mine=myMember(); if(!mine) return "";
  const st=rentStatus(), r=st.rows.find(x=>x.id===mine), isCol=mine===c.collector; if(!r&&!isCol) return "";
  const when=st.cy.left>1?`بعد ${st.cy.left} يوم`:st.cy.left===1?"بكرة":st.cy.left===0?"النهارده":`متأخر ${-st.cy.left} يوم`;
  const head_=`<div class="card-head"><h2 class="h">🏠 الإيجار — ${esc(st.cy.due)}</h2><span class="chip ${st.cy.left<0?"neg":st.cy.left<=c.remindDays?"warn":""}">${when}</span></div>`;
  if(isCol){ const paid=st.rows.filter(x=>x.done).length, got=r2(st.rows.reduce((a,x)=>a+Math.min(x.share,x.sent+x.pend),0));
    return `<section class="card rent-card">${head_}<p class="sub" style="margin:0 0 8px">إنت المسؤول عن التجميع · وصلك ${money(got)} من ${money(st.total)} · ${paid}/${st.rows.length} حوّلوا</p>
      <div class="rent-list">${st.rows.map(x=>`<span class="rent-p ${x.done?"ok":""}">${x.done?"✅":"⏳"} ${esc(x.self?"إنت":shortName(x.id))} <b>${money(x.share)}</b></span>`).join("")}</div></section>`; }
  const pi=payInfo(c.collector), ip=F("instapay")&&pi.instapay;
  return `<section class="card rent-card">${head_}
    ${r.done?`<p class="sub" style="margin:0">✅ حوّلت نصيبك ${money(r.share)} لـ ${esc(mName(c.collector))}${r.pend?" (مستني تأكيده)":""} — تمام كده 👌</p>`
    :`<p class="sub" style="margin:0 0 10px">نصيبك <b>${money(r.share-r.sent-r.pend)}</b> — حوّله لـ <b>${esc(mName(c.collector))}</b> (المسؤول عن التجميع)</p>
      <div class="actions">${ip?`<a class="btn insta sm" href="${esc(pi.instapay)}" target="_blank" rel="noopener noreferrer">${icon("wallet")} ادفع إنستاباي</a>`:""}${F("payments")&&canWrite()?`<button class="btn sm primary" data-act="rentPaid">${icon("check")} حوّلت</button>`:""}</div>`}</section>`; }
async function rentReminders(){
  const c=rentCfg(); if(S.rentChecked||!c.on||!(+c.amount>0)||!c.collector||!F("notifications")) return;
  const mine=myMember(); if(!isAdmin()&&mine!==c.collector) return; S.rentChecked=true;
  const st=rentStatus(), cy=st.cy, colU=uidOf(c.collector), colN=(mName(c.collector)||"").split(" ")[0];
  // المصروف التلقائي يوم الميعاد
  if(c.autoExp&&isAdmin()&&cy.left<=0){ const id=`rent_${cy.id}`; if(!S.expenses.some(e=>e.id===id)&&!(S.house.recSkip||[]).includes(id)){
    const sh=rentShares(c); await fbSet(H("expenses",id),{title:`إيجار ${monthName(cy.id)}`,amount:r2(st.total),category:"إيجار",paidBy:c.collector,date:cy.due,month:cy.id,split:{mode:"custom",custom:sh,members:Object.keys(sh)},note:"الإيجار — اتضاف تلقائيًا يوم الميعاد",recurring:true,receiptId:null,createdBy:S.user.uid,createdAt:iso()}).then(()=>toast("اتضاف مصروف الإيجار تلقائيًا")).catch(e=>console.warn(e)); } }
  if(cy.left>c.remindDays||cy.left<-3) return;
  const lock=async k=>{ try{ await fbSet(H("audit",k),{at:iso(),uid:S.user.uid,action:"notify",col:"rent",refId:cy.id,before:null,after:null}); return true; }catch(_){ return false; } };
  const late=st.rows.filter(x=>!x.done);
  for(const x of late){ const u=uidOf(x.id); if(!u||!(await lock(`rent_${cy.id}_${x.id}_${cy.left}`))) continue;
    const left=money(x.share-x.sent-x.pend), w=cy.left>1?`فاضل ${cy.left} أيام`:cy.left===1?"بكرة":cy.left===0?"النهارده":"اتأخرنا";
    pushSend([u],`🏠 الإيجار ${w}`,`حوّل نصيبك ${left} لـ ${colN} — هو اللي بيجمّع. ${cy.left<0?"صاحب الشقة بيسأل 👀":"شكرًا يا كبير 🙏"}`,"home","bills"); }
  if(c.notifyCollector&&colU&&cy.left<=1&&(await lock(`rent_${cy.id}_col_${cy.left}`)))
    pushSend([colU],`🏠 تحصيل الإيجار — ${cy.left===1?"بكرة":cy.left===0?"النهارده":"متأخر"}`,late.length?`لسه ما حوّلوش: ${late.map(x=>shortName(x.id)).join("، ")}`:"الكل حوّل نصيبه ✅",`home`,"bills");
}
function rentModal(){
  const c=rentCfg(), sh=rentShares({...c,members:null,mode:"equal"}), ms=c.members&&c.members.length?c.members:active().map(m=>m.id);
  modal(`<h3>🏠 الإيجار والتحصيل<button class="btn icon ghost" data-close>${icon("x")}</button></h3><div class="form">
    <label class="toggle full"><span class="grow"><b>شغّال</b></span><span class="switch"><input type="checkbox" id="rOn" ${c.on?"checked":""}><span></span></span></label>
    <label class="f">مبلغ الإيجار الشهري<input id="rAmt" type="number" min="0" value="${+c.amount||""}"></label>
    <label class="f">يوم الدفع في الشهر<input id="rDay" type="number" min="1" max="28" value="${+c.dueDay||1}"></label>
    <label class="f full">المسؤول عن التجميع (الكل بيحوّله)<select id="rCol"><option value="">— اختار —</option>${active().map(m=>`<option value="${m.id}" ${m.id===c.collector?"selected":""}>${esc(m.name)}</option>`).join("")}</select></label>
    <label class="f">التقسيم<select id="rMode"><option value="equal" ${c.mode!=="custom"?"selected":""}>بالتساوي</option><option value="custom" ${c.mode==="custom"?"selected":""}>مبلغ لكل واحد</option></select></label>
    <label class="f">التنبيه قبلها بـ (يوم)<input id="rRem" type="number" min="0" max="10" value="${+c.remindDays}"></label>
    <div class="f full"><span>مين عليه الإيجار</span><div class="rent-mem">${active().map(m=>`<label class="rm-row"><input type="checkbox" data-rm="${m.id}" ${ms.includes(m.id)?"checked":""}><span class="grow">${esc(m.name)}</span><input type="number" min="0" class="rm-amt" data-ra="${m.id}" value="${r2(+c.custom?.[m.id]||0)||""}" placeholder="المبلغ"><span class="rm-eq tiny"></span></label>`).join("")}</div><span class="tiny" id="rSum"></span></div>
    <label class="toggle full"><span class="grow"><b>ضيف مصروف الإيجار تلقائيًا يوم الميعاد</b><span class="tiny">باسم المسؤول ومتقسّم عليهم — تحويلاتهم بتصفّيه</span></span><span class="switch"><input type="checkbox" id="rAuto" ${c.autoExp?"checked":""}><span></span></span></label>
    <label class="toggle full"><span class="grow"><b>ابعت للمسؤول مين لسه ما حوّلش</b></span><span class="switch"><input type="checkbox" id="rNC" ${c.notifyCollector?"checked":""}><span></span></span></label>
   </div><div class="mfoot"><button class="btn primary" id="rSave">حفظ</button><button class="btn" data-close>إلغاء</button></div>`,ov=>{
    const q=x=>ov.querySelector(x);
    const upd=()=>{ const cus=q("#rMode").value==="custom", amt=+q("#rAmt").value||0, on=[...ov.querySelectorAll("[data-rm]")].filter(i=>i.checked).map(i=>i.dataset.rm);
      ov.querySelectorAll(".rm-amt").forEach(i=>{ i.style.display=cus?"":"none"; i.disabled=!on.includes(i.dataset.ra); });
      ov.querySelectorAll(".rm-eq").forEach(sp=>{ const id=sp.previousElementSibling.dataset.ra; sp.textContent=!cus&&on.includes(id)?money(amt/(on.length||1)):""; });
      if(cus){ const t=on.reduce((a,id)=>a+(+ov.querySelector(`[data-ra="${id}"]`).value||0),0); q("#rSum").textContent=`المجموع ${money(t)}${amt&&Math.abs(t-amt)>0.5?` — مختلف عن الإيجار (${money(amt)}) ⚠️`:" ✓"}`; } else q("#rSum").textContent=on.length?`${on.length} أشخاص`:""; };
    ov.addEventListener("input",upd); ov.addEventListener("change",upd); upd();
    q("#rSave").onclick=()=>{ const on=[...ov.querySelectorAll("[data-rm]")].filter(i=>i.checked).map(i=>i.dataset.rm), mode=q("#rMode").value;
      const v={on:q("#rOn").checked, amount:+q("#rAmt").value||0, dueDay:Math.min(28,Math.max(1,+q("#rDay").value||1)), collector:q("#rCol").value, members:on, mode, remindDays:Math.max(0,+q("#rRem").value||0), autoExp:q("#rAuto").checked, notifyCollector:q("#rNC").checked,
        custom:Object.fromEntries(on.map(id=>[id,r2(+ov.querySelector(`[data-ra="${id}"]`).value||0)]))};
      if(v.on&&(!v.amount||!v.collector||!on.length)) return toast("اكتب المبلغ واختار المسؤول والأعضاء");
      if(mode==="custom") v.amount=r2(Object.values(v.custom).reduce((a,b)=>a+b,0));
      run(async()=>{ await updateDoc(doc(db,"houses",S.hid),{rentCfg:v}); S.rentChecked=false; closeModal(); },"اتحفظ إعداد الإيجار"); }; });
}
async function billReminders(){
  if(S.billsChecked||!F("recurring")||!F("notifications")||!canWrite()) return; S.billsChecked=true;
  const t=today(), m=monthOf(t), day=+t.slice(8,10), last=new Date(+t.slice(0,4),+t.slice(5,7),0).getDate();
  const done=new Set(S.expenses.filter(e=>monthOf(e.date)===m&&e.recurring).map(e=>e.title));
  for(const r of (S.house?.recurring||[])){
    const due=Math.min(+r.dueDay||1,last); if(done.has(r.title)) continue;
    const kind=day===due-1?"tomorrow":day===due?"today":null; if(!kind) continue;
    const lockId=`bill_${m}_${C.slug(r.title)}_${kind}`;
    try{ await fbSet(H("audit",lockId),{at:iso(),uid:S.user.uid,action:"notify",col:"bills",refId:r.title,before:null,after:{title:r.title,amount:r2(r.amount)}}); }catch(_){ continue; }
    const n=active().length||1, each=r2((+r.amount||0)/n);
    const title=kind==="today"?`🏠 «${r.title}» النهارده`:`🏠 «${r.title}» بكرة`;
    const body=`${money(r.amount)}${r.mode==="equal"||!r.mode?` — نصيب كل واحد تقريبًا ${money(each)}`:""}${r.paidBy?` · بيدفعه ${mName(r.paidBy)}`:""}`;
    pushSend(Object.keys(S.users),title,body,"expenses","bills");
  }
}
// إشعار يدوي من المدير (نفس فكرة الفطار): عنوان + رسالة + رسائل جاهزة + اختيار مين يوصله
function pushAdminModal(){
  const fun=["الإيجار اتدفع؟ 🏠 اللي لسه ما حوّلش يحوّل النهارده","اللي عليه فلوس يسوّي بالذوق قبل ما الحسابات تزعل 😅","الزبالة مستنية بطل يشيلها 🗑️","مين ساب الأطباق في الحوض؟ التحقيقات جارية 🕵️","فاتورة الكهربا وصلت ⚡ هتتسجّل النهارده","اجتماع سكن الليلة الساعة 10 ☕"];
  const us=Object.entries(S.users).filter(([u])=>u!==S.user.uid).map(([u,x])=>({u,name:x.memberId?mName(x.memberId):(x.name||"مستخدم"),dev:subsOf(u).length}));
  modal(`<h3>📣 إشعار من المدير<button class="btn icon ghost" data-close>${icon("x")}</button></h3><div class="form">
   <label class="f full">العنوان<input id="paT" value="📣 من إدارة السكن" maxlength="60"></label>
   <label class="f full">الرسالة<textarea id="paB" rows="3" maxlength="200" placeholder="اكتب اللي عاوزه…"></textarea></label>
   <div class="full"><div class="tiny" style="margin-bottom:6px">أو اختار رسالة جاهزة</div><div class="actions" style="flex-wrap:wrap">${fun.map(t=>`<button type="button" class="btn sm" data-fun>${esc(t)}</button>`).join("")}</div></div>
   <div class="full"><div class="card-head" style="margin:6px 0"><b>لمين؟</b><span class="actions"><button type="button" class="btn sm" id="paAll">الكل</button><button type="button" class="btn sm" id="paNone">ولا حد</button></span></div>
    <div class="checks">${us.map(x=>`<label class="chk"><input type="checkbox" value="${x.u}" ${x.dev?"checked":""} ${x.dev?"":"disabled"}> ${esc(x.name)}${x.dev?"":` <span class="tiny">(مفعّلش الإشعارات)</span>`}</label>`).join("")||`<p class="sub">مفيش سكان تانيين.</p>`}</div></div>
   <div class="full"><button class="btn primary" id="paSend">ابعت</button></div></div>`,ov=>{
    const q=x=>ov.querySelector(x), boxes=()=>[...ov.querySelectorAll('.checks input:not(:disabled)')];
    ov.querySelectorAll("[data-fun]").forEach(b=>b.onclick=()=>{ q("#paB").value=b.textContent; });
    q("#paAll").onclick=()=>boxes().forEach(c=>c.checked=true); q("#paNone").onclick=()=>boxes().forEach(c=>c.checked=false);
    q("#paSend").onclick=async()=>{ const t=q("#paT").value.trim()||"📣 من إدارة السكن", b=q("#paB").value.trim(), to=boxes().filter(c=>c.checked).map(c=>c.value);
      if(!b) return toast("اكتب الرسالة"); if(!to.length) return toast("اختار حد يوصله");
      q("#paSend").disabled=true; const j=await pushSend(to,t,b,"notifs","admin"); closeModal();
      toast(j?.sent?`اتبعت لـ ${j.sent} جهاز`:j?.error?"الإشعار ما اتبعتش":"محدش منهم مفعّل الإشعارات"); };
  });
}
// كشف حساب تلقائي أول الشهر: أول 3 أيام في الشهر، أول جهاز يفتح يبعت لكل ساكن كشف الشهر اللي فات + الصافي دلوقتي (مين ليه ومين عليه).
// مرة واحدة بس — نفس قفل سجل التعديلات (monthly_الشهر).
async function monthlyStatement(){
  if(S.monthlyChecked||!F("notifications")||!canWrite()||!S.roster.length) return; S.monthlyChecked=true;
  const t=today(); if(+t.slice(8,10)>3) return;
  const d0=new Date(+t.slice(0,4),+t.slice(5,7)-2,1), pm=`${d0.getFullYear()}-${String(d0.getMonth()+1).padStart(2,"0")}`;
  const monthExp=S.expenses.filter(e=>monthOf(e.date)===pm); if(!monthExp.length) return;
  try{ await fbSet(H("audit","monthly_"+pm),{at:iso(),uid:S.user.uid,action:"notify",col:"monthly",refId:pm,before:null,after:{title:"كشف حساب "+pm}}); }catch(_){ return; }
  const mName2=d0.toLocaleDateString("ar-EG",{month:"long"}), tot=monthExp.reduce((a,e)=>a+(+e.amount||0),0);
  const bm=C.balances(data(),pm), plan=C.settlePlan(C.balances(data(),""));
  for(const [uid,u] of Object.entries(S.users)){ const mid=u.memberId; if(!mid) continue;
    const mine=bm[mid]||{paid:0,share:0}, owe=plan.filter(p=>p.from===mid), get=plan.filter(p=>p.to===mid);
    const now=owe.length?"عليك "+owe.map(p=>`${money(p.amount)} لـ ${mName(p.to)}`).join(" و "):get.length?"ليك "+get.map(p=>`${money(p.amount)} عند ${mName(p.from)}`).join(" و "):"حسابك متصفّي ✅";
    if(uid===S.user.uid){ const msg=`📋 كشف حساب ${mName2}: ${now}`; setTimeout(()=>toast(msg),3500); continue; }
    pushSend([uid],`📋 كشف حساب ${mName2}`,`صرفتوا ${money(tot)} — دفعت ${money(mine.paid)} ونصيبك ${money(mine.share)}. دلوقتي: ${now}`,"payments","monthly");
  }
}
// تنبيه الميزانية: لما مصروف جديد يعدّي 80% أو 100% من ميزانية نوعه في الشهر — إشعار لكل السكان (واللي ضاف المصروف بيشوف رسالة على الشاشة)
function budgetAlert(d,newId){
  if(!F("budgets")) return; const lim=+(S.house?.budgets||{})[d.category]||0; if(lim<=0) return;
  const mo=monthOf(d.date), amt=+d.amount||0;
  const prev=S.expenses.filter(e=>e.id!==newId&&monthOf(e.date)===mo&&e.category===d.category).reduce((a,e)=>a+(+e.amount||0),0), now=prev+amt;
  const hit=[1,0.8].find(t=>prev<lim*t&&now>=lim*t); if(!hit) return;
  const pct=Math.round(now/lim*100), over=hit===1;
  const title=over?`🚨 ميزانية «${d.category}» خلصت`:`⚠️ ميزانية «${d.category}» قربت تخلص`;
  const body=`اتصرف ${money(now)} من ${money(lim)} (${pct}%) في شهر ${mo}${over?` — زيادة ${money(now-lim)}`:""}`;
  setTimeout(()=>toast(title+" — "+body),3000);
  pushSend(Object.keys(S.users),title,body,"stats","budget");
}
// الأحداث: مصروف جديد · تحويل مستني تأكيدك · تحويلك اتأكد (التذكير بالتسوية من زرار في كارت التسوية)
function pushHook(col,d,before,newId){
  if(!F("notifications")||!S.user) return;
  const title=S.house?.name||"سكن";
  try{
    if(col==="expenses"&&!before){
      const sh=C.shares(d,S.roster); const byUid={};
      for(const [mid,v] of Object.entries(sh)){ const u=uidOf(mid); if(u&&v>0.004&&u!==S.user.uid) byUid[u]=v; }
      for(const [u,v] of Object.entries(byUid)) pushSend([u],`🧾 ${title}`,`${mName(d.paidBy)} دفع «${d.title}» ${money(d.amount)} — نصيبك ${money(v)}`,"expenses","exp");
      budgetAlert(d,newId);
    }
    // تحويل اتسجّل مؤكَّد على طول (لما «تأكيد الدفعة» مقفول أو المدير هو اللي سجّله): نبلّغ الطرفين ماعدا اللي سجّله
    if(col==="payments"&&!before&&d.status==="confirmed"){
      pushSend([uidOf(d.to)],`💸 وصلك تحويل`,`${mName(d.from)} حوّلك ${money(d.amount)} — اتسجّل في الحسابات`,"payments","pay");
      pushSend([uidOf(d.from)],`✅ تحويلك اتسجّل`,`اتسجّل إنك حوّلت ${money(d.amount)} لـ ${mName(d.to)}`,"payments","pay");
    }
    if(col==="polls"&&!before)
      pushSend(Object.keys(S.users),`🗳 تصويت جديد`,`${String(d.question||"").slice(0,90)} — ادخل صوّت`,"home","poll");
    if(col==="payments"&&!before&&d.status==="pending")
      pushSend([uidOf(d.to)],`💸 تحويل مستني تأكيدك`,`${mName(d.from)} بيقول إنه حوّلك ${money(d.amount)} — أكّد لو وصل`,"payments","pay");
    if(col==="payments"&&before&&before.status==="pending"&&d.status==="confirmed")
      pushSend([uidOf(before.from)],`✅ تحويلك اتأكد`,`${mName(before.to)} أكّد إن ${money(before.amount)} وصلته`,"payments","pay");
  }catch(e){ console.warn("pushHook",e); }
}
const data = () => ({roster:S.roster, expenses:S.expenses, payments:S.payments, fund:F("fund")?S.fund:[]});
function payInfo(mid){ const m=S.roster.find(x=>x.id===mid)||{}; const u=S.users[uidOf(mid)]||{};
  return { instapay:safeUrl(u.instapay||m.instapay), ipa:(u.ipa||m.ipa||"").trim(), wallet:(u.wallet||m.wallet||"").trim(), phone:(u.phone||m.phone||"").trim() }; }
const canModify = d => isAdmin() || (canWrite() && d.createdBy===S.user.uid && PM("editOwn") && !locked(d.date));
const canAddExp = () => canWrite() && S.roster.length && (isAdmin() || myMember());
const pendingForMe = () => S.payments.filter(p=>!C.confirmed(p) && (isAdmin() || p.to===myMember()));
const pendingFund = () => isAdmin() ? S.fund.filter(f=>!C.confirmed(f)) : [];
function dueBills(){ if(!F("recurring")) return []; const m=monthOf(today()), day=+today().slice(8,10);
  const added=new Set(S.expenses.filter(e=>monthOf(e.date)===m&&e.recurring).map(e=>e.title));
  return (S.house?.recurring||[]).filter(r=>!added.has(r.title)).map(r=>({...r,left:(+r.dueDay||1)-day})).sort((a,b)=>a.left-b.left); }

/* ---------------- auth ---------------- */
getRedirectResult(auth).catch(e=>console.warn(e));
onAuthStateChanged(auth, async u=>{
  S.user=u; stopHouse();
  if(!u){ S.booting=false; return renderWelcome(); }
  onSnapshot(doc(db,"memberships",u.uid), async s=>{
    S.memberships = s.exists() ? (s.data().houses||{}) : {};
    const prefs = s.exists() ? (s.data().prefs||{}) : {}; S.prefs=prefs;
    if(prefs.theme && store.get("sakan-theme")!==prefs.theme){ store.set("sakan-theme",prefs.theme); applyTheme(); }
    const jc = joinCodeFromHash();
    if(jc){ history.replaceState(null,"",location.pathname); return joinFlow(jc); }
    const ids=Object.keys(S.memberships); const saved=store.get("sakan-house")||prefs.lastHouse;
    const want = S.hid && S.memberships[S.hid] ? S.hid : (saved && S.memberships[saved] ? saved : ids[0]);
    if(!want){ S.booting=false; stopHouse(); return renderNoHouse(); }
    if(want!==S.hid) openHouse(want);
  }, e=>{ console.error(e); renderNoHouse(); });
});
async function login(){ const p=new GoogleAuthProvider(); p.setCustomParameters({prompt:"select_account"});
  try{ await signInWithPopup(auth,p); }catch(e){ if(String(e.code).includes("popup")) signInWithRedirect(auth,p); else { console.error(e); toast(e.code==="auth/unauthorized-domain"?"الدومين ده مش مضاف في Firebase ← Authentication ← Authorized domains":"ما قدرناش نسجّل الدخول"); } } }
function joinCodeFromHash(){ const m=location.hash.match(/join[=-]([A-Z0-9]{6})/i); return m?m[1].toUpperCase():null; }

/* ---------------- house subscriptions ---------------- */
function stopHouse(){ S.unsubs.forEach(f=>f()); S.unsubs=[]; S.loaded={}; S.claimsSynced=false; LISTS.forEach(k=>S[k]= k==="users"?{}:[]); S.house=null; }
function openHouse(hid){
  stopHouse(); S.hid=hid; store.set("sakan-house",hid); S.booting=true; render();
  if(S.user&&S.prefs?.lastHouse!==hid) fbSet(doc(db,"memberships",S.user.uid),{prefs:{lastHouse:hid}},{merge:true}).catch(()=>{});
  const done=k=>{ S.loaded[k]=true; schedule(); };
  const err=k=>e=>{ console.error(k,e); done(k); };
  S.unsubs.push(onSnapshot(doc(db,"houses",hid), s=>{ if(!s.exists()){ leaveLocal(hid); return; } S.house={id:s.id,...s.data()}; done("house"); }, err("house")));
  S.unsubs.push(onSnapshot(collection(db,"houses",hid,"users"), s=>{ S.users={}; s.docs.forEach(d=>S.users[d.id]=d.data()); done("users");
    if(S.user && !S.users[S.user.uid] && S.loaded.house===true){ leaveLocal(hid); } }, err("users")));
  const sorters={roster:(a,b)=>(a.order??0)-(b.order??0)};
  ["roster","expenses","payments","fund","shopping","chores","notes","polls","meters","items","contacts","guests","loans","closings","prices","jar","bookings","claims"].forEach(k=>
    S.unsubs.push(onSnapshot(collection(db,"houses",hid,k), s=>{ S[k]=s.docs.map(d=>({id:d.id,...d.data()})); sorters[k]&&S[k].sort(sorters[k]); done(k); }, err(k))));
  // سجل التعديلات بيتحمّل لما تفتح صفحته بس (كان بيقرا لحد 300 مستند مع كل فتحة للموقع)
  S.audit=[]; S.auditSub=null;
}
async function leaveLocal(hid){ try{ await setDoc(doc(db,"memberships",S.user.uid),{houses:{[hid]:deleteField()}},{merge:true}); }catch(_){} if(S.hid===hid){ S.hid=null; } }
let raf=0; function schedule(){ cancelAnimationFrame(raf); raf=requestAnimationFrame(()=>{ render(); afterData(); }); }

/* ---------------- welcome / no house / join ---------------- */
function renderWelcome(){
  root.innerHTML=`<div class="center"><div class="welcome">
   <div class="logo">${icon("home")}</div><h1>سكن</h1>
   <p>حسابات الشقة المشتركة من غير خناق: مين دفع، مين عليه، وادفع على طول بإنستاباي.</p>
   <div class="features">
     <div>${icon("swap")}تقسيم وتسويات ذكية</div><div>${icon("wallet")}دفع بإنستاباي</div>
     <div>${icon("bolt")}عدادات وفواتير</div><div>${icon("piggy")}صندوق مشترك</div>
     <div>${icon("broom")}مهام بالدور</div><div>${icon("shield")}صلاحيات كاملة</div></div>
   <button class="gbtn" id="gLogin">${C.GOOGLE} الدخول بحساب جوجل</button>
   <p class="tiny">بياناتك محفوظة في قاعدة بيانات السكن بتاعكم بس.</p>
   <button class="btn ghost sm" id="thBtn" style="justify-self:center">${icon(isDark()?"sun":"moon")} ${isDark()?"الوضع الفاتح":"الوضع الغامق"}</button></div></div>`;
  root.querySelector("#gLogin").onclick=login; root.querySelector("#thBtn").onclick=()=>{ toggleTheme(); renderWelcome(); };
}
function renderNoHouse(){
  root.innerHTML=`<div class="center"><div class="welcome">
   <div class="logo">${icon("home")}</div><h1>أهلًا ${esc((S.user.displayName||"").split(" ")[0])}</h1>
   <p>إنت لسه مش في أي سكن. اعمل سكن جديد وتبقى انت المدير، أو ادخل بكود الدعوة اللي معاك.</p>
   <div class="card" style="text-align:right;display:grid;gap:12px">
     <label class="f">اسم السكن الجديد<input id="nhName" placeholder="مثلًا: شقة المعادي" maxlength="50"></label>
     <label class="f">العملة<select id="nhCur">${["ج.م","ر.س","د.إ","د.ك","$","€"].map(c=>`<option>${c}</option>`).join("")}</select></label>
     <button class="btn primary" id="nhCreate">${icon("plus")} اعمل السكن</button></div>
   <div class="card" style="text-align:right;display:grid;gap:12px">
     <label class="f">عندك كود دعوة؟<input id="jCode" dir="ltr" placeholder="ABC123" maxlength="6" style="text-transform:uppercase;letter-spacing:.2em;text-align:center"></label>
     <button class="btn" id="jGo">انضم</button></div>
   ${S.hid?`<button class="btn sm" id="nhBack" style="justify-self:center">رجوع للسكن</button>`:""}<button class="btn ghost sm" id="lo" style="justify-self:center">${icon("logout")} خروج</button></div></div>`;
  root.querySelector("#nhCreate").onclick=createHouse;
  const bk=root.querySelector("#nhBack"); bk&&(bk.onclick=()=>render());
  root.querySelector("#jGo").onclick=()=>{ const c=root.querySelector("#jCode").value.trim().toUpperCase(); if(c.length!==6) return toast("الكود 6 حروف"); joinFlow(c); };
  root.querySelector("#lo").onclick=()=>signOut(auth);
}
async function createHouse(){
  const name=root.querySelector("#nhName").value.trim(); if(!name) return toast("اكتب اسم السكن");
  const u=S.user; const hid=doc(collection(db,"houses")).id; const code=C.code6();
  const b=writeBatch(db);
  b.set(doc(db,"houses",hid),{name, currency:root.querySelector("#nhCur").value, ownerUid:u.uid, joinCode:code, features:C.DEFAULT_FEATURES, perms:C.DEFAULT_PERMS, lockedMonths:[], recurring:[], budgets:{}, createdAt:iso()});
  b.set(doc(db,"houses",hid,"users",u.uid),{role:"admin", name:u.displayName||"", email:u.email||"", photo:u.photoURL||"", joinedAt:iso()});
  b.set(doc(db,"codes",code),{hid});
  b.set(doc(db,"memberships",u.uid),{houses:{[hid]:name}},{merge:true});
  store.set("sakan-house",hid); try{ await b.commit(); openHouse(hid); toast("السكن اتعمل — ضيف السكان من «الأعضاء»"); }catch(e){ fail(e); }
}
async function joinFlow(code){
  try{
    const c=await getDoc(doc(db,"codes",code)); if(!c.exists()){ toast("الكود ده مش صحيح"); return S.hid?render():renderNoHouse(); }
    const hid=c.data().hid; const u=S.user;
    if(S.memberships[hid]){ toast("انت عضو في السكن ده بالفعل"); return openHouse(hid); }
    store.set("sakan-house",hid);
    await setDoc(doc(db,"houses",hid,"users",u.uid),{role:"member", joinCode:code, name:u.displayName||"", email:u.email||"", photo:u.photoURL||"", joinedAt:iso()});
    const h=await getDoc(doc(db,"houses",hid));
    await setDoc(doc(db,"memberships",u.uid),{houses:{[hid]:h.exists()?h.data().name:"سكن"}},{merge:true});
    openHouse(hid); toast("أهلًا بيك في السكن! اختار اسمك من القائمة");
  }catch(e){ console.error(e); toast("ما قدرناش ندخلك — الكود اتغيّر أو الانضمام مقفول"); if(!S.hid) renderNoHouse(); }
}

/* ---------------- navigation ---------------- */
const NAV=[
  ["home","الرئيسية","home",null],["notifs","الإشعارات","bell","notifications"],["expenses","المصاريف","receipt",null],["payments","التسويات","swap","payments"],["loans","السلف","hand","loans"],["fund","الصندوق","piggy","fund"],
  ["shopping","المشتريات","cart","shopping"],["prices","الأسعار","tag","prices"],["jar","حصالة الإيجار","piggy","rentJar"],["booking","الحجز","washer","booking"],["weekly","تقرير الأسبوع","sparkle","weekly"],["chores","المهام","broom","chores"],["guests","الضيوف","guest","guests"],["board","الإعلانات","mega","board"],["polls","التصويت","poll","polls"],
  ["meters","العدادات","bolt","meters"],["deposits","التأمين والعهد","shield","deposits"],["contacts","أرقام وقوانين","phone","contacts"],
  ["members","الأعضاء","users",null],["stats","الإحصائيات","chart","stats"],["closing","قفل الشهر","file","closing"],["activity","النشاط","clock","activity"],["audit","سجل التعديلات","history","audit"],["settings","الإدارة","gear","@admin"],["super","لوحة السوبر","shield","@super"]];
const navItems = () => NAV.filter(([, , , f])=> f===null || (f==="@super"?isSuper():f==="@admin"?isAdmin():F(f)));
function badgeFor(v){ if(v==="notifs") return unread(); if(v==="loans") return F("loans")?pendingLoans().length:0; if(v==="payments") return pendingForMe().length; if(v==="shopping") return S.shopping.filter(x=>!x.bought).length; if(v==="fund") return pendingFund().length; return 0; }
function auditListen(){ if(S.auditSub||!S.hid) return; const hid=S.hid;
  S.auditSub=onSnapshot(query(collection(db,"houses",hid,"audit"),orderBy("at","desc"),limit(300)), s=>{ if(S.hid!==hid) return; S.audit=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.at||"").localeCompare(a.at||"")); S.loaded.audit=true; schedule(); }, e=>console.warn("audit",e));
  S.unsubs.push(()=>{ S.auditSub=null; }); S.unsubs.push(S.auditSub); }
function go(v){ if(v==="audit") auditListen(); if(v==="notifs"&&F("notifications")&&S.user){ S.seenBefore=me().seenAt||""; updateDoc(H("users",S.user.uid),{seenAt:iso()}).catch(()=>{}); } S.view=v; closeModal(); render(); window.scrollTo({top:0}); }

/* ---------------- render ---------------- */
/* ---------------- كلب السكن (dog.js) ---------------- */
function dogStats(){
  const bal=C.balances(data(),""); const openDebt=active().reduce((a,m)=>a+Math.max(0,-(bal[m.id]?.net||0)),0);
  const last=S.expenses.map(e=>e.createdAt||e.date||"").sort().pop(); const idleDays=last?Math.floor((Date.now()-new Date(last))/864e5):0;
  const am=S.expenses.slice(-40).map(e=>+e.amount||0).filter(Boolean), avg=am.length?am.reduce((a,b)=>a+b,0)/am.length:0;
  const debtors=active().map(m=>({id:m.id,net:bal[m.id]?.net||0})).filter(x=>x.net<-1).sort((a,b)=>a.net-b.net).map(x=>({name:mName(x.id).split(" ")[0],amount:-x.net,isMe:x.id===myMember()}));
  const cp=S.payments.filter(p=>C.confirmed(p)); const lp=cp.map(p=>p.confirmedAt||p.date||"").sort().pop();
  const lastPayDays=lp?Math.floor((Date.now()-new Date(lp))/864e5):null;
  return {debtors,bones:cp.length,lastPayDays,receiptAt:200,openDebt,idleDays,sadAt:Math.max(1000,(+debtCfg().limit||500)*2),bigAt:Math.max(500,Math.round(avg*3)),smallAt:20,fmt:money};
}
/* الكلب بيعلّق على اللي بيعمله الباقي + ملخص من آخر زيارة */
function dogWatch(){
  const uid=S.user?.uid; if(!uid||!S.hid) return; const k="sakan-dog-last-"+S.hid;
  const ex=S.expenses, pc=S.payments.filter(p=>C.confirmed(p)), first=n=>mName(n).split(" ")[0];
  if(!S.dogSeen||S.dogSeen.hid!==S.hid){ S.dogSeen={hid:S.hid,e:new Set(ex.map(e=>e.id)),p:new Set(pc.map(p=>p.id))};
    const last=store.get(k);
    if(last){ const ne=ex.filter(e=>e.createdBy!==uid&&(e.createdAt||"")>last), np=pc.filter(p=>p.confirmedBy!==uid&&(p.confirmedAt||"")>last);
      Dog.onSummary({n:ne.length,total:ne.reduce((a,e)=>a+(+e.amount||0),0),p:np.length},{fmt:money}); }
    store.set(k,iso()); return; }
  const evs=[], big=Math.max(100,dogStats().bigAt/2);
  ex.forEach(e=>{ if(S.dogSeen.e.has(e.id)) return; S.dogSeen.e.add(e.id); if(e.createdBy!==uid&&(+e.amount||0)>=big) evs.push({kind:"exp",who:first(e.paidBy),amount:+e.amount||0,title:e.title||""}); });
  pc.forEach(p=>{ if(S.dogSeen.p.has(p.id)) return; S.dogSeen.p.add(p.id); if(p.confirmedBy!==uid) evs.push({kind:"pay",from:first(p.from),to:first(p.to),amount:+p.amount||0}); });
  store.set(k,iso()); if(evs.length) Dog.onOthers(evs,{fmt:money});
}
function render(){
  if(!S.user) return;
  if(!S.hid) return;
  const ae=document.activeElement;
  if(ae && ae.closest && ae.closest("#content") && /INPUT|TEXTAREA/.test(ae.tagName) && ae.value){ S.dirty=true; return; }
  if(document.querySelector("#modalRoot .overlay")) { S.dirty=true; }
  const ready=["house","users","roster","expenses","payments"].every(k=>S.loaded[k]);
  C.ctx.on=F("guests"); C.ctx.guests=S.guests; C.ctx.cats=guestCats();
  const items=navItems(); if(S.view!=="account"&&!items.find(i=>i[0]===S.view)) S.view="home";
  const h=S.house||{}; const m=me();
  const navBtn=([v,l,ic])=>{ const b=badgeFor(v); return `<button class="nav-btn" data-go="${v}" ${S.view===v?'aria-current="page"':""}>${icon(ic)}<span>${l}</span>${b?`<span class="nav-badge">${b}</span>`:""}</button>`; };
  const tabs=["home","expenses",F("payments")?"payments":null,"members"].filter(Boolean).map(v=>items.find(i=>i[0]===v)).filter(Boolean);
  const moreActive=!tabs.find(t=>t[0]===S.view);
  const houses=Object.entries(S.memberships);
  root.innerHTML=`<div class="shell">
   <aside class="side" aria-label="القائمة">
     <div class="brand"><div class="logo">${icon("home")}</div><div><b>${esc(h.name||"سكن")}</b><small>${esc(C.ROLES[role()])}</small></div></div>
     ${items.map(navBtn).join("")}
     <div class="grow"></div>
     ${houses.length>1?`<select id="houseSel" aria-label="تبديل السكن">${houses.map(([id,n])=>`<option value="${id}" ${id===S.hid?"selected":""}>${esc(n)}</option>`).join("")}</select>`:""}
     <button class="nav-btn" data-act="newHouse">${icon("plus")}<span>سكن جديد أو انضم بكود</span></button>
     <button class="nav-btn" data-act="theme">${icon(isDark()?"sun":"moon")}<span>${isDark()?"الوضع الفاتح":"الوضع الغامق"}</span></button>
     <div class="me"><button class="avatar-btn" data-go="account" title="حسابي"><img class="avatar" alt="" src="${esc(S.user.photoURL||"")}" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'"></button><div data-go="account" title="حسابي" style="cursor:pointer"><b>${esc(S.user.displayName||"")}</b><span class="tiny">${myMember()?esc(mName(myMember())):"مش مربوط باسم"}</span></div><button class="btn icon ghost" data-act="logout" title="خروج">${icon("logout")}</button></div>
   </aside>
   <div class="mobile-top"><div class="brand"><div class="logo">${icon("home")}</div><div><b>${esc(h.name||"سكن")}</b><small>${esc(C.ROLES[role()])}${myMember()?" · "+esc(mName(myMember())):""}</small></div></div>
     <div class="actions">${ready&&F("notifications")?`<button class="btn icon ghost bell" data-go="notifs" aria-label="الإشعارات">${icon("bell")}${unread()?`<span class="nav-badge">${unread()}</span>`:""}</button>`:""}<button class="btn icon ghost" data-act="theme" aria-label="تبديل الوضع">${icon(isDark()?"sun":"moon")}</button><button class="avatar-btn" data-go="account" aria-label="حسابي"><img class="avatar" alt="" src="${esc(S.user.photoURL||"")}" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'"></button></div></div>
   <main class="main"><div class="content" id="content">${ready?viewHtml():`<div class="skeleton"></div><div class="skeleton"></div>`}</div></main>
   <nav class="tabbar" aria-label="التنقل">
     ${tabs.map(([v,l,ic])=>{const b=badgeFor(v); return `<button data-go="${v}" ${S.view===v?'aria-current="page"':""}>${icon(ic)}<span>${l}</span>${b?`<span class="nav-badge">${b}</span>`:""}</button>`;}).join("")}
     <button data-act="more" ${moreActive?'aria-current="page"':""}>${icon("more")}<span>المزيد</span></button></nav>
   ${ready && canWrite() ? `<button class="fab" data-act="quick" aria-label="إضافة سريعة">${icon("plus")}</button>`:""}
  </div>`;
  const hs=root.querySelector("#houseSel"); hs&&(hs.onchange=()=>openHouse(hs.value)); const ah=root.querySelector("#accHouse"); ah&&(ah.onchange=()=>openHouse(ah.value));
  if(ready) bindView();
  if(ready){ if(!S.dogInit){ S.dogInit=true; Dog.init(dogStats); } else Dog.refresh(); try{ dogWatch(); }catch(e){ console.warn("dog",e); } }
}
function viewHtml(){
  const V={account,super:superView,booking:bookingView,prices:pricesView,jar:jarView,weekly:weeklyView,home,notifs,expenses,payments,loans,fund,shopping,chores,guests,board,polls,meters,deposits,contacts,members,stats,closing,activity,audit:auditView,settings};
  const head=(t,s,tools="")=>`<div class="topbar"><div><h1>${t}</h1>${s?`<div class="sub">${s}</div>`:""}</div><div class="tools">${tools}</div></div>`;
  return (V[S.view]||home)(head);
}

/* ---------------- shared bits ---------------- */
function linkBanner(){
  if(myMember() || !S.roster.length || !canWrite()) return "";
  const taken=new Set([...Object.values(S.users).map(u=>u.memberId).filter(Boolean),...(S.claims||[]).map(c=>c.id)]);
  const opts=active().filter(m=>!taken.has(m.id)).map(m=>`<option value="${m.id}">${esc(m.name)}</option>`).join("");
  return `<div class="card"><div class="card-head"><h2 class="h">انت مين في السكن؟</h2></div><p class="sub" style="margin:0 0 12px">اختار اسمك علشان تسجّل مصاريفك ودفعاتك وتشوف رصيدك.</p>
  ${opts?`<div class="actions"><select id="linkSel" style="max-width:280px">${opts}</select><button class="btn primary" data-act="link">ده أنا</button></div>`:`<div class="notice">كل الأسماء مربوطة. اطلب من المدير يضيف اسمك.</div>`}</div>`;
}
const emptyBox=(ic,t,s)=>`<div class="empty"><div class="ic-round acc">${icon(ic)}</div><b>${t}</b>${s||""}</div>`;
function monthOptions(sel){ const ms=new Set([monthOf(today()),...S.expenses.map(e=>monthOf(e.date)),...S.payments.map(p=>monthOf(p.date))].filter(Boolean));
  return `<option value="">كل الشهور</option>`+[...ms].sort().reverse().map(m=>`<option value="${m}" ${m===sel?"selected":""}>${esc(monthName(m))}${locked(m+"-01")?" (مقفول)":""}</option>`).join(""); }
function settleCard(p){
  const mine=myMember(), info=payInfo(p.to), from=payInfo(p.from), payer=mine===p.from, recv=mine===p.to;
  const canRec=canWrite() && (isAdmin()||payer||recv) && F("payments"); const ip=F("instapay");
  const msg=`يا ${mName(p.from)}، عليك ${money(p.amount)} لـ ${mName(p.to)} من حسابات ${S.house?.name||"السكن"}.`+(ip&&info.instapay?`\nادفع على إنستاباي: ${info.instapay}`:"")+(ip&&info.ipa?`\nعنوان إنستاباي: ${info.ipa}`:"")+(ip&&info.wallet?`\nمحفظة: ${info.wallet}`:"");
  const payBtn = ip&&info.instapay ? `<a class="btn insta" href="${esc(info.instapay)}" target="_blank" rel="noopener noreferrer" data-payamt="${r2(p.amount)}">${icon("wallet")} ادفع ${money(p.amount)}</a>`
    : ip&&(info.ipa||info.wallet) ? `<button class="btn insta" data-act="payManual" data-to="${p.to}" data-amt="${r2(p.amount)}">${icon("wallet")} ادفع ${money(p.amount)}</button>` : "";
  const collectBtn = ip&&recv&&(from.phone||from.ipa) ? `<button class="btn sm insta" data-act="collect" data-from="${p.from}" data-amt="${r2(p.amount)}">${icon("wallet")} اطلبها على إنستاباي</button>` : "";
  return `<div class="scard"><div class="top"><b>${esc(mName(p.from))}</b>${payer?'<span class="chip acc">انت</span>':""}<span class="arrow">←</span><b>${esc(mName(p.to))}</b>${recv?'<span class="chip acc">انت</span>':""}<span class="amt">${money(p.amount)}</span></div>
   <div class="actions">
    ${payer||isAdmin()?payBtn:""}
    ${canRec?`<button class="btn sm primary" data-act="quickpay" data-from="${p.from}" data-to="${p.to}" data-amt="${p.amount}">${icon("check")} ${payer?"دفعت":"اتدفعت"}</button>`:""}
    ${collectBtn}
    ${!payer&&(recv||isAdmin())&&F("notifications")&&subsOf(uidOf(p.from)).length?`<button class="btn sm" data-act="pushRemind" data-from="${p.from}" data-to="${p.to}" data-amt="${r2(p.amount)}">${icon("bell")} ذكّره بإشعار</button>`:""}
    ${F("whatsapp")&&!payer?`<a class="btn sm" href="https://wa.me/${waPhone(from.phone)}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener noreferrer">${icon("wa")} ذكّره</a>`:""}
   </div>${ip&&payer&&!info.instapay&&!info.ipa&&!info.wallet?`<div class="tiny">${esc(mName(p.to))} لسه ما حطّش بيانات الدفع.</div>`:""}</div>`;
}
const splitLabel=e=>{ const sp=e.split||{}; if(sp.mode==="custom") return "مبالغ مخصّصة"; const n=(sp.members||[]).length; return sp.mode==="weight"?`بالأوزان على ${n}`:(n===active().length?"بالتساوي على الكل":`بالتساوي على ${n}`); };
// مين مشارك في المصروف ونصيب كل واحد — شيبس صغيرة بتلف على الموبايل
function whoLine(e){
  const sh=Object.entries(C.shares(e,S.roster)).filter(([,v])=>v>0.004); if(!sh.length) return "";
  const mine=myMember(), all=active().length, eq=sh.every(([,v])=>Math.abs(v-sh[0][1])<0.01);
  const fmt=v=>r2(v).toLocaleString("ar-EG",{maximumFractionDigits:1});
  if(eq&&sh.length===all&&all>2) return `<div class="who"><span class="who-c all">👥 الكل (${all}) · ${fmt(sh[0][1])} لكل واحد</span></div>`;
  return `<div class="who">${sh.map(([id,v])=>`<span class="who-c${id===mine?" me":""}">${esc(id===mine?"إنت":shortName(id))} <b>${fmt(v)}</b></span>`).join("")}</div>`;
}
function expRows(list,compact){
  if(!list.length) return emptyBox("receipt","مفيش مصاريف هنا", canAddExp()?"دوس + وسجّل أول فاتورة.":"");
  return `<div class="list">${list.map(e=>`<div class="row-item"><div class="ic-round ${e.paidBy===FUND?"ins":"acc"}">${icon(e.paidBy===FUND?"piggy":"receipt")}</div>
    <div class="grow"><b>${esc(e.title)}</b><div class="tiny">${esc(e.date)} · ${esc(e.category||"أخرى")} · دفعه ${esc(mName(e.paidBy))}${e.recurring?" · ثابت":""}${locked(e.date)?" · مقفول":""}</div>${whoLine(e)}${e.note?`<div class="sub">${esc(e.note)}</div>`:""}</div>
    <div style="display:grid;gap:6px;justify-items:end"><span class="amt">${money(e.amount)}</span>
    ${compact?"":`<div class="actions">${e.receiptId&&F("receipts")?`<button class="btn sm icon" data-act="viewReceipt" data-id="${e.receiptId}" title="الإيصال">${icon("image")}</button>`:""}${canModify(e)?`<button class="btn sm icon" data-act="editExp" data-id="${e.id}" title="تعديل">${icon("edit")}</button><button class="btn sm icon danger" data-act="delExp" data-id="${e.id}" title="حذف">${icon("trash")}</button>`:""}</div>`}</div></div>`).join("")}</div>`;
}

/* ---------------- views ---------------- */
/* ---------------- تثبيت التطبيق على الشاشة الرئيسية ----------------
   أندرويد/كروم: بنمسك حدث beforeinstallprompt ونعرض زرار «ثبّت» يفتح نافذة التثبيت.
   آيفون/سفاري: مفيش تثبيت تلقائي — الزرار بيفتح خطوات «مشاركة ← إضافة إلى الشاشة الرئيسية». */
let installEvt=null;
const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone===true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const canInstall = () => !isStandalone() && (!!installEvt || isIOS());
window.addEventListener("beforeinstallprompt",e=>{ e.preventDefault(); installEvt=e; if(S.user&&S.hid) render(); });
window.addEventListener("appinstalled",()=>{ installEvt=null; store.set("sakan-install-hide","1"); toast("اتثبّت التطبيق ✅"); render(); });
function installCard(){
  if(!canInstall()||store.get("sakan-install-hide")==="1") return "";
  return `<section class="card install-card"><div class="card-head"><h2 class="h">${icon("download")} ثبّت «سكن» على موبايلك</h2></div>
   <p class="sub" style="margin:0 0 12px">يفتح كتطبيق من الشاشة الرئيسية، من غير شريط المتصفح${isIOS()?"، والإشعارات على الآيفون مش بتشتغل غير كده":""}.</p>
   <div class="actions"><button class="btn primary" data-act="installApp">${icon("download")} ثبّت التطبيق</button><button class="btn ghost" data-act="installHide">مش دلوقتي</button></div></section>`;
}
function installApp(){
  if(installEvt){ const e=installEvt; installEvt=null; e.prompt(); return e.userChoice.then(r=>{ if(r.outcome==="accepted") store.set("sakan-install-hide","1"); render(); }).catch(()=>{}); }
  if(isIOS()) return modal(`<h3>ثبّت «سكن» على الآيفون<button class="btn icon ghost" data-close aria-label="قفل">✕</button></h3>
   <ol class="install-steps"><li>افتح الموقع من <b>Safari</b> (مش من جوه واتساب أو أي أبلكيشن تاني).</li>
   <li>دوس على زرار <b>المشاركة</b> <span class="ios-share" aria-hidden="true">⬆︎</span> تحت في نص الشاشة.</li>
   <li>انزل واختار <b>«إضافة إلى الشاشة الرئيسية»</b> (Add to Home Screen).</li>
   <li>دوس <b>«إضافة»</b> فوق على اليمين — هتلاقي أيقونة «سكن» على الشاشة.</li></ol>
   <p class="tiny">بعد كده افتح «سكن» من الأيقونة دي، وفعّل الإشعارات من جوه.</p>
   <div class="actions"><button class="btn primary" data-close>تمام</button></div>`);
  return modal(`<h3>ثبّت «سكن»<button class="btn icon ghost" data-close aria-label="قفل">✕</button></h3>
   <ol class="install-steps"><li>افتح الموقع من <b>Chrome</b>.</li><li>دوس على النقط التلاتة ⋮ فوق.</li><li>اختار <b>«تثبيت التطبيق»</b> أو <b>«إضافة إلى الشاشة الرئيسية»</b>.</li></ol>
   <div class="actions"><button class="btn primary" data-close>تمام</button></div>`);
}
function home(head){
  if(!S.roster.length) return head(`أهلًا ${esc((S.user.displayName||"").split(" ")[0])}`)+onboarding();
  const m=monthOf(today()), bAll=C.balances(data(),""), mine=myMember();
  const totM=S.expenses.filter(e=>monthOf(e.date)===m).reduce((a,e)=>a+(+e.amount||0),0);
  const plan=C.settlePlan(bAll), myPlan=mine?plan.filter(p=>p.from===mine||p.to===mine):[];
  const others=(PM("seeAll")||isAdmin())?(mine?plan.filter(p=>p.from!==mine&&p.to!==mine):plan):[];
  const myNet=mine?bAll[mine]?.net||0:null;
  const alerts=[];
  pendingForMe().forEach(p=>alerts.push(`<div class="row-item"><div class="ic-round ins">${icon("wallet")}</div><div class="grow"><b>${esc(mName(p.from))} بيقول إنه دفع ${money(p.amount)}${p.to!==mine?" لـ "+esc(mName(p.to)):""}</b><div class="tiny">${esc(p.date)} · ${esc(p.method||"")}${p.note?" · "+esc(p.note):""}</div></div><div class="actions"><button class="btn sm primary" data-act="confirmPay" data-id="${p.id}">${icon("check")} وصل</button><button class="btn sm danger" data-act="rejectPay" data-id="${p.id}">ما وصلش</button></div></div>`));
  if(F("loans")) pendingLoans().forEach(l=>alerts.push(`<div class="row-item"><div class="ic-round ins">${icon("hand")}</div><div class="grow"><b>${esc(mName(l.from))} ${l.type==="repay"?"بيقول إنه سدّد":"بيقول إنه سلّف"} ${money(l.amount)}${l.to!==mine?" لـ "+esc(mName(l.to)):""}</b><div class="tiny">${esc(l.date)}${l.note?" · "+esc(l.note):""}</div></div><div class="actions"><button class="btn sm primary" data-act="confirmLoan" data-id="${l.id}">${icon("check")} تأكيد</button><button class="btn sm danger" data-act="delLoan" data-id="${l.id}">لأ</button></div></div>`));
  pendingFund().forEach(f=>alerts.push(`<div class="row-item"><div class="ic-round ins">${icon("piggy")}</div><div class="grow"><b>${esc(mName(f.memberId))} دفع اشتراك الصندوق ${money(f.amount)}</b><div class="tiny">${esc(f.date)}</div></div><button class="btn sm primary" data-act="confirmFund" data-id="${f.id}">${icon("check")} تأكيد</button></div>`));
  dueBills().filter(b=>b.left<=5).forEach(b=>alerts.push(`<div class="row-item"><div class="ic-round neg">${icon("clock")}</div><div class="grow"><b>${esc(b.title)} — ${money(b.amount)}</b><div class="tiny">${b.left<0?`متأخرة ${-b.left} يوم`:b.left===0?"مستحقة النهارده":`مستحقة بعد ${b.left} يوم`}</div></div>${isAdmin()?`<button class="btn sm" data-act="applyRec">سجّل الثابتة</button>`:""}</div>`));
  if(F("prices")) priceAlerts().slice(0,3).forEach(g=>alerts.push(`<div class="row-item"><div class="ic-round neg">${icon("tag")}</div><div class="grow"><b>«${esc(g.name)}» غلي ${C.r2(g.change)}٪</b><div class="tiny">${money(g.prev.price)} ← ${money(g.last.price)}${g.last.shop?" · "+esc(g.last.shop):""}${g.cheap&&g.cheap.price<g.last.price?` · أرخص في ${esc(g.cheap.shop||"—")} بـ ${money(g.cheap.price)}`:""}</div></div><button class="btn sm ghost" data-go="prices">الأسعار</button></div>`));
  if(F("budgets")){ const bud=S.house.budgets||{}; Object.entries(bud).forEach(([c,v])=>{ const s=S.expenses.filter(e=>monthOf(e.date)===m&&e.category===c).reduce((a,e)=>a+(+e.amount||0),0); if(+v>0&&s>v) alerts.push(`<div class="row-item"><div class="ic-round neg">${icon("chart")}</div><div class="grow"><b>تخطّيتوا ميزانية «${esc(c)}»</b><div class="tiny">${money(s)} من ${money(v)}</div></div></div>`); }); }
  const turns=F("chores")?S.chores.map(c=>({c,t:C.choreTurn(c,S.roster)})).filter(x=>x.t.who&&(!mine||x.t.who===mine)):[];
  const pinned=F("board")?S.notes.filter(n=>n.pinned).slice(0,2):[];
  const openPolls=F("polls")?S.polls.filter(p=>!p.closed&&!(p.votes||{})[S.user.uid]).length:0;
  const fundBal = F("fund") ? -(bAll[FUND]?.net||0) : null;
  const heroVal = mine ? Math.abs(myNet) : totM;
  const heroLbl = mine ? (myNet>0.009?"ليك عند السكن":myNet<-0.009?"عليك للسكن":"حسابك متصفّي") : `مصاريف ${monthName(m)}`;
  return `${installCard()}${linkBanner()}${debtCard()}${homeRent()}
  <section class="hero"><div class="l">${heroLbl}</div><div class="big num">${money(heroVal)}</div>
    <div class="row"><span class="pill">مصاريف ${esc(monthName(m))} ${money(totM)}</span>${fundBal!==null?`<span class="pill">الصندوق ${money(fundBal)}</span>`:""}${openPolls?`<button class="pill pill-btn" data-act="openPoll">🗳 ${openPolls} تصويت مستني صوتك</button>`:""}</div>
    <div class="row">${canAddExp()?`<button class="btn" data-act="addExp">${icon("plus")} مصروف</button>`:""}${mine&&F("statement")?`<button class="btn ghost" data-act="statement" data-id="${mine}">${icon("receipt")} كشف حسابي</button>`:""}</div></section>
  ${alerts.length?`<section class="card"><div class="card-head"><h2 class="h">محتاج انتباهك</h2><span class="chip neg">${alerts.length}</span></div><div class="list">${alerts.join("")}</div></section>`:""}
  ${homePolls()}
  ${homeBook()}
  ${homeJar()}
  ${F("weekly")&&["5","6"].includes(String(new Date().getDay()))?`<section class="card"><div class="row-item" style="border:0;padding:0"><div class="ic-round acc">${icon("sparkle")}</div><div class="grow"><b>تقرير الأسبوع جاهز 😄</b><div class="tiny">مين شايل السكن ومين نايم في العسل — ابعته للجروب</div></div><button class="btn sm primary" data-go="weekly">افتحه</button></div></section>`:""}
  ${F("payments")?`<section class="card"><div class="card-head"><h2 class="h">تحويلاتك</h2><button class="btn sm ghost" data-go="payments">كل التسويات</button></div>${myPlan.length?`<div class="settle">${myPlan.map(settleCard).join("")}</div>`:emptyBox("check",mine?"مفيش عليك ولا ليك تحويلات":"اختار اسمك علشان تشوف تحويلاتك")}</section>`:""}
  ${turns.length?`<section class="card"><div class="card-head"><h2 class="h">دورك</h2><button class="btn sm ghost" data-go="chores">الكل</button></div><div class="list">${turns.map(({c,t})=>`<div class="row-item"><div class="ic-round acc">${icon("broom")}</div><div class="grow"><b>${esc(c.title)}</b><div class="tiny">فاضل ${t.daysLeft} يوم</div></div></div>`).join("")}</div></section>`:""}
  <section class="card"><div class="card-head"><h2 class="h">آخر المصاريف</h2><button class="btn sm ghost" data-go="expenses">الكل</button></div>${expRows([...S.expenses].sort((a,b)=>(b.createdAt||"").localeCompare(a.createdAt||"")).slice(0,5),true)}</section>`;
}
// إعلان التصويت: أول ما التطبيق يفتح، أي تصويت مفتوح لسه ما صوّتّش فيه وما قفلتهوش بـ ✕ بيظهر نافذة تصوّت منها أو تقفلها
function pollPopup(force){
  if(!F("polls")||!canWrite()||document.querySelector("#modalRoot .modal")) return false;
  const p=S.polls.filter(x=>!x.closed&&(x.votes||{})[S.user.uid]==null&&(force||store.get("sakan-poll-x-"+x.id)!=="1")).sort((a,b)=>(b.createdAt||"").localeCompare(a.createdAt||""))[0];
  if(!p) return false; S.pollShown=S.pollShown||new Set(); if(!force&&S.pollShown.has(p.id)) return false; S.pollShown.add(p.id);
  const who=S.users[p.createdBy]?.memberId?mName(S.users[p.createdBy].memberId):"";
  modal(`<div class="poll-pop"><button class="btn icon ghost poll-x" id="ppX" aria-label="مش عاوز أصوّت">${icon("x")}</button><div class="pp-ic">🗳</div><div class="tiny">تصويت جديد${who?" من "+esc(who):""}</div><h3 style="margin:4px 0 14px">${esc(p.question)}</h3>
    <div class="list">${(p.options||[]).map((o,i)=>`<button class="poll-opt" data-pp="${i}">${esc(o)}</button>`).join("")}</div>
    <button class="btn ghost" id="ppLater" style="width:100%;margin-top:10px">بعدين</button></div>`,ov=>{
    ov.querySelectorAll("[data-pp]").forEach(b=>b.onclick=async()=>{ b.disabled=true; try{ await updateDoc(H("polls",p.id),{["votes."+S.user.uid]:+b.dataset.pp}); closeModal(); toast("اتسجّل صوتك ✅"); setTimeout(()=>pollPopup(),400); }catch(err){ b.disabled=false; fail(err); } });
    ov.querySelector("#ppX").onclick=()=>{ store.set("sakan-poll-x-"+p.id,"1"); closeModal(); toast("مش هيظهر تاني — تقدر تصوّت من صفحة التصويت"); };
    ov.querySelector("#ppLater").onclick=()=>closeModal(); });
  return true;
}
// التصويتات المفتوحة على الرئيسية: اللي لسه ما صوّتش يصوّت من هنا على طول، واللي صوّت يشوف النتيجة
function homePolls(){
  if(!F("polls")) return ""; const open=S.polls.filter(p=>!p.closed).sort((a,b)=>(b.createdAt||"").localeCompare(a.createdAt||"")).slice(0,3); if(!open.length) return "";
  return `<section class="card"><div class="card-head"><h2 class="h">${icon("poll")} تصويت</h2><button class="btn sm ghost" data-go="polls">الكل</button></div>${open.map(p=>{ const votes=p.votes||{}, tot=Object.keys(votes).length, mineV=votes[S.user.uid];
    const counts=(p.options||[]).map((_,i)=>Object.values(votes).filter(v=>v===i).length);
    return `<div class="hpoll"><b>${esc(p.question)}</b><span class="tiny">${mineV==null?"لسه ما صوّتّش":"صوّت · "+tot+" صوت"}</span><div class="list" style="margin-top:8px">${(p.options||[]).map((o,i)=>`<button class="poll-opt ${mineV===i?"mine":""}" data-act="vote" data-id="${p.id}" data-i="${i}" ${!canWrite()?"disabled":""}><span style="display:flex;justify-content:space-between;gap:8px"><span>${esc(o)}</span>${mineV!=null?`<span class="num tiny">${counts[i]}${tot?` · ${Math.round(counts[i]/tot*100)}٪`:""}</span>`:""}</span>${mineV!=null?`<span class="bar"><i style="width:${tot?counts[i]/tot*100:0}%"></i></span>`:""}</button>`).join("")}</div></div>`; }).join("")}</section>`;
}
function balBars(b){
  const list=active().concat(S.roster.filter(x=>x.active===false&&Math.abs(b[x.id]?.net||0)>0.009));
  const mx=Math.max(1,...list.map(x=>Math.abs(b[x.id]?.net||0)));
  return `<div class="bal">${list.map(x=>{ const n=b[x.id]?.net||0, w=Math.abs(n)/mx*50;
    return `<div class="balrow"><div class="who"><button data-act="statement" data-id="${x.id}">${esc(x.name)}</button>${x.id===myMember()?'<span class="chip acc">انت</span>':""}</div>
    <div class="bar"><span class="mid"></span><i style="${n>=0?`left:50%;right:auto;width:${w}%`:`right:50%;width:${w}%`};background:${n>=0?"var(--pos)":"var(--neg)"}"></i></div>
    <div class="num ${n>0.009?"pos":n<-0.009?"neg":""}">${n>0.009?"+":""}${money(n)}</div></div>`; }).join("")}</div>`;
}
function onboarding(){
  if(!isAdmin()) return `<div class="card">${emptyBox("users","لسه مفيش سكان مسجّلين","المدير لازم يضيف الأعضاء الأول، وبعدها تختار اسمك.")}</div>`;
  return `<div class="card"><div class="empty"><div class="ic-round acc">${icon("home")}</div><b>ابدأ في ٤ خطوات</b></div>
   <div class="list">${[["users","ضيف سكان الشقة","من «الأعضاء» — ولكل واحد وزن لو الأوض مختلفة","addMem"],["key","ابعت كود الدعوة","السكان يدخلوا بحساب جوجل ويختاروا أسماءهم","invite"],["receipt","حدد الفواتير الثابتة","الإيجار والإنترنت يتضافوا كل شهر بضغطة","goSettings"],["gear","اختار المزايا والصلاحيات","شغّل اللي محتاجه بس من «الإدارة»","goSettings"]].map(([ic,t,s,a],i)=>`<div class="row-item"><div class="ic-round acc">${icon(ic)}</div><div class="grow"><b>${i+1}. ${t}</b><div class="tiny">${s}</div></div><button class="btn sm" data-act="${a}">ابدأ</button></div>`).join("")}</div></div>`;
}
function filtered(){ const f=S.f,q=f.q.trim();
  return S.expenses.filter(e=>(!f.month||monthOf(e.date)===f.month)&&(!f.cat||e.category===f.cat)&&(!f.mem||e.paidBy===f.mem||(e.split?.members||[]).includes(f.mem)||Object.keys(e.split?.custom||{}).includes(f.mem))&&(!q||(e.title||"").includes(q)||(e.note||"").includes(q)))
    .sort((a,b)=>(b.date||"").localeCompare(a.date||"")||(b.createdAt||"").localeCompare(a.createdAt||"")); }
function expenses(head){
  const list=filtered(), tot=list.reduce((a,e)=>a+(+e.amount||0),0);
  return head("المصاريف",`${list.length} بند · ${money(tot)}`,`${canAddExp()?`<button class="btn primary" data-act="addExp">${icon("plus")} مصروف</button>`:""}<button class="btn" data-act="csv">${icon("download")} CSV</button>`)+linkBanner()+
  `<section class="card"><div class="filters"><select id="fMonth">${monthOptions(S.f.month)}</select>
   <select id="fCat"><option value="">كل الفئات</option>${cats().map(c=>`<option ${c===S.f.cat?"selected":""}>${c}</option>`).join("")}</select>
   <select id="fMem"><option value="">كل الأعضاء</option>${S.roster.map(m=>`<option value="${m.id}" ${m.id===S.f.mem?"selected":""}>${esc(m.name)}</option>`).join("")}</select>
   <input id="fQ" type="search" placeholder="بحث…" value="${esc(S.f.q)}"></div>${expRows(list,false)}</section>`;
}
function payments(head){
  const mine=myMember(), plan=C.settlePlan(C.balances(data(),""));
  const visible=p=>PM("seeAll")||isAdmin()||p.from===mine||p.to===mine;
  const list=S.payments.filter(p=>(!S.f.month||monthOf(p.date)===S.f.month)&&visible(p)).sort((a,b)=>(b.date||"").localeCompare(a.date||"")||(b.createdAt||"").localeCompare(a.createdAt||""));
  return head("التسويات",PM("payConfirm")?"الدفعة اللي يسجّلها الدافع بتستنى تأكيد المستلم":"",`<button class="btn" data-act="monthImg">${icon("wa")} صورة للجروب</button>`+(canAddExp()?`<button class="btn primary" data-act="addPay">${icon("plus")} دفعة</button>`:""))+linkBanner()+
  `${PM("seeAll")||isAdmin()?`<section class="card"><div class="card-head"><h2 class="h">مين ليه ومين عليه</h2><span class="tiny">اضغط الاسم لكشف الحساب</span></div>${balBars(C.balances(data(),""))}</section>`:""}
  <section class="card"><div class="card-head"><h2 class="h">المطلوب دلوقتي</h2></div><div class="settle">${plan.filter(visible).length?plan.filter(visible).map(settleCard).join(""):emptyBox("check","مفيش تحويلات مطلوبة")}</div></section>
  <section class="card"><div class="card-head"><h2 class="h">سجل الدفعات</h2><select id="fMonth" style="max-width:200px">${monthOptions(S.f.month)}</select></div>
  ${list.length?`<div class="list">${list.map(p=>{ const canConf=!C.confirmed(p)&&(isAdmin()||p.to===mine);
    return `<div class="row-item"><div class="ic-round ${C.confirmed(p)?"pos":"neg"}">${icon(C.confirmed(p)?"check":"clock")}</div><div class="grow"><b>${esc(mName(p.from))} ← ${esc(mName(p.to))}</b><div class="tiny">${esc(p.date)} · ${esc(p.method||"")} · ${C.confirmed(p)?"مؤكدة":"مستنية تأكيد"}${p.note?" · "+esc(p.note):""}</div></div>
    <div style="display:grid;gap:6px;justify-items:end"><span class="amt">${money(p.amount)}</span><div class="actions">${canConf?`<button class="btn sm primary" data-act="confirmPay" data-id="${p.id}">وصل</button>`:""}${(isAdmin()||(p.createdBy===S.user.uid&&!C.confirmed(p)))?`<button class="btn sm icon" data-act="editPay" data-id="${p.id}">${icon("edit")}</button><button class="btn sm icon danger" data-act="delPay" data-id="${p.id}">${icon("trash")}</button>`:""}</div></div></div>`}).join("")}</div>`:emptyBox("swap","مفيش دفعات","بعد ما تدفع بإنستاباي دوس «دفعت» تحت التحويل.")}</section>`;
}
function fund(head){
  const f=S.house.fundCfg||{}; const monthly=+f.monthly||0; const m=monthOf(today());
  const b=C.balances(data(),""); const bal=-(b[FUND]?.net||0);
  const paidThis=new Set(S.fund.filter(x=>monthOf(x.date)===m&&C.confirmed(x)).map(x=>x.memberId));
  const pend=new Set(S.fund.filter(x=>monthOf(x.date)===m&&!C.confirmed(x)).map(x=>x.memberId));
  const spent=S.expenses.filter(e=>e.paidBy===FUND).reduce((a,e)=>a+(+e.amount||0),0);
  const list=[...S.fund].sort((a,b)=>(b.date||"").localeCompare(a.date||""));
  const mine=myMember();
  return head("الصندوق المشترك",monthly?`الاشتراك الشهري ${money(monthly)} للفرد`:"المدير يحدد الاشتراك من «الإدارة»",
    canWrite()&&(isAdmin()||(PM("memberFund")&&mine))?`<button class="btn primary" data-act="addFund">${icon("plus")} اشتراك</button>`:"")+
  `<section class="hero"><div class="l">رصيد الصندوق</div><div class="big num">${money(bal)}</div><div class="row"><span class="pill">اتصرف منه ${money(spent)}</span><span class="pill">دفعوا الشهر ده ${paidThis.size} من ${active().length}</span></div></section>
  <section class="card"><div class="card-head"><h2 class="h">اشتراك ${esc(monthName(m))}</h2></div><div class="list">${active().map(x=>`<div class="row-item"><div class="ic-round ${paidThis.has(x.id)?"pos":pend.has(x.id)?"":"neg"}">${icon(paidThis.has(x.id)?"check":pend.has(x.id)?"clock":"x")}</div><div class="grow"><b>${esc(x.name)}</b><div class="tiny">${paidThis.has(x.id)?"دفع":pend.has(x.id)?"مستني تأكيد المدير":"لسه ما دفعش"}</div></div>${!paidThis.has(x.id)&&!pend.has(x.id)&&monthly&&canWrite()&&(isAdmin()||x.id===mine)?`<button class="btn sm" data-act="addFund" data-mem="${x.id}">سجّل</button>`:""}</div>`).join("")}</div>
  <p class="tiny" style="margin:12px 0 0">علشان تصرف من الصندوق: سجّل مصروف واختار في «مين دفع» ← الصندوق.</p></section>
  <section class="card"><div class="card-head"><h2 class="h">الحركات</h2></div>${list.length?`<div class="list">${list.map(x=>`<div class="row-item"><div class="ic-round ins">${icon("piggy")}</div><div class="grow"><b>${esc(mName(x.memberId))}</b><div class="tiny">${esc(x.date)} · ${C.confirmed(x)?"مؤكد":"مستني تأكيد"}${x.note?" · "+esc(x.note):""}</div></div><span class="amt">${money(x.amount)}</span>
   ${isAdmin()&&!C.confirmed(x)?`<button class="btn sm primary" data-act="confirmFund" data-id="${x.id}">تأكيد</button>`:""}${isAdmin()||(x.createdBy===S.user.uid&&!C.confirmed(x))?`<button class="btn sm icon danger" data-act="delFund" data-id="${x.id}">${icon("trash")}</button>`:""}</div>`).join("")}</div>`:emptyBox("piggy","مفيش اشتراكات لسه")}</section>`;
}
function shopping(head){
  const open=S.shopping.filter(x=>!x.bought).sort((a,b)=>(a.createdAt||"").localeCompare(b.createdAt||""));
  const done=S.shopping.filter(x=>x.bought).sort((a,b)=>(b.boughtAt||"").localeCompare(a.boughtAt||""));
  const can=canWrite()&&(isAdmin()||(PM("memberShopping")&&myMember()));
  return head("قائمة المشتريات",`${open.length} محتاجين يتشروا`)+linkBanner()+
  `<section class="card">${can?`<div class="actions" style="margin-bottom:14px"><input id="shItem" placeholder="ناقص إيه؟" maxlength="60" style="flex:2 1 200px"><input id="shQty" placeholder="الكمية" maxlength="20" style="flex:1 1 90px"><button class="btn primary" data-act="addShop">${icon("plus")} أضف</button></div>`:""}
   ${open.length?`<div class="list">${open.map(x=>`<div class="row-item"><div class="ic-round acc">${icon("cart")}</div><div class="grow"><b>${esc(x.item)}${x.qty?` <span class="sub">× ${esc(x.qty)}</span>`:""}</b><div class="tiny">طلبه ${esc(mName(x.addedBy))}</div></div>
    <div class="actions">${canAddExp()?`<button class="btn sm primary" data-act="buyShop" data-id="${x.id}">اشتريته</button>`:""}${isAdmin()||x.createdBy===S.user.uid?`<button class="btn sm icon danger" data-act="delShop" data-id="${x.id}">${icon("trash")}</button>`:""}</div></div>`).join("")}</div>`:emptyBox("cart","القائمة فاضية","أي حاجة تخلص في البيت اكتبها هنا.")}
   ${done.length?`<div class="actions" style="margin-top:14px"><button class="btn sm" data-act="toggleBought">${S.showBought?"إخفاء":"عرض"} اللي اتشرى (${done.length})</button>${isAdmin()?`<button class="btn sm" data-act="clearBought">مسح اللي اتشرى</button>`:""}</div>
   ${S.showBought?`<div class="list" style="margin-top:10px">${done.slice(0,40).map(x=>`<div class="row-item done"><div class="grow"><b>${esc(x.item)}</b><div class="tiny">اشتراه ${esc(mName(x.boughtBy))} · ${esc(fmtDT(x.boughtAt))}</div></div></div>`).join("")}</div>`:""}`:""}</section>`;
}
function chores(head){
  const mine=myMember();
  return head("المهام بالدور","الدور بيلف لوحده على المشاركين",isAdmin()?`<button class="btn primary" data-act="addChore">${icon("plus")} مهمة</button>`:"")+linkBanner()+
  `<section class="card">${S.chores.length?`<div class="list">${S.chores.map(c=>{ const t=C.choreTurn(c,S.roster); const dn=c.lastDone&&c.lastDone.date>=t.periodStart;
    return `<div class="row-item ${dn?"done":""}"><div class="ic-round ${t.who===mine?"acc":""}">${icon("broom")}</div><div class="grow"><b>${esc(c.title)}</b><div class="tiny">كل ${+c.everyDays||7} يوم · الدور على <b style="display:inline" class="acc">${esc(t.who?mName(t.who):"—")}</b>${t.who===mine?" (انت)":""} · فاضل ${t.daysLeft} يوم · بعده ${esc(t.next?mName(t.next):"—")}</div>${c.lastDone?`<div class="tiny">آخر مرة: ${esc(mName(c.lastDone.by))} — ${esc(c.lastDone.date)}</div>`:""}</div>
    <div class="actions">${canWrite()&&!dn?`<button class="btn sm primary" data-act="doneChore" data-id="${c.id}">${icon("check")} خلصت</button>`:""}${dn?'<span class="chip pos">اتعملت</span>':""}${isAdmin()?`<button class="btn sm icon danger" data-act="delChore" data-id="${c.id}">${icon("trash")}</button>`:""}</div></div>`}).join("")}</div>`:emptyBox("broom","مفيش مهام",isAdmin()?"دوس «مهمة» واختار المشاركين.":"")}</section>`;
}
function board(head){
  const can=canWrite()&&(isAdmin()||(PM("memberNotes")&&myMember()));
  const list=[...S.notes].sort((a,b)=>(b.pinned?1:0)-(a.pinned?1:0)||(b.createdAt||"").localeCompare(a.createdAt||""));
  return head("لوحة الإعلانات","")+linkBanner()+`<section class="card">${can?`<div class="actions" style="margin-bottom:14px;align-items:stretch"><textarea id="ntText" rows="2" maxlength="600" placeholder="اكتب إعلان للسكن…" style="flex:1 1 260px"></textarea><button class="btn primary" data-act="addNote">انشر</button></div>`:""}
  ${list.length?`<div class="list">${list.map(n=>`<div class="row-item ${n.pinned?"pinned":""}"><div class="ic-round acc">${icon(n.pinned?"pin":"mega")}</div><div class="grow"><div class="note-text">${esc(n.text)}</div><div class="tiny">${esc(n.memberId?mName(n.memberId):"المدير")} · ${esc(fmtDT(n.createdAt))}</div></div>
   <div class="actions">${isAdmin()?`<button class="btn sm" data-act="pinNote" data-id="${n.id}">${n.pinned?"فك":"ثبّت"}</button>`:""}${isAdmin()||n.createdBy===S.user.uid?`<button class="btn sm icon danger" data-act="delNote" data-id="${n.id}">${icon("trash")}</button>`:""}</div></div>`).join("")}</div>`:emptyBox("mega","مفيش إعلانات")}</section>`;
}
function polls(head){
  const can=canWrite()&&(isAdmin()||PM("memberPolls"));
  const list=[...S.polls].sort((a,b)=>(a.closed?1:0)-(b.closed?1:0)||(b.createdAt||"").localeCompare(a.createdAt||""));
  return head("التصويت","",can?`<button class="btn primary" data-act="addPoll">${icon("plus")} تصويت</button>`:"")+
  `<div class="grid">${list.length?list.map(p=>{ const votes=p.votes||{}; const tot=Object.keys(votes).length; const mineV=votes[S.user.uid];
    const counts=(p.options||[]).map((_,i)=>Object.values(votes).filter(v=>v===i).length);
    return `<section class="card"><div class="card-head"><h2 class="h">${esc(p.question)}</h2>${p.closed?'<span class="chip">اتقفل</span>':`<span class="chip acc">${tot} صوت</span>`}</div>
    <div class="list">${(p.options||[]).map((o,i)=>`<button class="poll-opt ${mineV===i?"mine":""}" data-act="vote" data-id="${p.id}" data-i="${i}" ${p.closed||!canWrite()?"disabled":""}><span style="display:flex;justify-content:space-between;gap:8px"><span>${esc(o)}</span><span class="num tiny">${counts[i]}${tot?` · ${Math.round(counts[i]/tot*100)}٪`:""}</span></span><span class="bar"><i style="width:${tot?counts[i]/tot*100:0}%"></i></span></button>`).join("")}</div>
    <div class="actions" style="margin-top:12px"><span class="tiny">${esc(fmtDT(p.createdAt))}</span>${isAdmin()||p.createdBy===S.user.uid?`<button class="btn sm" data-act="closePoll" data-id="${p.id}">${p.closed?"افتح":"اقفل"}</button><button class="btn sm icon danger" data-act="delPoll" data-id="${p.id}">${icon("trash")}</button>`:""}</div></section>`; }).join(""):`<section class="card">${emptyBox("poll","مفيش تصويت","نجيب مكنسة جديدة؟ نغيّر باقة النت؟ اسأل السكن.")}</section>`}</div>`;
}
function meters(head){
  const types=["كهرباء","مياه","غاز"]; const prices=S.house.meterPrices||{};
  const can=canWrite()&&(isAdmin()||PM("memberMeters"));
  const byType=t=>S.meters.filter(r=>r.type===t).sort((a,b)=>(a.date||"").localeCompare(b.date||""));
  return head("العدادات","سجّل القراية كل شهر، والاستهلاك والفاتورة بيتحسبوا لوحدهم",can?`<button class="btn primary" data-act="addMeter">${icon("plus")} قراية</button>`:"")+
  `<div class="grid">${types.map(t=>{ const rs=byType(t); const pr=prices[t]||{};
    const rows=rs.map((r,i)=>{ const prev=rs[i-1]; const cons=prev?r2(r.reading-prev.reading):null; const cost=cons!=null&&pr.unit?r2(cons*(+pr.unit)+(+pr.fixed||0)):null; return {r,cons,cost}; }).reverse();
    return `<section class="card"><div class="card-head"><h2 class="h">${icon("bolt")} ${t}</h2><span class="tiny">${pr.unit?`${money(pr.unit)} للوحدة${pr.fixed?` + ${money(pr.fixed)} ثابت`:""}`:"السعر مش متحدد"}</span></div>
    ${rows.length?`<div class="list">${rows.slice(0,8).map(({r,cons,cost})=>`<div class="row-item"><div class="grow"><b class="num" style="text-align:right">${r.reading}</b><div class="tiny">${esc(r.date)}${cons!=null?` · استهلاك ${cons}`:" · أول قراية"}</div></div>
     ${cost!=null?`<span class="amt">${money(cost)}</span>`:""}<div class="actions">${cost!=null&&canAddExp()&&!r.expenseId?`<button class="btn sm primary" data-act="meterToExp" data-id="${r.id}" data-cost="${cost}" data-cons="${cons}">مصروف</button>`:""}${r.expenseId?'<span class="chip pos">اتسجّل</span>':""}${isAdmin()||r.createdBy===S.user.uid?`<button class="btn sm icon danger" data-act="delMeter" data-id="${r.id}">${icon("trash")}</button>`:""}</div></div>`).join("")}</div>`:emptyBox("bolt","مفيش قرايات")}</section>`; }).join("")}</div>`;
}
function deposits(head){
  const holder=S.house.depositHolder||""; const totalDep=S.roster.reduce((a,m)=>a+(+m.deposit||0),0);
  return head("التأمين والعهد","تأمين الشقة اللي دفعه كل ساكن، وحاجات البيت مع مين",isAdmin()?`<button class="btn primary" data-act="addItem">${icon("plus")} عهدة</button>`:"")+
  `<div class="grid3"><div class="stat"><div class="l"><span class="ic">${icon("shield")}</span>إجمالي التأمين</div><div class="v">${money(totalDep)}</div></div>
   <div class="stat"><div class="l"><span class="ic">${icon("wallet")}</span>التأمين مع</div><div class="v" style="font-size:1.1rem">${esc(holder?(holder==="landlord"?"صاحب الشقة":mName(holder)):"مش متحدد")}</div></div>
   <div class="stat"><div class="l"><span class="ic">${icon("key")}</span>عدد العهد</div><div class="v">${S.items.length}</div></div></div>
  <section class="card"><div class="card-head"><h2 class="h">تأمين كل ساكن</h2>${isAdmin()?`<button class="btn sm" data-act="depHolder">مين ماسك التأمين؟</button>`:""}</div>
   <div class="list">${S.roster.map(m=>`<div class="row-item"><div class="ic-round ${m.active===false?"":"acc"}">${icon("shield")}</div><div class="grow"><b>${esc(m.name)}</b><div class="tiny">${m.active===false?"ساب السكن":"ساكن"}${m.joined?" · من "+esc(m.joined):""}</div></div><span class="amt">${money(m.deposit||0)}</span>
   ${isAdmin()?`<div class="actions"><button class="btn sm icon" data-act="editMem" data-id="${m.id}">${icon("edit")}</button>${m.active!==false?`<button class="btn sm" data-act="moveOut" data-id="${m.id}">${icon("door")} تسوية خروج</button>`:""}</div>`:""}</div>`).join("")||emptyBox("users","مفيش سكان")}</div></section>
  <section class="card"><div class="card-head"><h2 class="h">عهد البيت</h2></div>${S.items.length?`<div class="list">${S.items.map(it=>`<div class="row-item"><div class="ic-round">${icon("key")}</div><div class="grow"><b>${esc(it.name)}</b><div class="tiny">مع ${esc(it.holder?mName(it.holder):"البيت")}${it.value?" · قيمتها "+money(it.value):""}${it.note?" · "+esc(it.note):""}</div></div>${isAdmin()?`<div class="actions"><button class="btn sm icon" data-act="editItem" data-id="${it.id}">${icon("edit")}</button><button class="btn sm icon danger" data-act="delItem" data-id="${it.id}">${icon("trash")}</button></div>`:""}</div>`).join("")}</div>`:emptyBox("key","مفيش عهد","مفاتيح، ريموت التكييف، الغسالة… سجّلها هنا.")}</section>`;
}
function contacts(head){
  return head("أرقام مهمة وقوانين السكن","",isAdmin()?`<button class="btn primary" data-act="addContact">${icon("plus")} رقم</button>`:"")+
  `<div class="grid"><section class="card"><div class="card-head"><h2 class="h">أرقام مهمة</h2></div>${S.contacts.length?`<div class="list">${S.contacts.map(c=>`<div class="row-item"><div class="ic-round acc">${icon("phone")}</div><div class="grow"><b>${esc(c.name)}</b><div class="tiny">${esc(c.role||"")} · <span class="num">${esc(c.phone||"")}</span></div></div>
   <div class="actions"><button class="btn sm icon" data-copy="${esc(c.phone||"")}" data-msg="اتنسخ الرقم" title="نسخ">${icon("copy")}</button>${waPhone(c.phone)?`<a class="btn sm icon" href="https://wa.me/${waPhone(c.phone)}" target="_blank" rel="noopener noreferrer" title="واتساب">${icon("wa")}</a>`:""}${isAdmin()?`<button class="btn sm icon danger" data-act="delContact" data-id="${c.id}">${icon("trash")}</button>`:""}</div></div>`).join("")}</div>`:emptyBox("phone","مفيش أرقام","صاحب الشقة، البوّاب، السبّاك، الكهربائي…")}</section>
  <section class="card"><div class="card-head"><h2 class="h">قوانين السكن</h2>${isAdmin()?`<button class="btn sm" data-act="editRules">${icon("edit")} تعديل</button>`:""}</div>${S.house.rulesText?`<div class="note-text">${esc(S.house.rulesText)}</div>`:emptyBox("door","مفيش قوانين مكتوبة","مواعيد الهدوء، الضيوف، النضافة…")}</section></div>`;
}
function myPayCard(){ const mine=myMember(), u=me();
  return `${mine&&canWrite()&&F("instapay")?`<section class="card"><div class="card-head"><h2 class="h">بيانات الدفع بتاعتي</h2></div><p class="sub" style="margin:0 0 12px">بتظهر للسكان جنب أي تحويل ليك. لينك إنستاباي من الأبلكيشن: «استلام أموال» ← «مشاركة رابط الدفع».</p>
   <div class="form"><label class="f full">لينك إنستاباي<input id="myInsta" dir="ltr" value="${esc(u.instapay||"")}" placeholder="https://ipn.eg/S/..." maxlength="300"></label>
   <label class="f">عنوان إنستاباي<input id="myIpa" dir="ltr" value="${esc(u.ipa||"")}" placeholder="name@instapay" maxlength="60"></label>
   <label class="f">رقم المحفظة<input id="myWallet" dir="ltr" value="${esc(u.wallet||"")}" placeholder="01xxxxxxxxx" maxlength="20"></label>
   <label class="f">واتساب<input id="myPhone" dir="ltr" value="${esc(u.phone||"")}" placeholder="01xxxxxxxxx" maxlength="20"></label>
   <div class="full actions"><button class="btn primary" data-act="saveMyPay">حفظ</button>${F("statement")?`<button class="btn" data-act="statement" data-id="${mine}">كشف حسابي</button>`:""}</div></div></section>`:""}`;
}
// «حسابي»: كل اللي يخصّك إنت كشخص — هيدر، أرقامك، تاريخ صرفك، تسوياتك، وإعداداتك في قايمة مرتّبة
function myMonthStats(mine){
  const d=data(), m=monthOf(today()); const by={}; const cats={}; let n=0;
  for(const e of S.expenses){ const sh=C.shares(e,S.roster)[mine]||0; const mo=monthOf(e.date); if(sh) by[mo]=(by[mo]||0)+sh;
    if(mo===m){ if(sh) cats[e.category||"تانية"]=(cats[e.category||"تانية"]||0)+sh; if(e.paidBy===mine) n++; } }
  const bm=C.balances(d,m)[mine]||{paid:0,share:0,net:0};
  const months=[]; const t=new Date(m+"-01T00:00:00"); for(let k=5;k>=0;k--){ const x=new Date(t.getFullYear(),t.getMonth()-k,1); const key=x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0"); months.push([key,r2(by[key]||0)]); }
  const prev=months[4][1], cur=months[5][1];
  return {m,bm,n,cats:Object.entries(cats).sort((a,b)=>b[1]-a[1]).slice(0,5),months,prev,cur};
}
function account(head){
  const mine=myMember(), b=C.balances(data(),""), net=mine?(b[mine]?.net||0):0, perm=("Notification" in window)?Notification.permission:"unsupported";
  const plan=mine?C.settlePlan(b).filter(p=>p.from===mine||p.to===mine):[];
  const st=mine?myMonthStats(mine):null; const first=esc(((mine&&mName(mine))||S.user.displayName||"").split(" ")[0]);
  const sw=on=>`<span class="sw-vis ${on?"on":""}" aria-hidden="true"></span>`;
  const row=(ic,title,sub,right,attrs,cls="")=>`<button class="set-row ${cls}" ${attrs}><span class="set-ic">${icon(ic)}</span><span class="grow"><b>${title}</b>${sub?`<span class="tiny">${sub}</span>`:""}</span>${right||'<span class="chev" aria-hidden="true">‹</span>'}</button>`;
  const pushOn=perm==="granted"&&pushOk(), devOk=pushOn&&S.pushKey&&me().push?.[S.pushKey];
  const delta=st&&st.prev?Math.round((st.cur-st.prev)/st.prev*100):null;
  const maxM=st?Math.max(1,...st.months.map(x=>x[1])):1, maxC=st&&st.cats.length?st.cats[0][1]:1;
  return head("حسابي","")+`
  <section class="acc-hero">
    <div class="acc-top"><img class="avatar big" alt="" src="${esc(S.user.photoURL||"")}" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'">
      <div class="grow"><span class="acc-hi">أهلًا ${first} 👋</span><b class="acc-name">${esc(S.user.displayName||"")}</b><span class="acc-mail" dir="ltr">${esc(S.user.email||"")}</span></div></div>
    <div class="acc-chips"><span>${esc(C.ROLES[role()])}</span><span>${mine?"باسم "+esc(mName(mine)):"مش مربوط باسم"}</span><span>${icon("home")} ${esc(S.house?.name||"")}</span></div>
    ${mine?`<div class="acc-bal"><span class="tiny">رصيدك الكلّي</span><b class="num">${money(Math.abs(net))}</b><span class="acc-state ${net>0.009?"pos":net<-0.009?"neg":""}">${net>0.009?"ليك فلوس عند الناس":net<-0.009?"عليك فلوس":"متصفّي مع الكل ✨"}</span></div>
    <div class="acc-qa">${F("statement")?`<button data-act="statement" data-id="${mine}">${icon("receipt")}<span>كشف حسابي</span></button>`:""}${canWrite()?`<button data-act="addExp">${icon("plus")}<span>مصروف</span></button>`:""}${canWrite()&&F("payments")?`<button data-act="addPay">${icon("swap")}<span>تحويل</span></button>`:""}${navItems().some(i=>i[0]==="notifs")?`<button data-go="notifs">${icon("bell")}<span>التنبيهات</span></button>`:""}</div>`:""}
  </section>
  ${linkBanner()}
  ${st?`<section class="card"><div class="card-head"><h2 class="h">${icon("chart")} شهرك — ${esc(C.monthName(st.m))}</h2>${delta!==null?`<span class="chip ${delta>0?"neg":"pos"}">${delta>0?"↑":"↓"} ${Math.abs(delta)}% عن اللي فات</span>`:""}</div>
    <div class="acc-stats">
      <div><span class="tiny">نصيبي</span><b class="num">${money(st.bm.share)}</b></div>
      <div><span class="tiny">دفعت من جيبي</span><b class="num">${money(st.bm.paid)}</b></div>
      <div><span class="tiny">مصاريف سجّلتها</span><b class="num">${st.n}</b></div>
      <div><span class="tiny">صافي الشهر</span><b class="num ${st.bm.net>0.009?"pos":st.bm.net<-0.009?"neg":""}">${st.bm.net>0.009?"+":st.bm.net<-0.009?"−":""}${money(Math.abs(st.bm.net))}</b></div></div>
    <div class="acc-chart">${st.months.map(([k,v],i)=>`<div class="col ${i===5?"cur":""}" title="${esc(C.monthName(k))}: ${money(v)}"><span class="v">${v?Math.round(v):""}</span><i style="height:${Math.max(4,v/maxM*100)}%"></i><span class="k">${esc(C.monthName(k).split(" ")[0])}</span></div>`).join("")}</div>
    ${st.cats.length?`<div class="acc-cats"><span class="tiny">نصيبي الشهر ده رايح فين</span>${st.cats.map(([c,v])=>`<div class="ac-row"><span>${esc(c)}</span><i><u style="width:${v/maxC*100}%"></u></i><b class="num">${money(v)}</b></div>`).join("")}</div>`:""}</section>`:""}
  ${plan.length?`<section class="card"><div class="card-head"><h2 class="h">${icon("swap")} تسوياتي</h2><span class="tiny">${plan.length} ${plan.length>2?"تسويات":"تسوية"}</span></div><div class="list">${plan.map(settleCard).join("")}</div></section>`:""}
  ${myPayCard()}
  <section class="card set-group"><h2 class="h set-h">الإعدادات</h2>
    ${F("notifications")?(pushOn?row("bell","إشعارات الموبايل",devOk?"الجهاز ده مسجّل ✅":"بيسجّل الجهاز…",`<span class="chip pos">شغّالة</span>`,'data-act="pushTest" title="جرّب"'):perm==="denied"?row("bell","إشعارات الموبايل","مقفولة من المتصفح — افتحها من إعدادات الموقع",`<span class="chip neg">مقفولة</span>`,"disabled"):perm==="unsupported"?row("bell","إشعارات الموبايل",canInstall()?"ثبّت التطبيق الأول":"المتصفح مش بيدعمها",`<span class="chip">غير متاحة</span>`,canInstall()?'data-act="installApp"':"disabled"):row("bell","فعّل الإشعارات","توصلك حتى والموقع مقفول","",'data-act="enableNotif"')):""}
    ${F("notifications")&&pushOn?`<details class="set-more"><summary>${icon("gear")} اختار الإشعارات اللي توصلك</summary><div class="np-list">${PUSH_TYPES.map(([k,l])=>`<label class="toggle"><span class="grow">${l}</span><span class="switch"><input type="checkbox" data-np="${k}" ${me().notifPrefs?.[k]!==false?"checked":""}><span></span></span></label>`).join("")}</div><button class="btn sm" data-act="pushTest" style="margin-top:8px">${icon("bell")} ابعت إشعار تجربة</button></details>`:""}
    ${row(isDark()?"moon":"sun","الوضع الغامق",isDark()?"شغّال":"مقفول",sw(isDark()),'data-act="theme"')}
    ${bioAllowed()&&bioSupported()?row("lock","قفل بالبصمة",bioOn()?"شغّال على الجهاز ده — بيقفل لما تسيبه دقيقة":"افتح التطبيق ببصمتك أو وشّك",sw(bioOn()),'data-act="bioToggle"'):""}
    ${"vibrate" in navigator?row("phone","اهتزاز خفيف","رجّة صغيرة لما تحفظ أو تأكّد حاجة",sw(hapticOn()),'data-act="haptic"'):""}
    ${row("sparkle",`كلب السكن «${esc(Dog.cfg.name)}» 🐶`,Dog.cfg.on?"قاعد في ركن الشاشة وبيعلّق على الفلوس":"مقفول",sw(Dog.cfg.on),'data-act="dogOn"')}
    ${Dog.cfg.on?`<details class="set-more" id="dogSet" ${S.dogOpen?"open":""}><summary>${icon("gear")} إعدادات الكلب وشكله</summary>${Dog.settingsHtml()}</details>`:""}
    ${canInstall()?row("download","ثبّت التطبيق","أيقونة على الشاشة الرئيسية زي أي أبلكيشن","",'data-act="installApp"'):""}
    ${Object.keys(S.memberships).length>1?`<label class="set-row"><span class="set-ic">${icon("home")}</span><span class="grow"><b>السكن الحالي</b><span class="tiny">بدّل بين السكنات</span></span><select id="accHouse" class="set-sel">${Object.entries(S.memberships).map(([id,n])=>`<option value="${id}" ${id===S.hid?"selected":""}>${esc(n)}</option>`).join("")}</select></label>`:""}
    ${isSuper()?row("shield","لوحة السوبر أدمن","استهلاك الداتا · النسخ · التنضيف","",'data-go="super"'):""}
    ${row("plus","سكن جديد أو انضم بكود","","",'data-act="newHouse"')}
    ${row("logout","تسجيل خروج","",`<span></span>`,'data-act="logout"',"danger")}
  </section>`;
}
/* ---------------- لوحة السوبر أدمن ----------------
   للسوبر بس: استهلاك الداتا مقابل حدود Firebase المجانية، النسخ الاحتياطية، وأدوات التنضيف.
   المسح بيتعمل على دفعات (writeBatch) من غير ما يملّى سجل التعديلات. */
const FREE={store:1024**3, reads:50000, writes:20000, dels:20000};
const kb=n=>n>=1048576?(n/1048576).toLocaleString("ar-EG",{maximumFractionDigits:2})+" ميجا":n>=1024?Math.round(n/1024).toLocaleString("ar-EG")+" كيلو":Math.round(n).toLocaleString("ar-EG")+" بايت";
const SUP_AR={roster:"السكان",expenses:"المصاريف",payments:"التحويلات",fund:"الصندوق",shopping:"المشتريات",chores:"المهام",notes:"الإعلانات",polls:"التصويتات",meters:"العدادات",items:"العهد",contacts:"الأرقام",guests:"الضيوف",loans:"السلف",closings:"قفل الشهور",prices:"الأسعار",jar:"الحصالة",bookings:"الحجوزات",users:"الحسابات",audit:"سجل التعديلات",receipts:"صور الإيصالات",backups:"النسخ الاحتياطية"};
const ago=m=>{ const d=new Date(); d.setMonth(d.getMonth()-m); return d.toISOString(); };
async function superScan(){
  if(S.sup?.busy) return; S.sup={...(S.sup||{}),busy:true}; render();
  try{ const r={};
    const rs=await getDocs(HC("receipts")); let rb=0, old3=0; rs.forEach(d=>{ const x=d.data(); rb+=(x.data||"").length*0.75; if((x.createdAt||"")<ago(3)) old3++; });
    r.receipts={n:rs.size,b:rb,old3};
    const ac=await getCountFromServer(HC("audit")), aold=await getCountFromServer(query(HC("audit"),where("at","<",ago(3))));
    r.audit={n:ac.data().count,old3:aold.data().count};
    r.at=iso(); S.sup={scan:r,busy:false};
  }catch(e){ S.sup={...(S.sup||{}),busy:false}; fail(e); } render();
}
async function bulkDel(refs,label){
  let n=0; for(let i=0;i<refs.length;i+=400){ const b=writeBatch(db); refs.slice(i,i+400).forEach(r=>b.delete(r)); await b.commit(); n+=Math.min(400,refs.length-i); }
  await audit("cleanup",{col:"house",id:S.hid},null,{what:label,count:n}); toast(`اتمسح ${n.toLocaleString("ar-EG")} — ${label}`); S.sup=null; superScan();
}
// تنبيه للسوبر لو المساحة قرّبت من الحد المجاني (التقدير من الداتا المحمّلة؛ القراءات اليومية مش متاحة للموقع نفسه)
async function usageWatch(){
  if(S.usageChecked||!isSuper()||!BK_COLS.every(k=>S.loaded[k])) return; S.usageChecked=true;
  const est=BK_COLS.reduce((a,k)=>a+JSON.stringify(S[k]||[]).length,0)*1.4+(S.house.backups||[]).reduce((a,x)=>a+(+x.size||0),0);
  const pct=est/FREE.store*100, lvl=pct>=90?90:pct>=70?70:pct>=50?50:0; if(!lvl) return;
  try{ await fbSet(H("audit",`usage_${lvl}_${monthOf(today())}`),{at:iso(),uid:S.user.uid,action:"notify",col:"usage",refId:String(lvl),before:null,after:{pct:Math.round(pct)}}); }catch(_){ return; }
  pushSend([S.user.uid],`⚠️ المساحة وصلت ${Math.round(pct)}٪`,`الداتا قرّبت من الـ 1 جيجا المجانية — افتح لوحة السوبر ونضّف (صور الإيصالات القديمة أول حاجة).`,"super","admin");
}
function superView(head){
  if(!isSuper()) return head("لوحة السوبر أدمن","")+emptyBox("lock","اللوحة دي للسوبر أدمن بس","");
  const sz=k=>JSON.stringify(S[k]||[]).length;
  const cols=BK_COLS.filter(k=>Array.isArray(S[k])).map(k=>[k,S[k].length,sz(k)]);
  cols.push(["users",Object.keys(S.users).length,JSON.stringify(S.users).length]);
  const sc=S.sup?.scan; const bks=S.house.backups||[]; const bkB=bks.reduce((a,x)=>a+(+x.size||0),0);
  if(sc){ cols.push(["receipts",sc.receipts.n,sc.receipts.b],["audit",sc.audit.n,sc.audit.n*600]); }
  cols.push(["backups",bks.length,bkB]);
  const total=cols.reduce((a,c)=>a+c[2],0)*1.4; // تقدير: Firestore بيزوّد فهارس ومفاتيح
  const pct=Math.min(100,total/FREE.store*100), mx=Math.max(1,...cols.map(c=>c[2]));
  const docs=cols.reduce((a,c)=>a+c[1],0);
  const devs=Object.values(S.users).reduce((a,u)=>a+Object.keys(u.push||{}).length,0);
  const act7=Object.values(S.users).filter(u=>u.lastActive&&u.lastActive>ago(0.25)).length;
  const boughtN=S.shopping.filter(x=>x.bought).length, closedP=S.polls.filter(p=>p.closed).length, oldNotes=S.notes.filter(n=>!n.pinned&&(n.createdAt||"")<ago(2)).length;
  const fb="https://console.firebase.google.com/project/"+firebaseConfig.projectId;
  const tool=(ic,title,sub,n,act,dis)=>`<div class="sup-tool"><span class="set-ic">${icon(ic)}</span><div class="grow"><b>${title}</b><span class="tiny">${sub}</span></div><button class="btn sm danger" data-act="${act}" ${dis||!n?"disabled":""}>${n===null?"احسب الأول":"امسح "+(+n).toLocaleString("ar-EG")}</button></div>`;
  return head("لوحة السوبر أدمن","استهلاك الداتا · النسخ · التنضيف — بتظهر ليك إنت بس",`<button class="btn" data-act="supScan" ${S.sup?.busy?"disabled":""}>${icon("history")} ${S.sup?.busy?"بيحسب…":"حدّث الأرقام"}</button>`)+`
  <section class="sup-hero">
    <div class="sup-ring" style="--p:${pct.toFixed(1)}"><b>${pct<0.1?"<0.1":pct.toLocaleString("ar-EG",{maximumFractionDigits:1})}٪</b><span>من 1 جيجا</span></div>
    <div class="grow"><span class="tiny">المساحة المستخدمة (تقريبًا)</span><b class="sup-big">${kb(total)}</b>
      <div class="sup-kpis"><span>${icon("file")} ${docs.toLocaleString("ar-EG")} سجل</span><span>${icon("users")} ${Object.keys(S.users).length} حساب · ${act7} نشط الأسبوع ده</span><span>${icon("bell")} ${devs} جهاز إشعارات</span></div>
      ${sc?"":`<span class="tiny" style="opacity:.85">⚠️ صور الإيصالات وسجل التعديلات مش محسوبين — دوس «حدّث الأرقام»</span>`}</div>
  </section>
  <section class="card"><div class="card-head"><h2 class="h">${icon("chart")} الحدود المجانية لـ Firebase</h2><a class="btn sm" href="${fb}/usage" target="_blank" rel="noopener">الاستهلاك الفعلي ‹</a></div>
    <div class="sup-limits"><div><span class="tiny">المساحة</span><b>1 جيجا</b></div><div><span class="tiny">قراءات/يوم</span><b>٥٠ ألف</b></div><div><span class="tiny">كتابات/يوم</span><b>٢٠ ألف</b></div><div><span class="tiny">مسح/يوم</span><b>٢٠ ألف</b></div></div>
    <p class="tiny" style="margin:10px 0 0">العدّاد اليومي بيتصفّر الساعة 10 الصبح بتوقيت مصر تقريبًا. القراءات اليومية الدقيقة في صفحة Usage (زرار «الاستهلاك الفعلي»). لو المساحة عدّت 50٪ أو 70٪ أو 90٪ هيوصلك إشعار.</p></section>
  <section class="card"><div class="card-head"><h2 class="h">${icon("file")} الداتا بالتفصيل</h2><span class="tiny">${sc?"آخر حساب "+esc(fmtDT(sc.at)):""}</span></div>
    <div class="sup-cols">${cols.filter(c=>c[1]>0).sort((a,b)=>b[2]-a[2]).map(([k,n,b])=>`<div class="sup-col"><span class="nm">${esc(SUP_AR[k]||k)}</span><i><u style="width:${Math.max(1.5,b/mx*100)}%"></u></i><span class="n">${n.toLocaleString("ar-EG")}</span><span class="b">${kb(b)}</span></div>`).join("")}</div></section>
  <section class="card"><div class="card-head"><h2 class="h">${icon("shield")} النسخ الاحتياطية</h2><div class="actions"><button class="btn sm primary" data-act="backupNow">${icon("plus")} نسخة دلوقتي</button><button class="btn sm" data-act="backup">${icon("download")} نزّل JSON</button></div></div>
    <p class="sub" style="margin:0 0 10px">نسخة تلقائية كل أسبوع · آخر نسخة: <b>${S.house.lastBackupAt?esc(fmtDT(S.house.lastBackupAt)):"لسه"}</b> · بيتحفظ آخر 12</p>
    ${bks.length?`<div class="list">${bks.map(x=>`<div class="row-item sup-bk"><div class="grow"><b>${esc(fmtDT(x.at))}</b><span class="tiny">${x.auto?"تلقائية":"يدوي"} · ${kb(+x.size||0)} · ${(x.counts?.expenses||0).toLocaleString("ar-EG")} مصروف</span></div><div class="actions"><button class="btn sm icon" data-act="bkDownload" data-id="${x.id}" title="تنزيل">${icon("download")}</button><button class="btn sm" data-act="bkRestore" data-id="${x.id}">استرجاع</button><button class="btn sm icon danger" data-act="supDelBk" data-id="${x.id}" title="حذف">${icon("trash")}</button></div></div>`).join("")}</div>`:emptyBox("shield","مفيش نسخ لسه","دوس «نسخة دلوقتي».")}</section>
  <section class="card"><div class="card-head"><h2 class="h">${icon("broom")} تنضيف ومسح</h2><span class="tiny">بيوفّر مساحة — المصاريف والحسابات نفسها مش بتتلمس</span></div>
    <div class="sup-tools">
      ${tool("image","صور إيصالات أقدم من 3 شهور","المصروف بيفضل، الصورة بس اللي بتتشال",sc?sc.receipts.old3:null,"supRcpt")}
      ${tool("history","سجل التعديلات الأقدم من 3 شهور","سطر واحد بيتسجّل إن التنضيف حصل",sc?sc.audit.old3:null,"supAudit")}
      ${tool("cart","المشتريات اللي اتشترت","بتختفي من القايمة",boughtN,"supBought")}
      ${tool("poll","التصويتات المقفولة","",closedP,"supPolls")}
      ${tool("mega","إعلانات أقدم من شهرين","غير المثبّتة بس",oldNotes,"supNotes")}
      ${tool("shield","النسخ الاحتياطية القديمة","بيسيب آخر 3",Math.max(0,bks.length-3),"supOldBk")}
    </div></section>
  ${adminLinks()}`;
}
function members(head){
  const b=C.balances(data(),""), mine=myMember(), u=me();
  const usersList=Object.entries(S.users);
  return head("الأعضاء",`${active().length} ساكن`,isAdmin()?`<button class="btn primary" data-act="addMem">${icon("plus")} عضو</button><button class="btn" data-act="invite">${icon("key")} كود الدعوة</button>`:"")+linkBanner()+
  `${myPayCard()}
  <section class="card"><div class="card-head"><h2 class="h">سكان الشقة</h2></div>${S.roster.length?`<div class="list">${S.roster.map(m=>{ const x=b[m.id]||{net:0}; const pi=payInfo(m.id); const showBal=PM("seeAll")||isAdmin()||m.id===mine;
    return `<div class="row-item"><div class="ic-round ${m.active===false?"":"acc"}">${icon("users")}</div><div class="grow"><b>${esc(m.name)} ${m.id===mine?'<span class="chip acc">انت</span>':""}</b><div class="tiny">${m.active===false?"ساب السكن":"ساكن"}${m.room?" · "+esc(m.room):""} · وزن ${+m.weight||1}${uidOf(m.id)?" · مربوط بحساب":""}</div>
    <div class="actions" style="margin-top:4px">${F("instapay")&&pi.instapay?`<a class="chip ins" href="${esc(pi.instapay)}" target="_blank" rel="noopener noreferrer">إنستاباي ↗</a>`:""}${F("instapay")&&pi.ipa?`<button class="chip ins" data-copy="${esc(pi.ipa)}">${esc(pi.ipa)}</button>`:""}</div></div>
    ${showBal?`<span class="amt num ${x.net>0.009?"pos":x.net<-0.009?"neg":""}">${money(x.net)}</span>`:""}
    <div class="actions">${F("statement")&&showBal?`<button class="btn sm icon" data-act="statement" data-id="${m.id}" title="كشف حساب">${icon("receipt")}</button>`:""}${isAdmin()?`<button class="btn sm icon" data-act="editMem" data-id="${m.id}" title="تعديل">${icon("edit")}</button>`:""}</div></div>`}).join("")}</div>`:onboarding()}</section>
  ${isAdmin()?`<section class="card"><div class="card-head"><h2 class="h">الحسابات والصلاحيات</h2><span class="tiny">${isSuper()?"إنت سوبر أدمن — تقدر تغيّر أي دور":"المدير يغيّر الأعضاء والمشاهدين بس"}</span></div><div class="list">${usersList.map(([uid,x])=>`<div class="row-item"><img class="avatar" alt="" src="${esc(x.photo||"")}" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'"><div class="grow"><b>${esc(x.name||x.email||"مستخدم")}</b><div class="tiny">${esc(x.email||"")} · ${x.lastActive?"آخر ظهور "+esc(fmtDT(x.lastActive))+(x.device?" من "+esc(x.device):"")+" · ":""}${x.memberId?"مربوط بـ "+esc(mName(x.memberId)):"مش مربوط"}${uid===S.house.ownerUid?" · المالك":""}${x.role==="super"||uid===S.house.ownerUid?" · ⭐ سوبر":""}</div></div>
    <div class="actions"><select data-role="${uid}" ${canManageUser(uid,x)?"":"disabled"} style="width:auto">${Object.entries(C.ROLES).filter(([k])=>isSuper()||!canManageUser(uid,x)||!HIGH(k)).map(([k,l])=>`<option value="${k}" ${(uid===S.house.ownerUid?"super":x.role)===k?"selected":""}>${l}</option>`).join("")}</select>
    <select data-bind="${uid}" ${canManageUser(uid,x)||uid===S.user.uid?"":"disabled"} style="width:auto"><option value="">— الاسم —</option>${S.roster.map(m=>`<option value="${m.id}" ${x.memberId===m.id?"selected":""}>${esc(m.name)}</option>`).join("")}</select>
    ${canManageUser(uid,x)?`<button class="btn sm icon danger" data-act="kick" data-id="${uid}" title="إخراج">${icon("x")}</button>`:""}</div></div>`).join("")}</div></section>`:""}`;
}
function stats(head){
  const m=S.f.month, list=S.expenses.filter(e=>!m||monthOf(e.date)===m), tot=list.reduce((a,e)=>a+(+e.amount||0),0);
  const byCat={}; list.forEach(e=>byCat[e.category||"أخرى"]=(byCat[e.category||"أخرى"]||0)+(+e.amount||0));
  const cats=Object.entries(byCat).sort((a,b)=>b[1]-a[1]), mx=Math.max(1,...cats.map(c=>c[1]));
  const byM={}; S.expenses.forEach(e=>{const k=monthOf(e.date); byM[k]=(byM[k]||0)+(+e.amount||0);});
  const months=Object.entries(byM).sort().slice(-12), mm=Math.max(1,...months.map(x=>x[1]));
  const prev=months.length>1?months[months.length-2][1]:0, last=months.length?months[months.length-1][1]:0;
  const b=C.balances(data(),m); const bm=monthOf(today()); const bud=F("budgets")?Object.entries(S.house.budgets||{}).filter(([,v])=>+v>0):[];
  const spentC=c=>S.expenses.filter(e=>monthOf(e.date)===bm&&e.category===c).reduce((a,e)=>a+(+e.amount||0),0);
  return head("الإحصائيات","",`<select id="fMonth" style="width:auto">${monthOptions(m)}</select>`)+
  `<div class="grid3"><div class="stat"><div class="l"><span class="ic">${icon("receipt")}</span>الإجمالي</div><div class="v">${money(tot)}</div></div>
   <div class="stat"><div class="l"><span class="ic">${icon("chart")}</span>متوسط الشهر</div><div class="v">${money(months.length?months.reduce((a,x)=>a+x[1],0)/months.length:0)}</div></div>
   <div class="stat"><div class="l"><span class="ic">${icon("swap")}</span>آخر شهر مقابل اللي قبله</div><div class="v ${last>prev?"neg":"pos"}">${prev?Math.round((last-prev)/prev*100)+"٪":"—"}</div></div>
   <div class="stat"><div class="l"><span class="ic">${icon("users")}</span>نصيب الفرد</div><div class="v">${money(active().length?tot/active().length:0)}</div></div></div>
  ${bud.length?`<section class="card"><div class="card-head"><h2 class="h">الميزانية — ${esc(monthName(bm))}</h2></div><div class="list">${bud.map(([c,v])=>{const s=spentC(c); return `<div class="hbar"><span>${esc(c)}</span><div class="bar"><i class="${s>v?"over":""}" style="width:${Math.min(100,s/v*100)}%"></i></div><span class="num ${s>v?"neg":""}">${money(s)} / ${money(v)}</span></div>`;}).join("")}</div></section>`:""}
  ${(()=>{ // مين بيصرف على إيه: لكل ساكن شريط واحد مقسّم بألوان الفئات (اللي دفعه من جيبه في الشهر المختار)
    const CC=["#0d9488","#2563eb","#d97706","#db2777","#7c3aed","#16a34a","#dc2626","#0891b2","#65a30d","#9333ea"], cn=cats.map(c=>c[0]), col=c=>CC[cn.indexOf(c)%CC.length];
    const per={}; list.forEach(e=>{ const k=e.paidBy; if(!k) return; (per[k]=per[k]||{t:0,c:{}}); const c=e.category||"أخرى", v=+e.amount||0; per[k].t+=v; per[k].c[c]=(per[k].c[c]||0)+v; });
    const rows=Object.entries(per).sort((x,y)=>y[1].t-x[1].t), pm=Math.max(1,...rows.map(r=>r[1].t));
    if(!rows.length) return "";
    return `<section class="card"><div class="card-head"><h2 class="h">مين بيصرف على إيه</h2><span class="tiny">اللي دفعه كل واحد${m?" — "+esc(monthName(m)):""}</span></div>
     <div class="list">${rows.map(([id,r])=>`<div class="who-row"><div class="who-top"><b>${esc(mName(id))}</b><span class="num">${money(r.t)} <span class="tiny">${Math.round(r.t/tot*100)}٪</span></span></div>
      <div class="stack" style="width:${Math.max(6,r.t/pm*100)}%" role="img" aria-label="${esc(mName(id))}: ${Object.entries(r.c).map(([c,v])=>esc(c)+" "+money(v)).join("، ")}">${Object.entries(r.c).sort((x,y)=>y[1]-x[1]).map(([c,v])=>`<i style="flex:${v};background:${col(c)}" title="${esc(c)}: ${money(v)}"></i>`).join("")}</div>
      <div class="who-cats tiny">${Object.entries(r.c).sort((x,y)=>y[1]-x[1]).map(([c,v])=>`<span><i style="background:${col(c)}"></i>${esc(c)} ${money(v)}</span>`).join("")}</div></div>`).join("")}</div></section>`; })()}
  <div class="grid"><section class="card"><div class="card-head"><h2 class="h">حسب الفئة</h2></div>${cats.length?`<div class="list">${cats.map(([c,v])=>`<div class="hbar"><span>${esc(c)}</span><div class="bar"><i style="width:${v/mx*100}%"></i></div><span class="num">${money(v)} <span class="tiny">${Math.round(v/tot*100)}٪</span></span></div>`).join("")}</div>`:emptyBox("chart","مفيش بيانات")}</section>
  <section class="card"><div class="card-head"><h2 class="h">كل شهر</h2></div>${months.length?`<div class="list">${months.map(([k,v])=>`<div class="hbar"><span>${esc(monthName(k))}</span><div class="bar"><i style="width:${v/mm*100}%"></i></div><span class="num">${money(v)}</span></div>`).join("")}</div>`:emptyBox("chart","مفيش بيانات")}</section></div>
  ${personSection()}
  ${PM("seeAll")||isAdmin()?`<section class="card"><div class="card-head"><h2 class="h">دفع مقابل نصيبه</h2></div><div class="tablebox"><table><thead><tr><th>العضو</th><th class="n">دفع</th><th class="n">نصيبه</th><th class="n">بعت</th><th class="n">استلم</th><th class="n">الصافي</th></tr></thead><tbody>${S.roster.map(x=>{const v=b[x.id]; return `<tr><td>${esc(x.name)}</td><td class="n">${money(v.paid)}</td><td class="n">${money(v.share)}</td><td class="n">${money(v.sent)}</td><td class="n">${money(v.recv)}</td><td class="n ${v.net>0.009?"pos":v.net<-0.009?"neg":""}">${money(v.net)}</td></tr>`;}).join("")}</tbody></table></div></section>`:""}`;
}
function activity(head){
  const ev=[]; const who=uid=>{ const u=S.users[uid]; return u ? (u.memberId?mName(u.memberId):(u.name||"مستخدم")) : "حد من السكن"; };
  S.expenses.forEach(e=>{ ev.push([e.createdAt,e.createdBy,`سجّل «${e.title}» ${money(e.amount)}`]); if(e.updatedAt) ev.push([e.updatedAt,e.updatedBy,`عدّل «${e.title}»`]); });
  S.payments.forEach(p=>{ ev.push([p.createdAt,p.createdBy,`سجّل دفعة ${money(p.amount)} من ${mName(p.from)} لـ ${mName(p.to)}`]); if(p.confirmedAt) ev.push([p.confirmedAt,p.confirmedBy,`أكّد استلام ${money(p.amount)}`]); });
  S.fund.forEach(f=>ev.push([f.createdAt,f.createdBy,`اشتراك صندوق ${money(f.amount)} لـ ${mName(f.memberId)}`]));
  S.shopping.forEach(x=>{ ev.push([x.createdAt,x.createdBy,`طلب «${x.item}»`]); if(x.boughtAt) ev.push([x.boughtAt,x.boughtByUid,`اشترى «${x.item}»`]); });
  S.chores.forEach(c=>(c.log||[]).forEach(l=>ev.push([l.at,l.uid,`خلّص «${c.title}»`])));
  S.notes.forEach(n=>ev.push([n.createdAt,n.createdBy,"نشر إعلان"])); S.polls.forEach(p=>ev.push([p.createdAt,p.createdBy,`عمل تصويت «${p.question}»`]));
  S.meters.forEach(r=>ev.push([r.createdAt,r.createdBy,`سجّل قراية ${r.type} ${r.reading}`]));
  const list=ev.filter(x=>x[0]).sort((a,b)=>b[0].localeCompare(a[0])).slice(0,120);
  return head("سجل النشاط",`آخر ${list.length} حركة`)+`<section class="card">${list.length?`<div class="log">${list.map(([t,u,txt])=>`<div><time>${esc(fmtDT(t))}</time><span><b>${esc(who(u))}</b> ${esc(txt)}</span></div>`).join("")}</div>`:emptyBox("clock","مفيش نشاط")}</section>`;
}
// روابط الإدارة (للمدير بس): كل الأماكن اللي التطبيق شغال عليها — Firebase وGitHub وCloudflare
function adminLinks(){
  const pid=firebaseConfig.projectId, fb="https://console.firebase.google.com/project/"+pid;
  const site=new URL("./",document.baseURI), gh=/^([^.]+)\.github\.io$/.exec(site.hostname), repo=gh?`https://github.com/${gh[1]}/${site.pathname.split("/")[1]}`:"";
  const CF="https://dash.cloudflare.com/47d9e30da654c87f02becca4cf728672";
  const g=(t,rows)=>`<div class="tiny" style="margin:12px 0 6px;font-weight:600">${t}</div><div class="list">${rows.filter(r=>r[1]).map(([l,u])=>`<a class="row-item" href="${u}" target="_blank" rel="noopener" style="text-decoration:none"><div class="grow"><b>${l}</b><div class="tiny" dir="ltr" style="text-align:left;overflow-wrap:anywhere">${u.replace(/^https:\/\//,"")}</div></div><span aria-hidden="true">↗</span></a>`).join("")}</div>`;
  return `<section class="card"><div class="card-head"><h2 class="h">${icon("link")} روابط الإدارة</h2><span class="tiny">للسوبر أدمن بس</span></div>
   ${g("الموقع",[["سكن",site.href],["حسابات (شخصي)",site.href+"hesabat/"],["GitHub — الكود",repo]])}
   ${g("Firebase — قاعدة البيانات",[["المشروع",fb+"/overview"],["الداتا",fb+"/firestore/databases/-default-/data"],["اليوزرات",fb+"/authentication/users"],["القواعد (الأمان)",fb+"/firestore/databases/-default-/rules"],["الاستهلاك (الليمت)",fb+"/firestore/databases/-default-/usage"]])}
   ${g("Cloudflare — الإشعارات",[["Worker الإشعارات",CF+"/workers/services/view/office-breakfast-push/production"],["Workers & Pages",CF+"/workers-and-pages"],["عنوان الـWorker",PUSH_URL]])}</section>`;
}
function settings(head){
  const h=S.house, f={...C.DEFAULT_FEATURES,...(h.features||{})}, p={...C.DEFAULT_PERMS,...(h.perms||{})};
  const thisM=monthOf(today()); const ms=[...new Set([thisM,...S.expenses.map(e=>monthOf(e.date))].filter(Boolean))].sort().reverse();
  const sw=(attr,key,on,title,sub)=>`<div class="toggle"><div class="grow"><b>${title}</b>${sub?`<span class="tiny">${sub}</span>`:""}</div><label class="switch"><input type="checkbox" ${attr}="${key}" ${on?"checked":""} aria-label="${esc(title)}"><span></span></label></div>`;
  const mp=h.meterPrices||{}; const fc=h.fundCfg||{};
  return head("الإدارة",isSuper()?"إنت سوبر أدمن — متحكم في كل حاجة":"إنت مدير — المزايا والصلاحيات والنسخ والحذف للسوبر أدمن بس")+
  `<section class="card"><div class="card-head"><h2 class="h">بيانات السكن</h2></div><div class="form">
    <label class="f">اسم السكن<input id="sName" value="${esc(h.name||"")}" maxlength="50"></label>
    <label class="f">العملة<select id="sCur">${["ج.م","ر.س","د.إ","د.ك","$","€"].map(c=>`<option ${c===cur()?"selected":""}>${c}</option>`).join("")}</select></label>
    <div class="full"><button class="btn primary" data-act="saveHouse">حفظ</button></div></div></section>
  ${isSuper()?adminLinks():""}
  <div class="grid">
   ${isSuper()?`<section class="card"><div class="card-head"><h2 class="h">المزايا</h2><div class="actions"><button class="btn sm" data-act="simpleMode">الوضع البسيط</button><button class="btn sm" data-act="fullMode">كل المزايا</button></div></div><div class="toggle-list">${C.FEATURES.map(([k,t,s])=>sw("data-feat",k,f[k]!==false,t,s)).join("")}</div></section>`:""}
   ${isSuper()?`<section class="card"><div class="card-head"><h2 class="h">صلاحيات الأعضاء</h2><span class="tiny">المدير دايمًا يقدر يعمل كل حاجة</span></div><div class="toggle-list">${C.PERMS.map(([k,,t,s])=>sw("data-perm",k,!!p[k],t,s)).join("")}</div>
    <p class="tiny" style="margin:12px 0 0">الأدوار: <b>مدير</b> يتحكم في كل حاجة · <b>عضو</b> حسب الصلاحيات دي · <b>مشاهد</b> يتفرّج بس. تغيّر دور أي حد من «الأعضاء».</p></section>`:""}
  </div>
  <section class="card"><div class="card-head"><h2 class="h">أنواع المصاريف</h2></div><div class="list">${cats().map((c,i)=>{ const n=S.expenses.filter(e=>e.category===c).length; return `<div class="row-item"><div class="grow"><b>${esc(c)}</b><div class="tiny">${n} مصروف</div></div>${n?'<span class="chip">مستخدم</span>':`<button class="btn sm icon danger" data-act="delCat" data-i="${i}">${icon("trash")}</button>`}</div>`; }).join("")}</div>
   <div class="actions" style="margin-top:12px"><input id="newCat" placeholder="نوع جديد" maxlength="30" style="flex:1 1 200px"><button class="btn primary" data-act="addCat">${icon("plus")} إضافة</button></div></section>
  ${isSuper()?`<section class="card"><div class="card-head"><h2 class="h">استيراد بيانات</h2></div><p class="sub" style="margin:0 0 12px">ارفع ملف نسخة احتياطية (JSON) فيه السكان والمصاريف والتحويلات، وهتتضاف للسكن ده.</p><label class="f">ملف JSON<input type="file" id="impFile" accept=".json,application/json"></label></section>`:""}
  ${f.guests!==false?`<section class="card"><div class="card-head"><h2 class="h">الضيوف</h2></div><p class="sub" style="margin:0 0 12px">الفئات اللي الضيف بيزوّد فيها حصة المستضيف:</p><div class="checks">${cats().map(c=>`<label><input type="checkbox" data-gcat="${c}" ${guestCats().includes(c)?"checked":""}> ${c}</label>`).join("")}</div><div class="actions" style="margin-top:12px"><button class="btn primary" data-act="saveGuestCats">حفظ</button></div></section>`:""}
  <section class="card"><div class="card-head"><h2 class="h">كود الدعوة</h2></div><div class="actions"><button class="btn" data-act="invite">${icon("key")} عرض الكود واللينك</button><button class="btn" data-act="newCode">كود جديد (يلغي القديم)</button></div></section>
  ${f.recurring!==false?`<section class="card"><div class="card-head"><h2 class="h">الفواتير الثابتة</h2><div class="actions"><button class="btn sm" data-act="addRec">${icon("plus")} بند</button><button class="btn sm primary" data-act="applyRec" ${(h.recurring||[]).length?"":"disabled"}>أضفها لـ ${esc(monthName(thisM))}</button></div></div>
   ${(h.recurring||[]).length?`<div class="list">${h.recurring.map((r,i)=>`<div class="row-item"><div class="grow"><b>${esc(r.title)}</b><div class="tiny">${esc(r.category)} · يدفعه ${esc(mName(r.paidBy))} · ${r.mode==="weight"?"بالأوزان":"بالتساوي"} · يوم ${+r.dueDay||1}</div></div><span class="amt">${money(r.amount)}</span><button class="btn sm icon danger" data-act="delRec" data-i="${i}">${icon("trash")}</button></div>`).join("")}</div>`:`<p class="sub" style="margin:0">زي الإيجار والإنترنت.</p>`}</section>`:""}
  ${f.budgets!==false?`<section class="card"><div class="card-head"><h2 class="h">الميزانية الشهرية</h2></div><div class="form">${cats().map(c=>`<label class="f">${c}<input type="number" min="0" data-budget="${c}" value="${(h.budgets||{})[c]||""}"></label>`).join("")}<div class="full"><button class="btn primary" data-act="saveBudgets">حفظ</button></div></div></section>`:""}
  ${f.meters!==false?`<section class="card"><div class="card-head"><h2 class="h">أسعار العدادات</h2></div><div class="form">${["كهرباء","مياه","غاز"].map(t=>`<label class="f">${t} — سعر الوحدة<input type="number" min="0" step="0.01" data-mp="${t}" data-k="unit" value="${(mp[t]||{}).unit||""}"></label><label class="f">${t} — رسوم ثابتة<input type="number" min="0" step="0.01" data-mp="${t}" data-k="fixed" value="${(mp[t]||{}).fixed||""}"></label>`).join("")}<div class="full"><button class="btn primary" data-act="saveMeters">حفظ</button></div></div></section>`:""}
  ${f.fund?`<section class="card"><div class="card-head"><h2 class="h">الصندوق</h2></div><div class="form"><label class="f">الاشتراك الشهري للفرد<input id="fMonthly" type="number" min="0" value="${fc.monthly||""}"></label><div class="full"><button class="btn primary" data-act="saveFund">حفظ</button></div></div></section>`:""}
  <section class="card"><div class="card-head"><h2 class="h">🏠 الإيجار والتحصيل</h2><button class="btn sm primary" data-act="rentCfg">${icon("gear")} الإعداد</button></div>
   ${(()=>{ const c=rentCfg(); if(!c.on||!c.collector) return `<p class="sub" style="margin:0">مقفول — حدّد المبلغ ويوم الدفع والمسؤول عن التجميع ونصيب كل واحد، وكل واحد هيوصله تنبيه قبل الميعاد يحوّل نصيبه.</p>`;
     const st=rentStatus(); return `<p class="sub" style="margin:0 0 8px">${money(st.total)} · يوم ${+c.dueDay} من كل شهر · بيجمّع ${esc(mName(c.collector))} · تنبيه قبلها بـ ${c.remindDays} يوم${c.autoExp?" · المصروف بيتضاف تلقائي":""}</p><div class="rent-list">${st.rows.map(x=>`<span class="rent-p ${x.done?"ok":""}">${x.done?"✅":"⏳"} ${esc(shortName(x.id))} <b>${money(x.share)}</b></span>`).join("")}</div>`; })()}</section>
  <section class="card"><div class="card-head"><h2 class="h">${icon("lock")} الأمان والدعوة</h2></div>
   <label class="f">القفل بالبصمة (كل واحد بيشغّله على موبايله من «حسابي»)<select id="secBio"><option value="off" ${secCfg().bioLock==="off"?"selected":""}>مقفول</option><option value="admins" ${secCfg().bioLock==="admins"?"selected":""}>للمديرين بس</option><option value="all" ${secCfg().bioLock==="all"?"selected":""}>متاح للكل</option></select></label>
   <div style="margin-top:10px">${sw("data-sec","qrInvite",secCfg().qrInvite,"دعوة بـ QR","يظهر كود QR في نافذة الدعوة — الساكن يصوّره وينضم")}</div></section>
  <section class="card"><div class="card-head"><h2 class="h">😅 تنبيه الديون بهزار</h2></div><p class="sub" style="margin:0 0 10px">أي حد عليه أكتر من المبلغ ده بيوصله إشعار لطيف فيه هزار كل 3 أيام، وكارت في الرئيسية بتاعته.</p>
   ${sw("data-debt","on",debtCfg().on,"شغّال","")}<div class="actions" style="margin-top:10px"><label class="f" style="flex:1 1 160px">لما يعدّي<input id="debtLimit" type="number" min="50" step="50" value="${+debtCfg().limit||500}"></label><button class="btn" data-act="saveDebt">حفظ</button><button class="btn" data-act="debtPreview">شوف مثال</button></div></section>
  <section class="card"><div class="card-head"><h2 class="h">قفل الشهور</h2></div><p class="sub" style="margin:0 0 12px">الشهر المقفول محدش يعدّل فيه غير المدير.</p><div class="checks">${ms.map(m=>`<label><input type="checkbox" data-lock="${m}" ${(h.lockedMonths||[]).includes(m)?"checked":""}> ${esc(monthName(m))}</label>`).join("")}</div></section>
  ${isSuper()?`<section class="card"><div class="card-head"><h2 class="h">النسخ الاحتياطية على Firebase</h2><button class="btn sm primary" data-act="backupNow">${icon("shield")} نسخة دلوقتي</button></div>
   <p class="sub" style="margin:0 0 12px">نسخة تلقائية كل أسبوع وقبل قفل أي شهر، وبيتحفظ آخر 12 نسخة. آخر نسخة: ${h.lastBackupAt?esc(fmtDT(h.lastBackupAt)):"لسه"}.</p>
   ${(h.backups||[]).length?`<div class="list">${h.backups.map(b=>`<div class="row-item"><div class="ic-round acc">${icon("shield")}</div><div class="grow"><b>${esc(fmtDT(b.at))}</b><div class="tiny">${b.auto?"تلقائية":"يدوية"} · ${b.counts?.expenses??0} مصروف · ${b.counts?.payments??0} تحويل · ${Math.round((b.size||0)/1024)} KB</div></div><div class="actions"><button class="btn sm icon" data-act="bkDownload" data-id="${b.id}" title="تنزيل">${icon("download")}</button><button class="btn sm" data-act="bkRestore" data-id="${b.id}">استرجاع</button></div></div>`).join("")}</div>`:emptyBox("shield","مفيش نسخ لسه")}
   <p class="tiny" style="margin:12px 0 0">صور الإيصالات مش داخلة في النسخة علشان حجمها.</p></section>`:""}
  <section class="card"><div class="card-head"><h2 class="h">البيانات</h2></div><div class="actions"><button class="btn" data-act="backup">${icon("download")} نسخة احتياطية JSON</button><button class="btn" data-act="csv">${icon("download")} المصاريف CSV</button></div></section>
  ${isSuper()?`<section class="card"><div class="card-head"><h2 class="h neg">منطقة الخطر</h2></div><div class="actions">${isOwner()?`<button class="btn danger" data-act="deleteHouse">${icon("trash")} حذف السكن نهائيًا</button>`:`<button class="btn danger" data-act="leave">${icon("door")} خروج من السكن</button>`}</div></section>`:""}`;
}

/* ---------------- categories, person view, import ---------------- */
function mapCat(c){ const L=cats(); if(L.includes(c)) return c; const alias={"أكل وبقالة":["غداء","أكل","سوبرماركت"],"إيجار":["الإيجار"],"كهرباء":["فواتير"],"مياه":["فواتير"],"غاز":["فواتير"],"إنترنت":["فواتير"],"مواصلات":["مواصلات","أوبر"],"صيانة":["خدمات العمارة"]}; for(const a of alias[c]||[]) if(L.includes(a)) return a; return L.includes("أخرى")?"أخرى":L[L.length-1]; }
function personSection(){
  const mine=myMember(); const can=PM("seeAll")||isAdmin(); const pid=S.f.person&&(can||S.f.person===mine)?S.f.person:(mine||(can?active()[0]?.id:null)); if(!pid) return "";
  const months={}, byCat={};
  S.expenses.forEach(e=>{ const sh=C.shares(e,S.roster)[pid]||0, pd=e.paidBy===pid?+e.amount:0; if(!sh&&!pd) return; const m=monthOf(e.date); months[m]=months[m]||{share:0,paid:0}; months[m].share+=sh; months[m].paid+=pd; if(sh) byCat[e.category||"أخرى"]=(byCat[e.category||"أخرى"]||0)+sh; });
  const ms=Object.entries(months).sort((a,b)=>b[0].localeCompare(a[0])); const cs=Object.entries(byCat).sort((a,b)=>b[1]-a[1]); const mx=Math.max(1,...cs.map(c=>c[1]));
  const tot=ms.reduce((a,[,v])=>a+v.share,0), paid=ms.reduce((a,[,v])=>a+v.paid,0);
  return `<section class="card"><div class="card-head"><h2 class="h">حساب كل شخص</h2>${can?`<select id="fPerson" style="width:auto">${S.roster.map(m=>`<option value="${m.id}" ${m.id===pid?"selected":""}>${esc(m.name)}${m.id===mine?" (انت)":""}</option>`).join("")}</select>`:""}</div>
   <div class="grid3" style="margin-bottom:14px"><div class="stat"><div class="l">نصيبه من كل المصاريف</div><div class="v">${money(tot)}</div></div><div class="stat"><div class="l">اللي دفعه بإيده</div><div class="v">${money(paid)}</div></div></div>
   <div class="grid"><div><div class="tiny" style="margin-bottom:8px">كل شهر</div><div class="list">${ms.map(([m,v])=>`<div class="row-item"><div class="grow"><b>${esc(monthName(m))}</b><div class="tiny">دفع ${money(v.paid)}</div></div><span class="amt">${money(v.share)}</span></div>`).join("")||emptyBox("chart","مفيش حركات")}</div></div>
   <div><div class="tiny" style="margin-bottom:8px">نصيبه حسب النوع</div><div class="list">${cs.map(([c,v])=>`<div class="hbar"><span>${esc(c)}</span><div class="bar"><i style="width:${v/mx*100}%"></i></div><span class="num">${money(v)}</span></div>`).join("")}</div></div></div></section>`;
}
async function importFile(file){
  if(!file) return; if(!isAdmin()) return toast("الاستيراد للمدير بس");
  let d; try{ d=JSON.parse(await file.text()); }catch(_){ return toast("الملف ده مش JSON سليم"); }
  importData(d,false);
}
function importData(d,isRestore){
  if(!isAdmin()) return toast("للمدير بس");
  const cols=BK_COLS.filter(k=>Array.isArray(d[k])&&d[k].length); if(!(d.roster||[]).length) return toast("الملف مفيهوش سكان");
  const n=k=>(d[k]||[]).length; const tot=(d.expenses||[]).reduce((a,e)=>a+(+e.amount||0),0);
  confirmBox(isRestore?`ترجّع النسخة دي؟ (${n("roster")} ساكن · ${n("expenses")} مصروف · ${n("payments")} تحويل)`:`استيراد ${n("roster")} ساكن و${n("expenses")} مصروف و${n("payments")} تحويل؟`,isRestore?"رجّع":"استورد",()=>run(async()=>{
    if(isRestore) await autoBackup(true);
    const now=iso(), uid=S.user.uid; const ops=[];
    cols.forEach(k=>d[k].forEach((x,i)=>{ if(!x||!x.id) return; const v={...x}; delete v.id;
      if(k==="roster"){ v.order=v.order??(S.roster.length+i); v.weight=+v.weight||1; v.active=v.active!==false; if(v.instapay) v.instapay=safeUrl(v.instapay)||""; }
      if(k==="expenses"){ v.amount=r2(v.amount); v.month=monthOf(v.date); v.category=v.category||"أخرى"; v.createdBy=v.createdBy||uid; v.createdAt=v.createdAt||now; if(v.receiptId===undefined) v.receiptId=null; }
      if(["payments","loans","fund"].includes(k)){ v.amount=r2(v.amount); if(v.date) v.month=monthOf(v.date); v.status=v.status||"confirmed"; v.createdBy=v.createdBy||uid; v.createdAt=v.createdAt||now; }
      ops.push([H(k,x.id),v]); }));
    for(let i=0;i<ops.length;i+=400){ const bt=writeBatch(db); ops.slice(i,i+400).forEach(([r,v])=>bt.set(r,v)); await bt.commit(); }
    const patch={}; const hs=d.house||{};
    if(isRestore) BK_HOUSE.forEach(k=>{ if(hs[k]!==undefined&&k!=="name") patch[k]=hs[k]; });
    const cl=d.categories||hs.categories; if(!isRestore&&Array.isArray(cl)&&cl.length) patch.categories=[...new Set([...(S.house.categories||[]),...cl])];
    if(Object.keys(patch).length) await updateDoc(doc(db,"houses",S.hid),patch);
    if(d.me&&!myMember()) await linkMember(uid,d.me);
    await fbAdd(collection(db,"houses",S.hid,"audit"),{at:iso(),uid,action:"create",col:"import",refId:isRestore?"restore":"import",before:null,after:{title:`${isRestore?"استرجاع نسخة":"استيراد"}: ${n("roster")} ساكن و${n("expenses")} مصروف (${money(tot)}) و${n("payments")} تحويل`}});
  },isRestore?"النسخة اترجّعت":"اتستوردت البيانات"),isRestore?"اللي في النسخة هيرجع زي ما كان، والحاجات اللي اتضافت بعدها هتفضل. هتتعمل نسخة من الوضع الحالي الأول.":"البيانات هتتضاف على اللي موجود في السكن.");
}

/* ---------------- الحجوزات ---------------- */
const resList = () => (S.house?.resources?.length ? S.house.resources : C.DEFAULT_RES);
const nowHM = () => { const d=new Date(); return C.fromMin(d.getHours()*60+d.getMinutes()); };
const dayOff = n => { const d=new Date(today()+"T00:00:00Z"); d.setUTCDate(d.getUTCDate()+n); return d.toISOString().slice(0,10); };
const dayLbl = (d) => d===today()?"النهارده":d===dayOff(1)?"بكرة":new Date(d+"T00:00:00").toLocaleDateString("ar-EG",{weekday:"long",day:"numeric",month:"short"});
function resNow(r){ const t=nowHM(), d=today(); const cur=S.bookings.find(b=>b.res===r.id&&b.date===d&&b.start<=t&&b.end>t);
  const next=S.bookings.filter(b=>b.res===r.id&&(b.date>d||(b.date===d&&b.start>t))).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start))[0]; return {cur,next}; }
function homeBook(){ if(!F("booking")) return ""; const mine=myMember(), d=today(), t=nowHM();
  const my=S.bookings.filter(b=>b.memberId===mine&&(b.date>d||(b.date===d&&b.end>t))).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start)).slice(0,2);
  const busy=resList().map(r=>({r,...resNow(r)})).filter(x=>x.cur);
  if(!my.length&&!busy.length) return "";
  return `<section class="card"><div class="card-head"><h2 class="h">${icon("washer")} الحجز</h2><button class="btn sm ghost" data-go="booking">الجدول</button></div><div class="list">
   ${busy.map(x=>`<div class="row-item"><div class="ic-round neg">${icon("washer")}</div><div class="grow"><b>${esc(x.r.name)} مشغول دلوقتي</b><div class="tiny">مع ${esc(mName(x.cur.memberId))} لحد ${C.fmt12(x.cur.end)}</div></div></div>`).join("")}
   ${my.map(b=>`<div class="row-item"><div class="ic-round acc">${icon("clock")}</div><div class="grow"><b>حجزك: ${esc((resList().find(r=>r.id===b.res)||{}).name||b.res)}</b><div class="tiny">${esc(dayLbl(b.date))} · ${C.fmt12(b.start)} ← ${C.fmt12(b.end)}</div></div></div>`).join("")}</div></section>`; }
function bookingView(head){
  const rs=resList(); if(!S.bk.res||!rs.find(r=>r.id===S.bk.res)) S.bk.res=rs[0].id; const r=rs.find(x=>x.id===S.bk.res);
  const day=dayOff(S.bk.day||0), mine=myMember(), t=nowHM();
  const list=S.bookings.filter(b=>b.res===r.id&&b.date===day).sort((a,b)=>a.start.localeCompare(b.start));
  const {cur,next}=resNow(r);
  return head("الحجز","مواعيد بالدور — محدش يحجز فوق حد",isAdmin()?`<button class="btn" data-act="resCfg">${icon("gear")} الحاجات</button>`:"")+linkBanner()+
  `<div class="actions" style="margin-bottom:12px">${rs.map(x=>`<button class="btn ${x.id===r.id?"primary":""}" data-act="bkRes" data-id="${esc(x.id)}">${esc(x.name)}</button>`).join("")}</div>
  <section class="hero"><div class="l">${esc(r.name)} دلوقتي</div><div class="big" style="font-size:26px">${cur?`مع ${esc(mName(cur.memberId))}`:"فاضي ✓"}</div>
   <div class="row">${cur?`<span class="pill">لحد ${C.fmt12(cur.end)}</span>`:""}${next?`<span class="pill">الجاي: ${esc(mName(next.memberId))} ${next.date===today()?"":esc(dayLbl(next.date))+" "}${C.fmt12(next.start)}</span>`:""}</div>
   ${canWrite()&&mine?`<div class="row"><button class="btn" data-act="addBook">${icon("plus")} احجز</button>${!cur?`<button class="btn ghost" data-act="bookNow">ابدأ دلوقتي (${r.slot>=60?(r.slot/60)+" ساعة":r.slot+" دقيقة"})</button>`:""}</div>`:""}</section>
  <div class="actions" style="margin:12px 0;overflow-x:auto;flex-wrap:nowrap">${[0,1,2,3,4,5,6].map(i=>`<button class="btn sm ${i===(S.bk.day||0)?"primary":""}" data-act="bkDay" data-i="${i}" style="white-space:nowrap">${esc(dayLbl(dayOff(i)))}</button>`).join("")}</div>
  <section class="card"><div class="card-head"><h2 class="h">${esc(dayLbl(day))}</h2><span class="chip">${list.length} حجز</span></div>
   ${list.length?`<div class="list">${list.map(b=>{ const live=b.date===today()&&b.start<=t&&b.end>t, past=b.date===today()&&b.end<=t; return `<div class="row-item ${past?"done":""}"><div class="ic-round ${live?"neg":b.memberId===mine?"acc":""}">${icon("washer")}</div><div class="grow"><b>${C.fmt12(b.start)} ← ${C.fmt12(b.end)}</b><div class="tiny">${esc(mName(b.memberId))}${b.memberId===mine?" (انت)":""}${b.note?" · "+esc(b.note):""}${live?" · شغال دلوقتي":""}</div></div>${isAdmin()||b.createdBy===S.user.uid?`<button class="btn sm icon danger" data-act="delBook" data-id="${b.id}">${icon("trash")}</button>`:""}</div>`; }).join("")}</div>`:emptyBox("washer","مفيش حجوزات","اليوم ده فاضي كله.")}</section>`;
}
function bookModal(preset={}){
  const rs=resList(), r=rs.find(x=>x.id===(preset.res||S.bk.res))||rs[0], day=preset.date||dayOff(S.bk.day||0);
  const t=nowHM(); const start=day===today()?C.fromMin(Math.ceil(C.toMin(t)/15)*15):"10:00";
  modal(`<h3>احجز<button class="btn icon ghost" data-close>${icon("x")}</button></h3><div class="form">
   <label class="f">إيه؟<select id="bkR">${rs.map(x=>`<option value="${esc(x.id)}" ${x.id===r.id?"selected":""}>${esc(x.name)}</option>`).join("")}</select></label>
   <label class="f">اليوم<input id="bkD" type="date" value="${day}" min="${today()}"></label>
   <label class="f">من<input id="bkS" type="time" value="${start}" step="300"></label>
   <label class="f">المدة (دقيقة)<input id="bkM" type="number" min="5" max="600" step="5" value="${r.slot||60}"></label>
   <label class="f full">ملاحظة<input id="bkN" maxlength="60" placeholder="اختياري — مثلًا: غسيل أبيض"></label>
   <div class="full tiny" id="bkH"></div></div>
   <div class="mfoot"><button class="btn primary" id="bkSave">احجز</button><button class="btn" data-close>إلغاء</button></div>`,ov=>{
    const R=ov.querySelector("#bkR"), M=ov.querySelector("#bkM"); R.onchange=()=>{ const x=rs.find(y=>y.id===R.value); if(x) M.value=x.slot||60; };
    ov.querySelector("#bkSave").onclick=async()=>{ const b={res:R.value,date:ov.querySelector("#bkD").value||today(),start:ov.querySelector("#bkS").value};
      const mins=+M.value||60; if(!b.start) return toast("اختار الساعة"); b.end=C.fromMin(Math.min(24*60-1,C.toMin(b.start)+mins));
      if(b.date===today()&&b.end<=nowHM()) return toast("الوقت ده عدّى");
      const clash=S.bookings.find(x=>C.overlaps(x,b)); if(clash){ ov.querySelector("#bkH").innerHTML=`<span class="neg">محجوز لـ ${esc(mName(clash.memberId))} من ${C.fmt12(clash.start)} لـ ${C.fmt12(clash.end)} — اختار وقت تاني</span>`; return; }
      try{ await addDoc(HC("bookings"),{...b,note:ov.querySelector("#bkN").value.trim(),memberId:myMember(),createdBy:S.user.uid,createdAt:iso()}); closeModal(); toast(`اتحجز ${C.fmt12(b.start)} ← ${C.fmt12(b.end)}`); }catch(e){ fail(e); } };
  });
}

/* ---------------- ذاكرة الأسعار ---------------- */
const priceAlerts = () => { const lim=C.weekRange(0).from; const d=new Date(lim+"T00:00:00Z"); d.setUTCDate(d.getUTCDate()-7); const since=d.toISOString().slice(0,10);
  return C.priceGroups(S.prices).filter(g=>g.prev&&g.change>=10&&(g.last.date||"")>=since); };
function pricesView(head){
  const gs=C.priceGroups(S.prices), q=C.norm(S.f.pq||""); const list=q?gs.filter(g=>g.key.includes(q)):gs;
  const up=gs.filter(g=>g.prev&&g.change>0).length, down=gs.filter(g=>g.prev&&g.change<0).length;
  const chg=g=>!g.prev?'<span class="chip">أول مرة</span>':g.change>0?`<span class="chip neg">▲ ${C.r2(g.change)}٪</span>`:g.change<0?`<span class="chip pos">▼ ${C.r2(-g.change)}٪</span>`:'<span class="chip">ثابت</span>';
  return head("ذاكرة الأسعار",`${gs.length} حاجة · ${up} غليت · ${down} رخصت`,canWrite()?`<button class="btn primary" data-act="addPrice">${icon("plus")} سعر</button>`:"")+
  `<section class="card"><input id="pQ" placeholder="دوّر على حاجة… (عيش، لبن، فراخ)" value="${esc(S.f.pq||"")}">
   ${list.length?`<div class="list" style="margin-top:12px">${list.map(g=>`<button class="row-item" data-act="priceHist" data-k="${esc(g.key)}" style="width:100%;text-align:right;cursor:pointer"><div class="ic-round ${g.change>0?"neg":g.change<0?"pos":"acc"}">${icon("tag")}</div>
     <div class="grow"><b>${esc(g.name)}${g.last.unit?` <span class="sub">/ ${esc(g.last.unit)}</span>`:""}</b><div class="tiny">آخر سعر ${esc(g.last.date)}${g.last.shop?" · "+esc(g.last.shop):""}${g.prev?` · قبله ${money(g.prev.price)}`:""}${g.shops>1&&g.cheap?` · الأرخص: ${esc(g.cheap.shop)} بـ ${money(g.cheap.price)}`:""}</div></div>
     <div style="display:grid;gap:6px;justify-items:end"><span class="amt">${money(g.last.price)}</span>${chg(g)}</div></button>`).join("")}</div>`
   :emptyBox("tag",q?"مفيش حاجة بالاسم ده":"لسه مفيش أسعار","سجّل سعر أي حاجة تشتريها، والموقع يفتكره وينبّهك لو غلي.")}</section>`;
}
function priceModal(preset={}){
  const names=[...new Set(S.prices.map(p=>p.item))].slice(0,200), shops=[...new Set(S.prices.map(p=>p.shop).filter(Boolean))].slice(0,100);
  modal(`<h3>سعر حاجة<button class="btn icon ghost" data-close>${icon("x")}</button></h3><div class="form">
   <label class="f full">الحاجة<input id="prI" list="prIL" maxlength="50" placeholder="مثلًا: عيش بلدي" value="${esc(preset.item||"")}"><datalist id="prIL">${names.map(n=>`<option value="${esc(n)}">`).join("")}</datalist></label>
   <label class="f">السعر<input id="prP" type="number" inputmode="decimal" min="0" step="0.25"></label>
   <label class="f">الوحدة<input id="prU" maxlength="20" placeholder="كيلو، علبة، رغيف…" value="${esc(preset.unit||"")}"></label>
   <label class="f">المحل<input id="prS" list="prSL" maxlength="40" placeholder="اختياري" value="${esc(preset.shop||"")}"><datalist id="prSL">${shops.map(n=>`<option value="${esc(n)}">`).join("")}</datalist></label>
   <label class="f">التاريخ<input id="prD" type="date" value="${today()}"></label>
   <div class="full tiny" id="prHint"></div></div>
   <div class="mfoot"><button class="btn primary" id="prSave">حفظ</button><button class="btn" data-close>إلغاء</button></div>`,ov=>{
    const I=ov.querySelector("#prI"), hint=ov.querySelector("#prHint");
    const show=()=>{ const g=C.priceGroups(S.prices).find(x=>x.key===C.itemKey(I.value)); hint.innerHTML=g?`آخر سعر: <b>${money(g.last.price)}</b>${g.last.shop?" في "+esc(g.last.shop):""} (${esc(g.last.date)})${g.cheap&&g.shops>1?` · الأرخص ${esc(g.cheap.shop)} بـ ${money(g.cheap.price)}`:""}`:""; if(g&&!ov.querySelector("#prU").value) ov.querySelector("#prU").value=g.last.unit||""; };
    I.addEventListener("change",show); show();
    ov.querySelector("#prSave").onclick=async()=>{ const item=I.value.trim(), price=C.r2(ov.querySelector("#prP").value);
      if(!item) return toast("اكتب الحاجة"); if(!(price>0)) return toast("اكتب السعر");
      const g=C.priceGroups(S.prices).find(x=>x.key===C.itemKey(item));
      try{ await addDoc(HC("prices"),{item,price,unit:ov.querySelector("#prU").value.trim(),shop:ov.querySelector("#prS").value.trim(),date:ov.querySelector("#prD").value||today(),memberId:myMember(),createdBy:S.user.uid,createdAt:iso()}); closeModal();
        if(g&&+g.last.price>0){ const c=C.r2((price-g.last.price)/g.last.price*100); toast(c>0?`اتسجّل — غلي ${c}٪ عن آخر مرة 😤`:c<0?`اتسجّل — أرخص ${-c}٪ من آخر مرة 👏`:"اتسجّل — نفس السعر"); } else toast("اتسجّل"); }catch(e){ fail(e); } };
  });
}
function priceHist(k){
  const g=C.priceGroups(S.prices).find(x=>x.key===k); if(!g) return;
  const max=Math.max(...g.list.map(p=>+p.price||0))||1; const pts=g.list.slice(0,12).reverse();
  modal(`<h3>${esc(g.name)}<button class="btn icon ghost" data-close>${icon("x")}</button></h3>
   <div class="bars" style="display:flex;align-items:flex-end;gap:6px;height:120px;margin-bottom:14px">${pts.map(p=>`<div title="${esc(p.date)} — ${esc(money(p.price))}" style="flex:1;background:var(--accent);opacity:.85;border-radius:6px 6px 0 0;height:${Math.max(6,Math.round(p.price/max*100))}%"></div>`).join("")}</div>
   <div class="list">${g.list.map(p=>`<div class="row-item"><div class="grow"><b>${money(p.price)}${p.unit?` / ${esc(p.unit)}`:""}</b><div class="tiny">${esc(p.date)}${p.shop?" · "+esc(p.shop):""} · ${esc(mName(p.memberId))}</div></div>${isAdmin()||p.createdBy===S.user.uid?`<button class="btn sm icon danger" data-act="delPrice" data-id="${p.id}">${icon("trash")}</button>`:""}</div>`).join("")}</div>
   <div class="mfoot">${canWrite()?`<button class="btn primary" data-act="addPrice" data-item="${esc(g.name)}">${icon("plus")} سعر جديد</button>`:""}<button class="btn" data-close>تمام</button></div>`,ov=>ov.addEventListener("click",e=>{ const b=e.target.closest("[data-act]"); if(b){ closeModal(); handle(b.dataset.act,b); } }));
}

/* ---------------- حصالة الإيجار ---------------- */
function jarCfg(){ const c=S.house?.jarCfg||{}; if(+c.amount>0) return c;
  const r=(S.house?.recurring||[]).find(x=>/ايجار|إيجار/.test(x.title||"")||x.category==="الإيجار");
  const e=S.expenses.filter(x=>x.category==="الإيجار"||/ايجار|إيجار/.test(x.title||"")).sort((a,b)=>(b.date||"").localeCompare(a.date||""))[0];
  const members=e&&e.split?.mode!=="custom"?(e.split?.members||null):null;
  if(r) return {amount:+r.amount, dueDay:+r.dueDay||1, auto:true, members};
  return e?{amount:+e.amount, dueDay:+e.date.slice(8,10)||1, auto:true, members}:{amount:0,dueDay:1}; }
function homeJar(){ if(!F("rentJar")||!myMember()) return ""; const cfg=jarCfg(); if(!(+cfg.amount>0)) return "";
  const st=C.jarStatus(cfg,S.roster,S.jar), r=st.rows.find(x=>x.id===myMember()); if(!r) return "";
  return `<section class="card"><div class="card-head"><h2 class="h">${icon("piggy")} حصالة الإيجار</h2><button class="btn sm ghost" data-go="jar">التفاصيل</button></div>
   <div class="progress" style="height:10px;border-radius:99px;background:var(--line);overflow:hidden"><div style="height:100%;width:${r.pct}%;background:var(--accent)"></div></div>
   <div class="actions" style="margin-top:10px;justify-content:space-between"><span class="sub">حوّشت ${money(r.saved)} من ${money(r.share)} · فاضل ${st.cy.daysLeft} يوم</span>
   ${r.left>0?(r.todayIn>0?`<span class="chip pos">حطّيت النهارده ${money(r.todayIn)} ✓</span>`:`<button class="btn sm primary" data-act="jarIn" data-amt="${r.daily}">حط ${money(r.daily)} النهارده</button>`):`<span class="chip pos">نصيبك جاهز 🎉</span>`}</div></section>`; }
function jarView(head){
  const cfg=jarCfg(), mine=myMember();
  const setBtn=isAdmin()?`<button class="btn" data-act="jarCfg">${icon("gear")} الإعداد</button>`:"";
  if(!(+cfg.amount>0)) return head("حصالة الإيجار","",setBtn)+`<section class="card">${emptyBox("piggy","حدّد الإيجار الأول",isAdmin()?"دوس «الإعداد» واكتب مبلغ الإيجار ويوم الدفع.":"المدير لسه ما حدّدش الإيجار.")}</section>`;
  const st=C.jarStatus(cfg,S.roster,S.jar), me_=st.rows.find(x=>x.id===mine);
  const all=(PM("seeAll")||isAdmin())?st.rows:st.rows.filter(x=>x.id===mine);
  return head("حصالة الإيجار",`الإيجار ${money(st.amount)} · الدفع يوم ${st.cy.next} · فاضل ${st.cy.daysLeft} يوم${cfg.auto?" · المبلغ متاخد من فاتورة الإيجار":""}`,setBtn)+linkBanner()+
  (me_?`<section class="hero"><div class="l">حصالتك</div><div class="big num">${money(me_.saved)}</div>
    <div class="progress" style="height:10px;border-radius:99px;background:rgba(255,255,255,.18);overflow:hidden;margin:6px 0 10px"><div style="height:100%;width:${me_.pct}%;background:#fff"></div></div>
    <div class="row"><span class="pill">نصيبك ${money(me_.share)}</span><span class="pill">فاضل ${money(me_.left)}</span>${me_.left>0?`<span class="pill">محتاج ${money(me_.daily)} في اليوم</span>`:`<span class="pill">جاهز 🎉</span>`}</div>
    <div class="row">${me_.left>0?`<button class="btn" data-act="jarIn" data-amt="${me_.daily}">${icon("plus")} حط ${money(me_.daily)}</button>`:""}<button class="btn ghost" data-act="jarIn">مبلغ تاني</button></div></section>`:"")+
  `<section class="card"><div class="card-head"><h2 class="h">مين حوّش كام</h2></div><div class="list">${all.sort((a,b)=>b.pct-a.pct).map((r,i)=>`<div class="row-item"><div class="ic-round ${r.pct>=100?"pos":"acc"}">${i===0&&r.pct>0?"🏆":icon("piggy")}</div><div class="grow"><b>${esc(mName(r.id))}${r.id===mine?" (انت)":""}</b>
    <div class="progress" style="height:6px;border-radius:99px;background:var(--line);overflow:hidden;margin:6px 0"><div style="height:100%;width:${r.pct}%;background:var(--accent)"></div></div>
    <div class="tiny">${money(r.saved)} من ${money(r.share)} · ${r.days} يوم حوّش فيهم${r.left>0?` · محتاج ${money(r.daily)}/يوم`:""}</div></div><span class="chip ${r.pct>=100?"pos":""}">${r.pct}٪</span></div>`).join("")}</div>
   <p class="tiny" style="margin:10px 0 0">الحصالة دي للتنظيم بس — الفلوس بتفضل معاك، ومش بتأثر على الحسابات. يوم الإيجار تبدأ دورة جديدة لوحدها.</p></section>`+
  (me_&&me_.list.length?`<section class="card"><div class="card-head"><h2 class="h">حركاتك الدورة دي</h2></div><div class="list">${me_.list.sort((a,b)=>(b.date||"").localeCompare(a.date||"")).map(j=>`<div class="row-item"><div class="grow"><b>${money(j.amount)}</b><div class="tiny">${esc(j.date)}</div></div><button class="btn sm icon danger" data-act="delJar" data-id="${j.id}">${icon("trash")}</button></div>`).join("")}</div></section>`:"");
}

/* ---------------- تقرير الأسبوع ---------------- */
function weekData(off){
  const w=C.weekRange(off), pw=C.weekRange(off+1), inW=(d,r)=>d>=r.from&&d<=r.to;
  const isRent=e=>e.category==="الإيجار"||e.category==="إيجار"||/ايجار|إيجار/.test(e.title||"");
  const rent=S.expenses.filter(e=>inW(e.date||"",w)&&isRent(e));
  const ex=S.expenses.filter(e=>inW(e.date||"",w)&&!isRent(e)), pex=S.expenses.filter(e=>inW(e.date||"",pw)&&!isRent(e));
  const tot=ex.reduce((a,e)=>a+(+e.amount||0),0), ptot=pex.reduce((a,e)=>a+(+e.amount||0),0);
  const paid={}, share={}; active().forEach(m=>{ paid[m.id]=0; share[m.id]=0; });
  ex.forEach(e=>{ if(paid[e.paidBy]!==undefined) paid[e.paidBy]+=+e.amount||0; const sh=C.shares(e,S.roster); Object.entries(sh).forEach(([k,v])=>{ if(share[k]!==undefined) share[k]+=v; }); });
  const byCat={}; ex.forEach(e=>{ const c=e.category||"أخرى"; byCat[c]=(byCat[c]||0)+(+e.amount||0); });
  const pays=S.payments.filter(p=>inW(p.date||"",w)&&C.confirmed(p));
  const bal=C.balances(data(),""); const debtor=active().map(m=>({id:m.id,net:bal[m.id]?.net||0})).sort((a,b)=>a.net-b.net)[0];
  const rises=F("prices")?C.priceGroups(S.prices).filter(g=>g.prev&&g.change>=5&&inW(g.last.date||"",w)):[];
  /* الشهر لحد آخر يوم في الأسبوع + توقّع آخر الشهر */
  const mo=w.to.slice(0,7), dom=+w.to.slice(8,10), dim=new Date(Date.UTC(+mo.slice(0,4),+mo.slice(5,7),0)).getUTCDate();
  const mtd=S.expenses.filter(e=>(e.date||"").startsWith(mo)&&(e.date||"")<=w.to&&!isRent(e)).reduce((a,e)=>a+(+e.amount||0),0);
  const forecast=dom>=5&&dom<dim?mtd/dom*dim:0;
  /* الجوايز */
  const byDay={}; ex.forEach(e=>{ byDay[e.date]=(byDay[e.date]||0)+(+e.amount||0); });
  const topDay=Object.entries(byDay).sort((a,b)=>b[1]-a[1])[0];
  const cheap=ex.filter(e=>+e.amount>0).sort((a,b)=>a.amount-b.amount)[0];
  const memOf=uid=>S.users?.[uid]?.memberId;
  const owls=ex.filter(e=>{ if(!e.createdAt) return false; const h=new Date(e.createdAt).getHours(); return h>=0&&h<5; });
  const owlCnt={}; owls.forEach(e=>{ const m=memOf(e.createdBy); if(m) owlCnt[m]=(owlCnt[m]||0)+1; });
  const owl=Object.entries(owlCnt).sort((a,b)=>b[1]-a[1])[0];
  const recCnt={}; ex.forEach(e=>{ const m=memOf(e.createdBy); if(m) recCnt[m]=(recCnt[m]||0)+1; });
  const scribe=Object.entries(recCnt).sort((a,b)=>b[1]-a[1])[0];
  let late=null; if(debtor&&debtor.net<-1){ const lp=S.payments.filter(p=>p.from===debtor.id&&C.confirmed(p)).map(p=>p.date||"").sort().pop(); late={id:debtor.id,days:lp?Math.round((new Date(w.to)-new Date(lp))/864e5):null}; }
  /* لقب ممول السكن: كام أسبوع ورا بعض نفس الشخص دفع أكتر واحد */
  const topPayer=o=>{ const r=C.weekRange(o), p={}; S.expenses.forEach(e=>{ if(inW(e.date||"",r)&&!isRent(e)) p[e.paidBy]=(p[e.paidBy]||0)+(+e.amount||0); }); return Object.entries(p).sort((a,b)=>b[1]-a[1])[0]?.[0]; };
  const tp0=topPayer(off); let streak=0; if(tp0) for(let k=off;k<off+12&&topPayer(k)===tp0;k++) streak++;
  return {w,ex,tot,ptot,paid,share,byCat,pays,debtor,rises,rent,mtd,forecast,mo,topDay,cheap,owl,scribe,late,tp0,streak};
}
const DAY_AR=["الحد","الاتنين","التلات","الأربع","الخميس","الجمعة","السبت"];
function weeklyText(d){
  const pick=(arr,seed)=>arr[Math.abs([...String(seed)].reduce((a,c)=>a*31+c.charCodeAt(0)|0,7))%arr.length];
  const sd=d.w.from, L=[]; const fmt=n=>money(n), nm=id=>mName(id).split(" ")[0];
  L.push(`📊 تقرير أسبوع ${S.house.name||"السكن"}`); L.push(`من ${d.w.from} لـ ${d.w.to}`); L.push("");
  d.rent.forEach(e=>L.push(`🏠 ${e.title} اتدفع (${fmt(e.amount)}) — شكرًا لـ ${mName(e.paidBy)} 🙏`)); if(d.rent.length) L.push("");
  if(!d.ex.length){ L.push(pick(["الأسبوع ده محدش صرف ولا جنيه… إحنا عايشين على الهوا؟ 🌬️","صفر مصاريف! يا إما بقينا زهّاد يا إما محدش بيسجّل 👀","ولا مليم اتصرف… السكن في وضع الصيام 🕌","مفيش مصاريف خالص — هو إحنا مسافرين ومحدش قالي؟ ✈️"],sd)); return L.join("\n"); }
  L.push(`💸 صرفنا ${fmt(d.tot)} في ${d.ex.length} بند${d.rent.length?" (من غير الإيجار)":""}`);
  if(d.ptot>0){ const c=Math.round((d.tot-d.ptot)/d.ptot*100);
    if(c>=10) L.push(pick([`📈 أكتر من الأسبوع اللي فات بـ ${c}٪… مين فتح المحفظة على البحري؟`,`📈 زيادة ${c}٪ عن الأسبوع اللي فات — الفلوس بتجري يا جماعة`,`📈 +${c}٪… المحفظة بتعيّط في الركن 😭`,`📈 طلعنا ${c}٪ عن الأسبوع اللي فات — حد يقفل الحنفية`],sd));
    else if(c<=-10) L.push(pick([`👏 وفّرنا ${-c}٪ عن الأسبوع اللي فات — كمّلوا كده يا أبطال`,`📉 أقل بـ ${-c}٪ من الأسبوع اللي فات، شكلنا بقينا عاقلين`,`📉 −${-c}٪… أخيرًا حد سمع الكلام 🧘`,`💚 وفّرنا ${-c}٪ — البنك المركزي فخور بينا`],sd));
    else L.push(pick(["➖ قريب من الأسبوع اللي فات — ثبات انفعالي في الصرف 😐","➖ نفس مستوى الأسبوع اللي فات تقريبًا — على الأقل مش بنزيد"],sd)); }
  if(d.mtd>0){ let s=`📆 ${monthName(d.mo)} لحد دلوقتي: ${fmt(d.mtd)}`; if(d.forecast>d.mtd) s+=pick([` — لو كمّلنا كده هنقفل على ${fmt(Math.round(d.forecast/50)*50)} 😬`,` — ماشيين على ${fmt(Math.round(d.forecast/50)*50)} آخر الشهر 🫣`],sd+"f"); L.push(s); }
  L.push("");
  const payers=Object.entries(d.paid).sort((a,b)=>b[1]-a[1]); const [tp,tv]=payers[0]||[];
  if(tv>0){
    if(d.streak>=3) L.push(pick([`👑 ${mName(tp)} ممول السكن ${d.streak} أسابيع ورا بعض (${fmt(tv)} الأسبوع ده) — نعملّه تمثال؟`,`🏛️ ${mName(tp)} للأسبوع رقم ${d.streak} على التوالي شايل السكن (${fmt(tv)}) — البنك الأهلي بيغير منه`],sd+tp));
    else L.push(pick([`💪 ${mName(tp)} شايل السكن على كتافه — دفع ${fmt(tv)}`,`🦸 بطل الأسبوع: ${mName(tp)} دفع ${fmt(tv)}`,`👑 ${mName(tp)} الممول الرسمي للسكن الأسبوع ده (${fmt(tv)})`,`🏦 ${mName(tp)} اشتغل بنك السكن — طلّع ${fmt(tv)}`],sd+tp)); }
  const zero=payers.filter(([k,v])=>v===0&&d.share[k]>0).map(([k])=>mName(k));
  const pl=zero.length>1; if(zero.length) L.push(pick([`😴 ${zero.join(" و")} ${pl?"مدفعوش":"مدفعش"} ولا جنيه… إحنا مش زعلانين، إحنا بس بنسجّل 📝`,`🛌 ${zero.join(" و")} ${pl?"نايمين في العسل — كلوا وشربوا ومدفعوش":"نايم في العسل — كل وشرب ومدفعش"}`,`🫥 ${zero.join(" و")} ${pl?"وضع التخفي شغال — مفيش ولا جنيه منهم":"وضع التخفي شغال — مفيش ولا جنيه منه"}`],sd+zero[0]));
  const cats=Object.entries(d.byCat).sort((a,b)=>b[1]-a[1]); const [tc,tcv]=cats[0];
  const pct=Math.round(tcv/d.tot*100);
  const food=/غدا|غداء|فطار|عشا|اكل|أكل|مطعم/; const ride=/اوبر|أوبر|مواصل/; const bills=/كهرب|مياه|ميه|غاز|نت|انترنت|فاتور/;
  if(food.test(tc)) L.push(pick([`🍗 الأكل خد ${pct}٪ من المصاريف… إحنا ساكنين ولا فاتحين مطعم؟`,`🍔 ${pct}٪ أكل! البطون شغالة أوفر تايم`,`🍕 ${pct}٪ أكل — الدايت اتأجل للأسبوع الجاي كالعادة`,`🥘 ${pct}٪ من فلوسنا راحت في البطن… استثمار ناجح`],sd));
  else if(ride.test(tc)) L.push(pick([`🚕 ${tc} خد ${pct}٪ — الرجلين بقت للزينة بس`,`🚖 ${pct}٪ مواصلات… السواقين بيدعولنا`],sd));
  else if(bills.test(tc)) L.push(pick([`💡 ${tc} خد ${pct}٪ — حد يطفي النور وهو خارج 🙏`,`🔌 ${pct}٪ فواتير… الشقة بتاكل كهربا أكتر مننا`],sd));
  else L.push(`🏷️ أكتر حاجة صرفنا عليها: ${tc} (${pct}٪)`);
  const big=d.ex.slice().sort((a,b)=>b.amount-a.amount)[0]; L.push(`💎 أغلى بند: «${big.title}» بـ ${fmt(big.amount)} (${nm(big.paidBy)})`);
  const shs=Object.values(d.share).filter(v=>v>0), me_=Object.entries(d.share).sort((a,b)=>b[1]-a[1])[0]; if(me_&&me_[1]>0&&Math.max(...shs)-Math.min(...shs)>=1) L.push(pick([`🍽️ أكتر واحد اتصرف عليه: ${mName(me_[0])} (${fmt(me_[1])}) — السكن بيدلّعه`,`🍽️ أكبر نصيب من المصاريف: ${mName(me_[0])} (${fmt(me_[1])}) — الخير كله رايح له`],sd+me_[0]));
  d.rises.slice(0,2).forEach(g=>L.push(`😤 ${g.name} غلي ${C.r2(g.change)}٪ (بقى ${fmt(g.last.price)})`));
  if(F("rentJar")){ const cfg=jarCfg(); if(+cfg.amount>0){ const st=C.jarStatus(cfg,S.roster,S.jar); const b=st.rows.slice().sort((a,b)=>b.pct-a.pct)[0]; if(b&&b.pct>0) L.push(`🐷 أشطر واحد في حصالة الإيجار: ${mName(b.id)} (${b.pct}٪)`); } }
  /* جوايز الأسبوع */
  const A=[];
  if(d.topDay&&Object.keys(d.byCat).length&&d.ex.length>=3){ const wd=DAY_AR[new Date(d.topDay[0]+"T12:00:00Z").getUTCDay()]; A.push(pick([`📅 أفشخ يوم: ${wd} (${fmt(d.topDay[1])})`,`📅 يوم الفشخ الرسمي: ${wd} — ${fmt(d.topDay[1])} في يوم واحد`],sd+"d")); }
  if(d.cheap&&d.ex.length>=3) A.push(pick([`🪙 أبخل بند: «${d.cheap.title}» بـ ${fmt(d.cheap.amount)} — مين بيتقشف؟`,`🪙 أرخص بند: «${d.cheap.title}» بـ ${fmt(d.cheap.amount)} — التوفير بيبدأ من هنا`],sd+"c"));
  if(d.owl) A.push(pick([`🦉 بومة السكن: ${nm(d.owl[0])} — سجّل ${d.owl[1]>1?d.owl[1]+" بنود":"بند"} بعد ١٢ بالليل`,`🦉 ${nm(d.owl[0])} بيسجّل مصاريف والناس نايمة — ${d.owl[1]>1?d.owl[1]+" بنود":"بند"} بعد نص الليل`],sd+"o"));
  if(d.scribe&&d.scribe[1]>=3) A.push(pick([`✍️ المحاسب الرسمي: ${nm(d.scribe[0])} — سجّل ${d.scribe[1]} بند`,`✍️ ${nm(d.scribe[0])} سجّل ${d.scribe[1]} بند — نعيّنه مدير مالي؟`],sd+"s"));
  if(d.late&&d.late.days==null) A.push(pick([`🐌 المتأخر: ${nm(d.late.id)} — لسه ماحوّلش ولا مرة`,`🐌 ${nm(d.late.id)} وإنستاباي لسه متعرفوش على بعض`],sd+"l"));
  else if(d.late&&d.late.days>=7) A.push(pick([`🐌 المتأخر: ${nm(d.late.id)} — آخر تحويل من ${d.late.days} يوم`,`🐌 ${nm(d.late.id)} آخر مرة حوّل كانت من ${d.late.days} يوم… إنستاباي نسيه`],sd+"l"));
  if(A.length){ L.push(""); L.push("🏆 جوايز الأسبوع"); A.forEach(x=>L.push(x)); }
  /* الصافي */
  const net=active().map(m=>({id:m.id,n:(d.paid[m.id]||0)-(d.share[m.id]||0)})).filter(x=>Math.abs(x.n)>=1).sort((a,b)=>b.n-a.n);
  if(net.length){ L.push(""); L.push("⚖️ صافي الأسبوع (دفع − نصيبه):"); L.push(net.map(x=>`${nm(x.id)} ${x.n>0?"+":"−"}${fmt(Math.abs(x.n))}`).join(" · ")); }
  L.push("");
  if(d.pays.length) L.push(`🔁 ${d.pays.length} تحويل اتعمل الأسبوع ده`);
  if(d.debtor&&d.debtor.net<-1) L.push(pick([`⏰ أكبر حساب مفتوح على ${mName(d.debtor.id)} بـ ${fmt(-d.debtor.net)} — إنستاباي مستنيك 😅`,`📌 ${mName(d.debtor.id)} عليه ${fmt(-d.debtor.net)}… الحساب يجمع`,`⏳ ${mName(d.debtor.id)} عليه ${fmt(-d.debtor.net)} — مش بنستعجلك، إحنا بس بنفكّرك كل أسبوع 🙂`],sd+d.debtor.id));
  else L.push("✅ الحسابات كلها متصفّية تقريبًا — عاش");
  const op=Dog.opinion(d.ptot>0?Math.round((d.tot-d.ptot)/d.ptot*100):null,sd); if(op){ L.push(""); L.push(op); }
  L.push(""); L.push(`التفاصيل: ${location.origin+location.pathname}`);
  return L.join("\n");
}
/* التقرير ككارت صورة للواتساب */
async function weeklyImage(txt){
  const lines=txt.split("\n").filter(l=>!/^التفاصيل:/.test(l)); while(lines.length&&!lines[lines.length-1].trim()) lines.pop();
  const W=1080, P=64, fs=34, lh=56, font=`${fs}px "Cairo","Segoe UI",Tahoma,sans-serif`;
  const cv=document.createElement("canvas"), cx=cv.getContext("2d"); cx.font=font;
  const wrap=[]; lines.forEach((l,i)=>{ if(!l.trim()){ wrap.push({t:"",gap:1}); return; } let cur=""; l.split(" ").forEach(wd=>{ const t=cur?cur+" "+wd:wd; if(cx.measureText(t).width>W-2*P-40&&cur){ wrap.push({t:cur,i}); cur=wd; } else cur=t; }); wrap.push({t:cur,i}); });
  const H=P*2+60+wrap.reduce((a,x)=>a+(x.gap?24:lh),0)+70;
  cv.width=W; cv.height=H; const g=cx.createLinearGradient(0,0,W,H); g.addColorStop(0,"#0f766e"); g.addColorStop(1,"#1e3a8a"); cx.fillStyle=g; cx.fillRect(0,0,W,H);
  cx.fillStyle="rgba(255,255,255,.96)"; const r=36, x0=P/2, y0=P/2, w0=W-P, h0=H-P; cx.beginPath(); cx.moveTo(x0+r,y0); cx.arcTo(x0+w0,y0,x0+w0,y0+h0,r); cx.arcTo(x0+w0,y0+h0,x0,y0+h0,r); cx.arcTo(x0,y0+h0,x0,y0,r); cx.arcTo(x0,y0,x0+w0,y0,r); cx.fill();
  cx.direction="rtl"; cx.textAlign="right"; cx.textBaseline="middle"; let y=P+40;
  wrap.forEach((x,k)=>{ if(x.gap){ y+=24; return; } const head=x.i===0||/^🏆|^⚖️/.test(x.t); cx.font=(head?"bold ":"")+(x.i===0?"44px":fs+"px")+` "Cairo","Segoe UI",Tahoma,sans-serif`; cx.fillStyle=x.i===0?"#0f766e":x.i===1?"#64748b":"#0f172a"; cx.fillText(x.t,W-P-20,y); y+=x.i===0?72:lh; });
  cx.font=`24px "Segoe UI",Tahoma,sans-serif`; cx.fillStyle="#94a3b8"; cx.textAlign="center"; cx.fillText("سكن · "+location.host+location.pathname,W/2,H-P/2-36);
  const blob=await new Promise(res=>cv.toBlob(res,"image/png")); const file=new File([blob],"sakan-week.png",{type:"image/png"});
  try{ if(navigator.canShare&&navigator.canShare({files:[file]})){ await navigator.share({files:[file],text:"تقرير الأسبوع 📊"}); return; } }catch(e){ if(e.name==="AbortError") return; }
  const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download="sakan-week.png"; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),4000); toast("اتنزلت الصورة — ابعتها على الجروب");
}
function weeklyView(head){
  const off=S.weekOff||0, d=weekData(off), txt=weeklyText(d);
  if(S.dogWeek!==off){ S.dogWeek=off; const pc=d.ptot>0?Math.round((d.tot-d.ptot)/d.ptot*100):null; setTimeout(()=>Dog.onWeek(pc),700); }
  return head("تقرير الأسبوع",`${d.w.from} ← ${d.w.to}`,`<button class="btn sm" data-act="weekPrev">‹ الأسبوع اللي قبله</button>${off>0?`<button class="btn sm" data-act="weekNext">اللي بعده ›</button>`:""}`)+
  `<section class="card"><div style="white-space:pre-wrap;line-height:1.9;font-size:15px">${esc(txt)}</div>
   <div class="actions" style="margin-top:14px"><a class="btn primary" href="https://wa.me/?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener noreferrer">${icon("wa")} ابعته للجروب</a><button class="btn" data-act="weekImg">${icon("sparkle")} ابعته كصورة</button><button class="btn" data-copy="${esc(txt)}" data-msg="اتنسخ التقرير">${icon("copy")} نسخ</button></div></section>
  ${d.ex.length?`<section class="card"><div class="card-head"><h2 class="h">مين دفع ومين استفاد</h2></div><div class="list">${active().map(m=>{ const p=d.paid[m.id]||0, s=d.share[m.id]||0, n=p-s; return `<div class="row-item"><div class="grow"><b>${esc(m.name)}</b><div class="tiny">دفع ${money(p)} · نصيبه ${money(s)}</div></div><span class="chip ${n>0.5?"pos":n<-0.5?"neg":""}">${n>0.5?"+":""}${money(n)}</span></div>`; }).join("")}</div></section>`:""}`;
}

/* ---------------- new features ---------------- */
const pendingLoans = () => S.loans.filter(l=>!C.confirmed(l) && (isAdmin() || l.to===myMember()));
function myEvents(){
  const mid=myMember(), uid=S.user?.uid, ev=[]; if(!uid) return ev;
  S.expenses.forEach(e=>{ if(e.createdBy===uid||!mid) return; const sh=C.shares(e,S.roster)[mid]; if(sh) ev.push({at:e.createdAt,ic:"receipt",go:"expenses",t:`${mName(e.paidBy)} دفع «${e.title}» — نصيبك ${money(sh)}`}); });
  S.payments.forEach(p=>{ if(p.to===mid&&p.createdBy!==uid) ev.push({at:p.createdAt,ic:"wallet",go:"payments",t:`${mName(p.from)} ${C.confirmed(p)?"سجّل إنه دفعلك":"بيقول إنه دفعلك — أكّد الاستلام:"} ${money(p.amount)}`});
    if(p.from===mid&&p.confirmedAt&&p.confirmedBy!==uid) ev.push({at:p.confirmedAt,ic:"check",go:"payments",t:`${mName(p.to)} أكّد استلام ${money(p.amount)} منك`}); });
  if(F("loans")) S.loans.forEach(l=>{ if(l.to===mid&&l.createdBy!==uid) ev.push({at:l.createdAt,ic:"hand",go:"loans",t:`${mName(l.from)} سجّل ${l.type==="repay"?"إنه سدّدلك":"إنه سلّفك"} ${money(l.amount)}${C.confirmed(l)?"":" — أكّد"}`});
    if(l.from===mid&&l.confirmedAt&&l.confirmedBy!==uid) ev.push({at:l.confirmedAt,ic:"check",go:"loans",t:`${mName(l.to)} أكّد ${l.type==="repay"?"السداد":"السلفة"} ${money(l.amount)}`}); });
  if(F("fund")) S.fund.forEach(f=>{ if(f.memberId===mid&&f.confirmedAt&&f.confirmedBy!==uid) ev.push({at:f.confirmedAt,ic:"piggy",go:"fund",t:`المدير أكّد اشتراكك في الصندوق ${money(f.amount)}`}); });
  if(F("board")) S.notes.forEach(n=>{ if(n.createdBy!==uid) ev.push({at:n.createdAt,ic:"mega",go:"board",t:`إعلان: ${String(n.text||"").slice(0,70)}`}); });
  if(F("polls")) S.polls.forEach(p=>{ if(p.createdBy!==uid) ev.push({at:p.createdAt,ic:"poll",go:"polls",t:`تصويت جديد: ${p.question}`}); });
  if(F("chores")&&mid) S.chores.forEach(c=>{ const t=C.choreTurn(c,S.roster); if(t.who===mid) ev.push({at:t.periodStart+"T05:00:00.000Z",ic:"broom",go:"chores",t:`دورك في «${c.title}» — فاضل ${t.daysLeft} يوم`}); });
  if(F("guests")) S.guests.forEach(g=>{ if(g.createdBy!==uid) ev.push({at:g.createdAt,ic:"guest",go:"guests",t:`${mName(g.hostId)} عنده ضيف (${g.name}) من ${g.from} لـ ${g.to||g.from}`}); });
  if(F("closing")) S.closings.forEach(c=>{ if(c.closedBy!==uid) ev.push({at:c.closedAt,ic:"file",go:"closing",t:`اتقفل حساب ${monthName(c.month)} — التقرير جاهز`}); });
  const now=iso(); return ev.filter(x=>x.at&&x.at<=now).sort((a,b)=>b.at.localeCompare(a.at)).slice(0,100);
}
const unread = () => { if(!F("notifications")||!S.user) return 0; const seen=me().seenAt||""; return myEvents().filter(e=>e.at>seen).length; };
function notifs(head){
  const ev=myEvents(), seen=S.seenBefore??(me().seenAt||"");
  const perm=("Notification" in window)?Notification.permission:"unsupported";
  return head("الإشعارات","كل جديد يخصك")+
  `${perm!=="granted"&&perm!=="unsupported"?`<section class="card"><div class="card-head"><h2 class="h">${icon("bell")} إشعارات الجهاز</h2></div><p class="sub" style="margin:0 0 12px">فعّلها علشان يطلعلك تنبيه على الموبايل أو الكمبيوتر بالجديد. التنبيه بيوصل طول ما الموقع أو التطبيق مفتوح ولو في الخلفية.</p><button class="btn primary" data-act="enableNotif">${icon("bell")} فعّل الإشعارات</button>${perm==="denied"?`<div class="notice" style="margin-top:10px">الإشعارات مقفولة من إعدادات المتصفح للموقع ده — افتحها من أيقونة القفل جنب العنوان.</div>`:""}</section>`:""}
  ${isAdmin()&&F("notifications")?`<section class="card"><div class="card-head"><h2 class="h">${icon("mega")} إشعار من المدير</h2><button class="btn sm primary" data-act="pushAdmin">📣 ابعت إشعار</button></div><p class="sub" style="margin:0">رسالة توصل لموبايلات السكان حتى والتطبيق مقفول.</p></section>`:""}
  ${canInstall()?`<section class="card"><div class="card-head"><h2 class="h">${icon("download")} التطبيق</h2><button class="btn sm primary" data-act="installApp">ثبّت على الموبايل</button></div><p class="sub" style="margin:0">ثبّت «سكن» كتطبيق على الشاشة الرئيسية.</p></section>`:""}
  ${perm==="granted"&&pushOk()?`<section class="card"><div class="card-head"><h2 class="h">${icon("bell")} إشعارات الجهاز</h2><button class="btn sm" data-act="pushTest">جرّب على جهازي</button></div><p class="sub" style="margin:0">${S.pushKey&&me().push?.[S.pushKey]?"✅ الجهاز ده مسجّل — الإشعارات هتوصلك حتى والموقع مقفول.":S.pushErr?`⚠️ الجهاز ماتسجلش: <span dir="ltr">${esc(S.pushErr)}</span>`:"⏳ بيسجّل الجهاز…"} على الآيفون لازم الموقع يكون متسطّب على الشاشة الرئيسية.</p>
   <div class="tiny" style="margin:12px 0 6px">عاوز أنهي إشعارات توصلك؟</div>
   <div class="checks">${PUSH_TYPES.map(([k,l])=>`<label><input type="checkbox" data-np="${k}" ${me().notifPrefs?.[k]!==false?"checked":""}> ${l}</label>`).join("")}</div></section>`:""}
  <section class="card">${ev.length?`<div class="list">${ev.map(e=>{ const n=e.at>seen; return `<button class="row-item" data-go="${e.go}" style="text-align:right;cursor:pointer;width:100%${n?";border-color:var(--accent)":""}"><div class="ic-round ${n?"acc":""}">${icon(e.ic)}</div><div class="grow"><b>${esc(e.t)}</b><div class="tiny">${esc(fmtDT(e.at))}</div></div>${n?'<span class="chip acc">جديد</span>':""}</button>`; }).join("")}</div>`:emptyBox("bell","مفيش إشعارات","أي حاجة جديدة تخصك هتظهر هنا.")}</section>`;
}
function sysNotify(){
  if(!F("notifications")||!("Notification" in window)||Notification.permission!=="granted") return;
  const key="sakan-notified-"+S.hid, ev=myEvents(); const a=store.get(key)||"", b=me().notifiedAt||""; const last=a>b?a:b;
  if(!last){ store.set(key,iso()); updateDoc(H("users",S.user.uid),{notifiedAt:iso()}).catch(()=>{}); return; }
  const fresh=ev.filter(e=>e.at>last).slice(0,5); if(!fresh.length) return;
  store.set(key,fresh[0].at); updateDoc(H("users",S.user.uid),{notifiedAt:fresh[0].at}).catch(()=>{});
  if(!document.hidden||S.pushKey) return;
  const title=S.house?.name||"سكن";
  fresh.forEach(e=>{ const opt={body:e.t,icon:"icon-192.png",badge:"icon-192.png",tag:"sakan-"+e.at,lang:"ar",dir:"rtl"};
    const fallback=()=>{ try{ new Notification(title,opt); }catch(_){} };
    if(navigator.serviceWorker?.controller) navigator.serviceWorker.ready.then(r=>r.showNotification(title,opt)).catch(fallback); else fallback(); });
}
function autoRecurring(){
  if(!isAdmin()||!F("autoRecurring")||!F("recurring")||!active().length) return; const m=monthOf(today());
  for(const r of dueBills()){ if(r.left>0) continue; const id=`rec_${m}_${C.slug(r.title)}`; if(S.autoRec.has(id)||S.expenses.some(e=>e.id===id)||(S.house.recSkip||[]).includes(id)) continue; S.autoRec.add(id);
    const date=`${m}-${String(+r.dueDay||1).padStart(2,"0")}`;
    setDoc(H("expenses",id),{title:r.title,amount:r2(r.amount),category:r.category,paidBy:r.paidBy,date,month:m,split:{mode:r.mode,members:active().map(x=>x.id)},note:"بند شهري ثابت — اتضاف تلقائيًا",recurring:true,receiptId:null,createdBy:S.user.uid,createdAt:iso()})
      .then(()=>toast(`اتضاف «${r.title}» تلقائيًا`)).catch(e=>console.warn(e)); }
}
/* عدّاد على أيقونة التطبيق: التحويلات/السلف/الاشتراكات اللي مستنية تأكيدك */
function appBadge(){ try{ if(!("setAppBadge" in navigator)) return; const n=pendingForMe().filter(p=>p.to===myMember()||isAdmin()).length+(F("loans")?pendingLoans().length:0)+pendingFund().length;
  if(n===S.badgeN) return; S.badgeN=n; n?navigator.setAppBadge(n).catch(()=>{}):navigator.clearAppBadge().catch(()=>{}); }catch(_){} }
/* احتفال 🎉: لما حد يتصفّى خالص بعد تحويل، أو الكل يحوّل الإيجار */
function confetti(){
  if(matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const cv=document.createElement("canvas"), g=cv.getContext("2d"), W=cv.width=innerWidth*devicePixelRatio, H=cv.height=innerHeight*devicePixelRatio;
  cv.style.cssText="position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9999"; document.body.appendChild(cv);
  const cols=["#0b8f86","#1d4ed8","#f59e0b","#ef4444","#22c55e","#a855f7","#ec4899"], d=devicePixelRatio;
  const P=Array.from({length:140},()=>({x:W/2+(Math.random()-.5)*W*.3,y:H*.35,vx:(Math.random()-.5)*16*d,vy:(-Math.random()*16-6)*d,w:(6+Math.random()*6)*d,h:(8+Math.random()*8)*d,r:Math.random()*6,vr:(Math.random()-.5)*.3,c:cols[Math.random()*cols.length|0]}));
  const t0=performance.now(); (function f(t){ g.clearRect(0,0,W,H); const k=(t-t0)/2200;
    for(const p of P){ p.vy+=.45*d; p.vx*=.99; p.x+=p.vx; p.y+=p.vy; p.r+=p.vr; g.save(); g.globalAlpha=Math.max(0,1-k*k); g.translate(p.x,p.y); g.rotate(p.r); g.fillStyle=p.c; g.fillRect(-p.w/2,-p.h/2,p.w,Math.cos(p.r*3)*p.h); g.restore(); }
    if(k<1) requestAnimationFrame(f); else cv.remove(); })(t0);
  buzz([15,60,15,60,30]); }
function celebrate(){
  const payKey=S.payments.map(p=>p.id+(C.confirmed(p)?1:0)).join(","), b=C.balances(data(),""), nets=Object.fromEntries(active().map(m=>[m.id,b[m.id]?.net||0]));
  const rc=rentCfg(), rentDone=rc.on&&rc.collector&&+rc.amount>0?rentStatus().rows.every(x=>x.done):null;
  const prev=S.cel; S.cel={payKey,nets,rentDone}; if(!prev||prev.payKey===payKey) return;
  const done=Object.keys(nets).filter(id=>Math.abs(prev.nets[id]||0)>1&&Math.abs(nets[id])<0.5), mine=myMember();
  if(done.length){ confetti(); toast(done.includes(mine)?"🎉 اتصفّيت خالص! ولا مليم عليك ولا ليك":`🎉 ${done.map(shortName).join(" و")} اتصفّى خالص`); return; }
  if(prev.rentDone===false&&rentDone===true){ confetti(); toast("🎉 الكل حوّل الإيجار — شقة محترمة!"); }
}
/* ---------------- الأمان: قفل بالبصمة + دعوة بـ QR ----------------
   secCfg (في إعدادات السكن، المدير بيتحكم فيها):
     bioLock: "off" | "admins" | "all"  ← مين مسموحله يقفل التطبيق بالبصمة على جهازه
     qrInvite: true/false               ← يظهر QR في نافذة الدعوة
   القفل محلي على الجهاز (WebAuthn بمفتاح الجهاز نفسه: بصمة/وش/PIN) — بيمنع حد يفتح التطبيق من موبايلك. */
const secCfg = () => ({bioLock:"off", qrInvite:true, ...(S.house?.secCfg||{})});
async function qrSvg(text){ const m=await import("https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/+esm"); const qrcode=m.default||m; const q=qrcode(0,"M"); q.addData(text); q.make(); return q.createSvgTag({cellSize:6,margin:3,scalable:true}); }
const bioKey = () => "sakan-bio-"+(S.user?.uid||"");
const bioSupported = () => !!(window.PublicKeyCredential&&navigator.credentials&&window.isSecureContext);
const bioAllowed = () => { const m=secCfg().bioLock; return m==="all"||(m==="admins"&&isAdmin()); };
const bioOn = () => bioAllowed()&&bioSupported()&&!!store.get(bioKey());
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const ub64 = s => Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")+"===".slice((s.length+3)%4)),c=>c.charCodeAt(0));
async function bioEnable(){
  if(!bioSupported()) return toast("الجهاز ده مش بيدعم القفل بالبصمة");
  try{ const c=await navigator.credentials.create({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rp:{name:"سكن",id:location.hostname},
      user:{id:new TextEncoder().encode(S.user.uid).slice(0,64),name:S.user.email||S.user.uid,displayName:S.user.displayName||"سكن"},
      pubKeyCredParams:[{type:"public-key",alg:-7},{type:"public-key",alg:-257}],authenticatorSelection:{authenticatorAttachment:"platform",userVerification:"required",residentKey:"discouraged"},timeout:60000}});
    store.set(bioKey(),b64u(c.rawId)); render(); toast("🔒 القفل بالبصمة اشتغل على الجهاز ده"); }
  catch(e){ if(e.name!=="NotAllowedError") fail(e); }
}
function bioDisable(){ try{ localStorage.removeItem(bioKey()); }catch(_){} render(); toast("القفل بالبصمة اتقفل"); }
async function bioUnlock(){ const id=store.get(bioKey()); if(!id) return true;
  try{ await navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rpId:location.hostname,allowCredentials:[{type:"public-key",id:ub64(id)}],userVerification:"required",timeout:60000}}); return true; }
  catch(e){ return false; } }
function bioLock(){
  if(!S.user||!bioOn()||document.getElementById("bioLock")) return;
  const el=document.createElement("div"); el.id="bioLock"; el.className="bio-lock";
  el.innerHTML=`<div class="bio-card"><img src="icon-192.png" alt="" width="72" height="72"><b>سكن مقفول</b><span class="sub">افتح ببصمتك أو وشّك</span>
    <button class="btn primary" id="bioGo">${icon("lock")} افتح</button><button class="btn ghost sm" id="bioOut">خروج من الحساب</button></div>`;
  document.body.appendChild(el); document.body.classList.add("locked");
  const go=async()=>{ const b=el.querySelector("#bioGo"); b.disabled=true; const ok=await bioUnlock(); b.disabled=false; if(ok){ el.remove(); document.body.classList.remove("locked"); buzz(12); } else toast("ماتفتحش — جرّب تاني"); };
  el.querySelector("#bioGo").onclick=go; el.querySelector("#bioOut").onclick=()=>{ el.remove(); document.body.classList.remove("locked"); signOut(auth); };
  setTimeout(go,250);
}
let hiddenAt=0;
document.addEventListener("visibilitychange",()=>{ if(document.hidden) hiddenAt=Date.now(); else if(hiddenAt&&Date.now()-hiddenAt>60000) bioLock(); });
function afterData(){ if(!S.user||!S.hid||!S.house) return; if(!["house","users","roster","expenses","payments"].every(k=>S.loaded[k])) return; autoRecurring(); billReminders(); debtNudges(); rentReminders(); usageWatch(); appBadge(); celebrate(); if(!S.bioChecked){ S.bioChecked=true; bioLock(); } monthlyStatement(); setTimeout(()=>pollPopup(),1200); if(!S.pushTried&&pushOk()&&Notification.permission==="granted"){ S.pushTried=true; pushSubscribe().then(()=>{ if(S.view==="notifs") render(); }); } sysNotify(); touchActive(); syncClaims();
  if(pendingGo&&!document.querySelector("#modalRoot .overlay")){ const g=pendingGo; pendingGo=null;
    if(g==="pay"){ if(F("payments")&&canWrite()) payModal(); } else if(g==="exp"){ if(canAddExp()) expModal(); } else if(g==="img"){ shareMonthImg(); } else if(navItems().some(i=>i[0]===g)||g==="account") go(g); }
  if(pendingFast&&!document.querySelector("#modalRoot .overlay")){ const p=pendingFast; pendingFast=null; fastExp(p.text); } autoBackup(false); }
/* ربط الحساب باسم ساكن — الاسم بيتحجز في claims في نفس العملية (القواعد بتمنع الانتحال) */
const claimOf = mid => (S.claims||[]).find(c=>c.id===mid);
async function linkMember(uid,mid){
  const old=S.users[uid]?.memberId||null; if(old===mid) return;
  const bt=writeBatch(db);
  if(old&&claimOf(old)?.uid===uid) bt.delete(H("claims",old));
  if(mid) bt.set(H("claims",mid),{uid,at:iso()});
  bt.update(H("users",uid),{memberId:mid});
  await bt.commit();
}
async function unlinkAndRemove(uid){
  const mid=S.users[uid]?.memberId; const bt=writeBatch(db);
  if(mid&&claimOf(mid)?.uid===uid) bt.delete(H("claims",mid));
  bt.delete(H("users",uid)); await bt.commit();
}
// للبيانات القديمة: المدير بيحجز الأسماء المربوطة قبل التحديث
function syncClaims(){
  if(S.claimsSynced||!isAdmin()||!S.loaded.claims) return; S.claimsSynced=true;
  const miss=Object.entries(S.users).filter(([u,x])=>x.memberId&&!claimOf(x.memberId)); if(!miss.length) return;
  const bt=writeBatch(db), seen=new Set(); miss.forEach(([u,x])=>{ if(seen.has(x.memberId)) return; seen.add(x.memberId); bt.set(H("claims",x.memberId),{uid:u,at:iso()}); });
  bt.commit().catch(e=>console.error("claims",e));
}
function touchActive(){ if(S.activeTouched||!S.users[S.user.uid]) return; S.activeTouched=true; const la=me().lastActive||""; if(la&&Date.now()-new Date(la)<10*60e3) return;
  const ua=navigator.userAgent; const device=/iPhone|iPad/.test(ua)?"آيفون":/Android/.test(ua)?"أندرويد":/Windows/.test(ua)?"ويندوز":/Mac/.test(ua)?"ماك":"جهاز تاني";
  updateDoc(H("users",S.user.uid),{lastActive:iso(),device}).catch(()=>{}); }
const BK_COLS=["roster","expenses","payments","fund","shopping","chores","notes","polls","meters","items","contacts","guests","loans","closings","prices","jar","bookings"];
const BK_HOUSE=["resources","jarCfg","name","currency","features","perms","categories","recurring","budgets","guestCats","meterPrices","fundCfg","rulesText","depositHolder","lockedMonths","recSkip"];
function backupData(){ const o={version:2,exportedAt:iso(),houseName:S.house.name,house:{}}; BK_HOUSE.forEach(k=>{ if(S.house[k]!==undefined) o.house[k]=S.house[k]; });
  o.users=Object.fromEntries(Object.entries(S.users).map(([u,x])=>[u,{name:x.name||"",role:x.role,memberId:x.memberId||null}])); BK_COLS.forEach(k=>o[k]=S[k]); return o; }
async function autoBackup(force){
  if(!isAdmin()||S.backupBusy) return; if(!BK_COLS.every(k=>S.loaded[k])) return;
  const last=S.house.lastBackupAt||""; if(!force&&last&&Date.now()-new Date(last)<7*864e5) return;
  if(!force&&!S.expenses.length) return;
  S.backupBusy=true;
  try{ const d=backupData(); const json=JSON.stringify(d); if(json.length>950000){ if(force) toast("البيانات كبيرة على النسخة — نزّلها JSON"); return; }
    const id=new Date().toISOString().replace(/[:.]/g,"-"); const counts={expenses:S.expenses.length,payments:S.payments.length,roster:S.roster.length};
    await fbSet(H("backups",id),{at:iso(),by:S.user.uid,size:json.length,counts,data:json});
    let idx=[{id,at:iso(),size:json.length,counts,auto:!force},...(S.house.backups||[])]; const extra=idx.slice(12); idx=idx.slice(0,12);
    await fbUpd(doc(db,"houses",S.hid),{lastBackupAt:iso(),backups:idx});
    for(const x of extra) await fbDel(H("backups",x.id)).catch(()=>{});
    if(force) toast("اتعملت نسخة احتياطية على Firebase");
  }catch(e){ console.warn("backup",e); if(force) fail(e); } finally{ S.backupBusy=false; } }
function quickAddBox(){ if(!F("quickAdd")||!canAddExp()) return "";
  return `<section class="card"><div class="card-head"><h2 class="h">${icon("sparkle")} إضافة بجملة</h2><span class="tiny">مثال: أحمد دفع 300 أكل على الكل</span></div><div class="actions"><input id="qaText" placeholder="مين دفع كام على إيه وعلى مين…" maxlength="160" style="flex:1 1 240px"><button class="btn primary" data-act="quickParse">كمّل</button></div></section>`; }
const nights=g=>Math.max(1,Math.round((new Date((g.to||g.from)+"T00:00:00")-new Date(g.from+"T00:00:00"))/864e5)+1);
function guests(head){
  const td=today(), can=canWrite()&&(isAdmin()||(PM("memberGuests")&&myMember()));
  const cur=S.guests.filter(g=>g.from<=td&&td<=(g.to||g.from)), up=S.guests.filter(g=>g.from>td), past=S.guests.filter(g=>(g.to||g.from)<td).sort((a,b)=>(b.from||"").localeCompare(a.from||""));
  const cats=guestCats();
  const row=g=>`<div class="row-item"><div class="ic-round acc">${icon("guest")}</div><div class="grow"><b>${esc(g.name)} — ضيف ${esc(mName(g.hostId))}</b><div class="tiny">${esc(g.from)}${g.to&&g.to!==g.from?" ← "+esc(g.to):""} · ${nights(g)} يوم · حصته ×${+g.factor||1}${g.note?" · "+esc(g.note):""}</div></div>${isAdmin()||g.createdBy===S.user.uid?`<div class="actions"><button class="btn sm icon" data-act="editGuest" data-id="${g.id}">${icon("edit")}</button><button class="btn sm icon danger" data-act="delGuest" data-id="${g.id}">${icon("trash")}</button></div>`:""}</div>`;
  const sec=(t,l)=>l.length?`<section class="card"><div class="card-head"><h2 class="h">${t}</h2><span class="chip">${l.length}</span></div><div class="list">${l.map(row).join("")}</div></section>`:"";
  return head("الضيوف",cats.length?`الضيف بيزوّد حصة اللي مستضيفه في: ${cats.join("، ")}`:"مفيش فئات متحددة للضيوف من «الإدارة»",can?`<button class="btn primary" data-act="addGuest">${icon("plus")} ضيف</button>`:"")+linkBanner()+
   (S.guests.length?sec("موجودين دلوقتي",cur)+sec("جايين",up)+sec("مشيوا",past.slice(0,30)):`<section class="card">${emptyBox("guest","مفيش ضيوف","لما حد يجيب ضيف يقعد أيام، سجّله هنا — المصاريف اللي في الفترة دي هتزوّد على المستضيف حصة الضيف لوحدها.")}</section>`)+
   `<section class="card"><div class="card-head"><h2 class="h">إزاي بيتحسب؟</h2></div><p class="sub" style="margin:0">مثال: أكل 600 على 3 سكان، وعند أحمد ضيف حصته ×1 يوم المصروف ← يتقسم على 4 حصص: أحمد عليه حصتين (300) والاتنين التانيين 150 لكل واحد. ده بيحصل بس لو المستضيف من اللي اتقسم عليهم المصروف، وتقدر تلغيه لأي مصروف من علامة «ما تحسبش الضيوف».</p></section>`;
}
function loans(head){
  const mine=myMember(), nets=C.loanNets(S.loans), can=canWrite()&&(isAdmin()||(PM("memberLoans")&&mine));
  const vis=l=>PM("seeAll")||isAdmin()||l.from===mine||l.to===mine;
  const list=S.loans.filter(vis).sort((a,b)=>(b.date||"").localeCompare(a.date||"")||(b.createdAt||"").localeCompare(a.createdAt||""));
  const nv=nets.filter(n=>PM("seeAll")||isAdmin()||n.debtor===mine||n.creditor===mine);
  return head("السلف بين السكان","فلوس شخصية بين السكان — منفصلة عن حسابات الشقة",can?`<button class="btn primary" data-act="addLoan">${icon("plus")} سلفة</button>`:"")+linkBanner()+
  `<section class="card"><div class="card-head"><h2 class="h">مين مديون لمين</h2></div>${nv.length?`<div class="list">${nv.map(n=>`<div class="row-item"><div class="ic-round neg">${icon("hand")}</div><div class="grow"><b>${esc(mName(n.debtor))} مديون لـ ${esc(mName(n.creditor))}</b>${n.debtor===mine?'<div class="tiny">انت</div>':n.creditor===mine?'<div class="tiny">ليك</div>':""}</div><span class="amt">${money(n.amount)}</span>${can&&(isAdmin()||n.debtor===mine||n.creditor===mine)?`<button class="btn sm primary" data-act="repayLoan" data-from="${n.debtor}" data-to="${n.creditor}" data-amt="${n.amount}">سدّد</button>`:""}</div>`).join("")}</div>`:emptyBox("check","مفيش سلف مفتوحة")}</section>
  <section class="card"><div class="card-head"><h2 class="h">السجل</h2></div>${list.length?`<div class="list">${list.map(l=>{ const canConf=!C.confirmed(l)&&(isAdmin()||l.to===mine);
    return `<div class="row-item"><div class="ic-round ${C.confirmed(l)?(l.type==="repay"?"pos":"acc"):"neg"}">${icon(l.type==="repay"?"check":"hand")}</div><div class="grow"><b>${l.type==="repay"?`${esc(mName(l.from))} سدّد لـ ${esc(mName(l.to))}`:`${esc(mName(l.from))} سلّف ${esc(mName(l.to))}`}</b><div class="tiny">${esc(l.date)} · ${C.confirmed(l)?"مؤكدة":"مستنية تأكيد "+esc(mName(l.to))}${l.note?" · "+esc(l.note):""}</div></div>
    <span class="amt">${money(l.amount)}</span><div class="actions">${canConf?`<button class="btn sm primary" data-act="confirmLoan" data-id="${l.id}">تأكيد</button>`:""}${isAdmin()||(!C.confirmed(l)&&(l.createdBy===S.user.uid||l.to===mine))?`<button class="btn sm icon danger" data-act="delLoan" data-id="${l.id}">${icon("trash")}</button>`:""}</div></div>`; }).join("")}</div>`:emptyBox("hand","مفيش سلف متسجّلة")}</section>`;
}
function monthSnapshot(m){
  const list=S.expenses.filter(e=>monthOf(e.date)===m); const total=r2(list.reduce((a,e)=>a+(+e.amount||0),0));
  const byCat={}; list.forEach(e=>byCat[e.category||"أخرى"]=r2((byCat[e.category||"أخرى"]||0)+(+e.amount||0)));
  const b=C.balances(data(),m); const balances={}; S.roster.forEach(x=>{ const v=b[x.id]; if(v) balances[x.id]={name:x.name,paid:r2(v.paid),share:r2(v.share),net:v.net}; });
  return {total,count:list.length,byCat,balances,plan:C.settlePlan(C.balances(data(),""))};
}
function closing(head){
  const closed=Object.fromEntries(S.closings.map(c=>[c.month,c]));
  const ms=[...new Set([monthOf(today()),...S.expenses.map(e=>monthOf(e.date)),...S.closings.map(c=>c.month)].filter(Boolean))].sort().reverse();
  return head("قفل الشهر والتقارير","التقرير بيتطبع أو يتحفظ PDF من المتصفح")+`<section class="card"><div class="list">${ms.map(m=>{ const c=closed[m]; const tot=S.expenses.filter(e=>monthOf(e.date)===m).reduce((a,e)=>a+(+e.amount||0),0);
   return `<div class="row-item"><div class="ic-round ${c?"pos":"acc"}">${icon(c?"lock":"file")}</div><div class="grow"><b>${esc(monthName(m))}</b><div class="tiny">${money(tot)} · ${c?`اتقفل ${esc(fmtDT(c.closedAt))}`:locked(m+"-01")?"مقفول":"مفتوح"}</div></div><div class="actions"><button class="btn sm" data-act="report" data-m="${m}">${icon("file")} التقرير</button>${isAdmin()?(c?`<button class="btn sm" data-act="reopenMonth" data-m="${m}">افتح</button>`:`<button class="btn sm primary" data-act="closeMonth" data-m="${m}">${icon("lock")} اقفل</button>`):""}</div></div>`; }).join("")}</div>
   <p class="tiny" style="margin:12px 0 0">قفل الشهر بيحفظ نسخة من أرقامه، ويمنع الأعضاء من إضافة أو تعديل أي حاجة فيه.</p></section>`;
}
function printReport(m){
  const list=S.expenses.filter(e=>monthOf(e.date)===m).sort((a,b)=>(a.date||"").localeCompare(b.date||""));
  const pays=S.payments.filter(p=>monthOf(p.date)===m&&C.confirmed(p)).sort((a,b)=>(a.date||"").localeCompare(b.date||""));
  const snap=monthSnapshot(m), cl=S.closings.find(c=>c.month===m);
  const tr=cells=>`<tr>${cells.map(c=>`<td>${c}</td>`).join("")}</tr>`;
  document.getElementById("printRoot").innerHTML=`<div class="rep">
   <h1>${esc(S.house.name||"سكن")} — تقرير ${esc(monthName(m))}</h1><p>اتطبع ${esc(fmtDT(iso()))}${cl?` · الشهر مقفول من ${esc(fmtDT(cl.closedAt))}`:""}</p>
   <h2>الملخص</h2><table><tbody>${tr(["إجمالي المصاريف",money(snap.total)])}${tr(["عدد البنود",snap.count])}${tr(["نصيب الفرد تقريبًا",money(active().length?snap.total/active().length:0)])}</tbody></table>
   <h2>حسب الفئة</h2><table><thead><tr><th>الفئة</th><th>المبلغ</th></tr></thead><tbody>${Object.entries(snap.byCat).sort((a,b)=>b[1]-a[1]).map(([c,v])=>tr([esc(c),money(v)])).join("")}</tbody></table>
   <h2>كل ساكن في الشهر</h2><table><thead><tr><th>الاسم</th><th>دفع</th><th>نصيبه</th><th>الصافي</th></tr></thead><tbody>${Object.values(snap.balances).map(v=>tr([esc(v.name),money(v.paid),money(v.share),money(v.net)])).join("")}</tbody></table>
   <h2>التسويات المطلوبة (الرصيد الكلي)</h2>${snap.plan.length?`<table><tbody>${snap.plan.map(p=>tr([`${esc(mName(p.from))} يدفع لـ ${esc(mName(p.to))}`,money(p.amount)])).join("")}</tbody></table>`:"<p>الحسابات متصفّية.</p>"}
   <h2>المصاريف</h2><table><thead><tr><th>التاريخ</th><th>البند</th><th>الفئة</th><th>دفعه</th><th>المبلغ</th></tr></thead><tbody>${list.map(e=>tr([esc(e.date),esc(e.title),esc(e.category||""),esc(mName(e.paidBy)),money(e.amount)])).join("")}</tbody></table>
   ${pays.length?`<h2>الدفعات</h2><table><thead><tr><th>التاريخ</th><th>من</th><th>إلى</th><th>المبلغ</th></tr></thead><tbody>${pays.map(p=>tr([esc(p.date),esc(mName(p.from)),esc(mName(p.to)),money(p.amount)])).join("")}</tbody></table>`:""}</div>`;
  setTimeout(()=>window.print(),150);
}
// ملحوظة: مش بنفضّي #printRoot بعد الطباعة — على الموبايل «afterprint» بيحصل قبل ما المعاينة تتعمل فالصفحة كانت بتطلع بيضا. هو مخفي على الشاشة أصلًا.
const COL_AR={import:"بيانات",expenses:"مصروف",payments:"دفعة",fund:"اشتراك صندوق",roster:"ساكن",users:"حساب",house:"إعدادات السكن",shopping:"مشتريات",chores:"مهمة",notes:"إعلان",polls:"تصويت",meters:"قراية عداد",items:"عهدة",contacts:"رقم",guests:"ضيف",loans:"سلفة",closings:"قفل شهر",prices:"سعر",jar:"حصالة",bookings:"حجز"};
const ACT_AR={create:"أضاف",update:"عدّل",delete:"حذف"};
const FIELD_AR={price:"السعر",shop:"المحل",unit:"الوحدة",jarCfg:"الحصالة",title:"البند",amount:"المبلغ",date:"التاريخ",category:"الفئة",paidBy:"دفعه",split:"التقسيم",note:"ملاحظة",from:"من",to:"إلى",status:"الحالة",method:"الطريقة",name:"الاسم",weight:"الوزن",active:"ساكن",role:"الدور",memberId:"مربوط بـ",deposit:"التأمين",item:"الحاجة",qty:"الكمية",bought:"اتشرى",text:"النص",pinned:"مثبّت",reading:"القراية",type:"النوع",hostId:"المستضيف",factor:"الحصة",lockedMonths:"الشهور المقفولة",recurring:"الفواتير الثابتة",categories:"أنواع المصاريف",budgets:"الميزانية",guestCats:"أنواع الضيوف",recSkip:"فواتير متشالة",meterPrices:"أسعار العدادات",fundCfg:"الصندوق",currency:"العملة",rulesText:"قوانين السكن",depositHolder:"ماسك التأمين",noGuests:"من غير ضيوف",room:"الأوضة",lastDone:"آخر مرة",closed:"مقفول"};
function fmtVal(k,v){ if(v==null||v==="") return "—"; if(["paidBy","from","to","memberId","hostId","addedBy","boughtBy"].includes(k)) return mName(v); if(k==="amount"||k==="deposit") return money(v);
  if(k==="split") return v.mode==="custom"?Object.entries(v.custom||{}).map(([a,b])=>`${mName(a)}: ${b}`).join("، "):(v.members||[]).map(mName).join("، ");
  if(k==="role") return C.ROLES[v]||v; if(k==="status") return v==="pending"?"مستنية تأكيد":"مؤكدة"; if(typeof v==="boolean") return v?"أيوه":"لأ"; if(Array.isArray(v)) return v.map(x=>x&&typeof x==="object"?(x.title||x.name||x.month||"بند"):x).join("، ")||"—"; if(typeof v==="object") return JSON.stringify(v).slice(0,80); return String(v); }
function auditView(head){ auditListen(); if(!S.loaded.audit) return head("سجل التعديلات","")+`<section class="card">${emptyBox("history","بيحمّل السجل…","")}</section>`;
  const who=uid=>{ const u=S.users[uid]; return u?(u.memberId?mName(u.memberId):(u.name||"مستخدم")):"حد خرج من السكن"; };
  const skip=new Set(["createdBy","createdAt","updatedAt","updatedBy","confirmedAt","confirmedBy","month","receiptId","order","log","votes","joinedAt","photo","email","boughtByUid","boughtAt","expenseId","joinCode"]);
  const gp=(o,k)=>k.split(".").reduce((x,p)=>x==null?undefined:x[p],o);
  const f=S.f.audit||""; const list=S.audit.filter(a=>!f||a.action===f);
  const ttl=a=>{ const o=a.after&&a.action!=="update"?a.after:(a.before||a.after||{}); return o.title||o.name||o.item||o.question||(o.text?String(o.text).slice(0,40):"")||(o.amount?money(o.amount):"")||(a.col==="closings"?monthName(a.refId):""); };
  const line=a=>{ let rows=[];
    if(a.action==="update") rows=Object.keys(a.after||{}).filter(k=>!skip.has(k.split(".")[0])).map(k=>{ const bv=gp(a.before||{},k), v=a.after[k]; if(JSON.stringify(bv)===JSON.stringify(v)) return ""; const label=k.startsWith("features.")?"ميزة «"+((C.FEATURES.find(x=>x[0]===k.slice(9))||[])[1]||k)+"»":k.startsWith("perms.")?"صلاحية «"+((C.PERMS.find(x=>x[0]===k.slice(6))||[])[2]||k)+"»":(FIELD_AR[k]||k); return `<div class="tiny">${esc(label)}: <s>${esc(fmtVal(k,bv))}</s> ← <b style="display:inline">${esc(fmtVal(k,v))}</b></div>`; }).filter(Boolean);
    else { const o=(a.action==="delete"?a.before:a.after)||{}; rows=["amount","date","paidBy","from","to","hostId"].filter(k=>o[k]!=null&&o[k]!=="").map(k=>`<div class="tiny">${esc(FIELD_AR[k]||k)}: ${esc(fmtVal(k,o[k]))}</div>`); }
    return `<div class="row-item" style="align-items:flex-start"><div class="ic-round ${a.action==="delete"?"neg":a.action==="create"?"pos":"acc"}">${icon(a.action==="delete"?"trash":a.action==="create"?"plus":"edit")}</div><div class="grow"><b>${esc(who(a.uid))} ${ACT_AR[a.action]||a.action} ${esc(COL_AR[a.col]||a.col)} ${esc(ttl(a))}</b>${rows.join("")}<div class="tiny">${esc(fmtDT(a.at))}</div></div>${a.action==="delete"&&a.before&&isAdmin()&&!["house","users","closings","import"].includes(a.col)&&!(S[a.col]||[]).some?.(x=>x.id===a.refId)?`<button class="btn sm" data-act="restore" data-id="${a.id}">رجّعه</button>`:""}</div>`; };
  return head("سجل التعديلات","كل إضافة وتعديل وحذف — ومحدش يقدر يمسحه",`<select id="fAudit" style="width:auto"><option value="">الكل</option><option value="create" ${f==="create"?"selected":""}>إضافة</option><option value="update" ${f==="update"?"selected":""}>تعديل</option><option value="delete" ${f==="delete"?"selected":""}>حذف</option></select>`)+
   `<section class="card">${list.length?`<div class="list">${list.slice(0,200).map(line).join("")}</div>`:emptyBox("history","مفيش تعديلات متسجّلة لسه","من دلوقتي أي إضافة أو تعديل أو حذف هيتسجّل هنا.")}</section>`;
}

/* ---------------- modals: data entry ---------------- */
/* ---------------- مصروف بالصوت ----------------
   زرار المايك جوه فورم «مصروف جديد» بس. بيسمع بالعربي (من المتصفح نفسه)، يطلّع المبلغ والنوع، ويملا الفورم — والحفظ بإيدك. */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const MIC_SVG = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
const AR_NUM = {"صفر":0,"واحد":1,"وحده":1,"واحدة":1,"اتنين":2,"اثنين":2,"إتنين":2,"تلاته":3,"تلاتة":3,"ثلاثة":3,"ثلاث":3,"تلات":3,"اربعه":4,"أربعة":4,"اربعة":4,"اربع":4,"أربع":4,"خمسه":5,"خمسة":5,"خمس":5,"سته":6,"ستة":6,"ست":6,"سبعه":7,"سبعة":7,"سبع":7,"تمانيه":8,"تمانية":8,"ثمانية":8,"تمن":8,"تسعه":9,"تسعة":9,"تسع":9,"عشره":10,"عشرة":10,"عشر":10,
 "حداشر":11,"اتناشر":12,"تلتاشر":13,"اربعتاشر":14,"خمستاشر":15,"ستاشر":16,"سبعتاشر":17,"تمنتاشر":18,"تسعتاشر":19,"عشرين":20,"تلاتين":30,"ثلاثين":30,"اربعين":40,"أربعين":40,"خمسين":50,"ستين":60,"سبعين":70,"تمانين":80,"ثمانين":80,"تسعين":90,
 "ميه":100,"مية":100,"مائة":100,"مئة":100,"مايه":100,"ميتين":200,"مئتين":200,"تلتميه":300,"تلتمية":300,"ثلاثمائة":300,"ربعميه":400,"ربعمية":400,"اربعمائة":400,"خمسميه":500,"خمسمية":500,"خمسمائة":500,"ستميه":600,"ستمية":600,"سبعميه":700,"سبعمية":700,"تمنميه":800,"تمنمية":800,"تسعميه":900,"تسعمية":900,"نص":0.5};
function parseVoice(txt){
  let t=" "+String(txt||"").replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[٫,]/g,".").replace(/جنيه|جنية|ج\.م|pounds?|egp/gi," ")+" ";
  let amount=null; const dm=t.match(/\d+(?:\.\d+)?/);
  if(dm){ amount=+dm[0]; t=t.replace(dm[0]," "); }
  else{ let tot=0,cur=0,used=[]; for(const w0 of t.split(/\s+/)){ const w=w0.replace(/^و(?=\S)/,"").replace(/^ب(?=(?:ال|أل|ألف|الف|مي|خمس|تل|ربع|ست|سبع|تمن|تسع))/,""); if(w==="الف"||w==="ألف"||w==="آلاف"||w==="الاف"){ tot+=(cur||1)*1000; cur=0; used.push(w0); continue; } if(w==="الفين"||w==="ألفين"){ tot+=2000; used.push(w0); continue; } if(AR_NUM[w]!=null){ cur+=AR_NUM[w]; used.push(w0); } }
    const v=tot+cur; if(v>0){ amount=v; used.forEach(u=>{ t=t.replace(" "+u+" "," "); }); } }
  const KW={"سوبر":"سوبرماركت","بقال":"سوبرماركت","خضار":"سوبرماركت","فاكه":"سوبرماركت","اوبر":"أوبر","أوبر":"أوبر","كريم":"أوبر","تاكس":"مواصلات","مواصل":"مواصلات","ميكروباص":"مواصلات","مترو":"مواصلات","غدا":"غداء","غداء":"غداء","أكل":"غداء","اكل":"غداء","فطار":"غداء","عشا":"غداء","كهربا":"فواتير","مياه":"فواتير","مية الشقة":"فواتير","نت":"فواتير","انترنت":"فواتير","غاز":"فواتير","فاتور":"فواتير","ايجار":"الإيجار","إيجار":"الإيجار","بواب":"خدمات العمارة","اسانسير":"خدمات العمارة","عماره":"خدمات العمارة","عمارة":"خدمات العمارة"};
  const cs=cats(); let category=cs.find(c=>t.includes(c))||null;
  if(!category) for(const [k,c] of Object.entries(KW)) if(t.includes(k)&&cs.includes(c)){ category=c; break; }
  const title=t.replace(/\s+و?\s*$/,"").replace(/^\s*(دفعت|اشتريت|جبت|مصروف)\s+/,"").replace(/\s+/g," ").trim();
  return {amount,category,title:title||category||""};
}
// أسامي الناس في الكلام: الاسم الكامل، أو كلمة من الاسم مش متكررة عند حد تاني (محفوظ، علاء، الجوهري…). «كله/الكل» = الكل، «ماعدا/غير فلان» = الكل إلا هو، «انا/ليا» = أنا
// اسم قصير: الاسم الأول، ولو حد تاني ليه نفس الاسم الأول نكتب الاسم كامل (عبدالرحمن محفوظ / عبدالرحمن فكري)
const shortName=id=>{ const n=mName(id)||"", f=n.split(" ")[0]; return S.roster.filter(m=>m.active!==false&&(m.name||"").split(" ")[0]===f).length>1?n:f; };
const nv=s=>String(s||"").replace(/[أإآ]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي").replace(/[ًٌٍَُِّْـ]/g,"").trim();
function voicePeople(txt){
  const ros=active(), orig=String(txt||"").replace(/[،,.]/g," ").split(/\s+/).filter(Boolean), words=orig.map(nv);
  // صيغ الكلمة من غير البادئات: ولعلاء ← علاء · للجوهري ← الجوهري/جوهري
  const forms=w=>{ const o=new Set([w]); let x=w; for(let k=0;k<3;k++){ x=x.replace(/^(و|ف|ب|ك)(?=\S{2,})/,""); o.add(x); if(/^لل/.test(x)){ o.add("ال"+x.slice(2)); o.add(x.slice(2)); } x=x.replace(/^ل(?=\S{2,})/,""); o.add(x); } [...o].forEach(f=>o.add(f.replace(/^ال(?=\S{2,})/,""))); return o; };
  const tok=m=>nv(m.name).split(/\s+/).filter(Boolean), base=t=>t.replace(/^ال(?=\S{2,})/,"");
  const cnt={}; ros.forEach(m=>new Set(tok(m).map(base)).forEach(w=>cnt[w]=(cnt[w]||0)+1));
  const WF=words.map(forms);
  // بيرجّع أماكن الكلمات اللي اتعرف منها الشخص (الاسم الكامل ورا بعض، أو كلمة مميزة)
  const find=(m,from,to)=>{ const tk=tok(m).map(base); for(let k=from;k<to;k++){ if(tk.length>1&&k+1<to&&WF[k].has(tk[0])&&WF[k+1].has(tk[1])) return [k,k+1]; }
    for(let k=from;k<to;k++) for(const t of tk) if(cnt[t]===1&&t.length>1&&WF[k].has(t)) return [k]; return null; };
  const used=new Set(), mark=a=>a&&a.forEach(k=>used.add(k));
  let payer=null, payIdx=words.findIndex(w=>/^(دفع|دفعها|دافع|الدافع)$/.test(w));
  if(payIdx>=0){ for(const m of ros){ const f=find(m,payIdx+1,Math.min(words.length,payIdx+3)); if(f){ payer=m.id; mark(f); used.add(payIdx); break; } } }
  const ALL=/^(كله|كلها|الكل|كلنا|للكل|عالكل|الجميع)$/, EXC=/^(ماعدا|عدا|غير|الا|من)$/;
  let ids=null; const exIdx=words.findIndex((w,k)=>EXC.test(w)&&!(w==="من"&&words[k+1]!=="غير"));
  if(exIdx>=0){ const st=words[exIdx]==="من"?exIdx+2:exIdx+1; const out=ros.filter(m=>{ const f=find(m,st,words.length); if(f){ mark(f); return true; } return false; }).map(m=>m.id);
    if(out.length){ ids=ros.map(m=>m.id).filter(id=>!out.includes(id)); used.add(exIdx); if(words[exIdx]==="من") used.add(exIdx+1); } }
  const allIdx=words.findIndex(w=>ALL.test(w)); if(!ids&&allIdx>=0){ ids=ros.map(m=>m.id); used.add(allIdx); }
  if(!ids){ const f=[]; ros.forEach(m=>{ if(m.id===payer) { const again=find(m,0,payIdx>=0?payIdx:words.length); if(again){ mark(again); f.push(m.id); } return; } const r=find(m,0,words.length); if(r){ mark(r); f.push(m.id); } });
    const me=myMember(); words.forEach((w,k)=>{ if([...WF[k]].some(x=>/^(انا|ليا|لي|معايا|ليه)$/.test(x))&&me){ if(!f.includes(me)) f.push(me); used.add(k); } });
    if(f.length) ids=f; }
  words.forEach((w,k)=>{ if(/^(علي|على|عليا|ل)$/.test(w)) used.add(k); });
  return {ids,payer,clean:orig.filter((_,k)=>!used.has(k)).join(" ")};
}
function voiceExp(btn){
  if(!SR) return toast("المتصفح ده مش بيدعم الكلام — جرّب Chrome");
  if(S.rec){ try{ S.rec.stop(); }catch(_){} return; }
  const rec=new SR(); S.rec=rec; rec.lang="ar-EG"; rec.interimResults=false; rec.maxAlternatives=1;
  btn.classList.add("rec-on"); btn.setAttribute("aria-pressed","true"); toast("🎤 اتكلّم… مثلًا: سوبرماركت 150 على الكل، أو أوبر 60 لمحفوظ وعلاء");
  rec.onresult=e=>{ const txt=e.results[0][0].transcript, r=parseVoice(txt), q=id=>document.getElementById(id), vp=voicePeople(txt);
    if(r.title){ const cl=voicePeople(r.title).clean.trim(); r.title=cl||r.category||r.title; }
    let who="";
    if(S.voiceSplit&&vp.ids){ S.voiceSplit.members(vp.ids); who=vp.ids.length===active().length?"على الكل":"على "+vp.ids.map(shortName).join(" و"); }
    if(S.voiceSplit&&vp.payer&&S.voiceSplit.payer(vp.payer)) who+=(who?" · ":"")+"دفع "+shortName(vp.payer);
    if(q("eTitle")&&r.title) q("eTitle").value=r.title;
    if(q("eAmt")&&r.amount!=null) q("eAmt").value=r.amount;
    if(q("eCat")&&r.category){ q("eCat").value=r.category; q("eCat").dispatchEvent(new Event("change",{bubbles:true})); }
    q("eAmt")?.dispatchEvent(new Event("input",{bubbles:true}));
    toast(`سمعت: «${txt}»${who?" — "+who:""}${r.amount!=null?" — راجع واحفظ":" — اكتب المبلغ"}`); };
  rec.onerror=e=>toast(e.error==="not-allowed"?"اسمح للموقع يستخدم المايك":e.error==="no-speech"?"ماسمعتش حاجة — جرّب تاني":"المايك وقف — جرّب تاني");
  rec.onend=()=>{ S.rec=null; btn.classList.remove("rec-on"); btn.setAttribute("aria-pressed","false"); };
  try{ rec.start(); }catch(_){ S.rec=null; btn.classList.remove("rec-on"); }
}
document.addEventListener("change",e=>{ const c=e.target.closest("[data-np]"); if(!c||!S.user) return;
  updateDoc(H("users",S.user.uid),{["notifPrefs."+c.dataset.np]:c.checked}).then(()=>toast(c.checked?"هيوصلك":"مش هيوصلك تاني")).catch(()=>{ c.checked=!c.checked; toast("ما اتحفظش — جرّب تاني"); }); });
document.addEventListener("click",e=>{ const p=e.target.closest('[data-act="stmtPdf"]'); if(p){ e.preventDefault(); stmtPdf(p.dataset.id); } });
document.addEventListener("click",e=>{ const b=e.target.closest("#eMic"); if(b){ e.preventDefault(); voiceExp(b); } });
function expModal(e,preset){
  const isNew=!e; const mine=myMember();
  e=e||{date:today(),category:"أكل وبقالة",paidBy:isAdmin()?(mine||active()[0]?.id):mine,split:{mode:"equal",members:active().map(m=>m.id)},...(preset||{})};
  const sp=JSON.parse(JSON.stringify(e.split||{mode:"equal",members:[]})); let receipt=null, receiptId=e.receiptId||null;
  // مصروف «بنود»: كل بند ليه ناسه، ونصيب كل واحد = مجموع أنصبته في البنود. بيتحفظ كـ custom عشان الحساب ما يتغيرش، والبنود معاه للتعديل
  if(sp.kind==="items"&&Array.isArray(sp.lines)) sp.mode="items";
  let payers=(isAdmin()||PM("expOthers"))?S.roster.filter(m=>m.active!==false||m.id===e.paidBy):S.roster.filter(m=>m.id===mine);
  const payerOpts=payers.map(m=>`<option value="${m.id}" ${m.id===e.paidBy?"selected":""}>${esc(m.name)}</option>`).join("")+(F("fund")&&isAdmin()?`<option value="${FUND}" ${e.paidBy===FUND?"selected":""}>الصندوق المشترك</option>`:"");
  const pool=S.roster.filter(m=>m.active!==false||(sp.members||[]).includes(m.id)||(sp.custom||{})[m.id]);
  modal(`<h3>${isNew?"مصروف جديد":"تعديل مصروف"}<span style="display:inline-flex;gap:4px">${isNew&&SR?`<button class="btn icon ghost" type="button" id="eMic" aria-label="سجّل بالصوت" title="سجّل بالصوت">${MIC_SVG}</button>`:""}<button class="btn icon ghost" data-close>${icon("x")}</button></span></h3><div class="form">
   <label class="f full">البند<input id="eTitle" value="${esc(e.title||"")}" placeholder="مثلًا: فاتورة كهرباء" maxlength="80"></label>
   <label class="f">المبلغ (${esc(cur())})<input id="eAmt" type="number" inputmode="decimal" min="0" step="0.01" value="${e.amount??""}"></label>
   <label class="f">التاريخ<input id="eDate" type="date" value="${esc(e.date)}"></label>
   <label class="f">الفئة<select id="eCat">${cats().map(c=>`<option ${c===e.category?"selected":""}>${c}</option>`).join("")}</select></label>
   <label class="f">مين دفع<select id="ePaid">${payerOpts}</select></label>
   <div class="full"><div class="seg" id="eMode">${[["equal","بالتساوي"],["weight","بالأوزان"],["custom","مبالغ مخصّصة"],["items","بنود"]].map(([k,l])=>`<button type="button" data-mode="${k}" aria-pressed="${(sp.mode||"equal")===k}">${l}</button>`).join("")}</div></div>
   <div class="full"><div class="actions" style="margin-bottom:8px"><button class="btn sm" type="button" id="eAll">الكل</button><button class="btn sm" type="button" id="eNone">ولا حد</button></div><div class="checks" id="eMembers"></div><div class="tiny" id="eHint" style="margin-top:6px"></div></div>
   ${F("guests")?`<label class="full" style="display:flex;gap:8px;align-items:center;font-size:.85rem;color:var(--muted)"><input type="checkbox" id="eNoG" ${e.noGuests?"checked":""}> ما تحسبش الضيوف في المصروف ده</label>`:""}
   <label class="f full">ملاحظة<textarea id="eNote" rows="2" maxlength="200">${esc(e.note||"")}</textarea></label>
   ${F("receipts")?`<div class="full" id="eRcpt"></div>`:""}</div>
   <div class="mfoot"><button class="btn primary" id="eSave">${isNew?"إضافة":"حفظ"}</button><button class="btn" data-close>إلغاء</button></div>`,ov=>{
    sp.mode=sp.mode||"equal";
    const box=ov.querySelector("#eMembers"), hint=ov.querySelector("#eHint"), rc=ov.querySelector("#eRcpt");
    const drawR=()=>{ if(!rc) return; rc.innerHTML=(receipt||receiptId?`<div class="actions" style="margin-bottom:8px">${receipt?`<img class="thumb" alt="" src="${receipt}">`:`<span class="chip acc">${icon("image")} فيه إيصال</span>`}<button class="btn sm" type="button" id="rRm">شيل</button></div>`:"")+`<label class="f">صورة الإيصال (اختياري)<input type="file" id="rFile" accept="image/*"></label>`;
      const rm=rc.querySelector("#rRm"); rm&&(rm.onclick=()=>{ receipt=null; receiptId=null; drawR(); });
      rc.querySelector("#rFile").onchange=async ev2=>{ const fl=ev2.target.files[0]; if(!fl) return; toast("بنجهّز الصورة…"); const d=await C.compressImage(fl).catch(()=>null); if(!d) return toast("الصورة كبيرة أوي"); receipt=d; receiptId=null; drawR(); }; };
    drawR();
    const actR=()=>S.roster.filter(m=>m.active!==false);
    const lineShares=()=>{ const o={}; (sp.lines||[]).forEach(l=>{ const ms=(l.members||[]).filter(Boolean), a=+l.amount||0; if(!ms.length||!a) return; ms.forEach(id=>o[id]=(o[id]||0)+a/ms.length); }); return o; };
    const linesTotal=()=>r2((sp.lines||[]).reduce((a,l)=>a+(+l.amount||0),0));
    const drawLines=()=>{ sp.lines=sp.lines&&sp.lines.length?sp.lines:[{name:"",amount:"",members:actR().map(m=>m.id)}];
      box.innerHTML=`<div class="lines">${sp.lines.map((l,k)=>`<div class="line" data-k="${k}"><div class="line-top"><input data-ln="name" placeholder="البند (مثلًا: جبنة)" value="${esc(l.name||"")}" maxlength="60"><input data-ln="amount" type="number" inputmode="decimal" min="0" step="0.01" placeholder="المبلغ" value="${l.amount??""}"><button type="button" class="btn sm icon ghost" data-lrm="${k}" aria-label="شيل البند">${icon("x")}</button></div>
        <div class="line-who">${actR().map(m=>`<label class="mini-chk"><input type="checkbox" data-lm="${m.id}" ${(l.members||[]).includes(m.id)?"checked":""}> ${esc(shortName(m.id))}</label>`).join("")}<button type="button" class="btn sm ghost" data-lall="${k}">الكل</button></div></div>`).join("")}</div>
        <button type="button" class="btn sm" id="lAdd" style="margin-top:8px">${icon("plus")} بند</button>`;
      ov.querySelector("#eAmt").value=linesTotal()||""; ov.querySelector("#eAmt").readOnly=true; calc(); };
    const draw=()=>{ ov.querySelectorAll("#eMode button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.mode===sp.mode));
      ov.querySelector("#eAmt").readOnly=false; ov.querySelector("#eAll").parentElement.hidden=sp.mode==="items";
      if(sp.mode==="items") return drawLines();
      box.innerHTML=pool.map(m=>sp.mode==="custom"?`<label>${esc(m.name)} <input type="number" step="0.01" min="0" data-cm="${m.id}" value="${(sp.custom||{})[m.id]??""}"></label>`
        :`<label><input type="checkbox" data-sm="${m.id}" ${(sp.members||[]).includes(m.id)?"checked":""}> ${esc(m.name)}${sp.mode==="weight"?` <span class="tiny">×${+m.weight||1}</span>`:""}</label>`).join(""); calc(); };
    const calc=()=>{ const amt=+ov.querySelector("#eAmt").value||0;
      if(sp.mode==="items"){ const o=lineShares(), bad=(sp.lines||[]).filter(l=>+l.amount&&!(l.members||[]).length).length;
        hint.innerHTML=(Object.keys(o).length?Object.entries(o).map(([id,v])=>`${esc(mName(id))}: ${money(v)}`).join(" · "):"اكتب البنود ومين ليه كل بند")+(bad?` <span class="neg">— فيه بند مالوش حد</span>`:""); return; }
      if(sp.mode==="custom"){ const s=Object.values(sp.custom||{}).reduce((a,b)=>a+(+b||0),0), d=r2(amt-s); hint.innerHTML=d===0?`<span class="pos">مضبوط</span>`:`<span class="neg">${d>0?"فاضل":"زيادة"} ${money(Math.abs(d))}</span>`; }
      else { const ex={amount:amt,split:sp,date:ov.querySelector("#eDate").value,category:ov.querySelector("#eCat").value,noGuests:!!ov.querySelector("#eNoG")?.checked}; const s=C.shares(ex,S.roster); const gx=C.guestExtra(ex); const gt=Object.keys(gx).filter(id=>(sp.members||[]).includes(id)).map(mName).join("، ");
        hint.textContent=(sp.members||[]).length?sp.members.map(id=>`${mName(id)}: ${money(s[id])}`).join(" · ")+(gt?` — شامل ضيوف عند ${gt}`:""):"اختار عضو واحد على الأقل"; } };
    ov.querySelector("#eMode").onclick=ev2=>{ const b=ev2.target.closest("[data-mode]"); if(!b) return; const was=sp.mode; sp.mode=b.dataset.mode; if(sp.mode!=="custom"&&sp.mode!=="items"&&!(sp.members||[]).length) sp.members=active().map(m=>m.id);
      if(sp.mode==="items"&&!(sp.lines||[]).length){ const a=+ov.querySelector("#eAmt").value||0; sp.lines=[{name:ov.querySelector("#eTitle").value.trim(),amount:a||"",members:(was==="equal"||was==="weight")&&(sp.members||[]).length?[...sp.members]:actR().map(m=>m.id)}]; } draw(); };
    // للمايك: يحدد الناس (الكل / أسامي) والدافع من غير ما يقفل الفورم
    S.voiceSplit={ members:ids=>{ if(sp.mode==="items"){ const l=sp.lines[sp.lines.length-1]; if(l) l.members=ids; } else { if(sp.mode==="custom") sp.mode="equal"; sp.members=ids; } draw(); }, payer:id=>{ const el=ov.querySelector("#ePaid"); if([...el.options].some(o=>o.value===id)){ el.value=id; return true; } return false; } };
    ov.querySelector("#eAll").onclick=()=>{ sp.members=active().map(m=>m.id); draw(); };
    ov.querySelector("#eNone").onclick=()=>{ sp.members=[]; sp.custom={}; draw(); };
    box.addEventListener("click",ev2=>{ if(sp.mode!=="items") return; const rm=ev2.target.closest("[data-lrm]"), al=ev2.target.closest("[data-lall]");
      if(ev2.target.closest("#lAdd")){ sp.lines.push({name:"",amount:"",members:actR().map(m=>m.id)}); drawLines(); box.querySelector(`.line[data-k="${sp.lines.length-1}"] [data-ln="name"]`)?.focus(); }
      else if(rm){ sp.lines.splice(+rm.dataset.lrm,1); drawLines(); }
      else if(al){ const l=sp.lines[+al.dataset.lall]; l.members=(l.members||[]).length===actR().length?[]:actR().map(m=>m.id); drawLines(); } });
    box.addEventListener("input",ev2=>{ if(sp.mode==="items"){ const row=ev2.target.closest(".line"); if(!row) return; const l=sp.lines[+row.dataset.k];
        if(ev2.target.dataset.ln==="name") l.name=ev2.target.value; else if(ev2.target.dataset.ln==="amount"){ l.amount=ev2.target.value; ov.querySelector("#eAmt").value=linesTotal()||""; }
        else if(ev2.target.dataset.lm) l.members=[...row.querySelectorAll("[data-lm]:checked")].map(i=>i.dataset.lm);
        return calc(); }
      if(sp.mode==="custom"){ sp.custom={}; box.querySelectorAll("[data-cm]").forEach(i=>{ if(+i.value) sp.custom[i.dataset.cm]=+i.value; }); } else sp.members=[...box.querySelectorAll("[data-sm]:checked")].map(i=>i.dataset.sm); calc(); });
    ov.querySelector("#eAmt").oninput=calc; ["#eDate","#eCat","#eNoG"].forEach(q=>{ const el=ov.querySelector(q); el&&el.addEventListener("change",calc); }); draw();
    ov.querySelector("#eSave").onclick=async()=>{
      const title=ov.querySelector("#eTitle").value.trim(), amount=r2(ov.querySelector("#eAmt").value), date=ov.querySelector("#eDate").value;
      if(!title) return toast("اكتب اسم البند"); if(!(amount>0)) return toast("المبلغ لازم يكون أكبر من صفر"); if(!date) return toast("اختار التاريخ");
      if(locked(date)&&!isAdmin()) return toast("الشهر ده مقفول");
      const split={mode:sp.mode};
      if(sp.mode==="items"){ const lines=(sp.lines||[]).map(l=>({name:String(l.name||"").trim().slice(0,60),amount:r2(l.amount),members:(l.members||[]).filter(Boolean)})).filter(l=>l.amount>0);
        if(!lines.length) return toast("اكتب بند واحد على الأقل بمبلغه"); if(lines.some(l=>!l.members.length)) return toast("كل بند لازم يكون ليه حد");
        if(Math.abs(lines.reduce((a,l)=>a+l.amount,0)-amount)>.01) return toast("مجموع البنود لازم يساوي الإجمالي");
        // التقريب: الفرق (قروش) بيتحط على أول واحد عشان المجموع يطلع مظبوط بالظبط
        const o={}; lines.forEach(l=>l.members.forEach(id=>o[id]=(o[id]||0)+l.amount/l.members.length)); const cu={}; Object.entries(o).forEach(([k,v])=>cu[k]=r2(v));
        const diff=r2(amount-Object.values(cu).reduce((a,b)=>a+b,0)); if(diff){ const k0=Object.keys(cu)[0]; cu[k0]=r2(cu[k0]+diff); }
        split.mode="custom"; split.kind="items"; split.custom=cu; split.lines=lines; }
      else if(sp.mode==="custom"){ split.custom={}; Object.entries(sp.custom||{}).forEach(([k,v])=>{ if(+v) split.custom[k]=r2(v); }); if(Math.abs(Object.values(split.custom).reduce((a,b)=>a+b,0)-amount)>.01) return toast("مجموع المبالغ لازم يساوي الإجمالي"); }
      else { split.members=sp.members||[]; if(!split.members.length) return toast("اختار عضو واحد على الأقل"); }
      const btn=ov.querySelector("#eSave"); btn.disabled=true;
      try{
        if(receipt){ const r=await addDoc(HC("receipts"),{data:receipt,createdBy:S.user.uid,createdAt:iso()}); receiptId=r.id; }
        const d={title,amount,date,month:monthOf(date),category:ov.querySelector("#eCat").value,paidBy:ov.querySelector("#ePaid").value,split,note:ov.querySelector("#eNote").value.trim(),receiptId:receiptId||null,noGuests:!!ov.querySelector("#eNoG")?.checked};
        if(isNew){ const ref=await addDoc(HC("expenses"),{...d,recurring:!!e.recurring,createdBy:S.user.uid,createdAt:iso()});
          if(preset?._shopId) await updateDoc(H("shopping",preset._shopId),{bought:true,boughtBy:d.paidBy,boughtByUid:S.user.uid,boughtAt:iso(),expenseId:ref.id});
          if(preset?._meterId) await updateDoc(H("meters",preset._meterId),{expenseId:ref.id});
          toast("اتسجّل المصروف"); setTimeout(()=>Dog.onExpense(d,dogStats()),400); }
        else { await updateDoc(H("expenses",e.id),{...d,updatedAt:iso(),updatedBy:S.user.uid}); toast("اتحفظ"); }
        closeModal(); S.voiceSplit=null;
      }catch(err){ btn.disabled=false; fail(err); } };
  });
}
function payModal(p,preset){
  const isNew=!p, mine=myMember();
  p=p||{date:today(),from:preset?.from||(isAdmin()?active()[0]?.id:mine),to:preset?.to||"",amount:preset?.amount||"",method:"إنستاباي"};
  const opts=sel=>S.roster.map(m=>`<option value="${m.id}" ${m.id===sel?"selected":""}>${esc(m.name)}</option>`).join("");
  modal(`<h3>${isNew?"تسجيل دفعة":"تعديل دفعة"}<button class="btn icon ghost" data-close>${icon("x")}</button></h3><div class="form">
   <label class="f">من (الدافع)<select id="pFrom">${opts(p.from)}</select></label><label class="f">إلى (المستلم)<select id="pTo">${opts(p.to)}</select></label>
   <label class="f">المبلغ<input id="pAmt" type="number" min="0" step="0.01" value="${p.amount}"></label><label class="f">التاريخ<input id="pDate" type="date" value="${esc(p.date)}"></label>
   <label class="f">الطريقة<select id="pMethod">${["إنستاباي","محفظة","كاش","تحويل بنكي"].map(x=>`<option ${x===p.method?"selected":""}>${x}</option>`).join("")}</select></label>
   <label class="f">ملاحظة / رقم العملية<input id="pNote" value="${esc(p.note||"")}" maxlength="120"></label></div><div id="pInfo" style="margin-top:12px"></div>
   <div class="mfoot"><button class="btn primary" id="pSave">${isNew?"تسجيل":"حفظ"}</button><button class="btn" data-close>إلغاء</button></div>`,ov=>{
    const info=()=>{ const to=ov.querySelector("#pTo").value, pi=payInfo(to), el=ov.querySelector("#pInfo"); if(!F("instapay")) return;
      el.innerHTML=(pi.instapay||pi.ipa||pi.wallet)?`<div class="payinfo"><b>ادفع لـ ${esc(mName(to))}</b>${pi.instapay?`<div class="line"><a class="btn sm insta" href="${esc(pi.instapay)}" target="_blank" rel="noopener noreferrer">${icon("wallet")} افتح إنستاباي</a></div>`:""}${pi.ipa?`<div class="line">IPA <code>${esc(pi.ipa)}</code><button class="btn sm" data-copy="${esc(pi.ipa)}">نسخ</button></div>`:""}${pi.wallet?`<div class="line">محفظة <code>${esc(pi.wallet)}</code><button class="btn sm" data-copy="${esc(pi.wallet)}">نسخ</button></div>`:""}</div>`:""; };
    ov.querySelector("#pTo").onchange=info; info();
    ov.querySelector("#pSave").onclick=async()=>{
      const d={from:ov.querySelector("#pFrom").value,to:ov.querySelector("#pTo").value,amount:r2(ov.querySelector("#pAmt").value),date:ov.querySelector("#pDate").value,method:ov.querySelector("#pMethod").value,note:ov.querySelector("#pNote").value.trim()};
      d.month=monthOf(d.date);
      if(d.from===d.to) return toast("الدافع والمستلم لازم يختلفوا"); if(!(d.amount>0)) return toast("اكتب المبلغ"); if(!d.date) return toast("اختار التاريخ");
      if(!isAdmin()&&d.from!==mine&&d.to!==mine) return toast("لازم تكون الدافع أو المستلم"); if(!isAdmin()&&locked(d.date)) return toast("الشهر ده مقفول");
      const ok=isAdmin()||d.to===mine||!PM("payConfirm"); const btn=ov.querySelector("#pSave"); btn.disabled=true;
      try{ if(isNew) await addDoc(HC("payments"),{...d,status:ok?"confirmed":"pending",...(ok?{confirmedAt:iso(),confirmedBy:S.user.uid}:{}),createdBy:S.user.uid,createdAt:iso()});
        else await updateDoc(H("payments",p.id),{...d,updatedAt:iso(),updatedBy:S.user.uid});
        toast(isNew&&!ok?`اتسجّلت — مستنية ${mName(d.to)} يأكد`:"اتسجّلت"); closeModal(); }catch(err){ btn.disabled=false; fail(err); } };
  });
}
function memModal(m){
  const isNew=!m; m=m||{weight:1,active:true};
  modal(`<h3>${isNew?"عضو جديد":"تعديل عضو"}<button class="btn icon ghost" data-close>${icon("x")}</button></h3><div class="form">
   <label class="f full">الاسم<input id="mName" value="${esc(m.name||"")}" maxlength="40"></label>
   <label class="f">الأوضة<input id="mRoom" value="${esc(m.room||"")}" maxlength="40"></label><label class="f">الوزن في التقسيم<input id="mW" type="number" min="0.1" step="0.1" value="${+m.weight||1}"></label>
   <label class="f">تاريخ السكن<input id="mJoined" type="date" value="${esc(m.joined||"")}"></label><label class="f">التأمين المدفوع<input id="mDep" type="number" min="0" value="${m.deposit||""}"></label>
   <label class="f full">لينك إنستاباي<input id="mInsta" dir="ltr" value="${esc(m.instapay||"")}" placeholder="https://ipn.eg/S/..." maxlength="300"></label>
   <label class="f">عنوان إنستاباي<input id="mIpa" dir="ltr" value="${esc(m.ipa||"")}" maxlength="60"></label><label class="f">محفظة<input id="mWallet" dir="ltr" value="${esc(m.wallet||"")}" maxlength="20"></label>
   <label class="f">واتساب<input id="mPhone" dir="ltr" value="${esc(m.phone||"")}" maxlength="20"></label>
   ${isNew?"":`<label class="f full" style="flex-direction:row;display:flex;gap:8px;align-items:center"><input type="checkbox" id="mAct" ${m.active!==false?"checked":""}> لسه ساكن</label>`}</div>
   <p class="tiny">لو العضو حط بيانات الدفع بنفسه، بياناته هي اللي بتظهر.</p>
   <div class="mfoot"><button class="btn primary" id="mSave">${isNew?"إضافة":"حفظ"}</button><button class="btn" data-close>إلغاء</button>${!isNew?`<button class="btn danger" id="mDel" style="margin-inline-start:auto">حذف</button>`:""}</div>`,ov=>{
    ov.querySelector("#mSave").onclick=async()=>{ const name=ov.querySelector("#mName").value.trim(); if(!name) return toast("اكتب الاسم");
      const ins=ov.querySelector("#mInsta").value.trim(); if(ins&&!safeUrl(ins)) return toast("لينك إنستاباي لازم يبدأ بـ https://");
      const d={name,room:ov.querySelector("#mRoom").value.trim(),weight:Math.max(.1,+ov.querySelector("#mW").value||1),joined:ov.querySelector("#mJoined").value,deposit:r2(ov.querySelector("#mDep").value),instapay:ins,ipa:ov.querySelector("#mIpa").value.trim(),wallet:ov.querySelector("#mWallet").value.trim(),phone:ov.querySelector("#mPhone").value.trim()};
      if(!isNew) d.active=ov.querySelector("#mAct").checked;
      try{ if(isNew) await addDoc(HC("roster"),{...d,active:true,order:S.roster.length,createdAt:iso()}); else await updateDoc(H("roster",m.id),d); toast("اتحفظ"); closeModal(); }catch(e){ fail(e); } };
    const del=ov.querySelector("#mDel"); del&&(del.onclick=()=>{ const used=S.expenses.some(e=>e.paidBy===m.id||(e.split?.members||[]).includes(m.id)||(e.split?.custom||{})[m.id])||S.payments.some(p=>p.from===m.id||p.to===m.id);
      if(used) return toast("العضو ليه حركات — شيل علامة «لسه ساكن» بدل الحذف");
      confirmBox(`حذف ${m.name}؟`,"احذف",async()=>{ try{ await deleteDoc(H("roster",m.id)); toast("اتحذف"); }catch(e){ fail(e); } }); });
  });
}
function simpleModal(title,fields,onSave){
  modal(`<h3>${title}<button class="btn icon ghost" data-close>${icon("x")}</button></h3><div class="form">${fields.map(f=>`<label class="f ${f.full?"full":""}">${f.label}${f.type==="select"?`<select id="sf_${f.id}">${f.options.map(([v,l])=>`<option value="${esc(v)}" ${v===f.value?"selected":""}>${esc(l)}</option>`).join("")}</select>`:f.type==="textarea"?`<textarea id="sf_${f.id}" rows="${f.rows||4}" maxlength="${f.max||2000}">${esc(f.value||"")}</textarea>`:`<input id="sf_${f.id}" type="${f.type||"text"}" value="${esc(f.value??"")}" ${f.attrs||""} ${f.dir?`dir="${f.dir}"`:""} placeholder="${esc(f.ph||"")}">`}</label>`).join("")}</div>
  <div class="mfoot"><button class="btn primary" id="sfSave">حفظ</button><button class="btn" data-close>إلغاء</button></div>`,ov=>{
    ov.querySelector("#sfSave").onclick=async()=>{ const v={}; fields.forEach(f=>v[f.id]=ov.querySelector("#sf_"+f.id).value.trim()); const btn=ov.querySelector("#sfSave"); btn.disabled=true;
      try{ const r=await onSave(v); if(r===false){ btn.disabled=false; return; } closeModal(); }catch(e){ btn.disabled=false; fail(e); } }; });
}
function choreModal(){
  modal(`<h3>مهمة بالدور<button class="btn icon ghost" data-close>${icon("x")}</button></h3><div class="form">
   <label class="f full">المهمة<input id="cT" placeholder="مثلًا: تنضيف الحمام" maxlength="60"></label><label class="f">كل كام يوم<input id="cE" type="number" min="1" max="60" value="7"></label><label class="f">تبدأ من<input id="cS" type="date" value="${today()}"></label>
   <div class="full"><div class="tiny" style="margin-bottom:6px">المشاركين بالترتيب</div><div class="checks">${active().map(m=>`<label><input type="checkbox" data-cm="${m.id}" checked> ${esc(m.name)}</label>`).join("")}</div></div></div>
   <div class="mfoot"><button class="btn primary" id="cSave">إضافة</button><button class="btn" data-close>إلغاء</button></div>`,ov=>{
    ov.querySelector("#cSave").onclick=async()=>{ const title=ov.querySelector("#cT").value.trim(), ids=[...ov.querySelectorAll("[data-cm]:checked")].map(i=>i.dataset.cm);
      if(!title) return toast("اكتب المهمة"); if(!ids.length) return toast("اختار مشارك");
      try{ await addDoc(HC("chores"),{title,members:ids,everyDays:Math.max(1,+ov.querySelector("#cE").value||7),start:ov.querySelector("#cS").value||today(),log:[],createdBy:S.user.uid,createdAt:iso()}); toast("اتضافت"); closeModal(); }catch(e){ fail(e); } }; });
}
function pollModal(){
  modal(`<h3>تصويت جديد<button class="btn icon ghost" data-close>${icon("x")}</button></h3><div class="form"><label class="f full">السؤال<input id="poQ" maxlength="120"></label>
   <label class="f full">الاختيارات (كل اختيار في سطر)<textarea id="poO" rows="4" placeholder="أيوه&#10;لأ&#10;مش فارقة"></textarea></label></div>
   <div class="mfoot"><button class="btn primary" id="poS">انشر</button><button class="btn" data-close>إلغاء</button></div>`,ov=>{
    ov.querySelector("#poS").onclick=async()=>{ const q=ov.querySelector("#poQ").value.trim(), o=ov.querySelector("#poO").value.split("\n").map(x=>x.trim()).filter(Boolean).slice(0,8);
      if(!q) return toast("اكتب السؤال"); if(o.length<2) return toast("محتاج اختيارين على الأقل");
      try{ await addDoc(HC("polls"),{question:q,options:o,votes:{},closed:false,createdBy:S.user.uid,createdAt:iso()}); toast("اتنشر"); closeModal(); }catch(e){ fail(e); } }; });
}
function stmtLines(mid){
  const lines=[];
  S.expenses.forEach(e=>{ const sh=C.shares(e,S.roster)[mid]||0, pd=e.paidBy===mid?+e.amount:0; if(sh||pd) lines.push([e.date,e.createdAt||"",e.title,pd,sh]); });
  S.payments.filter(C.confirmed).forEach(p=>{ if(p.from===mid) lines.push([p.date,p.createdAt||"",`دفعة لـ ${mName(p.to)}`,+p.amount,0]); if(p.to===mid) lines.push([p.date,p.createdAt||"",`استلم من ${mName(p.from)}`,0,+p.amount]); });
  if(F("fund")) S.fund.filter(C.confirmed).forEach(f=>{ if(f.memberId===mid) lines.push([f.date,f.createdAt||"","اشتراك الصندوق",+f.amount,0]); });
  lines.sort((a,b)=>(a[0]||"").localeCompare(b[0]||"")||a[1].localeCompare(b[1]));
  return lines;
}
function statementModal(mid){
  const lines=stmtLines(mid);
  let run=0; const rows=lines.map(l=>{ run=r2(run+l[3]-l[4]); return `<tr><td class="n">${esc(l[0])}</td><td>${esc(l[2])}</td><td class="n pos">${l[3]?money(l[3]):""}</td><td class="n neg">${l[4]?money(l[4]):""}</td><td class="n ${run>0.009?"pos":run<-0.009?"neg":""}">${money(run)}</td></tr>`; }).join("");
  modal(`<h3>كشف حساب — ${esc(mName(mid))}<button class="btn icon ghost" data-close>${icon("x")}</button></h3>${lines.length?`<div class="tablebox"><table><thead><tr><th class="n">التاريخ</th><th>البيان</th><th class="n">له</th><th class="n">عليه</th><th class="n">الرصيد</th></tr></thead><tbody>${rows}</tbody></table></div>
   <p style="margin:14px 0 0;font-weight:600">الرصيد النهائي: <span class="${run>0.009?"pos":run<-0.009?"neg":""}">${money(Math.abs(run))} ${run>0.009?"ليه":run<-0.009?"عليه":"متصفّي"}</span></p>`:emptyBox("receipt","مفيش حركات")}
   <div class="mfoot">${lines.length?`<button class="btn primary" data-act="stmtPdf" data-id="${mid}">${icon("download")} PDF</button>`:""}<button class="btn" data-close>إغلاق</button></div>`,null,true);
}
/* كشف حساب PDF: بنحط نسخة مرتبة للطباعة في الصفحة ونفتح نافذة الطباعة — منها «حفظ كـ PDF» أو مشاركة.
   بيشتغل على الأندرويد والآيفون والكمبيوتر من غير أي مكتبة. */
function stmtPdf(mid){
  const lines=stmtLines(mid); let run=0;
  const rows=lines.map(l=>{ run=r2(run+l[3]-l[4]); return `<tr><td>${esc(l[0])}</td><td class="t">${esc(l[2])}</td><td>${l[3]?money(l[3]):""}</td><td>${l[4]?money(l[4]):""}</td><td class="${run>0.009?"p":run<-0.009?"m":""}">${money(run)}</td></tr>`; }).join("");
  const plan=C.settlePlan(C.balances(data(),"")), owe=plan.filter(p=>p.from===mid), get=plan.filter(p=>p.to===mid);
  const ipay=id=>{ const i=payInfo(id); return i.ipa||i.wallet||i.phone||""; };
  const settle=owe.length?`<h3>المطلوب منه</h3><ul>${owe.map(p=>`<li>${money(p.amount)} لـ ${esc(mName(p.to))}${ipay(p.to)?` — إنستاباي/محفظة: <span dir="ltr">${esc(ipay(p.to))}</span>`:""}</li>`).join("")}</ul>`
    :get.length?`<h3>المطلوب له</h3><ul>${get.map(p=>`<li>${money(p.amount)} من ${esc(mName(p.from))}</li>`).join("")}</ul>`:"";
  const box=document.getElementById("printRoot");
  box.innerHTML=`<div class="stmt"><div class="pa-head"><div><h1>كشف حساب — ${esc(mName(mid))}</h1><div class="pa-sub">${esc(S.house?.name||"سكن")} · ${new Date().toLocaleDateString("ar-EG",{year:"numeric",month:"long",day:"numeric"})}</div></div><div class="pa-logo">🏠</div></div>
   <table><thead><tr><th>التاريخ</th><th class="t">البيان</th><th>له</th><th>عليه</th><th>الرصيد</th></tr></thead><tbody>${rows}</tbody></table>
   <div class="pa-total">الرصيد النهائي: <b class="${run>0.009?"p":run<-0.009?"m":""}">${money(Math.abs(run))} ${run>0.009?"ليه":run<-0.009?"عليه":"متصفّي"}</b></div>${settle}
   <div class="pa-foot">اتعمل من تطبيق «سكن» — ${esc(location.host+location.pathname)}</div></div>`;
  // على الموبايل window.print() مش بتستنى (المعاينة بتتعمل بعدها) — فمحتوى #printRoot بيفضل لحد الطباعة الجاية، وهو مخفي على الشاشة أصلًا
  const old=document.title; document.title=`كشف حساب ${mName(mid)} - ${today()}`;
  setTimeout(()=>{ window.print(); setTimeout(()=>{ document.title=old; },60e3); },120);
}
function moveOutModal(mid){
  const m=S.roster.find(x=>x.id===mid); const net=C.balances(data(),"")[mid]?.net||0; const dep=+m.deposit||0; const items=S.items.filter(i=>i.holder===mid);
  const final=r2(net+dep);
  modal(`<h3>تسوية خروج — ${esc(m.name)}<button class="btn icon ghost" data-close>${icon("x")}</button></h3>
   <div class="list"><div class="row-item"><div class="grow"><b>رصيده في الحسابات</b></div><span class="amt ${net>0?"pos":net<0?"neg":""}">${money(net)}</span></div>
   <div class="row-item"><div class="grow"><b>التأمين اللي دفعه</b><div class="tiny">مع ${esc(S.house.depositHolder?(S.house.depositHolder==="landlord"?"صاحب الشقة":mName(S.house.depositHolder)):"مش متحدد")}</div></div><span class="amt">${money(dep)}</span></div>
   <div class="row-item" style="border-color:var(--accent)"><div class="grow"><b>${final>=0?"يستلم عند الخروج":"عليه يدفع قبل الخروج"}</b><div class="tiny">الرصيد + التأمين</div></div><span class="amt ${final>=0?"pos":"neg"}">${money(Math.abs(final))}</span></div></div>
   ${items.length?`<div class="notice" style="margin-top:12px">لازم يسلّم العهد دي: ${items.map(i=>esc(i.name)).join("، ")}</div>`:""}
   <p class="tiny" style="margin-top:12px">بعد ما الفلوس تتسلّم سجّلها كدفعة، وبعدين علّمه إنه ساب السكن (حساباته القديمة بتفضل محفوظة).</p>
   <div class="mfoot"><button class="btn primary" id="moDone">${icon("door")} علّمه إنه ساب السكن</button><button class="btn" data-close>إلغاء</button></div>`,ov=>{
    ov.querySelector("#moDone").onclick=async()=>{ try{ await updateDoc(H("roster",mid),{active:false,leftAt:today()}); for(const it of items) await updateDoc(H("items",it.id),{holder:""}); toast("اتسجّل خروجه"); closeModal(); }catch(e){ fail(e); } }; });
}
function inviteModal(){
  const code=S.house.joinCode; const link=`${location.origin}${location.pathname}#join=${code}`;
  modal(`<h3>دعوة السكان<button class="btn icon ghost" data-close>${icon("x")}</button></h3>
   ${PM("autoJoin")?"":`<div class="notice" style="margin-bottom:12px">الانضمام بالكود مقفول من الصلاحيات — افتحه الأول.</div>`}
   <div class="code-box">${esc(code)}</div><p class="sub" style="text-align:center">أو ابعتلهم اللينك ده — بيدخلوا بحساب جوجل وينضموا على طول</p>
   <div class="payinfo"><code>${esc(link)}</code></div>
   ${secCfg().qrInvite?`<div class="qr-box" id="qrBox"><span class="tiny">بيجهّز الـ QR…</span></div><p class="tiny" style="text-align:center;margin:6px 0 0">خلّي الساكن الجديد يصوّر الكود بكاميرا موبايله — هيفتح الموقع وينضم على طول</p>`:""}
   <div class="mfoot"><button class="btn primary" data-copy="${esc(link)}" data-msg="اتنسخ اللينك">${icon("copy")} انسخ اللينك</button><a class="btn" href="https://wa.me/?text=${encodeURIComponent(`انضم لحسابات ${S.house.name} على سكن: ${link}`)}" target="_blank" rel="noopener noreferrer">${icon("wa")} ابعت واتساب</a><button class="btn" data-close>تمام</button></div>`,ov=>{ const box=ov.querySelector("#qrBox"); if(box) qrSvg(link).then(svg=>{ box.innerHTML=svg; }).catch(()=>{ box.innerHTML=`<span class="tiny">مقدرتش أحمّل الـ QR — اتأكد من النت</span>`; }); });
}
/* ---------------- مصروف سريع: مبلغ + فئة، أو رسالة كل سطر فيها مصروف ---------------- */
const fastPayer = () => myMember() || (isAdmin()?active()[0]?.id:null);
function fastCats(){ const cnt={}; S.expenses.filter(e=>e.createdBy===S.user.uid).forEach(e=>cnt[e.category]=(cnt[e.category]||0)+1);
  return [...cats()].sort((a,b)=>(cnt[b]||0)-(cnt[a]||0)); }
function fastLine(t){
  const r=C.parseQuick(t,S.roster,myMember()); const tk=C.norm(t).split(/\s+/).map(x=>x.replace(/ء$/,""));
  const direct=cats().find(c=>tk.includes(C.norm(c).replace(/ء$/,""))||tk.includes(C.norm(c).replace(/^ال/,"")));
  r.category=direct||mapCat(r.category); r.paidBy=r.paidBy||fastPayer();
  r.err=!(r.amount>0)?"مفيش مبلغ":(!isAdmin()&&r.paidBy!==myMember()&&!PM("expOthers"))?"مش مسموح تسجّل باسم غيرك":"";
  return r; }
function saveFast(list){
  const date=today();
  // من غير انتظار السيرفر: بيتسجّل محليًا فورًا ويتزامن لوحده حتى لو مفيش نت
  return Promise.all(list.map(r=>addDoc(HC("expenses"),{title:r.title,amount:r2(r.amount),date,month:monthOf(date),category:r.category,paidBy:r.paidBy,
    split:{mode:"equal",members:r.members?.length?r.members:active().map(m=>m.id)},note:"",receiptId:null,noGuests:false,recurring:false,createdBy:S.user.uid,createdAt:iso()}))).catch(fail); }
function fastExp(text){
  if(!canAddExp()) return toast(S.roster.length?"اختار اسمك الأول من «الأعضاء»":"المدير لازم يضيف السكان الأول");
  if(locked(today())&&!isAdmin()) return toast("الشهر ده مقفول");
  const cl=fastCats(); let cat=cl[0]||"أخرى";
  modal(`<h3>${icon("receipt")} مصروف سريع<button class="btn icon ghost" data-close>${icon("x")}</button></h3>
   <div class="seg" style="margin-bottom:12px"><button type="button" data-fm="amt">بالمبلغ</button><button type="button" data-fm="msg">برسالة</button></div>
   <div id="fAmtBox"><input id="fAmt" type="text" inputmode="decimal" placeholder="المبلغ" autocomplete="off" style="font-size:1.8rem;text-align:center;font-weight:700">
     <input id="fTitle" placeholder="على إيه؟ (اختياري)" maxlength="80" style="margin-top:8px">
     <div class="actions" id="fCats" style="margin-top:10px;flex-wrap:wrap"></div>
     <p class="tiny" style="margin:10px 0 0">النهارده · دفعها ${esc(mName(fastPayer()))} · متقسمة على الكل</p></div>
   <div id="fMsgBox" hidden><textarea id="fMsg" rows="5" placeholder="كل سطر مصروف، مثلًا:&#10;عيش 20&#10;فراخ 180&#10;أحمد دفع 300 نت على الكل"></textarea><div id="fPrev" class="list" style="margin-top:8px"></div></div>
   <div class="mfoot"><button class="btn primary" id="fSave">سجّل</button><button class="btn" id="fMore">تفاصيل أكتر</button><button class="btn ghost" id="fAll">${icon("plus")} إضافات تانية</button></div>`,ov=>{
    const $=q=>ov.querySelector(q); let mode=text?"msg":"amt", lines=[];
    const setMode=m=>{ mode=m; ov.querySelectorAll("[data-fm]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.fm===m)); $("#fAmtBox").hidden=m!=="amt"; $("#fMsgBox").hidden=m!=="msg"; $("#fMore").hidden=m!=="amt"; (m==="amt"?$("#fAmt"):$("#fMsg")).focus(); prev(); };
    const drawCats=()=>{ $("#fCats").innerHTML=cl.slice(0,8).map(c=>`<button type="button" class="btn sm ${c===cat?"primary":""}" data-fc="${esc(c)}">${esc(c)}</button>`).join(""); };
    const prev=()=>{ if(mode!=="msg") return; lines=$("#fMsg").value.split(/\n+/).map(t=>t.trim()).filter(Boolean).map(fastLine); const ok=lines.filter(r=>!r.err);
      $("#fPrev").innerHTML=lines.map(r=>`<div class="row-item"><div class="grow"><b>${esc(r.title)}</b><div class="tiny">${esc(r.category)} · ${esc(mName(r.paidBy))} · على ${r.members.length}</div></div>${r.err?`<span class="chip neg">${esc(r.err)}</span>`:`<span class="amt">${money(r.amount)}</span>`}</div>`).join("");
      $("#fSave").textContent=ok.length>1?`سجّل ${ok.length} مصاريف (${money(ok.reduce((a,r)=>a+r.amount,0))})`:"سجّل"; };
    const save=()=>{
      if(mode==="amt"){ const amount=r2(C.norm($("#fAmt").value).replace(",",".")); if(!(amount>0)) return toast("اكتب المبلغ");
        saveFast([{title:$("#fTitle").value.trim()||cat,amount,category:cat,paidBy:fastPayer()}]); closeModal(); return toast(`اتسجّل ${money(amount)} ✓`); }
      const ok=lines.filter(r=>!r.err); if(!ok.length) return toast("مفيش سطر فيه مبلغ صح");
      saveFast(ok); closeModal(); toast(`اتسجّل ${ok.length} مصروف ✓`+(lines.length>ok.length?` — ${lines.length-ok.length} اتساب`:"")); };
    ov.querySelectorAll("[data-fm]").forEach(b=>b.onclick=()=>setMode(b.dataset.fm));
    $("#fCats").onclick=e=>{ const b=e.target.closest("[data-fc]"); if(!b) return; cat=b.dataset.fc; drawCats(); $("#fAmt").focus(); };
    $("#fMsg").oninput=prev; $("#fSave").onclick=save;
    [$("#fAmt"),$("#fTitle")].forEach(i=>i.onkeydown=e=>{ if(e.key==="Enter") save(); });
    $("#fMsg").onkeydown=e=>{ if(e.key==="Enter"&&(e.ctrlKey||e.metaKey)) save(); };
    $("#fMore").onclick=()=>{ const a=r2(C.norm($("#fAmt").value)); const t=$("#fTitle").value.trim(); closeModal(); expModal(null,{title:t||cat,amount:a||"",category:cat}); };
    $("#fAll").onclick=()=>{ closeModal(); quickSheet(); };
    if(text) $("#fMsg").value=text; drawCats(); setMode(mode);
  });
}
function quickSheet(){
  const opts=[["fast","receipt","مصروف سريع",canAddExp()],["qaSheet","sparkle","اكتب جملة",F("quickAdd")&&canAddExp()],["addExp","receipt","مصروف",canAddExp()],["addPay","swap","دفعة",F("payments")&&canAddExp()],["addFund","piggy","اشتراك صندوق",F("fund")&&canWrite()&&(isAdmin()||PM("memberFund"))&&myMember()],
    ["addBook","washer","احجز",F("booking")&&canWrite()&&!!myMember()],["addPrice","tag","سعر حاجة",F("prices")&&canWrite()],["addJar","piggy","حط في الحصالة",F("rentJar")&&canWrite()&&!!myMember()&&+(jarCfg().amount)>0],["quickShop","cart","حاجة ناقصة",F("shopping")&&canWrite()&&(isAdmin()||PM("memberShopping"))],["addMeter","bolt","قراية عداد",F("meters")&&canWrite()&&(isAdmin()||PM("memberMeters"))],["addPoll","poll","تصويت",F("polls")&&canWrite()&&(isAdmin()||PM("memberPolls"))]].filter(o=>o[3]);
  modal(`<h3>إضافة سريعة<button class="btn icon ghost" data-close>${icon("x")}</button></h3><div class="sheet-grid">${opts.map(([a,ic,l])=>`<button data-qa="${a}"><span class="ic-round acc">${icon(ic)}</span>${l}</button>`).join("")}</div>`,ov=>{
    ov.querySelector(".sheet-grid").onclick=e=>{ const b=e.target.closest("[data-qa]"); if(!b) return; closeModal(); handle(b.dataset.qa,b); }; });
}
function moreSheet(){
  const tabs=["home","expenses","payments","members"]; const rest=navItems().filter(i=>!tabs.includes(i[0]));
  modal(`<h3>كل الأقسام<button class="btn icon ghost" data-close>${icon("x")}</button></h3>
   <button class="acc-row" data-gv="account"><img class="avatar" alt="" src="${esc(S.user.photoURL||"")}" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'"><span class="grow"><b>حسابي</b><span class="tiny">${esc(S.user.displayName||"")}${myMember()?" · "+esc(mName(myMember())):""} — بياناتك والدفع والإشعارات</span></span><span aria-hidden="true">‹</span></button>
   <div class="sheet-grid">${rest.map(([v,l,ic])=>`<button data-gv="${v}"><span class="ic-round acc">${icon(ic)}</span>${l}${badgeFor(v)?` <span class="chip neg">${badgeFor(v)}</span>`:""}</button>`).join("")}
   <button data-gv="@new"><span class="ic-round">${icon("plus")}</span>سكن جديد أو انضم بكود</button>
   <button data-gv="@logout"><span class="ic-round">${icon("logout")}</span>خروج</button></div>
   ${Object.keys(S.memberships).length>1?`<label class="f" style="margin-top:14px">تبديل السكن<select id="hsM">${Object.entries(S.memberships).map(([id,n])=>`<option value="${id}" ${id===S.hid?"selected":""}>${esc(n)}</option>`).join("")}</select></label>`:""}`,ov=>{
    ov.querySelector(".acc-row").onclick=()=>go("account");
    ov.querySelector(".sheet-grid").onclick=e=>{ const b=e.target.closest("[data-gv]"); if(!b) return; if(b.dataset.gv==="@logout"){ closeModal(); return signOut(auth); } if(b.dataset.gv==="@new"){ closeModal(); return renderNoHouse(); } go(b.dataset.gv); };
    const hs=ov.querySelector("#hsM"); hs&&(hs.onchange=()=>{ closeModal(); openHouse(hs.value); }); });
}
/* ---------------- كشف الشهر صورة للواتساب ----------------
   بيرسم كارت على canvas (مين ليه ومين عليه + التسويات) ويشاركه كصورة؛ لو المشاركة مش متاحة بينزّله PNG. */
async function shareMonthImg(){
  try{ await document.fonts?.ready; }catch(_){}
  const b=C.balances(data(),""), plan=C.settlePlan(b), m=monthOf(today());
  const tot=S.expenses.filter(e=>monthOf(e.date)===m).reduce((a,e)=>a+(+e.amount||0),0);
  const ppl=active().map(x=>({n:x.name,v:b[x.id]?.net||0})).sort((a,c)=>c.v-a.v);
  const W=1080, rowH=78, H=430+ppl.length*rowH+(plan.length?110+plan.length*66:60)+170;
  const cv=document.createElement("canvas"); cv.width=W; cv.height=H; const g=cv.getContext("2d"); g.direction="rtl";
  const D='"Readex Pro","IBM Plex Sans Arabic",sans-serif', B='"IBM Plex Sans Arabic",sans-serif';
  const rr=(x,y,w,h,r)=>{ g.beginPath(); g.roundRect?g.roundRect(x,y,w,h,r):g.rect(x,y,w,h); };
  g.fillStyle="#0a0f15"; g.fillRect(0,0,W,H);
  const gr=g.createLinearGradient(0,0,W,360); gr.addColorStop(0,"#0b8f86"); gr.addColorStop(1,"#1d4ed8"); g.fillStyle=gr; rr(40,40,W-80,330,40); g.fill();
  g.fillStyle="rgba(255,255,255,.08)"; g.beginPath(); g.arc(W-60,360,190,0,7); g.fill();
  g.textAlign="right"; g.fillStyle="#fff";
  g.font=`600 34px ${B}`; g.globalAlpha=.85; g.fillText("🏠 "+(S.house.name||"سكن"),W-90,110); g.globalAlpha=1;
  g.font=`700 64px ${D}`; g.fillText("حسابات "+monthName(m),W-90,195);
  g.font=`500 36px ${B}`; g.globalAlpha=.9; g.fillText(`مصاريف الشهر: ${money(tot)}`,W-90,265); g.fillText(`${active().length} أفراد · ${today()}`,W-90,320); g.globalAlpha=1;
  let y=430; g.font=`700 40px ${D}`; g.fillStyle="#e6edf5"; g.fillText("مين ليه ومين عليه",W-60,y); y+=30;
  const mx=Math.max(1,...ppl.map(p=>Math.abs(p.v)));
  for(const p of ppl){ y+=rowH; const pos=p.v>0.009, neg=p.v<-0.009;
    g.fillStyle="#121a23"; rr(40,y-58,W-80,rowH-12,22); g.fill();
    g.fillStyle=pos?"rgba(21,128,61,.35)":neg?"rgba(194,65,12,.35)":"rgba(255,255,255,.08)"; rr(40,y-58,Math.max(28,(W-80)*Math.abs(p.v)/mx*.55),rowH-12,22); g.fill();
    g.textAlign="right"; g.fillStyle="#e6edf5"; g.font=`600 36px ${B}`; g.fillText(p.n,W-70,y-8);
    g.textAlign="left"; g.font=`700 36px ${D}`; g.fillStyle=pos?"#4ade80":neg?"#fb923c":"#98a2b3"; g.fillText(pos?`ليه ${money(p.v)}`:neg?`عليه ${money(-p.v)}`:"متصفّي ✓",70,y-8); }
  y+=90; g.textAlign="right"; g.fillStyle="#e6edf5"; g.font=`700 40px ${D}`;
  if(plan.length){ g.fillText("التسويات المطلوبة",W-60,y); y+=20;
    for(const p of plan){ y+=66; g.font=`500 34px ${B}`; g.fillStyle="#c9d3df"; g.textAlign="right"; g.fillText(`${mName(p.from)}  ←  ${mName(p.to)}`,W-70,y); g.textAlign="left"; g.font=`700 34px ${D}`; g.fillStyle="#fff"; g.fillText(money(p.amount),70,y); } }
  else { g.fillText("الكل متصفّي 🎉",W-60,y); }
  g.textAlign="center"; g.font=`500 28px ${B}`; g.fillStyle="#667085"; g.fillText("اتعمل من «سكن» · "+new URL("./",document.baseURI).host+new URL("./",document.baseURI).pathname,W/2,H-50);
  const blob=await new Promise(r=>cv.toBlob(r,"image/png")); const name=`sakan-${m}.png`;
  const file=new File([blob],name,{type:"image/png"});
  if(navigator.canShare&&navigator.canShare({files:[file]})){ try{ await navigator.share({files:[file],title:"حسابات "+monthName(m),text:`حسابات ${S.house.name||"السكن"} — ${monthName(m)}`}); return; }catch(e){ if(e.name==="AbortError") return; } }
  const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },1500); toast("اتنزّلت الصورة — ابعتها في الجروب");
}
function summaryText(){
  const m=monthOf(today()), b=C.balances(data(),""), plan=C.settlePlan(b);
  const tot=S.expenses.filter(e=>monthOf(e.date)===m).reduce((a,e)=>a+(+e.amount||0),0);
  const byCat={}; S.expenses.filter(e=>monthOf(e.date)===m).forEach(e=>byCat[e.category]=(byCat[e.category]||0)+(+e.amount||0));
  let t=`📊 ملخص ${S.house.name} — ${monthName(m)}\n\nإجمالي المصاريف: ${money(tot)}\nنصيب الفرد تقريبًا: ${money(active().length?tot/active().length:0)}\n\n`;
  t+=Object.entries(byCat).sort((a,b)=>b[1]-a[1]).map(([c,v])=>`• ${c}: ${money(v)}`).join("\n");
  t+=`\n\n💰 التسويات المطلوبة:\n`+(plan.length?plan.map(p=>{ const pi=payInfo(p.to); return `• ${mName(p.from)} ← ${mName(p.to)}: ${money(p.amount)}${F("instapay")&&pi.instapay?`\n  ${pi.instapay}`:""}`; }).join("\n"):"الحسابات متصفّية ✅");
  return t;
}

/* ---------------- actions ---------------- */
function bindView(){
  const on=(id,ev,fn)=>{ const el=document.getElementById(id); el&&el.addEventListener(ev,fn); };
  on("fMonth","change",e=>{S.f.month=e.target.value; render();}); on("fCat","change",e=>{S.f.cat=e.target.value; render();}); on("fMem","change",e=>{S.f.mem=e.target.value; render();});
  on("fQ","input",e=>{ S.f.q=e.target.value; clearTimeout(bindView.t); bindView.t=setTimeout(()=>{ const pos=e.target.selectionStart; e.target.blur(); render(); const q=document.getElementById("fQ"); if(q){ q.focus(); q.setSelectionRange(pos,pos);} },300); });
  on("shItem","keydown",e=>{ if(e.key==="Enter") handle("addShop"); });
  on("qaText","keydown",e=>{ if(e.key==="Enter") handle("quickParse"); });
  on("fAudit","change",e=>{ S.f.audit=e.target.value; render(); });
  on("impFile","change",e=>importFile(e.target.files[0]));
  on("fPerson","change",e=>{ S.f.person=e.target.value; render(); });
  on("pQ","input",e=>{ S.f.pq=e.target.value; clearTimeout(bindView.p); bindView.p=setTimeout(()=>{ const pos=e.target.selectionStart; e.target.blur(); render(); const q=document.getElementById("pQ"); if(q){ q.focus(); q.setSelectionRange(pos,pos);} },300); });
  const c=document.getElementById("content");
  const sb=c.querySelector("#secBio"); sb&&(sb.onchange=()=>upHouse({"secCfg.bioLock":sb.value},"اتحفظ"));
  c.querySelectorAll("[data-sec]").forEach(i=>i.onchange=()=>upHouse({["secCfg."+i.dataset.sec]:i.checked},i.checked?"اتشغّل":"اتقفل"));
  c.querySelectorAll("[data-debt]").forEach(i=>i.onchange=()=>upHouse({"debtNudge.on":i.checked},i.checked?"التنبيه اتشغّل":"التنبيه اتقفل"));
  c.querySelectorAll("[data-feat]").forEach(i=>i.onchange=()=>upHouse({["features."+i.dataset.feat]:i.checked},i.checked?"اتشغّلت":"اتقفلت"));
  c.querySelectorAll("[data-perm]").forEach(i=>i.onchange=()=>upHouse({["perms."+i.dataset.perm]:i.checked},"اتحفظت الصلاحية"));
  c.querySelectorAll("[data-lock]").forEach(i=>i.onchange=()=>{ const s=new Set(S.house.lockedMonths||[]); i.checked?s.add(i.dataset.lock):s.delete(i.dataset.lock); upHouse({lockedMonths:[...s]},i.checked?"الشهر اتقفل":"الشهر اتفتح"); });
  c.querySelectorAll("[data-role]").forEach(s=>s.onchange=async()=>{ try{ await updateDoc(H("users",s.dataset.role),{role:s.value}); toast("اتغيّر الدور"); }catch(e){ fail(e); } });
  c.querySelectorAll("[data-bind]").forEach(s=>s.onchange=async()=>{ try{ await linkMember(s.dataset.bind,s.value||null); toast("اتحفظ"); }catch(e){ fail(e); } });
}
async function upHouse(patch,msg){ try{ await updateDoc(doc(db,"houses",S.hid),patch); msg&&toast(msg); }catch(e){ fail(e); } }
document.addEventListener("focusout",()=>{ setTimeout(()=>{ if(S.dirty && !document.querySelector("#modalRoot .overlay")){ const ae=document.activeElement; if(!(ae&&ae.closest&&ae.closest("#content")&&/INPUT|TEXTAREA/.test(ae.tagName)&&ae.value)){ S.dirty=false; render(); } } },50); });
root.addEventListener("click",e=>{
  const pl=e.target.closest("[data-payamt]"); if(pl){ const a=pl.dataset.payamt; try{ navigator.clipboard.writeText(a).then(()=>toast(`اتنسخ المبلغ ${a} — الصقه في إنستاباي`)).catch(()=>toast(`اكتب المبلغ ${a} في إنستاباي`)); }catch(_){ toast(`اكتب المبلغ ${a} في إنستاباي`); } return; }
  const cp=e.target.closest("[data-copy]"); if(cp) return copy(cp.dataset.copy,cp.dataset.msg);
  const g=e.target.closest("[data-go]"); if(g) return go(g.dataset.go);
  const b=e.target.closest("[data-act]"); if(b) handle(b.dataset.act,b);
});
async function run(fn,ok){ try{ await fn(); ok&&toast(ok); }catch(e){ fail(e); } }
function handle(a,b={dataset:{}}){
  const id=b.dataset?.id; const E=S.expenses.find(x=>x.id===id), P=S.payments.find(x=>x.id===id), M=S.roster.find(x=>x.id===id);
  switch(a){
    case "theme": return toggleTheme();
    case "payManual": { const pi=payInfo(b.dataset.to), a=b.dataset.amt; const id2=pi.ipa||pi.wallet;
      return modal(`<h3>ادفع ${money(a)} لـ ${esc(mName(b.dataset.to))}<button class="btn icon ghost" data-close>${icon("x")}</button></h3><div class="list">
        <div class="row-item"><div class="ic-round ins">1</div><div class="grow"><b>انسخ ${pi.ipa?"عنوان إنستاباي":"رقم المحفظة"}</b><div class="tiny"><code>${esc(id2)}</code></div></div><button class="btn sm" data-copy="${esc(id2)}">${icon("copy")} نسخ</button></div>
        <div class="row-item"><div class="ic-round ins">2</div><div class="grow"><b>انسخ المبلغ</b><div class="tiny"><code>${r2(a)}</code></div></div><button class="btn sm" data-copy="${r2(a)}">${icon("copy")} نسخ</button></div>
        <div class="row-item"><div class="ic-round ins">3</div><div class="grow"><b>افتح إنستاباي ← «إرسال أموال» والصقهم</b><div class="tiny">وبعد ما تحوّل ارجع هنا ودوس «دفعت»</div></div></div></div>
        <div class="mfoot"><button class="btn" data-close>تمام</button></div>`); }
    case "collect": { const f=payInfo(b.dataset.from), a=b.dataset.amt; const num=f.phone||f.ipa;
      return modal(`<h3>اطلب ${money(a)} من ${esc(mName(b.dataset.from))}<button class="btn icon ghost" data-close>${icon("x")}</button></h3><p class="sub" style="margin:0 0 12px">من أبلكيشن إنستاباي بتبعت طلب بالمبلغ، فيوصله إشعار ويدوس «موافقة» بس.</p><div class="list">
        <div class="row-item"><div class="ic-round ins">1</div><div class="grow"><b>افتح إنستاباي ← «طلب أموال» (Collect Money)</b></div></div>
        <div class="row-item"><div class="ic-round ins">2</div><div class="grow"><b>رقمه أو عنوانه</b><div class="tiny"><code>${esc(num)}</code></div></div><button class="btn sm" data-copy="${esc(num)}">${icon("copy")} نسخ</button></div>
        <div class="row-item"><div class="ic-round ins">3</div><div class="grow"><b>المبلغ</b><div class="tiny"><code>${r2(a)}</code></div></div><button class="btn sm" data-copy="${r2(a)}">${icon("copy")} نسخ</button></div>
        <div class="row-item"><div class="ic-round ins">4</div><div class="grow"><b>ابعت الطلب، ولما يوافق دوس «اتدفعت» هنا</b></div></div></div>
        <div class="mfoot"><button class="btn" data-close>تمام</button></div>`); }
    case "simpleMode": case "fullMode": { const on=a==="fullMode"; const keys=["fund","meters","deposits","contacts","polls","board","chores"]; const patch={}; keys.forEach(k=>patch["features."+k]=on); return upHouse(patch,on?"اتفتحت كل المزايا":"بقى الوضع البسيط"); }
    case "addCat": { const v=document.getElementById("newCat")?.value.trim(); if(!v) return toast("اكتب اسم النوع"); if(cats().includes(v)) return toast("النوع موجود"); return upHouse({categories:[...cats(),v]},"اتضاف النوع"); }
    case "delCat": { const c=[...cats()]; c.splice(+b.dataset.i,1); return upHouse({categories:c},"اتشال النوع"); }
    case "restore": { const a=S.audit.find(x=>x.id===id); if(!a||!a.before) return; return confirmBox("ترجّع البند ده؟","رجّعه",()=>run(()=>setDoc(H(a.col,a.refId),a.before),"اترجّع"),"هيرجع زي ما كان قبل الحذف."); }
    case "personView": S.f.person=b.dataset.id; return render();
    case "newHouse": return renderNoHouse();
    case "logout": return signOut(auth);
    case "quick": return canAddExp()?fastExp():quickSheet();
    case "fast": return fastExp();
    case "more": return moreSheet();
    case "addBook": return myMember()?bookModal():toast("اختار اسمك الأول");
    case "bookNow": { const r=resList().find(x=>x.id===S.bk.res)||resList()[0]; const b={res:r.id,date:today(),start:nowHM()}; b.end=C.fromMin(Math.min(24*60-1,C.toMin(b.start)+(+r.slot||60)));
      const clash=S.bookings.find(x=>C.overlaps(x,b)); if(clash) return toast(`محجوز لـ ${mName(clash.memberId)} الساعة ${C.fmt12(clash.start)} — احجز وقت أقصر`);
      return run(()=>addDoc(HC("bookings"),{...b,note:"",memberId:myMember(),createdBy:S.user.uid,createdAt:iso()}),`${r.name} معاك لحد ${C.fmt12(b.end)}`); }
    case "delBook": return confirmBox("تلغي الحجز ده؟","الغيه",()=>run(()=>deleteDoc(H("bookings",id)),"اتلغى"));
    case "bkRes": S.bk.res=id; return render();
    case "bkDay": S.bk.day=+b.dataset.i||0; return render();
    case "resCfg": { const rs=resList(); return simpleModal("الحاجات اللي بتتحجز",[{id:"list",label:"كل سطر: الاسم، المدة الافتراضية بالدقايق",type:"textarea",rows:5,full:true,value:rs.map(r=>`${r.name}، ${r.slot}`).join("\n")}],async v=>{
      const out=v.list.split("\n").map(l=>l.trim()).filter(Boolean).map((l,i)=>{ const [n,m]=l.split(/[،,]/).map(x=>x.trim()); const old=rs.find(r=>r.name===n); return {id:old?.id||("r"+Date.now().toString(36)+i),name:n.slice(0,30),slot:Math.min(600,Math.max(5,+C.norm(m||"")||60))}; }).slice(0,8);
      if(!out.length){ toast("اكتب حاجة واحدة على الأقل"); return false; } await updateDoc(doc(db,"houses",S.hid),{resources:out}); toast("اتحفظ"); }); }
    case "addPrice": return priceModal(b.dataset?.item?{item:b.dataset.item}:{});
    case "priceHist": return priceHist(b.dataset.k);
    case "delPrice": return confirmBox("حذف السعر ده؟","احذف",()=>run(()=>deleteDoc(H("prices",id)),"اتحذف"));
    case "addJar": case "jarIn": { const amt=b.dataset?.amt; if(!myMember()) return toast("اختار اسمك الأول");
      if(amt&&+amt>0) return run(()=>addDoc(HC("jar"),{memberId:myMember(),amount:C.r2(amt),date:today(),createdBy:S.user.uid,createdAt:iso()}),`🐷 حطّيت ${money(amt)}`);
      return simpleModal("حط في الحصالة",[{id:"amount",label:"المبلغ",type:"number",attrs:'min="1" inputmode="decimal"'},{id:"date",label:"التاريخ",type:"date",value:today()}],async v=>{ if(!(+v.amount>0)){ toast("اكتب المبلغ"); return false; } await addDoc(HC("jar"),{memberId:myMember(),amount:C.r2(v.amount),date:v.date||today(),createdBy:S.user.uid,createdAt:iso()}); toast(`🐷 حطّيت ${money(v.amount)}`); }); }
    case "delJar": return confirmBox("تشيل الحركة دي من الحصالة؟","شيل",()=>run(()=>deleteDoc(H("jar",id)),"اتشالت"));
    case "jarCfg": { const c=jarCfg(); return simpleModal("إعداد حصالة الإيجار",[{id:"amount",label:"الإيجار الشهري",type:"number",value:c.amount||"",attrs:'min="0"'},{id:"dueDay",label:"يوم الدفع في الشهر",type:"number",value:c.dueDay||1,attrs:'min="1" max="28"'}],async v=>{ await updateDoc(doc(db,"houses",S.hid),{jarCfg:{amount:C.r2(v.amount),dueDay:Math.min(28,Math.max(1,+v.dueDay||1))}}); toast("اتحفظ"); }); }
    case "weekPrev": S.weekOff=(S.weekOff||0)+1; return render();
    case "weekNext": S.weekOff=Math.max(0,(S.weekOff||0)-1); return render();
    case "weekImg": return weeklyImage(weeklyText(weekData(S.weekOff||0)));
    case "goSettings": return go("settings");
    case "addExp": return expModal();
    case "editExp": return E&&expModal(E);
    case "delExp": return E&&confirmBox(`حذف «${E.title}»؟`,"احذف",()=>run(async()=>{ await deleteDoc(H("expenses",id)); if(id.startsWith("rec_")&&isAdmin()) await updateDoc(doc(db,"houses",S.hid),{recSkip:[...new Set([...(S.house.recSkip||[]),id])].slice(-60)}); if(E.receiptId) await deleteDoc(H("receipts",E.receiptId)).catch(()=>{}); },"اتحذف"));
    case "viewReceipt": return (async()=>{ try{ const s=await getDoc(H("receipts",id)); if(!s.exists()) return toast("الإيصال مش موجود"); modal(`<h3>الإيصال<button class="btn icon ghost" data-close>${icon("x")}</button></h3><img class="receipt-full" alt="صورة الإيصال" src="${esc(s.data().data)}">`,null,true); }catch(e){ fail(e); } })();
    case "addPay": return payModal();
    case "quickpay": return payModal(null,{from:b.dataset.from,to:b.dataset.to,amount:+b.dataset.amt});
    case "editPay": return P&&payModal(P);
    case "delPay": return P&&confirmBox("حذف الدفعة؟","احذف",()=>run(()=>deleteDoc(H("payments",id)),"اتحذفت"));
    case "confirmPay": return run(async()=>{ await updateDoc(H("payments",id),{status:"confirmed",confirmedAt:iso(),confirmedBy:S.user.uid}); Dog.onPaid(); },"اتأكدت");
    case "rejectPay": return confirmBox("الدفعة ما وصلتكش؟","شيلها",()=>run(()=>deleteDoc(H("payments",id)),"اتشالت"),"هتتشال من السجل والرصيد مش هيتغيّر.");
    case "statement": return statementModal(id);
    case "monthImg": return shareMonthImg();
    case "summary": { const t=summaryText(); return modal(`<h3>ملخص الشهر<button class="btn icon ghost" data-close>${icon("x")}</button></h3><textarea rows="12" readonly>${esc(t)}</textarea><div class="mfoot"><button class="btn primary" data-copy="${esc(t)}">${icon("copy")} نسخ</button><a class="btn" href="https://wa.me/?text=${encodeURIComponent(t)}" target="_blank" rel="noopener noreferrer">${icon("wa")} واتساب</a></div>`); }
    case "addMem": return memModal();
    case "editMem": return M&&memModal(M);
    case "link": { const v=document.getElementById("linkSel")?.value; return v&&run(()=>linkMember(S.user.uid,v),"أهلًا يا "+mName(v)); }
    case "saveMyPay": { const ins=document.getElementById("myInsta").value.trim(); if(ins&&!safeUrl(ins)) return toast("اللينك لازم يبدأ بـ https://");
      return run(()=>updateDoc(H("users",S.user.uid),{instapay:ins,ipa:document.getElementById("myIpa").value.trim(),wallet:document.getElementById("myWallet").value.trim(),phone:document.getElementById("myPhone").value.trim()}),"اتحفظت بيانات الدفع"); }
    case "invite": return inviteModal();
    case "newCode": return confirmBox("تعمل كود دعوة جديد؟","كود جديد",()=>run(async()=>{ const c=C.code6(), old=S.house.joinCode; const bt=writeBatch(db); bt.set(doc(db,"codes",c),{hid:S.hid}); bt.update(doc(db,"houses",S.hid),{joinCode:c}); if(old) bt.delete(doc(db,"codes",old)); await bt.commit(); },"اتعمل كود جديد"),"الكود القديم مش هيشتغل تاني.");
    case "kick": { const u=S.users[id]; return confirmBox(`إخراج ${u?.name||"المستخدم"} من السكن؟`,"إخراج",()=>run(()=>unlinkAndRemove(id),"اتشال"),"حساباته في الجداول بتفضل زي ما هي."); }
    case "saveHouse": { const n=document.getElementById("sName").value.trim(); if(!n) return toast("اكتب الاسم"); return run(async()=>{ await updateDoc(doc(db,"houses",S.hid),{name:n,currency:document.getElementById("sCur").value}); await setDoc(doc(db,"memberships",S.user.uid),{houses:{[S.hid]:n}},{merge:true}); },"اتحفظ"); }
    case "saveBudgets": { const o={}; document.querySelectorAll("[data-budget]").forEach(i=>{ if(+i.value>0) o[i.dataset.budget]=+i.value; }); return upHouse({budgets:o},"اتحفظت الميزانية"); }
    case "saveMeters": { const o={}; document.querySelectorAll("[data-mp]").forEach(i=>{ o[i.dataset.mp]=o[i.dataset.mp]||{}; o[i.dataset.mp][i.dataset.k]=+i.value||0; }); return upHouse({meterPrices:o},"اتحفظت الأسعار"); }
    case "saveFund": return upHouse({fundCfg:{monthly:+document.getElementById("fMonthly").value||0}},"اتحفظ");
    case "addRec": return simpleModal("بند شهري ثابت",[{id:"title",label:"البند",full:true,ph:"إيجار الشقة"},{id:"amount",label:"المبلغ",type:"number"},{id:"category",label:"الفئة",type:"select",options:cats().map(c=>[c,c]),value:"إيجار"},
      {id:"paidBy",label:"مين بيدفعه",type:"select",options:[...active().map(m=>[m.id,m.name]),...(F("fund")?[[FUND,"الصندوق"]]:[])]},{id:"mode",label:"التقسيم",type:"select",options:[["equal","بالتساوي"],["weight","بالأوزان"]]},{id:"dueDay",label:"يوم الاستحقاق",type:"number",value:1,attrs:'min="1" max="28"'}],
      async v=>{ if(!v.title||!(+v.amount>0)) { toast("كمّل البيانات"); return false; } await updateDoc(doc(db,"houses",S.hid),{recurring:[...(S.house.recurring||[]),{...v,amount:r2(v.amount),dueDay:Math.min(28,Math.max(1,+v.dueDay||1))}]}); toast("اتضاف"); });
    case "delRec": { const r=[...(S.house.recurring||[])]; r.splice(+b.dataset.i,1); return upHouse({recurring:r}); }
    case "applyRec": { const m=monthOf(today()), todo=dueBills(); if(!todo.length) return toast("الثابتة متسجّلة للشهر ده");
      return run(async()=>{ for(const r of todo){ const date=`${m}-${String(+r.dueDay||1).padStart(2,"0")}`; await addDoc(HC("expenses"),{title:r.title,amount:r2(r.amount),category:r.category,paidBy:r.paidBy,date,month:m,split:{mode:r.mode,members:active().map(x=>x.id)},note:"بند شهري ثابت",recurring:true,receiptId:null,createdBy:S.user.uid,createdAt:iso()}); } },`اتضاف ${todo.length} بند`); }
    case "addFund": { const mid=b.dataset?.mem||myMember(); const monthly=+(S.house.fundCfg||{}).monthly||0;
      return simpleModal("اشتراك الصندوق",[{id:"memberId",label:"العضو",type:"select",options:(isAdmin()?active():active().filter(x=>x.id===myMember())).map(m=>[m.id,m.name]),value:mid},{id:"amount",label:"المبلغ",type:"number",value:monthly||""},{id:"date",label:"التاريخ",type:"date",value:today()},{id:"note",label:"ملاحظة"}],
        async v=>{ if(!(+v.amount>0)){ toast("اكتب المبلغ"); return false; } await addDoc(HC("fund"),{memberId:v.memberId,amount:r2(v.amount),date:v.date||today(),month:monthOf(v.date||today()),note:v.note,status:isAdmin()?"confirmed":"pending",createdBy:S.user.uid,createdAt:iso()}); toast(isAdmin()?"اتسجّل":"اتسجّل — مستني تأكيد المدير"); }); }
    case "confirmFund": return run(()=>updateDoc(H("fund",id),{status:"confirmed",confirmedAt:iso(),confirmedBy:S.user.uid}),"اتأكد");
    case "delFund": return confirmBox("حذف الاشتراك؟","احذف",()=>run(()=>deleteDoc(H("fund",id)),"اتحذف"));
    case "addShop": { const it=document.getElementById("shItem")?.value.trim(); if(!it) return toast("اكتب الحاجة"); const q=document.getElementById("shQty")?.value.trim()||""; document.getElementById("shItem").value=""; document.getElementById("shQty").value="";
      return run(()=>addDoc(HC("shopping"),{item:it,qty:q,addedBy:myMember(),bought:false,createdBy:S.user.uid,createdAt:iso()}),"اتضافت"); }
    case "quickShop": return simpleModal("حاجة ناقصة",[{id:"item",label:"إيه الناقص؟",full:true},{id:"qty",label:"الكمية"}],async v=>{ if(!v.item){ toast("اكتب الحاجة"); return false; } await addDoc(HC("shopping"),{item:v.item,qty:v.qty,addedBy:myMember(),bought:false,createdBy:S.user.uid,createdAt:iso()}); toast("اتضافت"); });
    case "buyShop": { const x=S.shopping.find(s=>s.id===id); return x&&expModal(null,{title:x.item+(x.qty?` (${x.qty})`:""),category:"أكل وبقالة",_shopId:id}); }
    case "delShop": return run(()=>deleteDoc(H("shopping",id)));
    case "toggleBought": S.showBought=!S.showBought; return render();
    case "clearBought": return confirmBox("مسح اللي اتشرى؟","امسح",()=>run(async()=>{ const bt=writeBatch(db); S.shopping.filter(s=>s.bought).slice(0,400).forEach(s=>bt.delete(H("shopping",s.id))); await bt.commit(); },"اتمسح"));
    case "addChore": return choreModal();
    case "doneChore": { const c=S.chores.find(x=>x.id===id); if(!c) return; const by=myMember()||C.choreTurn(c,S.roster).who; return run(()=>updateDoc(H("chores",id),{lastDone:{date:today(),by},log:[...(c.log||[]).slice(-29),{at:iso(),uid:S.user.uid,by}]}),"عاش!"); }
    case "delChore": return confirmBox("شيل المهمة؟","شيل",()=>run(()=>deleteDoc(H("chores",id)),"اتشالت"));
    case "addNote": { const t=document.getElementById("ntText")?.value.trim(); if(!t) return toast("اكتب الإعلان"); document.getElementById("ntText").value=""; return run(()=>addDoc(HC("notes"),{text:t,memberId:myMember(),pinned:false,createdBy:S.user.uid,createdAt:iso()}),"اتنشر"); }
    case "pinNote": { const n=S.notes.find(x=>x.id===id); return n&&run(()=>updateDoc(H("notes",id),{pinned:!n.pinned})); }
    case "delNote": return run(()=>deleteDoc(H("notes",id)),"اتحذف");
    case "addPoll": return pollModal();
    case "vote": return run(()=>updateDoc(H("polls",id),{["votes."+S.user.uid]:+b.dataset.i}),"اتسجّل صوتك");
    case "closePoll": { const p=S.polls.find(x=>x.id===id); return p&&run(()=>updateDoc(H("polls",id),{closed:!p.closed})); }
    case "delPoll": return confirmBox("حذف التصويت؟","احذف",()=>run(()=>deleteDoc(H("polls",id)),"اتحذف"));
    case "addMeter": return simpleModal("قراية عداد",[{id:"type",label:"العداد",type:"select",options:[["كهرباء","كهرباء"],["مياه","مياه"],["غاز","غاز"]]},{id:"reading",label:"القراية",type:"number",attrs:'step="0.01" min="0"'},{id:"date",label:"التاريخ",type:"date",value:today()}],
      async v=>{ if(v.reading===""){ toast("اكتب القراية"); return false; } const prev=S.meters.filter(r=>r.type===v.type).sort((a,b)=>(b.date||"").localeCompare(a.date||""))[0]; if(prev&&+v.reading<+prev.reading){ toast("القراية أقل من اللي قبلها"); return false; }
        await addDoc(HC("meters"),{type:v.type,reading:+v.reading,date:v.date||today(),createdBy:S.user.uid,createdAt:iso()}); toast("اتسجّلت"); });
    case "meterToExp": { const r=S.meters.find(x=>x.id===id); return r&&expModal(null,{title:`${r.type} — استهلاك ${b.dataset.cons}`,amount:+b.dataset.cost,category:["كهرباء","مياه","غاز"].includes(r.type)?r.type:"أخرى",date:r.date,_meterId:id}); }
    case "delMeter": return confirmBox("حذف القراية؟","احذف",()=>run(()=>deleteDoc(H("meters",id)),"اتحذفت"));
    case "depHolder": return simpleModal("مين ماسك فلوس التأمين؟",[{id:"h",label:"",type:"select",options:[["","مش متحدد"],["landlord","صاحب الشقة"],...S.roster.map(m=>[m.id,m.name])],value:S.house.depositHolder||""}],async v=>{ await updateDoc(doc(db,"houses",S.hid),{depositHolder:v.h}); toast("اتحفظ"); });
    case "moveOut": return moveOutModal(id);
    case "addItem": case "editItem": { const it=S.items.find(x=>x.id===id)||{};
      return simpleModal(a==="addItem"?"عهدة جديدة":"تعديل عهدة",[{id:"name",label:"الحاجة",full:true,value:it.name,ph:"مفتاح الشقة"},{id:"holder",label:"مع مين",type:"select",options:[["","البيت"],...active().map(m=>[m.id,m.name])],value:it.holder||""},{id:"value",label:"القيمة (اختياري)",type:"number",value:it.value||""},{id:"note",label:"ملاحظة",value:it.note}],
        async v=>{ if(!v.name){ toast("اكتب اسمها"); return false; } const d={name:v.name,holder:v.holder,value:r2(v.value),note:v.note}; if(it.id) await updateDoc(H("items",it.id),d); else await addDoc(HC("items"),{...d,createdAt:iso()}); toast("اتحفظ"); }); }
    case "delItem": return confirmBox("حذف العهدة؟","احذف",()=>run(()=>deleteDoc(H("items",id)),"اتحذفت"));
    case "addContact": return simpleModal("رقم مهم",[{id:"name",label:"الاسم",full:true},{id:"role",label:"الصفة",ph:"صاحب الشقة"},{id:"phone",label:"الرقم",dir:"ltr"}],async v=>{ if(!v.name||!v.phone){ toast("الاسم والرقم مطلوبين"); return false; } await addDoc(HC("contacts"),{...v,createdAt:iso()}); toast("اتضاف"); });
    case "delContact": return run(()=>deleteDoc(H("contacts",id)),"اتحذف");
    case "editRules": return simpleModal("قوانين السكن",[{id:"t",label:"",type:"textarea",full:true,rows:10,value:S.house.rulesText||"",max:5000}],async v=>{ await updateDoc(doc(db,"houses",S.hid),{rulesText:v.t}); toast("اتحفظت"); });
    case "qaSheet": return modal(`<h3>${icon("sparkle")} إضافة بجملة<button class="btn icon ghost" data-close>${icon("x")}</button></h3><p class="sub" style="margin:0 0 10px">مثال: محفوظ دفع 300 غدا على علاء وانا</p><input id="qaText" placeholder="مين دفع كام على إيه وعلى مين…" maxlength="160"><div class="mfoot"><button class="btn primary" id="qaGo">كمّل</button><button class="btn" data-close>إلغاء</button></div>`,ov=>{ const go2=()=>{ const t=ov.querySelector("#qaText").value; closeModal(); const tmp=document.createElement("input"); tmp.id="qaText"; tmp.value=t; tmp.hidden=true; document.body.appendChild(tmp); handle("quickParse"); tmp.remove(); }; ov.querySelector("#qaGo").onclick=go2; ov.querySelector("#qaText").onkeydown=e=>{ if(e.key==="Enter") go2(); }; });
    case "quickParse": { const t=document.getElementById("qaText")?.value.trim(); if(!t) return toast("اكتب الجملة الأول"); const r=C.parseQuick(t,S.roster,myMember()); const tk=C.norm(t).split(/\s+/).map(x=>x.replace(/ء$/,"")); const direct=cats().find(c=>tk.includes(C.norm(c).replace(/ء$/,""))||tk.includes(C.norm(c).replace(/^ال/,""))); r.category=direct||mapCat(r.category); if(!r.paidBy) setTimeout(()=>toast("اتأكد من «مين دفع» — الاسم مش واضح"),900); if(!r.amount) return toast("ما لقيتش المبلغ — اكتب رقم في الجملة");
      if(r.hint) setTimeout(()=>toast(r.hint),500); return expModal(null,{title:r.title,amount:r.amount,category:r.category,paidBy:r.paidBy||myMember()||active()[0]?.id,split:{mode:"equal",members:r.members}}); }
    case "addGuest": case "editGuest": { const g=S.guests.find(x=>x.id===id)||{}; const hosts=isAdmin()?active():active().filter(x=>x.id===myMember()); if(!hosts.length) return toast("اختار اسمك الأول من «الأعضاء»");
      return simpleModal(g.id?"تعديل ضيف":"ضيف جديد",[{id:"hostId",label:"ضيف مين",type:"select",options:hosts.map(m=>[m.id,m.name]),value:g.hostId||myMember()},{id:"name",label:"اسم الضيف",value:g.name},{id:"from",label:"من يوم",type:"date",value:g.from||today()},{id:"to",label:"لحد يوم",type:"date",value:g.to||today()},{id:"factor",label:"حصته (1 = زي ساكن)",type:"number",value:g.factor||1,attrs:'min="0.1" step="0.1"'},{id:"note",label:"ملاحظة",value:g.note}],
        async v=>{ if(!v.name){ toast("اكتب اسم الضيف"); return false; } if(!v.from){ toast("اختار يوم البداية"); return false; } if(v.to&&v.to<v.from){ toast("يوم النهاية قبل البداية"); return false; }
          const d={hostId:v.hostId,name:v.name,from:v.from,to:v.to||v.from,factor:Math.max(.1,+v.factor||1),note:v.note}; if(g.id) await updateDoc(H("guests",g.id),d); else await addDoc(HC("guests"),{...d,createdBy:S.user.uid,createdAt:iso()}); toast("اتحفظ"); }); }
    case "delGuest": return confirmBox("حذف الضيف؟","احذف",()=>run(()=>deleteDoc(H("guests",id)),"اتحذف"),"المصاريف اللي في الفترة دي هترجع تتقسم من غيره.");
    case "saveGuestCats": { const c=[...document.querySelectorAll("[data-gcat]:checked")].map(i=>i.dataset.gcat); return upHouse({guestCats:c},"اتحفظ"); }
    case "addLoan": case "repayLoan": { const mine=myMember(), isRepay=a==="repayLoan", opts=S.roster.map(m=>[m.id,m.name]);
      return simpleModal(isRepay?"سداد سلفة":"سلفة جديدة",[{id:"type",label:"النوع",type:"select",options:[["loan","سلفة"],["repay","سداد"]],value:isRepay?"repay":"loan"},{id:"from",label:"الفلوس طلعت من",type:"select",options:opts,value:b.dataset?.from||mine},{id:"to",label:"راحت لـ",type:"select",options:opts,value:b.dataset?.to||""},{id:"amount",label:"المبلغ",type:"number",value:b.dataset?.amt||""},{id:"date",label:"التاريخ",type:"date",value:today()},{id:"note",label:"ملاحظة"}],
        async v=>{ if(v.from===v.to){ toast("الاتنين لازم يختلفوا"); return false; } if(!(+v.amount>0)){ toast("اكتب المبلغ"); return false; } if(!isAdmin()&&v.from!==mine&&v.to!==mine){ toast("لازم تكون طرف فيها"); return false; }
          const ok=isAdmin()||v.to===mine||!PM("payConfirm");
          await addDoc(HC("loans"),{type:v.type,from:v.from,to:v.to,amount:r2(v.amount),date:v.date||today(),note:v.note,status:ok?"confirmed":"pending",...(ok?{confirmedAt:iso(),confirmedBy:S.user.uid}:{}),createdBy:S.user.uid,createdAt:iso()});
          toast(ok?"اتسجّلت":`اتسجّلت — مستنية ${mName(v.to)} يأكد`); }); }
    case "confirmLoan": return run(()=>updateDoc(H("loans",id),{status:"confirmed",confirmedAt:iso(),confirmedBy:S.user.uid}),"اتأكدت");
    case "delLoan": return confirmBox("حذف السلفة؟","احذف",()=>run(()=>deleteDoc(H("loans",id)),"اتحذفت"));
    case "pushAdmin": return isAdmin()&&pushAdminModal();
    case "openPoll": { if(!pollPopup(true)) go("polls"); return; }
    case "installApp": return installApp();
    case "installHide": { store.set("sakan-install-hide","1"); return render(); }
    case "enableNotif": { if(!("Notification" in window)) return toast("المتصفح ده مش بيدعم الإشعارات"); return Notification.requestPermission().then(async p=>{ if(p==="granted"){ store.set("sakan-notified-"+S.hid,iso()); await pushSubscribe(); toast("الإشعارات اتفعّلت"); } else toast("الإشعارات ما اتفعّلتش"); render(); }); }
    case "pushRemind": { const u=uidOf(b.dataset.from); b.disabled=true; return pushSend([u],`⏰ تذكير بالتسوية`,`عليك ${money(+b.dataset.amt)} لـ ${mName(b.dataset.to)} من حسابات ${S.house?.name||"السكن"}`,"payments","remind").then(j=>toast(j?.sent?"اتبعتله إشعار":j?.error?"الإشعار ما اتبعتش":"مالوش جهاز مسجّل")); }
    case "pushTest": { b.disabled=true; return pushSend([S.user.uid],"🔔 تجربة","لو شايف الرسالة دي يبقى الإشعارات شغّالة على الجهاز ده","__self").then(j=>{ toast(j?.sent?"اتبعت — استنى الإشعار":"ما اتبعتش"); b.disabled=false; }); }
    case "report": return printReport(b.dataset.m);
    case "closeMonth": { const m=b.dataset.m; return confirmBox(`تقفل حساب ${monthName(m)}؟`,"اقفل الشهر",()=>run(async()=>{ await autoBackup(true); await setDoc(H("closings",m),{month:m,...monthSnapshot(m),closedAt:iso(),closedBy:S.user.uid}); const st=new Set(S.house.lockedMonths||[]); st.add(m); await updateDoc(doc(db,"houses",S.hid),{lockedMonths:[...st]}); },"الشهر اتقفل"),"الأعضاء مش هيقدروا يضيفوا أو يعدّلوا فيه. تقدر تفتحه تاني."); }
    case "reopenMonth": { const m=b.dataset.m; return confirmBox(`تفتح حساب ${monthName(m)} تاني؟`,"افتح",()=>run(async()=>{ await deleteDoc(H("closings",m)); const st=new Set(S.house.lockedMonths||[]); st.delete(m); await updateDoc(doc(db,"houses",S.hid),{lockedMonths:[...st]}); },"الشهر اتفتح"),"الأعضاء هيقدروا يعدّلوا فيه تاني."); }
    case "csv": return exportCsv();
    case "backup": return backup();
    case "backupNow": return autoBackup(true);
    case "supScan": return superScan();
    case "bioToggle": return bioOn()?bioDisable():bioEnable();
    case "dogOn": { Dog.cfg.on=!Dog.cfg.on; render(); if(Dog.cfg.on) setTimeout(()=>Dog.test(),300); return; }
    case "dogSound": { Dog.cfg.sound=!Dog.cfg.sound; render(); return Dog.cfg.sound&&Dog.test(); }
    case "dogTalk": { Dog.cfg.talk=+id; render(); return; }
    case "dogName": { S.dogOpen=true; Dog.cfg.name=document.getElementById("dogName")?.value; render(); toast("اتغيّر الاسم"); return Dog.test(); }
    case "dogTest": return Dog.test();
    case "dogSet": { S.dogOpen=true; Dog.setOpt(id); render(); return Dog.refresh(); }
    case "haptic": { store.set("sakan-haptic",hapticOn()?"0":"1"); render(); return hapticOn()&&buzz(20); }
    case "rentCfg": return isAdmin()&&rentModal();
    case "rentPaid": { const c=rentCfg(), st=rentStatus(), r=st.rows.find(x=>x.id===myMember()); if(!r) return; return payModal(null,{from:r.id,to:c.collector,amount:r2(r.share-r.sent-r.pend)}); }
    case "saveDebt": { const v=+document.getElementById("debtLimit").value; if(!(v>0)) return toast("اكتب مبلغ صح"); return upHouse({"debtNudge.limit":v,"debtNudge.on":debtCfg().on},"اتحفظ"); }
    case "debtPreview": { const bb=C.balances(data(),""); const mid=active().map(m=>m.id).sort((x,y)=>(bb[x]?.net||0)-(bb[y]?.net||0))[0]; if(!mid) return; const [t,b]=debtJoke(mid,Math.floor(Math.random()*99)); return modal(`<h3>${esc(t)}<button class="btn icon ghost" data-close>${icon("x")}</button></h3><p class="sub" style="margin:0">${esc(b)}</p><p class="tiny" style="margin-top:10px">مثال على أكتر واحد عليه — كل مرة بتطلع رسالة مختلفة.</p>`); }
    case "supDelBk": return isSuper()&&confirmBox("تحذف النسخة دي؟","احذف",()=>run(async()=>{ await fbDel(H("backups",id)); await fbUpd(doc(db,"houses",S.hid),{backups:(S.house.backups||[]).filter(x=>x.id!==id)}); },"اتحذفت النسخة"));
    case "supOldBk": { const bk=S.house.backups||[], old=bk.slice(3); return isSuper()&&old.length&&confirmBox(`تحذف ${old.length} نسخة قديمة؟`,"احذف",()=>run(async()=>{ for(const x of old) await fbDel(H("backups",x.id)).catch(()=>{}); await fbUpd(doc(db,"houses",S.hid),{backups:bk.slice(0,3)}); },"اتحذفت النسخ القديمة")); }
    case "supBought": { const l=S.shopping.filter(x=>x.bought); return isSuper()&&confirmBox(`تمسح ${l.length} حاجة اتشترت؟`,"امسح",()=>run(()=>bulkDel(l.map(x=>H("shopping",x.id)),"مشتريات اتشترت"))); }
    case "supPolls": { const l=S.polls.filter(p=>p.closed); return isSuper()&&confirmBox(`تمسح ${l.length} تصويت مقفول؟`,"امسح",()=>run(()=>bulkDel(l.map(x=>H("polls",x.id)),"تصويتات مقفولة"))); }
    case "supNotes": { const l=S.notes.filter(n=>!n.pinned&&(n.createdAt||"")<ago(2)); return isSuper()&&confirmBox(`تمسح ${l.length} إعلان قديم؟`,"امسح",()=>run(()=>bulkDel(l.map(x=>H("notes",x.id)),"إعلانات قديمة"))); }
    case "supAudit": return isSuper()&&confirmBox("تمسح سجل التعديلات الأقدم من 3 شهور؟","امسح",()=>run(async()=>{ const q2=await getDocs(query(HC("audit"),where("at","<",ago(3)))); await bulkDel(q2.docs.map(d=>d.ref),"سجل تعديلات قديم"); }),"هيفضل آخر 3 شهور بس.");
    case "supRcpt": return isSuper()&&confirmBox("تمسح صور الإيصالات الأقدم من 3 شهور؟","امسح الصور",()=>run(async()=>{ const q2=await getDocs(query(HC("receipts"),where("createdAt","<",ago(3)))); const ids=new Set(q2.docs.map(d=>d.id));
        const exps=S.expenses.filter(e=>ids.has(e.receiptId)); for(let i=0;i<exps.length;i+=400){ const b=writeBatch(db); exps.slice(i,i+400).forEach(e=>b.update(H("expenses",e.id),{receiptId:deleteField()})); await b.commit(); }
        await bulkDel(q2.docs.map(d=>d.ref),"صور إيصالات قديمة"); }),"المصاريف نفسها بتفضل — الصور بس اللي بتتشال.");
    case "bkDownload": return (async()=>{ try{ const s2=await getDoc(H("backups",id)); if(!s2.exists()) return toast("النسخة مش موجودة"); download(`sakan-backup-${id.slice(0,10)}.json`,s2.data().data,"application/json"); }catch(e){ fail(e); } })();
    case "bkRestore": return (async()=>{ try{ const s2=await getDoc(H("backups",id)); if(!s2.exists()) return toast("النسخة مش موجودة"); importData(JSON.parse(s2.data().data),true); }catch(e){ fail(e); } })();
    case "leave": return confirmBox("تخرج من السكن ده؟","خروج",()=>run(async()=>{ await unlinkAndRemove(S.user.uid); await setDoc(doc(db,"memberships",S.user.uid),{houses:{[S.hid]:deleteField()}},{merge:true}); S.hid=null; },"خرجت من السكن"));
    case "deleteHouse": return confirmBox("حذف السكن نهائيًا؟","احذف السكن",()=>run(async()=>{ const hid=S.hid; await setDoc(doc(db,"memberships",S.user.uid),{houses:{[hid]:deleteField()}},{merge:true}); if(S.house.joinCode) await deleteDoc(doc(db,"codes",S.house.joinCode)).catch(()=>{}); await deleteDoc(doc(db,"houses",hid)); S.hid=null; },"اتحذف السكن"),"نزّل نسخة احتياطية الأول. السكان التانيين هيتشالوا من السكن.");
  }
}
function download(name,text,type){ const blob=new Blob([text],{type}); const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },500); }
function exportCsv(){ const q=v=>`"${String(v??"").replace(/"/g,'""')}"`;
  const rows=[["النوع","التاريخ","البند","الفئة","دفعه/من","إلى","التقسيم","المبلغ","الحالة","ملاحظة"]];
  filtered().forEach(e=>rows.push(["مصروف",e.date,e.title,e.category,mName(e.paidBy),"",Object.entries(C.shares(e,S.roster)).map(([k,v])=>`${mName(k)}:${r2(v)}`).join(" | "),e.amount,"",e.note||""]));
  S.payments.filter(p=>!S.f.month||monthOf(p.date)===S.f.month).forEach(p=>rows.push(["دفعة",p.date,p.method||"","",mName(p.from),mName(p.to),"",p.amount,C.confirmed(p)?"مؤكدة":"مستنية",p.note||""]));
  download(`sakan-${S.f.month||"all"}.csv`,"﻿"+rows.map(r=>r.map(q).join(",")).join("\r\n"),"text/csv;charset=utf-8"); }
function backup(){ download(`sakan-backup-${today()}.json`,JSON.stringify(backupData(),null,2),"application/json"); }

/* ---------------- PWA ---------------- */
/* ---------------- تحديث التطبيق ----------------
   كل ما التطبيق يرجع للواجهة (أو كل 15 دقيقة) بيشوف index.html على السيرفر: لو رقم نسخة app.js هناك أكبر من اللي شغال،
   بيظهر شريط «في تحديث جديد» وزرار «حدّث» — مفيد للي سايب التطبيق مفتوح على الموبايل ومش بيقفله. */
const APP_V = +(new URL(import.meta.url).searchParams.get("v")||0);
let updShown=false, updLast=0;
async function checkUpdate(force){
  if(updShown||!APP_V||location.protocol!=="https:") return; const now=Date.now(); if(!force&&now-updLast<60e3) return; updLast=now;
  try{ const html=await (await fetch("./index.html?u="+now,{cache:"no-store"})).text(); const m=/app\.js\?v=(\d+)/.exec(html);
    if(m&&+m[1]>APP_V) showUpdate(); }catch(_){}
}
function showUpdate(){
  if(updShown) return; updShown=true; const b=document.createElement("div"); b.className="upd-bar"; b.setAttribute("role","status");
  b.innerHTML=`<span>✨ في تحديث جديد للتطبيق</span><button class="btn sm primary" type="button">حدّث</button><button class="btn sm icon ghost" type="button" aria-label="بعدين">✕</button>`;
  const [up,later]=b.querySelectorAll("button");
  up.onclick=async()=>{ up.disabled=true; up.textContent="بيحدّث…"; try{ const r=await navigator.serviceWorker?.getRegistration(); await r?.update(); }catch(_){} location.reload(); };
  later.onclick=()=>{ b.remove(); document.body.classList.remove("has-upd"); updShown=false; updLast=Date.now()+30*60e3; };
  document.body.appendChild(b); document.body.classList.add("has-upd");
}
document.addEventListener("visibilitychange",()=>{ if(!document.hidden) checkUpdate(); });
setInterval(()=>{ if(!document.hidden) checkUpdate(true); },15*60e3);
setTimeout(()=>checkUpdate(true),20e3);
if("serviceWorker" in navigator && location.protocol==="https:"){ navigator.serviceWorker.register("./sw.js").catch(()=>{});
  navigator.serviceWorker.addEventListener("message",e=>{ const v=e.data?.go; if(v&&S.user&&S.hid) go(v); }); }
{ const m=/^#go=([a-z]+)$/.exec(location.hash); if(m){ S.view=m[1]; history.replaceState(null,"",location.pathname+location.search); } }
window.addEventListener("hashchange",()=>{ const c=joinCodeFromHash(); if(c&&S.user){ history.replaceState(null,"",location.pathname); joinFlow(c); } });
