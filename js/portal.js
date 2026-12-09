// لوحة الطالب وولي الأمر (مشتركة)
import { db } from "./firebase.js?v=20261209t";
import { esc, $, toast, TRACKS, LEVELS, LEVEL_JUZ, ATTEND, fmtDate, trackPct, STATUS, passRulesOf, passCheck } from "./common.js?v=20261209t";
import { collection, query, where, getDocs, addDoc, serverTimestamp, getDoc as _gdoc, doc as _doc } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

const trackName = (k) => TRACKS.find((t) => t.k === k)?.n || k;
const byDate = (a, b) => (b.date || "").localeCompare(a.date || "") || (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0);

export async function loadStudentData(st, me) {
  const key = me.role === "student" ? "studentUid" : me.role === "guardian" ? "guardianUid" : null;
  const qs = (c, extra = []) => key ? query(collection(db, c), where("studentId", "==", st.id), where(key, "==", me.uid), ...extra) : query(collection(db, c), where("studentId", "==", st.id), ...extra);
  const msgQ = (me.role === "supervisor" || me.role === "viewer") ? query(collection(db, "messages"), where("studentId", "==", st.id)) : query(collection(db, "messages"), where("studentId", "==", st.id), where("participants", "array-contains", me.uid));
  const stg = await _gdoc(_doc(db, "settings", "main")).then((x) => (x.exists() ? x.data() : null)).catch(() => null);
  const [ss, rs, ms, mats, qz] = await Promise.all([
    getDocs(qs("sessions")).catch(() => ({ docs: [] })),
    getDocs(qs("quizResults")).catch(() => ({ docs: [] })),
    getDocs(msgQ).catch(() => ({ docs: [] })),
    getDocs(query(collection(db, "materials"), where("level", "==", st.level || 1))).catch(() => ({ docs: [] })),
    getDocs(query(collection(db, "quizzes"), where("level", "==", st.level || 1))).catch(() => ({ docs: [] }))
  ]);
  const map = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));
  return {
    settings: stg,
    sessions: map(ss).sort(byDate),
    results: map(rs).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)),
    messages: map(ms).sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0)),
    materials: map(mats).sort((a, b) => (a.order || 0) - (b.order || 0) || (a.title || "").localeCompare(b.title || "", "ar")),
    quizzes: map(qz)
  };
}

