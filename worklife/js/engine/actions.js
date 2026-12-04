// Operaciones de la jornada en curso. Todas son funciones puras sobre la partida (save),
// lo que permite reproducirlas en el servidor para validar puntuaciones.
import { createRng } from '../core/rng.js';
import { clamp, clockStr, normalizeText } from '../core/util.js';
import { buildContext, charIdFor } from './context.js';
import { validate, validateCompose } from '../evaluation/validators.js';
import { recordErrors, recordSuccesses, buildCorrection } from '../evaluation/corrections.js';
import { updateSkill } from '../progression/skills.js';

export const ctxFor = (save) => buildContext(save, { n: save.workday.n, rng: createRng(save.workday.seed + 7), companyId: save.workday.companyId, professionId: save.workday.professionId, levelIndex: save.workday.levelIndex, difficulty: save.workday.difficulty });

const DEFAULT_REL = { boss: 10, mentor: 20, peer: 15, peer2: 15, cfo: 0, ceo: 0, hr: 5, sales: 5 };
export function charState(save, charId, role) {
  if (!save.characters[charId]) save.characters[charId] = { relation: DEFAULT_REL[role] ?? 0, memory: [] };
  return save.characters[charId];
}
export function addMemory(save, charId, day, text, weight = 0) {
  const c = charState(save, charId);
  c.memory.push({ day, text, weight });
  if (c.memory.length > 12) { c.memory.sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight) || b.day - a.day); c.memory = c.memory.slice(0, 12); }
}
function roleOf(ctx, charId) { return Object.values(ctx.cast).find((c) => c.id === charId)?.role; }

export function applyEffects(save, ctx, effects, { partyId, reason } = {}) {
  if (!effects) return [];
  const wd = save.workday;
  const notes = [];
  for (const [key, delta] of Object.entries(effects.relation || {})) {
    const id = charIdFor(key, ctx, partyId);
    if (!id) continue;
    const st = charState(save, id, roleOf(ctx, id));
    st.relation = clamp(st.relation + delta, -100, 100);
    if (Math.abs(delta) >= 5 && reason) addMemory(save, id, wd?.n || save.career.totalDays, reason, delta > 0 ? 1 : -1);
  }
  if (effects.flag) save.world.flags[effects.flag] = (wd?.n || save.career.totalDays);
  if (effects.pending) save.world.pending.push({ type: effects.pending, dueDay: (wd?.n || save.career.totalDays) + 1, payload: { party: partyId } });
  if (effects.stat) save.stats[effects.stat] = (save.stats[effects.stat] || 0) + 1;
  if (effects.overtime && wd) { wd.overtime = true; wd.endClock = Math.min(wd.hardEnd, wd.endClock + 60); notes.push('Has aceptado prolongar la jornada hasta las 18:00.'); }
  if (effects.skill) for (const [k, v] of Object.entries(effects.skill)) { const s = save.skills[k] || (save.skills[k] = { level: 0, attempts: 0, successes: 0 }); s.level = clamp(s.level + v, 0, 100); }
  if (effects.error) recordErrors(save, [{ ...effects.error, severity: 1 }], { day: wd?.n || save.career.totalDays, source: 'conversación' });
  if (effects.learn) Object.values(save.errors).filter((e) => !e.corrected).forEach((e) => { e.explanationLevel = Math.min(2, e.explanationLevel + 1); e.nextReviewDay = Math.min(e.nextReviewDay ?? 99999, (wd?.n || 0) + 1); });
  if (effects.timeCost && wd) notes.push(...advance(save, effects.timeCost, 'otros'));
  return notes;
}

