// Detalle de tarea: ficha, contexto, documentos, ejercicio interactivo, resultado y protocolo de corrección.
// Se reutiliza en la jornada (modo carrera), Modo libre y Academia (modo práctica).
import { h, icon, avatar, scoreRing, PRIO_LABEL, PRIO_BADGE } from '../dom.js';
import { renderDocument } from '../documents.js';
import { buildExercise, FORMAT_LABEL } from '../exercises.js';
import { difficultyName } from '../../data/professions.js';
import { skillName } from '../../progression/skills.js';
import { clockStr } from '../../core/util.js';
import { aiExplainButton, aiTextFeedback } from '../ai-widgets.js';

export const STATUS = { pending: ['Pendiente', 'info'], done: ['Completada', 'success'], expired: ['Vencida', 'danger'] };
const LEVEL_NAME = ['Explicación básica', 'Explicación detallada', 'Explicación en profundidad'];
const CHANNEL = { chat: 'Te escribe por el chat interno', revision: 'Se acerca a tu mesa para revisarlo contigo', reunion: 'Te cita en su despacho' };

export function taskHeader(task, { clock } = {}) {
  const facts = [
    ['Prioridad', h('span', { class: 'badge ' + PRIO_BADGE[task.priority] }, PRIO_LABEL[task.priority])],
    ['Dificultad', difficultyName(task.difficulty)],
    ['Tiempo estimado', `${task.estimate} min`],
    ['Plazo', task.deadline ? clockStr(task.deadline) + (clock != null && task.status === 'pending' && task.deadline - clock < 60 ? ' ⚠' : '') : 'Sin hora fija'],
    ['Departamento', task.department || '—'],
    ['Habilidad', skillName(task.skill)],
    ['Formato', FORMAT_LABEL[task.format]],
    ['Recompensa', `${task.reward} XP base`],
  ];
  const st = STATUS[task.status] || ['—', ''];
  return h('div', { class: 'stack' },
    h('div', { class: 'row wrap' }, h('span', { class: 'badge ' + st[1] }, st[0]), task.mandatory ? h('span', { class: 'badge danger' }, 'Obligatoria') : h('span', { class: 'badge' }, 'Secundaria'),
      task.review ? h('span', { class: 'badge accent' }, icon('refresh', 12), 'Repaso') : null, task.promotionTest ? h('span', { class: 'badge warning' }, icon('star', 12), 'Prueba de ascenso') : null, task.helpUsed ? h('span', { class: 'badge' }, 'Con ayuda del mentor') : null),
    h('h2', null, task.title),
    h('p', { class: 'text2', style: { margin: 0 } }, task.brief),
    h('div', { class: 'facts' }, facts.map(([k, v]) => h('div', { class: 'fact' }, h('div', { class: 'k' }, k), h('div', { class: 'v small' }, v)))));
}

export function taskBrief(task) {
  return h('div', { class: 'grid g2' },
    h('div', { class: 'stack' },
      h('div', null, h('h4', { class: 'muted' }, 'Contexto'), h('p', { class: 'text2' }, task.context)),
      h('div', null, h('h4', { class: 'muted' }, 'Problema'), h('p', null, h('strong', null, task.problem)))),
    h('div', { class: 'stack' },
      task.objectives?.length ? h('div', null, h('h4', { class: 'muted' }, 'Objetivos'), h('ul', { class: 'small text2', style: { margin: '6px 0', paddingLeft: '18px' } }, task.objectives.map((o) => h('li', null, o)))) : null,
      task.constraints?.length ? h('div', null, h('h4', { class: 'muted' }, 'Restricciones'), h('ul', { class: 'small text2', style: { margin: '6px 0', paddingLeft: '18px' } }, task.constraints.map((o) => h('li', null, o)))) : null,
      task.reviewNote ? h('div', { class: 'callout accent small' }, icon('refresh', 16), task.reviewNote) : null));
}

