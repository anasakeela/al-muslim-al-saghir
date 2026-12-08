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
