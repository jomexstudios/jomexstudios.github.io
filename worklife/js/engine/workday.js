// Generador de jornadas. Combina tareas (plantillas parametrizadas), correos, reuniones,
// conversaciones, incidencias, repasos de errores y acontecimientos pendientes de jornadas anteriores.
import { createRng, hashString } from '../core/rng.js';
import { clamp } from '../core/util.js';
import { buildContext, resolvePerson, fillText } from './context.js';
import { templatesFor, getTemplate, templatesByConcept } from '../data/content/index.js';
import { AMBIENT_EMAILS, PHISHING, REQUEST_EMAILS, MEETINGS, CONVERSATIONS, INCIDENTS, PENDING } from '../data/narrative.js';
import { dueReviews } from '../evaluation/corrections.js';

export const DAY_START = 540;   // 09:00
export const DAY_END = 1020;    // 17:00
export const HARD_END = 1110;   // 18:30
// Minutos virtuales por minuto estimado de plantilla (incluye buscar documentación, ERP, comprobaciones).
export const TIME_FACTOR = 2;

let seq = 0;
// Identificadores deterministas dentro de una jornada (necesario para reproducirla en el servidor).
let idSpace = 'x';
const nid = (p) => `${p}${idSpace}${++seq}`;

// Instancia una plantilla en una tarea concreta.
export function instantiate(template, ctx, rng, extra = {}) {
  const sc = template.generate(rng, ctx);
  const fillAll = (v) => (typeof v === 'string' ? fillText(v, ctx) : Array.isArray(v) ? v.map(fillAll) : v);
  const ex = sc.exercise;
  if (ex.format === 'decision') ex.options.forEach((o) => { o.text = fillText(o.text, ctx); o.feedback = fillText(o.feedback, ctx); });
  if (ex.format === 'order') ex.items.forEach((i) => { i.text = fillText(i.text, ctx); });
  if (ex.to) ex.to = fillText(ex.to, ctx);
  const deadline = sc.deadline === 'today' ? DAY_END : typeof sc.deadline === 'number' ? sc.deadline : null;
  return {
    id: nid('t'), templateId: template.id, seedLabel: extra.seedLabel, skill: template.skill, concepts: template.concepts || [], format: ex.format,
    title: fillText(sc.title, ctx), brief: fillText(sc.brief, ctx), context: fillText(sc.context, ctx), problem: fillText(sc.problem, ctx),
    objectives: fillAll(sc.objectives || []), constraints: fillAll(sc.constraints || []), documents: sc.documents || [], exercise: ex,
    explanation: { ...sc.explanation, procedure: fillAll(sc.explanation?.procedure || []) },
    priority: sc.priority || 'media', estimate: template.estimate * TIME_FACTOR, deadline, mandatory: !!sc.mandatory, difficulty: ctx.difficulty,
    reward: Math.round(template.estimate * (1 + 0.3 * (ctx.difficulty - 1))), department: template.department,
    status: 'pending', attempts: 0, score: null, result: null, availableAt: extra.availableAt ?? DAY_START,
    origin: sc.origin || { kind: 'assign', from: 'boss' }, onFail: sc.onFail || null, effects: sc.effects || null, once: !!template.once,
    review: extra.review || null, promotionTest: !!extra.promotionTest, practice: !!extra.practice,
  };
}

function pickTemplates(ctx, rng, count, exclude) {
  const pool = templatesFor(ctx.profession.id).filter((t) => {
    if (exclude.has(t.id)) return false;
    if ((t.minLevel || 0) > ctx.levelIndex) return false;
    if (t.once && ctx.save.world.flags['used:' + t.id]) return false;
    const [a, b] = t.difficulty || [1, 5];
    return ctx.difficulty >= a - 1 && ctx.difficulty <= b + 1;
  });
  const chosen = [];
  const academy = ctx.save.academy?.courses || {};
  const boosted = new Set(Object.entries(academy).filter(([, c]) => c.completed).flatMap(([id]) => [id]));
  const recent = new Set((ctx.save.world.recentTemplates || []).slice(-8));
  let candidates = pool.slice();
  while (chosen.length < count && candidates.length) {
    const t = rng.weighted(candidates, (x) => (x.weight || 1) * (recent.has(x.id) ? 0.35 : 1) * (boosted.has(x.skill) ? 1.4 : 1) * (x.profession === '*' ? 0.6 : 1));
    chosen.push(t);
    candidates = candidates.filter((x) => x !== t);
  }
  return chosen;
}

