// Registro y reproducción de jornadas. Toda acción de la jornada pasa por perform(), que la anota
// (tipo, argumentos, instante). El servidor reproduce la jornada desde la instantánea previa al
// fichaje con el mismo motor y compara la evaluación: así el ranking no depende de la nota que
// envía el cliente.
import * as A from './actions.js';
import { clockIn, clockOut } from './lifecycle.js';
import { deepClone } from '../core/util.js';

export const ACTIONS = {
  openEmail: A.openEmail, toggleEmailFlag: A.toggleEmailFlag, replyEmail: A.replyEmail, startTask: A.startTask, requestHelp: A.requestHelp,
  submitTask: A.submitTask, retryTask: A.retryTask, ackCorrection: A.ackCorrection, resolveIncident: A.resolveIncident,
  attendMeeting: A.attendMeeting, chatChoose: A.chatChoose, routineWork: A.routineWork,
};

export function perform(save, type, ...args) {
  const fn = ACTIONS[type];
  if (!fn) throw new Error('Acción desconocida: ' + type);
  const wd = save.workday;
  const at = Date.now();
  const out = fn(save, ...args);
  if (wd && wd.status === 'active') (wd.actions || (wd.actions = [])).push({ type, args: deepClone(args), at });
  return out;
}

// Instantánea mínima de la partida antes de fichar (lo que necesita el generador de jornadas).
export function snapshotForReplay(save) {
  const s = deepClone({ ...save, workday: null });
  s.stats.days = s.stats.days.slice(-12);
  s.economy.ledger = [];
  s.practice.history = [];
  return s;
}

export function startDay(save) {
  const pre = snapshotForReplay(save);
  const at = Date.now();
  const wd = clockIn(save);
  wd.replay = { pre, at };
  wd.actions = [];
  return wd;
}

// Paquete que se envía al servidor al terminar la jornada (antes de clockOut).
export function dayLog(save) {
  const wd = save.workday;
  if (!wd?.replay) return null;
  return { pre: wd.replay.pre, clockInAt: wd.replay.at, clockOutAt: Date.now(), actions: wd.actions || [] };
}

// Reproduce la jornada de forma determinista y devuelve el informe calculado por el motor.
export function replayDay(log) {
  const save = deepClone(log.pre);
  const realNow = Date.now;
  try {
    Date.now = () => log.clockInAt;
    clockIn(save);
    for (const a of log.actions) {
      if (!ACTIONS[a.type]) throw new Error('Acción no permitida: ' + a.type);
      Date.now = () => a.at;
      ACTIONS[a.type](save, ...(a.args || []));
    }
    Date.now = () => log.clockOutAt || log.actions.at(-1)?.at || log.clockInAt;
    return clockOut(save);
  } finally { Date.now = realNow; }
}

// Comprobaciones de plausibilidad (tiempos reales imposibles, orden temporal, volumen).
export function plausibility(log) {
  const issues = [];
  let prev = log.clockInAt;
  for (const a of log.actions) { if (a.at < prev) issues.push('Acciones fuera de orden temporal.'); prev = a.at; }
  const submits = log.actions.filter((a) => a.type === 'submitTask');
  const realMinutes = ((log.clockOutAt || prev) - log.clockInAt) / 60000;
  if (submits.length >= 4 && realMinutes < submits.length * 0.25) issues.push('Ritmo de entrega humanamente imposible.');
  if (log.actions.length > 800) issues.push('Volumen de acciones anómalo.');
  return [...new Set(issues)];
}
