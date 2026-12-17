import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseNumber, normalizeTransaction, normalizeType, normalizeDpe, buildListing } from '../js/core/normalize.js';
import { groupDuplicates } from '../js/core/dedupe.js';
import { distanceM, offsetM, walkMinutes } from '../js/core/geo.js';
import { marketPm2 } from '../js/core/market.js';
import { DEFAULT_CRITERIA, resolveCriteria } from '../js/core/criteria.js';
import { passesFilters, scoreListing, weightedScore, proximityScore, budgetScore, PRESETS } from '../js/core/scoring.js';
import { computeZones } from '../js/core/zones.js';
import { analyze, loadListings } from '../js/services/aggregator.js';
import { CITIES, geocode } from '../js/data/cities.js';
import { getCityData } from '../js/data/mock-backend.js';
import { createConnectors } from '../js/connectors/connectors.js';
import { SOURCES } from '../js/connectors/sources.js';

const LYON = CITIES[0];
const center = { lat: LYON.lat, lng: LYON.lng };

// ---------- Normalisation ----------

test('parseNumber lit les formats des sites (espaces, €, virgule décimale)', () => {
  assert.equal(parseNumber('285 000 €'), 285000);
  assert.equal(parseNumber('285\u202f000 €'), 285000);
  assert.equal(parseNumber('54 m²'), 54);
  assert.equal(parseNumber('45,7640'), 45.764);
  assert.equal(parseNumber('-0,5792'), -0.5792);
  assert.equal(parseNumber(''), null);
  assert.equal(parseNumber(undefined), null);
});

test('normalizeTransaction et normalizeType acceptent les libellés des sources', () => {
  assert.equal(normalizeTransaction('Vente'), 'achat');
  assert.equal(normalizeTransaction('buy'), 'achat');
  assert.equal(normalizeTransaction('sale'), 'achat');
  assert.equal(normalizeTransaction('Location'), 'location');
  assert.equal(normalizeTransaction('rental'), 'location');
  assert.equal(normalizeTransaction('inconnu'), null);
  assert.equal(normalizeType('Appartement'), 'appartement');
  assert.equal(normalizeType('Maison / villa'), 'maison');
  assert.equal(normalizeType('Studio'), 'studio');
  assert.equal(normalizeDpe('classe C'), 'C');
  assert.equal(normalizeDpe(''), null);
});

test('buildListing rejette une annonce incomplète avec le motif', () => {
  assert.throws(() => buildListing('x', { name: 'X', kind: 'portail', color: '#000' }, { sourceId: '1', transaction: 'achat', type: 'maison', price: 0, surface: 50, lat: 1, lng: 1 }), /prix/);
});

// ---------- Géographie & marché ----------

test('distanceM et walkMinutes sont cohérents', () => {
  const p = offsetM(center, 800, 0);
  assert.ok(Math.abs(distanceM(center, p) - 800) < 2);
  assert.equal(walkMinutes(800), 10);
});

test('marketPm2 utilise la médiane locale, sinon le repli', () => {
  const samples = [1, 2, 3].map((i) => ({ ...offsetM(center, i * 10, 0), pm2: 4000 + i * 100 }));
  assert.equal(marketPm2(center, samples, { fallback: 999 }), 4200);
  assert.equal(marketPm2(offsetM(center, 50000, 0), samples, { fallback: 999 }), 999);
});

// ---------- Déduplication ----------

test('groupDuplicates regroupe un même bien publié sur deux sites', () => {
  const base = { transaction: 'achat', surface: 60, rooms: 3, price: 300000, lat: center.lat, lng: center.lng };
  const a = { ...base, id: 'leboncoin:1', source: 'leboncoin', url: 'u1', sourceName: 'Leboncoin', sourceColor: '#f00' };
  const b = { ...base, id: 'orpi:9', source: 'orpi', price: 302000, lat: center.lat + 0.00002, url: 'u2', sourceName: 'Orpi', sourceColor: '#0f0' };
  const c = { ...base, id: 'orpi:10', source: 'orpi', lat: center.lat + 0.01, url: 'u3', sourceName: 'Orpi', sourceColor: '#0f0' }; // autre bien, environ 1,1 km plus au nord
  const groups = groupDuplicates([a, b, c]);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].id, 'leboncoin:1');
  assert.deepEqual(groups[0].alsoOn.map((o) => o.id), ['orpi:9']);
});

