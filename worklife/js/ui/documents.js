// Renderizado de documentos de trabajo: facturas, cotejos pedido-albarán-factura, tablas y textos.
// En modo auditoría los datos son pulsables (data-f) para marcarlos como erróneos.
import { h, icon } from './dom.js';
import { eur } from '../core/util.js';

const money = (n) => (n === '' || n == null ? '' : eur(n));
const dateTxt = (d) => (d instanceof Date ? d.toLocaleDateString('es-ES') : d || '');

// f(): dato auditable. Si el valor está vacío se muestra un hueco marcable.
function field(id, content, audit) {
  const empty = content === '' || content == null;
  const el = h('span', { class: 'f', 'data-f': id }, empty ? h('span', { style: { color: '#b4b9c2', fontStyle: 'italic' } }, '— (vacío)') : content);
  if (audit) {
    el.setAttribute('role', 'button'); el.setAttribute('tabindex', '0'); el.setAttribute('aria-pressed', audit.flags.has(id) ? 'true' : 'false');
    if (audit.flags.has(id)) el.classList.add('flag');
    if (audit.truth?.has(id)) el.classList.add('truth');
    const toggle = () => { if (audit.locked) return; if (audit.flags.has(id)) audit.flags.delete(id); else audit.flags.add(id); el.classList.toggle('flag'); el.setAttribute('aria-pressed', audit.flags.has(id) ? 'true' : 'false'); audit.onChange?.(); };
    el.addEventListener('click', toggle);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  }
  return el;
}

export function renderInvoice(d, audit) {
  const F = (id, c) => field(id, c, audit);
  const party = (p, kind) => h('div', null,
    h('div', { class: 'muted', style: { fontSize: '11px', textTransform: 'uppercase', letterSpacing: '.06em' } }, kind === 'issuer' ? 'Emisor' : 'Destinatario'),
    h('div', { style: { fontWeight: 700 } }, F(kind + '_name', p?.name)),
    h('div', null, 'NIF: ', F(kind + '_cif', p?.cif)),
    p?.address ? h('div', { class: 'muted' }, p.address) : null);
  const taxes = d.taxes || [];
  return h('div', { class: 'doc' + (audit ? ' auditable' : '') },
    h('div', { class: 'row between top' },
      h('div', null, h('h5', null, 'FACTURA'), h('div', null, 'Nº ', F('number', d.number)), h('div', null, 'Fecha de expedición: ', F('date', dateTxt(d.date))), d.opDate ? h('div', { class: 'muted' }, 'Fecha de operación: ' + dateTxt(d.opDate)) : null),
      h('span', { class: 'stamp' }, 'ORIGINAL')),
    h('div', { class: 'doc-grid' }, party(d.issuer, 'issuer'), party(d.recipient, 'recipient')),
    h('table', null,
      h('thead', null, h('tr', null, h('th', null, 'Descripción'), h('th', { class: 'r' }, 'Cant.'), h('th', { class: 'r' }, 'Precio'), d.lines?.some((l) => l.disc) ? h('th', { class: 'r' }, 'Dto.') : null, h('th', { class: 'r' }, 'IVA'), h('th', { class: 'r' }, 'Importe'))),
      h('tbody', null, (d.lines || []).map((l) => h('tr', null, h('td', null, l.desc), h('td', { class: 'r' }, l.qty), h('td', { class: 'r' }, money(l.price)), d.lines.some((x) => x.disc) ? h('td', { class: 'r' }, l.disc ? l.disc + ' %' : '') : null, h('td', { class: 'r' }, l.rate + ' %'), h('td', { class: 'r' }, money(l.amount)))))),
    h('table', { class: 'totals' }, h('tbody', null,
      d.discountPct ? h('tr', null, h('td', null, `${d.discountLabel || 'Descuento'} (${d.discountPct} %)`), h('td', { class: 'r' }, '−' + money(taxes.reduce((s, t) => s + t.discount, 0)))) : null,
      h('tr', null, h('td', null, 'Base imponible'), h('td', { class: 'r' }, F('base', money(d.base)))),
      taxes.length > 1 ? taxes.map((t) => h('tr', null, h('td', { class: 'muted' }, `· Base al ${t.rate} %: ${money(t.base)}`), h('td', { class: 'r muted' }, money(t.quota)))) : null,
      h('tr', null, h('td', null, taxes.length === 1 ? `Cuota IVA (${taxes[0].rate} %)` : 'Cuota IVA total'), h('td', { class: 'r' }, F('quota', money(d.quota)))),
      d.retention ? h('tr', null, h('td', null, `Retención IRPF (${d.retentionRate} %)`), h('td', { class: 'r' }, '−' + money(d.retention))) : null,
      h('tr', { class: 'total' }, h('td', null, 'TOTAL'), h('td', { class: 'r' }, F('total', money(d.total)))))),
    (d.notes?.length || d.dueDate || d.paymentMethod) ? h('div', { class: 'muted', style: { marginTop: '12px', fontSize: '12px' } },
      d.dueDate ? h('div', null, 'Vencimiento: ', F('due', dateTxt(d.dueDate))) : null,
      d.paymentMethod ? h('div', null, 'Forma de pago: ' + d.paymentMethod) : null,
      (d.notes || []).map((n) => h('div', null, n))) : null);
}

