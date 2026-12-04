// MI CARRERA: perfil, puesto, escala, ascenso, advertencias, historial, economía, relaciones y
// MI EVOLUCIÓN PROFESIONAL (errores, lecciones, habilidades, estadísticas y repaso).
import { h, icon, avatar, modal } from '../dom.js';
import { lineChart, bars, radar } from '../charts.js';
import { showReport } from './office.js';
import { getProfession, getTrack, getLevel, SKILLS } from '../../data/professions.js';
import { getCompany, companyCast } from '../../data/companies.js';
import { getConcept } from '../../data/concepts.js';
import { promotionStatus, activeWarnings } from '../../progression/career.js';
import { skillList } from '../../progression/skills.js';
import { DIMENSIONS } from '../../evaluation/performance.js';
import { eur, eur0, avg, seniorityStr } from '../../core/util.js';
import { aiExplainButton } from '../ai-widgets.js';

const TABS = [['resumen', 'Resumen'], ['evolucion', 'Mi evolución profesional'], ['historial', 'Historial y economía'], ['relaciones', 'Relaciones']];

export function careerView(app, main, params) {
  const tab = TABS.some(([id]) => id === params[0]) ? params[0] : 'resumen';
  main.append(h('div', { class: 'stack-lg' },
    h('div', { class: 'pill-tabs', role: 'tablist' }, TABS.map(([id, l]) => h('button', { role: 'tab', 'aria-selected': tab === id ? 'true' : 'false', onclick: () => app.navigate('carrera/' + id) }, l))),
    { resumen: summary, evolucion: evolution, historial: history, relaciones: relations }[tab](app, params)));
}

const careerDays = (s) => s.stats.days.filter((d) => d.mode === 'career');

