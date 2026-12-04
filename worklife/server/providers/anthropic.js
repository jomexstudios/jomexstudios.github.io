// Adaptador Anthropic (Claude). Mismo contrato que el resto de proveedores:
// complete({ tier, system, messages, schema, maxTokens }) → { text, json, usage, model } | null
// Credenciales: `ant auth login` (desarrollo) o ANTHROPIC_API_KEY (servidor). Nunca llegan al cliente.
import Anthropic from '@anthropic-ai/sdk';

const MODELS = {
  fast: process.env.ANTHROPIC_MODEL_FAST || 'claude-haiku-5-5', // correos de relleno, reformulaciones, explicaciones simples
  smart: process.env.ANTHROPIC_MODEL_SMART || 'claude-opus-5-5', // conversaciones complejas, entrevistas, evaluación de textos
};
let client;
const getClient = () => (client ||= new Anthropic());

export const name = 'anthropic';
export async function complete({ tier = 'fast', system, messages, schema, maxTokens = 1200 }) {
  const model = MODELS[tier] || MODELS.fast;
  const params = { model, max_tokens: maxTokens, system, messages };
  const outputConfig = {};
  if (schema) outputConfig.format = { type: 'json_schema', schema };
  if (tier === 'smart') outputConfig.effort = process.env.ANTHROPIC_EFFORT || 'medium';
  if (Object.keys(outputConfig).length) params.output_config = outputConfig;
  // En el modelo avanzado se activan los fallbacks del servidor: si el modelo declina una petición,
  // la API la reintenta con el modelo de respaldo recomendado dentro de la misma llamada.
  const res = tier === 'smart'
    ? await getClient().beta.messages.create({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' })
    : await getClient().messages.create(params);
  if (res.stop_reason === 'refusal') return null;
  const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
  let json = null;
  if (schema) { try { json = JSON.parse(text); } catch { return null; } }
  return { text, json, model: res.model, usage: { input: res.usage?.input_tokens || 0, output: res.usage?.output_tokens || 0 } };
}
