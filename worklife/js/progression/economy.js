// Economía virtual: salario devengado por jornada, nómina cada 10 jornadas (mes virtual),
// bonus por rendimiento y pagos por objetivos. Sin IA: reglas deterministas.
import { round2, avg } from '../core/util.js';

export const DAYS_PER_MONTH = 10;
export const dailySalary = (annual) => round2(annual / 12 / DAYS_PER_MONTH);
export const monthlySalary = (annual) => round2(annual / 12);

export function applyDayEconomy(save, evalRes, n) {
  const ev = [];
  const annual = save.career.salary;
  save.economy.accrued = round2((save.economy.accrued || 0) + dailySalary(annual));
  if (evalRes.grade === 'excelente') {
    const bonus = round2(monthlySalary(annual) * 0.03);
    ev.push(credit(save, n, 'Bonus por jornada excelente', bonus, 'bonus'));
    if (evalRes.score >= 93 && evalRes.counts.mandatoryMissed === 0) ev.push(credit(save, n, 'Incentivo: jornada impecable', round2(monthlySalary(annual) * 0.02), 'bonus'));
  }
  if (n % DAYS_PER_MONTH === 0) {
    ev.push(credit(save, n, `Nómina del mes ${n / DAYS_PER_MONTH} (bruto virtual)`, save.economy.accrued, 'salary'));
    save.economy.accrued = 0;
    const lastMonth = save.stats.days.filter((d) => d.mode !== 'practice').slice(-DAYS_PER_MONTH);
    const m = avg(lastMonth, (d) => d.score);
    if (m >= 80) ev.push(credit(save, n, `Pago por objetivos mensuales (media ${Math.round(m)})`, round2(monthlySalary(annual) * (m >= 88 ? 0.12 : 0.07)), 'objective'));
  }
  return ev;
}
export function credit(save, day, concept, amount, kind) {
  const entry = { day, concept, amount: round2(amount), kind };
  save.economy.balance = round2(save.economy.balance + entry.amount);
  save.economy.ledger.push(entry);
  if (save.economy.ledger.length > 300) save.economy.ledger.shift();
  return entry;
}
export function payAccruedOnExit(save, day, reason) {
  if (save.economy.accrued > 0) { const e = credit(save, day, `Liquidación (${reason})`, save.economy.accrued, 'salary'); save.economy.accrued = 0; return e; }
  return null;
}
