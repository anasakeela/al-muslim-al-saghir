// أدوات مشتركة لكل صفحات المنصة
import { app, auth, db, SUPERVISOR_EMAILS, toEmail } from "./firebase.js";
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut, createUserWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

export const TRACKS = [
  { k: "hifz", n: "الحفظ" },
  { k: "tajweed", n: "شرح التجويد" },
  { k: "tarbiya", n: "الحلقة التربوية" },
  { k: "tilawa", n: "تصحيح التلاوة" },
  { k: "manzuma", n: "حفظ المنظومة" }
];
export const LEVELS = ["الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس", "السابع"];
export const LEVEL_JUZ = ["30–28", "27–25", "24–20", "19–15", "14–10", "9–5", "4–1"];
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
  tilawa: [{ k: "main", t: "التلاوة", range: true, errors: true }],
  tajweed: [{ k: "main", t: "الدرس", topic: true }],
  tarbiya: [{ k: "main", t: "الموضوع", topic: true }],
  manzuma: [{ k: "main", t: "المقدار المحفوظ", range: true, errors: true, rangeHint: "من بيت / إلى بيت" }]
};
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
  return `<div class="card share"><b>أرسل لزميلك الرابط</b><span class="small muted">شارك المنصة مع من ينتفع بها، والدالّ على الخير كفاعله.</span>
  <div class="row">
    <a class="btn sm wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}">واتساب</a>
    <a class="btn sm tg" target="_blank" rel="noopener" href="https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}">تيليجرام</a>
    <a class="btn sm fb" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}">فيسبوك</a>
    <button class="btn sm ghost" type="button" data-copy="${esc(url)}">نسخ الرابط</button>
  </div></div>`;
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-copy]"); if (!b) return;
  navigator.clipboard.writeText(b.dataset.copy).then(() => toast("نُسخ الرابط"), () => toast("تعذّر النسخ", true));
});