export function resultBox(result, { title = 'Resultado', fixed = [] } = {}) {
  const pct = Math.round(result.score * 100);
  return h('div', { class: 'result-box stack fade-in' },
    h('div', { class: 'row' }, scoreRing(pct), h('div', { class: 'grow' }, h('h3', null, title), h('div', { class: 'small text2' }, pct >= 85 ? 'Trabajo correcto.' : pct >= 70 ? 'Correcto en lo esencial, con algún fallo.' : pct >= 50 ? 'Hay errores relevantes que corregir.' : 'El resultado no es válido tal como está.'))),
    result.notes?.length ? h('div', null, result.notes.map((n) => h('div', { class: 'small', style: { color: 'var(--success)' } }, n.startsWith('✓') ? n : '✓ ' + n))) : null,
    result.errors?.length ? h('div', null, result.errors.map((e) => h('div', { class: 'error-line' }, h('span', { style: { color: e.severity >= 3 ? 'var(--danger)' : e.severity === 2 ? 'var(--warning)' : 'var(--muted)', flex: 'none' } }, icon('alert', 16)), h('span', null, e.detail)))) : null,
    fixed.length ? h('div', { class: 'callout success small' }, icon('check', 16), `Has demostrado dominar ${fixed.length === 1 ? 'un concepto' : fixed.length + ' conceptos'} en el que habías fallado antes: queda marcado como corregido en tu evolución.`) : null);
}

// Protocolo de corrección narrativo.
export function correctionCard(cor, { onAck, onRetry, retrying } = {}) {
  return h('div', { class: 'correction fade-in' },
    h('div', { class: 'ch' }, avatar(cor.person), h('div', { class: 'grow' }, h('strong', null, cor.person.name), h('div', { class: 'tiny muted' }, `${cor.person.title} · ${CHANNEL[cor.channel]}`)),
      h('span', { class: 'badge ' + (cor.severity >= 3 ? 'danger' : cor.severity === 2 ? 'warning' : '') }, cor.severity >= 3 ? 'Error grave' : cor.severity === 2 ? 'Error importante' : 'Error leve')),
    h('div', { class: 'cb stack' },
      h('div', { class: 'bubble' }, cor.opener),
      cor.errors?.length ? h('div', null, h('h4', { class: 'muted', style: { marginBottom: '4px' } }, '1 · Qué ha fallado'), cor.errors.map((e) => h('div', { class: 'error-line' }, icon('alert', 15), h('span', null, e.detail)))) : null,
      cor.lessons?.length ? h('div', { class: 'stack' }, h('h4', { class: 'muted' }, '2 · Por qué'), cor.lessons.map((l) => h('div', { class: 'callout' }, icon('book', 18), h('div', { class: 'grow' },
        h('div', { class: 'row wrap', style: { gap: '6px', marginBottom: '4px' } }, h('strong', null, l.title), h('span', { class: 'badge accent' }, LEVEL_NAME[l.level]), l.repeated ? h('span', { class: 'badge warning' }, 'Error repetido') : null),
        h('div', { class: 'small text2' }, l.text))))) : null,
      cor.procedure?.length ? h('div', null, h('h4', { class: 'muted', style: { marginBottom: '6px' } }, '3 · Procedimiento correcto'), h('ol', { class: 'small', style: { paddingLeft: '20px', margin: 0, lineHeight: 1.7 } }, cor.procedure.map((p) => h('li', null, p)))) : null,
      cor.summary ? h('div', { class: 'small text2' }, h('strong', null, 'Solución: '), cor.summary) : null,
      cor.norma ? h('div', { class: 'tiny muted' }, icon('scale', 13), ' Referencia: ', cor.norma) : null,
      cor.external ? h('div', { class: 'callout warning small' }, icon('alert', 16), 'Este error puede tener consecuencias fuera de la empresa: es probable que el tercero afectado se ponga en contacto en próximas jornadas.') : null,
      cor.closer ? h('div', { class: 'bubble' }, cor.closer) : null,
      h('div', { class: 'tiny muted' }, 'Queda registrado en «Mi evolución profesional» y volverá como repaso hasta que demuestres que lo dominas.'),
      (onAck || onRetry) ? h('div', { class: 'row wrap' },
        onRetry && cor.canRetry && !cor.retried ? h('button', { class: 'btn primary', onclick: onRetry, disabled: retrying }, icon('refresh', 16), 'Corregir ahora') : null,
        onAck && !cor.seen ? h('button', { class: 'btn', onclick: onAck }, icon('check', 16), `Entendido (${cor.timeCost} min)`) : null,
        cor.retried ? h('span', { class: 'badge ' + (cor.retryScore >= 0.85 ? 'success' : 'warning') }, `Corrección entregada: ${Math.round(cor.retryScore * 100)}`) : null) : null));
}

