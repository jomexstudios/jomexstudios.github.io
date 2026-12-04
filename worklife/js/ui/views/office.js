// MI OFICINA: antes de fichar (resumen del puesto) y jornada en curso (correo, tareas, agenda,
// equipo, correcciones, incidencias) hasta fichar la salida con el informe de evaluación.
import { h, icon, avatar, modal, toast, confirmDialog, scoreRing, PRIO_LABEL, PRIO_BADGE } from '../dom.js';
import { taskWorkspace, STATUS, correctionCard } from './task.js';
import { renderDocument } from '../documents.js';
import { bars } from '../charts.js';
import { clockOut } from '../../engine/lifecycle.js';
import { perform, startDay, dayLog } from '../../engine/replay.js';
import { ctxFor, charState } from '../../engine/actions.js';
import { getProfession, getLevel, difficultyName } from '../../data/professions.js';
import { getCompany, companyCast } from '../../data/companies.js';
import { DIMENSIONS } from '../../evaluation/performance.js';
import { promotionStatus, activeWarnings } from '../../progression/career.js';
import { clockStr, eur, eur0, dateLong, workdayDate, seniorityStr } from '../../core/util.js';
import { aiChatBox } from '../ai-widgets.js';

const TABS = [
  { id: 'resumen', label: 'Resumen', icon: 'office' },
  { id: 'correo', label: 'Correo', icon: 'mail' },
  { id: 'tareas', label: 'Tareas', icon: 'tasks' },
  { id: 'agenda', label: 'Agenda', icon: 'calendar' },
  { id: 'equipo', label: 'Equipo', icon: 'users' },
  { id: 'correcciones', label: 'Correcciones', icon: 'brain' },
];

export function officeView(app, main, params) {
  const s = app.save;
  if (s.career.status !== 'employed') return unemployed(app, main);
  if (!s.workday) return beforeClockIn(app, main);
  return workdayView(app, main, params);
}

// ---------------------------------------------------------------- Sin empleo
function unemployed(app, main) {
  const s = app.save;
  const last = [...s.career.history].reverse().find((x) => x.event === 'dismissal' || x.event === 'resignation');
  main.append(h('div', { class: 'stack-lg' },
    s.world.lastReport ? reportCard(app, s.world.lastReport) : null,
    h('div', { class: 'card pad-lg hero stack' }, h('div', { class: 'row' }, icon('briefcase', 26), h('h1', null, 'En búsqueda de empleo')),
      h('p', { class: 'text2' }, last?.event === 'dismissal' ? `Tu contrato terminó: ${last.reason} Un despido no es el final: analiza tus errores en Mi carrera, refuerza en la Academia y vuelve a presentarte.` : 'No tienes contrato en vigor. Revisa las ofertas disponibles según tu experiencia y reputación.'),
      h('div', { class: 'row wrap' }, h('button', { class: 'btn primary lg', onclick: () => app.navigate('empleos') }, icon('jobs', 18), 'Ver ofertas de empleo'), h('button', { class: 'btn lg', onclick: () => app.navigate('academia') }, icon('academy', 18), 'Formarme en la Academia'), h('button', { class: 'btn lg', onclick: () => app.navigate('carrera/evolucion') }, icon('brain', 18), 'Revisar mis errores')))));
}

// ---------------------------------------------------------------- Antes de fichar
function jobFacts(s, n) {
  const prof = getProfession(s.career.professionId);
  const lvl = getLevel(s.career);
  const comp = getCompany(s.career.companyId);
  const cast = companyCast(comp);
  const warns = activeWarnings(s.career, s.career.totalDays + 1);
  const state = comp.difficulty >= 4 ? 'Alta exigencia' : n % 10 >= 8 ? 'Cierre de mes' : [1, 4, 7, 10].includes(workdayDate(n).getUTCMonth() + 1) && workdayDate(n).getUTCDate() <= 20 ? 'Periodo de impuestos' : 'Actividad normal';
  return [
    ['Empresa', comp.short], ['Puesto', lvl.title], ['Departamento', prof.department], ['Responsable', cast.boss.name],
    ['Antigüedad', seniorityStr(s.career.daysAtCompany)], ['Salario virtual', eur0(s.career.salary) + ' / año'], ['Nivel', `${s.career.levelIndex + 1} · ${difficultyName(Math.min(5, lvl.difficulty))}`],
    ['Estado de la empresa', state], ['Jornada nº', n], ['Advertencias', warns.length ? `${warns.length} activa(s)` : 'Ninguna'],
  ];
}

