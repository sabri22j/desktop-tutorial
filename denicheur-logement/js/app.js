// Contrôleur de l'interface : lit les critères, lance l'analyse, affiche les résultats et gère alertes et favoris.
import { SOURCES } from './connectors/sources.js';
import { DEFAULT_CRITERIA, resolveCriteria } from './core/criteria.js';
import { computeZones } from './core/zones.js';
import { ALERT_MIN_SCORE, PRESETS } from './core/scoring.js';
import { publishNewListings } from './data/mock-backend.js';
import { analyze, invalidateCache, loadListings } from './services/aggregator.js';
import { loadState, saveState } from './state/store.js';
import { MapView } from './ui/map.js';
import * as R from './ui/render.js';
import { searchLinks } from './connectors/deeplinks.js';

const $ = (sel) => document.querySelector(sel);
const els = {
  form: $('#filters'),
  summary: $('#summary'),
  sources: $('#sources'),
  zones: $('#zones-panel'),
  status: $('#status'),
  results: $('#results'),
  sort: $('#sort'),
  onlyFav: $('#only-fav'),
  detail: $('#detail'),
  detailBody: $('#detail-body'),
  alerts: $('#alerts'),
  alertsBody: $('#alerts-body'),
  alertsCount: $('#alerts-count'),
  toast: $('#toast'),
};

const state = loadState();
const ui = { layers: { zones: true, schools: true, transit: true }, selected: null };
const freshByAlert = new Map(); // alerte id → annonces nouvelles de la dernière vérification
let dataset = null;
let result = null;
let criteria = null;
let zones = [];
let reqId = 0;
let debounce = 0;

const SORTERS = {
  score: (a, b) => b.analysis.score - a.analysis.score,
  prix: (a, b) => a.price - b.price,
  pm2: (a, b) => a.price / a.surface - b.price / b.surface,
  surface: (a, b) => b.surface - a.surface,
  distance: (a, b) => a.distanceKm - b.distanceKm,
};

// ---------- Formulaire ----------

const field = (name) => els.form.elements.namedItem(name);
const numOrNull = (v) => (v === '' || v == null ? null : Number(v));

function readForm() {
  const fd = new FormData(els.form);
  return {
    location: String(fd.get('location') ?? '').trim(),
    radiusKm: Number(fd.get('radiusKm')),
    transaction: fd.get('transaction'),
    budgetMin: numOrNull(fd.get('budgetMin')),
    budgetMax: numOrNull(fd.get('budgetMax')),
    surfaceMin: numOrNull(fd.get('surfaceMin')),
    roomsMin: numOrNull(fd.get('roomsMin')),
    types: fd.getAll('types'),
    features: Object.fromEntries(['balcon', 'jardin', 'parking', 'ascenseur'].map((k) => [k, fd.getAll('features').includes(k)])),
    dpeMax: fd.get('dpeMax'),
    school: { enabled: fd.has('schoolEnabled'), levels: fd.getAll('schoolLevels'), maxMinutes: Number(fd.get('schoolMax')) },
    transit: { enabled: fd.has('transitEnabled'), maxMinutes: Number(fd.get('transitMax')) },
    priority: fd.get('priority'),
  };
}

function writeForm(c) {
  const setChecks = (name, values) => {
    for (const box of els.form.querySelectorAll(`[name="${name}"]`)) box.checked = values.includes(box.value);
  };
  field('location').value = c.location;
  field('radiusKm').value = c.radiusKm;
  els.form.querySelector(`[name="transaction"][value="${c.transaction}"]`).checked = true;
  field('budgetMin').value = c.budgetMin ?? '';
  field('budgetMax').value = c.budgetMax ?? '';
  field('surfaceMin').value = c.surfaceMin ?? '';
  field('roomsMin').value = c.roomsMin ?? '';
  setChecks('types', c.types);
  setChecks('features', Object.keys(c.features).filter((k) => c.features[k]));
  field('dpeMax').value = c.dpeMax;
  field('schoolEnabled').checked = c.school.enabled;
  setChecks('schoolLevels', c.school.levels);
  field('schoolMax').value = c.school.maxMinutes;
  field('transitEnabled').checked = c.transit.enabled;
  field('transitMax').value = c.transit.maxMinutes;
  field('priority').value = c.priority;
  updateLabels();
}

