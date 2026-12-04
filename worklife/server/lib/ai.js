// Pasarela de IA: construye instrucciones con las reglas del simulador, recorta el contexto (memoria
// resumida), elige el nivel de modelo por complejidad, valida la respuesta y registra el uso.
// La IA NUNCA calcula notas, salarios, XP ni consecuencias: solo explica, conversa y comenta.
import crypto from 'node:crypto';

const clip = (s, n) => String(s ?? '').slice(0, n);
const RULES = `Reglas obligatorias:
- Escribe en español de España, con tono profesional y cercano.
- WORKLIFE es un simulador educativo con empresas y personas ficticias.
- No inventes cifras, cuentas contables, artículos de ley, plazos ni procedimientos. Usa solo los datos y la solución verificada que se te facilitan; si algo no está en ellos, no lo afirmes.
- La normativa de referencia es la española vigente que figure en los datos (PGC 2007, Ley del IVA, Reglamento de facturación, IRPF, IS). Si no se indica, no cites normas.
- No decides notas, ascensos, despidos ni salarios: eso lo calcula el simulador.`;

const EVAL_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['score', 'feedback', 'suggestion'],
  properties: { score: { type: 'integer', minimum: 0, maximum: 100 }, feedback: { type: 'string' }, suggestion: { type: 'string' } },
};

export function createAiGateway({ provider, limiter, cache, db }) {
  async function run(key, anonymous, route, req, { cacheable = false } = {}) {
    if (!provider) return { status: 503, body: { error: 'IA no configurada en el servidor.' } };
    const cacheKey = cacheable ? crypto.createHash('sha256').update(route + JSON.stringify(req)).digest('hex') : null;
    if (cacheKey) { const hit = cache.get(cacheKey); if (hit) return { status: 200, body: { cached: true, value: hit } }; }
    const blocked = limiter.check(key, anonymous);
    if (blocked) return { status: 429, body: { error: blocked } };
    const t0 = Date.now();
    let out = null, error = null;
    try { out = await provider.complete(req); } catch (e) { error = e.message; }
    limiter.record(key, out?.usage);
    db.appendLog('ai-usage', { at: new Date().toISOString(), key: crypto.createHash('sha256').update(key).digest('hex').slice(0, 12), route, tier: req.tier, model: out?.model, tokens: out?.usage, ms: Date.now() - t0, ok: !!out, error });
    if (!out) return { status: 502, body: { error: 'La IA no ha podido responder. Se usará el contenido programado.' } };
    return { status: 200, body: { out, cacheKey } };
  }

  return {
    async explain(key, anonymous, p) {
      const level = p.repeated ? 'smart' : 'fast'; // error repetido → explicación más profunda con el modelo avanzado
      const data = { tarea: clip(p.task || p.title, 200), contexto: clip(p.context, 600), errores: (p.errors || []).slice(0, 5).map((e) => clip(e.detail || e, 300)), procedimiento: (p.procedure || []).slice(0, 8).map((x) => clip(x, 300)), solucion: clip(p.summary, 600), norma: clip(p.norma, 300), explicaciones_programadas: (p.levels || []).map((x) => clip(x, 400)) };
      const r = await run(key, anonymous, 'explain', { tier: level, maxTokens: 700, system: `Eres un mentor contable veterano de una empresa española. Explicas errores de forma didáctica: qué ha fallado, por qué y cómo hacerlo bien, con un ejemplo breve. Máximo 170 palabras, sin títulos.\n${RULES}`, messages: [{ role: 'user', content: 'Datos verificados por el simulador (JSON):\n' + JSON.stringify(data) + '\n\nExplícame el error con otras palabras.' }] }, { cacheable: true });
      if (r.status !== 200) return r;
      if (r.body.cached) return { status: 200, body: r.body.value };
      const value = { text: clip(r.body.out.text, 1800) };
      if (r.body.cacheKey) cache.set(r.body.cacheKey, value);
      return { status: 200, body: value };
    },
    async chat(key, anonymous, p) {
      const ch = p.character || {};
      const ctx = p.context || {};
      const complex = ['entrevista', 'negociacion'].includes(ctx.kind);
      const history = (p.history || []).slice(-8).map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: clip(m.content, 600) }));
      if (!history.length || history[history.length - 1].role !== 'user') return { status: 400, body: { error: 'Falta el mensaje del usuario.' } };
      const memory = (ctx.memory || []).slice(-4).map((m) => clip(m, 160));
      const system = `Interpretas a ${clip(ch.name, 60)}, ${clip(ch.title, 80)} en ${clip(ctx.company, 80)} (empresa ficticia). Personalidad: ${clip(ch.personality, 300)}. Relación actual con la persona usuaria (de -100 a 100): ${Number(ctx.relation) || 0}. Lo que recuerdas de ella: ${memory.join(' | ') || 'nada destacable'}. Son las ${clip(ctx.clock, 5)}. Responde como en un chat de oficina: 1-3 frases, natural, coherente con tu personalidad y tu relación. Si te piden datos de trabajo que no conoces, dilo.\n${RULES}`;
      const r = await run(key, anonymous, 'chat', { tier: complex ? 'smart' : 'fast', maxTokens: 300, system, messages: history });
      if (r.status !== 200) return r;
      return { status: 200, body: { text: clip(r.body.out.text, 800) } };
    },
    async evaluate(key, anonymous, p) {
      const rubric = (p.rubric?.elements || []).map((e) => e.label);
      const data = { destinatario: clip(p.to, 120), asunto: clip(p.subject, 160), situacion: clip(p.context, 700), elementos_esperados: rubric, texto: clip(p.text, 3000) };
      const r = await run(key, anonymous, 'evaluate', { tier: 'smart', maxTokens: 900, schema: EVAL_SCHEMA, system: `Eres responsable de un departamento administrativo y revisas la redacción de un correo profesional. Valora claridad, estructura, tono, adecuación al destinatario y si cubre los elementos esperados. "feedback": 2-3 frases concretas. "suggestion": una frase reescrita o un consejo accionable. "score": 0-100.\n${RULES}`, messages: [{ role: 'user', content: JSON.stringify(data) }] });
      if (r.status !== 200) return r;
      const j = r.body.out.json;
      if (!j || typeof j.score !== 'number' || typeof j.feedback !== 'string') return { status: 502, body: { error: 'Respuesta de IA no válida.' } };
      // La IA pondera, no decide: la nota del simulador (rúbrica determinista) pesa el 70 %.
      const det = typeof p.deterministicScore === 'number' ? p.deterministicScore * 100 : null;
      const combined = det == null ? null : Math.round(det * 0.7 + Math.max(0, Math.min(100, j.score)) * 0.3);
      return { status: 200, body: { feedback: clip(j.feedback, 700), suggestion: clip(j.suggestion, 500), aiScore: j.score, combined, note: 'Valoración orientativa: la nota oficial de la jornada la calcula el simulador.' } };
    },
  };
}
