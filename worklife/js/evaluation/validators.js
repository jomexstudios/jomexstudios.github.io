// Validadores deterministas por formato de ejercicio. Todo lo que tiene respuesta objetiva
// (asientos, importes, conciliaciones…) se decide aquí, nunca por IA.
// Contrato: validate(exercise, answer) → { score 0..1, errors:[{concept, severity 1-3, detail}], notes:[], breakdown }
import { round2, parseAmount, normalizeText, clamp, sum } from '../core/util.js';

const TOL = 0.011;
const near = (a, b, tol = TOL) => Math.abs(round2(a) - round2(b)) <= tol;
const result = (score, errors, notes = [], breakdown = {}) => ({ score: clamp(round2(score), 0, 1), errors, notes, breakdown });

// ---------- ASIENTO CONTABLE ----------
// solution.lines: [{accounts:['600'], side:'D'|'H', amount, concept, label, partial:{'400':{factor, concept, note}}}]
// solution.extraConcepts: {'606': 'descuento_en_factura'} → concepto si el usuario usa esa cuenta indebidamente.
const normAcc = (a) => String(a || '').replace(/\D/g, '');
function accMatches(userAcc, accepted) {
  const u = normAcc(userAcc);
  if (!u) return null;
  for (const a of accepted) { if (u === a) return { code: a, exact: true }; }
  // Subcuentas: 5720001 se acepta como 572; 47200001 como 472. No al revés (472 ≠ 4720 exige detalle si se pide 4751).
  for (const a of accepted) { if (u.length > a.length && u.startsWith(a) && /^0*\d{0,6}$/.test(u.slice(a.length))) return { code: a, exact: false }; }
  return null;
}
export function validateJournal(ex, answer) {
  const sol = ex.solution;
  const lines = (answer?.lines || [])
    .map((l) => ({ account: normAcc(l.account), debit: parseAmount(l.debit) || 0, credit: parseAmount(l.credit) || 0 }))
    .filter((l) => l.account && (l.debit || l.credit));
  const errors = [], notes = [];
  if (!lines.length) return result(0, [{ concept: sol.mainConcept || 'cuadre_asiento', severity: 2, detail: 'No se ha registrado ningún apunte.' }]);
  const totD = round2(sum(lines, (l) => l.debit)), totH = round2(sum(lines, (l) => l.credit));
  const used = new Set();
  let points = 0;
  const maxPoints = sol.lines.length;
  for (const exp of sol.lines) {
    const sideKey = exp.side === 'D' ? 'debit' : 'credit';
    const otherKey = exp.side === 'D' ? 'credit' : 'debit';
    let matched = lines.map((l, i) => ({ l, i, m: accMatches(l.account, exp.accounts) })).filter((x) => x.m && x.l[sideKey] && !used.has(x.i));
    let factor = 1, partialInfo = null;
    if (!matched.length && exp.partial) {
      for (const [acc, info] of Object.entries(exp.partial)) {
        const pm = lines.map((l, i) => ({ l, i, m: accMatches(l.account, [acc]) })).filter((x) => x.m && x.l[sideKey] && !used.has(x.i));
        if (pm.length) { matched = pm; factor = info.factor; partialInfo = info; break; }
      }
    }
    if (!matched.length) {
      const wrongSide = lines.find((l) => accMatches(l.account, exp.accounts) && l[otherKey]);
      if (wrongSide) errors.push({ concept: 'debe_haber', severity: 2, detail: `La cuenta ${exp.accounts[0]} (${exp.label}) va al ${exp.side === 'D' ? 'DEBE' : 'HABER'}, no al ${exp.side === 'D' ? 'haber' : 'debe'}.` });
      else errors.push({ concept: exp.concept, severity: exp.severity || 2, detail: `Falta la cuenta ${exp.accounts[0]} (${exp.label}) por ${fmt(exp.amount)} en el ${exp.side === 'D' ? 'debe' : 'haber'}.` });
      continue;
    }
    matched.forEach((x) => used.add(x.i));
    const amount = round2(sum(matched, (x) => x.l[sideKey]));
    let p = 0.5 * factor;
    if (partialInfo) errors.push({ concept: partialInfo.concept, severity: 1, detail: partialInfo.note });
    if (near(amount, exp.amount)) p += 0.5;
    else errors.push({ concept: exp.amountConcept || exp.concept, severity: 2, detail: `Importe de la cuenta ${exp.accounts[0]} (${exp.label}): has anotado ${fmt(amount)} y debía ser ${fmt(exp.amount)}.` });
    points += p;
  }
  lines.forEach((l, i) => {
    if (used.has(i)) return;
    const concept = (sol.extraConcepts && Object.entries(sol.extraConcepts).find(([acc]) => accMatches(l.account, [acc]))?.[1]) || sol.mainConcept || 'cuenta_incorrecta';
    errors.push({ concept, severity: 2, detail: `La cuenta ${l.account} no corresponde a esta operación.` });
    points -= 0.5;
  });
  if (!near(totD, totH)) { errors.push({ concept: 'cuadre_asiento', severity: 2, detail: `El asiento no cuadra: Debe ${fmt(totD)} ≠ Haber ${fmt(totH)}.` }); points -= 0.5; }
  else notes.push('El asiento está cuadrado.');
  return result(points / maxPoints, dedupe(errors), notes, { totD, totH });
}

