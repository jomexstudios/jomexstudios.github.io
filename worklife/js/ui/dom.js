// Utilidades de interfaz: creación de nodos, iconos, toasts y modales accesibles.
export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  if (props) for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') { for (const [sk, sv] of Object.entries(v)) { if (sv == null) continue; if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv; } }
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, children);
  return el;
}
function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false || c === true) continue;
    el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}
export const frag = (...c) => { const f = document.createDocumentFragment(); append(f, c); return f; };
export const clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };

const P = {
  office: 'M3 21h18M5 21V7l7-4 7 4v14M9 9h1M9 13h1M9 17h1M14 9h1M14 13h1M14 17h1',
  career: 'M3 17l6-6 4 4 8-8M14 7h7v7',
  jobs: 'M4 7h16v12H4zM9 7V5h6v2M4 12h16',
  ranking: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0zM17 5h3v2a3 3 0 01-3 3M7 5H4v2a3 3 0 003 3',
  academy: 'M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5M22 9v6',
  mail: 'M3 6h18v12H3zM3 7l9 6 9-6', tasks: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2',
  calendar: 'M4 5h16v15H4zM4 10h16M9 3v4M15 3v4', users: 'M16 19v-1a4 4 0 00-4-4H7a4 4 0 00-4 4v1M9.5 10a3.5 3.5 0 100-7 3.5 3.5 0 000 7M21 19v-1a4 4 0 00-3-3.87M15.5 3.13a3.5 3.5 0 010 6.75',
  clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2', check: 'M5 12l5 5L20 7', x: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z', award: 'M12 15a6 6 0 100-12 6 6 0 000 12zM8.2 13.9L7 22l5-3 5 3-1.2-8.1',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', calculator: 'M6 3h12v18H6zM9 7h6M9 11h.01M12 11h.01M15 11h.01M9 14h.01M12 14h.01M15 14h.01M9 17h.01M12 17h.01M15 17h.01',
  trending: 'M3 17l6-6 4 4 8-8M14 7h7v7', rocket: 'M5 15c-1.5 1.5-2 5-2 5s3.5-.5 5-2M14 4c3-1 6-1 6-1s0 3-1 6l-7 7-5-5zM9 10l-3-1-3 3 4 1M14 15l1 3-3 3-1-4',
  crown: 'M3 7l4 4 5-6 5 6 4-4-2 11H5z', book: 'M4 4h6a3 3 0 013 3v13a2 2 0 00-2-2H4zM20 4h-6a3 3 0 00-3 3v13a2 2 0 012-2h7z', brain: 'M9 4a3 3 0 00-3 3 3 3 0 00-2 5 3 3 0 002 5 3 3 0 006 1V5a3 3 0 00-3-1zM15 4a3 3 0 013 3 3 3 0 012 5 3 3 0 01-2 5 3 3 0 01-6 1',
  briefcase: 'M4 7h16v12H4zM9 7V5h6v2', refresh: 'M20 11a8 8 0 10-2.3 5.7M20 4v7h-7', settings: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z',
  sun: 'M12 17a5 5 0 100-10 5 5 0 000 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4', moon: 'M21 12.8A9 9 0 1111.2 3 7 7 0 0021 12.8z',
  logout: 'M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9', arrowLeft: 'M19 12H5M12 19l-7-7 7-7', arrowRight: 'M5 12h14M12 5l7 7-7 7', chevronRight: 'M9 6l6 6-6 6', chevronDown: 'M6 9l6 6 6-6',
  paperclip: 'M21 11l-9 9a5 5 0 01-7-7l9-9a3.5 3.5 0 015 5l-9 9a2 2 0 01-3-3l8-8', archive: 'M3 4h18v4H3zM5 8v12h14V8M10 12h4', flag: 'M4 22V4M4 4h13l-2 4 2 4H4', reply: 'M9 17l-5-5 5-5M4 12h11a5 5 0 015 5v2',
  phone: 'M22 16.9v3a2 2 0 01-2.2 2 19.8 19.8 0 01-8.6-3.1 19.5 19.5 0 01-6-6A19.8 19.8 0 012.1 4.2 2 2 0 014.1 2h3a2 2 0 012 1.7c.1.9.4 1.8.7 2.7a2 2 0 01-.5 2.1L8 9.8a16 16 0 006 6l1.3-1.3a2 2 0 012.1-.5c.9.3 1.8.6 2.7.7a2 2 0 011.7 2z',
  alert: 'M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z', info: 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 16v-4M12 8h.01', help: 'M12 22a10 10 0 100-20 10 10 0 000 20zM9.1 9a3 3 0 015.8 1c0 2-3 3-3 3M12 17h.01',
  play: 'M6 4l14 8-14 8z', logIn: 'M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M15 12H3', euro: 'M17 6.5A7 7 0 007 12a7 7 0 0010 5.5M4 10h9M4 14h9',
  file: 'M14 3H6v18h12V7zM14 3v4h4', fileText: 'M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h6M9 9h2', sparkles: 'M12 3l1.8 4.9L19 9.5l-5.2 1.6L12 16l-1.8-4.9L5 9.5l5.2-1.6zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z',
  target: 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 18a6 6 0 100-12 6 6 0 000 12zM12 14a2 2 0 100-4 2 2 0 000 4z', zap: 'M13 2L3 14h9l-1 8 10-12h-9z', coffee: 'M17 8h1a4 4 0 010 8h-1M3 8h14v9a4 4 0 01-4 4H7a4 4 0 01-4-4zM6 2v3M10 2v3M14 2v3',
  message: 'M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z', send: 'M22 2L11 13M22 2l-7 20-4-9-9-4z', trash: 'M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14', download: 'M12 3v12M7 10l5 5 5-5M5 21h14', upload: 'M12 21V9M7 14l5-5 5 5M5 3h14',
  hand: 'M18 11V6a2 2 0 00-4 0v5M14 10V4a2 2 0 00-4 0v6M10 10.5V6a2 2 0 00-4 0v8a8 8 0 0016 0v-3a2 2 0 00-4 0', handshake: 'M11 17l2 2a1.4 1.4 0 002-2M14 14l2.5 2.5a1.4 1.4 0 002-2L15 11M3 13l4-4 4 1 3-3 5 5 2-2M3 13l5 5', cpu: 'M6 6h12v12H6zM9 9h6v6H9zM9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4',
  megaphone: 'M3 11v2a1 1 0 001 1h2l5 4V6L6 10H4a1 1 0 00-1 1zM15 8a5 5 0 010 8M18 5a9 9 0 010 14', truck: 'M3 6h11v10H3zM14 10h4l3 3v3h-7zM7 19a2 2 0 100-4 2 2 0 000 4zM17 19a2 2 0 100-4 2 2 0 000 4z', scale: 'M12 3v18M7 21h10M5 7h14M5 7l-3 6a3 3 0 006 0zM19 7l-3 6a3 3 0 006 0z', hotel: 'M3 21V5h12v16M15 9h6v12M7 9h4M7 13h4M7 17h4', landmark: 'M3 21h18M5 21V10M9 21V10M15 21V10M19 21V10M2 10l10-6 10 6z',
  eye: 'M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12zM12 15a3 3 0 100-6 3 3 0 000 6z', lock: 'M5 11h14v10H5zM8 11V7a4 4 0 018 0v4', menu: 'M3 6h18M3 12h18M3 18h18', bell: 'M18 8a6 6 0 00-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0', up: 'M12 19V5M5 12l7-7 7 7', down: 'M12 5v14M19 12l-7 7-7-7',
};
export function icon(name, size = 18, extra = {}) {
  const ns = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(ns, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor');
  s.setAttribute('stroke-width', extra.stroke || 1.8); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
  if (extra.class) s.setAttribute('class', extra.class);
  const p = document.createElementNS(ns, 'path'); p.setAttribute('d', P[name] || P.info); s.appendChild(p);
  return s;
}

export function avatar(person, size = '') {
  if (!person) return h('div', { class: 'avatar ' + size, style: { background: '#888' } }, '?');
  const hue = person.hue ?? 210;
  return h('div', { class: 'avatar ' + size, title: person.name, style: { background: `linear-gradient(135deg, hsl(${hue} 62% 52%), hsl(${(hue + 35) % 360} 58% 42%))` } }, person.initials || (person.name || '?').split(' ').slice(0, 2).map((w) => w[0]).join(''));
}

let toastRoot;
export function toast(text, { kind = 'info', title, timeout = 4200, iconName } = {}) {
  if (!toastRoot) { toastRoot = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' }); document.body.appendChild(toastRoot); }
  const color = { success: 'var(--success)', warning: 'var(--warning)', danger: 'var(--danger)', info: 'var(--accent)' }[kind];
  const t = h('div', { class: 'toast' }, h('span', { style: { color, marginTop: '1px' } }, icon(iconName || ({ success: 'check', warning: 'alert', danger: 'alert', info: 'info' }[kind]), 18)), h('div', { class: 'grow' }, title ? h('div', { style: { fontWeight: 650 } }, title) : null, h('div', { class: title ? 'text2' : '' }, text)));
  toastRoot.appendChild(t);
  while (toastRoot.children.length > 3) toastRoot.firstChild.remove();
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 260); }, timeout);
}