function beforeClockIn(app, main) {
  const s = app.save;
  const n = s.career.totalDays + 1;
  const comp = getCompany(s.career.companyId);
  const ps = promotionStatus(s);
  const pending = (s.world.pending || []).filter((p) => p.dueDay <= n);
  const report = s.world.lastReport;
  main.append(h('div', { class: 'stack-lg' },
    h('div', { class: 'card pad-lg hero stack' },
      h('div', { class: 'row top wrap' }, h('div', { class: 'grow' }, h('div', { class: 'small muted' }, dateLong(workdayDate(n))), h('h1', null, `Buenos días, ${s.profile.displayName.split(' ')[0]}`), h('div', { class: 'text2' }, comp.name)),
        h('button', { class: 'btn primary lg', id: 'btn-clockin', onclick: () => doClockIn(app) }, icon('logIn', 19), 'Fichar entrada · 09:00')),
      h('div', { class: 'facts' }, jobFacts(s, n).map(([k, v]) => h('div', { class: 'fact' }, h('div', { class: 'k' }, k), h('div', { class: 'v' }, v))))),
    h('div', { class: 'grid g-side' },
      h('div', { class: 'stack-lg' },
        report ? reportCard(app, report) : h('div', { class: 'card stack' }, h('h3', null, 'Tu primera jornada'), h('p', { class: 'text2 small' }, 'Al fichar recibirás correos, tareas asignadas por tu responsable, convocatorias y alguna sorpresa. Consejos: lee primero el correo, identifica lo obligatorio y lo que tiene plazo, y no dejes sin responder a quien espera respuesta.'),
          h('div', { class: 'grid g3' }, [['mail', 'Correo', 'Peticiones, avisos y documentación. Algunos correos requieren respuesta.'], ['tasks', 'Tareas', 'Asientos, cálculos, revisiones, redacción… con plazo y prioridad.'], ['brain', 'Correcciones', 'Si te equivocas, alguien del equipo te lo explicará.']].map(([ic, t, d]) => h('div', { class: 'callout' }, icon(ic, 18), h('div', null, h('strong', null, t), h('div', { class: 'small text2' }, d))))))),
      h('div', { class: 'stack' },
        s.career.promotion ? h('div', { class: 'callout warning' }, icon('star', 18), h('div', { class: 'small' }, h('strong', null, 'Prueba de ascenso hoy. '), `Optas a ${s.career.promotion.title}. Tendrás una tarea marcada como prueba: necesitas ≥ 75 en ella y una jornada ≥ 70.`)) : null,
        pending.length ? h('div', { class: 'callout accent' }, icon('bell', 18), h('div', { class: 'small' }, h('strong', null, 'Asuntos pendientes de días anteriores. '), `Hay ${pending.length} asunto(s) que se reflejarán en tu jornada.`)) : null,
        ps.possible ? h('div', { class: 'card stack' }, h('div', { class: 'row' }, icon('trending', 18), h('h3', { class: 'grow' }, 'Próximo ascenso'), h('span', { class: 'badge accent' }, ps.next.title)),
          ps.checks.map((c) => h('div', { class: 'row small' }, h('span', { style: { color: c.ok ? 'var(--success)' : 'var(--muted)' } }, icon(c.ok ? 'check' : 'clock', 15)), h('span', { class: 'grow' }, c.label), h('span', { class: 'muted num' }, c.value)))) : null,
        h('div', { class: 'card stack' }, h('h3', null, 'Economía'), h('div', { class: 'row between small' }, h('span', { class: 'muted' }, 'Saldo acumulado'), h('strong', { class: 'num' }, eur(s.economy.balance))), h('div', { class: 'row between small' }, h('span', { class: 'muted' }, 'Devengado este mes'), h('strong', { class: 'num' }, eur(s.economy.accrued))))))));
}

function doClockIn(app) {
  app.act((s) => { startDay(s); return []; });
  toast('Has fichado a las 09:00. Revisa el correo y organiza tu jornada.', { kind: 'success', iconName: 'clock', title: 'Entrada registrada' });
  app.navigate('oficina/resumen');
}

// ---------------------------------------------------------------- Informe de jornada
export function reportCard(app, r) {
  const ev = r.evaluation;
  return h('div', { class: 'card stack' },
    h('div', { class: 'row wrap' }, scoreRing(ev.score), h('div', { class: 'grow' }, h('div', { class: 'small muted' }, `Informe de la jornada ${r.n}`), h('h2', null, ev.gradeName), h('div', { class: 'small text2' }, `${ev.counts.tasksDone}/${ev.counts.tasksTotal} tareas · +${r.xp} XP · salida ${r.clockOut}`)),
      h('button', { class: 'btn', onclick: () => showReport(app, r) }, 'Ver informe completo')),
    r.bossMsg ? h('div', { class: 'row top' }, avatar(r.bossMsg.from, 'sm'), h('div', { class: 'bubble small grow' }, r.bossMsg.text)) : null);
}