function summary(app) {
  const s = app.save;
  const c = s.career;
  const prof = getProfession(c.professionId);
  const track = getTrack(c.professionId, c.trackId);
  const lvl = getLevel(c);
  const comp = getCompany(c.companyId);
  const days = careerDays(s);
  const ps = promotionStatus(s);
  const warns = activeWarnings(c, c.totalDays + 1);
  const last10 = days.slice(-10);
  const dimAvg = DIMENSIONS.map((d) => ({ label: d.name, value: last10.length ? avg(last10, (x) => x.dims?.[d.id] || 0) : 0 }));
  const kpi = (l, v, sub) => h('div', { class: 'card kpi' }, h('span', { class: 'label' }, l), h('span', { class: 'value' }, v), sub ? h('span', { class: 'sub' }, sub) : null);
  return h('div', { class: 'stack-lg' },
    h('div', { class: 'card pad-lg hero' }, h('div', { class: 'row wrap', style: { gap: '18px' } }, avatar({ name: s.profile.displayName, hue: s.profile.avatarHue }, 'lg'),
      h('div', { class: 'grow' }, h('h1', null, s.profile.displayName), h('div', { class: 'text2' }, `${lvl?.title || 'Sin puesto'}${comp ? ' · ' + comp.name : ' · En búsqueda de empleo'}`), h('div', { class: 'small muted' }, [prof?.name, s.profile.city, s.profile.studies].filter(Boolean).join(' · '))),
      h('div', { class: 'row wrap' }, h('span', { class: 'badge accent' }, `${c.xp} XP`), h('span', { class: 'badge ' + (c.reputation >= 65 ? 'success' : c.reputation < 40 ? 'danger' : '') }, `Reputación ${Math.round(c.reputation)}`)))),
    h('div', { class: 'grid g4' }, kpi('Jornadas trabajadas', days.length, `${seniorityStr(c.daysAtCompany)} en la empresa actual`), kpi('Rendimiento medio', days.length ? Math.round(avg(days.slice(-10), (d) => d.score)) : '—', 'últimas 10 jornadas'), kpi('Salario bruto anual', c.salary ? eur0(c.salary) : '—', `Saldo: ${eur(s.economy.balance)}`), kpi('Tareas completadas', s.stats.tasksDone, `${s.stats.tasksFailed} con resultado insuficiente`)),
    h('div', { class: 'grid g2' },
      h('div', { class: 'card' }, h('div', { class: 'card-head' }, h('h3', { class: 'grow' }, 'Evolución del rendimiento'), h('span', { class: 'tiny muted' }, 'línea discontinua: 70 = jornada buena')), lineChart(days.slice(-30).map((d) => ({ x: d.n, v: d.score })), { refLine: 70, label: 'Puntuación por jornada' })),
      h('div', { class: 'card' }, h('h3', { style: { marginBottom: '8px' } }, 'Perfil de competencias (últimas 10 jornadas)'), last10.length ? radar(dimAvg) : h('div', { class: 'empty small' }, 'Completa jornadas para ver tu perfil.'))),
    h('div', { class: 'grid g2' },
      track ? h('div', { class: 'card' }, h('h3', { style: { marginBottom: '10px' } }, `Escala profesional · ${prof.name}`), h('div', { class: 'ladder' }, track.levels.map((l, i) => h('div', { class: 'step ' + (i < c.levelIndex ? 'done' : i === c.levelIndex ? 'current' : '') }, h('span', { class: 'dot' }), h('div', { class: 'grow' }, h('div', { style: { fontWeight: i === c.levelIndex ? 700 : 500 } }, l.title), h('div', { class: 'tiny muted' }, `${eur0(l.salary)} base · ${i === 0 ? 'Entrada' : `Requisitos: ${l.req.days} jornadas, media ≥ ${l.req.avg}, ${l.req.mastered} habilidades`}`)), i === c.levelIndex ? h('span', { class: 'badge accent' }, 'Actual') : null)))) : null,
      h('div', { class: 'stack-lg' },
        ps.possible ? h('div', { class: 'card stack' }, h('div', { class: 'row' }, icon('trending', 18), h('h3', { class: 'grow' }, 'Camino al ascenso'), ps.ready ? h('span', { class: 'badge success' }, 'Listo para proponer') : null),
          h('div', { class: 'small text2' }, `Siguiente puesto: ${ps.next.title}. Cuando cumplas los requisitos, tu responsable te propondrá y tendrás una prueba al día siguiente.`),
          ps.checks.map((x) => h('div', { class: 'row small' }, h('span', { style: { color: x.ok ? 'var(--success)' : 'var(--muted)' } }, icon(x.ok ? 'check' : 'clock', 15)), h('span', { class: 'grow' }, x.label), h('strong', { class: 'num' }, x.value))),
          ps.cooldown ? h('div', { class: 'callout warning small' }, icon('clock', 16), 'Tras una prueba no superada hay que esperar unas jornadas para volver a intentarlo.') : null,
          c.promotion ? h('div', { class: 'callout accent small' }, icon('star', 16), `Prueba de ascenso a ${c.promotion.title} en la jornada ${c.promotion.testDay}.`) : null) : h('div', { class: 'card' }, h('div', { class: 'small text2' }, ps.reason || 'Sin escala activa.')),
        h('div', { class: 'card stack' }, h('h3', null, 'Advertencias'), warns.length ? warns.map((w) => h('div', { class: 'callout warning small' }, icon('alert', 16), h('div', null, h('strong', null, `Jornada ${w.day}: `), w.reason, h('div', { class: 'tiny muted' }, `Gravedad ${w.severity} · caduca en la jornada ${w.expiresDay}. Tres jornadas seguidas ≥ 75 retiran una advertencia.`)))) : h('div', { class: 'small muted' }, 'No tienes advertencias activas. Una mala jornada aislada nunca supone un despido: solo el bajo rendimiento reiterado con advertencias acumuladas.')),
        h('div', { class: 'card' }, h('h3', { style: { marginBottom: '8px' } }, 'Media por dimensión'), bars(dimAvg)))));
}

