// Géométrie : distances réelles (haversine), marche à pied, décalages en mètres.

const EARTH_RADIUS_M = 6371000;
export const WALK_SPEED_M_PER_MIN = 80; // ~4,8 km/h

const rad = (d) => (d * Math.PI) / 180;

export function distanceM(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export const walkMinutes = (meters) => meters / WALK_SPEED_M_PER_MIN;

/** Point situé à `eastM` mètres à l'est et `northM` mètres au nord de `origin`. */
export function offsetM(origin, eastM, northM) {
  return {
    lat: origin.lat + northM / 111320,
    lng: origin.lng + eastM / (111320 * Math.cos(rad(origin.lat))),
  };
}

/** Coordonnées locales (mètres) de `p` par rapport à `origin`. */
export function localXY(origin, p) {
  return {
    x: (p.lng - origin.lng) * 111320 * Math.cos(rad(origin.lat)),
    y: (p.lat - origin.lat) * 111320,
  };
}

/** Point d'intérêt le plus proche, ou null si la liste est vide. */
export function nearest(point, pois) {
  let best = null;
  for (const poi of pois) {
    const distance = distanceM(point, poi);
    if (!best || distance < best.distance) best = { poi, distance };
  }
  return best;
}
