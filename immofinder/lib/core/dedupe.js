// Déduplication : un même bien publié sur plusieurs sites est regroupé sous une seule carte.
import { distanceM } from './geo.js';

const SAME_PLACE_M = 80;
const PRICE_TOLERANCE = 0.05;

export function isSameProperty(a, b) {
  return (
    a.source !== b.source &&
    a.transaction === b.transaction &&
    Math.abs(a.surface - b.surface) <= 1 &&
    (a.rooms == null || b.rooms == null || a.rooms === b.rooms) &&
    Math.abs(a.price - b.price) / a.price <= PRICE_TOLERANCE &&
    distanceM(a, b) <= SAME_PLACE_M
  );
}

/** Renvoie une liste d'annonces uniques ; les autres sources sont rangées dans `alsoOn`. */
export function groupDuplicates(listings) {
  const groups = [];
  for (const l of listings) {
    const primary = groups.find((g) => isSameProperty(g, l));
    if (!primary) {
      groups.push({ ...l, alsoOn: [] });
      continue;
    }
    if (!primary.alsoOn.some((o) => o.id === l.id)) {
      primary.alsoOn.push({ id: l.id, source: l.source, sourceName: l.sourceName, sourceColor: l.sourceColor, url: l.url });
    }
  }
  return groups;
}