function updateLabels() {
  $('#radius-out').textContent = `${field('radiusKm').value.replace('.', ',')} km`;
  $('#school-out').textContent = `${field('schoolMax').value} min`;
  $('#transit-out').textContent = `${field('transitMax').value} min`;
}

function onFormInput(e) {
  updateLabels();
  if (e.target.name === 'transaction') {
    // Ajuste le budget par défaut quand on passe de l'achat à la location (et inversement).
    const max = numOrNull(field('budgetMax').value);
    if (e.target.value === 'location' && max > 10000) field('budgetMax').value = 1500;
    if (e.target.value === 'achat' && max !== null && max < 10000) field('budgetMax').value = 350000;
  }
  clearTimeout(debounce);
  debounce = setTimeout(refresh, 250);
}

// ---------- Recherche ----------

async function refresh() {
  const raw = readForm();
  let resolved;
  try {
    resolved = resolveCriteria(raw);
  } catch (err) {
    els.status.innerHTML = `<p class="error">${R.esc(err.message)}</p>`;
    return;
  }
  state.criteria = raw;
  saveState(state);

  const id = ++reqId;
  if (!dataset || dataset.city.name !== resolved.city.name || !dataset.sourceStatus) {
    els.status.innerHTML = '<p class="muted">Interrogation des sources…</p>';
  }
  try {
    const data = await loadListings(resolved.city, state.sources, { latencyMs: 280 });
    if (id !== reqId) return;
    dataset = data;
  } catch (err) {
    els.status.innerHTML = `<p class="error">Échec de la recherche : ${R.esc(err.message)}</p>`;
    return;
  }

  criteria = resolved;
  result = analyze(criteria, dataset);
  zones = computeZones(criteria, result.ctx);
  renderAll();
}

// ---------- Rendu ----------

function sortedFiltered() {
  let list = result.listings.filter((l) => !els.onlyFav.checked || state.favorites.includes(l.id));
  list = [...list].sort(SORTERS[els.sort.value] ?? SORTERS.score);
  return list;
}

function renderAll() {
  renderSources();
  renderSummary();
  renderResults();
  els.zones.innerHTML = R.renderZonesPanel(zones);
  $('#search-links').innerHTML = R.renderSearchLinks(searchLinks(criteria));
  renderStatus();
  renderMap();
  els.alertsCount.textContent = state.searches.length;
}

function renderSources() {
  els.sources.innerHTML = R.renderSources(SOURCES, dataset, state.sources);
}

function renderSummary() {
  const s = result.stats;
  const pepites = result.listings.filter((l) => l.analysis.pepite).length;
  els.summary.innerHTML = `<b>${s.matched}</b> annonce${s.matched > 1 ? 's' : ''} compatible${s.matched > 1 ? 's' : ''}
    <span class="muted">sur ${s.unique} bien${s.unique > 1 ? 's' : ''} uniques (${s.fetched} annonces reçues) · ${pepites} pépite${pepites > 1 ? 's' : ''} · ${zones.length} cellule${zones.length > 1 ? 's' : ''} recommandée${zones.length > 1 ? 's' : ''}</span>`;
}

function renderStatus() {
  const failed = result.sourceStatus.filter((s) => !s.ok && state.sources.includes(s.key));
  const rejected = result.sourceStatus.reduce((n, s) => n + (s.rejected || 0), 0);
  const msgs = [];
  if (failed.length) msgs.push(`<p class="error">Source${failed.length > 1 ? 's' : ''} indisponible${failed.length > 1 ? 's' : ''} : ${failed.map((f) => R.esc(f.name)).join(', ')}. Les autres résultats sont affichés.</p>`);
  if (rejected) msgs.push(`<p class="muted">${rejected} annonce(s) incomplète(s) ignorée(s).</p>`);
  if (!state.sources.length) msgs.push('<p class="error">Activez au moins une source.</p>');
  els.status.innerHTML = msgs.join('');
}