// ملخص المستوى والمسارات
export function summaryHTML(st, d) {
  const lv = st.level || 1;
  const pc = passCheck(st, passRulesOf(d.settings)), done = pc.count, tot = pc.items.length || 1;
  const held = d.sessions.filter((s) => s.attendance !== "absent").length;
  const att = d.sessions.length ? Math.round((held / d.sessions.length) * 100) : null;
  const avgOf = (k) => {
    const sc = d.sessions.flatMap((s) => (s.tracks?.[k]?.score ?? null) === null ? [] : [s.tracks[k].score]).slice(0, 10);
    return sc.length ? Math.round(sc.reduce((a, b) => a + b, 0) / sc.length) : null;
  };
  const khatm = st.status === "khatm" || st.khatm;
  return `
  <div class="card hero2">
    <div><small>${khatm ? "أتمّ المستويات السبعة" : "المستوى الحالي"}</small><b>${khatm ? "خاتم للقرآن الكريم ✦" : "المستوى " + LEVELS[lv - 1]}</b>
    ${khatm ? "" : `<span>الأجزاء ${LEVEL_JUZ[lv - 1]} · ${st.memo === "hafiz" ? "حافظ / مثبِّت" : "يحفظ جديداً"}</span>`}</div>
    <div class="ring" style="--p:${Math.round((done / tot) * 100)}"><span>${done}/${tot}</span><small>شروط الاجتياز</small></div>
  </div>
  <a class="card idcard" href="card.html?sid=${st.id}"><span>🪪</span><div><b>بطاقة الطالب</b><small>بطاقة باسمك وصورتك ومستواك، تنزّلها صورة أو تطبعها</small></div><em>فتح</em></a>
  <div class="stats3">
    <div class="card"><b>${d.sessions.length}</b><span>جلسة مسجلة</span></div>
    <div class="card"><b>${att === null ? "—" : att + "٪"}</b><span>نسبة الحضور</span></div>
    <div class="card"><b>${st.history?.length || 0}</b><span>مستوى معتمد</span></div>
  </div>
  ${(st.history || []).filter((h) => h.result !== "fail").length ? `<h2>الشهادات</h2><div class="card list">${st.history.filter((h) => h.result !== "fail").map((h) => `<div class="item"><div><div class="t">${+h.level >= 7 ? "شهادة ختم القرآن الكريم" : "شهادة إتمام المستوى " + LEVELS[h.level - 1]}</div><div class="s">${esc(fmtDate(h.approvedAt))}</div></div><a class="btn pri sm" href="certificate.html?sid=${st.id}&lv=${h.level}">عرض وطباعة</a></div>`).join("")}</div>` : ""}
  ${st.status && st.status !== "active" && STATUS[st.status] ? `<div class="card" style="padding:12px 16px"><b>حالة الطالب:</b> ${STATUS[st.status]}</div>` : ""}
  <div class="card" style="padding:12px 16px;font-size:14px;line-height:2"><b>الحفظ السابق:</b> ${(st.priorJuz || []).length ? "الأجزاء " + esc(st.priorJuz.join("، ")) : "—"}<br><b>الحفظ الجديد في هذا المستوى:</b> ${(st.progress?.hifzJuz || []).length ? "الأجزاء " + esc(st.progress.hifzJuz.join("، ")) : "لم يكتمل جزء بعد"}</div>
  <h2>شروط اجتياز المستوى</h2>
  <div class="card list">${pc.items.map((i) => `<div class="item"><span class="t">${esc(i.label)}</span>${i.ok ? '<span class="chip">تم ✓</span>' : '<span class="chip gray">لم يكتمل بعد</span>'}</div>`).join("")}</div>
  <h2>المسارات</h2>
  <div class="card list">${TRACKS.map((t) => {
    const a = avgOf(t.k), pct = trackPct(st, t.k);
    return `<div class="item" style="flex-direction:column;align-items:stretch;gap:6px"><div class="row" style="justify-content:space-between"><div class="t">${t.n}</div><div class="row">${st.trackDone?.[t.k] ? '<span class="chip">المتطلبات ✓</span>' : ""}${st.testPassed?.[t.k] ? '<span class="chip">الاختبار ✓</span>' : passRulesOf(d.settings)[t.k]?.test ? '<span class="chip gray">الاختبار لم يُجتز بعد</span>' : ""}</div></div>
      <div class="row" style="flex-wrap:nowrap"><div class="pbar" style="flex:1;max-width:none;margin:0"><em style="width:${pct}%"></em></div><b style="font-size:14px">${pct}٪</b></div>
      <div class="s">${a === null ? "لا تسجيلات بعد" : "متوسط آخر الدرجات: " + a}</div></div>`;
  }).join("")}</div>`
}

export function levelsHTML(st, C) {
  const lv = st.level || 1, khatm = st.status === "khatm" || st.khatm;
  return `<div class="card lvl">${LEVELS.map((n, i) => {
    const h = (st.history || []).find((x) => +x.level === i + 1 && x.result !== "fail");
    const state = h || (khatm && i === 6) ? "done" : i + 1 === lv ? "cur" : i + 1 < lv ? "done" : "next";
    const dn = TRACKS.filter((t) => st.trackDone?.[t.k]).length;
    const L = C?.levels?.[i];
    return `<div class="lv ${state}"><i>${state === "done" ? "✓" : i + 1}</i><div style="flex:1"><b>المستوى ${n}${L ? ": " + esc(L.title) : ""}</b><span>الأجزاء ${L ? esc(L.juz.join("، ")) : LEVEL_JUZ[i]} · 4 أشهر</span>${L ? `<span>المتن: ${esc(L.matn)} · الشرح: ${esc(L.field)}</span>` : ""}
      ${state === "cur" ? `<div class="pbar"><em style="width:${dn * 25}%"></em></div><span>${dn} من 4 مسارات مكتملة</span>` : ""}
      ${state === "done" && h ? `<span>اعتُمد في ${esc(fmtDate(h.approvedAt))}</span>` : ""}</div>
      ${state === "done" && h ? `<a class="btn ghost sm" href="certificate.html?sid=${st.id}&lv=${i + 1}">الشهادة</a>` : state === "cur" ? '<span class="chip">الحالي</span>' : ""}</div>`;
  }).join("")}</div>${C ? tarbiyaHTML(C, khatm ? 7 : lv) : ""}<div class="small muted">مدة كل مستوى 4 أشهر (16 أسبوعاً)، ولا يكتمل بمرور المدة، بل باجتياز شروطه واعتماد المشرف.</div>`;
}

