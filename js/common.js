// أدوات مشتركة لكل صفحات المنصة
import { app, auth, db, SUPERVISOR_EMAILS, toEmail } from "./firebase.js?v=20261209p";
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut, createUserWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

// المسارات الأربعة المستقلة في كل مستوى
export const TRACKS = [
  { k: "hifz", n: "حفظ القرآن" },
  { k: "matn", n: "حفظ المتن" },
  { k: "sharh", n: "شرح المتن والتأصيل" },
  { k: "tarbiya", n: "المسار التربوي" }
];
export const LEVELS = ["الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس", "السابع"];
export const LEVEL_JUZ = ["28–25", "24–21", "20–17", "16–13", "12–9", "8–5", "4–1"];
export const ROLE_NAMES = { supervisor: "المشرف العام", teacher: "معلم", guardian: "ولي أمر", student: "طالب" };

// تنظيف النصوص قبل إدخالها في الصفحة
export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const $ = (id) => document.getElementById(id);

// رسالة قصيرة أسفل الشاشة
export function toast(t, bad = false) {
  let el = $("toast");
  if (!el) { el = document.createElement("div"); el.id = "toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
  el.textContent = t; el.className = "toast on" + (bad ? " bad" : "");
  clearTimeout(el._t); el._t = setTimeout(() => (el.className = "toast"), 3500);
}

// معرفة دور المستخدم الحالي
export async function getProfile(u) {
  if (SUPERVISOR_EMAILS.includes((u.email || "").toLowerCase())) return { role: "supervisor", name: "أ. أنس حسام عكيلة", uid: u.uid };
  try {
    const s = await getDoc(doc(db, "users", u.uid));
    if (s.exists()) return { uid: u.uid, ...s.data() };
  } catch (e) {}
  return { uid: u.uid, role: "" };
}

// حماية الصفحة: لا يدخلها إلا من يملك الدور المطلوب (والمشرف يدخل كل شيء)
export function guard(roles, cb) {
  onAuthStateChanged(auth, async (u) => {
    if (!u) return location.replace("login.html");
    const p = await getProfile(u);
    if (p.role !== "supervisor" && !roles.includes(p.role)) return location.replace("app.html");
    cb(p, u);
  });
}
export const logout = () => signOut(auth).then(() => location.replace("index.html"));

// إنشاء حساب دخول لشخص آخر دون الخروج من حساب المشرف
let secAuth = null;
export async function createLogin(username, password) {
  if (!secAuth) {
    const sec = getApps().find((a) => a.name === "secondary") || initializeApp(app.options, "secondary");
    secAuth = getAuth(sec);
  }
  const cred = await createUserWithEmailAndPassword(secAuth, toEmail(username), password);
  await signOut(secAuth);
  return cred.user.uid;
}

// يجرّب أسماء مستخدمين حتى يجد اسماً غير مستخدم
export async function createUniqueLogin(prefix, password) {
  for (let i = 0; i < 8; i++) {
    const username = `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
    try { const uid = await createLogin(username, password); return { uid, username }; }
    catch (e) { if (!String(e.code).includes("email-already-in-use")) throw e; }
  }
  throw new Error("تعذّر إنشاء اسم مستخدم، حاول مرة أخرى.");
}

export const genPass = () => String(Math.floor(10000000 + Math.random() * 90000000));

// رقم واتساب بصيغة دولية بلا رموز
export const cleanPhone = (p) => String(p || "").replace(/[^\d]/g, "").replace(/^00/, "");
export const waLink = (phone, text) => `https://wa.me/${cleanPhone(phone)}?text=${encodeURIComponent(text)}`;
export const SITE = "https://anasakeela.github.io/al-muslim-al-saghir/";

export const fmtDate = (ts) => {
  const d = ts?.toDate ? ts.toDate() : ts?.seconds ? new Date(ts.seconds * 1000) : ts ? new Date(ts) : null;
  return d && !isNaN(d) ? d.toLocaleDateString("ar-EG", { day: "numeric", month: "long", year: "numeric" }) : "";
};

// جدول التقدير المبدئي (يعدّله المشرف من الإعدادات)
export const DEFAULT_GRADES = [
  { min: 90, label: "ممتاز" },
  { min: 80, label: "جيد جداً" },
  { min: 70, label: "جيد" },
  { min: 60, label: "مقبول" },
  { min: 0, label: "يحتاج إعادة" }
];
export function gradeOf(score, grades) {
  if (score === "" || score == null || isNaN(score)) return "";
  const g = [...(grades && grades.length ? grades : DEFAULT_GRADES)].sort((a, b) => b.min - a.min);
  return (g.find((x) => +score >= +x.min) || g[g.length - 1]).label;
}
// أجزاء التسجيل لكل مسار
export const TRACK_PARTS = {
  hifz: [
    { k: "new", t: "الحفظ الجديد", range: true, errors: true },
    { k: "near", t: "المراجعة القريبة", range: true, errors: true },
    { k: "far", t: "المراجعة البعيدة", range: true, errors: true }
  ],
  matn: [{ k: "main", t: "تسميع المتن", range: true, errors: true, rangeHint: "من بيت/حديث إلى بيت/حديث",
    selects: [{ f: "kind", t: "النوع", o: ["حفظ جديد", "مراجعة", "اختبار"] }] }],
  sharh: [{ k: "main", t: "درس الشرح", topic: true,
    selects: [{ f: "hw", t: "الواجب", o: ["أنجزه", "أنجزه جزئياً", "لم يُنجزه", "لا واجب"] }, { f: "und", t: "مستوى الفهم", o: ["ممتاز", "جيد جداً", "جيد", "ضعيف"] }] }],
  tarbiya: [{ k: "main", t: "الدرس التربوي", topic: true,
    selects: [{ f: "part", t: "المشاركة", o: ["فاعلة", "متوسطة", "ضعيفة"] }, { f: "task", t: "التكليف العملي", o: ["نُفّذ", "نُفّذ جزئياً", "لم يُنفّذ", "لا تكليف"] }] }]
};
// أدوار المسارات (من يُسند لكل مسار)
export const TRACK_ROLES = { hifz: "معلم الحفظ", matn: "مدرّس المتن", sharh: "مدرّس الشرح", tarbiya: "المشرف التربوي" };
// حالات الطالب
export const STATUS = { active: "نشط", paused: "متوقف", passed: "مجتاز", failed: "غير مجتاز" };
// نسبة الإنجاز في كل مسار (من 100)
export function trackPct(s, k) {
  const p = s.progress || {};
  if (k === "hifz") return Math.round(((p.hifzJuz || []).length / 4) * 100);
  if (k === "tarbiya") return Math.min(100, Math.round(((p.tarbiyaN || 0) / 16) * 100));
  return Math.max(0, Math.min(100, +p[k] || 0));
}
export const overallPct = (s) => Math.round(TRACKS.reduce((a, t) => a + trackPct(s, t.k), 0) / TRACKS.length);
export const ATTEND = { present: "حاضر", late: "متأخر", excused: "بعذر", absent: "غائب" };
export const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

// المشرف العام والمشرف المطّلع يريان كل الطلاب
export const isOverseer = (p) => p.role === "supervisor" || p.role === "viewer";
ROLE_NAMES.viewer = "مشرف مطّلع";

// تصغير الصورة قبل حفظها (مربعة 240×240 بصيغة JPEG) حتى تبقى خفيفة على الخطة المجانية
export function compressImage(file, size = 240, quality = 0.78) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) return reject(new Error("اختر ملف صورة"));
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = c.height = size;
      const s = Math.min(img.width, img.height);
      c.getContext("2d").drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => reject(new Error("تعذّر قراءة الصورة"));
    img.src = URL.createObjectURL(file);
  });
}
// صورة دائرية أو الحرف الأول من الاسم
export const avatar = (name, photo, cls = "av") => photo ? `<img class="${cls}" src="${photo}" alt="">` : `<div class="${cls}">${esc((name || "؟").trim()[0] || "؟")}</div>`;

