// Componentes de IA opcionales. Solo aparecen si la IA está activada y el backend responde.
// Nunca deciden notas ni consecuencias: explican, conversan o comentan, siempre a partir de
// la solución verificada por código que se les envía.
import { h, icon, toast } from './dom.js';

export function aiExplainButton(app, payload, label = 'Explícamelo de otra forma (IA)') {
  if (!app.ai?.enabled()) return null;
  const out = h('div');
  const btn = h('button', { class: 'btn sm ghost', onclick: async () => {
    btn.disabled = true; btn.textContent = 'Preparando explicación…';
    const r = await app.ai.explain(payload);
    btn.remove();
    if (!r?.text) { toast('La IA no está disponible ahora. Tienes la explicación programada arriba.', { kind: 'info' }); return; }
    out.replaceChildren(h('div', { class: 'callout accent small' }, icon('sparkles', 16), h('div', { class: 'email-body' }, r.text)));
  } }, icon('sparkles', 15), label);
  return h('div', { class: 'stack' }, btn, out);
}

export function aiTextFeedback(app, task, text) {
  if (!app.ai?.enabled() || task.format !== 'compose') return null;
  const out = h('div', { class: 'small muted' }, 'Solicitando comentario cualitativo…');
  app.ai.evaluateText({ kind: 'compose', to: task.exercise.to, subject: task.exercise.subject, context: task.context, rubric: task.exercise.rubric, text, deterministicScore: task.result?.score }).then((r) => {
    out.replaceChildren(r?.feedback ? h('div', { class: 'callout accent small' }, icon('sparkles', 16), h('div', null, h('strong', null, 'Comentario de redacción (IA, orientativo): '), r.feedback, r.suggestion ? h('div', { class: 'text2', style: { marginTop: '6px' } }, 'Propuesta: ', r.suggestion) : null)) : '');
  });
  return out;
}

export function aiChatBox(app, person, context) {
  if (!app.ai?.enabled()) return null;
  const log = h('div', { class: 'chat' });
  const input = h('input', { class: 'input', placeholder: `Escribe a ${person.name.split(' ')[0]}…` });
  const history = [];
  const send = async () => {
    const msg = input.value.trim(); if (!msg) return;
    input.value = '';
    log.append(h('div', { class: 'msg me' }, h('div', { class: 'bubble small me' }, msg)));
    history.push({ role: 'user', content: msg });
    const r = await app.ai.chat({ character: { name: person.name, title: person.title, personality: person.personality }, context, history: history.slice(-8) });
    const text = r?.text || 'Ahora mismo estoy liado/a, luego lo hablamos.';
    history.push({ role: 'assistant', content: text });
    log.append(h('div', { class: 'msg' }, h('div', { class: 'bubble small' }, text)));
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') send(); });
  return h('div', { class: 'stack' }, h('div', { class: 'tiny muted' }, icon('sparkles', 12), ' Conversación libre con IA (no afecta a tu evaluación)'), log, h('div', { class: 'row' }, input, h('button', { class: 'btn', onclick: send }, icon('send', 15))));
}
