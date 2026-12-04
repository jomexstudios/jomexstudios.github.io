// Adaptador OpenAI con el mismo contrato que el de Anthropic. Se elige con AI_PROVIDER=openai.
import OpenAI from 'openai';

const MODELS = { fast: process.env.OPENAI_MODEL_FAST || 'gpt-4o-mini', smart: process.env.OPENAI_MODEL_SMART || 'gpt-4o' };
let client;
const getClient = () => (client ||= new OpenAI());

export const name = 'openai';
export async function complete({ tier = 'fast', system, messages, schema, maxTokens = 1200 }) {
  const model = MODELS[tier] || MODELS.fast;
  const res = await getClient().chat.completions.create({
    model, max_tokens: maxTokens,
    messages: [{ role: 'system', content: system }, ...messages],
    ...(schema ? { response_format: { type: 'json_schema', json_schema: { name: 'respuesta', schema, strict: true } } } : {}),
  });
  const choice = res.choices?.[0];
  if (!choice || choice.finish_reason === 'content_filter' || choice.message?.refusal) return null;
  const text = (choice.message?.content || '').trim();
  let json = null;
  if (schema) { try { json = JSON.parse(text); } catch { return null; } }
  return { text, json, model: res.model, usage: { input: res.usage?.prompt_tokens || 0, output: res.usage?.completion_tokens || 0 } };
}
