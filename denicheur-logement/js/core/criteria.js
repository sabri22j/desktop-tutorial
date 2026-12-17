// Critères de recherche : valeurs par défaut et résolution de la localisation.
import { FEATURE_KEYS } from './normalize.js';
import { PRESETS } from './scoring.js';
import { geocode } from '../data/cities.js';

export const LEVELS = ['maternelle', 'primaire', 'college', 'lycee', 'campus'];
export const TYPES = ['appartement', 'maison', 'studio'];

export const DEFAULT_CRITERIA = {
  location: 'Lyon',
  radiusKm: 3,
  transaction: 'achat',
  budgetMin: null,
  budgetMax: 350000,
  surfaceMin: 35,
  roomsMin: 2,
  types: [...TYPES],
  features: Object.fromEntries(FEATURE_KEYS.map((k) => [k, false])),
  dpeMax: 'G',
  school: { enabled: true, levels: [...LEVELS], maxMinutes: 10 },
  transit: { enabled: true, maxMinutes: 8 },
  priority: 'equilibre',
};

/** Ajoute la ville géocodée, le centre et les pondérations. Lève une erreur si la ville est inconnue. */
export function resolveCriteria(raw) {
  const city = geocode(raw.location);
  if (!city) {
    throw new Error(`Ville ou code postal introuvable : « ${raw.location} ». Essayez Lyon, Lille, Bordeaux ou Nantes.`);
  }
  return {
    ...raw,
    city,
    center: { lat: city.lat, lng: city.lng },
    weights: (PRESETS[raw.priority] ?? PRESETS.equilibre).weights,
  };
}