function tarbiyaHTML(C, lv) {
  const T = C.tarbiya.filter((t) => t.level === lv);
  if (!T.length) return "";
  return `<h2>الدروس التربوية في المستوى ${LEVELS[lv - 1]}</h2><div class="card scroll"><table class="tgv"><thead><tr><th>الشهر</th>${["الفقه والعبادات", "الأخلاق", "الآداب والسلوك", "السيرة"].map((a, i) => `<th>الأسبوع ${i + 1}<br><small>${a}</small></th>`).join("")}</tr></thead><tbody>${[1, 2, 3, 4].map((m) => `<tr><td>${m}</td>${[1, 2, 3, 4].map((w) => `<td>${esc(T.find((t) => t.month === m && t.week === w)?.title || "—")}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

export function sessionsHTML(d) {
  if (!d.sessions.length) return '<div class="card empty">لا توجد جلسات مسجلة بعد.</div>';
  return d.sessions.slice(0, 15).map((x) => `<div class="card e">
    <div class="row" style="justify-content:space-between"><b>${esc(x.date)}</b><span class="chip ${x.attendance === "absent" ? "warn" : ""}">${ATTEND[x.attendance] || ""}</span></div>
    ${Object.entries(x.tracks || {}).map(([k, t]) => `<div>${esc(trackName(k))}: ${t.parts.map((p) => esc([p.topic, p.from && p.to ? p.from + " – " + p.to : p.from, p.kind, p.hw && "الواجب: " + p.hw, p.und && "الفهم: " + p.und, p.part && "المشاركة: " + p.part, p.task && "التكليف: " + p.task].filter(Boolean).join(" · "))).filter(Boolean).join("، ")} ${t.score !== null ? `· <b>${t.score}</b> ${esc(t.grade)}` : ""}</div>`).join("")}
    ${x.note ? `<div class="note">${esc(x.note)}</div>` : ""}
    <div class="muted small">المعلم: ${esc(x.teacherName)}</div></div>`).join("");
}

export function materialsHTML(d) {
  if (!d.materials.length) return '<div class="card empty">لم تُضف مواد لهذا المستوى بعد.</div>';
  return d.materials.map((m) => {
    const links = `${m.video ? `<a class="btn pri sm" href="${esc(m.video)}" target="_blank" rel="noopener">▶ شاهد الفيديو</a>` : ""}${m.pdf ? `<a class="btn out sm" href="${esc(m.pdf)}" target="_blank" rel="noopener">📄 افتح الملف PDF</a>` : ""}`;
    return `<div class="card mat"><div class="mh"><span class="chip gray">${esc(trackName(m.track))}</span><b>${esc(m.title)}</b></div>${links ? `<div class="row ml">${links}</div>` : ""}${m.body ? `<details><summary class="small">النص</summary><div class="body">${esc(m.body).replace(/\n/g, "<br>")}</div></details>` : ""}</div>`;
  }).join("");
}

export function quizzesHTML(d, canTake) {
  if (!d.quizzes.length) return '<div class="card empty">لا توجد اختبارات لهذا المستوى بعد.</div>';
  return d.quizzes.map((q) => {
    const r = d.results.filter((x) => x.quizId === q.id);
    const best = r.length ? Math.max(...r.map((x) => x.score)) : null;
    return `<div class="card item"><div><div class="t">${esc(q.title)}</div><div class="s">${esc(trackName(q.track))} · ${q.questions?.length || 0} أسئلة${best !== null ? ` · أفضل نتيجة: <b>${best}٪</b> (${r.length} محاولة)` : ""}</div></div>
      ${canTake ? `<button class="btn pri sm" data-quiz="${q.id}">${r.length ? "أعد الاختبار" : "ابدأ"}</button>` : best === null ? '<span class="chip gray">لم يُختبر</span>' : ""}</div>`;
  }).join("");
}

export function messagesHTML(d, me) {
  const list = d.messages.length ? d.messages.map((m) => `<div class="msgb ${m.fromUid === me.uid ? "mine" : ""}"><div class="who">${esc(m.fromName)} · ${esc({ teacher: "المعلم", guardian: "ولي الأمر", student: "الطالب", supervisor: "المشرف" }[m.fromRole] || "")}</div>${esc(m.text).replace(/\n/g, "<br>")}<div class="when">${fmtDate(m.createdAt)}</div></div>`).join("") : '<div class="muted small" style="text-align:center;padding:16px">لا توجد رسائل بعد. اكتب للمعلم أي سؤال أو ملاحظة.</div>';
  return `<div class="card chat"><div class="msgs" id="msgs">${list}</div>
    <form class="send" id="sendForm"><textarea id="msgText" rows="2" placeholder="اكتب رسالتك للمعلم"></textarea><button class="btn pri sm">إرسال</button></form></div>`;
}

export async function sendMessage(st, me, text) {
  const participants = [...new Set([st.uid, st.guardianUid, ...(st.teacherIds || [])].filter(Boolean))];
  return addDoc(collection(db, "messages"), {
    studentId: st.id, participants, fromUid: me.uid, fromName: me.name || "", fromRole: me.role, text: text.slice(0, 2000), createdAt: serverTimestamp()
  });
}

// تشغيل اختبار
export function runQuiz(q, st, me, onDone) {
  const dlg = $("dQuiz");
  let i = 0; const ans = [];
  const draw = () => {
    if (i >= q.questions.length) {
      const right = q.questions.filter((x, k) => +ans[k] === +x.answer).length;
      const score = Math.round((right / q.questions.length) * 100);
      dlg.querySelector(".dlg").innerHTML = `<h3>${esc(q.title)}</h3><div class="result"><b>${score}٪</b><span>${right} من ${q.questions.length} إجابات صحيحة</span></div>
        ${q.questions.map((x, k) => `<div class="small ${+ans[k] === +x.answer ? "ok" : "bad"}">${k + 1}. ${esc(x.q)} — ${+ans[k] === +x.answer ? "✓" : "الصواب: " + esc(x.options[x.answer])}${x.ref ? ` <span class="muted">(${esc(x.ref)})</span>` : ""}</div>`).join("")}
        <button class="btn pri" id="qClose">إغلاق</button>`;
      dlg.querySelector("#qClose").onclick = () => dlg.close();
      addDoc(collection(db, "quizResults"), { quizId: q.id, quizTitle: q.title, studentId: st.id, studentUid: st.uid, guardianUid: st.guardianUid || null, teacherIds: st.teacherIds || [], score, answers: ans, createdAt: serverTimestamp() })
        .then(onDone).catch(() => toast("تعذّر حفظ النتيجة", true));
      return;
    }
    const x = q.questions[i];
    dlg.querySelector(".dlg").innerHTML = `<div class="row" style="justify-content:space-between"><h3>${esc(q.title)}</h3><span class="chip gray">${i + 1} / ${q.questions.length}</span></div>
      <div class="qq">${esc(x.q)}</div><div class="opts">${x.options.map((o, k) => `<button type="button" class="btn ghost" data-o="${k}">${esc(o)}</button>`).join("")}</div>
      <button class="btn ghost sm" id="qCancel">إلغاء الاختبار</button>`;
    dlg.querySelector(".opts").onclick = (e) => { const b = e.target.closest("[data-o]"); if (!b) return; ans[i] = +b.dataset.o; i++; draw(); };
    dlg.querySelector("#qCancel").onclick = () => dlg.close();
  };
  draw(); dlg.showModal();
}

export const PORTAL_CSS = `
.idcard{display:flex;align-items:center;gap:12px;padding:12px 16px;text-decoration:none;color:inherit;background:linear-gradient(135deg,#FBF8F1,#fff);border-color:#E6D3A3}.idcard>span{font-size:28px}.idcard div{flex:1}.idcard b{display:block}.idcard small{color:var(--mute);font-size:13px}.idcard em{font-style:normal;color:#A77C1F;font-weight:700}
.tgv{width:100%;border-collapse:collapse;font-size:14px;min-width:560px}.tgv th{font-size:12px;color:var(--mute);font-weight:500;padding:8px;text-align:start;border-bottom:1px solid var(--line)}.tgv th small{font-weight:700;color:var(--gd)}.tgv td{padding:9px 8px;border-bottom:1px solid #EEF1EF}.tgv td:first-child{color:var(--mute);width:3em}.scroll{overflow-x:auto}
.lvl{display:flex;flex-direction:column}.lv{display:flex;gap:12px;align-items:center;padding:14px 16px;border-bottom:1px solid #EEF1EF}.lv:last-child{border:0}
.lv i{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-weight:700;background:#EEF1EF;color:var(--mute);flex:none}
.lv.done i{background:var(--g);color:#fff}.lv.cur{background:#F3FAF6}.lv.cur i{background:#C9A646;color:#fff}.lv.next{opacity:.6}
.lv b{display:block}.lv span{display:block;font-size:13px;color:var(--mute)}.pbar{height:6px;background:#E6EAE8;border-radius:3px;margin:6px 0 2px;overflow:hidden;max-width:240px}.pbar em{display:block;height:100%;background:var(--g)}
.head{background:var(--g);color:#fff}.head .wrap{display:flex;justify-content:space-between;align-items:center;min-height:64px;gap:10px}
.head b{display:block;font-size:18px}.head small{opacity:.85;font-size:12px}
.head .row a,.head .row button{background:transparent;color:#fff;border:1px solid rgba(255,255,255,.5);min-height:40px;padding:0 14px;border-radius:10px;font:inherit;cursor:pointer;display:inline-flex;align-items:center}
main.wrap{padding-top:18px;padding-bottom:48px;display:flex;flex-direction:column;gap:14px}
h2{font-size:18px;margin:6px 0 0}
.kids:empty{display:none}.kids{display:flex;gap:8px;overflow-x:auto}.kids button,.ptabs button{flex:none;min-height:42px;padding:0 16px;border-radius:99px;border:1px solid #C9D0CC;background:#fff;font:inherit;font-size:14px;cursor:pointer}
.kids button.on,.ptabs button.on{background:var(--g);border-color:var(--g);color:#fff}
.ptabs{display:flex;gap:8px;overflow-x:auto;position:sticky;top:0;background:var(--bg);padding:6px 0;z-index:3}
.hero2{padding:18px;display:flex;justify-content:space-between;align-items:center;gap:14px;background:linear-gradient(135deg,#0F6B4F,#0A4E3A);color:#fff;border:0}
.hero2 small{opacity:.85;font-size:13px}.hero2 b{display:block;font-size:24px;margin:2px 0}.hero2 span{font-size:13px;opacity:.9}
.ring{--p:0;width:92px;height:92px;border-radius:50%;background:conic-gradient(#C9A646 calc(var(--p)*1%),rgba(255,255,255,.2) 0);display:grid;place-items:center;align-content:center;flex:none;position:relative}
.ring::before{content:"";position:absolute;inset:8px;border-radius:50%;background:#0D5D45}
.ring span,.ring small{position:relative;line-height:1.1;text-align:center}.ring span{font-size:22px;font-weight:700}.ring small{font-size:10px;opacity:.85}
.stats3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.stats3 div{padding:14px}.stats3 b{display:block;font-size:24px}.stats3 span{font-size:12px;color:var(--mute)}
.list{display:flex;flex-direction:column}.item{padding:13px 16px;border-bottom:1px solid #EEF1EF;display:flex;justify-content:space-between;gap:12px;align-items:center}.item:last-child{border:0}
.item .t{font-weight:700}.item .s{font-size:13px;color:var(--mute)}
.e{padding:14px;font-size:14px;display:flex;flex-direction:column;gap:4px}.note{background:#FBF6E6;border-radius:8px;padding:6px 10px;font-size:13px}
.empty{padding:26px 16px;text-align:center;color:var(--mute)}
.mat{padding:14px 16px;display:flex;flex-direction:column;gap:10px}.mat .mh{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.mat .mh b{font-size:16px}.mat summary{cursor:pointer;color:var(--g)}.mat .body{padding-top:8px;line-height:2}
.chat{display:flex;flex-direction:column}.msgs{display:flex;flex-direction:column;gap:8px;padding:14px;max-height:60vh;overflow:auto}
.msgb{background:#EEF1EF;border-radius:12px;padding:8px 12px;max-width:85%;align-self:flex-start;font-size:14px}.msgb.mine{background:var(--gl);align-self:flex-end}
.msgb .who{font-size:11px;color:var(--mute)}.msgb .when{font-size:10px;color:var(--mute);text-align:left}
.send{display:flex;gap:8px;padding:10px;border-top:1px solid var(--line);align-items:flex-end}.send textarea{flex:1;min-height:48px}
dialog{border:0;border-radius:16px;padding:0;width:min(560px,94vw);max-height:92vh}dialog::backdrop{background:rgba(10,20,15,.5)}
.dlg{padding:20px;display:flex;flex-direction:column;gap:14px}.dlg h3{margin:0;font-size:18px}
.qq{font-size:18px;font-weight:700;line-height:1.8}.opts{display:flex;flex-direction:column;gap:8px}.opts .btn{justify-content:flex-start;font-weight:500}
.result{text-align:center;padding:10px}.result b{display:block;font-size:44px;color:var(--g)}.ok{color:var(--gd)}.bad{color:var(--bad)}
.view{display:none;flex-direction:column;gap:12px}.view.on{display:flex}
`;

// بطاقة «هذا الأسبوع» من تقويم الدورة
import { cycleWeeks, cycleEnd, currentWeek, fmtShort, ymd, EVENT_TYPES, ARTS } from "./curriculum.js?v=20261209t";
import { getDocs as _gd, query as _q, collection as _c, where as _w } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";
export async function loadCycleFor(halaqaId, level) {
  if (!halaqaId) return null;
  const cs = (await _gd(_q(_c(db, "cycles"), _w("halaqaIds", "array-contains", halaqaId))).catch(() => ({ docs: [] }))).docs.map((d) => ({ id: d.id, ...d.data() }));
  const today = ymd(new Date());
  const pool = cs.filter((c) => !level || c.level === level);
  const c = pool.find((c) => today >= c.start && today <= cycleEnd(c)) || pool.filter((c) => c.start > today).sort((a, b) => a.start.localeCompare(b.start))[0] || null;
  if (!c) return null;
  const ev = (await _gd(_q(_c(db, "events"), _w("cycleId", "==", c.id))).catch(() => ({ docs: [] }))).docs.map((d) => d.data());
  return { cycle: c, events: ev };
}
export function weekCardHTML(cy, C, title) {
  if (!cy) return "";
  const { cycle: c, events } = cy, today = ymd(new Date());
  const w = currentWeek(c);
  const trN = (k) => TRACKS.find((t) => t.k === k)?.n || "";
  const evHTML = (e) => `<div class="evl ${e.type}"><b>${EVENT_TYPES[e.type] || ""}${e.track ? " · " + esc(trN(e.track)) : ""}</b> ${e.link ? `<a href="${esc(e.link)}" target="_blank" rel="noopener">${esc(e.title)}</a>` : esc(e.title)} <span>${fmtShort(e.date)}</span>${e.note ? `<small>${esc(e.note)}</small>` : ""}</div>`;
  if (!w) {
    return `<div class="card wkc"><div class="wkh"><b>${esc(title || c.name || "دورة المستوى")}</b><span class="chip gray">${today < c.start ? "تبدأ " + fmtShort(c.start) : "انتهت الدورة"}</span></div></div>`;
  }
  const t = (C?.tarbiya || []).find((x) => x.level === c.level && x.month === w.month && x.week === w.week);
  const thisWeek = events.filter((e) => e.date >= w.from && e.date <= w.to).sort((a, b) => a.date.localeCompare(b.date));
  const soon = events.filter((e) => e.date > w.to && (e.type === "test" || e.type === "assignment")).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
  return `<div class="card wkc">
    <div class="wkh"><b>${esc(title || "هذا الأسبوع")}</b><span class="chip">الأسبوع ${w.n} من 16 · الشهر ${w.month}</span></div>
    <div class="small muted">${fmtShort(w.from)} – ${fmtShort(w.to)}</div>
    ${t ? `<div class="tw"><small>الدرس التربوي · ${esc(ARTS[w.week - 1])}</small><b>${esc(t.title)}</b></div>` : ""}
    ${thisWeek.length ? `<div class="evs">${thisWeek.map(evHTML).join("")}</div>` : '<div class="small muted">لا مواعيد أخرى هذا الأسبوع.</div>'}
    ${soon.length ? `<div class="small" style="font-weight:700;margin-top:4px">قريباً</div><div class="evs">${soon.map(evHTML).join("")}</div>` : ""}
  </div>`;
}
export const WEEK_CSS = `.wkc{padding:16px;display:flex;flex-direction:column;gap:8px}.wkh{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}.wkh b{font-size:16px}
.tw{background:#FBF6E6;border-radius:10px;padding:10px 12px}.tw small{display:block;color:#8A6D1E;font-weight:700;font-size:12px}.tw b{font-size:16px}
.evs{display:flex;flex-direction:column;gap:6px}.evl{border-inline-start:4px solid #C9D0CC;background:#F7F9F8;border-radius:8px;padding:8px 10px;font-size:14px}
.evl span{color:var(--mute);font-size:12px;margin-inline-start:6px}.evl small{display:block;color:var(--mute)}.evl.test{border-color:var(--bad)}.evl.tasmee{border-color:var(--g)}.evl.assignment{border-color:#C98A2B}.evl.lesson{border-color:#1D4E89}`;
