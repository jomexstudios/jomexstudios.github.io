// Carrera profesional: niveles, ascensos con prueba, advertencias proporcionadas y despido.
// Un único fallo nunca provoca un despido: hacen falta advertencias acumuladas y rendimiento bajo reiterado.
import { getTrack, getProfession } from '../data/professions.js';
import { getCompany } from '../data/companies.js';
import { avg } from '../core/util.js';
import { masteredCount } from './skills.js';

export function salaryFor(career) {
  const t = getTrack(career.professionId, career.trackId);
  const lvl = t.levels[Math.min(career.levelIndex, t.levels.length - 1)];
  const c = getCompany(career.companyId);
  return Math.round(lvl.salary * (c?.salaryMult || 1) / 50) * 50;
}
export const activeWarnings = (career, day) => career.warnings.filter((w) => !w.cleared && w.expiresDay > day);
export const recentDays = (save, k) => save.stats.days.filter((d) => d.mode === 'career' && d.companyId === save.career.companyId).slice(-k);

export function promotionStatus(save) {
  const c = save.career;
  const t = getTrack(c.professionId, c.trackId);
  if (!t || c.levelIndex >= t.levels.length - 1) return { possible: false, reason: 'Has alcanzado el nivel máximo de esta escala.' };
  const next = t.levels[c.levelIndex + 1];
  const req = next.req;
  const days = recentDays(save, Math.min(8, Math.max(3, c.daysAtLevel)));
  const avgScore = days.length ? avg(days, (d) => d.score) : 0;
  const mastered = masteredCount(save);
  const warns = activeWarnings(c, c.totalDays + 1).length;
  const checks = [
    { label: `${req.days} jornadas en el puesto`, ok: c.daysAtLevel >= req.days, value: `${c.daysAtLevel}/${req.days}` },
    { label: `Rendimiento medio reciente ≥ ${req.avg}`, ok: avgScore >= req.avg, value: Math.round(avgScore) },
    { label: `${req.mastered} habilidades dominadas`, ok: mastered >= req.mastered, value: `${mastered}/${req.mastered}` },
    { label: 'Sin advertencias activas', ok: warns === 0, value: warns ? `${warns} activa(s)` : 'Ninguna' },
  ];
  return { possible: true, next, checks, ready: checks.every((x) => x.ok), cooldown: c.promotionCooldownUntil && c.promotionCooldownUntil > c.totalDays };
}

// Se aplica al terminar cada jornada de carrera. Devuelve acontecimientos para mostrar y narrar.
export function applyCareerOutcome(save, evalRes, wd) {
  const c = save.career;
  const n = wd.n;
  const out = { warnings: [], cleared: [], promotion: null, promoted: null, dismissed: false, bossMessage: null };
  c.totalDays = n; c.daysAtLevel++; c.daysAtCompany++;

  // Advertencias proporcionadas.
  const last = recentDays(save, 3);
  const g = evalRes.grade;
  if (g === 'muymalo') out.warnings.push(addWarning(c, n, 'Evaluación muy negativa de la jornada.', 2));
  else if (g === 'malo') out.warnings.push(addWarning(c, n, 'Evaluación negativa de la jornada.', 1));
  else if (g === 'mediocre' && last.length >= 3 && last.every((d) => d.score < 70)) out.warnings.push(addWarning(c, n, 'Tres jornadas seguidas por debajo de lo esperado.', 1));
  // Rendimiento sostenido limpia advertencias.
  if (last.length >= 3 && last.every((d) => d.score >= 75)) {
    const w = activeWarnings(c, n + 1)[0];
    if (w) { w.cleared = true; w.clearedDay = n; out.cleared.push(w); }
  }
  // Despido: solo con advertencias acumuladas Y rendimiento bajo reiterado.
  const warnWeight = activeWarnings(c, n + 1).reduce((s, w) => s + w.severity, 0);
  const last5 = recentDays(save, 5);
  if (warnWeight >= 4 && last5.length >= 4 && avg(last5, (d) => d.score) < 52) { out.dismissed = true; return out; }

  // Ascenso: resultado de la prueba.
  if (c.promotion && c.promotion.testDay === n) {
    const test = wd.tasks.find((t) => t.promotionTest);
    const passed = test && test.status === 'done' && (test.firstScore ?? test.score) >= 0.75 && evalRes.score >= 70;
    if (passed) {
      const t = getTrack(c.professionId, c.trackId);
      c.levelIndex++; c.daysAtLevel = 0; c.salary = salaryFor(c);
      out.promoted = { title: t.levels[c.levelIndex].title, salary: c.salary };
      c.history.push({ day: n, event: 'promotion', title: out.promoted.title, companyId: c.companyId });
    } else {
      out.promotionFailed = true;
      c.promotionCooldownUntil = n + 4;
    }
    c.promotion = null;
  } else if (!c.promotion && !out.warnings.length) {
    const ps = promotionStatus(save);
    if (ps.possible && ps.ready && !ps.cooldown) {
      c.promotion = { target: c.levelIndex + 1, title: ps.next.title, proposedDay: n, testDay: n + 1 };
      out.promotion = c.promotion;
      save.world.pending.push({ type: 'promocion_prueba', dueDay: n + 1, payload: { title: ps.next.title } });
    }
  }
  return out;
}

function addWarning(c, day, reason, severity) {
  const w = { day, reason, severity, expiresDay: day + (severity >= 2 ? 15 : 10), cleared: false };
  c.warnings.push(w);
  return w;
}
export { addWarning };

export function hire(save, { companyId, professionId, levelIndex, trackId }) {
  const c = save.career;
  if (c.companyId && c.status === 'employed') c.history.push({ day: c.totalDays, event: 'leave', companyId: c.companyId, levelIndex: c.levelIndex });
  c.professionId = professionId; c.trackId = trackId || getProfession(professionId).tracks[0].id;
  c.companyId = companyId; c.levelIndex = levelIndex; c.status = 'employed'; c.daysAtCompany = 0; c.daysAtLevel = 0; c.promotion = null;
  c.warnings.forEach((w) => { if (!w.cleared) { w.cleared = true; w.clearedDay = c.totalDays; } });
  c.salary = salaryFor(c);
  c.history.push({ day: c.totalDays, event: 'hire', companyId, levelIndex, title: getTrack(professionId, c.trackId).levels[levelIndex].title });
  save.workday = null;
}
export function dismiss(save, reason) {
  const c = save.career;
  c.history.push({ day: c.totalDays, event: 'dismissal', companyId: c.companyId, levelIndex: c.levelIndex, reason });
  c.status = 'unemployed'; c.dismissals++; c.reputation = Math.max(0, c.reputation - 12); c.promotion = null;
  c.lastCompanyId = c.companyId; c.companyId = null;
}
export function resign(save) {
  const c = save.career;
  c.history.push({ day: c.totalDays, event: 'resignation', companyId: c.companyId, levelIndex: c.levelIndex });
  c.status = 'unemployed'; c.lastCompanyId = c.companyId; c.companyId = null; c.promotion = null; save.workday = null;
}