// ------------------------------------------------------------ MI EVOLUCIÓN PROFESIONAL
function evolution(app) {
  const s = app.save;
  const recs = Object.values(s.errors);
  const filter = app._evoFilter || 'pendientes';
  const corrected = recs.filter((r) => r.corrected);
  const pending = recs.filter((r) => !r.corrected);
  const repeated = recs.filter((r) => r.occurrences > 1 || r.repeats > 0);
  const list = (filter === 'pendientes' ? pending : filter === 'corregidos' ? corrected : filter === 'repetidos' ? repeated : recs).slice().sort((a, b) => (b.lastDay || 0) - (a.lastDay || 0) || b.occurrences - a.occurrences);
  const byCat = {};
  recs.forEach((r) => { const k = r.category || 'Otros'; byCat[k] = byCat[k] || { total: 0, open: 0 }; byCat[k].total += r.occurrences; if (!r.corrected) byCat[k].open++; });
  const byDiff = [1, 2, 3, 4, 5].map((d) => ({ label: ['Principiante', 'Intermedio', 'Avanzado', 'Experto', 'Directivo'][d - 1], value: recs.filter((r) => (r.maxDifficulty || 1) === d).reduce((x, r) => x + r.occurrences, 0) }));
  const skills = skillList(s).filter((k) => k.attempts > 0).sort((a, b) => b.level - a.level);
  const notTried = skillList(s).filter((k) => !k.attempts);
  const kpi = (l, v, sub, tone) => h('div', { class: 'card kpi' }, h('span', { class: 'label' }, l), h('span', { class: 'value', style: tone ? { color: `var(--${tone})` } : null }, v), sub ? h('span', { class: 'sub' }, sub) : null);
  const totalOcc = recs.reduce((x, r) => x + r.occurrences, 0);
  const maxCat = Math.max(1, ...Object.values(byCat).map((v) => v.total));
  return h('div', { class: 'stack-lg' },
    h('div', { class: 'callout accent' }, icon('brain', 20), h('div', { class: 'small' }, h('strong', null, 'Tu historial de aprendizaje. '), 'Cada error queda registrado con su explicación. Vuelve como repaso en tus jornadas (repetición espaciada) y se marca como corregido cuando lo resuelves bien dos veces seguidas. Si se repite, la explicación se vuelve más profunda.')),
    h('div', { class: 'grid g4' }, kpi('Errores cometidos', totalOcc, `${recs.length} conceptos distintos`), kpi('Corregidos', corrected.length, 'demostrado en la práctica', 'success'), kpi('Pendientes', pending.length, 'programados para repaso', pending.length ? 'warning' : null), kpi('Repetidos', repeated.length, 'conceptos con más de un fallo', repeated.length ? 'danger' : null)),
    h('div', { class: 'grid g2' },
      h('div', { class: 'card' }, h('h3', { style: { marginBottom: '8px' } }, 'Errores por categoría'), Object.keys(byCat).length ? bars(Object.entries(byCat).sort((a, b) => b[1].total - a[1].total).map(([k, v]) => ({ label: `${k}${v.open ? ` (${v.open} abiertos)` : ''}`, value: v.total, tone: v.open ? 'warning' : 'success' })), { max: maxCat }) : h('div', { class: 'empty small' }, 'Sin errores registrados todavía.')),
      h('div', { class: 'card' }, h('h3', { style: { marginBottom: '8px' } }, 'Errores por nivel de dificultad'), totalOcc ? bars(byDiff, { max: Math.max(1, ...byDiff.map((d) => d.value)) }) : h('div', { class: 'empty small' }, '—'))),
    h('div', { class: 'card' }, h('div', { class: 'card-head' }, h('h3', { class: 'grow' }, 'Errores y lecciones'), h('div', { class: 'pill-tabs' }, [['pendientes', 'Pendientes'], ['repetidos', 'Repetidos'], ['corregidos', 'Corregidos'], ['todos', 'Todos']].map(([id, l]) => h('button', { 'aria-selected': filter === id ? 'true' : 'false', onclick: () => { app._evoFilter = id; app.render(); } }, l)))),
      list.length ? h('div', { class: 'list' }, list.map((r) => errorRow(app, r))) : h('div', { class: 'empty small' }, filter === 'pendientes' ? '¡Nada pendiente! Sigue así.' : 'Nada en esta vista.')),
    h('div', { class: 'grid g2' },
      h('div', { class: 'card' }, h('h3', { style: { marginBottom: '8px' } }, 'Habilidades'), skills.length ? h('div', { class: 'stack' }, skills.map((k) => h('div', null, h('div', { class: 'row between small' }, h('span', null, k.name, k.mastered ? h('span', { class: 'badge success', style: { marginLeft: '6px' } }, 'Dominada') : null), h('span', { class: 'num muted' }, `${Math.round(k.level)} · ${k.attempts} intentos`)), h('div', { class: 'progress ' + (k.mastered ? 'success' : k.level < 45 ? 'warning' : ''), style: { marginTop: '4px' } }, h('span', { style: { width: k.level + '%' } }))))) : h('div', { class: 'empty small' }, 'Aún no hay datos.')),
      h('div', { class: 'card stack' }, h('h3', null, 'Pendientes de aprender'), h('div', { class: 'small text2' }, 'Habilidades que todavía no has trabajado:'), h('div', { class: 'chips' }, notTried.map((k) => h('span', { class: 'badge' }, k.name))),
        h('div', { class: 'divider' }), h('h3', null, 'Estadísticas de aprendizaje'),
        [['Sesiones de práctica (modo libre + academia)', s.practice.sessions], ['Cursos completados', Object.values(s.academy.courses).filter((c) => c.completed).length], ['Correos respondidos', s.stats.emailsAnswered], ['Incidencias resueltas', s.stats.incidentsSolved], ['Reuniones', s.stats.meetingsAttended]].map(([k, v]) => h('div', { class: 'row between small' }, h('span', { class: 'muted' }, k), h('strong', { class: 'num' }, v))))));
}

