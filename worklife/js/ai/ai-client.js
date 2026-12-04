// Cliente de IA. NUNCA llama a un proveedor directamente: solo al backend propio (server/),
// que protege las claves, aplica límites y valida. Si la IA está desactivada o falla, la app
// sigue funcionando con contenido programado (las funciones devuelven null).
export function createAI(getSettings, getToken) {
  async function call(path, body) {
    const s = getSettings();
    if (!s?.enabled || !s.endpoint) return null;
    try {
      const r = await fetch(s.endpoint.replace(/\/$/, '') + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(getToken() ? { authorization: 'Bearer ' + getToken() } : {}) }, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) });
      if (!r.ok) return null;
      return await r.json();
    } catch { return null; }
  }
  return {
    enabled: () => !!(getSettings()?.enabled && getSettings()?.endpoint),
    // Conversación natural con un personaje (memoria resumida incluida por el cliente; el backend la recorta).
    chat: (payload) => call('/api/ai/chat', payload),
    // Evaluación de respuestas abiertas: el backend combina la opinión de la IA con la rúbrica determinista.
    evaluateText: (payload) => call('/api/ai/evaluate', payload),
    // Explicación personalizada de un error (siempre a partir de la solución verificada por código).
    explain: (payload) => call('/api/ai/explain', payload),
    health: async () => { const s = getSettings(); if (!s?.endpoint) return null; try { const r = await fetch(s.endpoint.replace(/\/$/, '') + '/api/health', { signal: AbortSignal.timeout(5000) }); return r.ok ? r.json() : null; } catch { return null; } },
  };
}