test('groupDuplicates ne fusionne pas deux annonces d’une même source', () => {
  const base = { transaction: 'achat', surface: 60, rooms: 3, price: 300000, lat: center.lat, lng: center.lng, source: 'orpi' };
  assert.equal(groupDuplicates([{ ...base, id: 'orpi:1' }, { ...base, id: 'orpi:2' }]).length, 2);
});

// ---------- Filtres & scores ----------

const criteria = resolveCriteria({ ...DEFAULT_CRITERIA, location: 'Lyon' });

function listing(overrides = {}) {
  return {
    id: 'test:1', source: 'test', transaction: 'achat', type: 'appartement', price: 280000, surface: 60, rooms: 3,
    lat: center.lat, lng: center.lng, dpe: 'C', features: { balcon: false, jardin: false, parking: false, ascenseur: false },
    ...overrides,
  };
}

test('passesFilters applique type, surface, budget (+10 % toléré), équipements et DPE', () => {
  assert.equal(passesFilters(listing(), criteria), true);
  assert.equal(passesFilters(listing({ type: 'maison' }), { ...criteria, types: ['appartement'] }), false);
  assert.equal(passesFilters(listing({ surface: 20 }), criteria), false);
  assert.equal(passesFilters(listing({ price: 380000 }), criteria), true, 'dans la tolérance de 10 %');
  assert.equal(passesFilters(listing({ price: 400000 }), criteria), false);
  assert.equal(passesFilters(listing(), { ...criteria, features: { ...criteria.features, balcon: true } }), false);
  assert.equal(passesFilters(listing({ dpe: 'G' }), { ...criteria, dpeMax: 'D' }), false);
  assert.equal(passesFilters(listing({ dpe: null }), { ...criteria, dpeMax: 'D' }), true, 'DPE absent : pas exclu');
  assert.equal(passesFilters(listing({ transaction: 'location' }), criteria), false);
});

test('proximityScore et budgetScore décroissent hors des seuils', () => {
  assert.equal(proximityScore(5, 10), 1);
  assert.equal(proximityScore(15, 10), 0.5);
  assert.equal(proximityScore(40, 10), 0);
  assert.equal(budgetScore(350000, { budgetMax: 350000 }), 1);
  assert.ok(Math.abs(budgetScore(367500, { budgetMax: 350000 }) - 0.5) < 1e-9);
});

test('weightedScore ignore les critères absents', () => {
  assert.equal(weightedScore({ budget: 1, price: null, school: 0, transit: 1 }, { budget: 1, price: 5, school: 1, transit: 1 }), 67);
});

test('scoreListing : une annonce bon marché est une pépite et obtient un bon score', () => {
  const ctx = { samples: [1, 2, 3, 4].map((i) => ({ ...offsetM(center, i * 40, 0), pm2: 5000 })), cityPm2: 5000, schools: [{ id: 's', level: 'primaire', name: 'École', ...offsetM(center, 0, 200) }], transit: [{ id: 't', kind: 'metro', name: 'Métro 1', ...offsetM(center, 0, 300) }] };
  const cheap = listing({ price: 60 * 4000 }); // 4 000 €/m² contre 5 000 € de marché
  const a = scoreListing(cheap, criteria, ctx);
  assert.equal(a.pepite, true);
  assert.ok(a.score >= 90, `score attendu ≥ 90, obtenu ${a.score}`);
  assert.ok(a.pros.some((p) => p.includes('sous le marché')));
});

test('scoreListing : le dépassement de budget apparaît dans les points de vigilance', () => {
  const ctx = { samples: [], cityPm2: 5000, schools: [], transit: [] };
  const a = scoreListing(listing({ price: 360000 }), criteria, ctx);
  assert.ok(a.cons.some((c) => c.startsWith('Dépasse le budget')));
});