// ---------- FORMULARIO (cálculos, modelos, informes) ----------
// fields: [{id, label, kind:'number'|'select'|'text', answer | answers[], tolerance, concept, weight, hint}]
export function validateForm(ex, answer) {
  const errors = [];
  let pts = 0, max = 0;
  for (const f of ex.fields) {
    const w = f.weight ?? 1; max += w;
    const v = answer?.[f.id];
    let ok = false;
    if (f.kind === 'number') {
      const n = parseAmount(v);
      ok = Number.isFinite(n) && near(n, f.answer, f.tolerance ?? TOL);
      if (!ok) errors.push({ concept: f.concept, severity: f.severity || 2, detail: Number.isFinite(n) ? `${f.label}: has indicado ${fmt(n, f.unit)} y el valor correcto es ${fmt(f.answer, f.unit)}.` : `${f.label}: sin respuesta (correcto: ${fmt(f.answer, f.unit)}).` });
    } else if (f.kind === 'select') {
      const accepted = f.answers || [f.answer];
      ok = accepted.includes(v);
      if (!ok) errors.push({ concept: f.concept, severity: f.severity || 2, detail: `${f.label}: la opción correcta es «${optLabel(f, accepted[0])}».` });
    } else {
      const t = normalizeText(v);
      ok = (f.patterns || []).some((p) => new RegExp(p, 'i').test(t));
      if (!ok) errors.push({ concept: f.concept, severity: f.severity || 1, detail: `${f.label}: respuesta incompleta.` });
    }
    if (ok) pts += w;
  }
  return result(max ? pts / max : 0, errors);
}

// ---------- AUDITORÍA DE DOCUMENTO ----------
// solution: { errorFields: {fieldId: {concept, detail}}, action: {options:[{id,label,score,concept,feedback}]} }
export function validateAudit(ex, answer) {
  const errors = [], notes = [];
  const flagged = new Set(answer?.flags || []);
  const truth = ex.solution.errorFields;
  const truthIds = Object.keys(truth);
  let tp = 0;
  for (const id of truthIds) {
    if (flagged.has(id)) { tp++; notes.push(`Detectado: ${truth[id].detail}`); }
    else errors.push({ concept: truth[id].concept, severity: 2, detail: `No detectaste: ${truth[id].detail}` });
  }
  const fp = [...flagged].filter((id) => !truth[id]);
  fp.forEach((id) => errors.push({ concept: ex.solution.falsePositiveConcept || 'revision_documental', severity: 1, detail: `Marcaste como erróneo «${ex.fieldLabels?.[id] || id}», pero ese dato es correcto.` }));
  const detection = truthIds.length ? clamp((tp - fp.length * 0.5) / truthIds.length, 0, 1) : (fp.length ? 0.5 : 1);
  let actionScore = 1;
  if (ex.solution.action) {
    const opt = ex.solution.action.options.find((o) => o.id === answer?.action);
    actionScore = opt ? opt.score : 0;
    if (!opt) errors.push({ concept: ex.solution.action.concept, severity: 2, detail: 'No has indicado qué hacer con el documento.' });
    else if (opt.score < 0.7) errors.push({ concept: opt.concept || ex.solution.action.concept, severity: opt.severity || 2, detail: opt.feedback });
    else notes.push(opt.feedback);
  }
  const wA = ex.solution.action ? 0.4 : 0;
  return result(detection * (1 - wA) + actionScore * wA, errors, notes, { tp, fp: fp.length, total: truthIds.length });
}

