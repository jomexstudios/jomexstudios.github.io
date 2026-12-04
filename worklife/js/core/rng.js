// Generador pseudoaleatorio con semilla (mulberry32). Imprescindible para que el servidor
// pueda regenerar exactamente la misma jornada y reevaluarla.
export function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function createRng(seed) {
  let a = (typeof seed === 'string' ? hashString(seed) : seed >>> 0) || 1;
  const next = () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rng = {
    next,
    int: (min, max) => Math.floor(next() * (max - min + 1)) + min,
    float: (min, max) => next() * (max - min) + min,
    money: (min, max, step = 1) => Math.round(rng.float(min, max) / step) * step,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
    shuffle: (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
    sample: (arr, n) => rng.shuffle(arr).slice(0, n),
    weighted: (items, weightFn) => {
      const total = items.reduce((s, it) => s + Math.max(0, weightFn(it)), 0);
      if (total <= 0) return items[0];
      let r = next() * total;
      for (const it of items) { r -= Math.max(0, weightFn(it)); if (r <= 0) return it; }
      return items[items.length - 1];
    },
    fork: (label) => createRng(hashString(String(a) + ':' + label)),
  };
  return rng;
}
