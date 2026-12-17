import { test } from 'node:test';
import assert from 'node:assert/strict';
import { locationValue, dealVerdict, proximityPoints, LOCATION_PARTS } from '../lib/services/location.js';
import { validatePublication, createPublication } from '../lib/services/publish.js';
import { getStore } from '../lib/store/index.js';
import { runSearch, buildCriteria } from '../lib/services/search.js';
import { offsetM } from '../lib/core/geo.js';

const LYON = { lat: 45.764, lng: 4.8357 };

test('les pondérations de l’emplacement totalisent 100', () => {
  assert.equal(LOCATION_PARTS.reduce((s, p) => s + p.weight, 0), 100);
});

test('proximité : pleins points sous 5 min, zéro au-delà de 20 min', () => {
  assert.equal(proximityPoints(3), 1);
  assert.equal(proximityPoints(20), 0);
  assert.ok(Math.abs(proximityPoints(12.5) - 0.5) < 1e-9);
});

test('valeur de l’emplacement : un transport à 2 min et une école à 5 min donnent le maximum partiel', () => {
  const home = { ...LYON };
  const pois = [
    { category: 'transport', name: 'Bus 1', ...offsetM(home, 160, 0) },  // 2 min
    { category: 'ecole', name: 'École A', ...offsetM(home, 0, 400) },     // 5 min
  ];
  const v = locationValue(home, pois);
  const transport = v.parts.find((p) => p.category === 'transport');
  const ecole = v.parts.find((p) => p.category === 'ecole');
  assert.equal(transport.points, 30);
  assert.equal(ecole.points, 25);
  assert.ok(v.total >= 55 && v.total <= 60, `total ${v.total}`);
});

test('valeur de l’emplacement : aucun équipement à proximité donne 0', () => {
  const v = locationValue(LYON, []);
  assert.equal(v.total, 0);
  assert.ok(v.parts.every((p) => p.nearest === null));
});

test('verdict : bonne affaire seulement si prix nettement sous le marché et bon emplacement', () => {
  assert.equal(dealVerdict(0.85, 70).tone, 'good');
  assert.equal(dealVerdict(0.85, 20).tone, 'ok');
  assert.equal(dealVerdict(1.1, 90).tone, 'warn');
  assert.equal(dealVerdict(null, 90).tone, 'neutral');
});

test('publication : validation des champs obligatoires', () => {
  const ok = { title: 'T3 lumineux', transaction: 'achat', type: 'appartement', price: 250000, surface: 60, rooms: 3, city: 'Lyon' };
  assert.equal(validatePublication(ok).city.name, 'Lyon');
  assert.throws(() => validatePublication({ ...ok, price: 0 }), /Prix/);
  assert.throws(() => validatePublication({ ...ok, city: 'Paris' }), /non couverte/);
  assert.throws(() => validatePublication({ ...ok, title: 'ab' }), /Titre/);
});

test('publication : l’annonce publiée apparaît dans la recherche de sa ville', async () => {
  const state = await getStore();
  const listing = createPublication(state, { title: 'Test publication', transaction: 'achat', type: 'studio', price: 90000, surface: 25, rooms: 1, city: 'Nantes', description: 'Test', dpe: 'C', features: {} }, { id: 'u-claire' });
  assert.equal(listing.source, 'particulier');
  const res = runSearch(state, buildCriteria({ ville: 'Nantes', budgetMax: '200000', type: 'studio' }));
  assert.ok(res.listings.some((l) => l.id === listing.id), 'la publication est trouvée');
  const found = res.listings.find((l) => l.id === listing.id);
  assert.ok(found.analysis.location.total >= 0);
  assert.ok(found.analysis.verdict.label.length > 0);
});

test('le nom de la ville n’est pas pris pour un quartier', async () => {
  const { districtOf, geocode } = await import('../lib/data/cities.js');
  assert.equal(districtOf('Nantes', geocode('Nantes')), null);
  assert.equal(districtOf('Chartrons', geocode('Chartrons')), 'Chartrons');
});
