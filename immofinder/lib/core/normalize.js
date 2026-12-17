// Normalisation : chaque connecteur convertit ses données brutes vers un modèle d'annonce unique.
import { capitalize, slugify } from './utils.js';

export const FEATURE_KEYS = ['balcon', 'jardin', 'parking', 'ascenseur'];
export const DPE_LEVELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

const isNum = (x) => typeof x === 'number' && Number.isFinite(x);

/** "285 000 €", "54 m²", "45,7640" → nombre (ou null). */
export function parseNumber(value) {
  if (isNum(value)) return value;
  if (typeof value !== 'string') return null;
  const cleaned = value.replace(/[\s\u00a0\u202f]/g, '').replace(',', '.').replace(/[^\d.-]/g, '');
  const n = Number.parseFloat(cleaned);
  return Number.isFinite(n) ? n : null;
}

/** « Vente », « buy », « Location », « rental »… → 'achat' | 'location' | null */
export function normalizeTransaction(value) {
  const s = slugify(value);
  if (/vente|achat|sale|buy|sell/.test(s)) return 'achat';
  if (/location|louer|rent|rental/.test(s)) return 'location';
  return null;
}

export function normalizeType(value) {
  const s = slugify(value);
  if (s.includes('studio')) return 'studio';
  if (/maison|house|villa/.test(s)) return 'maison';
  if (/appart|flat|apartment/.test(s)) return 'appartement';
  return null;
}

export function normalizeDpe(value) {
  const m = String(value ?? '').trim().toUpperCase().match(/[A-G]/);
  return m ? m[0] : null;
}

/** Objet { balcon: true, … } depuis un objet ou une liste de clés (« Balcon », « ascenseur »…). */
export function featuresFrom(obj = {}) {
  return Object.fromEntries(FEATURE_KEYS.map((k) => [k, Boolean(obj[k])]));
}

export function featuresFromList(list = []) {
  const keys = list.map(slugify);
  return Object.fromEntries(FEATURE_KEYS.map((k) => [k, keys.some((x) => x.includes(k))]));
}

/**
 * Construit une annonce canonique. Lève une erreur si une donnée indispensable manque :
 * une annonce incomplète est comptée comme rejetée, elle n'entre pas dans les calculs.
 */
export function buildListing(sourceKey, source, f) {
  const problems = [];
  if (!f.sourceId) problems.push('identifiant');
  if (!f.transaction) problems.push('transaction');
  if (!f.type) problems.push('type de bien');
  if (!(isNum(f.price) && f.price > 0)) problems.push('prix');
  if (!(isNum(f.surface) && f.surface > 0)) problems.push('surface');
  if (!(isNum(f.lat) && isNum(f.lng))) problems.push('coordonnées');
  if (problems.length) throw new Error(`annonce incomplète (${problems.join(', ')})`);

  return {
    id: `${sourceKey}:${f.sourceId}`,
    source: sourceKey,
    sourceName: source.name,
    sourceKind: source.kind,
    sourceColor: source.color,
    sourceId: String(f.sourceId),
    title: f.title || `${capitalize(f.type)} ${f.surface} m²`,
    transaction: f.transaction,
    type: f.type,
    price: f.price,
    surface: f.surface,
    rooms: isNum(f.rooms) ? f.rooms : null,
    lat: f.lat,
    lng: f.lng,
    city: f.city ?? '',
    zip: f.zip ?? '',
    image: f.image ?? null,
    dpe: f.dpe ?? null,
    features: featuresFrom(f.features),
    url: null,
    alsoOn: [],
  };
}
