// Acceso (registro / inicio de sesión) e incorporación: perfil, profesión y empresa inicial.
import { h, icon, clear, toast } from '../dom.js';
import { PROFESSIONS, getProfession } from '../../data/professions.js';
import { COMPANIES, companyCast } from '../../data/companies.js';
import { hire } from '../../progression/career.js';
import { eur0 } from '../../core/util.js';

export function authView(app) {
  let mode = app.auth.accounts().length ? 'login' : 'register';
  const draw = () => {
    const err = h('div', { class: 'small', style: { color: 'var(--danger)', minHeight: '18px' }, role: 'alert' });
    const user = h('input', { class: 'input', id: 'au-user', autocomplete: 'username', placeholder: 'p. ej. laura.garcia', required: true });
    const pass = h('input', { class: 'input', id: 'au-pass', type: 'password', autocomplete: mode === 'login' ? 'current-password' : 'new-password', placeholder: 'Mínimo 6 caracteres', required: true });
    const name = h('input', { class: 'input', id: 'au-name', autocomplete: 'name', placeholder: 'Nombre y apellidos', required: true });
    const submit = async (e) => {
      e.preventDefault(); err.textContent = '';
      try {
        const acc = mode === 'login' ? await app.auth.login({ username: user.value, password: pass.value }) : await app.auth.register({ username: user.value, password: pass.value, displayName: name.value.trim() || user.value });
        if (!app.store.load(acc.id)) app.store.init(acc.id, { displayName: acc.displayName });
        app.render();
      } catch (ex) { err.textContent = ex.message; }
    };
    const pillar = (ic, t, d) => h('div', { class: 'pillar' }, h('span', { style: { color: '#8b97ff' } }, icon(ic, 22)), h('div', null, h('strong', null, t), h('div', { style: { opacity: 0.75, fontSize: '13px' } }, d)));
    clear(app.root).appendChild(h('div', { class: 'auth' },
      h('section', { class: 'auth-art', style: { padding: '48px', display: 'flex', flexDirection: 'column', gap: '28px', justifyContent: 'center' } },
        h('div', { class: 'brand', style: { padding: 0 } }, h('div', { class: 'brand-mark' }, h('img', { src: 'img/logo-64.png', alt: '' })), h('div', null, 'WORKLIFE', h('small', { style: { color: '#9aa3b5' } }, 'Real Life Job Simulator'))),
        h('h1', null, 'Tu vida profesional empieza el lunes a las 9:00.'),
        h('p', { style: { opacity: 0.8, maxWidth: '34em', fontSize: '15px' } }, 'Ficha, abre el correo, prioriza, registra asientos, concilia el banco, atiende a clientes y a tu jefa. Equivócate, aprende y asciende. Un simulador laboral realista y educativo basado en la normativa española.'),
        h('div', { class: 'pillars' }, pillar('office', 'Simular', 'Jornadas con correos, tareas, reuniones, incidencias y consecuencias reales.'), pillar('brain', 'Enseñar', 'Cada error se corrige en la propia oficina, con explicación y repaso programado.'), pillar('trending', 'Evolucionar', 'Ascensos con prueba, cambio de empresa, reputación y certificados internos.'))),
      h('section', { class: 'auth-form' }, h('form', { class: 'box stack', onsubmit: submit },
        h('h2', null, mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta'),
        h('p', { class: 'text2 small' }, mode === 'login' ? 'Continúa tu carrera donde la dejaste.' : 'Tu partida se guarda automáticamente en este dispositivo. Puedes exportarla en Ajustes.'),
        mode === 'register' ? h('div', { class: 'field' }, h('label', { for: 'au-name' }, 'Nombre profesional'), name) : null,
        h('div', { class: 'field' }, h('label', { for: 'au-user' }, 'Usuario'), user),
        h('div', { class: 'field' }, h('label', { for: 'au-pass' }, 'Contraseña'), pass),
        err,
        h('button', { class: 'btn primary lg block', type: 'submit' }, mode === 'login' ? 'Entrar' : 'Crear cuenta y empezar'),
        h('div', { class: 'small text2', style: { textAlign: 'center' } }, mode === 'login' ? '¿Primera vez? ' : '¿Ya tienes cuenta? ',
          h('a', { href: '#', onclick: (e) => { e.preventDefault(); mode = mode === 'login' ? 'register' : 'login'; draw(); } }, mode === 'login' ? 'Crea una cuenta' : 'Inicia sesión')),
        app.auth.accounts().length && mode === 'login' ? h('div', { class: 'tiny muted', style: { textAlign: 'center' } }, 'Cuentas en este dispositivo: ' + app.auth.accounts().map((a) => a.username).join(', ')) : null))));
    setTimeout(() => (mode === 'register' ? name : user).focus(), 20);
  };
  draw();
}

export function onboardingView(app) {
  const s = app.save;
  let step = 0;
  const data = { displayName: s.profile.displayName, city: s.profile.city || 'Valencia', studies: s.profile.studies || '', bio: s.profile.bio || '', avatarHue: s.profile.avatarHue ?? 210, professionId: null };
  const wrap = (body, foot) => clear(app.root).appendChild(h('div', { style: { maxWidth: '980px', margin: '0 auto', padding: '32px 18px 60px' } },
    h('div', { class: 'row between', style: { marginBottom: '22px' } }, h('div', { class: 'brand', style: { padding: 0 } }, h('div', { class: 'brand-mark' }, h('img', { src: 'img/logo-64.png', alt: '' })), h('div', null, 'WORKLIFE', h('small', null, 'Incorporación'))),
      h('div', { class: 'row small muted' }, ['Perfil', 'Profesión', 'Empresa'].map((t, i) => h('span', { class: 'badge ' + (i === step ? 'accent' : i < step ? 'success' : '') }, `${i + 1}. ${t}`)))),
    h('div', { class: 'card pad-lg fade-in stack-lg' }, body, h('div', { class: 'row between' }, foot))));
  const steps = [
    () => { const prev = h('div', { class: 'avatar lg', style: { background: `linear-gradient(135deg, hsl(${data.avatarHue} 62% 52%), hsl(${(data.avatarHue + 35) % 360} 58% 42%))` } }, (data.displayName || '?').split(' ').slice(0, 2).map((w) => w[0]).join(''));
      return wrap(h('div', { class: 'stack' }, h('div', { class: 'row' }, prev, h('h1', null, 'Tu perfil profesional')), h('p', { class: 'text2' }, 'Así te verán tus compañeros, tu jefa y los responsables de selección.'),
      h('div', { class: 'grid g2' },
        h('div', { class: 'field' }, h('label', null, 'Nombre y apellidos'), h('input', { class: 'input', value: data.displayName, oninput: (e) => { data.displayName = e.target.value; } })),
        h('div', { class: 'field' }, h('label', null, 'Ciudad'), h('input', { class: 'input', value: data.city, oninput: (e) => { data.city = e.target.value; } })),
        h('div', { class: 'field' }, h('label', null, 'Formación'), h('select', { class: 'select', onchange: (e) => { data.studies = e.target.value; } }, ['', 'Ciclo Formativo de Grado Medio', 'Ciclo Formativo de Grado Superior', 'Grado universitario', 'Máster', 'Otra formación / autodidacta'].map((o) => h('option', { value: o, selected: data.studies === o }, o || '— Selecciona —')))),
        h('div', { class: 'field' }, h('label', null, 'Color de avatar'), h('input', { type: 'range', min: 0, max: 359, value: data.avatarHue, oninput: (e) => { data.avatarHue = Number(e.target.value); prev.style.background = `linear-gradient(135deg, hsl(${data.avatarHue} 62% 52%), hsl(${(data.avatarHue + 35) % 360} 58% 42%))`; } }))),
      h('div', { class: 'field' }, h('label', null, 'Presentación breve (opcional)'), h('textarea', { class: 'input', style: { minHeight: '80px' }, oninput: (e) => { data.bio = e.target.value; } }, data.bio))),
      [h('span'), h('button', { class: 'btn primary lg', onclick: () => { if (!data.displayName.trim()) return toast('Indica tu nombre.', { kind: 'warning' }); step = 1; steps[1](); } }, 'Continuar', icon('arrowRight', 18))]); },
    () => wrap(h('div', { class: 'stack' }, h('h1', null, 'Elige tu profesión'), h('p', { class: 'text2' }, 'Contabilidad y Administración están desarrolladas en profundidad. El resto de categorías tienen ya su escala profesional definida y se irán incorporando.'),
      h('div', { class: 'prof-grid' }, PROFESSIONS.map((p) => h('button', { class: 'prof' + (data.professionId === p.id ? ' selected' : ''), disabled: !p.available, 'aria-pressed': data.professionId === p.id ? 'true' : 'false', onclick: () => { data.professionId = p.id; steps[1](); } },
        h('div', { class: 'row' }, h('div', { class: 'ic' }, icon(p.icon, 20)), h('span', { class: 'grow' }), p.available ? h('span', { class: 'badge success' }, 'Disponible') : h('span', { class: 'badge' }, 'Próximamente')),
        h('strong', null, p.name), h('span', { class: 'small text2' }, p.summary),
        h('span', { class: 'tiny muted' }, `${p.tracks[0].levels[0].title} → ${p.tracks[0].levels[p.tracks[0].levels.length - 1].title}`))))),
      [h('button', { class: 'btn ghost', onclick: () => { step = 0; steps[0](); } }, icon('arrowLeft', 18), 'Atrás'), h('button', { class: 'btn primary lg', disabled: !data.professionId, onclick: () => { step = 2; steps[2](); } }, 'Continuar', icon('arrowRight', 18))]),
    () => {
      const prof = getProfession(data.professionId);
      const comp = COMPANIES.find((c) => c.initial);
      const cast = companyCast(comp);
      const lvl = prof.tracks[0].levels[0];
      return wrap(h('div', { class: 'stack' }, h('h1', null, 'Tu primer contrato'), h('p', { class: 'text2' }, 'Tras el proceso de selección, una empresa ha apostado por ti. Empiezas desde abajo: los ascensos se ganan con jornadas de calidad y una prueba.'),
        h('div', { class: 'card flat hero' },
          h('div', { class: 'row top wrap' }, h('div', { class: 'grow' }, h('h2', null, comp.name), h('div', { class: 'text2 small' }, `${comp.sector} · ${comp.city} · ${comp.size}`)), h('span', { class: 'badge accent' }, 'Oferta aceptada')),
          h('div', { class: 'facts', style: { marginTop: '16px' } },
            [['Puesto', lvl.title], ['Departamento', prof.department], ['Responsable', cast.boss.name], ['Mentor', cast.mentor.name], ['Salario bruto anual', eur0(Math.round(lvl.salary * comp.salaryMult / 50) * 50)], ['Jornada', '09:00 – 17:00']].map(([k, v]) => h('div', { class: 'fact' }, h('div', { class: 'k' }, k), h('div', { class: 'v' }, v)))),
          h('p', { class: 'small text2', style: { marginTop: '14px' } }, comp.culture),
          h('div', { class: 'chips' }, comp.benefits.map((b) => h('span', { class: 'badge' }, b)))),
        h('div', { class: 'callout accent' }, icon('info', 18), h('div', { class: 'small' }, h('strong', null, 'Cómo funciona: '), 'el reloj de la oficina avanza con lo que haces (leer correos, completar tareas, reuniones). Hay más trabajo que tiempo: prioriza lo urgente y lo importante. Los errores se corrigen en la propia oficina y vuelven como repaso hasta que los domines.'))),
      [h('button', { class: 'btn ghost', onclick: () => { step = 1; steps[1](); } }, icon('arrowLeft', 18), 'Atrás'), h('button', { class: 'btn primary lg', onclick: () => {
        app.store.update((x) => { Object.assign(x.profile, { displayName: data.displayName.trim(), city: data.city, studies: data.studies, bio: data.bio, avatarHue: data.avatarHue }); hire(x, { companyId: comp.id, professionId: prof.id, levelIndex: 0 }); x.onboarded = true; });
        location.hash = '#/oficina'; app.render(); toast(`Bienvenida/o a ${comp.short}. Tu primera jornada te espera.`, { kind: 'success', iconName: 'briefcase' });
      } }, 'Firmar contrato', icon('check', 18))]);
    },
  ];
  steps[0]();
}
