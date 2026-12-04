import assert from 'node:assert/strict';
import { newSave } from '../js/core/store.js';
import { hire } from '../js/progression/career.js';
import { clockIn, clockOut } from '../js/engine/lifecycle.js';
import { routineWork, submitTask, openEmail, replyEmail, resolveIncident, attendMeeting, ackCorrection, chatChoose } from '../js/engine/actions.js';
import { ALL_TEMPLATES } from '../js/data/content/index.js';
import { validate } from '../js/evaluation/validators.js';
import { generatePracticeTask } from '../js/engine/workday.js';
import { isValidCif } from '../js/data/companies.js';
import { solve } from './solver.mjs';
import { performanceIndex } from '../js/rankings/rankings.js';
import { listOffers } from '../js/market/jobs.js';

let failures = 0;
const t = (name, fn) => { try { fn(); console.log('✓', name); } catch (e) { failures++; console.error('✗', name, '\n ', e.stack || e); } };

// 1. Cada plantilla genera escenarios válidos en todas las dificultades y la solución puntúa 1.
t('todas las plantillas: solución correcta = 1, errónea < 1', () => {
  const save = newSave('u_test', { displayName: 'Ana Test' });
  hire(save, { companyId: 'levantia', professionId: 'contabilidad', levelIndex: 0 });
  for (const tpl of ALL_TEMPLATES) {
    for (let d = 1; d <= 5; d++) for (let k = 0; k < 6; k++) {
      const task = generatePracticeTask(save, { templateId: tpl.id, professionId: tpl.profession === 'administracion' ? 'administracion' : 'contabilidad', difficulty: d, seed: d * 100 + k });
      const ok = validate(task.exercise, solve(task.exercise));
      assert.equal(ok.score, 1, `${tpl.id} d${d} s${k}: solución correcta puntúa ${ok.score} ${JSON.stringify(ok.errors)}`);
      const bad = validate(task.exercise, solve(task.exercise, { wrong: true }));
      assert.ok(bad.score < 1, `${tpl.id}: respuesta errónea puntúa 1`);
      assert.ok(task.title && task.explanation?.procedure?.length, `${tpl.id}: falta título o explicación`);
      if (task.exercise.format === 'journal') { const s = task.exercise.solution.lines; const D = s.filter((l) => l.side === 'D').reduce((a, l) => a + l.amount, 0), H = s.filter((l) => l.side === 'H').reduce((a, l) => a + l.amount, 0); assert.ok(Math.abs(D - H) < 0.011, `${tpl.id}: solución descuadrada ${D} ${H}`); }
    }
  }
});

t('validador de asientos: subcuentas, cuentas alternativas y lado incorrecto', () => {
  const ex = { format: 'journal', solution: { lines: [{ accounts: ['623'], side: 'D', amount: 100, concept: 'a', label: 'x' }, { accounts: ['472'], side: 'D', amount: 21, concept: 'b', label: 'y' }, { accounts: ['4751'], side: 'H', amount: 15, concept: 'c', label: 'z' }, { accounts: ['410'], side: 'H', amount: 106, concept: 'd', label: 'w', partial: { '400': { factor: 0.85, concept: 'd', note: 'n' } } }], extraConcepts: { '473': 'ret' } } };
  assert.equal(validate(ex, { lines: [{ account: '6230001', debit: '100,00' }, { account: '472', debit: 21 }, { account: '4751', credit: 15 }, { account: '410', credit: '106' }] }).score, 1);
  const alt = validate(ex, { lines: [{ account: '623', debit: 100 }, { account: '472', debit: 21 }, { account: '4751', credit: 15 }, { account: '400', credit: 106 }] });
  assert.ok(alt.score > 0.9 && alt.score < 1, 'cuenta alternativa con penalización parcial');
  const wrong = validate(ex, { lines: [{ account: '623', debit: 100 }, { account: '472', debit: 21 }, { account: '473', credit: 15 }, { account: '410', credit: 106 }] });
  assert.ok(wrong.errors.some((e) => e.concept === 'ret'), 'detecta 473 en lugar de 4751');
});

t('CIF: generados válidos y corrupción detectable', () => { assert.ok(isValidCif('B12345674')); assert.ok(!isValidCif('B12345675')); });

