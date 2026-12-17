// Forme publique d'une annonce (sans données internes), partagée par les pages et l'API.
export function publicListing(l) {
  const a = l.analysis;
  return {
    id: l.id, title: l.title, price: l.price, surface: l.surface, rooms: l.rooms, type: l.type,
    transaction: l.transaction, city: l.city, district: l.district ?? null, lat: l.lat, lng: l.lng,
    source: l.sourceName, sourceColor: l.sourceColor, publishedAt: l.publishedAt ?? null, url: l.url,
    photos: l.photos ?? [], features: l.features, dpe: l.dpe ?? null, description: l.description ?? null,
    score: a?.score ?? null, pepite: a?.pepite ?? false, pros: a?.pros ?? [], cons: a?.cons ?? [],
    pm2: l.price / l.surface, market: a?.market ?? null, ratio: a?.ratio ?? null,
    distanceKm: l.distanceKm ?? null,
    school: a?.school ? { name: a.school.poi.name, minutes: Math.round(a.school.minutes) } : null,
    transit: a?.transit ? { name: a.transit.poi.name, minutes: Math.round(a.transit.minutes) } : null,
    confidence: a?.confidence ?? null,
    alsoOn: (l.alsoOn ?? []).map((o) => ({ source: o.sourceName, url: o.url })),
    expiredAt: l.expiredAt ?? null, linkStatus: l.linkStatus ?? null,
    location: a?.location ?? null, verdict: a?.verdict ?? null,
    userPublished: l.source === 'particulier',
  };
}