// خانة «أرسل لزميلك الرابط»
export function shareBox(text, url = SITE) {
  const msg = `${text}\n${url}`;
  return `<div class="card share"><b>أرسل لزميلك<span class="hm"> الرابط</span>:</b>
    <a class="btn sm wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}">واتساب</a>
    <a class="btn sm tg" target="_blank" rel="noopener" href="https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}">تيليجرام</a>
    <a class="btn sm fb" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}">فيسبوك</a>
    <button class="btn sm ghost" type="button" data-copy="${esc(url)}">نسخ<span class="hm"> الرابط</span></button></div>`;
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-copy]"); if (!b) return;
  navigator.clipboard.writeText(b.dataset.copy).then(() => toast("نُسخ الرابط"), () => toast("تعذّر النسخ", true));
});

// تغيير كلمة المرور (لكل الأدوار)
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { setDoc as _setDoc } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
export function addPasswordButton(row) {
  if (!row || row.querySelector("[data-pw]")) return;
  const b = document.createElement("button"); b.type = "button"; b.dataset.pw = "1"; b.textContent = "كلمة المرور";
  row.insertBefore(b, row.lastElementChild);
  let d = document.getElementById("dPw");
  if (!d) {
    d = document.createElement("dialog"); d.id = "dPw";
    d.style.cssText = "border:0;border-radius:16px;padding:0;width:min(420px,94vw)";
    d.innerHTML = `<form method="dialog" style="padding:20px;display:flex;flex-direction:column;gap:12px" novalidate>
      <h3 style="margin:0;font-size:18px">تغيير كلمة المرور</h3>
      <label>كلمة المرور الحالية<input type="password" id="pwOld" autocomplete="current-password"></label>
      <label>كلمة المرور الجديدة (8 أحرف أو أرقام على الأقل)<input type="password" id="pwNew" autocomplete="new-password"></label>
      <label>أعد كتابة الجديدة<input type="password" id="pwNew2" autocomplete="new-password"></label>
      <div class="msg" id="pwMsg"></div>
      <div class="row"><button class="btn pri" id="pwSave" style="flex:1">حفظ</button><button class="btn ghost" value="cancel" formnovalidate>إلغاء</button></div></form>`;
    document.body.appendChild(d);
    d.querySelector("form").addEventListener("submit", async (e) => {
      if (e.submitter?.value === "cancel") return;
      e.preventDefault();
      const m = $("pwMsg"), err = (t) => { m.className = "msg err"; m.textContent = t; };
      const o = $("pwOld").value, n = $("pwNew").value;
      if (n.length < 8) return err("كلمة المرور الجديدة قصيرة.");
      if (n !== $("pwNew2").value) return err("الكلمتان الجديدتان غير متطابقتين.");
      const u = auth.currentUser; $("pwSave").disabled = true;
      try {
        await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, o));
        await updatePassword(u, n);
        await _setDoc(doc(db, "secrets", u.uid), { password: n }, { merge: true }).catch(() => {});
        d.close(); toast("تغيّرت كلمة المرور");
      } catch (ex) {
        err(String(ex.code).includes("wrong") || String(ex.code).includes("invalid") ? "كلمة المرور الحالية غير صحيحة." : "تعذّر التغيير، حاول مرة أخرى.");
      }
      $("pwSave").disabled = false;
    });
  }
  b.onclick = () => { ["pwOld", "pwNew", "pwNew2"].forEach((i) => ($(i).value = "")); $("pwMsg").className = "msg"; d.showModal(); };
}

