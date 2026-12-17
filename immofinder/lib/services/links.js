// Vérification des liens vers les annonces d'origine.
// En mode démo, les URL sont fictives : le résultat est simulé et étiqueté comme tel.
import { hashString } from '../core/rng.js';

export async function checkLink(state, listingId, { now = Date.now(), live = false } = {}) {
  const l = state.listings.get(listingId);
  if (!l) throw new Error('annonce introuvable');
  const src = state.sources.get(l.source);
  let status;
  if (!live || src?.mode === 'demo') {
    // Simulation déterministe : ~3 % des liens de démonstration sont « introuvables ».
    status = hashString(l.id) % 33 === 0 ? 'introuvable (simulation)' : 'ok (simulation)';
  } else {
    try {
      const res = await fetch(l.url, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(5000) });
      status = res.ok ? 'ok' : res.status === 404 || res.status === 410 ? 'introuvable' : `HTTP ${res.status}`;
    } catch {
      status = 'injoignable';
    }
  }
  l.linkStatus = status;
  l.linkCheckedAt = new Date(now).toISOString();
  if (status.startsWith('introuvable') && !l.expiredAt) l.expiredAt = now;
  return l;
}
