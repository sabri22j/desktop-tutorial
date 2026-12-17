// Référence de marché : prix/m² médian autour d'un point (DVF pour l'achat, annonces pour la location).
import { distanceM } from './geo.js';
import { median } from './utils.js';

export function toPm2Samples(points) {
  return points
    .filter((p) => p.surface > 0 && p.price > 0)
    .map((p) => ({ lat: p.lat, lng: p.lng, pm2: p.price / p.surface }));
}

export function marketPm2(point, samples, { radiusM = 800, minSamples = 3, fallback = null } = {}) {
  const near = [];
  for (const s of samples) {
    if (distanceM(point, s) <= radiusM) near.push(s.pm2);
  }
  return near.length >= minSamples ? median(near) : fallback;
}
