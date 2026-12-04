// Validación de jornadas para el ranking: el servidor REPRODUCE la jornada con el mismo motor de
// simulación (instantánea previa + acciones) y solo acepta resultados coherentes.
import { replayDay, plausibility } from '../../js/engine/replay.js';
import { performanceIndex, productivityIndex, seasonId, BOARDS } from '../../js/rankings/rankings.js';

export function createScores(db) {
  return {
    submit(user, log) {
      if (!log?.pre || !Array.isArray(log.actions) || typeof log.clockInAt !== 'number') return { status: 400, body: { accepted: false, reason: 'Registro de jornada incompleto.' } };
      if (JSON.stringify(log).length > 3_000_000) return { status: 413, body: { accepted: false, reason: 'Registro demasiado grande.' } };
      const profile = db.get('players', {})[user.id];
      if (profile?.saveId && profile.saveId !== log.pre.userId) return { status: 409, body: { accepted: false, reason: 'La jornada pertenece a otra partida.' } };
      const n = (log.pre.career?.totalDays || 0) + 1;
      if (profile && n <= profile.lastDay) return { status: 409, body: { accepted: false, reason: 'Jornada ya enviada o fuera de orden.' } };
      const issues = plausibility(log);
      if (issues.length) return { status: 422, body: { accepted: false, reason: issues.join(' ') } };
      let report;
      try { report = replayDay(log); } catch (e) { return { status: 422, body: { accepted: false, reason: 'No se pudo reproducir la jornada: ' + e.message } }; }
      if (!report) return { status: 422, body: { accepted: false, reason: 'Jornada no válida.' } };
      const claimed = log.meta?.claimed;
      if (typeof claimed === 'number' && claimed !== report.evaluation.score) return { status: 422, body: { accepted: false, reason: `La nota enviada (${claimed}) no coincide con la reproducción (${report.evaluation.score}).` } };
      const ev = report.evaluation;
      const day = { n: report.n, mode: 'career', score: ev.score, grade: ev.grade, difficulty: log.pre.career?.levelIndex != null ? Math.max(1, Math.min(5, (log.pre.career.levelIndex || 0) + 1)) : 1, tasksDone: ev.counts.tasksDone, tasksTotal: ev.counts.tasksTotal, xp: report.xp, at: Date.now() };
      db.update('players', {}, (players) => {
        const p = players[user.id] || (players[user.id] = { id: user.id, name: String(log.meta?.name || user.displayName).slice(0, 40), saveId: log.pre.userId, days: [], xp: 0 });
        p.name = String(log.meta?.name || p.name).slice(0, 40);
        p.professionId = log.pre.career?.professionId; p.level = log.pre.career?.levelIndex || 0;
        p.days.push(day); if (p.days.length > 200) p.days.shift();
        p.xp += report.xp; p.lastDay = report.n;
      });
      return { status: 200, body: { accepted: true, score: ev.score, grade: ev.grade } };
    },
    board(id) {
      const b = BOARDS.find((x) => x.id === id) || BOARDS[0];
      const now = new Date();
      const entries = Object.values(db.get('players', {})).map((p) => {
        const month = p.days.filter((d) => { const t = new Date(d.at); return t.getMonth() === now.getMonth() && t.getFullYear() === now.getFullYear(); });
        const season = p.days.filter((d) => seasonId(new Date(d.at)) === seasonId(now));
        return { id: p.id, name: p.name, professionId: p.professionId, level: p.level, days: p.days.length, xp: p.xp, index: performanceIndex(p.days), productivity: productivityIndex(p.days), monthly: performanceIndex(month, { window: 40 }), season: performanceIndex(season, { window: 60 }) };
      }).sort((a, c) => c[b.key] - a[b.key]).slice(0, 100);
      return { status: 200, body: { board: b.id, entries } };
    },
  };
}
