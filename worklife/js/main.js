// Punto de entrada de WORKLIFE en el navegador.
import { LocalStorageAdapter } from './core/storage.js';
import { createStore } from './core/store.js';
import { LocalAuth } from './auth/auth.js';
import { createAI } from './ai/ai-client.js';
import { createApp } from './ui/app.js';
import { authView, onboardingView } from './ui/views/auth.js';
import { officeView } from './ui/views/office.js';
import { careerView } from './ui/views/career.js';
import { jobsView } from './ui/views/jobs.js';
import { rankingView } from './ui/views/ranking.js';
import { academyView } from './ui/views/academy.js';
import { practiceView } from './ui/views/practice.js';
import { settingsView } from './ui/views/settings.js';
import { h } from './ui/dom.js';
import { createOnline } from './online/online.js';
import { playIntros } from './ui/intro.js';

const adapter = new LocalStorageAdapter();
const store = createStore(adapter);
const auth = new LocalAuth(adapter);
const ai = createAI(() => store.state?.settings.ai, () => adapter.get('remoteToken'));

const views = { auth: authView, onboarding: onboardingView, oficina: officeView, carrera: careerView, empleos: jobsView, ranking: rankingView, academia: academyView, libre: practiceView, ajustes: settingsView };
const app = createApp({ root: document.getElementById('app'), store, auth, ai, views });
app.online = createOnline(adapter, () => store.state?.settings.ai.endpoint);
window.__worklife = app; // útil para depuración y pruebas automatizadas

const session = auth.current();
if (session) store.load(session.id) || store.init(session.id, { displayName: session.displayName });
document.documentElement.dataset.theme = store.state?.settings.theme || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');

playIntros();
try { app.render(); } catch (e) { showFatal(e); }
window.addEventListener('error', (e) => console.error(e.error || e.message));

// Tiempo real dedicado a la jornada (para estadísticas de eficiencia; el reloj virtual avanza con las acciones).
setInterval(() => {
  const wd = store.state?.workday;
  if (wd && wd.status === 'active' && document.visibilityState === 'visible') store.update((s) => { s.workday.activeMs = (s.workday.activeMs || 0) + 15000; }, { silent: true });
}, 15000);

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});

function showFatal(e) {
  console.error(e);
  document.getElementById('app').replaceChildren(h('div', { style: { padding: '40px', maxWidth: '640px', margin: 'auto' } }, h('h2', null, 'Algo ha fallado'), h('p', { class: 'text2' }, 'Tu partida está guardada. Recarga la página; si el problema continúa, exporta la partida desde Ajustes.'), h('pre', { class: 'small muted', style: { whiteSpace: 'pre-wrap' } }, String(e?.stack || e))));
}
