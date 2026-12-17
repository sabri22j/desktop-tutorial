// Persistance locale (localStorage) : favoris, alertes, sources activées, dernière recherche.
import { SOURCES } from '../connectors/sources.js';

const KEY = 'denicheur-logement:v1';

export function loadState() {
  const base = { favorites: [], searches: [], sources: Object.keys(SOURCES), criteria: null };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!saved) return base;
    const state = { ...base, ...saved };
    state.sources = state.sources.filter((k) => SOURCES[k]);
    return state;
  } catch {
    return base;
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Stockage indisponible (navigation privée, quota) : l'application reste utilisable.
  }
}
