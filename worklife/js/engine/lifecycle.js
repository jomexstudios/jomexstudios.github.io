// Ciclo de vida de la jornada: fichar entrada, fichar salida y consecuencias a largo plazo.
import { generateWorkday, DAY_START } from './workday.js';
import { ctxFor, applyEffects, addMemory, processClock, charState } from './actions.js';
import { evaluateDay } from '../evaluation/performance.js';
import { applyCareerOutcome, dismiss, addWarning } from '../progression/career.js';
import { applyDayEconomy, payAccruedOnExit } from '../progression/economy.js';
import { checkAchievements } from '../progression/achievements.js';
import { charIdFor } from './context.js';
import { clockStr } from '../core/util.js';

export function clockIn(save) {
  if (save.workday && save.workday.status === 'active') return save.workday;
  const wd = generateWorkday(save);
  save.workday = wd;
  const ctx = ctxFor(save);
  // Efectos de acontecimientos pendientes aplicados al llegar.
  for (const ap of wd.appliedPending) {
    if (ap.relation) applyEffects(save, ctx, { relation: ap.relation });
    if (ap.warning) { const w = addWarning(save.career, wd.n, ap.warning.reason, ap.warning.severity); wd.log.push({ at: DAY_START, type: 'warning', text: 'Advertencia registrada: ' + w.reason }); }
    if (ap.memory) { const id = charIdFor(ap.memory.who, ctx); if (id) addMemory(save, id, wd.n, ap.memory.text, ap.memory.weight); }
  }
  save.world.pending = (save.world.pending || []).filter((p) => p.dueDay > wd.n);
  if (wd.bonusMinutes) wd.log.push({ at: DAY_START, type: 'info', text: `Ventaja de ${wd.bonusMinutes} min gracias a la ayuda de un compañero.` });
  processClock(save);
  return wd;
}

export function clockOut(save) {
  const wd = save.workday;
  if (!wd || wd.status !== 'active') return null;
  const ctx = ctxFor(save);
  const n = wd.n;
  wd.leftEarlyMinutes = Math.max(0, wd.endClock - wd.clock - wd.bonusMinutes);
  // Lo que no se hizo caduca.
  for (const t of wd.tasks) if (t.status === 'pending' && (!t.hiddenUntilIncident || t.unlocked) && t.deadline && t.deadline <= wd.endClock) t.status = 'expired';
  const evalRes = evaluateDay(wd);
  wd.status = 'finished';
  wd.evaluation = evalRes;

  // Continuidad: correos sin respuesta, plazos incumplidos y conversaciones ignoradas.
  const consequences = [];
  const unanswered = wd.emails.filter((e) => e.requiresReply && !e.replied && e.at <= wd.clock && !e.followupOf && (e.priority === 'alta' || e.priority === 'urgente' || e.priority === 'media'));
  for (const e of unanswered.slice(0, 2)) {
    save.world.pending.push({ type: 'followup_unanswered', dueDay: n + 1, payload: { from: e.fromKey || (e.partyId ? { party: e.partyId } : e.from), fromRole: e.fromKey, partyId: e.partyId, subject: e.subject, emailId: e.id, reply: e.reply } });
    consequences.push(`${e.from?.name || 'Un remitente'} volverá a reclamar tu respuesta a «${e.subject}».`);
    applyEffects(save, ctx, { relation: { [e.fromKey || 'party']: -3 } }, { partyId: e.partyId, reason: `No respondiste a «${e.subject}».` });
    save.stats.emailsIgnored++;
  }
  const followIgnored = wd.emails.filter((e) => e.followupOf && !e.replied);
  if (followIgnored.length) { addWarning(save.career, n, 'Correos reclamados que siguen sin respuesta.', 1); consequences.push('Has dejado sin responder un correo que ya te habían reclamado: queda registrado.'); }
  const missed = wd.tasks.filter((t) => t.status === 'expired' && (t.mandatory || t.priority !== 'baja'));
  if (missed.length) {
    save.world.pending.push({ type: 'boss_deadline_missed', dueDay: n + 1, payload: { title: missed[0].title } });
    consequences.push(`${ctx.cast.boss.first} te pedirá explicaciones por «${missed[0].title}».`);
    missed.forEach((t) => { applyEffects(save, ctx, { relation: { boss: t.mandatory ? -3 : -1 } }); });
  }
  wd.conversations.filter((c) => c.status === 'active').forEach((c) => applyEffects(save, ctx, { relation: { [c.with]: -1 } }));
  wd.incidents.filter((i) => i.triggered && !i.resolved && !i.taskId).forEach((i) => consequences.push(`Quedó sin atender: ${i.title}.`));
  if (save.workday.corrections.some((c) => c.severity >= 3)) addMemory(save, ctx.cast.boss.id, n, `Tuvo que corregirte un error importante en la jornada ${n}.`, -2);
  if (evalRes.grade === 'excelente') addMemory(save, ctx.cast.boss.id, n, `Hiciste una jornada excelente (${evalRes.score}).`, 2);
  if (evalRes.score >= 90) save.world.pending.push({ type: 'felicitacion', dueDay: n + 1, payload: { from: 'boss', body: `{me.first}, quería decirte que ayer hiciste un trabajo excelente. Sigue así.\n\n{boss.first}` } });

  // Registro estadístico.
  const dayRec = { n, mode: 'career', date: wd.dateISO, companyId: wd.companyId, professionId: wd.professionId, levelIndex: wd.levelIndex, difficulty: wd.difficulty, score: evalRes.score, grade: evalRes.grade, dims: evalRes.dims, tasksDone: evalRes.counts.tasksDone, tasksTotal: evalRes.counts.tasksTotal, errors: evalRes.counts.errors, realMinutes: Math.round(wd.activeMs / 60000), xp: 0, at: Date.now() };
  save.stats.days.push(dayRec);
  if (save.stats.days.length > 400) save.stats.days.shift();

  // XP de calidad (no por acumulación).
  const gradeF = { excelente: 1.5, bueno: 1, mediocre: 0.45, malo: 0.15, muymalo: 0 }[evalRes.grade];
  const taskXp = wd.tasks.filter((t) => t.status === 'done' && t.score >= 0.7).reduce((s, t) => s + t.reward * t.score, 0);
  const xp = Math.round((60 * (1 + 0.25 * (wd.difficulty - 1)) + taskXp) * gradeF);
  save.career.xp += xp; dayRec.xp = xp;
  save.career.reputation = Math.max(0, Math.min(100, save.career.reputation + ({ excelente: 2, bueno: 0.6, mediocre: -0.5, malo: -1.5, muymalo: -3 }[evalRes.grade])));

  // Carrera, economía y logros.
  const career = applyCareerOutcome(save, evalRes, wd);
  const economy = applyDayEconomy(save, evalRes, n);
  if (career.dismissed) {
    payAccruedOnExit(save, n, 'despido');
    dismiss(save, 'Rendimiento insuficiente reiterado con advertencias acumuladas.');
  }
  const achievements = checkAchievements(save, { day: dayRec });
  save.world.recentTemplates = [...(save.world.recentTemplates || []), ...wd.tasks.map((t) => t.templateId)].slice(-20);
  const bossMsg = bossMessage(evalRes, career, ctx, save);
  const report = { n, evaluation: evalRes, xp, economy, career, achievements, consequences, bossMsg, clockOut: clockStr(wd.clock), tasks: wd.tasks.map((t) => ({ title: t.title, status: t.status, score: t.score, priority: t.priority, mandatory: t.mandatory, review: t.review })), corrections: wd.corrections.length };
  save.world.lastReport = report;
  save.workday = null;
  return report;
}

