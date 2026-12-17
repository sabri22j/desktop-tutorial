// Agrégation : collecte multi-sources (mise en cache) puis analyse selon les critères.
import { createConnectors } from '../connectors/connectors.js';
import { loadOpenData } from '../connectors/opendata.js';
import { groupDuplicates } from '../core/dedupe.js';
import { distanceM } from '../core/geo.js';
import { toPm2Samples } from '../core/market.js';
import { median } from '../core/utils.js';
import { passesFilters, scoreListing } from '../core/scoring.js';

const cache = new Map();

export function invalidateCache() {
  cache.clear();
}

async function fetchAll(city, sourceKeys, latencyMs) {
  const connectors = createConnectors().filter((c) => sourceKeys.includes(c.key));
  const [open, settled] = await Promise.all([
    loadOpenData(city),
    Promise.allSettled(connectors.map((c) => c.fetchRaw({ city, latencyMs }))),
  ]);

  const listings = [];
  const sourceStatus = [];
  settled.forEach((res, i) => {
    const c = connectors[i];
    const meta = { key: c.key, name: c.name, kind: c.kind, color: c.color };
    if (res.status === 'rejected') {
      sourceStatus.push({ ...meta, ok: false, count: 0, rejected: 0, error: res.reason?.message ?? 'erreur inconnue' });
      return;
    }
    let count = 0;
    let rejected = 0;
    for (const raw of res.value) {
      try {
        listings.push(c.normalize(raw));
        count++;
      } catch {
        rejected++;
      }
    }
    sourceStatus.push({ ...meta, ok: true, count, rejected, error: null });
  });

  return { city, listings, sourceStatus, open };
}

/** Données brutes normalisées d'une ville pour un jeu de sources (mises en cache). */
export function loadListings(city, sourceKeys, { latencyMs = 0 } = {}) {
  const key = `${city.name}|${[...sourceKeys].sort().join(',')}`;
  if (!cache.has(key)) cache.set(key, fetchAll(city, sourceKeys, latencyMs));
  return cache.get(key);
}

/** Filtre, déduplique et score les annonces pour des critères donnés (synchrone, rapide). */
export function analyze(c, dataset) {
  const { listings, open } = dataset;
  const inArea = listings
    .map((l) => ({ ...l, distanceKm: distanceM(c.center, l) / 1000 }))
    .filter((l) => l.distanceKm <= c.radiusKm);
  const merged = groupDuplicates(inArea);

  // Achat : référence DVF. Location : loyers observés dans la zone.
  const samples =
    c.transaction === 'achat'
      ? toPm2Samples(open.dvf)
      : toPm2Samples(merged.filter((l) => l.transaction === 'location'));
  const cityPm2 = median(samples.map((s) => s.pm2)) ?? 4000;
  const levels = c.school.levels;
  const ctx = {
    samples,
    cityPm2,
    schools: open.schools.filter((s) => !levels.length || levels.includes(s.level)),
    transit: open.transit,
  };

  const matches = [];
  for (const l of merged) {
    if (!passesFilters(l, c)) continue;
    matches.push({ ...l, analysis: scoreListing(l, c, ctx) });
  }

  return {
    listings: matches,
    ctx,
    sourceStatus: dataset.sourceStatus,
    stats: {
      fetched: listings.length,
      inArea: inArea.length,
      unique: merged.length,
      matched: matches.length,
    },
  };
}

export async function runSearch(criteria, { sourceKeys, latencyMs = 0 }) {
  const dataset = await loadListings(criteria.city, sourceKeys, { latencyMs });
  return analyze(criteria, dataset);
}
