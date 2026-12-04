// Widgets interactivos por formato de ejercicio. Cada widget devuelve { el, getAnswer, reveal }.
// El borrador se notifica con onChange(answer) para persistirlo y retomarlo más tarde.
import { h, icon } from './dom.js';
import { renderDocument } from './documents.js';
import { PGC, accountName } from '../data/content/accounts.js';
import { eur, parseAmount, round2 } from '../core/util.js';

let datalistReady = false;
function ensureDatalist() {
  if (datalistReady || document.getElementById('pgc-list')) return;
  document.body.appendChild(h('datalist', { id: 'pgc-list' }, PGC.map(([c, n]) => h('option', { value: c }, `${c} ${n}`))));
  datalistReady = true;
}
const debounce = (fn, ms = 300) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

// ---------- Asiento contable ----------
function journal(ex, init, onChange, opts) {
  ensureDatalist();
  const rows = (init?.lines?.length ? init.lines : [{}, {}, {}]).map((l) => ({ account: l.account || '', debit: l.debit ?? '', credit: l.credit ?? '' }));
  const body = h('tbody');
  const foot = h('div', { class: 'journal-foot' });
  const emit = debounce(() => onChange?.({ lines: rows.map((r) => ({ ...r })) }));
  const totals = () => {
    const d = round2(rows.reduce((s, r) => s + (parseAmount(r.debit) || 0), 0)), c = round2(rows.reduce((s, r) => s + (parseAmount(r.credit) || 0), 0));
    const ok = d > 0 && Math.abs(d - c) < 0.01;
    foot.replaceChildren(h('span', { class: 'muted grow', style: { fontWeight: 500 } }, ok ? '✓ Cuadrado' : d || c ? `Diferencia: ${eur(Math.abs(d - c))}` : ''), h('span', null, 'Debe ', eur(d)), h('span', null, 'Haber ', eur(c)));
    foot.style.color = ok ? 'var(--success)' : '';
  };
  const draw = () => {
    body.replaceChildren(...rows.map((r, i) => {
      const name = h('div', { class: 'acc-name' }, accountName(r.account) || '');
      const acc = h('input', { class: 'input mono', list: 'pgc-list', value: r.account, placeholder: 'Cuenta', 'aria-label': `Cuenta línea ${i + 1}`, inputmode: 'numeric', disabled: opts.locked,
        oninput: (e) => { r.account = e.target.value.split(' ')[0]; name.textContent = accountName(r.account) || ''; emit(); } });
      const amt = (key) => h('input', { class: 'input num', value: r[key], placeholder: '0,00', inputmode: 'decimal', 'aria-label': `${key === 'debit' ? 'Debe' : 'Haber'} línea ${i + 1}`, disabled: opts.locked,
        oninput: (e) => { r[key] = e.target.value; totals(); emit(); } });
      return h('tr', null, h('td', { style: { width: '42%' } }, acc, name), h('td', null, amt('debit')), h('td', null, amt('credit')),
        h('td', { style: { width: '36px' } }, opts.locked ? null : h('button', { class: 'btn ghost icon-btn', title: 'Eliminar línea', 'aria-label': 'Eliminar línea', onclick: () => { rows.splice(i, 1); if (!rows.length) rows.push({ account: '', debit: '', credit: '' }); draw(); totals(); emit(); } }, icon('trash', 16))));
    }));
  };
  draw(); totals();
  const insertAccount = (code) => { const empty = rows.find((r) => !r.account); if (empty) empty.account = code; else rows.push({ account: code, debit: '', credit: '' }); draw(); emit(); };
  const el = h('div', { class: 'stack' },
    ex.suggested?.length && !opts.locked ? h('div', null, h('div', { class: 'small muted', style: { marginBottom: '6px' } }, 'Cuentas habituales en este tipo de operación (no todas tienen por qué usarse):'),
      h('div', { class: 'chips' }, ex.suggested.map((c) => h('button', { class: 'chip', onclick: () => insertAccount(c) }, h('span', { class: 'mono' }, c), ' ', accountName(c))))) : null,
    h('div', { class: 'table-wrap', style: { border: 0 } }, h('table', { class: 'journal' }, h('thead', null, h('tr', null, h('th', null, 'Cuenta (PGC)'), h('th', null, 'Debe'), h('th', null, 'Haber'), h('th'))), body)),
    opts.locked ? null : h('button', { class: 'btn sm', onclick: () => { rows.push({ account: '', debit: '', credit: '' }); draw(); } }, icon('plus', 15), 'Añadir línea'),
    foot);
  return { el, getAnswer: () => ({ lines: rows.map((r) => ({ ...r })) }) };
}

