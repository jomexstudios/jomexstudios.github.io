// Utilidades puras (sin DOM): formato, redondeo, fechas virtuales.
export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
export const sum = (arr, fn = (x) => x) => arr.reduce((s, x) => s + (Number(fn(x)) || 0), 0);
export const avg = (arr, fn = (x) => x) => (arr.length ? sum(arr, fn) / arr.length : 0);
export const uid = (p = 'id') => p + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

const eurFmt = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const eur0Fmt = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const numFmt = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const eur = (n) => eurFmt.format(Number(n) || 0);
export const eur0 = (n) => eur0Fmt.format(Number(n) || 0);
export const num = (n) => numFmt.format(Number(n) || 0);

// Interpreta números escritos al estilo español o inglés: "1.234,56", "1234.56", "1 234,5", "12,5 %".
export function parseAmount(v) {
  if (typeof v === 'number') return v;
  if (v == null) return NaN;
  let s = String(v).trim().replace(/[€%\s]/g, '').replace(/ /g, '');
  if (!s) return NaN;
  const hasComma = s.includes(','), hasDot = s.includes('.');
  if (hasComma && hasDot) {
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(/,/g, '');
  } else if (hasComma) {
    s = s.replace(',', '.');
  } else if (hasDot) {
    const parts = s.split('.');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3 && parts[0].length <= 3 && !/^0/.test(parts[0]))) s = s.replace(/\./g, '');
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

// Reloj virtual: minutos desde las 00:00.
export const clockStr = (min) => { const h = Math.floor(min / 60), m = Math.round(min % 60); return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); };

// Calendario virtual: cada jornada es un día laborable a partir del lunes 5 de enero de 2026.
const BASE = Date.UTC(2026, 0, 5);
export function workdayDate(n) {
  // n empieza en 1. Salta fines de semana.
  let d = new Date(BASE), count = 1;
  while (count < n) { d = new Date(d.getTime() + 86400000); const wd = d.getUTCDay(); if (wd !== 0 && wd !== 6) count++; }
  return d;
}
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const monthName = (i) => MONTHS[i];
export function dateLong(d) { return `${DAYS[d.getUTCDay()]}, ${d.getUTCDate()} de ${MONTHS[d.getUTCMonth()]} de ${d.getUTCFullYear()}`; }
export function dateShort(d) { return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`; }
export function addDays(d, n) { return new Date(d.getTime() + n * 86400000); }

// Plantillas de texto: "Hola {boss.first}" con un diccionario de contexto.
export function fill(text, ctx) {
  if (text == null) return '';
  return String(text).replace(/\{([\w.]+)\}/g, (m, key) => {
    const v = key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), ctx);
    if (v == null) return m; return typeof v === 'object' && v.name ? v.name : String(v);
  });
}

export const deepClone = (o) => (o == null ? o : JSON.parse(JSON.stringify(o)));
export const normalizeText = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export function seniorityStr(days) {
  if (days <= 0) return 'Primer día';
  if (days < 20) return `${days} ${days === 1 ? 'jornada' : 'jornadas'}`;
  const months = Math.floor(days / 20);
  return `${months} ${months === 1 ? 'mes' : 'meses'} (${days} jornadas)`;
}