export function showReport(app, r) {
  const ev = r.evaluation;
  const career = r.career || {};
  modal({ title: `Evaluación · Jornada ${r.n}`, subtitle: `Salida a las ${r.clockOut}`, wide: true, body: h('div', { class: 'stack-lg' },
    h('div', { class: 'grid g2' },
      h('div', { class: 'row', style: { gap: '18px' } }, scoreRing(ev.score, { lg: true }), h('div', null, h('h2', null, ev.gradeName), h('div', { class: 'text2 small' }, `Factor de volumen de trabajo: ${Math.round(ev.workFactor * 100)} %`), h('div', { class: 'row wrap', style: { marginTop: '8px' } }, h('span', { class: 'badge accent' }, `+${r.xp} XP`), r.economy.map((e) => h('span', { class: 'badge success' }, `${e.concept}: ${eur(e.amount)}`))))),
      bars(DIMENSIONS.map((d) => ({ label: d.name, value: ev.dims[d.id] })))),
    r.bossMsg ? h('div', { class: 'row top' }, avatar(r.bossMsg.from), h('div', { class: 'grow' }, h('div', { class: 'small muted' }, r.bossMsg.from.name), h('div', { class: 'bubble' }, r.bossMsg.text))) : null,
    career.promoted ? h('div', { class: 'callout success' }, icon('trending', 18), h('div', null, h('strong', null, `¡Ascenso! Ahora eres ${career.promoted.title}.`), h('div', { class: 'small' }, `Nuevo salario: ${eur0(career.promoted.salary)} brutos al año.`))) : null,
    career.promotion ? h('div', { class: 'callout accent' }, icon('star', 18), h('div', { class: 'small' }, h('strong', null, 'Propuesta de ascenso. '), `Mañana tendrás la prueba para ${career.promotion.title}.`)) : null,
    career.dismissed ? h('div', { class: 'callout', style: { background: 'var(--danger-bg)' } }, icon('alert', 18), h('div', { class: 'small' }, h('strong', null, 'Despido. '), 'Tras advertencias acumuladas y un rendimiento bajo reiterado, la empresa ha decidido prescindir de ti. Podrás buscar empleo en el portal.')) : null,
    (career.warnings || []).map((w) => h('div', { class: 'callout warning' }, icon('alert', 18), h('div', { class: 'small' }, h('strong', null, 'Advertencia registrada: '), w.reason))),
    (career.cleared || []).map(() => h('div', { class: 'callout success' }, icon('check', 18), h('div', { class: 'small' }, 'Tu buen rendimiento sostenido ha retirado una advertencia anterior.'))),
    (r.achievements || []).length ? h('div', { class: 'row wrap' }, r.achievements.map((a) => h('span', { class: 'badge warning' }, icon('award', 12), 'Logro: ' + a.name))) : null,
    ev.notes?.length || r.consequences?.length ? h('div', { class: 'grid g2' },
      h('div', null, h('h4', { class: 'muted' }, 'Observaciones'), (ev.notes || []).map((n) => h('div', { class: 'error-line small' }, icon('info', 15), n)), !ev.notes?.length ? h('div', { class: 'small muted' }, 'Sin observaciones.') : null),
      h('div', null, h('h4', { class: 'muted' }, 'Consecuencias para próximas jornadas'), (r.consequences || []).map((n) => h('div', { class: 'error-line small' }, icon('arrowRight', 15), n)), !r.consequences?.length ? h('div', { class: 'small muted' }, 'Nada pendiente.') : null)) : null,
    h('div', null, h('h4', { class: 'muted', style: { marginBottom: '6px' } }, 'Tareas'), h('div', { class: 'table-wrap' }, h('table', { class: 'doc-table' }, h('thead', null, h('tr', null, h('th', null, 'Tarea'), h('th', null, 'Prioridad'), h('th', null, 'Estado'), h('th', { style: { textAlign: 'right' } }, 'Nota'))),
      h('tbody', null, r.tasks.map((t) => h('tr', null, h('td', null, t.title, t.mandatory ? h('span', { class: 'badge danger', style: { marginLeft: '6px' } }, 'Oblig.') : null), h('td', null, PRIO_LABEL[t.priority]), h('td', null, h('span', { class: 'badge ' + STATUS[t.status][1] }, STATUS[t.status][0])), h('td', { style: { textAlign: 'right' }, class: 'num' }, t.score != null ? Math.round(t.score * 100) : '—')))))))),
  foot: (close) => [h('button', { class: 'btn', onclick: () => { close(); app.navigate('carrera/evolucion'); } }, 'Ver mi evolución'), h('button', { class: 'btn primary', onclick: close }, 'Cerrar')] });
}

// ---------------------------------------------------------------- Jornada en curso
const visibleTasks = (wd) => wd.tasks.filter((t) => t.availableAt <= wd.clock);
const arrivedEmails = (wd) => wd.emails.filter((e) => e.arrived || e.at <= wd.clock);

function workdayView(app, main, params) {
  const s = app.save;
  const wd = s.workday;
  const tab = TABS.some((t) => t.id === params[0]) ? params[0] : 'resumen';
  const counts = {
    correo: arrivedEmails(wd).filter((e) => !e.read && !e.archived).length,
    tareas: visibleTasks(wd).filter((t) => t.status === 'pending').length,
    agenda: wd.meetings.filter((m) => m.status === 'scheduled').length,
    equipo: wd.conversations.filter((c) => c.status === 'active').length,
    correcciones: wd.corrections.filter((c) => !c.seen).length,
  };
  const openInc = wd.incidents.filter((i) => i.triggered && !i.resolved);
  const ended = wd.clock >= wd.hardEnd;
  const pct = ((wd.clock - wd.startClock) / (wd.endClock - wd.startClock)) * 100;
  const comp = getCompany(wd.companyId);
  const header = h('div', { class: 'card stack' },
    h('div', { class: 'clockbar' },
      h('div', null, h('div', { class: 'tiny muted' }, `${comp.short} · Jornada ${wd.n} · ${dateLong(new Date(wd.dateISO))}`), h('div', { class: 'row' }, h('span', { class: 'clock', 'aria-live': 'polite' }, clockStr(wd.clock)), h('span', { class: 'small muted' }, `/ salida ${clockStr(wd.endClock)}`), wd.overtime ? h('span', { class: 'badge warning' }, 'Prolongación') : null)),
      h('div', { class: 'daybar', title: 'Progreso de la jornada' }, h('div', { class: 'fill', style: { width: Math.min(100, Math.max(0, pct)) + '%' } }),
        wd.meetings.map((m) => h('div', { class: 'mark meeting', title: `${m.title} · ${clockStr(m.at)}`, style: { left: ((m.at - wd.startClock) / (wd.endClock - wd.startClock)) * 100 + '%' } })),
        wd.tasks.filter((t) => t.deadline && t.status === 'pending' && t.availableAt <= wd.clock).map((t) => h('div', { class: 'mark', title: `Plazo: ${t.title} · ${clockStr(t.deadline)}`, style: { left: Math.min(100, ((t.deadline - wd.startClock) / (wd.endClock - wd.startClock)) * 100) + '%' } }))),
      h('div', { class: 'row' },
        h('button', { class: 'btn sm', disabled: ended, title: 'Avanza el reloj hasta el siguiente acontecimiento haciendo trabajo de rutina', onclick: () => { app.act((x) => perform(x, 'routineWork')); } }, icon('coffee', 15), 'Trabajo de rutina'),
        h('button', { class: 'btn sm ' + (wd.clock >= wd.endClock ? 'success' : ''), id: 'btn-clockout', onclick: () => doClockOut(app) }, icon('logout', 15), 'Fichar salida'))),
    h('div', { class: 'pill-tabs', role: 'tablist' }, TABS.map((t) => h('button', { role: 'tab', 'aria-selected': tab === t.id ? 'true' : 'false', onclick: () => app.navigate('oficina/' + t.id) }, icon(t.icon, 15), t.label, counts[t.id] ? h('span', { class: 'badge ' + (t.id === 'correcciones' ? 'warning' : 'accent') }, counts[t.id]) : null))));
  const incBanner = openInc.length ? h('div', { class: 'callout warning', style: { alignItems: 'center' } }, icon('alert', 18), h('div', { class: 'grow small' }, h('strong', null, openInc.length === 1 ? 'Requiere tu atención: ' : `${openInc.length} asuntos requieren tu atención: `), openInc.map((i) => i.title).join(' · ')), h('button', { class: 'btn sm primary', onclick: () => incidentModal(app, openInc[0].id) }, 'Atender')) : null;
  const endBanner = ended ? h('div', { class: 'callout', style: { background: 'var(--danger-bg)' } }, icon('clock', 18), h('div', { class: 'grow small' }, 'La oficina ha cerrado. Ficha la salida para cerrar la jornada.'), h('button', { class: 'btn sm primary', onclick: () => doClockOut(app) }, 'Fichar salida')) : null;
  const body = { resumen: summaryTab, correo: mailTab, tareas: tasksTab, agenda: agendaTab, equipo: teamTab, correcciones: correctionsTab }[tab](app, wd, params);
  main.append(h('div', { class: 'stack' }, header, endBanner, incBanner, body));
  if (app.pendingIncident) { const id = app.pendingIncident; app.pendingIncident = null; if (wd.incidents.find((i) => i.id === id && !i.resolved)) setTimeout(() => incidentModal(app, id), 120); }
}