// ---------- Formulario ----------
function form(ex, init, onChange, opts) {
  const ans = { ...(init || {}) };
  const emit = debounce(() => onChange?.({ ...ans }));
  const el = h('div', { class: 'grid', style: { gap: '14px' } }, ex.fields.map((f) => {
    let input;
    if (f.kind === 'select') {
      input = h('div', { class: 'col', style: { gap: '6px' }, role: 'radiogroup', 'aria-label': f.label }, f.options.map((o) => {
        const lab = h('label', { class: 'check' + (ans[f.id] === o.id ? ' selected' : ''), 'data-opt': o.id },
          h('input', { type: 'radio', name: 'f_' + f.id, value: o.id, checked: ans[f.id] === o.id, disabled: opts.locked, onchange: () => { ans[f.id] = o.id; input.querySelectorAll('.check').forEach((c) => c.classList.toggle('selected', c.dataset.opt === o.id)); emit(); } }),
          h('span', { class: /^=/.test(o.label) ? 'mono' : '' }, o.label));
        return lab;
      }));
    } else if (f.kind === 'number') {
      input = h('div', { class: 'row' }, h('input', { class: 'input num', style: { maxWidth: '220px' }, inputmode: 'decimal', value: ans[f.id] ?? '', placeholder: f.unit === 'u' ? '0' : f.unit === '%' ? '0,00' : '0,00', disabled: opts.locked, 'aria-label': f.label, oninput: (e) => { ans[f.id] = e.target.value; emit(); } }),
        h('span', { class: 'muted' }, f.unit === 'u' ? '' : f.unit === '%' ? '%' : f.unit || '€'));
    } else {
      input = h('textarea', { class: 'input', style: { minHeight: '80px' }, disabled: opts.locked, 'aria-label': f.label, oninput: (e) => { ans[f.id] = e.target.value; emit(); } }, ans[f.id] || '');
    }
    return h('div', { class: 'field', 'data-field': f.id }, h('label', null, f.label), f.hint ? h('div', { class: 'tiny muted' }, f.hint) : null, input);
  }));
  return { el, getAnswer: () => ({ ...ans }), reveal: (result) => {
    ex.fields.forEach((f) => { const wrap = el.querySelector(`[data-field="${f.id}"]`); const bad = result.errors.some((e) => e.detail.startsWith(f.label)); wrap.querySelector('.input')?.classList.add(bad ? 'bad' : 'ok');
      if (f.kind === 'select') wrap.querySelectorAll('.check').forEach((c) => { const ok = (f.answers || [f.answer]).includes(c.dataset.opt); if (ok) c.classList.add('correct'); else if (c.classList.contains('selected')) c.classList.add('wrong'); }); });
  } };
}

