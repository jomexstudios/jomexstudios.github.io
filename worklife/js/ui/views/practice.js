// MODO LIBRE: práctica sin consecuencias laborales (no afecta a carrera, salario ni ranking).
// El aprendizaje sí cuenta: historial de errores y dominio de habilidades.
import { h, icon, toast } from '../dom.js';
import { taskWorkspace } from './task.js';
import { newPracticeTask, submitPractice } from '../../engine/practice.js';
import { PROFESSIONS, DIFFICULTIES, getProfession } from '../../data/professions.js';
import { templatesFor, getTemplate } from '../../data/content/index.js';
import { getConcept } from '../../data/concepts.js';
import { FORMAT_LABEL } from '../exercises.js';
import { skillName } from '../../progression/skills.js';
import { getCourse } from '../../data/academy.js';
import { dueReviews } from '../../evaluation/corrections.js';

// Ejecuta una tarea de práctica dentro de un contenedor (también lo usa la Academia).
export function practiceRunner(app, task, { source = 'modo libre', courseId, onNext, onBack } = {}) {
  const box = h('div');
  const draw = () => {
    const ws = taskWorkspace(task, {
      app, practice: true, help: task._help, fixed: task._fixed || [], submitLabel: 'Comprobar',
      onHelp: () => { task.helpUsed = true; task._help = { mentor: { name: 'Tu mentor', hue: 30, initials: 'M' }, hint: task.explanation.procedure.slice(0, Math.max(1, Math.ceil(task.explanation.procedure.length / 2))) }; draw(); },
      onSubmit: (answer) => {
        let out;
        app.store.update((s) => { out = submitPractice(s, task, answer, { source, courseId }); });
        task.status = 'done'; task.answer = answer; task.result = out.result; task.score = out.result.score; task._fixed = out.fixed;
        toast(out.result.score >= 0.85 ? 'Correcto.' : 'Revisa los errores y el procedimiento.', { kind: out.result.score >= 0.85 ? 'success' : 'warning', title: `Resultado · ${Math.round(out.result.score * 100)}` });
        draw();
      },
    });
    box.replaceChildren(h('div', { class: 'card pad-lg stack-lg' },
      h('div', { class: 'row wrap' }, onBack ? h('button', { class: 'btn ghost sm', onclick: onBack }, icon('arrowLeft', 15), 'Volver') : null, h('span', { class: 'badge accent' }, 'Práctica sin consecuencias'), h('span', { class: 'grow' }),
        task.status === 'done' && onNext ? h('button', { class: 'btn primary', onclick: onNext }, icon('refresh', 16), 'Otro caso') : null,
        task.status === 'done' ? h('button', { class: 'btn', onclick: () => { task.status = 'pending'; task.result = null; task.draft = null; task.helpUsed = false; task._help = null; draw(); } }, 'Repetir este caso') : null),
      ws));
  };
  draw();
  return box;
}