// ---------- Reloj ----------
export function advance(save, minutes, reason) {
  const wd = save.workday;
  const notes = [];
  if (!wd || wd.status !== 'active' || minutes <= 0) return notes;
  const from = wd.clock;
  wd.clock = Math.min(wd.hardEnd, wd.clock + Math.round(minutes));
  wd.log.push({ at: from, type: 'time', text: `${clockStr(from)}–${clockStr(wd.clock)} · ${reason}` });
  notes.push(...processClock(save));
  return notes;
}
export function processClock(save) {
  const wd = save.workday;
  const notes = [];
  for (const t of wd.tasks) {
    if (t.status === 'pending' && t.deadline && wd.clock > t.deadline) { t.status = 'expired'; notes.push({ type: 'expired', text: `Ha vencido el plazo de «${t.title}» (${clockStr(t.deadline)}).`, taskId: t.id }); }
  }
  for (const i of wd.incidents) {
    if (!i.triggered && i.at <= wd.clock) { i.triggered = true; notes.push({ type: 'incident', text: i.title, incidentId: i.id }); }
  }
  for (const c of wd.conversations) {
    if (c.status === 'waiting' && c.at <= wd.clock) { c.status = 'active'; c.transcript.push({ from: 'them', text: c.nodes.start.text, at: wd.clock }); notes.push({ type: 'chat', text: `${c.person?.name}: ${c.nodes.start.text.slice(0, 70)}…`, convId: c.id }); }
  }
  for (const m of wd.meetings) {
    if (m.status === 'scheduled' && wd.clock >= m.at + m.duration) {
      m.status = 'missed';
      if (!m.optional) {
        const ctx = ctxFor(save);
        applyEffects(save, ctx, { relation: { [m.organizer]: -4 } }, { reason: `No asististe a «${m.title}».` });
        notes.push({ type: 'meeting_missed', text: `Te has perdido «${m.title}».` });
      }
    } else if (m.status === 'scheduled' && wd.clock >= m.at - 10 && !m.notified) { m.notified = true; notes.push({ type: 'meeting', text: `«${m.title}» empieza a las ${clockStr(m.at)}.`, meetingId: m.id }); }
  }
  for (const e of wd.emails) { if (!e.arrived && e.at <= wd.clock) { e.arrived = true; if (e.at > wd.startClock) notes.push({ type: 'email', text: `Nuevo correo: ${e.subject}`, emailId: e.id }); } }
  if (wd.clock >= wd.hardEnd) notes.push({ type: 'hard_end', text: 'Son las 18:30: la oficina cierra. Debes fichar la salida.' });
  wd.notices.push(...notes.map((n) => ({ ...n, at: wd.clock })));
  if (wd.notices.length > 60) wd.notices = wd.notices.slice(-60);
  return notes;
}

// Avanzar el reloj hasta el siguiente acontecimiento haciendo trabajo de rutina.
export function routineWork(save) {
  const wd = save.workday;
  const upcoming = [
    ...wd.tasks.filter((t) => t.status === 'pending' && t.availableAt > wd.clock && t.availableAt < 9999).map((t) => t.availableAt),
    ...wd.emails.filter((e) => e.at > wd.clock).map((e) => e.at), ...wd.incidents.filter((i) => !i.triggered).map((i) => i.at),
    ...wd.meetings.filter((m) => m.status === 'scheduled' && m.at > wd.clock).map((m) => m.at), ...wd.conversations.filter((c) => c.status === 'waiting').map((c) => c.at),
  ].filter((x) => x > wd.clock);
  const next = upcoming.length ? Math.min(...upcoming) : wd.clock + 30;
  const mins = Math.max(10, Math.min(60, next - wd.clock));
  wd.routineMinutes = (wd.routineMinutes || 0) + mins;
  return advance(save, mins, 'Trabajo de rutina (archivo, revisión de pendientes)');
}

// ---------- Correo ----------
export function openEmail(save, id) {
  const e = save.workday.emails.find((x) => x.id === id);
  if (!e || e.read) return [];
  e.read = true;
  return advance(save, 2, `Leer correo «${e.subject}»`);
}
export function toggleEmailFlag(save, id, flag) { const e = save.workday.emails.find((x) => x.id === id); if (e) e[flag] = !e[flag]; }