// ---------- Auditoría de documentos ----------
function audit(ex, init, onChange, opts, task) {
  const flags = new Set(init?.flags || []);
  let action = init?.action || null;
  const state = { flags, locked: opts.locked, onChange: () => { counter.textContent = `${flags.size} dato(s) marcado(s)`; onChange?.({ flags: [...flags], action }); } };
  const docs = h('div', { class: 'stack' }, (task.documents || []).map((d) => renderDocument(d, state)));
  const counter = h('span', { class: 'badge' }, `${flags.size} dato(s) marcado(s)`);
  const actions = ex.solution.action ? h('div', { class: 'col', style: { gap: '6px' } }, ex.solution.action.options.map((o) => h('label', { class: 'check' + (action === o.id ? ' selected' : ''), 'data-opt': o.id },
    h('input', { type: 'radio', name: 'audit_action', checked: action === o.id, disabled: opts.locked, onchange: () => { action = o.id; actions.querySelectorAll('.check').forEach((c) => c.classList.toggle('selected', c.dataset.opt === o.id)); state.onChange(); } }), h('span', null, o.label)))) : null;
  const el = h('div', { class: 'stack' },
    h('div', { class: 'callout accent' }, icon('eye', 18), h('div', { class: 'grow small' }, 'Pulsa sobre cada dato del documento que sea ', h('strong', null, 'incorrecto o falte'), '. Vuelve a pulsar para desmarcarlo.'), counter),
    docs, actions ? h('div', null, h('h3', { style: { margin: '6px 0 10px' } }, '¿Qué haces con el documento?'), actions) : null);
  return { el, getAnswer: () => ({ flags: [...flags], action }), reveal: () => {
    Object.keys(ex.solution.errorFields).forEach((id) => el.querySelectorAll(`[data-f="${id}"]`).forEach((n) => n.classList.add('truth')));
    actions?.querySelectorAll('.check').forEach((c) => { const o = ex.solution.action.options.find((x) => x.id === c.dataset.opt); if (o.score >= 0.8) c.classList.add('correct'); else if (c.classList.contains('selected')) c.classList.add('wrong'); });
  }, rendersDocuments: true };
}

// ---------- Conciliación ----------
function reconcile(ex, init, onChange, opts) {
  const status = { ...(init?.status || {}) };
  let balance = init?.balance ?? '';
  const emit = debounce(() => onChange?.({ status: { ...status }, balance }));
  const block = (side, title) => h('div', { class: 'card flat', style: { padding: 0 } }, h('div', { class: 'pane-head' }, icon(side === 'bank' ? 'landmark' : 'book', 16), h('strong', null, title)),
    ex.items.filter((i) => i.side === side).map((it) => h('div', { class: 'row wrap', style: { padding: '10px 14px', borderBottom: '1px solid var(--border)' }, 'data-item': it.id },
      h('div', { class: 'grow' }, h('div', null, it.concept), h('div', { class: 'tiny muted' }, it.date)),
      h('strong', { class: 'num', style: { minWidth: '110px', textAlign: 'right', color: it.amount < 0 ? 'var(--danger)' : '' } }, eur(it.amount)),
      h('select', { class: 'select', style: { width: '250px', maxWidth: '100%' }, disabled: opts.locked, 'aria-label': 'Estado de ' + it.concept, onchange: (e) => { status[it.id] = e.target.value; emit(); } },
        h('option', { value: '' }, '— Clasificar —'), ex.statuses.map((s) => h('option', { value: s.id, selected: status[it.id] === s.id }, s.label))))));
  const el = h('div', { class: 'stack' }, block('bank', 'Extracto bancario'), block('ledger', 'Mayor de la 572'),
    ex.solution.balance ? h('div', { class: 'field' }, h('label', null, ex.solution.balance.label), h('div', { class: 'row' }, h('input', { class: 'input num', style: { maxWidth: '220px' }, inputmode: 'decimal', value: balance, disabled: opts.locked, placeholder: '0,00', oninput: (e) => { balance = e.target.value; emit(); } }), h('span', { class: 'muted' }, '€'))) : null);
  return { el, getAnswer: () => ({ status: { ...status }, balance }), reveal: () => {
    ex.items.forEach((it) => { const row = el.querySelector(`[data-item="${it.id}"] select`); row.classList.add(status[it.id] === ex.solution.status[it.id] ? 'ok' : 'bad'); });
  } };
}

