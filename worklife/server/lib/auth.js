// Cuentas (contraseñas con scrypt + sal) y tokens firmados con HMAC-SHA256.
import crypto from 'node:crypto';

export function createAuth(db, secret) {
  const sign = (payload) => { const body = Buffer.from(JSON.stringify(payload)).toString('base64url'); return body + '.' + crypto.createHmac('sha256', secret).update(body).digest('base64url'); };
  const verify = (token) => {
    if (!token || !token.includes('.')) return null;
    const [body, sig] = token.split('.');
    const expected = crypto.createHmac('sha256', secret).update(body).digest('base64url');
    if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const p = JSON.parse(Buffer.from(body, 'base64url').toString());
    return p.exp > Date.now() ? p : null;
  };
  const hash = (password, salt) => crypto.scryptSync(password, salt, 64).toString('hex');
  const issue = (u) => ({ token: sign({ uid: u.id, exp: Date.now() + 30 * 86400000 }), user: { id: u.id, username: u.username, displayName: u.displayName } });
  return {
    register({ username, password, displayName }) {
      username = String(username || '').trim().toLowerCase();
      if (!/^[a-z0-9._-]{3,24}$/.test(username)) throw Object.assign(new Error('Usuario no válido (3-24 caracteres: letras, números, punto o guion).'), { status: 400 });
      if (String(password || '').length < 8) throw Object.assign(new Error('La contraseña online debe tener al menos 8 caracteres.'), { status: 400 });
      return db.update('users', {}, (users) => {
        if (Object.values(users).some((u) => u.username === username)) throw Object.assign(new Error('Ese usuario ya existe.'), { status: 409 });
        const salt = crypto.randomBytes(16).toString('hex');
        const u = { id: 'r_' + crypto.randomBytes(8).toString('hex'), username, displayName: String(displayName || username).slice(0, 60), salt, hash: hash(password, salt), createdAt: Date.now() };
        users[u.id] = u;
        return issue(u);
      });
    },
    login({ username, password }) {
      username = String(username || '').trim().toLowerCase();
      const u = Object.values(db.get('users', {})).find((x) => x.username === username);
      if (!u) throw Object.assign(new Error('Usuario o contraseña incorrectos.'), { status: 401 });
      const h = Buffer.from(hash(String(password || ''), u.salt), 'hex');
      if (!crypto.timingSafeEqual(h, Buffer.from(u.hash, 'hex'))) throw Object.assign(new Error('Usuario o contraseña incorrectos.'), { status: 401 });
      return issue(u);
    },
    userFromRequest(req) { const m = /^Bearer (.+)$/.exec(req.headers.authorization || ''); const p = m && verify(m[1]); return p ? db.get('users', {})[p.uid] || null : null; },
  };
}