export function practiceView(app, main, params) {
  const s = app.save;
  const st = app._practice || (app._practice = { professionId: s.career.professionId || 'contabilidad', difficulty: Math.max(1, Math.min(5, (s.career.levelIndex || 0) + 1)), templateId: '', task: null });
  // Ruta directa desde «Mi evolución»: libre/concepto/<id>
  if (params[0] === 'concepto' && params[1] && st.conceptRoute !== params[1]) {
    st.conceptRoute = params[1];
    st.task = newPracticeTask(s, { concept: params[1], professionId: st.professionId, difficulty: st.difficulty });
    st.task.review = params[1];
    st.task.reviewNote = `Repaso de: ${getConcept(params[1]).title}.`;
  }
  if (st.task) {
    const regen = () => { const c = st.task.review; st.task = newPracticeTask(s, { templateId: c ? undefined : st.task.templateId, concept: c || undefined, professionId: st.professionId, difficulty: st.difficulty }); if (c) { st.task.review = c; st.task.reviewNote = `Repaso de: ${getConcept(c).title}.`; } app.render(); };
    main.append(practiceRunner(app, st.task, { onNext: regen, onBack: () => { st.task = null; st.conceptRoute = null; app.navigate('libre'); } }));
    return;
  }
  const templates = templatesFor(st.professionId);
  const due = dueReviews(s, Infinity).slice(0, 8);
  const start = (opts) => { st.task = newPracticeTask(s, { professionId: st.professionId, difficulty: st.difficulty, ...opts }); if (opts.concept) { st.task.review = opts.concept; st.task.reviewNote = `Repaso de: ${getConcept(opts.concept).title}.`; } app.render(); };
  const history = s.practice.history.slice(-8).reverse();
  main.append(h('div', { class: 'stack-lg' },
    h('div', { class: 'card pad-lg hero stack' }, h('div', { class: 'row' }, icon('target', 24), h('h1', null, 'Modo libre')),
      h('p', { class: 'text2' }, 'Practica sin consecuencias: sin jefa, sin plazos y sin afectar a tu carrera, salario o ranking. Elige profesión y dificultad, repite casos, ataca tus errores pendientes y consulta las explicaciones cuando quieras. Lo que aprendas aquí sí cuenta en tu evolución.'),
      h('div', { class: 'grid g3' },
        h('div', { class: 'field' }, h('label', null, 'Profesión'), h('select', { class: 'select', onchange: (e) => { st.professionId = e.target.value; st.templateId = ''; app.render(); } }, PROFESSIONS.filter((p) => p.available).map((p) => h('option', { value: p.id, selected: p.id === st.professionId }, p.name)))),
        h('div', { class: 'field' }, h('label', null, 'Dificultad'), h('select', { class: 'select', onchange: (e) => { st.difficulty = Number(e.target.value); } }, DIFFICULTIES.map((d) => h('option', { value: d.id, selected: d.id === st.difficulty }, d.name)))),
        h('div', { class: 'field' }, h('label', null, ' '), h('button', { class: 'btn primary', onclick: () => start({}) }, icon('play', 16), 'Caso aleatorio')))),
    due.length ? h('div', { class: 'card' }, h('div', { class: 'card-head' }, icon('refresh', 18), h('h3', { class: 'grow' }, 'Repasar mis errores pendientes')), h('div', { class: 'chips' }, due.map((r) => h('button', { class: 'chip', onclick: () => start({ concept: r.concept }) }, getConcept(r.concept).title, r.occurrences > 1 ? ` ×${r.occurrences}` : '')))) : null,
    h('div', { class: 'card' }, h('div', { class: 'card-head' }, h('h3', { class: 'grow' }, `Catálogo de casos · ${getProfession(st.professionId).name}`), h('span', { class: 'tiny muted' }, `${templates.length} plantillas · cada una genera casos distintos`)),
      h('div', { class: 'grid g3' }, templates.map((t) => h('button', { class: 'prof', onclick: () => start({ templateId: t.id }) },
        h('div', { class: 'row' }, h('span', { class: 'badge' }, FORMAT_LABEL[t.format] || t.format), h('span', { class: 'grow' }), h('span', { class: 'tiny muted' }, `${t.estimate} min`)),
        h('strong', { class: 'small' }, t.title), h('span', { class: 'tiny muted' }, `${skillName(t.skill)} · ${t.department || ''}`))))),
    history.length ? h('div', { class: 'card' }, h('h3', { style: { marginBottom: '8px' } }, 'Prácticas recientes'), h('div', { class: 'list' }, history.map((p) => h('div', { class: 'list-item', style: { cursor: 'default' } }, h('div', { class: 'grow small' }, p.title, h('div', { class: 'tiny muted' }, `${p.source}${p.courseId ? ' · ' + (getCourse(p.courseId)?.title || '') : ''}`)), h('span', { class: 'badge ' + (p.score >= 0.85 ? 'success' : p.score >= 0.6 ? 'warning' : 'danger') }, Math.round(p.score * 100)))))) : null));
}
export { getTemplate };
