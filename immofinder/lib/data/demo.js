// DONNÉES DE DÉMONSTRATION — entièrement fictives (annonces, photos, transactions, points d'intérêt).
// Elles sont signalées comme telles dans l'interface. Elles remplacent les flux réels tant qu'aucune source n'est branchée.
import { SOURCES } from '../connectors/sources.js';
import { CITIES } from './cities.js';
import { mulberry32, hashString, rand, randInt, pick, chance } from '../core/rng.js';
import { offsetM, localXY } from '../core/geo.js';

export const DEMO_REFERENCE_DATE = Date.UTC(2026, 11, 17); // date de référence des données fictives
const SOURCE_KEYS = Object.keys(SOURCES);
const LEVELS = ['maternelle', 'primaire', 'college', 'lycee'];
const SCHOOL_NAMES = ['Jules Ferry', 'Victor Hugo', 'Louise Michel', 'Marie Curie', 'Pasteur', 'Les Tilleuls', 'Petit Prince'];
const TRANSIT_KINDS = ['bus', 'bus', 'tram', 'metro', 'train'];
const COMMERCE = ['Supermarché', 'Boulangerie', 'Pharmacie', 'Marché', 'Commerces de proximité'];
const SERVICES = ['Mairie annexe', 'Poste', 'Banque', 'Bibliothèque', 'Salle de sport'];
const TYPE_LABEL = { appartement: 'Appartement', maison: 'Maison', studio: 'Studio' };

const place = (rng, c, r) => {
  const rr = Math.sqrt(rng()) * r;
  const t = rng() * 2 * Math.PI;
  return offsetM(c, rr * Math.cos(t), rr * Math.sin(t));
};

export function truePm2(x, y) {
  const v = 5200 - 0.18 * Math.hypot(x, y) + 700 * Math.sin(x / 1100) * Math.cos(y / 900);
  return Math.min(9500, Math.max(2400, v));
}

/** Photo d'illustration (SVG) : clairement signalée comme photo de démonstration. */
export function placeholderPhoto(seed, label) {
  const h = hashString(seed);
  const hue = h % 360;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${hue} 45% 86%)"/><stop offset="1" stop-color="hsl(${(hue + 40) % 360} 35% 62%)"/></linearGradient></defs>
<rect width="800" height="500" fill="url(#g)"/>
<rect x="200" y="210" width="400" height="200" fill="hsl(${hue} 30% 35%)" opacity=".85"/>
<polygon points="170,215 400,90 630,215" fill="hsl(${(hue + 20) % 360} 40% 28%)"/>
<rect x="350" y="300" width="100" height="110" fill="hsl(${hue} 20% 22%)"/>
<rect x="240" y="250" width="70" height="60" fill="#e8f0ff" opacity=".8"/><rect x="490" y="250" width="70" height="60" fill="#e8f0ff" opacity=".8"/>
<rect x="0" y="0" width="800" height="54" fill="#0b2545" opacity=".78"/><text x="400" y="36" text-anchor="middle" font-family="Arial" font-size="24" fill="#ffffff">Photo de démonstration · ${label}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function makePois(rng, city) {
  const pois = [];
  const add = (category, props, n, radius) => {
    for (let i = 0; i < n; i++) {
      const p = place(rng, city, radius);
      pois.push({ id: `${category}-${city.name}-${pois.length}`, category, ...props(i), ...p });
    }
  };
  add('ecole', () => ({ level: pick(rng, LEVELS), name: `École ${pick(rng, SCHOOL_NAMES)}` }), 60, 5000);
  add('universite', () => ({ level: 'campus', name: `Campus ${city.districts[randInt(rng, 0, city.districts.length - 1)]}` }), 3, 4000);
  add('transport', () => { const k = pick(rng, TRANSIT_KINDS); return { kind: k, name: `${k === 'train' ? 'Gare' : k === 'bus' ? 'Bus ' + randInt(rng, 1, 40) : k === 'tram' ? 'Tram T' + randInt(rng, 1, 6) : 'Métro ' + randInt(rng, 1, 4)} · ${pick(rng, city.districts)}` }; }, 70, 4500);
  add('commerce', () => ({ kind: pick(rng, COMMERCE), name: pick(rng, COMMERCE) }), 45, 3000);
  add('hopital', () => ({ kind: 'hopital', name: `${pick(rng, ['Hôpital', 'Clinique'])} ${pick(rng, city.districts)}` }), 3, 6000);
  add('service', () => ({ kind: pick(rng, SERVICES), name: pick(rng, SERVICES) }), 25, 3500);
  return pois;
}

