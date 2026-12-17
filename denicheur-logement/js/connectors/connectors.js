// Connecteurs : un par source. fetchRaw récupère les données brutes, normalize les convertit.
// Pour une vraie API partenaire : remplacer fetchRaw par un appel HTTP (le reste ne change pas).
import { SOURCES } from './sources.js';
import { buildListing } from '../core/normalize.js';
import { getCityData } from '../data/mock-backend.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function createConnectors() {
  return Object.entries(SOURCES).map(([key, src]) => ({
    ...src,
    key,
    async fetchRaw({ city, latencyMs = 0 }) {
      if (latencyMs) await sleep(latencyMs * (0.6 + Math.random() * 0.8));
      return getCityData(city).raw[key];
    },
    normalize(raw) {
      const listing = buildListing(key, src, src.normalize(raw));
      listing.url = src.urlFor(listing.sourceId, listing.transaction, listing.city);
      return listing;
    },
  }));
}