// ---------- Clasificación ----------
function classify(ex, init, onChange, opts) {
  const ans = { ...(init || {}) };
  const emit = debounce(() => onChange?.({ ...ans }));
  const el = h('div', { class: 'col' }, ex.items.map((it) => h('div', { class: 'row wrap', style: { padding: '10px 12px', border: '1px solid var(--border)', borderRadius: '11px' }, 'data-item': it.id },
    h('div', { class: 'grow', style: { minWidth: '200px' } }, it.text),
    h('select', { class: 'select', style: { width: '300px', maxWidth: '100%' }, disabled: opts.locked, 'aria-label': 'Clasificar ' + it.text, onchange: (e) => { ans[it.id] = e.target.value; emit(); } },
      h('option', { value: '' }, '— Elegir —'), ex.categories.map((c) => h('option', { value: c.id, selected: ans[it.id] === c.id }, c.label))))));
  return { el, getAnswer: () => ({ ...ans }), reveal: () => ex.items.forEach((it) => el.querySelector(`[data-item="${it.id}"] select`).classList.add(ex.solution[it.id].accept.includes(ans[it.id]) ? 'ok' : 'bad')) };
}

// ---------- Ordenar ----------
function order(ex, init, onChange, opts) {
  let ids = init?.order?.length === ex.items.length ? init.order.slice() : ex.items.map((i) => i.id);
  const byId = Object.fromEntries(ex.items.map((i) => [i.id, i]));
  const list = h('div', { class: 'col', style: { gap: '8px' } });
  const move = (i, d) => { const j = i + d; if (j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j], ids[i]]; draw(); onChange?.({ order: ids.slice() }); list.querySelectorAll('.order-item')[j]?.querySelector(d < 0 ? '[data-up]' : '[data-down]')?.focus(); };
  const draw = () => list.replaceChildren(...ids.map((id, i) => h('div', { class: 'order-item' }, h('span', { class: 'n' }, i + 1), h('span', { class: 'grow' }, byId[id].text),
    opts.locked ? null : h('button', { class: 'btn ghost icon-btn', 'data-up': '', 'aria-label': 'Subir', disabled: i === 0, onclick: () => move(i, -1) }, icon('up', 16)),
    opts.locked ? null : h('button', { class: 'btn ghost icon-btn', 'data-down': '', 'aria-label': 'Bajar', disabled: i === ids.length - 1, onclick: () => move(i, 1) }, icon('down', 16)))));
  draw();
  return { el: h('div', { class: 'stack' }, h('div', { class: 'small muted' }, 'Ordena de primero (arriba) a último. Hay más de un orden válido: se valora que respetes las prioridades esenciales.'), list), getAnswer: () => ({ order: ids.slice() }) };
}

// ---------- Selección con restricciones ----------
function select(ex, init, onChange, opts) {
  const sel = new Set(init?.selected || []);
  const total = h('strong', { class: 'num' });
  const upd = () => { total.textContent = eur(ex.items.filter((i) => sel.has(i.id)).reduce((s, i) => s + (i.amount || 0), 0)); onChange?.({ selected: [...sel] }); };
  const el = h('div', { class: 'stack' }, h('div', { class: 'col', style: { gap: '8px' } }, ex.items.map((it) => {
    const lab = h('label', { class: 'check' + (sel.has(it.id) ? ' selected' : ''), 'data-item': it.id }, h('input', { type: 'checkbox', checked: sel.has(it.id), disabled: opts.locked, onchange: (e) => { if (e.target.checked) sel.add(it.id); else sel.delete(it.id); lab.classList.toggle('selected', e.target.checked); upd(); } }),
      h('span', { class: 'grow' }, it.text || it.label), it.amount != null ? h('span', { class: 'num', style: { fontWeight: 600 } }, eur(it.amount)) : null);
    return lab;
  })), h('div', { class: 'row between', style: { padding: '10px 4px', borderTop: '1px solid var(--border)' } }, h('span', { class: 'muted' }, 'Total seleccionado'), total));
  total.textContent = eur(ex.items.filter((i) => sel.has(i.id)).reduce((s, i) => s + (i.amount || 0), 0));
  return { el, getAnswer: () => ({ selected: [...sel] }), reveal: () => {
    const must = new Set((ex.solution.mustInclude || []).map((m) => m.id)), excl = new Set((ex.solution.mustExclude || []).map((m) => m.id));
    el.querySelectorAll('[data-item]').forEach((n) => { const id = n.dataset.item; if (must.has(id)) n.classList.add(sel.has(id) ? 'correct' : 'wrong'); else if (excl.has(id) && sel.has(id)) n.classList.add('wrong'); });
  } };
}

