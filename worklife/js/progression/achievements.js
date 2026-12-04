// Logros desbloqueables y certificados internos (no son titulaciones oficiales).
import { avg } from '../core/util.js';
import { masteredCount } from './skills.js';
import { SKILLS } from '../data/professions.js';

const careerDays = (s) => s.stats.days.filter((d) => d.mode === 'career');
export const ACHIEVEMENTS = [
  { id: 'primer_fichaje', name: 'Primer fichaje', desc: 'Completa tu primera jornada.', icon: 'clock', tier: 'bronce', check: (s) => careerDays(s).length >= 1 },
  { id: 'cero_errores', name: 'Cero errores', desc: 'Termina una jornada con al menos 4 tareas y ningún error.', icon: 'check', tier: 'plata', check: (s, ctx) => ctx?.day && ctx.day.tasksDone >= 4 && ctx.day.errors === 0 },
  { id: 'jornada_excelente', name: 'Jornada excelente', desc: 'Obtén una evaluación Excelente.', icon: 'star', tier: 'bronce', check: (s) => careerDays(s).some((d) => d.grade === 'excelente') },
  { id: 'empleado_mes', name: 'Empleado del mes', desc: 'Media ≥ 85 durante 10 jornadas seguidas en la misma empresa.', icon: 'award', tier: 'oro', check: (s) => { const d = careerDays(s).slice(-10); return d.length === 10 && new Set(d.map((x) => x.companyId)).size === 1 && avg(d, (x) => x.score) >= 85; } },
  { id: 'resolucion_crisis', name: 'Resolución de crisis', desc: 'Resuelve 10 incidencias con buena nota.', icon: 'shield', tier: 'plata', check: (s) => s.stats.crisesSolved >= 10 },
  { id: 'experto_contable', name: 'Experto contable', desc: 'Domina contabilidad general, IVA, retenciones y conciliación.', icon: 'calculator', tier: 'oro', check: (s) => ['contabilidad_general', 'iva', 'retenciones', 'conciliacion'].every((k) => (s.skills[k]?.level || 0) >= 80 && (s.skills[k]?.attempts || 0) >= 4) },
  { id: 'mejor_comunicador', name: 'Mejor comunicador', desc: 'Responde 30 correos con nota ≥ 85.', icon: 'mail', tier: 'plata', check: (s) => (s.stats.goodReplies || 0) >= 30 },
  { id: 'ascenso', name: 'Primer ascenso', desc: 'Consigue tu primer ascenso.', icon: 'trending', tier: 'bronce', check: (s) => s.career.history.some((h) => h.event === 'promotion') },
  { id: 'ascenso_meteorico', name: 'Ascenso meteórico', desc: 'Asciende dos niveles en menos de 25 jornadas.', icon: 'rocket', tier: 'platino', check: (s) => { const p = s.career.history.filter((h) => h.event === 'promotion'); const h = s.career.history.find((x) => x.event === 'hire'); return p.length >= 2 && p[1].day - (h?.day || 0) <= 25; } },
  { id: 'director', name: 'Dirección', desc: 'Alcanza un puesto directivo.', icon: 'crown', tier: 'diamante', check: (s) => s.career.levelIndex >= 6 },
  { id: 'aprendiz', name: 'Aprender del error', desc: 'Corrige 5 errores demostrando que dominas el concepto.', icon: 'book', tier: 'bronce', check: (s) => Object.values(s.errors).filter((e) => e.corrected).length >= 5 },
  { id: 'maestro', name: 'Mente maestra', desc: 'Domina 10 habilidades.', icon: 'brain', tier: 'platino', check: (s) => masteredCount(s) >= 10 },
  { id: 'companero', name: 'Buen compañero', desc: 'Ayuda a tus compañeros 5 veces.', icon: 'users', tier: 'bronce', check: (s) => s.stats.helpedColleagues >= 5 },
  { id: 'antiphishing', name: 'Escudo digital', desc: 'Detecta y reporta un intento de phishing.', icon: 'shield', tier: 'bronce', check: (s) => (s.stats.phishingReported || 0) >= 1 },
  { id: 'cambio_empresa', name: 'Nuevos horizontes', desc: 'Cambia de empresa a través del portal de empleo.', icon: 'briefcase', tier: 'bronce', check: (s) => s.career.history.filter((h) => h.event === 'hire').length >= 2 },
  { id: 'segunda_oportunidad', name: 'Segunda oportunidad', desc: 'Encuentra empleo tras un despido.', icon: 'refresh', tier: 'plata', check: (s) => s.career.dismissals > 0 && s.career.status === 'employed' },
  { id: 'academia', name: 'Formación continua', desc: 'Completa 3 cursos de la Academia.', icon: 'book', tier: 'plata', check: (s) => Object.values(s.academy.courses).filter((c) => c.completed).length >= 3 },
  { id: 'jornadas_25', name: '25 jornadas', desc: 'Completa 25 jornadas.', icon: 'calendar', tier: 'plata', check: (s) => careerDays(s).length >= 25 },
  { id: 'jornadas_100', name: '100 jornadas completadas', desc: 'Completa 100 jornadas.', icon: 'calendar', tier: 'elite', check: (s) => careerDays(s).length >= 100 },
];

export function checkAchievements(save, ctx) {
  const unlocked = [];
  for (const a of ACHIEVEMENTS) {
    if (save.achievements[a.id]) continue;
    let ok = false;
    try { ok = a.check(save, ctx); } catch { ok = false; }
    if (ok) { save.achievements[a.id] = { day: save.career.totalDays, at: Date.now() }; unlocked.push(a); }
  }
  return unlocked;
}

// Certificados internos por área de habilidad.
export const TIERS = [
  { id: 'bronce', name: 'Bronce', min: 40 }, { id: 'plata', name: 'Plata', min: 55 }, { id: 'oro', name: 'Oro', min: 70 },
  { id: 'platino', name: 'Platino', min: 80 }, { id: 'diamante', name: 'Diamante', min: 88 }, { id: 'elite', name: 'Élite', min: 95 },
];
export function certificates(save) {
  const out = [];
  for (const [id, meta] of Object.entries(SKILLS)) {
    const s = save.skills[id];
    if (!s || s.attempts < 3) continue;
    const minAttempts = [3, 4, 6, 8, 12, 16];
    let tier = null;
    TIERS.forEach((t, i) => { if (s.level >= t.min && s.attempts >= minAttempts[i]) tier = t; });
    if (tier) out.push({ skill: id, name: meta.name, area: meta.area, tier, level: s.level, attempts: s.attempts });
  }
  return out.sort((a, b) => b.level - a.level);
}