test('les pondérations des priorités sont celles attendues', () => {
  assert.ok(PRESETS.transports.weights.transit > PRESETS.transports.weights.school);
  assert.ok(PRESETS.ecoles.weights.school > PRESETS.ecoles.weights.transit);
  assert.ok(PRESETS.prix.weights.price > PRESETS.equilibre.weights.price);
});

// ---------- Villes & critères ----------

test('geocode : ville, préfixe et code postal', () => {
  assert.equal(geocode('lyon').name, 'Lyon');
  assert.equal(geocode('Bord').name, 'Bordeaux');
  assert.equal(geocode('59000').name, 'Lille');
  assert.equal(geocode('75001'), null);
});

test('resolveCriteria lève une erreur pour une ville inconnue', () => {
  assert.throws(() => resolveCriteria({ ...DEFAULT_CRITERIA, location: 'Atlantis' }), /introuvable/);
});

// ---------- Connecteurs & données de démonstration ----------

test('toutes les annonces fictives se normalisent sans rejet (aller-retour mock → modèle commun)', () => {
  for (const city of CITIES) {
    const data = getCityData(city);
    for (const connector of createConnectors()) {
      const raws = data.raw[connector.key];
      assert.ok(raws.length > 0, `${connector.key} vide pour ${city.name}`);
      for (const raw of raws) {
        const l = connector.normalize(raw);
        assert.ok(l.url.startsWith('https://'), 'lien d’origine absent');
      }
    }
  }
});

test('les données fictives sont reproductibles (même graine, mêmes annonces)', () => {
  const ids = () => getCityData(LYON).raw.leboncoin.map((r) => r.ad_id).join(',');
  assert.equal(ids(), ids());
});

test('chaque source a une couleur, un nom et une URL de redirection', () => {
  for (const [key, src] of Object.entries(SOURCES)) {
    assert.ok(src.name && src.color && src.kind, key);
    assert.match(src.urlFor('123', 'achat', 'Lyon'), /^https:\/\//);
  }
});

test('analyse de bout en bout : résultats triés, scores dans 0–100, zones triées', async () => {
  const keys = Object.keys(SOURCES);
  const data = await loadListings(LYON, keys, { latencyMs: 0 });
  const res = analyze(criteria, data);
  assert.ok(res.stats.fetched > 100, 'des annonces sont reçues');
  assert.ok(res.stats.unique < res.stats.fetched, 'la déduplication retire des doublons');
  assert.ok(res.listings.length > 0, 'des annonces correspondent');
  for (const l of res.listings) {
    assert.ok(l.analysis.score >= 0 && l.analysis.score <= 100);
    assert.ok(l.distanceKm <= criteria.radiusKm);
    assert.equal(l.transaction, 'achat');
  }
  const zones = computeZones(criteria, res.ctx);
  assert.ok(zones.length > 0, 'des zones recommandées sont trouvées');
  for (let i = 1; i < zones.length; i++) assert.ok(zones[i - 1].score >= zones[i].score);
  assert.ok(zones.every((z) => z.score >= 55));
});

test('une source en panne n’empêche pas les autres résultats', async () => {
  const data = await loadListings(LYON, ['leboncoin', 'seloger'], { latencyMs: 0 });
  const broken = { ...data, sourceStatus: [...data.sourceStatus, { key: 'x', name: 'X', ok: false, count: 0, rejected: 0, error: 'HTTP 503' }] };
  const res = analyze(criteria, broken);
  assert.equal(res.sourceStatus.filter((s) => !s.ok).length, 1);
  assert.ok(res.stats.fetched > 0, 'les sources valides restent exploitables');
});

import { searchLinks } from '../js/connectors/deeplinks.js';

test('les liens de recherche reprennent ville, budget et surface, et sont en https', () => {
  const links = searchLinks(criteria);
  assert.equal(links.length, 6);
  for (const l of links) {
    assert.match(l.url, /^https:\/\//);
    assert.ok(l.url.includes(encodeURIComponent('Lyon')) || l.url.includes('lyon'), l.name);
  }
  assert.ok(links.find((l) => l.key === 'bienici').url.includes('prix-max=350000'));
});
