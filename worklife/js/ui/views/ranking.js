// RANKING: seis clasificaciones basadas en calidad, logros y certificados internos.
import { h, icon, avatar } from '../dom.js';
import { BOARDS, buildBoard, playerEntry, simulatedEntries, seasonId, seasonName } from '../../rankings/rankings.js';
import { ACHIEVEMENTS, certificates } from '../../progression/achievements.js';
import { getProfession } from '../../data/professions.js';

export function rankingView(app, main, params) {
  const s = app.save;
  const tab = params[0] || 'clasificacion';
  const boardId = app._board || 'global';
  const me = playerEntry(s, { name: s.profile.displayName });
  const remote = app._remoteBoards?.[boardId];
  if (app.online?.configured() && !app._remoteBoards?.[boardId] && !app._loadingBoard) {
    app._loadingBoard = true;
    app.online.board(boardId).then((r) => { app._loadingBoard = false; if (r?.entries) { app._remoteBoards = { ...(app._remoteBoards || {}), [boardId]: r.entries }; if (app.route.name === 'ranking') app.render(); } });
  }
  const others = remote ? remote.filter((e) => e.name !== s.profile.displayName || !app.online.connected()).map((e) => ({ ...e, simulated: false })) : simulatedEntries();
  const board = buildBoard(boardId, me, others);
  const b = BOARDS.find((x) => x.id === boardId);
  const mine = board.find((e) => e.me);
  const certs = certificates(s);
  main.append(h('div', { class: 'stack-lg' },
    h('div', { class: 'pill-tabs' }, [['clasificacion', 'Clasificaciones'], ['logros', `Logros (${Object.keys(s.achievements).length}/${ACHIEVEMENTS.length})`], ['certificados', `Certificados (${certs.length})`]].map(([id, l]) => h('button', { 'aria-selected': tab === id ? 'true' : 'false', onclick: () => app.navigate('ranking/' + id) }, l))),
    tab === 'clasificacion' ? h('div', { class: 'grid g-side' },
      h('div', { class: 'card', style: { padding: 0 } },
        h('div', { class: 'pane-head', style: { flexWrap: 'wrap' } }, h('div', { class: 'pill-tabs' }, BOARDS.map((x) => h('button', { 'aria-selected': boardId === x.id ? 'true' : 'false', onclick: () => { app._board = x.id; app.render(); } }, x.name)))),
        h('div', { class: 'small text2', style: { padding: '10px 14px' } }, b.desc, b.id === 'temporada' ? ` ${seasonName(seasonId())}.` : ''),
        board.slice(0, 25).map((e) => rankRow(e, b)), mine.rank > 25 ? [h('div', { class: 'tiny muted', style: { textAlign: 'center', padding: '6px' } }, '···'), rankRow(mine, b)] : null),
      h('div', { class: 'stack' },
        h('div', { class: 'card stack' }, h('div', { class: 'small muted' }, 'Tu posición'), h('div', { class: 'row' }, h('span', { style: { fontSize: '34px', fontWeight: 800 } }, `#${mine.rank}`), h('span', { class: 'muted' }, `de ${board.length}`)), h('div', { class: 'small text2' }, `${b.name}: ${fmt(mine.value, b)}`), me.days < 5 ? h('div', { class: 'tiny muted' }, `Factor de confianza: tu índice alcanza su valor completo a partir de 5 jornadas (llevas ${me.days}).`) : null),
        h('div', { class: 'callout small' }, icon('shield', 18), h('div', null, h('strong', null, 'Ranking justo. '), 'El índice premia la calidad ponderada por dificultad en tus últimas jornadas, no las horas jugadas. Con el backend activado, el servidor reevalúa cada jornada con el mismo motor para evitar manipulaciones.')),
        remote ? h('div', { class: 'callout success small' }, icon('shield', 18), h('div', null, 'Ranking online: solo incluye jornadas validadas por el servidor.')) : h('div', { class: 'callout small' }, icon('info', 18), h('div', null, 'Mientras no haya conexión a un servidor de rankings, compites contra profesionales simulados (marcados como tales).'))))
    : tab === 'logros' ? h('div', { class: 'grid g3' }, ACHIEVEMENTS.map((a) => { const got = s.achievements[a.id]; return h('div', { class: 'ach' + (got ? '' : ' locked') }, h('div', { class: 'ic ' + a.tier }, icon(a.icon, 20)), h('div', { class: 'grow' }, h('div', { style: { fontWeight: 650 } }, a.name), h('div', { class: 'tiny muted' }, a.desc), got ? h('div', { class: 'tiny', style: { color: 'var(--success)' } }, `Conseguido en la jornada ${got.day}`) : null), h('span', { class: 'badge' }, a.tier)); }))
    : h('div', { class: 'stack' }, h('div', { class: 'callout' }, icon('info', 18), h('div', { class: 'small' }, h('strong', null, 'Certificados internos de WORKLIFE. '), 'Acreditan tu dominio demostrado dentro del simulador (nivel y número de casos resueltos). No son titulaciones oficiales ni tienen validez académica o profesional.')),
      certs.length ? h('div', { class: 'grid g3' }, certs.map((c) => h('div', { class: 'cert ' + c.tier.id }, h('div', { class: 'seal' }, c.tier.name.toUpperCase()), h('div', { class: 'tiny' }, 'WORKLIFE · CERTIFICADO INTERNO'), h('div', { style: { fontWeight: 800, fontSize: '17px', marginTop: '8px' } }, c.name), h('div', { class: 'small' }, `Nivel ${c.tier.name}`), h('div', { class: 'tiny', style: { marginTop: 'auto' } }, `${s.profile.displayName} · dominio ${Math.round(c.level)} · ${c.attempts} casos`)))) : h('div', { class: 'card empty' }, 'Aún no tienes certificados. Se obtienen al demostrar dominio sostenido en una habilidad (mínimo 3 casos y nivel ≥ 40 para bronce).'))));
}

const fmt = (v, b) => (b.key === 'xp' ? `${Math.round(v)} XP` : Math.round(v * 10) / 10);
function rankRow(e, b) {
  return h('div', { class: 'rank-row' + (e.me ? ' me' : '') }, h('span', { class: 'pos' + (e.rank <= 3 ? ' top' : '') }, e.rank <= 3 ? icon('award', 18) : e.rank),
    h('div', { class: 'row' }, avatar({ name: e.name, hue: (e.name.charCodeAt(0) * 37) % 360 }, 'sm'), h('div', { class: 'grow' }, h('div', { class: 'small', style: { fontWeight: 620 } }, e.name, e.me ? ' (tú)' : '', e.simulated ? h('span', { class: 'badge', style: { marginLeft: '6px' } }, 'simulado') : null), h('div', { class: 'tiny muted' }, `${getProfession(e.professionId)?.name || '—'} · nivel ${e.level + 1} · ${e.days} jornadas`))),
    h('strong', { class: 'num' }, fmt(e.value, b)));
}
