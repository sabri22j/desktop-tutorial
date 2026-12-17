// Analyse du quartier : points d'intérêt dans un rayon, distance et temps de marche (estimation).
import { distanceM, walkMinutes } from '../core/geo.js';

export const CATEGORIES = {
  ecole: 'Écoles',
  universite: 'Universités',
  transport: 'Transports en commun',
  commerce: 'Commerces',
  hopital: 'Hôpitaux',
  service: 'Services',
};

export function neighborhood(listing, pois, radiusM = 1000) {
  const counts = Object.fromEntries(Object.keys(CATEGORIES).map((k) => [k, 0]));
  const nearest = {};
  for (const p of pois) {
    const d = distanceM(listing, p);
    if (!nearest[p.category] || d < nearest[p.category].distance) {
      nearest[p.category] = { name: p.name, kind: p.kind ?? p.level, distance: d, minutes: walkMinutes(d) };
    }
    if (d <= radiusM) counts[p.category]++;
  }
  const lines = [];
  for (const [cat, label] of Object.entries(CATEGORIES)) {
    const n = nearest[cat];
    if (!n) continue;
    const km = (n.distance / 1000).toFixed(1).replace('.', ',');
    lines.push(`${label} : ${counts[cat]} dans 1 km · le plus proche « ${n.name} » à ${km} km (≈ ${Math.round(n.minutes)} min à pied)`);
  }
  return { counts, nearest, lines, radiusM, travelTimeAvailable: false };
}
