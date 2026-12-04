// Contexto de aplicación: store, auth, router hash, shell (barra lateral + navegación móvil),
// ejecución de acciones del motor con notificaciones narrativas.
import { h, icon, clear, toast, avatar } from './dom.js';
import { bus } from '../core/events.js';
import { getProfession, getLevel } from '../data/professions.js';
import { getCompany } from '../data/companies.js';
import { clockStr } from '../core/util.js';

export const NAV = [
  { id: 'oficina', label: 'Mi oficina', short: 'Oficina', icon: 'office' },
  { id: 'carrera', label: 'Mi carrera', short: 'Carrera', icon: 'career' },
  { id: 'empleos', label: 'Empleos', short: 'Empleos', icon: 'jobs' },
  { id: 'ranking', label: 'Ranking', short: 'Ranking', icon: 'ranking' },
  { id: 'academia', label: 'Academia', short: 'Academia', icon: 'academy' },
];
const EXTRA_NAV = [
  { id: 'libre', label: 'Modo libre', icon: 'target' },
  { id: 'ajustes', label: 'Ajustes', icon: 'settings' },
];

export function createApp({ root, store, auth, ai, views }) {
  const app = {
    store, auth, ai, root,
    get save() { return store.state; },
    route: { name: 'oficina', params: [] },
    navigate(path) { if (location.hash !== '#/' + path) location.hash = '#/' + path; else app.render(); },
    // Ejecuta una acción del motor sobre la partida y gestiona sus notificaciones.
    act(fn, { silent = false, rerender = true } = {}) {
      let out;
      store.update((s) => { out = fn(s); }, { silent: true });
      const notes = Array.isArray(out) ? out : out?.notes || [];
      if (!silent) app.notify(notes);
      if (rerender) app.render();
      return out;
    },
    notify(notes) {
      for (const n of notes) {
        if (!n) continue;
        if (typeof n === 'string') { toast(n, { kind: 'info' }); continue; }
        const kind = { expired: 'danger', incident: 'warning', hard_end: 'danger', meeting_missed: 'danger', meeting: 'info', email: 'info', chat: 'info' }[n.type] || 'info';
        const iconName = { email: 'mail', chat: 'message', meeting: 'calendar', meeting_missed: 'calendar', incident: 'alert', expired: 'clock', hard_end: 'clock' }[n.type];
        toast(n.text, { kind, iconName, title: { incident: 'Incidencia', email: 'Correo', chat: 'Mensaje', meeting: 'Reunión', expired: 'Plazo vencido', meeting_missed: 'Reunión perdida', hard_end: 'Fin de jornada' }[n.type] });
        if (n.type === 'incident') app.pendingIncident = n.incidentId;
      }
    },
    setTheme(t) { document.documentElement.dataset.theme = t; document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'light' ? '#f4f5f8' : '#0b0d12'); },
    render() {
      const s = store.state;
      if (!auth.current() || !s) return views.auth(app);
      app.setTheme(s.settings.theme);
      if (!s.onboarded) return views.onboarding(app);
      const [name, ...params] = (location.hash.replace(/^#\/?/, '') || 'oficina').split('/');
      const view = views[name] ? name : 'oficina';
      app.route = { name: view, params };
      renderShell(app, view, (main) => views[view](app, main, params));
    },
  };
  window.addEventListener('hashchange', () => app.render());
  bus.on('saved', () => { const el = document.getElementById('save-indicator'); if (el) { el.textContent = 'Guardado'; el.style.opacity = 1; clearTimeout(app._st); app._st = setTimeout(() => { el.style.opacity = 0.55; el.textContent = 'Guardado automático'; }, 1200); } });
  return app;
}

function badgeCounts(s) {
  const wd = s.workday;
  if (!wd) return {};
  const unread = wd.emails.filter((e) => e.arrived && !e.read && !e.archived).length;
  const tasks = wd.tasks.filter((t) => t.status === 'pending' && t.availableAt <= wd.clock).length;
  return { oficina: unread + tasks };
}

function renderShell(app, current, fill) {
  const s = app.save;
  const prof = getProfession(s.career.professionId);
  const level = s.career.professionId ? getLevel(s.career) : null;
  const company = getCompany(s.career.companyId);
  const counts = badgeCounts(s);
  const me = { name: s.profile.displayName, hue: s.profile.avatarHue };
  const navBtn = (n) => h('button', { class: 'nav-item', 'aria-current': current === n.id ? 'page' : null, onclick: () => app.navigate(n.id) }, icon(n.icon, 18), n.label, counts[n.id] ? h('span', { class: 'badge count' }, counts[n.id]) : null);
  const wd = s.workday;
  const sidebar = h('aside', { class: 'sidebar', 'aria-label': 'Navegación principal' },
    h('div', { class: 'brand' }, h('div', { class: 'brand-mark' }, h('img', { src: 'img/logo-64.png', alt: '' })), h('div', null, 'WORKLIFE', h('small', null, 'Real Life Job Simulator'))),
    NAV.map(navBtn),
    h('div', { class: 'divider' }),
    EXTRA_NAV.map(navBtn),
    h('div', { class: 'spacer' }),
    wd ? h('div', { class: 'side-card' }, h('div', { class: 'row' }, h('span', { class: 'badge success' }, '● En jornada'), h('span', { class: 'grow' }), h('strong', { class: 'num' }, clockStr(wd.clock))), h('div', { class: 'tiny muted', style: { marginTop: '6px' } }, `Jornada ${wd.n} · salida ${clockStr(wd.endClock)}`)) : null,
    h('div', { class: 'side-card row' }, avatar(me, 'sm'), h('div', { class: 'grow' }, h('div', { style: { fontWeight: 620, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, s.profile.displayName), h('div', { class: 'tiny muted', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, level ? `${level.title}${company ? ' · ' + company.short : ''}` : prof?.name || ''))));
  const titles = Object.fromEntries([...NAV, ...EXTRA_NAV].map((n) => [n.id, n.label]));
  const main = h('main', { class: 'content fade-in', id: 'main' });
  const topbar = h('header', { class: 'topbar' },
    h('div', { class: 'title' }, titles[current] || ''),
    h('div', { class: 'grow' }),
    h('span', { id: 'save-indicator', class: 'tiny muted', style: { opacity: 0.55, transition: 'opacity .3s' } }, 'Guardado automático'),
    h('button', { class: 'btn ghost icon-btn', title: 'Cambiar tema', 'aria-label': 'Cambiar tema claro/oscuro', onclick: () => { app.store.update((x) => { x.settings.theme = x.settings.theme === 'dark' ? 'light' : 'dark'; }); app.render(); } }, icon(s.settings.theme === 'dark' ? 'sun' : 'moon', 18)),
    h('button', { class: 'btn ghost icon-btn', title: 'Modo libre', 'aria-label': 'Modo libre', onclick: () => app.navigate('libre') }, icon('target', 18)),
    h('button', { class: 'btn ghost icon-btn', title: 'Ajustes', 'aria-label': 'Ajustes', onclick: () => app.navigate('ajustes') }, icon('settings', 18)));
  const bottom = h('nav', { class: 'bottom-nav', 'aria-label': 'Navegación' }, NAV.map((n) => h('button', { 'aria-current': current === n.id ? 'page' : null, onclick: () => app.navigate(n.id) }, icon(n.icon, 21), n.short, counts[n.id] ? h('span', { class: 'dot' }) : null)));
  const scrollY = app._lastView === current + (app.route.params.join('/')) ? window.scrollY : 0;
  clear(app.root).appendChild(h('div', { class: 'shell' }, sidebar, h('div', { class: 'main' }, topbar, main), bottom));
  if (app._lastView !== current) main.classList.add('fade-in'); else main.classList.remove('fade-in');
  app._lastView = current + (app.route.params.join('/'));
  fill(main);
  window.scrollTo(0, scrollY);
}