export function generateWorkday(save, { mode = 'career' } = {}) {
  const n = save.career.totalDays + 1;
  const seed = hashString(`${save.userId}:${save.career.companyId}:${n}:${save.career.levelIndex}`);
  const rng = createRng(seed);
  seq = 0; idSpace = `d${n}_`;
  const ctx = buildContext(save, { n, rng });
  const wd = {
    n, seed, mode, companyId: ctx.company.id, professionId: ctx.profession.id, levelIndex: ctx.levelIndex, difficulty: ctx.difficulty, dateISO: ctx.date.toISOString(),
    clock: DAY_START, startClock: DAY_START, endClock: DAY_END, hardEnd: HARD_END, status: 'active', startedReal: Date.now(), activeMs: 0,
    emails: [], tasks: [], meetings: [], incidents: [], conversations: [], corrections: [], log: [], notices: [], bonusMinutes: 0, overtime: false, appliedPending: [],
  };
  const addEmail = (e) => { wd.emails.push({ id: nid('e'), read: false, archived: false, important: false, pending: false, replied: false, at: DAY_START, priority: 'media', attachments: [], ...e }); return wd.emails[wd.emails.length - 1]; };
  const personOf = (spec, party) => resolvePerson(spec, ctx, party);

  // 1) Acontecimientos pendientes de jornadas anteriores.
  const due = (save.world.pending || []).filter((p) => p.dueDay <= n);
  for (const ev of due) {
    const h = PENDING[ev.type];
    if (!h) continue;
    const out = h(ev.payload || {}, ctx);
    (out.emails || []).forEach((e) => {
      const party = e.partyId ? [...ctx.parties.suppliers, ...ctx.parties.clients].find((x) => x.id === e.partyId) : null;
      const from = e.from && typeof e.from === 'object' && e.from.party ? personOf({ party: e.from.party }) : personOf(e.from, party);
      addEmail({ ...e, from, fromKey: typeof e.from === 'string' ? e.from : null, partyId: e.partyId || from?.party?.id, subject: fillText(e.subject, ctx, { party: party || {} }), body: fillText(e.body, ctx, { party: party || {} }), at: DAY_START, story: ev.type });
    });
    (out.chats || []).forEach((c) => wd.incidents.push({ id: nid('i'), at: DAY_START + 15, title: 'Conversación pendiente', from: c.from, fromPerson: personOf(c.from), text: fillText(c.decision.prompt, ctx), options: c.decision.options.map((o) => ({ ...o, text: fillText(o.text, ctx) })), triggered: false, resolved: false, story: ev.type }));
    if (out.bonusMinutes) wd.bonusMinutes += out.bonusMinutes;
    wd.appliedPending.push({ type: ev.type, relation: out.relation, warning: out.warning, memory: out.memory, promotionTest: out.promotionTest });
  }

  // 2) Prueba de ascenso.
  const promo = save.career.promotion;
  const usedIds = new Set();
  if (promo && promo.testDay === n) {
    const pctx = { ...ctx, difficulty: Math.min(5, ctx.difficulty + 1), levelIndex: ctx.levelIndex + 1 };
    const t = pickTemplates(pctx, rng.fork('promo'), 1, usedIds)[0];
    if (t) { const task = instantiate(t, pctx, rng.fork('promo-task'), { promotionTest: true, availableAt: DAY_START }); task.priority = 'alta'; task.mandatory = true; task.title = '⭐ Prueba de ascenso · ' + task.title; wd.tasks.push(task); usedIds.add(t.id); }
  }

  // 3) Repasos programados de errores (repetición espaciada) integrados como trabajo normal.
  const reviews = dueReviews(save, n).slice(0, 2);
  for (const r of reviews) {
    const candidates = templatesByConcept(r.concept).filter((t) => (t.profession === ctx.profession.id || t.profession === '*') && !usedIds.has(t.id) && (t.minLevel || 0) <= ctx.levelIndex + 1);
    if (!candidates.length) continue;
    const t = rng.pick(candidates);
    usedIds.add(t.id);
    const task = instantiate(t, ctx, rng.fork('rev' + r.concept), { review: r.concept, availableAt: DAY_START + rng.int(0, 4) * 30 });
    wd.tasks.push(task);
  }

  // 4) Tareas del día. Carga de trabajo superior al tiempo disponible: hay que priorizar.
  const meetingsToday = [];
  if (n % 5 === 1 || n === 1) meetingsToday.push(MEETINGS.find((m) => m.id === 'semanal'));
  if (ctx.levelIndex >= 2 && rng.chance(0.35)) meetingsToday.push(MEETINGS.find((m) => m.id === 'cierre'));
  if (rng.chance(0.4)) meetingsToday.push(MEETINGS.find((m) => m.id === 'mentoria'));
  const meetingMinutes = meetingsToday.reduce((s, m) => s + m.duration, 0);
  const available = DAY_END - DAY_START - meetingMinutes;
  const targetLoad = available * (1.08 + 0.06 * ctx.difficulty);
  let load = wd.tasks.reduce((s, t) => s + t.estimate, 0);
  const chosen = pickTemplates(ctx, rng, 14, usedIds);
  let i = 0;
  for (const t of chosen) {
    if (load >= targetLoad && i >= 3) break;
    const at = i < 3 ? DAY_START : DAY_START + 30 * rng.int(1, 11);
    const task = instantiate(t, ctx, rng.fork('task' + i), { availableAt: at, seedLabel: 'task' + i });
    if (task.deadline && task.deadline < at + task.estimate + 30) task.deadline = Math.min(DAY_END, at + task.estimate + 90);
    if (!task.deadline && (task.priority === 'urgente' || (task.priority === 'alta' && rng.chance(0.5)))) task.deadline = clamp(at + task.estimate + rng.int(60, 180), at + 60, DAY_END);
    wd.tasks.push(task);
    load += task.estimate; i++;
    usedIds.add(t.id);
  }
  // Al menos dos tareas obligatorias por jornada.
  const mand = wd.tasks.filter((t) => t.mandatory).length;
  wd.tasks.filter((t) => !t.mandatory && t.priority !== 'baja').slice(0, Math.max(0, 2 - mand)).forEach((t) => { t.mandatory = true; });

  // 5) Correos de origen de tareas.
  for (const task of wd.tasks) {
    const o = task.origin;
    if (o.kind === 'email') {
      const from = personOf(o.from);
      const e = addEmail({ from, fromKey: typeof o.from === 'string' ? o.from : null, subject: fillText(o.subject, ctx), body: fillText(o.body, ctx), priority: task.priority === 'urgente' ? 'urgente' : task.priority, at: task.availableAt, attachments: task.documents.length ? task.documents.map((d, k) => ({ name: attachmentName(d, k), docIndex: k })) : [], taskId: task.id, requiresReply: false, deadline: task.deadline });
      task.emailId = e.id;
    } else if (o.kind === 'call' || o.kind === 'chat' || o.kind === 'event') {
      const from = personOf(o.from) || (o.kind === 'event' ? { name: 'Oficina', title: 'Situación', id: 'event', hue: 30, initials: '!' } : null);
      wd.incidents.push({ id: nid('i'), at: Math.max(task.availableAt, DAY_START + 30 * rng.int(1, 8)), title: o.kind === 'call' ? `Llamada de ${from?.name}` : o.kind === 'chat' ? `${from?.name} quiere hablar contigo` : 'Situación en la oficina', fromPerson: from, text: task.context, taskId: task.id, triggered: false, resolved: false });
      task.availableAt = 99999; // se desbloquea al dispararse la incidencia
      task.hiddenUntilIncident = true;
    }
    if (task.review) { task.reviewNote = 'Repaso: tu mentor ha incluido este caso para reforzar un error anterior.'; }
  }

  // 6) Correos de ambiente, peticiones y phishing.
  rng.sample(AMBIENT_EMAILS, rng.int(1, 2)).forEach((t) => addEmail(mkEmail(t, ctx, rng, personOf)));
  if (rng.chance(0.22 + 0.04 * ctx.difficulty)) addEmail(mkEmail(PHISHING, ctx, rng, personOf));
  rng.sample(REQUEST_EMAILS, rng.int(1, 2)).forEach((t) => addEmail(mkEmail(t, ctx, rng, personOf)));

  // 7) Reuniones.
  for (const m of meetingsToday) {
    if ((m.minLevel || 0) > ctx.levelIndex) continue;
    const at = 30 * Math.round(rng.int(m.at[0], m.at[1]) / 30);
    wd.meetings.push({ id: nid('m'), defId: m.id, title: m.title, organizer: m.organizer, organizerPerson: personOf(m.organizer), at, duration: m.duration, agenda: m.agenda, attendees: m.attendees.map((a) => personOf(a)?.name).filter(Boolean), optional: !!m.optional, status: 'scheduled', decision: { prompt: fillText(m.decision.prompt, ctx), options: m.decision.options.map((o) => ({ ...o, text: fillText(o.text, ctx), feedback: fillText(o.feedback || '', ctx) })) } });
    addEmail({ from: personOf(m.organizer), fromKey: m.organizer, subject: `Convocatoria: ${m.title} (${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')})`, body: fillText(`Os convoco a «${m.title}» hoy a las ${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')} (${m.duration} min).\n\nOrden del día:\n${m.agenda.map((a) => '· ' + a).join('\n')}${m.optional ? '\n\n(Asistencia voluntaria)' : ''}`, ctx), priority: m.optional ? 'baja' : 'media', at: DAY_START, meetingId: wd.meetings[wd.meetings.length - 1].id });
  }

  // 8) Conversaciones e incidencias.
  rng.sample(CONVERSATIONS.filter((c) => (c.minLevel || 0) <= ctx.levelIndex), rng.int(1, 2)).forEach((c) => {
    wd.conversations.push({ id: nid('c'), defId: c.id, with: c.with, person: personOf(c.with), at: 30 * Math.round(rng.int(c.at[0], c.at[1]) / 30), node: 'start', status: 'waiting', transcript: [], nodes: fillNodes(c.nodes, ctx) });
  });
  rng.sample(INCIDENTS, ctx.difficulty >= 3 ? 2 : 1).forEach((inc) => {
    const party = inc.from === 'client' ? rng.pick(ctx.parties.clients) : inc.from === 'supplier' ? rng.pick(ctx.parties.suppliers) : null;
    const person = party ? personOf(inc.from, party) : personOf(inc.from);
    wd.incidents.push({ id: nid('i'), defId: inc.id, at: 30 * Math.round(rng.int(inc.at[0], inc.at[1]) / 30), title: inc.title, fromPerson: person, partyId: party?.id, text: fillText(inc.text, ctx, { party: party || {} }), options: inc.options.map((o) => ({ ...o, text: fillText(o.text, ctx), feedback: fillText(o.feedback || '', ctx) })), triggered: false, resolved: false });
  });

  wd.emails.sort((a, b) => a.at - b.at);
  wd.log.push({ at: DAY_START, type: 'start', text: 'Jornada generada.' });
  return wd;
}