function renderResults() {
  const list = sortedFiltered();
  if (!list.length) {
    const hint = els.onlyFav.checked
      ? 'Aucun favori dans ces résultats.'
      : 'Aucune annonce ne correspond à tous les critères. Élargissez le rayon, le budget ou retirez un équipement obligatoire.';
    els.results.innerHTML = `<div class="empty"><p>${hint}</p></div>`;
    return;
  }
  els.results.innerHTML = list
    .map((l) => R.renderCard(l, { favorite: state.favorites.includes(l.id) }))
    .join('');
}

function renderMap() {
  if (!mapView.available || !result) return;
  mapView.update({
    criteria,
    listings: result.listings,
    zones,
    schools: result.ctx.schools,
    transit: result.ctx.transit,
    layers: ui.layers,
  });
}

function findListing(id) {
  return result?.listings.find((l) => l.id === id) ?? [...freshByAlert.values()].flat().find((l) => l.id === id);
}

function openDetail(id) {
  const l = findListing(id);
  if (!l) return;
  ui.selected = id;
  renderDetailContent();
  if (!els.detail.open) els.detail.showModal();
}

function renderDetailContent() {
  const l = findListing(ui.selected);
  if (!l) return;
  els.detailBody.innerHTML = R.renderDetail(l, { favorite: state.favorites.includes(l.id), criteria });
}

function toggleFavorite(id) {
  const i = state.favorites.indexOf(id);
  if (i >= 0) state.favorites.splice(i, 1);
  else state.favorites.push(id);
  saveState(state);
  renderResults();
  if (ui.selected === id && els.detail.open) renderDetailContent();
  if (els.onlyFav.checked) renderSummary();
}

// ---------- Alertes ----------

function saveAlert() {
  if (!result) return;
  const raw = readForm();
  const seenIds = result.listings.filter((l) => l.analysis.score >= ALERT_MIN_SCORE).map((l) => l.id);
  const budget = raw.budgetMax ? ` · ≤ ${R.eur(raw.budgetMax)}` : '';
  const name = `${raw.transaction === 'achat' ? 'Achat' : 'Location'} · ${raw.location} · ${raw.radiusKm} km${budget}`;
  state.searches.push({ id: crypto.randomUUID?.() ?? String(Date.now()), name, raw, createdAt: Date.now(), seenIds, lastCheckedAt: null });
  saveState(state);
  els.alertsCount.textContent = state.searches.length;
  showToast('Alerte enregistrée. Vous serez prévenu des nouvelles annonces compatibles.');
}

async function checkAlert(search) {
  let c;
  try {
    c = resolveCriteria(search.raw);
  } catch (err) {
    showToast(err.message);
    return [];
  }
  const data = await loadListings(c.city, state.sources);
  const res = analyze(c, data);
  const matches = res.listings.filter((l) => l.analysis.score >= ALERT_MIN_SCORE);
  const seen = new Set(search.seenIds);
  const fresh = matches.filter((l) => !seen.has(l.id));
  search.seenIds = [...new Set([...search.seenIds, ...matches.map((l) => l.id)])];
  search.lastCheckedAt = Date.now();
  freshByAlert.set(search.id, fresh);
  return fresh;
}

async function checkAllAlerts() {
  let total = 0;
  for (const s of state.searches) {
    const fresh = await checkAlert(s);
    total += fresh.length;
    if (fresh.length && 'Notification' in window && Notification.permission === 'granted') {
      new Notification(`${fresh.length} nouvelle(s) annonce(s) · ${s.name}`, { body: 'Ouvrez Dénicheur de logement pour les voir.' });
    }
  }
  saveState(state);
  renderAlerts();
  return total;
}

