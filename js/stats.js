// حساب إحصائيات لوحة التحكم والتقارير (مشترك بين لوحة المشرف وصفحة التقرير)
import { TRACKS, LEVELS, trackPct, overallPct, STATUS } from "./common.js?v=20261209h";
import { cycleEnd, currentWeek, ymd, addDays, parseYmd } from "./curriculum.js?v=20261209h";

export function computeStats(S) {
  const today = ymd(new Date());
  const all = S.students.filter((s) => s.status !== "archived");
  const active = all.filter((s) => !s.status || s.status === "active" || s.status === "failed");
  const ses = S.sessions || [];
  const teachers = S.users.filter((u) => u.role === "teacher");
  const viewers = S.users.filter((u) => u.role === "viewer");
  const cycles = S.cycles || [];

  // الدورة الجارية لكل طالب (حسب حلقته ومستواه) والتقدم المتوقع حتى الآن
  const cycleOf = (s) => cycles.find((c) => (c.halaqaIds || []).includes(s.halaqaId) && c.level === (s.level || 1) && today >= c.start && today <= cycleEnd(c));
  const expectedOf = (s) => { const c = cycleOf(s); const w = c && currentWeek(c); return w ? Math.round((w.n / 16) * 100) : null; };

  const rows = all.map((s) => {
    const my = ses.filter((x) => x.studentId === s.id);
    const present = my.filter((x) => x.attendance !== "absent").length;
    const att = my.length ? Math.round((present / my.length) * 100) : null;
    const sc = my.flatMap((x) => Object.values(x.tracks || {}).map((t) => t.score).filter((v) => v !== null && v !== undefined && v !== ""));
    const avg = sc.length ? Math.round(sc.reduce((a, b) => a + +b, 0) / sc.length) : null;
    const pct = overallPct(s), exp = expectedOf(s);
    const reasons = [];
    if (exp !== null && pct < exp - 25) reasons.push(`الإنجاز ${pct}٪ والمتوقع ${exp}٪`);
    if (att !== null && my.length >= 3 && att < 70) reasons.push(`الحضور ${att}٪`);
    if (avg !== null && avg < 60) reasons.push(`متوسط الدرجات ${avg}`);
    if (!s.lastSession || (Date.now() / 1000 - s.lastSession.seconds) >= 14 * 86400) reasons.push("بلا رصد منذ أسبوعين");
    return { s, pct, exp, att, avg, sessions: my.length, reasons, tracks: Object.fromEntries(TRACKS.map((t) => [t.k, trackPct(s, t.k)])) };
  });

  const isOn = (r) => !r.s.status || r.s.status === "active" || r.s.status === "failed";
  const top = rows.filter((r) => isOn(r) && (r.pct > 0 || r.avg !== null))
    .sort((a, b) => b.pct - a.pct || (b.avg ?? 0) - (a.avg ?? 0)).slice(0, 5);
  const weak = rows.filter((r) => isOn(r) && r.reasons.length).sort((a, b) => b.reasons.length - a.reasons.length).slice(0, 10);

  const byLevel = LEVELS.map((name, i) => {
    const lv = rows.filter((r) => (r.s.level || 1) === i + 1 && isOn(r));
    return { n: i + 1, name, count: lv.length, pct: lv.length ? Math.round(lv.reduce((a, r) => a + r.pct, 0) / lv.length) : null };
  });

  const present = ses.filter((x) => x.attendance !== "absent").length;
  const attAll = ses.length ? Math.round((present / ses.length) * 100) : null;
  const absent = ses.filter((x) => x.attendance === "absent").length;

  const upcoming = (S.events || []).filter((e) => e.type === "test" && e.date >= today && e.date <= addDays(today, 21)).sort((a, b) => a.date.localeCompare(b.date));
  const ending = cycles.filter((c) => today >= c.start && today <= cycleEnd(c)).map((c) => ({ c, left: Math.round((parseYmd(cycleEnd(c)) - parseYmd(today)) / 86400000) }))
    .filter((x) => x.left <= 21).sort((a, b) => a.left - b.left);

  const statusCount = Object.fromEntries(Object.keys(STATUS).map((k) => [k, all.filter((s) => (s.status || "active") === k).length]));

  return {
    kpi: { students: all.length, active: active.length, teachers: teachers.length, viewers: viewers.length, att: attAll, absent, sessions: ses.length,
      avgPct: rows.filter(isOn).length ? Math.round(rows.filter(isOn).reduce((a, r) => a + r.pct, 0) / rows.filter(isOn).length) : null },
    statusCount, byLevel, top, weak, upcoming, ending, rows
  };
}
