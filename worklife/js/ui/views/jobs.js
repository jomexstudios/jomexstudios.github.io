// EMPLEOS: portal de empleo con ofertas según experiencia y reputación, empresas, entrevistas y contratación.
import { h, icon, modal, toast, confirmDialog } from '../dom.js';
import { listOffers, interviewFor, evaluateInterview, acceptOffer } from '../../market/jobs.js';
import { COMPANIES, getCompany } from '../../data/companies.js';
import { resign } from '../../progression/career.js';
import { payAccruedOnExit } from '../../progression/economy.js';
import { eur0 } from '../../core/util.js';

export function jobsView(app, main) {
  const s = app.save;
  const offers = listOffers(s);
  const tab = app._jobsTab || 'ofertas';
  const employed = s.career.status === 'employed';
  const current = getCompany(s.career.companyId);
  main.append(h('div', { class: 'stack-lg' },
    h('div', { class: 'card hero stack' }, h('div', { class: 'row wrap' }, h('div', { class: 'grow' }, h('h2', null, employed ? `Trabajas en ${current.short}` : 'Buscando empleo'), h('div', { class: 'small text2' }, `Reputación profesional ${Math.round(s.career.reputation)} · ${s.stats.days.filter((d) => d.mode === 'career').length} jornadas de experiencia${s.career.dismissals ? ` · ${s.career.dismissals} despido(s) en tu historial` : ''}`)),
      employed ? h('button', { class: 'btn danger', disabled: !!s.workday, title: s.workday ? 'No puedes dimitir en mitad de una jornada' : '', onclick: async () => { if (await confirmDialog('Dejar la empresa', `Vas a presentar tu baja voluntaria en ${current.short}. Cobrarás lo devengado y tendrás que buscar un nuevo empleo.`, { ok: 'Presentar la baja', danger: true })) { app.store.update((x) => { payAccruedOnExit(x, x.career.totalDays, 'baja voluntaria'); resign(x); }); toast('Has dejado la empresa.', { kind: 'info' }); app.render(); } } }, 'Presentar baja voluntaria') : null),
      h('div', { class: 'small muted' }, 'Las ofertas cambian cada semana. Las mejores empresas exigen nivel y reputación; tras una entrevista fallida no puedes volver a presentarte a la misma empresa durante unos días.')),
    h('div', { class: 'pill-tabs' }, [['ofertas', `Ofertas (${offers.length})`], ['empresas', 'Empresas']].map(([id, l]) => h('button', { 'aria-selected': tab === id ? 'true' : 'false', onclick: () => { app._jobsTab = id; app.render(); } }, l))),
    tab === 'ofertas' ? (offers.length ? h('div', { class: 'grid g2' }, offers.map((o) => offerCard(app, o))) : h('div', { class: 'card empty' }, 'No hay ofertas disponibles para tu perfil esta semana. Mejora tu reputación con jornadas de calidad.'))
      : h('div', { class: 'grid g2' }, COMPANIES.map((c) => companyCard(c, s)))));
}

function offerCard(app, o) {
  const s = app.save;
  const c = o.company;
  const better = o.salary > (s.career.salary || 0);
  return h('div', { class: 'card stack' },
    h('div', { class: 'row top' }, h('div', { class: 'grow' }, h('h3', null, o.title), h('div', { class: 'small text2' }, `${c.short} · ${c.city} · ${o.professionName}`)), h('div', { style: { textAlign: 'right' } }, h('div', { style: { fontWeight: 700 } }, eur0(o.salary)), h('div', { class: 'tiny muted' }, 'bruto anual'))),
    h('div', { class: 'small text2' }, c.culture),
    h('div', { class: 'chips' }, h('span', { class: 'badge' }, c.sector), h('span', { class: 'badge' }, c.size), h('span', { class: 'badge' }, `Exigencia ${'●'.repeat(c.difficulty)}${'○'.repeat(5 - c.difficulty)}`), better ? h('span', { class: 'badge success' }, 'Mejora salarial') : null),
    h('ul', { class: 'tiny muted', style: { margin: 0, paddingLeft: '16px' } }, o.requirements.map((r) => h('li', null, r))),
    o.eligible ? h('button', { class: 'btn primary', disabled: !!s.workday, onclick: () => interview(app, o) }, icon('handshake', 16), s.workday ? 'Termina tu jornada para presentarte' : 'Inscribirme y hacer la entrevista') : h('div', { class: 'callout warning small' }, icon('lock', 16), o.blockedReason));
}

