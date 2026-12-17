// Recherche : transforme les filtres en critères, sélectionne les annonces et calcule les scores.
import { geocode, districtOf } from '../data/cities.js';
import { groupDuplicates } from '../core/dedupe.js';
import { distanceM } from '../core/geo.js';
import { toPm2Samples, marketPm2 } from '../core/market.js';
import { median } from '../core/utils.js';
import { passesFilters, scoreListing, PRESETS } from '../core/scoring.js';
import { getPois, getDvf } from '../store/index.js';
import { LEVELS_ALL, FEATURE_KEYS } from './constants.js';
import { locationValue, dealVerdict } from './location.js';
import { confidenceLabel } from './confidence.js';

const num = (v) => (v === undefined || v === null || v === '' ? null : Number(v));

/** Filtres bruts (URL) → critères résolus. Lève une erreur si la ville est inconnue. */
export function buildCriteria(p = {}) {
  const city = geocode(p.ville ?? '');
  if (!city) throw new Error(`Ville, code postal ou quartier introuvable : « ${p.ville ?? ''} ». Essayez Lyon, Lille, Bordeaux ou Nantes.`);
  const type = p.type && p.type !== 'tous' ? [p.type] : ['appartement', 'maison', 'studio'];
  const features = Object.fromEntries(FEATURE_KEYS.map((k) => [k, p[k] === '1' || p[k] === 'on' || p[k] === true]));
  return {
    city,
    center: { lat: city.lat, lng: city.lng },
    radiusKm: num(p.rayon) ?? 5,
    transaction: p.transaction === 'location' ? 'location' : 'achat',
    budgetMin: num(p.budgetMin),
    budgetMax: num(p.budgetMax),
    surfaceMin: num(p.surface),
    roomsMin: num(p.chambres),
    types: type,
    features,
    dpeMax: 'G',
    school: { enabled: true, levels: [...LEVELS_ALL], maxMinutes: 10 },
    transit: { enabled: true, maxMinutes: 8 },
    weights: PRESETS.equilibre.weights,
    district: districtOf(p.ville ?? '', city),
  };
}

/** Annonces compatibles avec les critères, dédoublonnées, scorées et expliquées. */
export function runSearch(state, criteria) {
  const { city } = criteria;
  const pois = getPois(city.name);
  const ctx = {
    samples: [],
    cityPm2: 4000,
    schools: pois.filter((p) => p.category === 'ecole' || p.category === 'universite'),
    transit: pois.filter((p) => p.category === 'transport'),
  };

  const active = [...state.listings.values()].filter((l) => !l.hidden && !l.expiredAt && l.city === city.name);
  const inArea = active
    .map((l) => ({ ...l, distanceKm: distanceM(criteria.center, l) / 1000 }))
    .filter((l) => l.distanceKm <= criteria.radiusKm)
    .filter((l) => !criteria.district || l.district === criteria.district);
  const unique = groupDuplicates(inArea);

  // Référence de marché : DVF pour l'achat, loyers observés pour la location.
  ctx.samples = criteria.transaction === 'achat'
    ? toPm2Samples(getDvf(city.name))
    : toPm2Samples(unique.filter((l) => l.transaction === 'location'));
  ctx.cityPm2 = median(ctx.samples.map((s) => s.pm2)) ?? 4000;

  const matches = unique
    .filter((l) => passesFilters(l, criteria))
    .map((l) => {
      const analysis = scoreListing(l, criteria, ctx);
      const comparables = ctx.samples.filter((s) => distanceM(l, s) <= 800).length;
      const confidence = confidenceLabel(comparables);
      const location = locationValue(l, pois);
      const verdict = dealVerdict(analysis.ratio, location.total);
      return { ...l, analysis: { ...analysis, comparables, confidence, location, verdict } };
    });

  return {
    listings: matches,
    ctx,
    stats: { fetched: active.length, inArea: inArea.length, unique: unique.length, matched: matches.length },
  };
}

export { marketPm2 };

/** Analyse d'une seule annonce (fiche détaillée) : mêmes règles de score, sans filtre de budget. */
export function scoreSingle(state, listing) {
  const criteria = buildCriteria({ ville: listing.city, transaction: listing.transaction });
  criteria.budgetMax = null;
  const pois = getPois(listing.city);
  const dvf = getDvf(listing.city);
  const samples = criteria.transaction === 'achat'
    ? toPm2Samples(dvf)
    : toPm2Samples([...state.listings.values()].filter((l) => l.transaction === 'location' && l.city === listing.city && !l.hidden));
  const ctx = {
    samples,
    cityPm2: median(samples.map((s) => s.pm2)) ?? 4000,
    schools: pois.filter((p) => p.category === 'ecole' || p.category === 'universite'),
    transit: pois.filter((p) => p.category === 'transport'),
  };
  const comparables = samples.filter((s) => distanceM(listing, s) <= 800).length;
  const analysis = scoreListing(listing, criteria, ctx);
  const location = locationValue(listing, pois);
  return { ...analysis, comparables, confidence: confidenceLabel(comparables), location, verdict: dealVerdict(analysis.ratio, location.total) };
}