const GENERIC_REPLY_RUBRIC = (e) => ({ minWords: 20, maxWords: 220, elements: [
  { label: 'Respuesta al asunto planteado', patterns: normalizeText(e.subject).split(/\W+/).filter((w) => w.length > 5).slice(0, 4).concat(['respecto', 'sobre', 'en relacion']), weight: 1 },
  { label: 'Compromiso o próximo paso concreto', patterns: ['hoy', 'manana', 'antes de', 'le confirmo', 'te confirmo', 'adjunto', 'enviare', 'revis', 'en cuanto'], weight: 1.5 },
] });
export function replyEmail(save, id, { optionId, text }) {
  const wd = save.workday;
  const e = wd.emails.find((x) => x.id === id);
  if (!e || e.replied) return { notes: [] };
  const ctx = ctxFor(save);
  let score, feedback = '', errors = [];
  let notes = [];
  if (optionId && e.reply) {
    const o = e.reply.options.find((x) => x.id === optionId);
    score = o.score; feedback = o.feedback || (o.score >= 0.8 ? 'Respuesta adecuada.' : '');
    if (o.concept && o.score < 0.7) errors.push({ concept: o.concept, severity: o.severity || 1, detail: o.feedback });
    notes = notes.concat(applyEffects(save, ctx, o.effects, { partyId: e.partyId, reason: `Respuesta a «${e.subject}»` }));
    e.replyText = o.text;
    if (e.phishing) { if (optionId === 'report') save.stats.phishingReported = (save.stats.phishingReported || 0) + 1; e.archived = optionId !== 'click'; }
  } else {
    const r = validateCompose({ rubric: GENERIC_REPLY_RUBRIC(e) }, { text });
    score = r.score; errors = r.errors; feedback = r.score >= 0.8 ? 'Respuesta clara y profesional.' : 'La respuesta mejoraría con: ' + r.errors.map((x) => x.detail).join(' ');
    e.replyText = text;
    if (e.reply?.options) { const best = e.reply.options.reduce((a, b) => (a.score >= b.score ? a : b)); notes = notes.concat(applyEffects(save, ctx, best.effects ? { ...best.effects, timeCost: 0 } : null, { partyId: e.partyId })); }
  }
  e.replied = true; e.replyScore = score; e.replyFeedback = feedback; e.pending = false;
  if (score >= 0.85) save.stats.goodReplies = (save.stats.goodReplies || 0) + 1;
  save.stats.emailsAnswered++;
  if (errors.length) recordErrors(save, errors, { day: wd.n, source: 'correo', taskTitle: e.subject, difficulty: wd.difficulty });
  notes = notes.concat(advance(save, optionId ? 4 : 9, `Responder «${e.subject}»`));
  return { score, feedback, notes };
}

// ---------- Tareas ----------
export function startTask(save, id) { const t = save.workday.tasks.find((x) => x.id === id); if (t && !t.startedReal) t.startedReal = Date.now(); return t; }

export function requestHelp(save, id) {
  const t = save.workday.tasks.find((x) => x.id === id);
  if (!t || t.helpUsed) return { notes: [] };
  t.helpUsed = true;
  const ctx = ctxFor(save);
  const notes = advance(save, 10, `Consultar a ${ctx.cast.mentor.first} sobre «${t.title}»`);
  return { notes, hint: t.explanation.procedure.slice(0, Math.max(1, Math.ceil(t.explanation.procedure.length / 2))), mentor: ctx.cast.mentor };
}

export function submitTask(save, id, answer) {
  const wd = save.workday;
  const t = wd.tasks.find((x) => x.id === id);
  if (!t || t.status !== 'pending') return null;
  const ctx = ctxFor(save);
  const result = validate(t.exercise, answer);
  if (t.helpUsed) result.score = Math.round(result.score * 0.8 * 100) / 100;
  t.attempts++; t.answer = answer; t.result = result; t.score = result.score; t.firstScore = result.score;
  t.status = 'done'; t.realSeconds = t.startedReal ? Math.round((Date.now() - t.startedReal) / 1000) : null;
  const notes = advance(save, t.estimate, t.title);
  t.completedAt = wd.clock;
  if (t.deadline && t.completedAt > t.deadline) t.late = true;
  updateSkill(save, t.skill, result.score, t.difficulty);
  const errConcepts = recordErrors(save, result.errors, { day: wd.n, source: 'jornada', templateId: t.templateId, taskTitle: t.title, difficulty: t.difficulty });
  const fixed = recordSuccesses(save, t.review ? [...new Set([...t.concepts, t.review])] : t.concepts, errConcepts, result.score, wd.n);
  if (t.once) save.world.flags['used:' + t.templateId] = wd.n;
  if (t.format === 'decision' && t.effects) notes.push(...applyEffects(save, ctx, t.effects[answer.choice], { reason: t.title }));
  if (result.score >= 0.7) save.stats.tasksDone++; else save.stats.tasksFailed++;
  const correction = buildCorrection(t, result, { ...ctx, rng: createRng(wd.seed + t.id.length) }, save);
  if (correction) {
    wd.corrections.push(correction);
    if (correction.external) save.world.pending.push({ type: t.onFail.kind, dueDay: wd.n + 1, payload: { party: t.onFail.party } });
    if (correction.severity >= 2) applyEffects(save, ctx, { relation: { [correction.role]: correction.severity >= 3 ? -3 : -1 } });
  } else if (result.score >= 0.9) {
    applyEffects(save, ctx, { relation: { boss: 1 } });
  }
  return { result, correction, fixed, notes };
}

