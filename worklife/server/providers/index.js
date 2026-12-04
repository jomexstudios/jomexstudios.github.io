// Selección de proveedor por entorno: AI_PROVIDER=anthropic | openai | none.
// Los SDK se cargan bajo demanda: sin dependencias instaladas o sin credenciales, la IA queda
// desactivada y la aplicación sigue funcionando con contenido programado.
export async function loadProvider(name = process.env.AI_PROVIDER || 'anthropic') {
  if (name === 'none') return null;
  try {
    const mod = name === 'openai' ? await import('./openai.js') : await import('./anthropic.js');
    return mod;
  } catch (e) {
    console.warn(`[ia] proveedor «${name}» no disponible (${e.code || e.message}). IA desactivada.`);
    return null;
  }
}
