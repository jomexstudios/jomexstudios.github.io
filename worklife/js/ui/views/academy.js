// ACADEMIA: cursos con lecciones y ejercicios prácticos (mismas plantillas que las jornadas).
// Completar un curso hace más probable que esas tareas aparezcan en tu trabajo.
import { h, icon, toast } from '../dom.js';
import { COURSES, getCourse } from '../../data/academy.js';
import { getTemplate } from '../../data/content/index.js';
import { practiceRunner } from './practice.js';
import { newPracticeTask } from '../../engine/practice.js';
import { FORMAT_LABEL } from '../exercises.js';

const courseState = (s, id) => s.academy.courses[id] || { lessonsRead: [], exercises: [], completed: false };
const passedExercises = (st) => new Set(st.exercises.filter((e) => e.score >= 0.7).map((e) => e.templateId));
export function courseProgress(s, c) {
  const st = courseState(s, c.id);
  const need = Math.min(c.exercises.length, 3);
  const passed = passedExercises(st).size;
  const pct = Math.round(((st.lessonsRead.length / c.lessons.length) * 0.4 + Math.min(1, passed / need) * 0.6) * 100);
  return { st, need, passed, pct, done: st.completed };
}
function maybeComplete(app, c) {
  const s = app.save;
  const p = courseProgress(s, c);
  if (!p.st.completed && p.st.lessonsRead.length >= c.lessons.length && p.passed >= p.need) {
    app.store.update((x) => { const st = x.academy.courses[c.id] || (x.academy.courses[c.id] = { lessonsRead: [], exercises: [], completed: false }); st.completed = true; st.completedAt = Date.now(); });
    toast(`Has completado «${c.title}». Verás más tareas de este ámbito en tus jornadas.`, { kind: 'success', title: 'Curso completado', iconName: 'award' });
  }
}

export function academyView(app, main, params) {
  const s = app.save;
  const course = params[0] && getCourse(params[0]);
  if (!course) {
    main.append(h('div', { class: 'stack-lg' },
      h('div', { class: 'card pad-lg hero stack' }, h('div', { class: 'row' }, icon('academy', 24), h('h1', null, 'Academia')), h('p', { class: 'text2' }, 'Formación práctica: lecciones breves y casos reales generados con los mismos escenarios que encontrarás en la oficina. Para completar un curso, lee todas las lecciones y supera al menos tres ejercicios (≥ 70).')),
      h('div', { class: 'grid g3' }, COURSES.map((c) => { const p = courseProgress(s, c); return h('button', { class: 'prof', onclick: () => app.navigate('academia/' + c.id) },
        h('div', { class: 'row' }, h('div', { class: 'ic' }, icon('book', 20)), h('span', { class: 'grow' }), p.done ? h('span', { class: 'badge success' }, icon('check', 12), 'Completado') : p.pct ? h('span', { class: 'badge accent' }, `${p.pct} %`) : h('span', { class: 'badge' }, `${c.minutes} min`)),
        h('strong', null, c.title), h('span', { class: 'small text2' }, `${c.area} · ${c.level}`), h('span', { class: 'tiny muted' }, `${c.lessons.length} lecciones · ${c.exercises.length} ejercicios`),
        h('div', { class: 'progress ' + (p.done ? 'success' : '') }, h('span', { style: { width: p.pct + '%' } }))); }))));
    return;
  }
  const st = app._academy || (app._academy = {});
  if (st.courseId !== course.id) { st.courseId = course.id; st.lesson = 0; st.task = null; }
  if (st.task) {
    main.append(practiceRunner(app, st.task, { source: 'academia', courseId: course.id,
      onNext: () => { st.task = newPracticeTask(s, { templateId: st.task.templateId, professionId: s.career.professionId || 'contabilidad', difficulty: st.task.difficulty }); app.render(); },
      onBack: () => { st.task = null; maybeComplete(app, course); app.render(); } }));
    return;
  }
  const p = courseProgress(s, course);
  const lesson = course.lessons[st.lesson];
  const passed = passedExercises(p.st);
  const markRead = (i) => app.store.update((x) => { const cs = x.academy.courses[course.id] || (x.academy.courses[course.id] = { lessonsRead: [], exercises: [], completed: false }); if (!cs.lessonsRead.includes(i)) cs.lessonsRead.push(i); });
  main.append(h('div', { class: 'stack-lg' },
    h('div', { class: 'row wrap' }, h('button', { class: 'btn ghost sm', onclick: () => app.navigate('academia') }, icon('arrowLeft', 15), 'Cursos'), h('h2', { class: 'grow' }, course.title), p.done ? h('span', { class: 'badge success' }, 'Completado') : h('span', { class: 'badge accent' }, `${p.pct} %`)),
    h('div', { class: 'grid g-side' },
      h('div', { class: 'card pad-lg stack' },
        h('div', { class: 'small muted' }, `Lección ${st.lesson + 1} de ${course.lessons.length}`), h('h2', null, lesson.title),
        h('div', { class: 'lesson-body' }, lesson.body),
        lesson.points?.length ? h('div', { class: 'callout accent' }, icon('sparkles', 18), h('ul', { class: 'small', style: { margin: 0, paddingLeft: '18px' } }, lesson.points.map((x) => h('li', null, x)))) : null,
        h('div', { class: 'row' }, h('button', { class: 'btn', disabled: st.lesson === 0, onclick: () => { st.lesson--; app.render(); } }, icon('arrowLeft', 16), 'Anterior'), h('span', { class: 'grow' }),
          h('button', { class: 'btn primary', onclick: () => { markRead(st.lesson); if (st.lesson < course.lessons.length - 1) st.lesson++; maybeComplete(app, course); app.render(); } }, p.st.lessonsRead.includes(st.lesson) ? 'Siguiente' : 'Marcar como leída', icon('arrowRight', 16)))),
      h('div', { class: 'stack' },
        h('div', { class: 'card' }, h('h3', { style: { marginBottom: '8px' } }, 'Lecciones'), h('div', { class: 'list' }, course.lessons.map((l, i) => h('button', { class: 'list-item' + (i === st.lesson ? ' active' : ''), onclick: () => { st.lesson = i; app.render(); } }, h('span', { style: { color: p.st.lessonsRead.includes(i) ? 'var(--success)' : 'var(--muted)' } }, icon(p.st.lessonsRead.includes(i) ? 'check' : 'book', 16)), h('span', { class: 'small grow' }, l.title))))),
        h('div', { class: 'card' }, h('h3', { style: { marginBottom: '4px' } }, 'Ejercicios prácticos'), h('div', { class: 'tiny muted', style: { marginBottom: '8px' } }, `Superados ${p.passed}/${p.need} necesarios`), h('div', { class: 'list' }, course.exercises.map((id) => { const t = getTemplate(id); if (!t) return null; return h('button', { class: 'list-item', onclick: () => { st.task = newPracticeTask(s, { templateId: id, professionId: s.career.professionId || 'contabilidad', difficulty: Math.max(t.difficulty?.[0] || 1, Math.min(t.difficulty?.[1] || 5, (s.career.levelIndex || 0) + 1)) }); app.render(); } },
          h('span', { style: { color: passed.has(id) ? 'var(--success)' : 'var(--accent)' } }, icon(passed.has(id) ? 'check' : 'play', 16)), h('div', { class: 'grow' }, h('div', { class: 'small' }, t.title), h('div', { class: 'tiny muted' }, FORMAT_LABEL[t.format]))); })))))));
}
