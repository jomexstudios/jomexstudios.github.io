// Rankings. El índice premia la CALIDAD (rendimiento ponderado por dificultad en las últimas
// jornadas), no la acumulación. Adaptador local (con profesionales simulados claramente
// identificados) y adaptador remoto preparado para el backend con validación de puntuaciones.
import { createRng } from '../core/rng.js';
import { avg, clamp, round2 } from '../core/util.js';
import { PROFESSIONS } from '../data/professions.js';

export function seasonId(date = new Date()) { return `${date.getFullYear()}-T${Math.floor(date.getMonth() / 3) + 1}`; }
export function seasonName(id) { const [y, t] = id.split('-T'); return `Temporada ${t} · ${y}`; }
const dayMult = (d) => 1 + 0.08 * ((d.difficulty || 1) - 1);

export function performanceIndex(days, { window = 20 } = {}) {
  const ds = days.filter((d) => d.mode === 'career').slice(-window);
  if (!ds.length) return 0;
  const base = avg(ds, (d) => d.score * dayMult(d));
  const confidence = clamp(ds.length / 5, 0.2, 1);
  return round2(base * confidence);
}
export function productivityIndex(days) {
  const ds = days.filter((d) => d.mode === 'career').slice(-20);
  if (!ds.length) return 0;
  return round2(avg(ds, (d) => (d.tasksTotal ? d.tasksDone / d.tasksTotal : 0) * d.score) * clamp(ds.length / 5, 0.2, 1));
}
export function playerEntry(save, { name }) {
  const days = save.stats.days;
  const now = new Date();
  const monthDays = days.filter((d) => { const t = new Date(d.at || 0); return t.getMonth() === now.getMonth() && t.getFullYear() === now.getFullYear(); });
  const sid = seasonId(now);
  const seasonDays = days.filter((d) => seasonId(new Date(d.at || 0)) === sid);
  return {
    id: save.userId, name, me: true, professionId: save.career.professionId, level: save.career.levelIndex,
    index: performanceIndex(days), productivity: productivityIndex(days), xp: save.career.xp,
    monthly: performanceIndex(monthDays, { window: 40 }), season: performanceIndex(seasonDays, { window: 60 }), days: days.filter((d) => d.mode === 'career').length,
    achievements: Object.keys(save.achievements).length,
  };
}

const FIRST = ['Lucía', 'Marcos', 'Sara', 'Diego', 'Elena', 'Pablo', 'Marta', 'Adrián', 'Claudia', 'Sergio', 'Alba', 'Rubén', 'Paula', 'Víctor', 'Noelia', 'Iker', 'Andrea', 'Héctor', 'Lorena', 'Gabriel', 'Julia', 'Álex', 'Inés', 'Tomás'];
const LAST = ['G.', 'M.', 'R.', 'L.', 'S.', 'P.', 'F.', 'T.', 'N.', 'C.'];
export function simulatedEntries(seed = seasonId()) {
  const rng = createRng('ranking:' + seed);
  const profs = PROFESSIONS.filter((p) => p.available).map((p) => p.id);
  return Array.from({ length: 36 }, (_, i) => {
    const skill = rng.float(0.45, 0.95);
    const days = rng.int(4, 140);
    const index = round2(clamp(48 + skill * 48 + rng.float(-6, 6), 30, 99) * clamp(days / 5, 0.2, 1));
    return { id: 'sim' + i, name: `${rng.pick(FIRST)} ${rng.pick(LAST)}`, simulated: true, professionId: rng.pick(profs), level: Math.min(6, Math.floor(days / 18 * skill)), index, productivity: round2(index * rng.float(0.7, 0.95)), xp: Math.round(days * (90 + skill * 120)), monthly: round2(clamp(index + rng.float(-8, 8), 0, 99)), season: round2(clamp(index + rng.float(-5, 5), 0, 99)), days, achievements: Math.floor(days / 9) };
  });
}
export const BOARDS = [
  { id: 'global', name: 'Mundial', key: 'index', desc: 'Índice de rendimiento profesional: calidad ponderada por dificultad en las últimas 20 jornadas.' },
  { id: 'profesion', name: 'Por profesión', key: 'index', byProfession: true, desc: 'Mismo índice, solo tu profesión.' },
  { id: 'productividad', name: 'Productividad', key: 'productivity', desc: 'Tareas completadas sobre asignadas, ponderadas por su calidad.' },
  { id: 'experiencia', name: 'Experiencia', key: 'xp', desc: 'XP total. La XP solo se gana con jornadas de calidad.' },
  { id: 'mensual', name: 'Mensual', key: 'monthly', desc: 'Índice de las jornadas de este mes.' },
  { id: 'temporada', name: 'Temporada', key: 'season', desc: 'Índice de las jornadas de la temporada en curso.' },
];
export function buildBoard(boardId, me, others) {
  const b = BOARDS.find((x) => x.id === boardId);
  let list = [...others, me];
  if (b.byProfession) list = list.filter((e) => e.professionId === me.professionId);
  return list.sort((a, b2) => b2[b.key] - a[b.key]).map((e, i) => ({ ...e, rank: i + 1, value: e[b.key] }));
}

// Adaptador remoto: envía el REGISTRO de la jornada (no la nota) para que el servidor la reevalúe.
export class RemoteRankings {
  constructor(baseUrl, token) { this.baseUrl = baseUrl.replace(/\/$/, ''); this.token = token; }
  async submitDay(dayLog) {
    const r = await fetch(this.baseUrl + '/api/scores', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + this.token }, body: JSON.stringify(dayLog) });
    return r.json();
  }
  async board(id) { const r = await fetch(`${this.baseUrl}/api/rankings?board=${encodeURIComponent(id)}`); return r.json(); }
}