function errorRow(app, r) {
  const c = getConcept(r.concept);
  const last = r.history[r.history.length - 1];
  return h('div', { class: 'list-item', style: { cursor: 'default', flexWrap: 'wrap' } },
    h('span', { style: { color: r.corrected ? 'var(--success)' : r.occurrences > 1 ? 'var(--danger)' : 'var(--warning)', marginTop: '2px' } }, icon(r.corrected ? 'check' : 'alert', 18)),
    h('div', { class: 'grow', style: { minWidth: '220px' } },
      h('div', { class: 'row wrap', style: { gap: '6px' } }, h('strong', null, c.title), h('span', { class: 'badge' }, r.category), r.corrected ? h('span', { class: 'badge success' }, `Corregido (jornada ${r.correctedDay})`) : h('span', { class: 'badge warning' }, `Repaso en jornada ${r.nextReviewDay}`), r.occurrences > 1 ? h('span', { class: 'badge danger' }, `${r.occurrences} veces`) : null),
      h('div', { class: 'small text2', style: { marginTop: '4px' } }, last?.details?.[0]),
      h('div', { class: 'tiny muted' }, `${last?.source || ''} · ${last?.taskTitle || ''} · jornada ${last?.day ?? '—'}`)),
    h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => lessonModal(app, r) }, icon('book', 14), 'Lección'), h('button', { class: 'btn sm primary', onclick: () => app.navigate('libre/concepto/' + r.concept) }, icon('refresh', 14), 'Volver a practicar')));
}

function lessonModal(app, r) {
  const c = getConcept(r.concept);
  modal({ title: c.title, subtitle: `${r.category} · ${SKILLS[c.skill]?.name || ''}`, body: h('div', { class: 'stack' },
    c.levels.map((t, i) => h('div', { class: 'callout' + (i <= r.explanationLevel ? ' accent' : '') }, h('span', { class: 'badge' + (i <= r.explanationLevel ? ' accent' : '') }, ['Básica', 'Detallada', 'En profundidad'][i]), h('div', { class: 'small' }, i <= r.explanationLevel || r.corrected ? t : 'Se desbloquea si el error se repite o al pedir más detalle.'))),
    aiExplainButton(app, { concept: r.concept, title: c.title, levels: c.levels, errors: r.history.slice(-3).flatMap((x) => x.details).slice(0, 5), repeated: r.occurrences > 1 }, 'Pedir una explicación personalizada (IA)'),
    h('h4', { class: 'muted' }, 'Historial'), h('div', { class: 'stack small' }, r.history.slice().reverse().map((x) => h('div', { class: 'error-line' }, h('span', { class: 'num muted', style: { flex: 'none' } }, `J${x.day}`), h('div', null, h('div', null, x.taskTitle || x.source, x.practice ? h('span', { class: 'badge', style: { marginLeft: '6px' } }, 'Práctica') : null, x.fixedOnSpot ? h('span', { class: 'badge success', style: { marginLeft: '6px' } }, 'Corregido en el momento') : null), x.details.map((d) => h('div', { class: 'text2' }, d))))))),
  foot: (close) => [r.explanationLevel < 2 ? h('button', { class: 'btn', onclick: () => { app.store.update((s) => { s.errors[r.concept].explanationLevel = Math.min(2, s.errors[r.concept].explanationLevel + 1); }); close(); lessonModal(app, app.save.errors[r.concept]); } }, 'Pedir explicación más detallada') : null, h('button', { class: 'btn primary', onclick: () => { close(); app.navigate('libre/concepto/' + r.concept); } }, 'Practicar ahora')] });
}