// Panel completo de trabajo sobre la tarea.
// opts: { clock, onDraft(answer), onSubmit(answer), onHelp(), help, correction, onAck, onRetrySubmit(answer), submitLabel, practice }
export function taskWorkspace(task, opts = {}) {
  const root = h('div', { class: 'stack-lg' });
  const draw = (retryMode = false) => {
    const locked = task.status !== 'pending' && !retryMode;
    const initial = retryMode ? task.answer : task.status === 'pending' ? task.draft : task.answer;
    const w = buildExercise(task, { initial, locked, onChange: retryMode ? null : opts.onDraft });
    const docs = !w.rendersDocuments && task.documents?.length ? h('div', { class: 'stack' }, h('h4', { class: 'muted' }, `Documentación (${task.documents.length})`), task.documents.map((d) => renderDocument(d))) : null;
    let submitBtn = null;
    if (task.status === 'pending') {
      submitBtn = h('button', { class: 'btn primary lg', onclick: () => opts.onSubmit?.(w.getAnswer()) }, icon('send', 17), opts.submitLabel || 'Entregar tarea');
    } else if (retryMode) {
      submitBtn = h('button', { class: 'btn primary lg', onclick: () => opts.onRetrySubmit?.(w.getAnswer()) }, icon('send', 17), 'Entregar corrección');
    }
    const help = opts.help ? h('div', { class: 'callout accent' }, avatar(opts.help.mentor, 'sm'), h('div', { class: 'grow small' }, h('strong', null, `${opts.help.mentor.name}: `), 'Yo empezaría así…', h('ol', { style: { margin: '6px 0 0', paddingLeft: '18px' } }, opts.help.hint.map((p) => h('li', null, p))))) : null;
    const children = [
      taskHeader(task, { clock: opts.clock }),
      taskBrief(task),
      docs,
      h('div', { class: 'stack' }, h('div', { class: 'row' }, h('h3', { class: 'grow' }, retryMode ? 'Corrige tu respuesta' : 'Tu trabajo'), h('span', { class: 'badge' }, FORMAT_LABEL[task.format])), help, w.el),
    ];
    if (task.status === 'pending' || retryMode) {
      children.push(h('div', { class: 'row wrap' }, submitBtn,
        task.status === 'pending' && opts.onHelp && !task.helpUsed ? h('button', { class: 'btn', onclick: opts.onHelp, title: 'Cuesta 10 minutos y la nota máxima baja al 80 %' }, icon('help', 16), 'Consultar al mentor (−20 %)') : null,
        retryMode ? h('button', { class: 'btn ghost', onclick: () => draw(false) }, 'Cancelar') : null,
        h('span', { class: 'grow' }),
        task.status === 'pending' && !opts.practice ? h('span', { class: 'tiny muted' }, `Al entregar el reloj avanza ${task.estimate} min`) : null));
    }
    if (task.status === 'expired') children.push(h('div', { class: 'callout warning' }, icon('clock', 18), h('div', { class: 'small' }, h('strong', null, 'Plazo vencido. '), 'La tarea ya no puede entregarse hoy. ', task.explanation?.summary ? 'Solución de referencia: ' + task.explanation.summary : '')));
    if (task.result && !retryMode) {
      children.push(resultBox(task.result, { fixed: opts.fixed || [] }));
      if (task.retryResult) children.push(resultBox(task.retryResult, { title: 'Corrección' }));
      if (opts.correction) children.push(correctionCard(opts.correction, { onAck: opts.onAck, onRetry: opts.onRetrySubmit ? () => draw(true) : null }));
      if (opts.app && task.result.errors?.length) children.push(aiExplainButton(opts.app, { task: task.title, context: task.context, errors: task.result.errors.slice(0, 5), procedure: task.explanation?.procedure, summary: task.explanation?.summary, norma: task.explanation?.norma }));
      if (opts.app && task.format === 'compose' && task.answer?.text) children.push(aiTextFeedback(opts.app, task, task.answer.text));
      else if (task.explanation && (opts.practice || task.result.score < 1)) children.push(h('details', { class: 'card flat' }, h('summary', { style: { cursor: 'pointer', fontWeight: 600 } }, 'Ver procedimiento y solución de referencia'),
        h('div', { class: 'stack', style: { marginTop: '10px' } }, task.explanation.summary ? h('div', { class: 'small' }, task.explanation.summary) : null, h('ol', { class: 'small text2', style: { paddingLeft: '20px' } }, (task.explanation.procedure || []).map((p) => h('li', null, p))), task.explanation.norma ? h('div', { class: 'tiny muted' }, 'Referencia: ' + task.explanation.norma) : null)));
      if (task.status === 'done' && w.reveal) setTimeout(() => w.reveal(task.result), 0);
    }
    root.replaceChildren(...children.filter(Boolean));
  };
  draw(false);
  return root;
}
