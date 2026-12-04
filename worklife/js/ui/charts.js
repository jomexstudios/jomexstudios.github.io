// Gráficos SVG ligeros: línea con área, barras horizontales y radar. Accesibles (aria-label + tabla resumen).
import { h } from './dom.js';

const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs = {}, ...kids) => { const el = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v); kids.flat(Infinity).forEach((k) => k && el.appendChild(typeof k === 'string' ? document.createTextNode(k) : k)); return el; };

export function lineChart(points, { height = 180, min = 0, max = 100, label = 'Evolución', refLine } = {}) {
  const W = 640, H = height, P = { l: 30, r: 12, t: 12, b: 24 };
  if (!points.length) return h('div', { class: 'empty small' }, 'Aún no hay datos: completa tu primera jornada.');
  const xs = (i) => P.l + (points.length === 1 ? (W - P.l - P.r) / 2 : (i * (W - P.l - P.r)) / (points.length - 1));
  const ys = (v) => P.t + (1 - (v - min) / (max - min)) * (H - P.t - P.b);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${xs(i).toFixed(1)},${ys(p.v).toFixed(1)}`).join(' ');
  const area = `${path} L${xs(points.length - 1).toFixed(1)},${H - P.b} L${xs(0).toFixed(1)},${H - P.b} Z`;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': `${label}: ${points.map((p) => `${p.x} ${Math.round(p.v)}`).join(', ')}` },
    s('defs', {}, s('linearGradient', { id: 'areaGrad', x1: 0, y1: 0, x2: 0, y2: 1 }, s('stop', { offset: '0%', 'stop-color': 'var(--accent)', 'stop-opacity': '.28' }), s('stop', { offset: '100%', 'stop-color': 'var(--accent)', 'stop-opacity': '0' }))),
    [0, 25, 50, 75, 100].filter((v) => v >= min && v <= max).map((v) => [s('line', { x1: P.l, x2: W - P.r, y1: ys(v), y2: ys(v), class: 'grid-line' }), s('text', { x: P.l - 6, y: ys(v) + 3.5, 'text-anchor': 'end', class: 'axis' }, String(v))]),
    refLine != null ? s('line', { x1: P.l, x2: W - P.r, y1: ys(refLine), y2: ys(refLine), stroke: 'var(--warning)', 'stroke-dasharray': '4 4', 'stroke-width': 1.2 }) : null,
    s('path', { d: area, class: 'area' }), s('path', { d: path, class: 'line' }),
    points.map((p, i) => s('circle', { cx: xs(i), cy: ys(p.v), r: points.length > 30 ? 2 : 3.5, class: 'pt' }, s('title', {}, `${p.x}: ${Math.round(p.v)}`))),
    points.map((p, i) => (points.length <= 12 || i % Math.ceil(points.length / 10) === 0 ? s('text', { x: xs(i), y: H - 6, 'text-anchor': 'middle', class: 'axis' }, String(p.x)) : null)));
  return svg;
}

export function bars(items, { max = 100, fmt = (v) => Math.round(v) } = {}) {
  return h('div', { class: 'bars' }, items.map((it) => {
    const pct = Math.max(0, Math.min(100, (it.value / max) * 100));
    const cls = it.tone || (pct >= 85 ? 'success' : pct >= 70 ? '' : pct >= 55 ? 'warning' : 'danger');
    return h('div', { class: 'bar' }, h('span', { class: 'text2', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: it.label }, it.label), h('div', { class: 'progress ' + cls }, h('span', { style: { width: pct + '%' } })), h('strong', { class: 'num', style: { textAlign: 'right' } }, fmt(it.value)));
  }));
}

export function radar(items, { size = 260 } = {}) {
  const c = size / 2, r = size / 2 - 44, n = items.length;
  const pt = (i, v) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return [c + Math.cos(a) * r * v, c + Math.sin(a) * r * v]; };
  const poly = items.map((it, i) => pt(i, Math.max(0.02, it.value / 100)).join(',')).join(' ');
  return s('svg', { viewBox: `-70 -10 ${size + 140} ${size + 20}`, class: 'chart radar', role: 'img', 'aria-label': items.map((i) => `${i.label} ${Math.round(i.value)}`).join(', '), style: `max-width:${size + 140}px;margin:auto` },
    [0.25, 0.5, 0.75, 1].map((k) => s('polygon', { points: items.map((_, i) => pt(i, k).join(',')).join(' '), fill: 'none', class: 'grid-line', stroke: 'var(--border2)' })),
    items.map((_, i) => s('line', { x1: c, y1: c, x2: pt(i, 1)[0], y2: pt(i, 1)[1], stroke: 'var(--border)' })),
    s('polygon', { points: poly, fill: 'color-mix(in srgb, var(--accent) 25%, transparent)', stroke: 'var(--accent)', 'stroke-width': 2 }),
    items.map((it, i) => { const [x, y] = pt(i, 1.2); return s('text', { x, y: y + 3, 'text-anchor': x < c - 5 ? 'end' : x > c + 5 ? 'start' : 'middle' }, it.label); }));
}
