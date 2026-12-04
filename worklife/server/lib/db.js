// Almacenamiento en ficheros JSON (suficiente para un despliegue pequeño). La interfaz es mínima
// para poder sustituirlo por PostgreSQL/Supabase sin tocar las rutas (fase 9 del plan).
import fs from 'node:fs';
import path from 'node:path';

export function createDb(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const file = (name) => path.join(dir, name + '.json');
  const cache = new Map();
  const read = (name, def) => { if (!cache.has(name)) { try { cache.set(name, JSON.parse(fs.readFileSync(file(name), 'utf8'))); } catch { cache.set(name, def); } } return cache.get(name); };
  const write = (name) => { const tmp = file(name) + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(cache.get(name))); fs.renameSync(tmp, file(name)); };
  return {
    get: read,
    update(name, def, fn) { const v = read(name, def); const out = fn(v); write(name); return out; },
    appendLog(name, entry) { fs.appendFileSync(path.join(dir, name + '.jsonl'), JSON.stringify(entry) + '\n'); },
  };
}
