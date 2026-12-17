// « Backend » de démonstration : simule les flux des sites et les données open data.
// Pour brancher le réel, remplacer les appels à getCityData par de vrais appels HTTP/API.
import { generateCityData, generateMoreListings } from './mock-generator.js';
import { hashString } from '../core/rng.js';

const cache = new Map();

export function getCityData(city) {
  if (!cache.has(city.name)) cache.set(city.name, generateCityData(city));
  return cache.get(city.name);
}

/** Simule la publication de `count` nouvelles annonces dans la ville. Renvoie le nombre créé. */
export function publishNewListings(city) {
  const data = getCityData(city);
  data.batches += 1;
  return generateMoreListings(data, hashString(city.name) + data.batches * 7919);
}
