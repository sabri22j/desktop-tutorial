// Collecte : récupère les annonces d'une source, les normalise, les enregistre et détecte les annonces expirées.
import { SOURCES } from '../connectors/sources.js';
import { buildListing } from '../core/normalize.js';
import { demoCity, DEMO_REFERENCE_DATE } from '../data/demo.js';
import { hashString } from '../core/rng.js';

const DAY = 86400000;

const uid = () => Math.random().toString(36).slice(2, 10);
const MAX_ERRORS_KEPT = 20;

/** Données brutes d'une source pour une ville. Les adaptateurs réels seront ajoutés ici. */
async function fetchRaw(src, cityName, now) {
  if (src.mode === 'demo') {
    const items = demoCity(cityName)?.raw[src.key] ?? [];
    // Simulation : après la collecte de référence, ~4 % des annonces ont été retirées par leur site.
    if (now > DEMO_REFERENCE_DATE + DAY) {
      return items.filter((raw) => hashString(String(raw.ad_id ?? raw.id ?? raw.reference ?? raw.idAnnonce ?? raw.annonceId ?? raw.ref ?? raw.sourceId ?? '')) % 25 !== 0);
    }
    return items;
  }
  throw new Error(`aucun adaptateur de collecte pour « ${src.name} » (source enregistrée en mode lien)`);
}

/**
 * Collecte une source. `now` est un horodatage en millisecondes.
 * Une annonce de cette source non revue lors d'une collecte réussie est marquée expirée.
 */
export async function collectSource(state, sourceId, { now = Date.now(), cities = null } = {}) {
  const src = state.sources.get(sourceId);
  if (!src) throw new Error(`source inconnue : ${sourceId}`);
  const cityNames = cities ?? [...new Set([...state.cityNames])];
  const run = {
    id: uid(), sourceId, sourceName: src.name, startedAt: new Date(now).toISOString(), finishedAt: null,
    status: 'ok', fetched: 0, created: 0, updated: 0, rejected: 0, expired: 0, errors: [],
  };

  let raws = [];
  try {
    for (const city of cityNames) {
      const items = await fetchRaw(src, city, now);
      raws.push(...items);
    }
  } catch (err) {
    run.status = 'erreur';
    run.errors.push(err.message);
    finish(state, src, run, now);
    return run;
  }

  const normalizer = SOURCES[src.key];
  const seen = new Set();
  for (const raw of raws) {
    run.fetched++;
    try {
      const l = buildListing(src.key, src, normalizer.normalize(raw));
      l.url = normalizer.urlFor(l.sourceId, l.transaction, l.city);
      const demo = raw.__demo ?? {};
      l.description = demo.description ?? null;
      l.photos = demo.photos ?? (l.image ? [l.image] : []);
      l.publishedAt = demo.publishedAt ?? null;
      l.district = demo.district ?? null;
      const prev = state.listings.get(l.id);
      state.listings.set(l.id, {
        ...l,
        firstSeenAt: prev?.firstSeenAt ?? now,
        lastSeenAt: now,
        expiredAt: null,
        hidden: prev?.hidden ?? false,
        duplicateOf: prev?.duplicateOf ?? null,
        linkStatus: prev?.linkStatus ?? 'non vérifié',
        linkCheckedAt: prev?.linkCheckedAt ?? null,
      });
      seen.add(l.id);
      if (prev) run.updated++;
      else run.created++;
    } catch (err) {
      run.rejected++;
      if (run.errors.length < MAX_ERRORS_KEPT) run.errors.push(`annonce rejetée : ${err.message}`);
    }
  }

  for (const l of state.listings.values()) {
    if (l.source === src.key && !seen.has(l.id) && !l.expiredAt) {
      l.expiredAt = now;
      run.expired++;
    }
  }

  finish(state, src, run, now);
  return run;
}

function finish(state, src, run, now) {
  run.finishedAt = new Date(now).toISOString();
  src.lastRunAt = run.finishedAt;
  src.lastStatus = run.status === 'ok' && run.rejected === 0 ? 'ok' : run.status === 'ok' ? 'partiel' : 'erreur';
  state.runs.unshift(run);
  state.runs.splice(200);
}