// ---------- Redacción ----------
function compose(ex, init, onChange, opts) {
  let text = init?.text || '';
  const count = h('span', { class: 'tiny muted' });
  const wc = () => { const n = text.trim().split(/\s+/).filter(Boolean).length; count.textContent = `${n} palabras${ex.rubric?.minWords ? ` · recomendado ${ex.rubric.minWords}–${ex.rubric.maxWords}` : ''}`; };
  const emit = debounce(() => onChange?.({ text }));
  const ta = h('textarea', { class: 'input', style: { minHeight: '220px' }, disabled: opts.locked, placeholder: 'Escribe el mensaje completo: saludo, contenido, próximos pasos y despedida…', 'aria-label': 'Texto del mensaje', oninput: (e) => { text = e.target.value; wc(); emit(); } }, text);
  wc();
  const el = h('div', { class: 'card flat', style: { padding: 0 } },
    h('div', { style: { padding: '10px 14px', borderBottom: '1px solid var(--border)' }, class: 'small' }, h('div', null, h('span', { class: 'muted' }, 'Para: '), ex.to || '—'), ex.subject ? h('div', null, h('span', { class: 'muted' }, 'Asunto: '), ex.subject) : null),
    h('div', { style: { padding: '12px' } }, ta, h('div', { class: 'row between', style: { marginTop: '6px' } }, count, h('span', { class: 'tiny muted' }, 'Se evalúa contenido, estructura, claridad y tono profesional.'))));
  return { el, getAnswer: () => ({ text }) };
}

// ---------- Decisión ----------
function decision(ex, init, onChange, opts) {
  let choice = init?.choice || null, justification = init?.justification || '';
  const emit = () => onChange?.({ choice, justification });
  const list = h('div', { class: 'col', style: { gap: '8px' }, role: 'radiogroup' }, ex.options.map((o) => h('label', { class: 'check' + (choice === o.id ? ' selected' : ''), 'data-opt': o.id },
    h('input', { type: 'radio', name: 'decision', checked: choice === o.id, disabled: opts.locked, onchange: () => { choice = o.id; list.querySelectorAll('.check').forEach((c) => c.classList.toggle('selected', c.dataset.opt === o.id)); emit(); } }), h('span', null, o.text))));
  const el = h('div', { class: 'stack' }, list, ex.justify ? h('div', { class: 'field' }, h('label', null, ex.justify.prompt || 'Justifica brevemente tu decisión (opcional, puede mejorar la valoración)'),
    h('textarea', { class: 'input', style: { minHeight: '80px' }, disabled: opts.locked, oninput: debounce((e) => { justification = e.target.value; emit(); }, 300) }, justification)) : null);
  return { el, getAnswer: () => ({ choice, justification }), reveal: () => list.querySelectorAll('.check').forEach((c) => { const o = ex.options.find((x) => x.id === c.dataset.opt); if (o.score >= 0.8) c.classList.add('correct'); else if (c.classList.contains('selected')) c.classList.add('wrong'); }) };
}

const WIDGETS = { journal, form, audit, reconcile, classify, order, select, compose, decision };
export const FORMAT_LABEL = { journal: 'Asiento contable', form: 'Cálculo / formulario', audit: 'Revisión de documento', reconcile: 'Conciliación', classify: 'Clasificación', order: 'Priorización', select: 'Selección', compose: 'Redacción', decision: 'Decisión' };

export function buildExercise(task, { initial, onChange, locked = false } = {}) {
  const fn = WIDGETS[task.exercise.format];
  const w = fn(task.exercise, initial, onChange, { locked }, task);
  return { reveal: () => {}, rendersDocuments: false, ...w };
}
