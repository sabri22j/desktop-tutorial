// Générateur de données FICTIVES mais réalistes : annonces brutes au format de chaque site,
// valeurs foncières (DVF), écoles et arrêts de transport (format OpenStreetMap).
import { SOURCES } from '../connectors/sources.js';
import { hashString, mulberry32, pick, chance, rand, randInt } from '../core/rng.js';
import { localXY, offsetM } from '../core/geo.js';

const SOURCE_KEYS = Object.keys(SOURCES);
const LEVELS = ['maternelle', 'primaire', 'college', 'lycee', 'campus'];
const LEVEL_NAMES = {
  maternelle: ['Les Lilas', 'Petit Prince', 'Arc-en-Ciel', 'Les Tilleuls'],
  primaire: ['Jules Ferry', 'Victor Hugo', 'Louise Michel', 'Marie Curie', 'Pasteur'],
  college: ['Jean Moulin', 'Paul Éluard', 'Romain Rolland'],
  lycee: ['Lycée Ampère', 'Lycée Rabelais'],
  campus: ['Campus Centre', 'Campus Nord'],
};
const DISTRICTS = ['Centre', 'Gare', 'Parc', 'Berges', 'Vieux quartier', 'Université', 'Canal', 'Jardins', 'Hôtel de Ville', 'Quartier nord'];
const TYPE_LABEL = { appartement: 'Appartement', maison: 'Maison', studio: 'Studio' };
const STOP_KINDS = ['bus', 'bus', 'bus', 'tram', 'metro', 'train'];

const place = (rng, center, radiusM) => {
  const r = Math.sqrt(rng()) * radiusM;
  const t = rng() * 2 * Math.PI;
  return offsetM(center, r * Math.cos(t), r * Math.sin(t));
};

/** Prix/m² « vrai » simulé : plus cher au centre, avec des quartiers plus ou moins chers. */
export function truePm2(x, y) {
  const v = 5200 - 0.18 * Math.hypot(x, y) + 700 * Math.sin(x / 1100) * Math.cos(y / 900);
  return Math.min(9500, Math.max(2400, v));
}

function makeSchools(rng, center, n) {
  return Array.from({ length: n }, (_, i) => {
    const level = pick(rng, LEVELS);
    return { id: `school-${i}`, kind: 'school', level, name: pick(rng, LEVEL_NAMES[level]), ...place(rng, center, 5000) };
  });
}

function makeTransit(rng, center, n) {
  return Array.from({ length: n }, (_, i) => {
    const kind = pick(rng, STOP_KINDS);
    const district = pick(rng, DISTRICTS);
    const name =
      kind === 'train' ? `Gare ${district}` :
      kind === 'bus' ? `Bus ${randInt(rng, 1, 40)} · ${district}` :
      kind === 'tram' ? `Tram T${randInt(rng, 1, 6)} · ${district}` :
      `Métro ${randInt(rng, 1, 4)} · ${district}`;
    return { id: `stop-${i}`, kind, name, ...place(rng, center, 4500) };
  });
}

function makeDvf(rng, center, n) {
  return Array.from({ length: n }, () => {
    const p = place(rng, center, 6000);
    const { x, y } = localXY(center, p);
    const surface = randInt(rng, 18, 120);
    const pm2 = truePm2(x, y) * rand(rng, 0.92, 1.08);
    return {
      lat: p.lat,
      lng: p.lng,
      surface,
      price: Math.round(pm2 * surface),
      date: `${randInt(rng, 2023, 2025)}-${String(randInt(rng, 1, 12)).padStart(2, '0')}`,
    };
  });
}

/** Crée `count` biens, chacun publié sur une source (et parfois une seconde, pour tester la déduplication). */
function makeListings(rng, city, count, raw) {
  for (let i = 0; i < count; i++) {
    const r = rng();
    const type = r < 0.6 ? 'appartement' : r < 0.8 ? 'maison' : 'studio';
    const surface = type === 'studio' ? randInt(rng, 18, 32) : type === 'maison' ? randInt(rng, 85, 150) : randInt(rng, 28, 95);
    const rooms = type === 'studio' ? 1 : type === 'maison' ? randInt(rng, 4, 6) : Math.max(2, Math.round(surface / 28));
    const p = place(rng, city, 4500);
    const { x, y } = localXY(city, p);
    const pm2 = truePm2(x, y);
    const transaction = chance(rng, 0.55) ? 'achat' : 'location';
    const price =
      transaction === 'achat'
        ? Math.round((surface * pm2 * rand(rng, 0.8, 1.14)) / 1000) * 1000
        : Math.round((surface * pm2 * 0.0042 * rand(rng, 0.85, 1.15)) / 10) * 10;
    const listing = {
      transaction,
      type,
      rooms,
      surface,
      price,
      lat: p.lat,
      lng: p.lng,
      city: city.name,
      zip: city.zip,
      title: `${TYPE_LABEL[type]} T${rooms} ${surface} m² · ${pick(rng, DISTRICTS)}`,
      image: null,
      dpe: pick(rng, ['A', 'B', 'C', 'C', 'D', 'D', 'D', 'E', 'E', 'F', 'G']),
      features: {
        balcon: chance(rng, 0.35),
        jardin: type === 'maison' ? chance(rng, 0.7) : chance(rng, 0.12),
        parking: chance(rng, 0.3),
        ascenseur: type !== 'maison' && rooms >= 3 ? chance(rng, 0.6) : chance(rng, 0.15),
      },
    };

    const primary = pick(rng, SOURCE_KEYS);
    const copies = [primary];
    if (chance(rng, 0.3)) copies.push(pick(rng, SOURCE_KEYS.filter((k) => k !== primary)));

    copies.forEach((key, idx) => {
      const dup = idx > 0;
      raw[key].push(
        SOURCES[key].toRaw({
          ...listing,
          sourceId: String(randInt(rng, 100000, 999999999)),
          price: dup ? Math.round(price * rand(rng, 0.98, 1.02)) : price,
          lat: dup ? p.lat + 0.00001 : p.lat,
          lng: dup ? p.lng - 0.00001 : p.lng,
        }),
      );
    });
  }
  return count;
}

export function generateCityData(city) {
  const rng = mulberry32(hashString(city.name));
  const raw = Object.fromEntries(SOURCE_KEYS.map((k) => [k, []]));
  const schools = makeSchools(rng, city, 60);
  const transit = makeTransit(rng, city, 70);
  const dvf = makeDvf(rng, city, 380);
  makeListings(rng, city, 110, raw);
  return { city, schools, transit, dvf, raw, batches: 0 };
}

/** Publie de nouvelles annonces simulées (pour tester les alertes). */
export function generateMoreListings(data, seed) {
  return makeListings(mulberry32(seed), data.city, 4, data.raw);
}
