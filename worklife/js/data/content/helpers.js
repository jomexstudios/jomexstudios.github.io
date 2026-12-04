// Utilidades para construir escenarios: documentos (facturas, extractos, tablas) y soluciones.
import { round2, dateShort, addDays, eur } from '../../core/util.js';

export const r2 = round2;
export const ds = dateShort;
export const plusDays = addDays;
export const money = eur;

const DNI_LETTERS = 'TRWAGMYFPDXBNJZSQVHLCKE';
export function makeDni(rng) { const n = rng.int(10000000, 79999999); return String(n) + DNI_LETTERS[n % 23]; }

export function line(accounts, side, amount, concept, label, extra = {}) {
  return { accounts: Array.isArray(accounts) ? accounts : [accounts], side, amount: round2(amount), concept, label, ...extra };
}

// Factura: calcula bases, cuotas por tipo, retención y total.
export function invoice({ number, date, opDate, issuer, recipient, lines, retentionRate = 0, discountPct = 0, discountLabel = 'Descuento comercial', notes = [], dueDate, paymentMethod, recargo = false }) {
  const ls = lines.map((l) => ({ ...l, amount: round2(l.qty * l.price * (1 - (l.disc || 0) / 100)) }));
  const byRate = {};
  for (const l of ls) byRate[l.rate] = round2((byRate[l.rate] || 0) + l.amount);
  const taxes = Object.entries(byRate).map(([rate, gross]) => {
    const disc = round2(gross * discountPct / 100);
    const base = round2(gross - disc);
    return { rate: Number(rate), gross, discount: disc, base, quota: round2(base * Number(rate) / 100) };
  }).sort((a, b) => b.rate - a.rate);
  const base = round2(taxes.reduce((s, t) => s + t.base, 0));
  const quota = round2(taxes.reduce((s, t) => s + t.quota, 0));
  const retention = round2(base * retentionRate / 100);
  const total = round2(base + quota - retention);
  return { kind: 'invoice', number, date, opDate, issuer, recipient, lines: ls, taxes, discountPct, discountLabel, retentionRate, retention, base, quota, total, notes, dueDate, paymentMethod };
}

export function table(title, columns, rows, opts = {}) { return { kind: 'table', title, columns, rows, ...opts }; }
export function textDoc(title, body, opts = {}) { return { kind: 'text', title, body, ...opts }; }

export const companyParty = (ctx) => ({ name: ctx.company.name, cif: ctx.company.cif, address: addressOf(ctx.company) });
export function addressOf(c) {
  const map = { Valencia: 'Av. del Puerto, 214 · 46023 Valencia', Madrid: 'C/ Príncipe de Vergara, 88 · 28006 Madrid', Zaragoza: 'Pol. Ind. Malpica, calle E, 12 · 50016 Zaragoza', Barcelona: 'Av. Diagonal, 515 · 08029 Barcelona', Alicante: 'Av. Costa Blanca, 120 · 03540 Alicante', Sevilla: 'C/ Torneo, 40 · 41002 Sevilla', Málaga: 'C/ Severo Ochoa, 28 · 29590 Málaga' };
  return c.address || map[c.city] || c.city;
}
export const partyDoc = (p) => ({ name: p.name, cif: p.cif, address: p.address || 'C/ Mayor, ' + ((p.cif.charCodeAt(3) % 90) + 2) + ' · 46000 Valencia' });

export function invNumber(rng, prefix) { return `${prefix}${rng.int(2025, 2026) === 2026 ? '2026' : '2026'}-${String(rng.int(41, 980)).padStart(4, '0')}`; }

// Plantillas de opciones reutilizables para cuentas del PGC.
export const EXPENSE_ACCOUNTS = [
  { id: '600', label: '600 Compras de mercaderías' }, { id: '602', label: '602 Compras de otros aprovisionamientos' },
  { id: '621', label: '621 Arrendamientos y cánones' }, { id: '622', label: '622 Reparaciones y conservación' },
  { id: '623', label: '623 Servicios de profesionales independientes' }, { id: '624', label: '624 Transportes' },
  { id: '625', label: '625 Primas de seguros' }, { id: '626', label: '626 Servicios bancarios y similares' },
  { id: '627', label: '627 Publicidad, propaganda y relaciones públicas' }, { id: '628', label: '628 Suministros' },
  { id: '629', label: '629 Otros servicios' }, { id: '631', label: '631 Otros tributos' }, { id: '217', label: '217 Equipos para procesos de información' },
];