export function renderCompare(d, audit) {
  const F = (id, c) => field(id, c, audit);
  return h('div', { class: 'doc' + (audit ? ' auditable' : '') },
    h('h5', { style: { fontSize: '15px' } }, d.title),
    h('div', { class: 'muted', style: { marginBottom: '10px' } }, 'Pedido (precios pactados) · Albarán (cantidades recibidas) · Factura del proveedor'),
    h('div', { style: { overflowX: 'auto' } }, h('table', null,
      h('thead', null, h('tr', null, h('th', null, 'Artículo'), h('th', { class: 'r' }, 'Pedido uds'), h('th', { class: 'r' }, 'Pedido precio'), h('th', { class: 'r' }, 'Albarán uds'), h('th', { class: 'r' }, 'Factura uds'), h('th', { class: 'r' }, 'Factura precio'), h('th', { class: 'r' }, 'Importe'))),
      h('tbody', null, d.rows.map((r) => h('tr', null,
        h('td', null, F('inv_line_' + r.id, r.desc)),
        h('td', { class: 'r' }, r.order ? r.order.qty : '—'), h('td', { class: 'r' }, r.order ? money(r.order.price) : '—'),
        h('td', { class: 'r' }, r.delivery ? r.delivery.qty : '—'),
        h('td', { class: 'r' }, F('inv_qty_' + r.id, r.invoice.qty)), h('td', { class: 'r' }, F('inv_price_' + r.id, money(r.invoice.price))),
        h('td', { class: 'r' }, money(Math.round(r.invoice.qty * r.invoice.price * 100) / 100))))))));
}

export function renderTable(d) {
  return h('div', { class: 'card flat', style: { padding: '0' } },
    h('div', { class: 'pane-head' }, icon('fileText', 16), h('strong', { class: 'grow' }, d.title)),
    h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'doc-table' },
      h('thead', null, h('tr', null, d.columns.map((c, i) => h('th', { style: i > 0 && /importe|saldo|€|base|cuota|total|debe|haber|valor|precio|c$/i.test(c) ? { textAlign: 'right' } : null }, c)))),
      h('tbody', null, d.rows.map((r) => h('tr', null, r.map((c, i) => h('td', { class: 'num', style: typeof c === 'number' || /€$/.test(String(c)) ? { textAlign: 'right' } : null }, typeof c === 'number' && !Number.isInteger(c) ? money(c) : c))))))),
    d.note ? h('div', { class: 'small text2', style: { padding: '10px 14px', borderTop: '1px solid var(--border)' } }, d.note) : null);
}

export function renderText(d) {
  return h('div', { class: 'card flat' }, h('div', { class: 'row', style: { marginBottom: '8px' } }, icon('file', 16), h('strong', null, d.title)), h('div', { class: 'email-body text2' }, d.body));
}

export function renderDocument(d, audit) {
  if (!d) return null;
  if (d.kind === 'invoice') return renderInvoice(d, audit);
  if (d.kind === 'compare') return renderCompare(d, audit);
  if (d.kind === 'table') return renderTable(d);
  return renderText(d);
}