// ---------- CONCILIACIÓN ----------
// items:[{id, side, ...}] solution:{status:{id: statusId}, conceptByStatus:{statusId: concept}, balance:{answer, concept, label}}
export function validateReconcile(ex, answer) {
  const errors = [];
  let pts = 0;
  const statusLabel = (s) => ex.statuses.find((x) => x.id === s)?.label || s;
  for (const it of ex.items) {
    const expected = ex.solution.status[it.id];
    const given = answer?.status?.[it.id];
    if (given === expected) pts++;
    else errors.push({ concept: ex.solution.conceptByStatus[expected] || 'conciliacion_partidas', severity: 2, detail: `${it.concept} (${fmt(it.amount)}): ${given ? `lo marcaste como «${statusLabel(given)}»; ` : ''}correcto: «${statusLabel(expected)}».` });
  }
  const itemsScore = pts / ex.items.length;
  let balScore = 1;
  if (ex.solution.balance) {
    const n = parseAmount(answer?.balance);
    if (!near(n, ex.solution.balance.answer)) { balScore = 0; errors.push({ concept: ex.solution.balance.concept, severity: 2, detail: `${ex.solution.balance.label}: correcto ${fmt(ex.solution.balance.answer)}${Number.isFinite(n) ? `, indicaste ${fmt(n)}` : ''}.` }); }
  }
  return result(itemsScore * 0.7 + balScore * 0.3, errors);
}

// ---------- CLASIFICACIÓN ----------
export function validateClassify(ex, answer) {
  const errors = [];
  let pts = 0;
  for (const it of ex.items) {
    const ok = ex.solution[it.id];
    const given = answer?.[it.id];
    if (ok.accept.includes(given)) pts++;
    else if (ok.partial && ok.partial[given]) { pts += ok.partial[given]; errors.push({ concept: ok.concept, severity: 1, detail: `${it.text}: «${catLabel(ex, given)}» es admisible, pero lo más correcto es «${catLabel(ex, ok.accept[0])}».` }); }
    else errors.push({ concept: ok.concept, severity: 2, detail: `${it.text}: correcto «${catLabel(ex, ok.accept[0])}»${given ? ` (elegiste «${catLabel(ex, given)}»)` : ''}. ${ok.why || ''}`.trim() });
  }
  return result(pts / ex.items.length, errors);
}

// ---------- ORDENAR / PRIORIZAR (varias ordenaciones válidas) ----------
// solution.constraints: [{before, after, concept, why}]. Se puntúa el % de restricciones respetadas.
export function validateOrder(ex, answer) {
  const order = answer?.order || ex.items.map((i) => i.id);
  const pos = Object.fromEntries(order.map((id, i) => [id, i]));
  const errors = [];
  let ok = 0;
  for (const c of ex.solution.constraints) {
    if (pos[c.before] < pos[c.after]) ok++;
    else errors.push({ concept: c.concept, severity: c.severity || 1, detail: c.why });
  }
  return result(ok / ex.solution.constraints.length, dedupe(errors));
}

// ---------- SELECCIÓN CON RESTRICCIONES (p. ej., qué pagos atender hoy) ----------
// solution: { mustInclude:[{id, concept, why}], mustExclude:[{id,...}], maxTotal, totalConcept, niceToHave:[ids] }
export function validateSelect(ex, answer) {
  const chosen = new Set(answer?.selected || []);
  const errors = [];
  const s = ex.solution;
  let pts = 0, max = 0;
  for (const m of s.mustInclude || []) { max += 2; if (chosen.has(m.id)) pts += 2; else errors.push({ concept: m.concept, severity: m.severity || 2, detail: m.why }); }
  for (const m of s.mustExclude || []) { max += 1; if (!chosen.has(m.id)) pts += 1; else errors.push({ concept: m.concept, severity: m.severity || 1, detail: m.why }); }
  const total = round2(sum(ex.items.filter((i) => chosen.has(i.id)), (i) => i.amount));
  if (s.maxTotal != null) { max += 2; if (total <= s.maxTotal + TOL) pts += 2; else errors.push({ concept: s.totalConcept, severity: 3, detail: `El total seleccionado (${fmt(total)}) supera el límite disponible (${fmt(s.maxTotal)}).` }); }
  if (s.niceToHave?.length) { max += 1; const got = s.niceToHave.filter((id) => chosen.has(id)).length; pts += got / s.niceToHave.length; }
  return result(max ? pts / max : 0, dedupe(errors), [], { total });
}