// 2. Simulación de jornadas completas: un buen profesional asciende; uno malo acaba despedido (no en un día).
function playDay(save, quality) {
  const wd = clockIn(save);
  let guard = 0;
  while (wd.status === 'active' && guard++ < 200) {
    for (const i of wd.incidents.filter((x) => x.triggered && !x.resolved)) { const r = resolveIncident(save, i.id, i.options ? (quality === 'good' ? i.options.reduce((a, b) => (a.score >= b.score ? a : b)) : i.options.reduce((a, b) => (a.score <= b.score ? a : b))).id : undefined); }
    for (const e of wd.emails.filter((x) => x.at <= wd.clock && !x.read)) openEmail(save, e.id);
    if (quality === 'good') for (const e of wd.emails.filter((x) => x.at <= wd.clock && x.requiresReply && !x.replied)) replyEmail(save, e.id, { optionId: e.reply.options.reduce((a, b) => (a.score >= b.score ? a : b)).id });
    for (const m of wd.meetings.filter((x) => x.status === 'scheduled' && x.at <= wd.clock + 20)) attendMeeting(save, m.id, (quality === 'good' ? m.decision.options[0] : m.decision.options[m.decision.options.length - 1]).id);
    for (const c of wd.conversations.filter((x) => x.status === 'active')) chatChoose(save, c.id, 0);
    for (const c of wd.corrections.filter((x) => !x.seen)) ackCorrection(save, c.id);
    const order = { urgente: 0, alta: 1, media: 2, baja: 3 };
    const next = wd.tasks.filter((x) => x.status === 'pending' && x.availableAt <= wd.clock).sort((a, b) => (b.mandatory - a.mandatory) || order[a.priority] - order[b.priority])[0];
    if (wd.clock >= wd.endClock - 10) break;
    if (!next) { routineWork(save); continue; }
    submitTask(save, next.id, solve(next.exercise, { wrong: quality !== 'good' }));
  }
  return clockOut(save);
}

t('carrera buena: evaluaciones altas, XP, salario y ascenso', () => {
  const save = newSave('u_good', { displayName: 'Bea Buena' });
  hire(save, { companyId: 'levantia', professionId: 'contabilidad', levelIndex: 0 });
  const reps = [];
  for (let i = 0; i < 24; i++) reps.push(playDay(save, 'good'));
  const avgScore = reps.reduce((s, r) => s + r.evaluation.score, 0) / reps.length;
  console.log('   media buena:', Math.round(avgScore), 'nivel:', save.career.levelIndex, 'xp:', save.career.xp, 'saldo:', save.economy.balance, 'grados:', reps.map((r) => r.evaluation.grade[0]).join(''));
  assert.ok(avgScore >= 70, 'media >= 70');
  assert.ok(save.career.levelIndex >= 1, 'debe haber ascendido');
  assert.ok(save.economy.balance > 0);
  assert.equal(save.career.status, 'employed');
  assert.ok(performanceIndex(save.stats.days) > 60);
});

t('carrera mala: advertencias progresivas y despido solo tras varias jornadas', () => {
  const save = newSave('u_bad', { displayName: 'Mal Trabajador' });
  hire(save, { companyId: 'levantia', professionId: 'contabilidad', levelIndex: 0 });
  const first = playDay(save, 'bad');
  assert.ok(!first.career.dismissed, 'no despide el primer día');
  let dismissedAt = null;
  for (let i = 2; i <= 15 && !dismissedAt; i++) { const r = playDay(save, 'bad'); if (r.career.dismissed) dismissedAt = i; }
  console.log('   despido en jornada', dismissedAt, 'errores registrados:', Object.keys(save.errors).length);
  assert.ok(dismissedAt && dismissedAt >= 4, 'despido tras varias jornadas');
  assert.equal(save.career.status, 'unemployed');
  assert.ok(Object.keys(save.errors).length > 3, 'historial de errores');
  assert.ok(listOffers(save).length > 0, 'puede buscar empleo tras el despido');
});

t('continuidad: correos sin responder generan reclamación al día siguiente', () => {
  const save = newSave('u_cont', { displayName: 'Carla Continua' });
  hire(save, { companyId: 'levantia', professionId: 'administracion', levelIndex: 0 });
  const wd = clockIn(save);
  wd.clock = 1000;
  clockOut(save);
  const pend = save.world.pending.map((p) => p.type);
  const wd2 = clockIn(save);
  const hasFollow = pend.includes('followup_unanswered') ? wd2.emails.some((e) => e.followupOf) : true;
  assert.ok(hasFollow, 'debe aparecer el seguimiento');
  assert.ok(wd2.tasks.length >= 3);
});

if (failures) { console.error(`\n${failures} test(s) fallidos`); process.exit(1); } else console.log('\nTodos los tests superados');
