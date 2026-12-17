// Publication d'annonces par les utilisateurs (gratuites). Validation, puis enregistrement dans la base.
import { geocode } from '../data/cities.js';
import { placeholderPhoto } from '../data/demo.js';
import { FEATURE_KEYS } from './constants.js';

export const PARTICULIER = { key: 'particulier', name: 'Publié sur ImmoFinder', kind: 'particulier', color: '#0b2545' };
const TYPES = ['appartement', 'maison', 'studio'];
const TRANSACTIONS = ['achat', 'location'];

const bad = (msg) => Object.assign(new Error(msg), { status: 400 });

export function validatePublication(input = {}, { now = Date.now() } = {}) {
  const title = String(input.title ?? '').trim();
  if (title.length < 5 || title.length > 120) throw bad('Titre : entre 5 et 120 caractères.');
  if (!TRANSACTIONS.includes(input.transaction)) throw bad('Transaction : achat ou location.');
  if (!TYPES.includes(input.type)) throw bad('Type de bien : appartement, maison ou studio.');
  const price = Number(input.price);
  if (!(price > 0)) throw bad('Prix : montant positif requis.');
  const surface = Number(input.surface);
  if (!(surface >= 5 && surface <= 1000)) throw bad('Surface : entre 5 et 1000 m².');
  const rooms = input.rooms === '' || input.rooms == null ? null : Number(input.rooms);
  if (rooms !== null && !(Number.isInteger(rooms) && rooms >= 0 && rooms <= 20)) throw bad('Nombre de pièces invalide.');
  const city = geocode(String(input.city ?? ''));
  if (!city) throw bad('Ville non couverte par ImmoFinder (Lyon, Lille, Bordeaux ou Nantes).');
  const description = String(input.description ?? '').trim().slice(0, 2000);
  const dpe = /^[A-G]$/.test(String(input.dpe ?? '').toUpperCase()) ? String(input.dpe).toUpperCase() : null;
  const features = Object.fromEntries(FEATURE_KEYS.map((k) => [k, Boolean(input.features?.[k])]));
  return { title, transaction: input.transaction, type: input.type, price, surface, rooms, city, description, dpe, features, now };
}

/** Crée l'annonce dans le magasin. Position : centre de la ville, décalé selon le quartier choisi. */
export function createPublication(state, input, user) {
  const v = validatePublication(input);
  const id = `particulier:${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
  const offset = (hash) => ((hash % 100) - 50) / 5000;
  const h = [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const listing = {
    id, source: PARTICULIER.key, sourceName: PARTICULIER.name, sourceKind: PARTICULIER.kind, sourceColor: PARTICULIER.color,
    sourceId: id.split(':')[1], title: v.title, transaction: v.transaction, type: v.type, price: v.price, surface: v.surface,
    rooms: v.rooms, lat: v.city.lat + offset(h), lng: v.city.lng + offset(h >>> 7), city: v.city.name, zip: v.city.zip,
    district: null, image: placeholderPhoto(id, 'Publication'), photos: [placeholderPhoto(id, 'Publication')],
    dpe: v.dpe, features: v.features, description: v.description, url: `/annonce/${encodeURIComponent(id)}`,
    publishedAt: new Date(v.now).toISOString(), firstSeenAt: v.now, lastSeenAt: v.now, expiredAt: null,
    hidden: false, duplicateOf: null, linkStatus: 'publication ImmoFinder', linkCheckedAt: null,
    authorId: user.id, alsoOn: [],
  };
  state.listings.set(id, listing);
  return listing;
}
