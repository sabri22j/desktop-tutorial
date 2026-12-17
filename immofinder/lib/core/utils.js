// Utilitaires purs (aucune dépendance au DOM : testables sous Node).

export const clamp = (x, min = 0, max = 1) => Math.min(max, Math.max(min, x));

export const round = (x, digits = 0) => {
  const f = 10 ** digits;
  return Math.round(x * f) / f;
};

export function median(values) {
  const v = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

export function slugify(text = '') {
  return String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export const capitalize = (s = '') => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
