// Control de costes de IA: presupuesto diario de solicitudes y tokens por usuario (o IP si no hay
// sesión, con un límite menor), y caché LRU para contenido no personalizado.
export function createLimiter({ requests = 60, tokens = 60000, anonFactor = 0.25 } = {}) {
  const usage = new Map();
  const day = () => new Date().toISOString().slice(0, 10);
  const slot = (key) => { const k = day() + ':' + key; if (!usage.has(k)) usage.set(k, { requests: 0, tokens: 0 }); if (usage.size > 5000) usage.delete(usage.keys().next().value); return usage.get(k); };
  return {
    check(key, anonymous) {
      const s = slot(key);
      const f = anonymous ? anonFactor : 1;
      if (s.requests >= requests * f) return 'Has alcanzado el límite diario de interacciones con IA. El contenido programado sigue disponible.';
      if (s.tokens >= tokens * f) return 'Has alcanzado el presupuesto diario de IA.';
      return null;
    },
    record(key, usageTokens) { const s = slot(key); s.requests++; s.tokens += (usageTokens?.input || 0) + (usageTokens?.output || 0); },
    status(key) { return { ...slot(key), limits: { requests, tokens } }; },
  };
}

export function createCache(max = 500, ttlMs = 24 * 3600 * 1000) {
  const map = new Map();
  return {
    get(k) { const v = map.get(k); if (!v) return null; if (Date.now() - v.at > ttlMs) { map.delete(k); return null; } map.delete(k); map.set(k, v); return v.value; },
    set(k, value) { map.set(k, { value, at: Date.now() }); if (map.size > max) map.delete(map.keys().next().value); },
  };
}