function companyCard(c, s) {
  return h('div', { class: 'card stack' }, h('div', { class: 'row' }, h('div', { class: 'grow' }, h('h3', null, c.name), h('div', { class: 'small text2' }, `${c.sector} · ${c.city}`)), s.career.companyId === c.id ? h('span', { class: 'badge accent' }, 'Tu empresa') : null),
    h('div', { class: 'small' }, c.culture),
    h('div', { class: 'grid g3 small' }, [['Tamaño', c.size], ['Reputación', c.reputation], ['Promoción', c.promotion], ['Salarios', c.salaryMult >= 1.1 ? 'Altos' : c.salaryMult >= 1 ? 'Medios' : 'Ajustados'], ['Exigencia', `${c.difficulty}/5`], ['Requisitos', c.minLevel ? `Nivel ≥ ${c.minLevel + 1}${c.minReputation ? ` · rep. ≥ ${c.minReputation}` : ''}` : 'Abierta a perfiles junior']].map(([k, v]) => h('div', { class: 'fact' }, h('div', { class: 'k' }, k), h('div', { class: 'v' }, v)))),
    h('div', { class: 'chips' }, c.benefits.map((b) => h('span', { class: 'badge' }, b))));
}

function interview(app, offer) {
  const qs = interviewFor(app.save, offer);
  const answers = [];
  let i = 0;
  const m = modal({ title: `Entrevista · ${offer.company.short}`, subtitle: `${offer.title} · responsable de selección`, wide: false, body: h('div', { id: 'iv-body' }) });
  const body = m.el.querySelector('#iv-body');
  const step = () => {
    if (i >= qs.length) return finish();
    const q = qs[i];
    body.replaceChildren(h('div', { class: 'stack' }, h('div', { class: 'row' }, h('span', { class: 'badge accent' }, `Pregunta ${i + 1} de ${qs.length}`), h('div', { class: 'progress grow' }, h('span', { style: { width: (i / qs.length) * 100 + '%' } }))),
      h('div', { class: 'bubble' }, q.q),
      h('div', { class: 'col', style: { gap: '8px' } }, q.options.map((o, k) => h('button', { class: 'check', style: { textAlign: 'left', background: 'none' }, onclick: () => { answers[i] = k; i++; step(); } }, o.text)))));
  };
  const finish = () => {
    let res;
    app.store.update((s) => { res = evaluateInterview(s, offer, qs, answers); });
    body.replaceChildren(h('div', { class: 'stack' },
      h('div', { class: 'callout ' + (res.passed ? 'success' : 'warning') }, icon(res.passed ? 'check' : 'alert', 20), h('div', null, h('strong', null, res.passed ? '¡Te ofrecen el puesto!' : 'No has superado el proceso'), h('div', { class: 'small' }, `Valoración ${res.score} (mínimo ${res.threshold}).`))),
      h('h4', { class: 'muted' }, 'Feedback de la entrevista'),
      res.feedback.map((f) => h('div', { class: 'error-line small' }, h('span', { style: { color: f.score >= 0.8 ? 'var(--success)' : 'var(--warning)' } }, icon(f.score >= 0.8 ? 'check' : 'alert', 15)), h('div', null, h('div', null, f.q), f.score < 0.8 ? h('div', { class: 'text2' }, 'Mejor respuesta: ', f.best) : null))),
      res.passed ? h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => { app.store.update((s) => { if (s.career.status === 'employed') payAccruedOnExit(s, s.career.totalDays, 'cambio de empresa'); acceptOffer(s, offer); }); m.close(); toast(`Nuevo empleo: ${offer.title} en ${offer.company.short}.`, { kind: 'success', title: 'Contrato firmado', iconName: 'briefcase' }); app.navigate('oficina'); } }, icon('check', 16), 'Aceptar la oferta'), h('button', { class: 'btn ghost', onclick: () => m.close() }, 'Rechazar')) : h('button', { class: 'btn', onclick: () => { m.close(); app.render(); } }, 'Cerrar')));
  };
  step();
}
