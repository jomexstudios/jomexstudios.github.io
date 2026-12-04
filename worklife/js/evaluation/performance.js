// Evaluación de la jornada en 8 dimensiones. Programación tradicional, sin IA.
import { avg, clamp, round2 } from '../core/util.js';

export const DIMENSIONS = [
  { id: 'precision', name: 'Precisión', w: 0.2 }, { id: 'calidad', name: 'Calidad', w: 0.15 }, { id: 'tiempo', name: 'Tiempo', w: 0.1 }, { id: 'profesionalidad', name: 'Profesionalidad', w: 0.1 },
  { id: 'resolucion', name: 'Resolución', w: 0.1 }, { id: 'priorizacion', name: 'Priorización', w: 0.15 }, { id: 'comunicacion', name: 'Comunicación', w: 0.1 }, { id: 'procedimientos', name: 'Procedimientos', w: 0.1 },
];
export const GRADES = [
  { id: 'excelente', name: 'Excelente', min: 85, color: 'success' }, { id: 'bueno', name: 'Bueno', min: 70, color: 'accent' }, { id: 'mediocre', name: 'Mediocre', min: 55, color: 'warning' },
  { id: 'malo', name: 'Malo', min: 40, color: 'danger' }, { id: 'muymalo', name: 'Muy malo', min: 0, color: 'danger' },
];
export const gradeFor = (score) => GRADES.find((g) => score >= g.min);
const OBJECTIVE = new Set(['journal', 'form', 'audit', 'reconcile', 'classify', 'select', 'order']);
const PROCEDURE_CONCEPTS = new Set(['factura_rectificativa', 'proteccion_datos', 'etica_gastos_personales', 'requisitos_factura', 'descuadre_caja', 'acreedores_410', 'mandato_sepa', 'cotejo_pedido_albaran', 'prioridad_pagos_publicos', 'plazos_fiscales', 'revision_documental']);
const PRIO_W = { urgente: 3, alta: 2, media: 1.2, baja: 0.6 };