// ---------- REDACCIÓN (rúbrica determinista; la IA puede afinar, nunca decidir sola) ----------
const GREETING = /\b(hola|buen[oa]s (dias|tardes|noches)|estimad[oa]s?|apreciad[oa]s?|querid[oa])\b/;
const CLOSING = /\b(saludos|un saludo|atentamente|cordialmente|quedo a (tu|su) disposicion|gracias de antemano|muchas gracias|un abrazo)\b/;
const RUDE = /\b(idiota|inutil|vergonzoso|ridicul[oa]|que os den|incompetentes?|jaja+|xd|lol)\b/;
export function validateCompose(ex, answer) {
  const text = String(answer?.text || '');
  const t = normalizeText(text);
  const words = t.split(/\s+/).filter(Boolean).length;
  const r = ex.rubric;
  const errors = [], notes = [];
  let pts = 0, max = 0;
  for (const el of r.elements) {
    const w = el.weight ?? 1; max += w;
    if (el.patterns.some((p) => new RegExp(p, 'i').test(t))) { pts += w; notes.push(`✓ ${el.label}`); }
    else errors.push({ concept: el.concept || 'comunicacion_contenido', severity: el.severity || 1, detail: `Falta: ${el.label}.` });
  }
  max += 1; if (GREETING.test(t)) pts += 1; else errors.push({ concept: 'comunicacion_formato', severity: 1, detail: 'Falta un saludo adecuado al inicio.' });
  max += 1; if (CLOSING.test(t)) pts += 1; else errors.push({ concept: 'comunicacion_formato', severity: 1, detail: 'Falta una despedida profesional.' });
  const minW = r.minWords ?? 40, maxW = r.maxWords ?? 260;
  max += 1;
  if (words >= minW && words <= maxW) pts += 1;
  else errors.push({ concept: 'comunicacion_claridad', severity: 1, detail: words < minW ? `Mensaje demasiado breve (${words} palabras): no transmite toda la información.` : `Mensaje demasiado largo (${words} palabras): sintetiza.` });
  if (RUDE.test(t) || /[A-ZÁÉÍÓÚÑ]{12,}/.test(text) || /!!!|\?\?\?/.test(text)) { pts -= 2; errors.push({ concept: 'comunicacion_tono', severity: 2, detail: 'El tono no es profesional (expresiones inapropiadas, mayúsculas o signos repetidos).' }); }
  for (const f of r.forbidden || []) { if (new RegExp(f.pattern, 'i').test(t)) { pts -= f.penalty ?? 1; errors.push({ concept: f.concept, severity: f.severity || 2, detail: f.label }); } }
  return result(max ? pts / max : 0, dedupe(errors), notes, { words });
}

// ---------- DECISIÓN (varias opciones pueden ser profesionalmente válidas) ----------
export function validateDecision(ex, answer) {
  const opt = ex.options.find((o) => o.id === answer?.choice);
  if (!opt) return result(0, [{ concept: ex.concept, severity: 2, detail: 'No se tomó ninguna decisión.' }]);
  const errors = [];
  if (opt.score < 0.7) errors.push({ concept: opt.concept || ex.concept, severity: opt.severity || (opt.score < 0.3 ? 3 : 2), detail: opt.feedback });
  let score = opt.score;
  if (ex.justify && answer?.justification) {
    const t = normalizeText(answer.justification);
    const hits = (ex.justify.patterns || []).filter((p) => new RegExp(p, 'i').test(t)).length;
    score = clamp(score + Math.min(0.1, hits * 0.04), 0, 1);
  }
  return result(score, errors, opt.score >= 0.7 ? [opt.feedback] : [], { choice: opt.id });
}

export const VALIDATORS = {
  journal: validateJournal, form: validateForm, audit: validateAudit, reconcile: validateReconcile,
  classify: validateClassify, order: validateOrder, select: validateSelect, compose: validateCompose, decision: validateDecision,
};
export function validate(exercise, answer) {
  const fn = VALIDATORS[exercise.format];
  if (!fn) throw new Error('Formato de ejercicio desconocido: ' + exercise.format);
  return fn(exercise, answer);
}

function fmt(n, unit) { if (unit === '%') return `${round2(n).toLocaleString('es-ES')} %`; if (unit === 'u') return String(n); if (unit === 'meses' || unit === 'años') return `${n} ${unit}`; return (Math.round(Number(n) * 100) / 100).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'; }
function optLabel(f, id) { return (f.options || []).find((o) => o.id === id)?.label || id; }
function catLabel(ex, id) { return ex.categories.find((c) => c.id === id)?.label || id || '—'; }
function dedupe(errors) { const seen = new Set(); return errors.filter((e) => { const k = e.concept + '|' + e.detail; if (seen.has(k)) return false; seen.add(k); return true; }); }
export { fmt as formatValue };
