// Tris et filtres de classement proposés à l'utilisateur.
const pm2 = (l) => l.price / l.surface;
const dist = (hit) => (hit ? hit.distance : Infinity);

export const SORTS = {
  opportunite: { label: 'Meilleures opportunités', fn: (a, b) => b.analysis.score - a.analysis.score },
  prix: { label: 'Prix croissant', fn: (a, b) => a.price - b.price },
  pm2: { label: 'Prix au m² croissant', fn: (a, b) => pm2(a) - pm2(b) },
  transport: { label: 'Proche des transports', fn: (a, b) => dist(a.analysis.transit) - dist(b.analysis.transit) },
  ecole: { label: 'Proche des écoles', fn: (a, b) => dist(a.analysis.school) - dist(b.analysis.school) },
  surface: { label: 'Surface décroissante', fn: (a, b) => b.surface - a.surface },
  date: { label: 'Publication récente', fn: (a, b) => String(b.publishedAt ?? '').localeCompare(String(a.publishedAt ?? '')) },
};

export function sortListings(list, key = 'opportunite') {
  return [...list].sort(SORTS[key]?.fn ?? SORTS.opportunite.fn);
}