function bossMessage(ev, career, ctx, save) {
  const b = ctx.cast.boss;
  const rel = charState(save, b.id, 'boss').relation;
  if (career.dismissed) return { from: b, kind: 'despido', text: `${ctx.me.first}, siento comunicarte que la empresa ha decidido prescindir de tus servicios. Hemos hablado varias veces de los resultados y de las advertencias. Te deseo lo mejor: estoy segura de que aprenderás de esto.` };
  if (career.promoted) return { from: b, kind: 'ascenso', text: `¡Enhorabuena, ${ctx.me.first}! Has superado la evaluación: a partir de mañana eres ${career.promoted.title}. Te lo has ganado.` };
  if (career.promotion) return { from: b, kind: 'propuesta', text: `${ctx.me.first}, llevas un tiempo trabajando muy bien. Voy a proponerte para el puesto de ${career.promotion.title}. Mañana tendrás un caso de evaluación.` };
  if (career.promotionFailed) return { from: b, kind: 'corrige', text: 'La prueba de ascenso no ha salido como esperaba. No pasa nada: sigue trabajando y en unos días lo volvemos a intentar.' };
  if (career.warnings.length) return { from: b, kind: 'advierte', text: `${ctx.me.first}, la jornada de hoy no ha estado al nivel. Queda registrada una advertencia: ${career.warnings[0].reason} Necesito ver una mejora clara.` };
  if (ev.grade === 'excelente') return { from: b, kind: 'felicita', text: rel > 40 ? `Gran día, ${ctx.me.first}. Se nota que vas cogiendo confianza: así da gusto.` : `Muy buen trabajo hoy, ${ctx.me.first}.` };
  if (ev.grade === 'bueno') return { from: b, kind: 'normal', text: 'Buen trabajo. Revisa los comentarios de las correcciones para seguir mejorando.' };
  return { from: b, kind: 'corrige', text: `${ctx.me.first}, hoy has tenido dificultades. Repasa los errores en «Mi evolución» y organiza mejor las prioridades al fichar.` };
}
