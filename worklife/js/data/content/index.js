// Registro de paquetes de contenido por profesión. Para añadir una profesión basta con
// crear su paquete y registrarlo aquí (ver docs/ARQUITECTURA.md §3).
import { templates as contabilidad } from './contabilidad/index.js';
import { templates as administracion } from './administracion/index.js';
import * as transversal from './transversal/index.js';

const TRANSVERSAL = Object.values(transversal);
export const PACKS = {
  contabilidad: { templates: contabilidad },
  administracion: { templates: administracion },
};
export const ALL_TEMPLATES = [...contabilidad, ...administracion, ...TRANSVERSAL];
export const getTemplate = (id) => ALL_TEMPLATES.find((t) => t.id === id);
export function templatesFor(professionId, { includeTransversal = true } = {}) {
  const own = PACKS[professionId]?.templates || [];
  return includeTransversal ? own.concat(TRANSVERSAL) : own;
}
export const templatesBySkill = (skill) => ALL_TEMPLATES.filter((t) => t.skill === skill);
export const templatesByConcept = (concept) => ALL_TEMPLATES.filter((t) => t.concepts?.includes(concept));
