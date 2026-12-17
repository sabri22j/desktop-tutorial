// Gazetteer local : villes couvertes par les données de démonstration.
// En production, remplacer par l'API Adresse (api-adresse.data.gouv.fr).
import { slugify } from '../core/utils.js';

export const CITIES = [
  { name: 'Lyon', zip: '69000', dept: '69', lat: 45.764, lng: 4.8357 },
  { name: 'Lille', zip: '59000', dept: '59', lat: 50.6292, lng: 3.0573 },
  { name: 'Bordeaux', zip: '33000', dept: '33', lat: 44.8378, lng: -0.5792 },
  { name: 'Nantes', zip: '44000', dept: '44', lat: 47.2184, lng: -1.5536 },
];

/** Recherche par nom de ville (partiel, sans accents) ou par code postal (département). */
export function geocode(text = '') {
  const q = slugify(text);
  if (!q) return null;
  if (/^\d{2,5}$/.test(q)) return CITIES.find((c) => c.dept === q.slice(0, 2)) ?? null;
  return (
    CITIES.find((c) => slugify(c.name) === q) ??
    CITIES.find((c) => slugify(c.name).startsWith(q)) ??
    null
  );
}
