// Servidor de WORKLIFE (Node ≥ 20, sin framework). Aplicación → Backend → Proveedor IA → Backend → Aplicación.
// Variables: PORT, DATA_DIR, WORKLIFE_SECRET, CORS_ORIGIN, AI_PROVIDER (anthropic|openai|none),
// ANTHROPIC_API_KEY / OPENAI_API_KEY, AI_DAILY_REQUESTS, AI_DAILY_TOKENS, SERVE_STATIC=1.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createDb } from './lib/db.js';
import { createAuth } from './lib/auth.js';
import { createLimiter, createCache } from './lib/limits.js';
import { createAiGateway } from './lib/ai.js';
import { createScores } from './lib/scores.js';
import { loadProvider } from './providers/index.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8787);
const DATA_DIR = process.env.DATA_DIR || path.join(here, 'data');
const CORS = process.env.CORS_ORIGIN || '*';

export async function createServer({ provider: forcedProvider, dataDir = DATA_DIR } = {}) {
  const db = createDb(dataDir);
  let secret = process.env.WORKLIFE_SECRET;
  if (!secret) { const f = path.join(dataDir, '.secret'); secret = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : crypto.randomBytes(32).toString('hex'); fs.writeFileSync(f, secret, { mode: 0o600 }); }
  const auth = createAuth(db, secret);
  const provider = forcedProvider !== undefined ? forcedProvider : await loadProvider();
  const limiter = createLimiter({ requests: Number(process.env.AI_DAILY_REQUESTS || 60), tokens: Number(process.env.AI_DAILY_TOKENS || 60000) });
  const ai = createAiGateway({ provider, limiter, cache: createCache(), db });
  const scores = createScores(db);

  const send = (res, status, body) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': CORS, 'access-control-allow-headers': 'content-type, authorization', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
  const readBody = (req, max = 4_000_000) => new Promise((resolve, reject) => { let size = 0; const chunks = []; req.on('data', (c) => { size += c.length; if (size > max) { reject(Object.assign(new Error('Petición demasiado grande.'), { status: 413 })); req.destroy(); } else chunks.push(c); }); req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {}); } catch { reject(Object.assign(new Error('JSON no válido.'), { status: 400 })); } }); });
  const keyOf = (req, user) => (user ? 'u:' + user.id : 'ip:' + (req.headers['x-forwarded-for']?.split(',')[0].trim() || req.socket.remoteAddress));

  const routes = {
    'GET /api/health': async () => ({ status: 200, body: { ok: true, provider: provider?.name || 'none', ai: !!provider } }),
    'POST /api/auth/register': async (req) => ({ status: 200, body: auth.register(await readBody(req)) }),
    'POST /api/auth/login': async (req) => ({ status: 200, body: auth.login(await readBody(req)) }),
    'POST /api/ai/explain': async (req, user) => ai.explain(keyOf(req, user), !user, await readBody(req, 100_000)),
    'POST /api/ai/chat': async (req, user) => ai.chat(keyOf(req, user), !user, await readBody(req, 100_000)),
    'POST /api/ai/evaluate': async (req, user) => ai.evaluate(keyOf(req, user), !user, await readBody(req, 100_000)),
    'GET /api/ai/usage': async (req, user) => ({ status: 200, body: limiter.status(keyOf(req, user)) }),
    'POST /api/scores': async (req, user) => (user ? scores.submit(user, await readBody(req)) : { status: 401, body: { accepted: false, reason: 'Inicia sesión online para enviar jornadas.' } }),
    'GET /api/rankings': async (req) => scores.board(new URL(req.url, 'http://x').searchParams.get('board') || 'global'),
  };

  const staticRoot = path.join(here, '..');
  const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
  return http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') return send(res, 204, {});
    const url = new URL(req.url, 'http://x');
    const route = routes[`${req.method} ${url.pathname}`];
    if (route) {
      try { const user = auth.userFromRequest(req); const r = await route(req, user); return send(res, r.status, r.body); }
      catch (e) { if (!e.status) console.error(e); return send(res, e.status || 500, { error: e.status ? e.message : 'Error interno.' }); }
    }
    // Opcional: servir también la aplicación web (SERVE_STATIC=1) para un despliegue en un único servicio.
    if (process.env.SERVE_STATIC === '1' && req.method === 'GET' && !url.pathname.startsWith('/server')) {
      const p = path.normalize(path.join(staticRoot, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)));
      if (p.startsWith(staticRoot) && fs.existsSync(p) && fs.statSync(p).isFile()) { res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); return fs.createReadStream(p).pipe(res); }
    }
    send(res, 404, { error: 'No encontrado.' });
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = await createServer();
  server.listen(PORT, () => console.log(`WORKLIFE server escuchando en http://localhost:${PORT}`));
}