export function retryTask(save, id, answer) {
  const wd = save.workday;
  const t = wd.tasks.find((x) => x.id === id);
  const cor = wd.corrections.find((c) => c.taskId === id);
  if (!t || !cor || cor.retried) return null;
  const result = validate(t.exercise, answer);
  cor.retried = true; cor.retryScore = result.score;
  t.attempts++;
  const newScore = Math.round(Math.max(t.score, result.score * 0.85) * 100) / 100;
  t.score = newScore; t.retryResult = result;
  const notes = advance(save, Math.ceil(t.estimate * 0.4), `Corregir «${t.title}»`);
  if (result.score >= 0.85) {
    for (const c of new Set(t.result.errors.map((e) => e.concept))) { const rec = save.errors[c]; if (rec) rec.history[rec.history.length - 1].fixedOnSpot = true; }
    applyEffects(save, ctxFor(save), { relation: { [cor.role]: 2 } });
  } else recordErrors(save, result.errors, { day: wd.n, source: 'corrección', templateId: t.templateId, taskTitle: t.title, difficulty: t.difficulty });
  return { result, newScore, notes };
}

export function ackCorrection(save, corId) {
  const c = save.workday.corrections.find((x) => x.id === corId);
  if (!c || c.seen) return [];
  c.seen = true;
  return advance(save, c.timeCost, c.channel === 'reunion' ? `Reunión con ${c.person.name}` : `Revisión con ${c.person.name}`);
}

// ---------- Incidencias, reuniones, conversaciones ----------
export function resolveIncident(save, id, optionId) {
  const wd = save.workday;
  const i = wd.incidents.find((x) => x.id === id);
  if (!i || i.resolved) return { notes: [] };
  if (i.taskId) { const t = wd.tasks.find((x) => x.id === i.taskId); i.resolved = true; i.score = null; if (t) { t.availableAt = wd.clock; t.unlocked = true; } return { notes: [], taskId: i.taskId }; }
  const ctx = ctxFor(save);
  const o = i.options.find((x) => x.id === optionId);
  i.resolved = true; i.score = o.score; i.choice = o.id; i.feedback = o.feedback;
  if (o.score >= 0.8) save.stats.crisesSolved = (save.stats.crisesSolved || 0) + 1;
  save.stats.incidentsSolved++;
  if (o.concept && o.score < 0.7) recordErrors(save, [{ concept: o.concept, severity: o.severity || 1, detail: o.feedback }], { day: wd.n, source: 'incidencia', taskTitle: i.title, difficulty: wd.difficulty });
  const notes = applyEffects(save, ctx, { ...(o.effects || {}), timeCost: (o.effects?.timeCost ?? 3) }, { partyId: i.partyId, reason: i.title });
  return { notes, score: o.score, feedback: o.feedback };
}

export function attendMeeting(save, id, optionId) {
  const wd = save.workday;
  const m = wd.meetings.find((x) => x.id === id);
  if (!m || m.status !== 'scheduled') return { notes: [] };
  const ctx = ctxFor(save);
  const late = wd.clock > m.at + 5;
  const o = m.decision.options.find((x) => x.id === optionId);
  m.status = 'attended'; m.choice = o.id; m.score = late ? Math.max(0, o.score - 0.15) : o.score; m.feedback = o.feedback; m.late = late;
  save.stats.meetingsAttended++;
  if (o.concept && o.score < 0.7) recordErrors(save, [{ concept: o.concept, severity: o.severity || 1, detail: o.feedback }], { day: wd.n, source: 'reunión', taskTitle: m.title, difficulty: wd.difficulty });
  let notes = [];
  if (wd.clock < m.at) { wd.log.push({ at: wd.clock, type: 'time', text: `Espera hasta la reunión (${clockStr(m.at)})` }); wd.clock = m.at; }
  const remaining = Math.max(5, m.at + m.duration - wd.clock);
  notes = notes.concat(applyEffects(save, ctx, { ...(o.effects || {}), relation: { ...(o.effects?.relation || {}), ...(late ? { [m.organizer]: -2 } : {}) } }, { reason: m.title }));
  notes = notes.concat(advance(save, remaining, m.title));
  return { notes, late, score: m.score, feedback: m.feedback };
}

export function chatChoose(save, convId, optionIndex) {
  const wd = save.workday;
  const c = wd.conversations.find((x) => x.id === convId);
  if (!c || c.status !== 'active') return { notes: [] };
  const node = c.nodes[c.node];
  const o = node.options[optionIndex];
  if (!o) return { notes: [] };
  c.transcript.push({ from: 'me', text: o.text, at: wd.clock });
  const ctx = ctxFor(save);
  const notes = applyEffects(save, ctx, { ...(o.effects || {}), timeCost: (o.effects?.timeCost || 0) + 3 });
  c.node = o.next;
  const next = c.nodes[o.next];
  if (next) c.transcript.push({ from: 'them', text: next.text, at: wd.clock });
  if (!next || !next.options.length) c.status = 'done';
  return { notes };
}