function renderAlerts() {
  const fresh = {};
  for (const s of state.searches) fresh[s.id] = freshByAlert.get(s.id) ?? [];
  els.alertsBody.innerHTML = R.renderAlerts(state.searches, fresh);
  els.alertsCount.textContent = state.searches.length;
  const notif = $('#notif');
  notif.hidden = !('Notification' in window) || Notification.permission === 'granted';
}

// ---------- Divers ----------

let toastTimer = 0;
function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('show'), 3800);
}

function setView(tab) {
  document.body.dataset.view = tab;
  for (const b of document.querySelectorAll('.mobile-tabs button')) b.classList.toggle('active', b.dataset.tab === tab);
  if (tab === 'map') mapView.invalidate();
}

// ---------- Carte ----------

const mapView = new MapView($('#map'), {
  onSelect: (id) => openDetail(id),
  onFallback: () => {
    $('#map').innerHTML = '<div class="map-fallback"><p>La carte nécessite une connexion internet (Leaflet et OpenStreetMap).</p><p>La liste et les fiches restent disponibles.</p></div>';
  },
});

// ---------- Événements ----------

els.form.addEventListener('input', onFormInput);
els.form.addEventListener('change', onFormInput);
els.form.addEventListener('submit', (e) => {
  e.preventDefault();
  refresh();
});
els.sort.addEventListener('change', renderResults);
els.onlyFav.addEventListener('change', () => {
  renderResults();
  renderSummary();
});

const onCardClick = (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  if (btn.dataset.action === 'detail') openDetail(btn.dataset.id);
  if (btn.dataset.action === 'fav') toggleFavorite(btn.dataset.id);
};
els.results.addEventListener('click', onCardClick);
els.detailBody.addEventListener('click', onCardClick);
els.alertsBody.addEventListener('click', async (e) => {
  const action = e.target.closest('[data-alert-action]');
  if (action) {
    const id = action.closest('.alert').dataset.id;
    const search = state.searches.find((s) => s.id === id);
    if (!search) return;
    if (action.dataset.alertAction === 'remove') {
      state.searches = state.searches.filter((s) => s.id !== id);
      freshByAlert.delete(id);
      saveState(state);
      renderAlerts();
    } else {
      action.disabled = true;
      const fresh = await checkAlert(search);
      saveState(state);
      renderAlerts();
      showToast(fresh.length ? `${fresh.length} nouvelle(s) annonce(s) compatible(s).` : 'Aucune nouvelle annonce compatible.');
    }
    return;
  }
  onCardClick(e);
});

els.sources.addEventListener('click', (e) => {
  const chip = e.target.closest('[data-source]');
  if (!chip) return;
  const key = chip.dataset.source;
  state.sources = state.sources.includes(key) ? state.sources.filter((k) => k !== key) : [...state.sources, key];
  saveState(state);
  refresh();
});

els.zones.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-zone]');
  if (btn) mapView.focusZone(zones[Number(btn.dataset.zone)]);
});

document.querySelectorAll('[data-layer]').forEach((box) =>
  box.addEventListener('change', () => {
    ui.layers[box.dataset.layer] = box.checked;
    renderMap();
  }),
);

$('#reset-filters').addEventListener('click', () => {
  writeForm(DEFAULT_CRITERIA);
  refresh();
});

$('#save-alert').addEventListener('click', saveAlert);

$('#open-alerts').addEventListener('click', () => {
  renderAlerts();
  els.alerts.showModal();
});

$('#simulate').addEventListener('click', async () => {
  if (!criteria) return;
  const created = publishNewListings(criteria.city);
  invalidateCache();
  await refresh();
  const total = await checkAllAlerts();
  showToast(`${created} nouvelles annonces publiées (simulation). ${total} compatible(s) détectée(s).`);
});

$('#notif').addEventListener('click', async () => {
  if (!('Notification' in window)) return;
  await Notification.requestPermission();
  renderAlerts();
});

document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
document.querySelectorAll('.mobile-tabs button').forEach((b) => b.addEventListener('click', () => setView(b.dataset.tab)));

// ---------- Démarrage ----------

writeForm(state.criteria ?? DEFAULT_CRITERIA);
els.sort.value = 'score';
setView('list');
refresh();