async function doClockOut(app) {
  const wd = app.save.workday;
  const pendingMand = wd.tasks.filter((t) => t.status === 'pending' && t.mandatory && t.availableAt <= wd.clock).length;
  if (wd.clock < wd.endClock || pendingMand) {
    const msg = [wd.clock < wd.endClock ? `Son las ${clockStr(wd.clock)} y tu jornada termina a las ${clockStr(wd.endClock)}: salir antes penaliza la evaluación de tiempo.` : null, pendingMand ? `Tienes ${pendingMand} tarea(s) obligatoria(s) sin completar.` : null].filter(Boolean).join(' ');
    if (!(await confirmDialog('¿Fichar la salida?', msg + ' Lo que quede pendiente tendrá consecuencias.', { ok: 'Fichar salida', danger: true }))) return;
  }
  const log = dayLog(app.save);
  const report = app.act((s) => clockOut(s), { silent: true, rerender: false });
  app.navigate('oficina');
  if (report) showReport(app, report);
  if (report && log && app.online?.connected()) {
    app.online.submitDay(log, { name: app.save.profile.displayName, claimed: report.evaluation.score }).then((r) => {
      if (r?.accepted) toast(`Jornada validada por el servidor (${r.score}). Ranking online actualizado.`, { kind: 'success', iconName: 'shield' });
      else if (r) toast('El servidor no ha validado la jornada: ' + (r.reason || 'datos incoherentes'), { kind: 'warning', iconName: 'shield' });
    });
  }
}

// ---- Resumen
function summaryTab(app, wd) {
  const tasks = visibleTasks(wd);
  const done = tasks.filter((t) => t.status === 'done');
  const pendingReply = arrivedEmails(wd).filter((e) => e.requiresReply && !e.replied);
  const nextMeeting = wd.meetings.filter((m) => m.status === 'scheduled').sort((a, b) => a.at - b.at)[0];
  const urgent = tasks.filter((t) => t.status === 'pending').sort((a, b) => (a.deadline || 9999) - (b.deadline || 9999) || (b.mandatory - a.mandatory)).slice(0, 5);
  const kpi = (label, value, sub) => h('div', { class: 'card kpi' }, h('span', { class: 'label' }, label), h('span', { class: 'value' }, value), sub ? h('span', { class: 'sub' }, sub) : null);
  const agenda = [
    ...wd.meetings.map((m) => ({ at: m.at, text: m.title, kind: 'meeting', state: m.status === 'attended' ? 'done' : m.status === 'missed' ? 'miss' : '' })),
    ...tasks.filter((t) => t.deadline).map((t) => ({ at: t.deadline, text: 'Plazo · ' + t.title, kind: 'deadline', state: t.status === 'done' ? 'done' : t.status === 'expired' ? 'miss' : '' })),
  ].sort((a, b) => a.at - b.at);
  return h('div', { class: 'grid g-side' },
    h('div', { class: 'stack-lg' },
      h('div', { class: 'grid g4' }, kpi('Tareas', `${done.length}/${tasks.length}`, `${tasks.filter((t) => t.mandatory && t.status === 'pending').length} obligatoria(s) pendiente(s)`), kpi('Correo sin leer', arrivedEmails(wd).filter((e) => !e.read).length, `${pendingReply.length} esperan respuesta`), kpi('Próxima reunión', nextMeeting ? clockStr(nextMeeting.at) : '—', nextMeeting?.title), kpi('Correcciones', wd.corrections.length, `${wd.corrections.filter((c) => !c.seen).length} sin revisar`)),
      h('div', { class: 'card' }, h('div', { class: 'card-head' }, h('h3', { class: 'grow' }, 'Lo siguiente'), h('button', { class: 'btn sm ghost', onclick: () => app.navigate('oficina/tareas') }, 'Todas las tareas', icon('chevronRight', 15))),
        urgent.length ? h('div', { class: 'list' }, urgent.map((t) => taskRow(app, t, wd))) : h('div', { class: 'empty small' }, 'No tienes tareas pendientes disponibles. Revisa el correo o haz trabajo de rutina hasta que llegue algo nuevo.')),
      pendingReply.length ? h('div', { class: 'card' }, h('div', { class: 'card-head' }, h('h3', { class: 'grow' }, 'Correos que esperan respuesta')), h('div', { class: 'list' }, pendingReply.map((e) => emailRow(app, e)))) : null),
    h('div', { class: 'stack-lg' },
      h('div', { class: 'card' }, h('h3', { style: { marginBottom: '12px' } }, 'Agenda de hoy'), agenda.length ? h('div', { class: 'timeline' }, agenda.map((a) => h('div', { class: 'tl-item ' + a.state }, h('div', { class: 'small' }, h('strong', { class: 'num' }, clockStr(a.at)), ' · ', a.text)))) : h('div', { class: 'small muted' }, 'Sin reuniones ni plazos con hora.')),
      h('div', { class: 'card' }, h('h3', { style: { marginBottom: '10px' } }, 'Actividad'), h('div', { class: 'stack small' }, [...wd.notices].reverse().slice(0, 8).map((n) => h('div', { class: 'row top' }, h('span', { class: 'num muted', style: { flex: 'none' } }, clockStr(n.at)), h('span', { class: 'text2' }, n.text))), !wd.notices.length ? h('div', { class: 'muted' }, 'Todo tranquilo por ahora.') : null))));
}

