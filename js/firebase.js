// إعدادات Firebase لمنصة المسلم الصغير (هذه القيم عامة بطبيعتها؛ الحماية تكون بقواعد Firestore)
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAT-N3pZsF9DPBWFK7LQuEBfHhOrXjWSxw",
  authDomain: "al-muslim-al-saghir.firebaseapp.com",
  projectId: "al-muslim-al-saghir",
  storageBucket: "al-muslim-al-saghir.firebasestorage.app",
  messagingSenderId: "249797672519",
  appId: "1:249797672519:web:c6120522b95d67b5c57b62"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// اسم المستخدم يتحوّل داخلياً إلى بريد وهمي حتى يدخل الجميع باسم مستخدم بسيط
export const DOMAIN = "al-muslim-al-saghir.app";
export const toEmail = (u) => (u.includes("@") ? u.trim() : `${u.trim().toLowerCase()}@${DOMAIN}`);

// المشرف العام
export const SUPERVISOR_EMAILS = ["anas.akeela2017@gmail.com"];

export const WHATSAPP = "https://wa.me/970597198376";