export function modal({ title, subtitle, body, foot, wide = false, onClose, dismissable = true, iconEl }) {
  const prev = document.activeElement;
  const close = () => { overlay.remove(); document.removeEventListener('keydown', onKey); prev?.focus?.(); onClose?.(); };
  const onKey = (e) => { if (e.key === 'Escape' && dismissable) close(); };
  const box = h('div', { class: 'modal' + (wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'modal-head' }, iconEl, h('div', { class: 'grow' }, h('h2', null, title), subtitle ? h('div', { class: 'muted small' }, subtitle) : null), dismissable ? h('button', { class: 'btn ghost icon-btn', 'aria-label': 'Cerrar', onclick: close }, icon('x')) : null),
    h('div', { class: 'modal-body' }, typeof body === 'function' ? body(close) : body),
    foot ? h('div', { class: 'modal-foot' }, typeof foot === 'function' ? foot(close) : foot) : null);
  const overlay = h('div', { class: 'overlay', onclick: (e) => { if (e.target === overlay && dismissable) close(); } }, box);
  document.body.appendChild(overlay);
  document.addEventListener('keydown', onKey);
  setTimeout(() => box.querySelector('button.primary, input, textarea, select, button')?.focus(), 30);
  return { close, el: box };
}
export function confirmDialog(title, text, { ok = 'Confirmar', cancel = 'Cancelar', danger = false } = {}) {
  return new Promise((resolve) => {
    let done = false;
    const m = modal({ title, body: h('p', { class: 'text2' }, text), onClose: () => { if (!done) resolve(false); },
      foot: (close) => [h('button', { class: 'btn', onclick: () => { done = true; resolve(false); close(); } }, cancel), h('button', { class: 'btn ' + (danger ? 'danger' : 'primary'), onclick: () => { done = true; resolve(true); close(); } }, ok)] });
    return m;
  });
}
export function scoreRing(score, { lg = false } = {}) {
  const v = Math.round(score);
  const c = v >= 85 ? 'var(--success)' : v >= 70 ? 'var(--accent)' : v >= 55 ? 'var(--warning)' : 'var(--danger)';
  return h('div', { class: 'score-ring' + (lg ? ' lg' : ''), style: { '--v': v, '--c': c } }, h('span', null, v));
}
export const PRIO_LABEL = { urgente: 'Urgente', alta: 'Alta', media: 'Media', baja: 'Baja' };
export const PRIO_BADGE = { urgente: 'danger', alta: 'warning', media: 'info', baja: '' };