// ---- Correo
function emailRow(app, e, active) {
  return h('button', { class: 'list-item' + (e.read ? '' : ' unread') + (active ? ' active' : ''), onclick: () => app.navigate('oficina/correo/' + e.id) },
    h('span', { class: 'prio ' + e.priority, title: 'Prioridad ' + e.priority }), avatar(e.from, 'sm'),
    h('div', { class: 'grow' }, h('div', { class: 'row between' }, h('span', { class: 'small', style: { fontWeight: e.read ? 500 : 700 } }, e.from?.name || 'Desconocido'), h('span', { class: 'meta num' }, clockStr(e.at))),
      h('div', { class: 'subject small', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, e.subject),
      h('div', { class: 'row', style: { gap: '4px', marginTop: '3px' } }, e.important ? h('span', { class: 'badge warning' }, '★') : null, e.pending ? h('span', { class: 'badge info' }, 'Pendiente') : null, e.attachments?.length ? h('span', { class: 'meta' }, icon('paperclip', 12)) : null, e.requiresReply && !e.replied ? h('span', { class: 'badge accent' }, 'Responder') : null, e.replied ? h('span', { class: 'badge success' }, 'Respondido') : null, e.followupOf || e.story === 'followup_unanswered' ? h('span', { class: 'badge danger' }, 'Reclamación') : null)));
}

function mailTab(app, wd, params) {
  const filter = app._mailFilter || 'entrada';
  const all = arrivedEmails(wd).slice().sort((a, b) => b.at - a.at);
  const list = all.filter((e) => (filter === 'entrada' ? !e.archived : filter === 'importantes' ? e.important : filter === 'pendientes' ? e.pending || (e.requiresReply && !e.replied) : e.archived));
  const selId = params[1];
  const sel = all.find((e) => e.id === selId);
  if (sel && !sel.read) { app.act((s) => perform(s, 'openEmail', sel.id), { rerender: false }); }
  const ws = h('div', { class: 'workspace' + (sel ? ' has-detail' : '') },
    h('div', { class: 'pane list-pane' }, h('div', { class: 'pane-head' }, h('div', { class: 'pill-tabs' }, [['entrada', 'Entrada'], ['pendientes', 'Pendientes'], ['importantes', 'Importantes'], ['archivo', 'Archivo']].map(([id, l]) => h('button', { 'aria-selected': filter === id ? 'true' : 'false', onclick: () => { app._mailFilter = id; app.render(); } }, l)))),
      h('div', { class: 'scroll' }, list.length ? list.map((e) => emailRow(app, e, e.id === selId)) : h('div', { class: 'empty small' }, icon('mail', 28, { class: 'icon' }), h('div', null, 'No hay correos aquí.')))),
    h('div', { class: 'pane detail-pane' }, sel ? emailDetail(app, sel, wd) : h('div', { class: 'empty' }, icon('mail', 32, { class: 'icon' }), h('div', null, 'Selecciona un correo para leerlo.'))));
  return ws;
}

function emailDetail(app, e, wd) {
  const task = e.taskId && wd.tasks.find((t) => t.id === e.taskId);
  const doc = (k) => task?.documents?.[k];
  const date = new Date(wd.dateISO);
  const replyArea = h('div');
  const showCompose = () => {
    const ta = h('textarea', { class: 'input', placeholder: 'Escribe tu respuesta (saludo, respuesta concreta, próximo paso y despedida)…' });
    replyArea.replaceChildren(h('div', { class: 'stack' }, ta, h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => { if (ta.value.trim().split(/\s+/).length < 5) return toast('La respuesta es demasiado breve.', { kind: 'warning' }); const r = app.act((s) => perform(s, 'replyEmail', e.id, { text: ta.value })); toast(r.feedback, { kind: r.score >= 0.8 ? 'success' : 'warning', title: `Respuesta enviada · ${Math.round(r.score * 100)}` }); } }, icon('send', 16), 'Enviar'), h('button', { class: 'btn ghost', onclick: () => replyArea.replaceChildren() }, 'Cancelar'))));
    ta.focus();
  };
  const quick = e.reply && !e.replied ? h('div', { class: 'stack' }, h('h4', { class: 'muted' }, e.phishing ? '¿Qué haces con este correo?' : e.reply.prompt || 'Responder'), h('div', { class: 'col', style: { gap: '8px' } }, e.reply.options.map((o) => h('button', { class: 'check', style: { textAlign: 'left', background: 'none' }, onclick: () => { const r = app.act((s) => perform(s, 'replyEmail', e.id, { optionId: o.id })); toast(r.feedback || 'Hecho.', { kind: r.score >= 0.8 ? 'success' : r.score >= 0.5 ? 'warning' : 'danger', title: e.phishing ? 'Seguridad' : `Respuesta · ${Math.round(r.score * 100)}` }); } }, h('span', null, o.text)))),
    !e.phishing ? h('button', { class: 'btn sm ghost', onclick: showCompose }, icon('reply', 15), 'Redactar una respuesta propia') : null) : null;
  return h('div', { class: 'detail stack' },
    h('div', { class: 'row' }, h('button', { class: 'btn ghost sm', onclick: () => app.navigate('oficina/correo') }, icon('arrowLeft', 15), 'Bandeja'), h('span', { class: 'grow' }),
      h('button', { class: 'btn ghost icon-btn', title: 'Importante', 'aria-pressed': e.important ? 'true' : 'false', onclick: () => app.act((s) => { perform(s, 'toggleEmailFlag', e.id, 'important'); return []; }) }, icon('star', 17)),
      h('button', { class: 'btn ghost icon-btn', title: 'Marcar como pendiente', 'aria-pressed': e.pending ? 'true' : 'false', onclick: () => app.act((s) => { perform(s, 'toggleEmailFlag', e.id, 'pending'); return []; }) }, icon('flag', 17)),
      h('button', { class: 'btn ghost icon-btn', title: e.archived ? 'Devolver a la bandeja' : 'Archivar', onclick: () => { app.act((s) => { perform(s, 'toggleEmailFlag', e.id, 'archived'); return []; }, { rerender: false }); app.navigate('oficina/correo'); } }, icon('archive', 17))),
    h('h2', null, e.subject),
    h('div', { class: 'row' }, avatar(e.from), h('div', { class: 'grow' }, h('div', null, h('strong', null, e.from?.name || '—'), h('span', { class: 'muted small' }, ' · ' + (e.from?.title || ''))), h('div', { class: 'tiny muted' }, `${date.toLocaleDateString('es-ES')} · ${clockStr(e.at)}`)),
      h('span', { class: 'badge ' + (PRIO_BADGE[e.priority] || '') }, 'Prioridad ' + (PRIO_LABEL[e.priority] || e.priority).toLowerCase())),
    e.phishing && e.replied ? h('div', { class: 'callout ' + (e.replyScore >= 0.8 ? 'success' : 'warning') + ' small' }, icon('shield', 16), e.replyFeedback) : null,
    h('div', { class: 'divider' }),
    h('div', { class: 'email-body' }, e.body),
    e.attachments?.length ? h('div', { class: 'row wrap' }, e.attachments.map((a) => h('button', { class: 'attachment', onclick: () => modal({ title: a.name, wide: true, body: renderDocument(doc(a.docIndex)) || h('div', { class: 'muted' }, 'Documento no disponible.') }) }, icon('paperclip', 15), a.name))) : null,
    task ? h('div', { class: 'callout accent' }, icon('tasks', 18), h('div', { class: 'grow small' }, h('strong', null, 'Tarea asociada: '), task.title, ` · ${STATUS[task.status][0]}`), h('button', { class: 'btn sm primary', onclick: () => app.navigate('oficina/tareas/' + task.id) }, 'Abrir tarea')) : null,
    e.meetingId ? h('button', { class: 'btn sm', onclick: () => app.navigate('oficina/agenda') }, icon('calendar', 15), 'Ver en la agenda') : null,
    e.replied ? h('div', { class: 'stack' }, h('h4', { class: 'muted' }, 'Tu respuesta'), h('div', { class: 'bubble me email-body small' }, e.replyText), !e.phishing && e.replyFeedback ? h('div', { class: 'small text2' }, `Valoración ${Math.round(e.replyScore * 100)} · ${e.replyFeedback}`) : null) : null,
    quick,
    !e.reply && !e.replied && !e.phishing ? h('div', { class: 'row' }, h('button', { class: 'btn' + (e.requiresReply ? ' primary' : ''), onclick: showCompose }, icon('reply', 16), 'Responder')) : null,
    replyArea);
}

