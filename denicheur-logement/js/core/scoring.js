// Moteur de score : compatibilité sur 100 % pour une annonce ou une zone.
import { clamp, round } from './utils.js';
import { nearest, walkMinutes } from './geo.js';
import { marketPm2 } from './market.js';
import { DPE_LEVELS } from './normalize.js';
import { FEATURE_LABEL, KIND_LABEL, LEVEL_LABEL } from './labels.js';

/** Pondérations choisies par l'utilisateur (« priorité »). */
export const PRESETS = {
  equilibre: { label: 'Équilibré', weights: { budget: 1, price: 1, school: 1, transit: 1 } },
  transports: { label: 'Priorité transports', weights: { budget: 1, price: 1, school: 0.6, transit: 2.4 } },
  ecoles: { label: 'Priorité écoles', weights: { budget: 1, price: 1, school: 2.4, transit: 0.6 } },
  prix: { label: 'Meilleur prix/m²', weights: { budget: 1.5, price: 2.5, school: 0.5, transit: 0.5 } },
};

/** Dépassement du budget toléré (10 %) : au-delà, l'annonce est exclue. */
export const BUDGET_TOLERANCE = 0.1;
/** Score minimum pour déclencher une alerte. */
export const ALERT_MIN_SCORE = 60;

const DPE_RANK = Object.fromEntries(DPE_LEVELS.map((l, i) => [l, i]));

/** Prix/m² relatif au marché : ≤ 0,9 → 100 %, 1,0 → 67 %, ≥ 1,2 → 0 %. */
export const priceScore = (ratio) => clamp((1.2 - ratio) / 0.3);

export function budgetScore(price, { budgetMax }) {
  if (!budgetMax || price <= budgetMax) return 1;
  return clamp(1 - (price - budgetMax) / (budgetMax * BUDGET_TOLERANCE));
}

/** 100 % si la distance (en minutes de marche) respecte le maximum, puis décroît linéairement. */
export function proximityScore(minutes, maxMinutes) {
  return minutes <= maxMinutes ? 1 : clamp(1 - (minutes - maxMinutes) / maxMinutes);
}

/** Moyenne pondérée des critères disponibles (un critère null est ignoré). */
export function weightedScore(parts, weights) {
  let num = 0;
  let den = 0;
  for (const [key, value] of Object.entries(parts)) {
    const w = weights[key] ?? 0;
    if (value == null || !w) continue;
    num += value * w;
    den += w;
  }
  return den ? Math.round((100 * num) / den) : 0;
}

/** Filtres obligatoires. Le budget max est un critère souple jusqu'à +10 %. */
export function passesFilters(l, c) {
  if (l.transaction !== c.transaction) return false;
  if (c.types.length && !c.types.includes(l.type)) return false;
  if (c.surfaceMin && l.surface < c.surfaceMin) return false;
  if (c.roomsMin && (l.rooms ?? 0) < c.roomsMin) return false;
  if (c.budgetMin && l.price < c.budgetMin) return false;
  if (c.budgetMax && l.price > c.budgetMax * (1 + BUDGET_TOLERANCE)) return false;
  for (const [key, needed] of Object.entries(c.features)) {
    if (needed && !l.features[key]) return false;
  }
  // Un DPE absent n'exclut pas l'annonce : il apparaît dans les points de vigilance.
  if (c.dpeMax && l.dpe && DPE_RANK[l.dpe] > DPE_RANK[c.dpeMax]) return false;
  return true;
}

function describeProximity(point, c, ctx) {
  const withMinutes = (hit) => (hit ? { ...hit, minutes: walkMinutes(hit.distance) } : null);
  return {
    school: c.school.enabled ? withMinutes(nearest(point, ctx.schools)) : null,
    transit: c.transit.enabled ? withMinutes(nearest(point, ctx.transit)) : null,
  };
}

function prosAndCons(l, c, a) {
  const pros = [];
  const cons = [];
  if (a.ratio != null && a.ratio <= 0.95) pros.push(`Prix/m² ${Math.round((1 - a.ratio) * 100)} % sous le marché du secteur`);
  if (a.school && a.school.minutes <= c.school.maxMinutes) pros.push(`${LEVEL_LABEL[a.school.poi.level]} à ${Math.round(a.school.minutes)} min à pied`);
  if (a.transit && a.transit.minutes <= c.transit.maxMinutes) pros.push(`${KIND_LABEL[a.transit.poi.kind]} « ${a.transit.poi.name} » à ${Math.round(a.transit.minutes)} min à pied`);
  for (const [key, has] of Object.entries(l.features)) if (has) pros.push(FEATURE_LABEL[key]);
  if (l.dpe && DPE_RANK[l.dpe] <= 2) pros.push(`Bonne performance énergétique (DPE ${l.dpe})`);

  if (c.budgetMax && l.price > c.budgetMax) cons.push(`Dépasse le budget de ${round((l.price / c.budgetMax - 1) * 100, 1)} %`);
  if (a.ratio != null && a.ratio > 1.05) cons.push(`Prix/m² ${Math.round((a.ratio - 1) * 100)} % au-dessus du marché`);
  if (a.school && a.school.minutes > c.school.maxMinutes) cons.push(`École la plus proche à ${Math.round(a.school.minutes)} min à pied`);
  if (a.transit && a.transit.minutes > c.transit.maxMinutes) cons.push(`Arrêt de transport le plus proche à ${Math.round(a.transit.minutes)} min à pied`);
  if (!l.dpe) cons.push('DPE non renseigné : à demander à l’annonceur');
  else if (DPE_RANK[l.dpe] >= 5) cons.push(`Classe énergétique ${l.dpe} : charges de chauffage probablement élevées`);
  return { pros, cons };
}

/** Score et analyse détaillée d'une annonce. */
export function scoreListing(l, c, ctx) {
  const pm2 = l.price / l.surface;
  const market = marketPm2(l, ctx.samples, { fallback: ctx.cityPm2 });
  const ratio = market ? pm2 / market : null;
  const near = describeProximity(l, c, ctx);
  const parts = {
    budget: budgetScore(l.price, c),
    price: ratio == null ? null : priceScore(ratio),
    school: near.school ? proximityScore(near.school.minutes, c.school.maxMinutes) : null,
    transit: near.transit ? proximityScore(near.transit.minutes, c.transit.maxMinutes) : null,
  };
  const analysis = {
    score: weightedScore(parts, c.weights),
    parts,
    pm2,
    market,
    ratio,
    pepite: ratio != null && ratio <= 0.9,
    ...near,
  };
  return { ...analysis, ...prosAndCons(l, c, analysis) };
}

/** Score d'un point de la carte (zone), selon les mêmes pondérations. */
export function scoreZone(point, c, ctx) {
  const market = marketPm2(point, ctx.samples, { radiusM: 500, minSamples: 3 });
  if (market == null) return null;
  const near = describeProximity(point, c, ctx);
  const parts = {
    budget: c.budgetMax ? budgetScore(market * (c.surfaceMin || 40), c) : null,
    price: priceScore(market / ctx.cityPm2),
    school: near.school ? proximityScore(near.school.minutes, c.school.maxMinutes) : null,
    transit: near.transit ? proximityScore(near.transit.minutes, c.transit.maxMinutes) : null,
  };
  return { score: weightedScore(parts, c.weights), parts, market, ...near };
}
