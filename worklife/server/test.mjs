// Pruebas del backend con un proveedor de IA simulado (no consume API real).
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from './server.js';
import { newSave } from '../js/core/store.js';
import { hire } from '../js/progression/career.js';
import { clockOut } from '../js/engine/lifecycle.js';
import { perform, startDay, dayLog } from '../js/engine/replay.js';
import { solve } from '../tests/solver.mjs';
import { deepClone } from '../js/core/util.js';

let calls = 0;
const fake = { name: 'fake', async complete(req) { calls++; return req.schema ? { text: '', json: { score: 80, feedback: 'Claro y correcto.', suggestion: 'Añade el plazo.' }, usage: { input: 100, output: 50 }, model: 'fake-' + req.tier } : { text: 'Respuesta de prueba (' + req.tier + ')', usage: { input: 100, output: 40 }, model: 'fake-' + req.tier }; } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wl-'));
const server = await createServer({ provider: fake, dataDir: dir });
await new Promise((r) => server.listen(0, r));
const base = `http://localhost:${server.address().port}`;
const post = async (p, body, token) => { const r = await fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body) }); return { status: r.status, body: await r.json() }; };

function playDay(save) {
  const wd = startDay(save);
  let fakeNow = Date.now();
  const P = (type, ...args) => { const real = Date.now; Date.now = () => (fakeNow += 40000); try { return perform(save, type, ...args); } finally { Date.now = real; } };
  for (let g = 0; g < 200 && wd.clock < wd.endClock - 10; g++) {
    for (const i of wd.incidents.filter((x) => x.triggered && !x.resolved)) P('resolveIncident', i.id, i.options?.[0]?.id);
    for (const m of wd.meetings.filter((x) => x.status === 'scheduled' && x.at <= wd.clock + 20)) P('attendMeeting', m.id, m.decision.options[0].id);
    const t = wd.tasks.find((x) => x.status === 'pending' && x.availableAt <= wd.clock);
    if (!t) { P('routineWork'); continue; }
    P('startTask', t.id); P('submitTask', t.id, solve(t.exercise));
  }
  const log = deepClone(dayLog(save)); log.clockOutAt = fakeNow + 1000;
  const real = Date.now; Date.now = () => log.clockOutAt; const report = clockOut(save); Date.now = real;
  return { log, report };
}

try {
  let r = await fetch(base + '/api/health').then((x) => x.json());
  assert.equal(r.ai, true); console.log('✓ health');
  r = await post('/api/auth/register', { username: 'ana', password: 'contrasena1', displayName: 'Ana' });
  assert.equal(r.status, 200); const token = r.body.token; console.log('✓ registro');
  assert.equal((await post('/api/auth/login', { username: 'ana', password: 'mal' })).status, 401);
  assert.equal((await post('/api/auth/login', { username: 'ana', password: 'contrasena1' })).status, 200); console.log('✓ login');
  r = await post('/api/ai/explain', { task: 'x', errors: [{ detail: 'Falta la 472' }] }, token); assert.ok(r.body.text);
  const before = calls; await post('/api/ai/explain', { task: 'x', errors: [{ detail: 'Falta la 472' }] }, token); assert.equal(calls, before, 'caché'); console.log('✓ explicación + caché');
  r = await post('/api/ai/chat', { character: { name: 'Lucía' }, context: {}, history: [{ role: 'user', content: 'Hola' }] }, token); assert.ok(r.body.text); console.log('✓ chat');
  r = await post('/api/ai/evaluate', { text: 'Hola', deterministicScore: 0.6, rubric: { elements: [] } }, token); assert.equal(r.body.combined, Math.round(60 * 0.7 + 80 * 0.3)); console.log('✓ evaluación combinada (la IA pondera, no decide)');

  const save = newSave('local_1', { displayName: 'Ana' });
  hire(save, { companyId: 'levantia', professionId: 'contabilidad', levelIndex: 0 });
  const d1 = playDay(save);
  r = await post('/api/scores', { ...d1.log, meta: { name: 'Ana', claimed: d1.report.evaluation.score + 5 } }, token);
  assert.equal(r.body.accepted, false); console.log('✓ rechaza nota manipulada:', r.body.reason);
  r = await post('/api/scores', { ...d1.log, meta: { name: 'Ana', claimed: d1.report.evaluation.score } }, token);
  assert.equal(r.body.accepted, true, JSON.stringify(r.body)); console.log('✓ acepta jornada reproducida:', r.body.score);
  r = await post('/api/scores', { ...d1.log, meta: { name: 'Ana', claimed: d1.report.evaluation.score } }, token);
  assert.equal(r.body.accepted, false); console.log('✓ rechaza reenvío de la misma jornada');
  const d2 = playDay(save);
  const fast = deepClone(d2.log); fast.actions.forEach((a, i) => { a.at = fast.clockInAt + i * 100; }); fast.clockOutAt = fast.clockInAt + fast.actions.length * 100;
  r = await post('/api/scores', { ...fast, meta: { claimed: d2.report.evaluation.score } }, token); assert.equal(r.body.accepted, false); console.log('✓ rechaza ritmo imposible:', r.body.reason);
  assert.equal((await post('/api/scores', d2.log)).status, 401);
  r = await fetch(base + '/api/rankings?board=global').then((x) => x.json());
  assert.equal(r.entries.length, 1); assert.ok(r.entries[0].index > 0); console.log('✓ ranking online');
  console.log('\nBackend: todas las pruebas superadas');
} finally { server.close(); fs.rmSync(dir, { recursive: true, force: true }); }
