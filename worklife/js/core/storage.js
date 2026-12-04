// Adaptadores de almacenamiento. La app solo conoce la interfaz {get,set,remove,keys}.
// LocalStorageAdapter: persistencia real en el dispositivo. MemoryAdapter: tests y servidor.
// RemoteAdapter (futuro): sincroniza la partida con el backend (ver docs/ARQUITECTURA.md).
export class LocalStorageAdapter {
  constructor(prefix = 'worklife:') { this.prefix = prefix; }
  get(key) { try { const raw = localStorage.getItem(this.prefix + key); return raw ? JSON.parse(raw) : null; } catch { return null; } }
  set(key, value) { localStorage.setItem(this.prefix + key, JSON.stringify(value)); }
  remove(key) { localStorage.removeItem(this.prefix + key); }
  keys() { const out = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(this.prefix)) out.push(k.slice(this.prefix.length)); } return out; }
}
export class MemoryAdapter {
  constructor() { this.map = new Map(); }
  get(key) { return this.map.has(key) ? JSON.parse(this.map.get(key)) : null; }
  set(key, value) { this.map.set(key, JSON.stringify(value)); }
  remove(key) { this.map.delete(key); }
  keys() { return [...this.map.keys()]; }
}
export const defaultAdapter = () => (typeof localStorage !== 'undefined' ? new LocalStorageAdapter() : new MemoryAdapter());
