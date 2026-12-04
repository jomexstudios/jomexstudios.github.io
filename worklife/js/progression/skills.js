// Dominio de habilidades (0-100) actualizado con cada resultado, ponderado por dificultad.
import { SKILLS } from '../data/professions.js';
import { clamp, round2 } from '../core/util.js';

export function updateSkill(save, skill, score, difficulty = 1) {
  if (!skill) return;
  const s = save.skills[skill] || (save.skills[skill] = { level: 0, attempts: 0, successes: 0 });
  const target = score * 100 * (0.7 + 0.075 * difficulty);
  const k = s.attempts < 3 ? 0.35 : 0.2;
  s.level = round2(clamp(s.level + (target - s.level) * k, 0, 100));
  s.attempts++;
  if (score >= 0.8) s.successes++;
}
export const isMastered = (s) => s && s.level >= 72 && s.attempts >= 3;
export const masteredCount = (save) => Object.values(save.skills).filter(isMastered).length;
export const skillName = (id) => SKILLS[id]?.name || id;
export function skillList(save, ids) {
  return (ids || Object.keys(SKILLS)).map((id) => ({ id, name: skillName(id), ...(save.skills[id] || { level: 0, attempts: 0, successes: 0 }), mastered: isMastered(save.skills[id]) }));
}