function makeListings(rng, city, count, raw, refTime) {
  for (let i = 0; i < count; i++) {
    const r = rng();
    const type = r < 0.6 ? 'appartement' : r < 0.8 ? 'maison' : 'studio';
    const surface = type === 'studio' ? randInt(rng, 18, 32) : type === 'maison' ? randInt(rng, 85, 150) : randInt(rng, 28, 95);
    const rooms = type === 'studio' ? 1 : type === 'maison' ? randInt(rng, 4, 6) : Math.max(2, Math.round(surface / 28));
    const p = place(rng, city, 4500);
    const { x, y } = localXY(city, p);
    const pm2 = truePm2(x, y);
    const transaction = chance(rng, 0.8) ? 'achat' : 'location';
    const price = transaction === 'achat'
      ? Math.round((surface * pm2 * rand(rng, 0.8, 1.14)) / 1000) * 1000
      : Math.round((surface * pm2 * 0.0042 * rand(rng, 0.85, 1.15)) / 10) * 10;
    const district = pick(rng, city.districts);
    const features = {
      balcon: chance(rng, 0.35),
      jardin: type === 'maison' ? chance(rng, 0.7) : chance(rng, 0.12),
      parking: chance(rng, 0.3),
      ascenseur: type !== 'maison' && rooms >= 3 ? chance(rng, 0.6) : chance(rng, 0.15),
    };
    const dpe = pick(rng, ['A', 'B', 'C', 'C', 'D', 'D', 'D', 'E', 'E', 'F', 'G']);
    const publishedAt = new Date(refTime - randInt(rng, 0, 120) * 86400000).toISOString();
    const title = `${TYPE_LABEL[type]} T${rooms} ${surface} m² · ${district}`;
    const description = `${TYPE_LABEL[type]} de ${surface} m² au ${district}, ${rooms} pièce${rooms > 1 ? 's' : ''}. ${features.balcon ? 'Balcon agréable. ' : ''}${features.parking ? 'Place de parking. ' : ''}${features.ascenseur ? 'Immeuble avec ascenseur. ' : ''}Description de démonstration, à remplacer par le texte de l'annonce d'origine.`;
    const photos = [0, 1, 2].map((k) => placeholderPhoto(`${city.name}-${i}-${k}`, `${TYPE_LABEL[type]} ${k + 1}/3`));
    const base = { transaction, type, rooms, surface, price, lat: p.lat, lng: p.lng, city: city.name, zip: city.zip, title, image: photos[0], dpe, features };

    const primary = pick(rng, SOURCE_KEYS);
    const copies = [primary];
    if (chance(rng, 0.3)) copies.push(pick(rng, SOURCE_KEYS.filter((k) => k !== primary)));
    copies.forEach((key, idx) => {
      const dup = idx > 0;
      const t = {
        ...base,
        sourceId: String(randInt(rng, 100000, 999999999)),
        price: dup ? Math.round(price * rand(rng, 0.98, 1.02)) : price,
        lat: dup ? p.lat + 0.00001 : p.lat,
        lng: dup ? p.lng - 0.00001 : p.lng,
      };
      raw[key].push({
        ...SOURCES[key].toRaw(t),
        // Champs que les flux réels fourniront : ici, copiés pour la démonstration.
        __demo: { description, photos, publishedAt, district, districtName: district },
      });
    });
  }
  return count;
}

const cache = new Map();

/** Données fictives d'une ville : annonces brutes par source, points d'intérêt, transactions DVF. */
export function demoCity(cityName) {
  if (cache.has(cityName)) return cache.get(cityName);
  const city = CITIES.find((c) => c.name === cityName);
  if (!city) return null;
  const rng = mulberry32(hashString(city.name));
  const raw = Object.fromEntries(SOURCE_KEYS.map((k) => [k, []]));
  const pois = makePois(rng, city);
  const dvf = Array.from({ length: 380 }, () => {
    const p = place(rng, city, 6000);
    const { x, y } = localXY(city, p);
    const surface = randInt(rng, 18, 120);
    const pm2 = truePm2(x, y) * rand(rng, 0.92, 1.08);
    return { lat: p.lat, lng: p.lng, surface, price: Math.round(pm2 * surface), date: `${randInt(rng, 2023, 2025)}` };
  });
  makeListings(rng, city, 120, raw, DEMO_REFERENCE_DATE);
  const data = { city, pois, dvf, raw };
  cache.set(cityName, data);
  return data;
}
