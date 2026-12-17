// Doublons : propositions de regroupement, validées ensuite par un administrateur.
import { groupDuplicates } from '../core/dedupe.js';

export function duplicateGroups(state) {
  const active = [...state.listings.values()].filter((l) => !l.hidden && !l.expiredAt);
  return groupDuplicates(active).filter((g) => g.alsoOn.length > 0);
}

/** Masque une annonce qui double une autre (elle reste dans la base, pour traçabilité). */
export function hideDuplicate(state, duplicateId, primaryId) {
  const dup = state.listings.get(duplicateId);
  if (!dup || !state.listings.get(primaryId)) throw new Error('annonce introuvable');
  dup.hidden = true;
  dup.duplicateOf = primaryId;
}
