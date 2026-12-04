// Conexión opcional con el backend de WORKLIFE (server/): cuenta online, envío de jornadas para
// el ranking validado y clasificaciones reales. Sin backend, todo funciona en local.
import { RemoteAuth } from '../auth/auth.js';
import { RemoteRankings } from '../rankings/rankings.js';

export function createOnline(adapter, getEndpoint) {
  const endpoint = () => (getEndpoint() || '').replace(/\/$/, '');
  const auth = () => new RemoteAuth(endpoint(), adapter);
  return {
    configured: () => !!endpoint(),
    connected: () => !!(endpoint() && adapter.get('remoteToken')),
    user: () => adapter.get('remoteUser'),
    async register(p) { const u = await auth().register(p); adapter.set('remoteUser', u); return u; },
    async login(p) { const u = await auth().login(p); adapter.set('remoteUser', u); return u; },
    logout() { auth().logout(); adapter.remove('remoteUser'); },
    // Envía el REGISTRO de la jornada (instantánea previa + acciones). El servidor la reproduce.
    async submitDay(log, meta) {
      if (!this.connected()) return null;
      try { return await new RemoteRankings(endpoint(), adapter.get('remoteToken')).submitDay({ ...log, meta }); } catch { return null; }
    },
    async board(id) {
      if (!endpoint()) return null;
      try { return await new RemoteRankings(endpoint(), adapter.get('remoteToken')).board(id); } catch { return null; }
    },
  };
}
