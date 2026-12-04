// Autenticación. LocalAuth guarda cuentas en el dispositivo (contraseña con sal + SHA-256 vía WebCrypto).
// RemoteAuth habla con /api/auth del backend (server/). Ambas exponen la misma interfaz.
const toHex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
async function sha256(text) { const data = new TextEncoder().encode(text); return toHex(await crypto.subtle.digest('SHA-256', data)); }
const randomSalt = () => toHex(crypto.getRandomValues(new Uint8Array(16)));

export class LocalAuth {
  constructor(adapter) { this.adapter = adapter; }
  accounts() { return this.adapter.get('accounts') || []; }
  current() { const id = this.adapter.get('session'); return this.accounts().find((a) => a.id === id) || null; }
  async register({ username, password, displayName }) {
    username = String(username || '').trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,24}$/.test(username)) throw new Error('El usuario debe tener entre 3 y 24 caracteres (letras, números, punto, guion).');
    if (String(password || '').length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres.');
    const list = this.accounts();
    if (list.some((a) => a.username === username)) throw new Error('Ese nombre de usuario ya existe en este dispositivo.');
    const salt = randomSalt();
    const acc = { id: 'u_' + randomSalt().slice(0, 12), username, displayName: displayName || username, salt, hash: await sha256(salt + ':' + password), createdAt: Date.now() };
    list.push(acc); this.adapter.set('accounts', list); this.adapter.set('session', acc.id);
    return acc;
  }
  async login({ username, password }) {
    username = String(username || '').trim().toLowerCase();
    const acc = this.accounts().find((a) => a.username === username);
    if (!acc || (await sha256(acc.salt + ':' + password)) !== acc.hash) throw new Error('Usuario o contraseña incorrectos.');
    this.adapter.set('session', acc.id);
    return acc;
  }
  logout() { this.adapter.remove('session'); }
  deleteAccount(id) { this.adapter.set('accounts', this.accounts().filter((a) => a.id !== id)); this.adapter.remove('save:' + id); this.logout(); }
}

export class RemoteAuth {
  constructor(baseUrl, adapter) { this.baseUrl = baseUrl.replace(/\/$/, ''); this.adapter = adapter; }
  token() { return this.adapter.get('remoteToken'); }
  async #post(path, body) {
    const r = await fetch(this.baseUrl + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || 'Error de autenticación');
    return data;
  }
  async register(p) { const d = await this.#post('/api/auth/register', p); this.adapter.set('remoteToken', d.token); return d.user; }
  async login(p) { const d = await this.#post('/api/auth/login', p); this.adapter.set('remoteToken', d.token); return d.user; }
  logout() { this.adapter.remove('remoteToken'); }
}