export function evaluateDay(wd) {
  const done = wd.tasks.filter((t) => t.status === 'done');
  const visible = wd.tasks.filter((t) => !t.hiddenUntilIncident || t.unlocked);
  const notes = [];
  const pct = (x) => Math.round(clamp(x, 0, 1) * 100);

  const objective = done.filter((t) => OBJECTIVE.has(t.format));
  const precision = objective.length ? avg(objective, (t) => t.firstScore ?? t.score) : (done.length ? avg(done, (t) => t.score) : 0);

  const qualityPool = visible.filter((t) => t.status === 'done' || t.mandatory);
  const calidad = qualityPool.length ? avg(qualityPool, (t) => (t.status === 'done' ? t.score * (t.attempts > 1 ? 0.92 : 1) : 0)) : 0;

  const withDeadline = visible.filter((t) => t.deadline);
  const onTime = withDeadline.filter((t) => t.status === 'done' && t.completedAt <= t.deadline).length;
  let tiempo = withDeadline.length ? onTime / withDeadline.length : (done.length ? 0.85 : 0.3);
  if (wd.leftEarlyMinutes > 30) { tiempo -= 0.25; notes.push(`Saliste ${wd.leftEarlyMinutes} minutos antes del final de la jornada.`); }
  const efficient = done.filter((t) => t.realSeconds && t.realSeconds < t.estimate * 60 * 0.6).length;
  if (done.length) tiempo = tiempo * 0.85 + (efficient / done.length) * 0.15;

  const decisions = [];
  done.filter((t) => t.format === 'decision').forEach((t) => decisions.push(t.score));
  wd.incidents.filter((i) => i.resolved && i.score != null).forEach((i) => decisions.push(i.score));
  wd.meetings.filter((m) => m.status === 'attended' && m.score != null).forEach((m) => decisions.push(m.score));
  wd.emails.filter((e) => e.phishing).forEach((e) => decisions.push(e.replyScore ?? 0.3));
  const profesionalidad = decisions.length ? avg(decisions) : 0.75;

  const triggered = wd.incidents.filter((i) => i.triggered && !i.taskId);
  const resolucion = triggered.length ? avg(triggered, (i) => (i.resolved ? i.score ?? 0.5 : 0)) : 0.8;

  const important = visible.filter((t) => t.mandatory || t.priority === 'urgente' || t.priority === 'alta');
  const impScore = important.length ? important.filter((t) => t.status === 'done').length / important.length : 1;
  const urgentEmails = wd.emails.filter((e) => e.requiresReply && e.at <= wd.clock && (e.priority === 'alta' || e.priority === 'urgente'));
  const urgentAnswered = urgentEmails.length ? urgentEmails.filter((e) => e.replied).length / urgentEmails.length : 1;
  const expired = visible.filter((t) => t.status === 'expired');
  const lowDoneWhileHighExpired = expired.some((t) => PRIO_W[t.priority] >= 2) ? done.filter((t) => t.priority === 'baja').length : 0;
  const priorizacion = clamp(impScore * 0.65 + urgentAnswered * 0.35 - lowDoneWhileHighExpired * 0.08, 0, 1);
  if (lowDoneWhileHighExpired) notes.push('Dedicaste tiempo a tareas de prioridad baja mientras caducaban otras importantes.');

  const comms = [];
  done.filter((t) => t.format === 'compose').forEach((t) => comms.push(t.score));
  wd.emails.filter((e) => e.replied && e.replyScore != null && !e.phishing).forEach((e) => comms.push(e.replyScore));
  const needReply = wd.emails.filter((e) => e.requiresReply && e.at <= wd.clock);
  const ignored = needReply.filter((e) => !e.replied).length;
  wd.conversations.filter((c) => c.status === 'done').forEach(() => comms.push(0.9));
  let comunicacion = comms.length ? avg(comms) : 0.7;
  if (needReply.length) comunicacion = comunicacion * 0.75 + (1 - ignored / needReply.length) * 0.25;

  const procErrors = done.flatMap((t) => (t.result?.errors || []).filter((e) => PROCEDURE_CONCEPTS.has(e.concept)));
  const procedimientos = clamp(1 - procErrors.reduce((s, e) => s + (e.severity || 1) * 0.12, 0), 0, 1);

  const dims = { precision: pct(precision), calidad: pct(calidad), tiempo: pct(tiempo), profesionalidad: pct(profesionalidad), resolucion: pct(resolucion), priorizacion: pct(priorizacion), comunicacion: pct(comunicacion), procedimientos: pct(procedimientos) };
  const weighted = DIMENSIONS.reduce((s, d) => s + dims[d.id] * d.w, 0);
  const availableMin = wd.endClock - wd.startClock;
  const doneMinutes = done.reduce((s, t) => s + t.estimate, 0);
  const workFactor = clamp(0.5 + (doneMinutes / (availableMin * 0.6)) * 0.5, 0.5, 1);
  if (workFactor < 0.9) notes.push('El volumen de trabajo completado fue bajo para una jornada completa.');
  const score = Math.round(weighted * workFactor);
  const grade = gradeFor(score);
  return {
    score, grade: grade.id, gradeName: grade.name, dims, workFactor: round2(workFactor), notes,
    counts: { tasksDone: done.length, tasksTotal: visible.length, expired: expired.length, mandatoryMissed: visible.filter((t) => t.mandatory && t.status !== 'done').length, emailsIgnored: ignored, emailsAnswered: wd.emails.filter((e) => e.replied).length, incidents: triggered.length, incidentsResolved: triggered.filter((i) => i.resolved).length, meetingsMissed: wd.meetings.filter((m) => m.status === 'missed' && !m.optional).length, errors: done.reduce((s, t) => s + (t.result?.errors?.length || 0), 0) },
  };
}
