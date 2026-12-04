// Sistema inteligente de aprendizaje: protocolo de corrección narrativa, historial de errores
// y repetición espaciada.
import { getConcept } from '../data/concepts.js';
import { fill } from '../core/util.js';

// ---------- Historial de errores ----------
export function recordErrors(save, errors, { day, source, templateId, taskTitle, difficulty = 1, practice = false }) {
  const touched = [];
  for (const e of errors) {
    if (!e.concept) continue;
    const c = getConcept(e.concept);
    let rec = save.errors[e.concept];
    if (!rec) rec = save.errors[e.concept] = { concept: e.concept, category: c.category, skill: c.skill, title: c.title, occurrences: 0, repeats: 0, firstDay: day, corrected: false, successStreak: 0, explanationLevel: 0, maxDifficulty: difficulty, history: [] };
    if (touched.includes(e.concept)) { rec.history[rec.history.length - 1].details.push(e.detail); continue; }
    touched.push(e.concept);
    if (rec.corrected) { rec.repeats++; rec.corrected = false; }
    rec.occurrences++;
    rec.lastDay = day;
    rec.successStreak = 0;
    rec.maxDifficulty = Math.max(rec.maxDifficulty || 1, difficulty);
    rec.explanationLevel = Math.min(2, rec.occurrences - 1);
    rec.nextReviewDay = day + 1;
    rec.history.push({ day, source, templateId, taskTitle, severity: e.severity, details: [e.detail], practice });
    if (rec.history.length > 30) rec.history.shift();
  }
  return touched;
}

// Un acierto sólido en una tarea que trabaja un concepto con error previo cuenta como demostración.
export function recordSuccesses(save, concepts, errorConcepts, score, day) {
  const fixed = [];
  if (score < 0.85) return fixed;
  for (const c of concepts) {
    const rec = save.errors[c];
    if (!rec || rec.corrected || errorConcepts.includes(c)) continue;
    rec.successStreak++;
    if (rec.successStreak >= 2) { rec.corrected = true; rec.correctedDay = day; fixed.push(c); }
    else rec.nextReviewDay = day + 2;
  }
  return fixed;
}

export function dueReviews(save, day) {
  return Object.values(save.errors || {}).filter((r) => !r.corrected && (r.nextReviewDay ?? 0) <= day).sort((a, b) => b.occurrences - a.occurrences);
}

// ---------- Protocolo de corrección ----------
// 1 identificar · 2 gravedad · 3 personaje · 4 explicación · 5 procedimiento · 6 corregir · 7 historial · 8 repaso
export function taskSeverity(task, result) {
  if (!result.errors.length) return 0;
  let sev = Math.max(...result.errors.map((e) => e.severity || 1));
  if (result.score < 0.4 && (task.mandatory || task.priority === 'urgente' || task.priority === 'alta')) sev = Math.max(sev, 3);
  if (result.score >= 0.8) sev = Math.min(sev, 1);
  if (task.onFail?.severityBoost) sev = Math.min(3, sev + task.onFail.severityBoost);
  return Math.min(3, sev);
}

const OPENERS = {
  peer: ['Oye, {me.first}, sin agobios: creo que se te ha colado algo en «{task}».', 'Una cosilla, {me.first}: revisando «{task}» he visto un detalle.'],
  peer2: ['¡Ey! Mirando «{task}» me ha saltado una cosa rara 👀', 'Oye, en «{task}» creo que hay un fallo, te lo comento por si acaso.'],
  mentor_socratico: ['{me.first}, ¿tienes cinco minutos? He repasado «{task}». Antes de decirte nada: ¿por qué elegiste hacerlo así? Piénsalo mientras te cuento…', 'He visto «{task}». Te hago una pregunta: si fueras el inspector, ¿qué te llamaría la atención?'],
  mentor_metodico: ['He revisado «{task}». Vamos paso a paso.', 'Sobre «{task}»: repasemos el procedimiento con orden.'],
  boss: ['{me.first}, pásate por mi despacho. Tenemos que hablar de «{task}».', 'Necesito revisar contigo «{task}». Esto es importante.'],
  hr: ['Hola {me.first}, al revisar los datos de «{task}» he detectado un problema que afecta al personal.'],
  cfo: ['{me.first}: «{task}» no cuadra. Necesito que lo revises.'],
};
const CLOSERS = {
  peer: 'Si quieres lo miramos juntos. ¡Nos pasa a todos!', peer2: 'Bueno, ¡que yo soy el primero que la lía! 😅',
  mentor_socratico: 'La próxima vez, antes de guardar, hazte esa pregunta. Te pondré otro caso parecido para que lo practiques.',
  mentor_metodico: 'Te dejaré otro caso similar en los próximos días para afianzarlo.',
  boss: 'Los errores pasan, pero quiero ver que aprendes de ellos. Corrígelo y lo revisamos.', hr: 'Por favor, corrígelo cuanto antes.', cfo: 'Lo quiero bien hecho.',
};

export function chooseCorrector(task, severity, ctx) {
  const kind = task.onFail?.kind;
  if (kind === 'hr_detects') return 'hr';
  if (severity >= 3 || kind === 'boss_meeting' && severity >= 2) return 'boss';
  if (severity === 2 || kind === 'mentor_review') return 'mentor';
  if (kind === 'peer_detects') return 'peer';
  return ctx.rng ? (ctx.rng.chance(0.5) ? 'peer' : 'peer2') : 'peer';
}

export function buildCorrection(task, result, ctx, save) {
  const severity = taskSeverity(task, result);
  if (!severity) return null;
  const role = chooseCorrector(task, severity, ctx);
  const person = ctx.cast[role];
  const styleKey = role === 'mentor' ? `mentor_${person.style || 'metodico'}` : role;
  const pick = (arr) => arr[Math.floor((task.title.length + severity) % arr.length)];
  const tctx = { me: ctx.me, task: task.title };
  const main = result.errors.slice().sort((a, b) => (b.severity || 1) - (a.severity || 1));
  const concepts = [...new Set(main.map((e) => e.concept))].slice(0, 3);
  const lessons = concepts.map((c) => {
    const cc = getConcept(c);
    const rec = save.errors[c];
    const level = Math.min(2, rec ? rec.explanationLevel : 0);
    return { concept: c, title: cc.title, level, text: cc.levels[level], repeated: rec && rec.occurrences > 1 };
  });
  const external = (task.onFail?.kind === 'supplier_later' || task.onFail?.kind === 'client_later') && result.score < 0.6;
  return {
    id: 'cor_' + task.id, taskId: task.id, severity, role, person: { id: person.id, name: person.name, title: person.title, hue: person.hue, initials: person.initials },
    channel: severity >= 3 ? 'reunion' : severity === 2 ? 'revision' : 'chat',
    opener: fill(pick(OPENERS[styleKey] || OPENERS.peer), tctx), closer: CLOSERS[styleKey] || '',
    errors: main.slice(0, 6), lessons, procedure: task.explanation?.procedure || [], norma: task.explanation?.norma, summary: task.explanation?.summary,
    canRetry: ['journal', 'form', 'audit', 'reconcile', 'classify', 'select', 'compose', 'order'].includes(task.format) && !task.practice,
    timeCost: severity >= 3 ? 20 : severity === 2 ? 10 : 3, external, seen: false, retried: false,
  };
}