// ---- Tareas
function taskRow(app, t, wd, active) {
  const st = STATUS[t.status];
  const soon = t.status === 'pending' && t.deadline && t.deadline - wd.clock <= 60;
  return h('button', { class: 'list-item' + (active ? ' active' : ''), onclick: () => app.navigate('oficina/tareas/' + t.id) },
    h('span', { class: 'prio ' + t.priority }),
    h('div', { class: 'grow' }, h('div', { class: 'row between' }, h('span', { class: 'small', style: { fontWeight: 620 } }, t.title), h('span', { class: 'task-status', style: { color: `var(--${st[1] === 'info' ? 'accent' : st[1]})` } }, t.status === 'done' ? Math.round(t.score * 100) : st[0])),
      h('div', { class: 'row wrap', style: { gap: '6px', marginTop: '3px' } }, t.mandatory ? h('span', { class: 'badge danger' }, 'Obligatoria') : null, t.review ? h('span', { class: 'badge accent' }, 'Repaso') : null, t.promotionTest ? h('span', { class: 'badge warning' }, 'Prueba de ascenso') : null,
        h('span', { class: 'meta' }, `${t.estimate} min`), t.deadline ? h('span', { class: 'meta', style: soon ? { color: 'var(--danger)', fontWeight: 650 } : null }, `plazo ${clockStr(t.deadline)}`) : null)));
}

