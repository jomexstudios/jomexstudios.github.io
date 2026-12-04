// AJUSTES: tema, IA (vía backend propio), copia de seguridad de la partida, sesión y cuenta.
import { h, icon, toast, confirmDialog } from '../dom.js';

export function settingsView(app, main) {
  const s = app.save;
  const ai = s.settings.ai;
  const endpoint = h('input', { class: 'input', value: ai.endpoint || '', placeholder: 'https://tu-servidor.example.com' });
  const status = h('span', { class: 'small muted' }, app._aiStatus || '');
  const fileInput = h('input', { type: 'file', accept: 'application/json', style: { display: 'none' }, onchange: async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!data.career || !data.profile) throw new Error('Formato no válido');
      if (!(await confirmDialog('Importar partida', 'Se sustituirá tu partida actual por la del archivo. ¿Continuar?', { ok: 'Importar', danger: true }))) return;
      data.userId = s.userId;
      app.store.replace(data); toast('Partida importada.', { kind: 'success' }); app.render();
    } catch (err) { toast('No se pudo importar: ' + err.message, { kind: 'danger' }); }
  } });
  main.append(h('div', { class: 'stack-lg', style: { maxWidth: '820px' } },
    h('div', { class: 'card stack' }, h('h3', null, 'Apariencia'), h('div', { class: 'row' }, ['dark', 'light'].map((t) => h('button', { class: 'btn' + (s.settings.theme === t ? ' primary' : ''), onclick: () => { app.store.update((x) => { x.settings.theme = t; }); app.render(); } }, icon(t === 'dark' ? 'moon' : 'sun', 16), t === 'dark' ? 'Oscuro' : 'Claro')))),
    h('div', { class: 'card stack' }, h('h3', null, 'Inteligencia artificial (opcional)'),
      h('p', { class: 'small text2' }, 'WORKLIFE funciona completo sin IA, con escenarios programados. Si despliegas el backend (carpeta server/), la IA puede enriquecer conversaciones, explicaciones y la evaluación de textos abiertos. La aplicación nunca llama directamente a un proveedor de IA: siempre a tu servidor, que protege las claves, limita el uso y valida las respuestas. Cálculos, notas, salarios, ascensos y rankings los decide siempre el código.'),
      h('label', { class: 'check' + (ai.enabled ? ' selected' : '') }, h('input', { type: 'checkbox', checked: ai.enabled, onchange: (e) => { app.store.update((x) => { x.settings.ai.enabled = e.target.checked; }); app.render(); } }), h('span', null, 'Activar funciones de IA a través del backend')),
      h('div', { class: 'field' }, h('label', null, 'URL del backend de WORKLIFE'), h('div', { class: 'row' }, endpoint, h('button', { class: 'btn', onclick: async () => { app.store.update((x) => { x.settings.ai.endpoint = endpoint.value.trim(); }); status.textContent = 'Comprobando…'; const r = await app.ai.health(); app._aiStatus = r ? `Conectado · proveedor ${r.provider || '—'} · IA ${r.ai ? 'disponible' : 'no configurada'}` : 'Sin conexión con el backend.'; app.render(); } }, 'Guardar y probar')), status)),
    onlineCard(app),
    h('div', { class: 'card stack' }, h('h3', null, 'Tu partida'), h('p', { class: 'small text2' }, 'Se guarda automáticamente en este dispositivo tras cada acción. Exporta una copia para llevarla a otro navegador o como respaldo.'),
      h('div', { class: 'row wrap' }, h('button', { class: 'btn', onclick: () => { const blob = new Blob([JSON.stringify(app.store.export(), null, 1)], { type: 'application/json' }); const a = h('a', { href: URL.createObjectURL(blob), download: `worklife-${new Date().toISOString().slice(0, 10)}.json` }); document.body.appendChild(a); a.click(); a.remove(); } }, icon('download', 16), 'Exportar partida'),
        h('button', { class: 'btn', onclick: () => fileInput.click() }, icon('upload', 16), 'Importar partida'), fileInput)),
    h('div', { class: 'card stack' }, h('h3', null, 'Sesión'), h('div', { class: 'row wrap' },
      h('button', { class: 'btn', onclick: () => { app.store.saveNow(); app.store.unload(); app.auth.logout(); location.hash = ''; app.render(); } }, icon('logout', 16), 'Cerrar sesión'),
      h('button', { class: 'btn danger', onclick: async () => { if (await confirmDialog('Eliminar cuenta', 'Se borrarán tu cuenta y tu partida de este dispositivo. Esta acción no se puede deshacer.', { ok: 'Eliminar definitivamente', danger: true })) { const id = app.auth.current().id; app.store.unload(); app.auth.deleteAccount(id); location.hash = ''; app.render(); } } }, icon('trash', 16), 'Eliminar cuenta y partida'))),
    h('div', { class: 'tiny muted' }, 'WORKLIFE · simulador educativo. Empresas y personas ficticias. Contenidos basados en normativa española vigente; los certificados son logros internos, no titulaciones oficiales.')));
}

function onlineCard(app) {
  const on = app.online;
  if (!on?.configured()) return h('div', { class: 'card stack' }, h('h3', null, 'Ranking online'), h('p', { class: 'small text2' }, 'Configura antes la URL del backend (arriba) para competir en el ranking online. El servidor reproduce cada jornada con el mismo motor de simulación y solo acepta las puntuaciones que coinciden.'));
  if (on.connected()) return h('div', { class: 'card stack' }, h('h3', null, 'Ranking online'), h('div', { class: 'row' }, h('span', { class: 'badge success' }, '● Conectado'), h('span', { class: 'small' }, on.user()?.username || ''), h('span', { class: 'grow' }), h('button', { class: 'btn sm', onclick: () => { on.logout(); app.render(); } }, 'Desconectar')), h('div', { class: 'tiny muted' }, 'Tus jornadas se envían al servidor al fichar la salida (instantánea + acciones, nunca la nota).'));
  const user = h('input', { class: 'input', placeholder: 'Usuario online' });
  const pass = h('input', { class: 'input', type: 'password', placeholder: 'Contraseña' });
  const go = async (mode) => { try { await on[mode]({ username: user.value, password: pass.value, displayName: app.save.profile.displayName }); toast('Cuenta online conectada.', { kind: 'success' }); app.render(); } catch (e) { toast(e.message, { kind: 'danger' }); } };
  return h('div', { class: 'card stack' }, h('h3', null, 'Ranking online'), h('p', { class: 'small text2' }, 'Crea o conecta una cuenta en tu backend para que tus jornadas cuenten en el ranking compartido.'), h('div', { class: 'grid g2' }, user, pass), h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => go('register') }, 'Crear cuenta online'), h('button', { class: 'btn', onclick: () => go('login') }, 'Iniciar sesión')));
}
