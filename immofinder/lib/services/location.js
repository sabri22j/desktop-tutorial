// Valeur de l'emplacement : chaque commodité apporte un nombre de points selon sa distance à pied.
// Pondérations (total 100). Distance le plus proche : pleins points sous 5 min de marche, 0 au-delà de 20 min.
import { distanceM, walkMinutes } from '../core/geo.js';
import { clamp } from '../core/utils.js';

export const LOCATION_PARTS = [
  { category: 'transport', label: 'Transports en commun', weight: 30 },
  { category: 'ecole', label: 'Écoles', weight: 25 },
  { category: 'commerce', label: 'Commerces', weight: 20 },
  { category: 'hopital', label: 'Hôpitaux', weight: 10 },
  { category: 'service', label: 'Services publics', weight: 10 },
  { category: 'universite', label: 'Universités', weight: 5 },
];

const FULL_UNDER_MIN = 5;
const ZERO_OVER_MIN = 20;

export function proximityPoints(minutes) {
  return clamp((ZERO_OVER_MIN - minutes) / (ZERO_OVER_MIN - FULL_UNDER_MIN));
}

/** Valeur de l'emplacement : total sur 100 et détail par commodité. */
export function locationValue(listing, pois) {
  const parts = LOCATION_PARTS.map((p) => {
    let best = null;
    for (const poi of pois) {
      if (poi.category !== p.category) continue;
      const d = distanceM(listing, poi);
      if (!best || d < best.distance) best = { poi, distance: d };
    }
    if (!best) return { ...p, points: 0, factor: 0, nearest: null };
    const minutes = walkMinutes(best.distance);
    const factor = proximityPoints(minutes);
    return {
      category: p.category, label: p.label, weight: p.weight,
      points: Math.round(p.weight * factor * 10) / 10,
      factor,
      nearest: { name: best.poi.name, minutes: Math.round(minutes), km: Math.round(best.distance / 100) / 10 },
    };
  });
  const total = Math.round(parts.reduce((s, p) => s + p.points, 0));
  return { total, parts };
}

/** Verdict « bonne affaire » : combine l'écart au marché et la valeur de l'emplacement. */
export function dealVerdict(ratio, locationTotal) {
  if (ratio == null) return { tone: 'neutral', label: 'Prix non comparable (pas assez de biens proches)' };
  const below = Math.round((1 - ratio) * 100);
  if (ratio <= 0.9 && locationTotal >= 50) return { tone: 'good', label: `Semble une bonne affaire (estimation) : prix indicatif ${below} % sous le marché, bon emplacement` };
  if (ratio <= 1) return { tone: 'ok', label: `Prix indicatif correct : ${below} % sous le marché` };
  return { tone: 'warn', label: `Prix indicatif au-dessus du marché de ${Math.round((ratio - 1) * 100)} %` };
}