// تثبيت المنصة على الجوال
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
let installEvt = null;
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvt = e; document.querySelectorAll("[data-install]").forEach((b) => (b.hidden = false)); document.querySelectorAll("[data-install-hint]").forEach((b) => (b.hidden = true)); });
export function installBox() {
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  if (standalone) return "";
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return `<div class="card share inst"><b>ثبّت المنصة<span class="hm"> على جوالك</span>:</b>
    ${ios ? '<span class="small">مشاركة ⬆️ ثم «إضافة إلى الشاشة الرئيسية»</span>'
      : `<button class="btn pri sm" type="button" data-install ${installEvt ? "" : "hidden"}>تثبيت الآن</button><span class="small muted" data-install-hint ${installEvt ? "hidden" : ""}>من قائمة المتصفح ⋮ «تثبيت التطبيق»</span>`}</div>`;
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-install]"); if (!b || !installEvt) return;
  installEvt.prompt(); const r = await installEvt.userChoice; installEvt = null; b.hidden = true;
  if (r.outcome === "accepted") toast("تم تثبيت المنصة");
});

// شروط اجتياز المستوى (يعدّلها المشرف من الإعدادات)
// done = إتمام متطلبات المسار، test = اجتياز اختبار المسار
export const DEFAULT_PASS = {
  hifz: { done: true, test: false },    // تسميع أجزاء المستوى
  matn: { done: true, test: true },     // حفظ المتن واختباره
  sharh: { done: false, test: false },
  tarbiya: { done: false, test: false }
};
export const passRulesOf = (settings) => ({ ...DEFAULT_PASS, ...(settings?.passRules || {}) });
// ما المطلوب، وما الناقص للطالب
export function passCheck(s, rules) {
  const items = [];
  TRACKS.forEach((t) => {
    const r = rules[t.k] || {};
    if (r.done) items.push({ k: t.k, kind: "done", label: t.k === "hifz" ? "تسميع أجزاء المستوى" : "إتمام " + t.n, ok: !!s.trackDone?.[t.k] });
    if (r.test) items.push({ k: t.k, kind: "test", label: "اختبار " + (t.k === "matn" ? "المتن" : t.n), ok: !!s.testPassed?.[t.k] });
  });
  return { items, ok: items.length > 0 && items.every((i) => i.ok), doneAll: items.filter((i) => i.kind === "done").every((i) => i.ok), count: items.filter((i) => i.ok).length };
}
export const passText = (rules) => passCheck({ trackDone: {}, testPassed: {} }, rules).items.map((i) => i.label).join("، ");
