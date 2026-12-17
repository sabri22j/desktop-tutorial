// Recherche par lien : pour chaque site, une URL de recherche pré-remplie avec les critères.
// Aucune donnée n'est récupérée sur ces sites (pas de scraping) : l'utilisateur consulte le site lui-même.
//
// ⚠️ Les paramètres d'URL ci-dessous sont NON VÉRIFIÉS (aucun accès réseau pendant le développement).
// À valider manuellement sur chaque site avant mise en production.
import { slugify } from '../core/utils.js';

const q = (params) =>
  Object.entries(params)
    .filter(([, v]) => v !== null && v !== undefined && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');

export const DEEPLINK_SITES = {
  leboncoin: {
    name: 'Leboncoin',
    build: (c) => `https://www.leboncoin.fr/recherche?${q({ text: c.city.name, price: c.budgetMax ? `${c.budgetMin ?? ''}-${c.budgetMax}` : null, square: c.surfaceMin ? `${c.surfaceMin}-` : null, rooms: c.roomsMin ? `${c.roomsMin}-` : null, category: c.transaction === 'achat' ? 'ventes_immobilieres' : 'locations' })}`,
  },
  seloger: {
    name: 'SeLoger',
    build: (c) => `https://www.seloger.com/list.htm?${q({ projects: c.transaction === 'achat' ? 2 : 1, places: c.city.name, price: c.budgetMax ? `${c.budgetMin ?? 0}/${c.budgetMax}` : null, surface: c.surfaceMin ? `${c.surfaceMin}/` : null, nb_rooms: c.roomsMin ? `${c.roomsMin}/` : null })}`,
  },
  bienici: {
    name: "Bien'ici",
    build: (c) => `https://www.bienici.com/recherche/${c.transaction === 'achat' ? 'achat' : 'location'}/${slugify(c.city.name)}?${q({ 'prix-max': c.budgetMax, 'surface-min': c.surfaceMin, 'nombre-pieces-min': c.roomsMin })}`,
  },
  'stephane-plaza': {
    name: 'Stéphane Plaza Immobilier',
    build: (c) => `https://www.stephaneplazaimmobilier.com/recherche?${q({ transaction: c.transaction, ville: c.city.name, prix_max: c.budgetMax, surface_min: c.surfaceMin, pieces_min: c.roomsMin })}`,
  },
  orpi: {
    name: 'Orpi',
    build: (c) => `https://www.orpi.com/recherche/${c.transaction === 'achat' ? 'acheter' : 'louer'}?${q({ location: c.city.name, budgetMax: c.budgetMax, surfaceMin: c.surfaceMin, roomsMin: c.roomsMin })}`,
  },
  century21: {
    name: 'Century 21',
    build: (c) => `https://www.century21.fr/annonces/${c.transaction === 'achat' ? 'achat' : 'location'}/${slugify(c.city.name)}/?${q({ prix_max: c.budgetMax, surface_min: c.surfaceMin, pieces_min: c.roomsMin })}`,
  },
};

/** Liens de recherche pour toutes les sources, selon les critères résolus. */
export function searchLinks(criteria) {
  return Object.entries(DEEPLINK_SITES).map(([key, s]) => ({ key, name: s.name, url: s.build(criteria) }));
}
