// Contexto de simulación: empresa, reparto, terceros, fecha y dificultad para una jornada.
import { getCompany, companyCast, companyParties, EXTERNALS } from '../data/companies.js';
import { getProfession, getLevel } from '../data/professions.js';
import { workdayDate, fill } from '../core/util.js';

export function buildContext(save, { n, rng, companyId, professionId, levelIndex, difficulty } = {}) {
  const company = getCompany(companyId || save.career.companyId) || getCompany('levantia');
  const cast = companyCast(company);
  const parties = companyParties(company);
  const name = save.profile.displayName || 'Tú';
  const me = { name, first: name.split(' ')[0] };
  const day = n ?? save.career.totalDays + 1;
  const date = workdayDate(day);
  const prof = getProfession(professionId || save.career.professionId) || getProfession('contabilidad');
  const level = getLevel({ ...save.career, professionId: prof.id, levelIndex: levelIndex ?? save.career.levelIndex });
  const diff = difficulty ?? Math.max(1, Math.min(5, (level?.difficulty || 1) + (company.difficulty >= 4 ? 1 : 0) - (company.difficulty <= 1 ? 1 : 0)));
  return { save, company, cast, parties, me, n: day, date, profession: prof, level, levelIndex: levelIndex ?? save.career.levelIndex, difficulty: diff, rng };
}

// Resuelve el remitente/interlocutor a un objeto de personaje.
export function resolvePerson(spec, ctx, payloadParty) {
  if (!spec) return null;
  if (typeof spec === 'string') {
    if (ctx.cast[spec]) return ctx.cast[spec];
    if (spec === 'advisor' || spec === 'auditor') return EXTERNALS[spec];
    if (spec === 'client' || spec === 'supplier') return payloadParty ? partyPerson(payloadParty) : null;
    if (spec === 'self') return { id: 'self', name: ctx.me.name, title: 'Tú', hue: 200, initials: ctx.me.first[0] };
    return null;
  }
  if (spec.party) { const p = [...ctx.parties.suppliers, ...ctx.parties.clients].find((x) => x.id === spec.party); return p ? partyPerson(p) : null; }
  if (spec.ext) return EXTERNALS[spec.ext];
  if (spec.kind === 'supplier' || spec.kind === 'client') return partyPerson(spec);
  return { initials: (spec.name || '?').split(' ').slice(0, 2).map((w) => w[0]).join(''), ...spec };
}
export function partyPerson(p) {
  return { id: p.id, name: p.contact, contact: p.contact, title: `${p.kind === 'supplier' ? 'Proveedor' : 'Cliente'} · ${p.name}`, company: p.name, hue: p.hue, initials: p.contact.split(' ').slice(0, 2).map((w) => w[0]).join(''), party: p };
}

export function textCtx(ctx, extra = {}) {
  return { me: ctx.me, company: ctx.company, ...ctx.cast, advisor: EXTERNALS.advisor, auditor: EXTERNALS.auditor, ...extra };
}
export const fillText = (text, ctx, extra) => fill(text, textCtx(ctx, extra));

// Convierte claves de efectos (rol o id) en id de personaje.
export function charIdFor(key, ctx, partyId) {
  if (!key) return null;
  if (key === 'party') return partyId;
  if (ctx.cast[key]) return ctx.cast[key].id;
  return key;
}