function history(app) {
  const s = app.save;
  const days = careerDays(s).slice().reverse();
  const evLabel = { hire: 'Contratación', promotion: 'Ascenso', dismissal: 'Despido', resignation: 'Baja voluntaria', leave: 'Salida de la empresa' };
  return h('div', { class: 'grid g2' },
    h('div', { class: 'stack-lg' },
      h('div', { class: 'card' }, h('h3', { style: { marginBottom: '12px' } }, 'Trayectoria'), s.career.history.length ? h('div', { class: 'timeline' }, s.career.history.slice().reverse().map((e) => h('div', { class: 'tl-item ' + (e.event === 'dismissal' ? 'miss' : e.event === 'promotion' ? 'done' : '') }, h('div', { class: 'small' }, h('strong', null, evLabel[e.event] || e.event), ` · jornada ${e.day}`), h('div', { class: 'tiny muted' }, [e.title, getCompany(e.companyId)?.short, e.reason].filter(Boolean).join(' · '))))) : h('div', { class: 'small muted' }, '—')),
      h('div', { class: 'card' }, h('h3', { style: { marginBottom: '10px' } }, 'Jornadas'), days.length ? h('div', { class: 'list' }, days.slice(0, 40).map((d) => h('button', { class: 'list-item', onclick: () => { if (s.world.lastReport?.n === d.n) showReport(app, s.world.lastReport); } },
        h('div', { class: 'grow' }, h('div', { class: 'small', style: { fontWeight: 620 } }, `Jornada ${d.n} · ${getCompany(d.companyId)?.short || ''}`), h('div', { class: 'tiny muted' }, `${d.tasksDone}/${d.tasksTotal} tareas · ${d.errors} errores · +${d.xp} XP`)),
        h('span', { class: 'badge ' + ({ excelente: 'success', bueno: 'accent', mediocre: 'warning' }[d.grade] || 'danger') }, d.score)))) : h('div', { class: 'small muted' }, 'Aún no has completado ninguna jornada.'))),
    h('div', { class: 'card' }, h('div', { class: 'card-head' }, h('h3', { class: 'grow' }, 'Economía virtual'), h('strong', { class: 'num' }, eur(s.economy.balance))),
      h('div', { class: 'small muted', style: { marginBottom: '10px' } }, `Nómina cada 10 jornadas. Devengado pendiente de cobro: ${eur(s.economy.accrued)}. Los bonus e incentivos dependen de la calidad, nunca del tiempo invertido.`),
      s.economy.ledger.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'doc-table' }, h('thead', null, h('tr', null, h('th', null, 'Jornada'), h('th', null, 'Concepto'), h('th', { style: { textAlign: 'right' } }, 'Importe'))), h('tbody', null, s.economy.ledger.slice().reverse().map((e) => h('tr', null, h('td', { class: 'num' }, e.day), h('td', null, e.concept, ' ', h('span', { class: 'badge' + (e.kind === 'bonus' || e.kind === 'objective' ? ' success' : '') }, { salary: 'Nómina', bonus: 'Bonus', objective: 'Objetivos' }[e.kind] || e.kind)), h('td', { class: 'num', style: { textAlign: 'right' } }, eur(e.amount))))))) : h('div', { class: 'empty small' }, 'Todavía no hay movimientos.')));
}

function relations(app) {
  const s = app.save;
  const comp = getCompany(s.career.companyId || s.career.lastCompanyId || 'levantia');
  const cast = companyCast(comp);
  return h('div', { class: 'stack' }, h('div', { class: 'small text2' }, `Personas de ${comp.short}. Recuerdan cómo trabajas: ayudar, cumplir plazos y comunicar bien mejora la relación; ignorar peticiones o cometer errores graves la empeora.`),
    h('div', { class: 'grid g2' }, Object.entries(cast).map(([role, p]) => {
      const st = s.characters[p.id] || { relation: 0, memory: [] };
      return h('div', { class: 'card stack' }, h('div', { class: 'row' }, avatar(p), h('div', { class: 'grow' }, h('strong', null, p.name), h('div', { class: 'tiny muted' }, p.title)), h('span', { class: 'badge ' + (st.relation >= 30 ? 'success' : st.relation < 0 ? 'danger' : '') }, st.relation >= 50 ? 'Excelente' : st.relation >= 30 ? 'Buena' : st.relation >= 0 ? 'Neutral' : 'Tensa')),
        h('div', { class: 'small text2' }, p.personality),
        h('div', { class: 'row small' }, h('span', { class: 'muted' }, 'Exigencia'), h('span', null, '●'.repeat(p.demand || 3) + '○'.repeat(5 - (p.demand || 3)))),
        h('div', { class: 'progress ' + (st.relation >= 30 ? 'success' : st.relation < 0 ? 'danger' : '') }, h('span', { style: { width: Math.max(3, (st.relation + 100) / 2) + '%' } })),
        st.memory?.length ? h('div', { class: 'stack' }, h('h4', { class: 'muted' }, 'Lo que recuerda de ti'), st.memory.slice().reverse().slice(0, 4).map((m) => h('div', { class: 'tiny' }, h('span', { style: { color: m.weight > 0 ? 'var(--success)' : m.weight < 0 ? 'var(--danger)' : 'var(--muted)' } }, '● '), `J${m.day} · ${m.text}`))) : null);
    })));
}