function mkEmail(t, ctx, rng, personOf) {
  const party = t.from === 'client' ? rng.pick(ctx.parties.clients) : t.from === 'supplier' ? rng.pick(ctx.parties.suppliers) : null;
  const from = party ? personOf(t.from, party) : personOf(t.from);
  const extra = { party: party || {} };
  return {
    defId: t.id, from, fromKey: typeof t.from === 'string' ? t.from : null, partyId: party?.id, subject: fillText(t.subject, ctx, extra), body: fillText(t.body, ctx, extra), priority: t.priority,
    at: DAY_START + 30 * rng.int(0, 12), requiresReply: !!t.requiresReply, phishing: !!t.phishing,
    reply: t.reply ? { prompt: t.reply.prompt, options: t.reply.options.map((o) => ({ ...o, text: fillText(o.text, ctx, extra), feedback: fillText(o.feedback || '', ctx, extra) })) } : null,
  };
}
function fillNodes(nodes, ctx) {
  const out = {};
  for (const [k, v] of Object.entries(nodes)) out[k] = { text: fillText(v.text, ctx), options: v.options.map((o) => ({ ...o, text: fillText(o.text, ctx) })) };
  return out;
}
function attachmentName(d, k) {
  if (d.kind === 'invoice') return `Factura_${(d.number || 'sin_numero').replace(/[^\w-]/g, '_')}.pdf`;
  if (d.kind === 'table') return `${(d.title || 'Documento').slice(0, 32).replace(/[^\wáéíóúñÁÉÍÓÚÑ ]/g, '').trim().replace(/ /g, '_')}.xlsx`;
  if (d.kind === 'compare') return 'Pedido_albaran_factura.pdf';
  return `Documento_${k + 1}.pdf`;
}

// Tarea individual para modo libre / academia / repaso de un error concreto.
export function generatePracticeTask(save, { templateId, professionId, difficulty, concept, seed }) {
  const rng = createRng(seed ?? Date.now());
  idSpace = `p${Date.now().toString(36)}_`;
  const ctx = buildContext(save, { n: Math.max(1, save.career.totalDays + 1), rng, companyId: save.career.companyId || 'levantia', professionId, difficulty, levelIndex: Math.max(save.career.levelIndex, difficulty - 1) });
  let t = templateId ? getTemplate(templateId) : null;
  if (!t && concept) { const c = templatesByConcept(concept); t = c.find((x) => x.profession === professionId || x.profession === '*') || c[0]; }
  if (!t) t = rng.pick(templatesFor(professionId));
  return instantiate(t, ctx, rng, { practice: true });
}