function tasksTab(app, wd, params) {
  const filter = app._taskFilter || 'pendientes';
  const all = visibleTasks(wd).slice().sort((a, b) => (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1) || (b.mandatory - a.mandatory) || ((a.deadline || 9999) - (b.deadline || 9999)));
  const list = all.filter((t) => (filter === 'pendientes' ? t.status === 'pending' : filter === 'hechas' ? t.status !== 'pending' : true));
  const sel = all.find((t) => t.id === params[1]);
  if (sel && sel.status === 'pending' && !sel.startedReal) app.act((s) => { perform(s, 'startTask', sel.id); return []; }, { rerender: false });
  const upcoming = wd.tasks.filter((t) => t.availableAt > wd.clock && !t.hiddenUntilIncident).length;
  return h('div', { class: 'workspace' + (sel ? ' has-detail' : '') },
    h('div', { class: 'pane list-pane' }, h('div', { class: 'pane-head' }, h('div', { class: 'pill-tabs' }, [['pendientes', 'Pendientes'], ['hechas', 'Hechas'], ['todas', 'Todas']].map(([id, l]) => h('button', { 'aria-selected': filter === id ? 'true' : 'false', onclick: () => { app._taskFilter = id; app.render(); } }, l)))),
      h('div', { class: 'scroll' }, list.length ? list.map((t) => taskRow(app, t, wd, t.id === sel?.id)) : h('div', { class: 'empty small' }, 'No hay tareas en esta vista.'),
        upcoming ? h('div', { class: 'tiny muted', style: { padding: '10px 14px' } }, `Llegarán más encargos a lo largo del día.`) : null)),
    h('div', { class: 'pane detail-pane' }, sel ? h('div', { class: 'detail' }, h('button', { class: 'btn ghost sm', style: { marginBottom: '10px' }, onclick: () => app.navigate('oficina/tareas') }, icon('arrowLeft', 15), 'Tareas'), taskDetail(app, sel, wd)) : h('div', { class: 'empty' }, icon('tasks', 32, { class: 'icon' }), h('div', null, 'Selecciona una tarea. Empieza por las obligatorias y las que tienen plazo.'))));
}

function taskDetail(app, t, wd) {
  const cor = wd.corrections.find((c) => c.taskId === t.id);
  return taskWorkspace(t, {
    app, clock: wd.clock, help: app._help?.[t.id], fixed: app._fixed?.[t.id] || [],
    onDraft: (answer) => app.store.update((s) => { const x = s.workday?.tasks.find((y) => y.id === t.id); if (x) x.draft = answer; }, { silent: true }),
    onHelp: () => { const r = app.act((s) => perform(s, 'requestHelp', t.id), { rerender: false }); app._help = { ...(app._help || {}), [t.id]: r }; app.render(); },
    onSubmit: (answer) => {
      const r = app.act((s) => perform(s, 'submitTask', t.id, answer), { rerender: false });
      if (!r) return;
      app._fixed = { ...(app._fixed || {}), [t.id]: r.fixed };
      const pct = Math.round(r.result.score * 100);
      toast(r.correction ? `${r.correction.person.name} quiere comentarte algo sobre esta tarea.` : 'Buen trabajo.', { kind: pct >= 85 ? 'success' : pct >= 60 ? 'warning' : 'danger', title: `Tarea entregada · ${pct}` });
      app.render();
    },
    correction: cor,
    onAck: cor ? () => app.act((s) => perform(s, 'ackCorrection', cor.id)) : null,
    onRetrySubmit: cor && cor.canRetry && !cor.retried ? (answer) => { const r = app.act((s) => perform(s, 'retryTask', t.id, answer), { rerender: false }); if (r) toast(r.result.score >= 0.85 ? 'Corrección aceptada. Así sí.' : 'La corrección aún tiene errores; quedan anotados para repasar.', { kind: r.result.score >= 0.85 ? 'success' : 'warning', title: `Corrección · ${Math.round(r.result.score * 100)}` }); app.act((s) => { const c = s.workday.corrections.find((x) => x.id === cor.id); if (c && !c.seen) return perform(s, 'ackCorrection', c.id); return []; }); } : null,
  });
}

// ---- Agenda
function agendaTab(app, wd) {
  return h('div', { class: 'stack' }, wd.meetings.length ? wd.meetings.slice().sort((a, b) => a.at - b.at).map((m) => {
    const st = { scheduled: ['Programada', 'info'], attended: ['Asistida', 'success'], missed: ['No asististe', 'danger'] }[m.status];
    return h('div', { class: 'card stack' },
      h('div', { class: 'row wrap' }, h('div', { class: 'kpi', style: { minWidth: '70px' } }, h('span', { class: 'value' }, clockStr(m.at)), h('span', { class: 'sub' }, `${m.duration} min`)), h('div', { class: 'grow' }, h('h3', null, m.title), h('div', { class: 'small text2' }, `Convoca ${m.organizerPerson?.name} · ${m.attendees.join(', ')}`)), h('span', { class: 'badge ' + st[1] }, st[0]), m.optional ? h('span', { class: 'badge' }, 'Voluntaria') : null),
      h('ul', { class: 'small text2', style: { margin: 0, paddingLeft: '18px' } }, m.agenda.map((a) => h('li', null, a))),
      m.status === 'scheduled' ? h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => meetingModal(app, m.id) }, icon('users', 16), wd.clock < m.at ? `Ir a la reunión (${clockStr(m.at)})` : 'Entrar en la reunión'), wd.clock > m.at + 5 ? h('span', { class: 'small', style: { color: 'var(--danger)' } }, 'Llegas tarde') : null) : null,
      m.status === 'attended' ? h('div', { class: 'callout small ' + (m.score >= 0.8 ? 'success' : 'warning') }, icon('info', 16), m.feedback || 'Reunión completada.') : null);
  }) : h('div', { class: 'card empty' }, icon('calendar', 30, { class: 'icon' }), h('div', null, 'Hoy no tienes reuniones.')));
}

function meetingModal(app, id) {
  const m = app.save.workday.meetings.find((x) => x.id === id);
  modal({ title: m.title, subtitle: `${clockStr(m.at)} · ${m.duration} min · ${m.attendees.join(', ')}`, iconEl: avatar(m.organizerPerson), body: (close) => h('div', { class: 'stack' },
    app.save.workday.clock < m.at ? h('div', { class: 'callout small' }, icon('clock', 16), `El reloj avanzará hasta las ${clockStr(m.at)} y la reunión ocupará ${m.duration} min.`) : null,
    h('ul', { class: 'small text2', style: { paddingLeft: '18px' } }, m.agenda.map((a) => h('li', null, a))),
    h('div', { class: 'bubble' }, m.decision.prompt),
    h('div', { class: 'col', style: { gap: '8px' } }, m.decision.options.map((o) => h('button', { class: 'check', style: { textAlign: 'left', background: 'none' }, onclick: () => { close(); const r = app.act((s) => perform(s, 'attendMeeting', id, o.id)); toast(r.feedback || 'Reunión terminada.', { kind: r.score >= 0.8 ? 'success' : 'warning', title: r.late ? 'Has llegado tarde' : 'Reunión terminada' }); } }, o.text)))) });
}

