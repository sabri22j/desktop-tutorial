// Zone Finder : découpe le rayon de recherche en cellules et garde les meilleures.
import { distanceM, offsetM } from './geo.js';
import { scoreZone } from './scoring.js';

export const ZONE_MIN_SCORE = 55;

export function computeZones(c, ctx, cellM = 350) {
  const radiusM = c.radiusKm * 1000;
  const n = Math.ceil(radiusM / cellM);
  const half = cellM / 2;
  const zones = [];

  for (let i = -n; i <= n; i++) {
    for (let j = -n; j <= n; j++) {
      const center = offsetM(c.center, i * cellM, j * cellM);
      if (distanceM(c.center, center) > radiusM) continue;
      const s = scoreZone(center, c, ctx);
      if (!s || s.score < ZONE_MIN_SCORE) continue;
      const sw = offsetM(center, -half, -half);
      const ne = offsetM(center, half, half);
      zones.push({
        id: `${i}:${j}`,
        center,
        bounds: [[sw.lat, sw.lng], [ne.lat, ne.lng]],
        label: s.transit ? s.transit.poi.name : 'Secteur',
        ...s,
      });
    }
  }
  return zones.sort((a, b) => b.score - a.score);
}
