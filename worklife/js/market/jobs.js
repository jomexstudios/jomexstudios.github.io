// Mercado laboral: ofertas según experiencia y reputación, entrevistas y contratación.
import { COMPANIES, getCompany } from '../data/companies.js';
import { getTrack, getProfession, PROFESSIONS } from '../data/professions.js';
import { INTERVIEW_QUESTIONS } from '../data/interviews.js';
import { createRng } from '../core/rng.js';
import { hire } from '../progression/career.js';
import { avg } from '../core/util.js';

export function maxLevelReached(save, professionId) {
  const own = save.career.history.filter((h) => (h.event === 'promotion' || h.event === 'hire') && (!professionId || save.career.professionId === professionId));
  return Math.max(save.career.professionId === professionId ? save.career.levelIndex : 0, ...own.map((h) => h.levelIndex ?? 0), 0);
}

export function listOffers(save) {
  const c = save.career;
  const offers = [];
  const rep = c.reputation;
  const days = save.stats.days.filter((d) => d.mode === 'career');
  const recentAvg = days.length ? avg(days.slice(-10), (d) => d.score) : 0;
  const week = Math.floor(c.totalDays / 5);
  for (const prof of PROFESSIONS.filter((p) => p.available)) {
    const sameProf = prof.id === c.professionId;
    const base = sameProf ? maxLevelReached(save, prof.id) : 0;
    for (const comp of COMPANIES) {
      if (comp.id === c.companyId && c.status === 'employed') continue;
      if (!comp.professions.includes(prof.id)) continue;
      const rng = createRng(`offer:${comp.id}:${prof.id}:${week}`);
      if (!comp.initial && rng.chance(0.25)) continue; // no todas las empresas buscan cada semana
      let level = base;
      if (sameProf && rep >= 68 && recentAvg >= 78 && days.length >= 12 && rng.chance(0.6)) level = base + 1;
      if (c.status === 'unemployed' && c.dismissals > 0 && rng.chance(0.5)) level = Math.max(0, base - 1);
      const track = getTrack(prof.id);
      level = Math.min(level, track.levels.length - 2);
      if ((comp.minLevel || 0) > level) continue;
      const minRep = comp.minReputation || 0;
      const lvl = track.levels[level];
      const blocked = c.applications.find((a) => a.companyId === comp.id && a.until > c.totalDays);
      offers.push({ id: `${comp.id}:${prof.id}:${level}`, companyId: comp.id, company: comp, professionId: prof.id, professionName: prof.name, levelIndex: level, title: lvl.title, salary: Math.round(lvl.salary * comp.salaryMult / 50) * 50,
        requirements: [`Nivel profesional: ${level === 0 ? 'sin experiencia' : track.levels[Math.max(0, level - 1)].title + ' o superior'}`, minRep ? `Reputación ≥ ${minRep}` : 'Reputación: sin mínimo', sameProf ? 'Experiencia en el área' : 'Cambio de profesión: empiezas desde el primer nivel'],
        eligible: rep >= minRep && !blocked, blockedReason: blocked ? `Proceso cerrado recientemente: podrás volver a presentarte en ${blocked.until - c.totalDays} jornada(s).` : rep < minRep ? 'Tu reputación no alcanza el mínimo.' : null });
    }
  }
  return offers.sort((a, b) => b.salary - a.salary);
}

export function interviewFor(save, offer) {
  const rng = createRng(`interview:${offer.id}:${save.career.totalDays}:${save.career.applications.length}`);
  const prof = getProfession(offer.professionId);
  const pool = INTERVIEW_QUESTIONS.filter((q) => prof.skills.includes(q.skill) || ['etica', 'gestion_tiempo', 'conflictos', 'atencion_cliente'].includes(q.skill));
  return rng.sample(pool, offer.levelIndex >= 3 ? 5 : 4).map((q) => ({ ...q, options: rng.shuffle(q.options.map((o, i) => ({ ...o, i }))) }));
}

export function evaluateInterview(save, offer, questions, answers) {
  const scores = questions.map((q, k) => q.options[answers[k]]?.score ?? 0);
  const s = avg(scores);
  const rep = save.career.reputation;
  const threshold = 0.62 + 0.03 * offer.levelIndex + (offer.company.difficulty >= 4 ? 0.05 : 0) - (rep >= 75 ? 0.05 : 0);
  const passed = s >= threshold;
  const fb = questions.map((q, k) => ({ q: q.q, chosen: q.options[answers[k]]?.text, score: scores[k], best: q.options.reduce((a, b) => (a.score >= b.score ? a : b)).text }));
  if (!passed) save.career.applications.push({ companyId: offer.companyId, day: save.career.totalDays, until: save.career.totalDays + 3, result: 'rechazado' });
  return { passed, score: Math.round(s * 100), threshold: Math.round(threshold * 100), feedback: fb };
}

export function acceptOffer(save, offer) {
  hire(save, { companyId: offer.companyId, professionId: offer.professionId, levelIndex: offer.levelIndex });
  save.career.applications.push({ companyId: offer.companyId, day: save.career.totalDays, until: 0, result: 'contratado' });
}
export { getCompany };