// ---- Equipo
function teamTab(app, wd) {
  const s = app.save;
  const ctx = ctxFor(s);
  const convs = wd.conversations.filter((c) => c.status !== 'waiting');
  return h('div', { class: 'grid g-side' },
    h('div', { class: 'stack-lg' }, convs.length ? convs.map((c) => {
      const node = c.nodes[c.node];
      return h('div', { class: 'card stack' }, h('div', { class: 'row' }, avatar(c.person), h('div', { class: 'grow' }, h('strong', null, c.person?.name), h('div', { class: 'tiny muted' }, c.person?.title)), h('span', { class: 'badge ' + (c.status === 'active' ? 'accent' : '') }, c.status === 'active' ? 'Esperando tu respuesta' : 'Terminada')),
        h('div', { class: 'chat' }, c.transcript.map((m) => h('div', { class: 'msg' + (m.from === 'me' ? ' me' : '') }, h('div', { class: 'bubble small' + (m.from === 'me' ? ' me' : '') }, m.text)))),
        c.status === 'active' && node?.options?.length ? h('div', { class: 'col', style: { gap: '6px' } }, node.options.map((o, i) => h('button', { class: 'check', style: { textAlign: 'left', background: 'none' }, onclick: () => app.act((x) => perform(x, 'chatChoose', c.id, i)) }, o.text))) : null);
    }) : h('div', { class: 'card empty' }, icon('message', 30, { class: 'icon' }), h('div', null, 'Nadie te ha escrito todavía. Tus compañeros te hablarán a lo largo del día.'))),
    h('div', { class: 'card' }, h('h3', { style: { marginBottom: '10px' } }, 'Tu equipo'), h('div', { class: 'stack' }, Object.entries(ctx.cast).map(([role, p]) => {
      const st = charState(s, p.id, role);
      return h('div', { class: 'row top' }, avatar(p, 'sm'), h('div', { class: 'grow' }, h('div', { class: 'small', style: { fontWeight: 620 } }, p.name), h('div', { class: 'tiny muted' }, p.title), h('div', { class: 'progress ' + (st.relation >= 30 ? 'success' : st.relation < 0 ? 'danger' : ''), style: { marginTop: '5px' }, title: `Relación: ${st.relation}` }, h('span', { style: { width: Math.max(3, (st.relation + 100) / 2) + '%' } })),
        st.memory?.length ? h('div', { class: 'tiny muted', style: { marginTop: '3px' } }, 'Recuerda: ', st.memory[st.memory.length - 1].text) : null,
        app.ai?.enabled() ? h('button', { class: 'btn sm ghost', style: { marginTop: '4px' }, onclick: (e) => { e.currentTarget.replaceWith(aiChatBox(app, p, { company: ctx.company.name, role, relation: st.relation, memory: (st.memory || []).slice(-4).map((m) => m.text), clock: clockStr(wd.clock) })); } }, icon('message', 14), 'Hablar') : null));
    }))));
}

// ---- Correcciones
function correctionsTab(app, wd) {
  if (!wd.corrections.length) return h('div', { class: 'card empty' }, icon('brain', 30, { class: 'icon' }), h('div', null, 'Sin correcciones hoy. Cuando algo no salga bien, el equipo te lo explicará aquí.'));
  return h('div', { class: 'stack-lg' }, wd.corrections.slice().reverse().map((c) => {
    const t = wd.tasks.find((x) => x.id === c.taskId);
    return h('div', { class: 'stack' }, h('div', { class: 'row' }, h('span', { class: 'small muted grow' }, 'Sobre: ', h('strong', null, t?.title)), h('button', { class: 'btn sm ghost', onclick: () => app.navigate('oficina/tareas/' + c.taskId) }, 'Abrir tarea', icon('chevronRight', 14))),
      correctionCard(c, { onAck: () => app.act((s) => perform(s, 'ackCorrection', c.id)), onRetry: c.canRetry && !c.retried ? () => app.navigate('oficina/tareas/' + c.taskId) : null }));
  }));
}

// ---- Incidencias
function incidentModal(app, id) {
  const wd = app.save.workday;
  const i = wd?.incidents.find((x) => x.id === id);
  if (!i || i.resolved) return;
  modal({ title: i.title, subtitle: `${clockStr(wd.clock)} · ${i.fromPerson?.title || ''}`, iconEl: avatar(i.fromPerson), dismissable: true, body: (close) => h('div', { class: 'stack' },
    h('div', { class: 'bubble' }, i.text),
    i.taskId ? h('div', { class: 'stack' }, h('p', { class: 'small text2' }, 'Este asunto se convierte en una tarea que debes resolver.'), h('button', { class: 'btn primary', onclick: () => { close(); const r = app.act((s) => perform(s, 'resolveIncident', id), { rerender: false }); app.navigate('oficina/tareas/' + r.taskId); } }, icon('arrowRight', 16), 'Atender ahora'))
      : h('div', { class: 'col', style: { gap: '8px' } }, i.options.map((o) => h('button', { class: 'check', style: { textAlign: 'left', background: 'none' }, onclick: () => { close(); const r = app.act((s) => perform(s, 'resolveIncident', id, o.id)); if (r.feedback) toast(r.feedback, { kind: r.score >= 0.8 ? 'success' : r.score >= 0.5 ? 'warning' : 'danger', title: 'Incidencia resuelta' }); } }, o.text)))) });
}
