// Villes couvertes par les données de démonstration, avec quartiers pour la recherche par quartier.
import { slugify } from '../core/utils.js';

export const CITIES = [
  { name: 'Lyon', zip: '69000', dept: '69', lat: 45.764, lng: 4.8357, districts: ['Presqu’île', 'Croix-Rousse', 'Guillotière', 'Confluence', 'Part-Dieu', 'Vieux Lyon'] },
  { name: 'Lille', zip: '59000', dept: '59', lat: 50.6292, lng: 3.0573, districts: ['Vieux-Lille', 'Wazemmes', 'Moulins', 'Euralille', 'Fives'] },
  { name: 'Bordeaux', zip: '33000', dept: '33', lat: 44.8378, lng: -0.5792, districts: ['Chartrons', 'Saint-Michel', 'Bastide', 'Mériadeck', 'Caudéran'] },
  { name: 'Nantes', zip: '44000', dept: '44', lat: 47.2184, lng: -1.5536, districts: ['Graslin', 'Bouffay', 'Île de Nantes', 'Malakoff', 'Dervallières'] },
];

/** Ville par nom, préfixe, code postal (département) ou quartier. */
export function geocode(text = '') {
  const q = slugify(text);
  if (!q) return null;
  if (/^\d{2,5}$/.test(q)) return CITIES.find((c) => c.dept === q.slice(0, 2)) ?? null;
  const byCity = CITIES.find((c) => slugify(c.name) === q) ?? CITIES.find((c) => slugify(c.name).startsWith(q));
  if (byCity) return byCity;
  return CITIES.find((c) => c.districts.some((d) => slugify(d).includes(q))) ?? null;
}

/** Quartier demandé (si la recherche porte sur un quartier). */
export function districtOf(text = '', city) {
  const q = slugify(text);
  if (!city || !q || q === slugify(city.name)) return null; // « Nantes » n'est pas un quartier, même si « Île de Nantes » en est un
  return city.districts.find((d) => slugify(d).includes(q)) ?? null;
}
