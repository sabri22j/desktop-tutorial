// Magasin de données. Implémentation de démonstration en mémoire.
// Pour Supabase : remplacer ces fonctions par des requêtes sur les tables de sql/schema.sql
// (même interface : getStore, getPois, getDvf, listings, sources, runs, users).
import { SOURCES } from '../connectors/sources.js';
import { CITIES } from '../data/cities.js';
import { demoCity, DEMO_REFERENCE_DATE } from '../data/demo.js';
import { collectSource } from '../services/collector.js';

const KEY = '__immofinder_store';

function createState() {
  return {
    sources: new Map(),
    listings: new Map(),
    runs: [],
    users: [
      { id: 'u-claire', name: 'Claire Martin', email: 'claire.martin@example.com', role: 'user', status: 'actif', createdAt: '2026-10-02' },
      { id: 'u-marc', name: 'Marc Dubois', email: 'marc.dubois@example.com', role: 'user', status: 'actif', createdAt: '2026-11-15' },
      { id: 'u-admin', name: 'Administrateur démo', email: 'admin@example.com', role: 'admin', status: 'actif', createdAt: '2026-09-01' },
    ],
    cityNames: CITIES.map((c) => c.name),
    ready: null,
  };
}

/** Initialise le magasin une seule fois (collecte de démonstration sur toutes les sources). */
export async function getStore() {
  if (!globalThis[KEY]) globalThis[KEY] = createState();
  const state = globalThis[KEY];
  if (!state.ready) {
    state.ready = (async () => {
      for (const [key, src] of Object.entries(SOURCES)) {
        state.sources.set(key, { id: key, key, name: src.name, kind: src.kind, color: src.color, mode: 'demo', lastRunAt: null, lastStatus: 'jamais' });
      }
      for (const key of Object.keys(SOURCES)) await collectSource(state, key, { now: DEMO_REFERENCE_DATE });
    })();
  }
  await state.ready;
  return state;
}

export const getPois = (cityName) => demoCity(cityName)?.pois ?? [];
export const getDvf = (cityName) => demoCity(cityName)?.dvf ?? [];
