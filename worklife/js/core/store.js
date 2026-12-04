// Store de la partida: estado único, versionado, con migraciones y autoguardado.
import { bus } from './events.js';
import { deepClone } from './util.js';

export const SCHEMA_VERSION = 2;

export function newSave(userId, profile) {
  return {
    schema: SCHEMA_VERSION,
    userId,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    profile: { displayName: profile.displayName, city: profile.city || '', bio: profile.bio || '', avatarHue: profile.avatarHue ?? 210, studies: profile.studies || '' },
    settings: { theme: 'dark', ai: { enabled: false, endpoint: '' }, reducedMotion: false },
    onboarded: false,
    career: {
      professionId: null, trackId: null, levelIndex: 0, companyId: null, status: 'unemployed',
      xp: 0, reputation: 50, warnings: [], history: [], promotion: null,
      totalDays: 0, daysAtLevel: 0, daysAtCompany: 0, salary: 0, lastReviewDay: 0, dismissals: 0,
      applications: [],
    },
    economy: { balance: 0, ledger: [], accrued: 0 },
    stats: { days: [], tasksDone: 0, tasksFailed: 0, emailsAnswered: 0, emailsIgnored: 0, incidentsSolved: 0, meetingsAttended: 0, crisesSolved: 0, perfectDays: 0, helpedColleagues: 0 },
    skills: {},
    errors: {},
    characters: {},
    world: { flags: {}, pending: [], storylines: {}, openIssues: [], companyState: {} },
    workday: null,
    achievements: {},
    academy: { courses: {} },
    practice: { sessions: 0, history: [] },
  };
}

const MIGRATIONS = {
  // v1 → v2: añade práctica y estado de empresa.
  1: (s) => { s.practice = s.practice || { sessions: 0, history: [] }; s.world.companyState = s.world.companyState || {}; return s; },
};

export function migrate(save) {
  let s = save;
  while ((s.schema || 1) < SCHEMA_VERSION) { const v = s.schema || 1; s = (MIGRATIONS[v] || ((x) => x))(s); s.schema = v + 1; }
  return s;
}

export function createStore(adapter) {
  let state = null;
  let timer = null;
  const store = {
    adapter,
    get state() { return state; },
    load(userId) {
      const raw = adapter.get('save:' + userId);
      state = raw ? migrate(raw) : null;
      return state;
    },
    init(userId, profile) { state = newSave(userId, profile); store.saveNow(); return state; },
    replace(next) { state = migrate(next); store.saveNow(); bus.emit('state', state); },
    update(fn, { silent = false } = {}) {
      fn(state);
      state.updatedAt = Date.now();
      store.scheduleSave();
      if (!silent) bus.emit('state', state);
    },
    scheduleSave() { clearTimeout(timer); timer = setTimeout(store.saveNow, 250); },
    saveNow() { if (!state) return; clearTimeout(timer); adapter.set('save:' + state.userId, state); bus.emit('saved', state.updatedAt); },
    export() { return deepClone(state); },
    unload() { store.saveNow(); state = null; },
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('beforeunload', () => store.saveNow());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') store.saveNow(); });
  }
  return store;
}
