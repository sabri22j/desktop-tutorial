import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getStore, getPois } from '../lib/store/index.js';
import { buildCriteria, runSearch, scoreSingle } from '../lib/services/search.js';
import { collectSource } from '../lib/services/collector.js';
import { checkLink } from '../lib/services/links.js';
import { duplicateGroups, hideDuplicate } from '../lib/services/duplicates.js';
import { neighborhood } from '../lib/services/neighborhood.js';
import { sortListings } from '../lib/services/sort.js';
import { geocode, districtOf } from '../lib/data/cities.js';
import { DEMO_REFERENCE_DATE } from '../lib/data/demo.js';
import { SOURCES } from '../lib/connectors/sources.js';

const DAY = 86400000;

test('géocodage : ville, code postal, quartier', () => {
  assert.equal(geocode('Lyon').name, 'Lyon');
  assert.equal(geocode('33000').name, 'Bordeaux');
  assert.equal(geocode('Chartrons').name, 'Bordeaux');
  assert.equal(districtOf('Chartrons', geocode('Chartrons')), 'Chartrons');
  assert.equal(geocode('Paris'), null);
});

test('construction des critères depuis les filtres de l’accueil', () => {
  const c = buildCriteria({ ville: 'Lille', budgetMax: '300000', surface: '40', chambres: '2', type: 'maison', balcon: 'on' });
  assert.equal(c.city.name, 'Lille');
  assert.deepEqual(c.types, ['maison']);
  assert.equal(c.features.balcon, true);
  assert.equal(c.features.parking, false);
  assert.throws(() => buildCriteria({ ville: 'Atlantis' }), /introuvable/);
});

test('la recherche renvoie des annonces scorées, dédoublonnées et triables', async () => {
  const state = await getStore();
  const res = runSearch(state, buildCriteria({ ville: 'Lyon', budgetMax: '500000' }));
  assert.ok(res.stats.unique <= res.stats.inArea);
  for (const l of res.listings) {
    assert.ok(l.analysis.score >= 0 && l.analysis.score <= 100);
    assert.ok(['faible', 'moyenne', 'bonne'].includes(l.analysis.confidence.level));
  }
  const sorted = sortListings(res.listings, 'prix');
  for (let i = 1; i < sorted.length; i++) assert.ok(sorted[i - 1].price <= sorted[i].price);
});

test('une annonce de la base a une fiche scorée et un lien d’origine https', async () => {
  const state = await getStore();
  const l = [...state.listings.values()].find((x) => !x.hidden && !x.expiredAt);
  const a = scoreSingle(state, l);
  assert.ok(a.score >= 0);
  assert.match(l.url, /^https:\/\//);
});

test('collecte : une annonce absente d’un passage ultérieur est marquée expirée, puis rétablie si elle revient', async () => {
  const state = await getStore();
  const key = 'leboncoin';
  const before = [...state.listings.values()].filter((l) => l.source === key && !l.expiredAt).length;
  const run = await collectSource(state, key, { now: DEMO_REFERENCE_DATE + 2 * DAY });
  assert.equal(run.status, 'ok');
  assert.ok(run.expired > 0, 'des annonces sont expirées');
  const after = [...state.listings.values()].filter((l) => l.source === key && !l.expiredAt).length;
  assert.equal(before - run.expired, after);
  // Retour au passage de référence : toutes les annonces redeviennent visibles.
  await collectSource(state, key, { now: DEMO_REFERENCE_DATE });
  const restored = [...state.listings.values()].filter((l) => l.source === key && !l.expiredAt).length;
  assert.equal(restored, before);
});

test('collecte d’une source en mode lien : erreur explicite, sans effet sur la base', async () => {
  const state = await getStore();
  state.sources.set('custom-test', { id: 'custom-test', key: 'custom-test', name: 'Test', kind: 'agence', color: '#000', mode: 'lien', url: 'https://example.com' });
  const count = state.listings.size;
  const run = await collectSource(state, 'custom-test', { now: Date.now() });
  assert.equal(run.status, 'erreur');
  assert.equal(state.listings.size, count);
  state.sources.delete('custom-test');
});

test('vérification des liens : statut simulé et marquage des annonces introuvables', async () => {
  const state = await getStore();
  const l = [...state.listings.values()].find((x) => !x.hidden && !x.expiredAt);
  await checkLink(state, l.id, { now: Date.now() });
  assert.match(l.linkStatus, /\(simulation\)$|introuvable/);
  assert.ok(l.linkCheckedAt);
});

test('doublons : un doublon masqué disparaît de la recherche', async () => {
  const state = await getStore();
  const groups = duplicateGroups(state);
  assert.ok(groups.length > 0, 'des doublons sont détectés');
  const g = groups[0];
  const dupId = g.alsoOn[0].id;
  const before = state.listings.get(dupId);
  hideDuplicate(state, dupId, g.id);
  assert.equal(before.hidden, true);
  assert.equal(before.duplicateOf, g.id);
  const visibleIds = runSearch(state, buildCriteria({ ville: g.city, budgetMax: '900000' })).listings.map((l) => l.id);
  assert.ok(!visibleIds.includes(dupId));
});

test('analyse de quartier : comptages et lignes de synthèse', () => {
  const pois = getPois('Lyon');
  const center = { lat: 45.764, lng: 4.8357 };
  const nb = neighborhood(center, pois, 1000);
  assert.ok(nb.lines.length > 0);
  assert.equal(nb.travelTimeAvailable, false);
  assert.ok(nb.counts.transport >= 0);
});

test('chaque source déclare un nom, une couleur et un lien de redirection', () => {
  for (const [key, src] of Object.entries(SOURCES)) {
    assert.ok(src.name && src.color, key);
    assert.match(src.urlFor('1', 'achat', 'Lyon'), /^https:\/\//);
  }
});
