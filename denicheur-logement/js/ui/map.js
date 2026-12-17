// Carte interactive (Leaflet + OpenStreetMap) : zones, logements, écoles et arrêts de transport.
import { KIND_LABEL, LEVEL_LABEL } from '../core/labels.js';
import { esc, eur, shortPrice } from './render.js';

const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

export const zoneColor = (score) => (score >= 75 ? '#16a34a' : score >= 65 ? '#84cc16' : score >= 55 ? '#eab308' : '#f97316');

export class MapView {
  constructor(el, { onSelect, onFallback }) {
    this.onSelect = onSelect;
    this.fitKey = null;
    this.map = null;
    if (!window.L) {
      onFallback?.();
      return;
    }
    const L = window.L;
    this.map = L.map(el, { zoomControl: true }).setView([45.76, 4.84], 13);
    L.tileLayer(TILE_URL, { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(this.map);
    this.layers = {};
    for (const name of ['radius', 'zones', 'schools', 'transit', 'listings']) {
      this.layers[name] = L.layerGroup().addTo(this.map);
    }
  }

  get available() {
    return Boolean(this.map);
  }

  update({ criteria, listings, zones, schools, transit, layers }) {
    if (!this.map) return;
    const L = window.L;
    for (const group of Object.values(this.layers)) group.clearLayers();

    const { center } = criteria;
    const radius = L.circle([center.lat, center.lng], {
      radius: criteria.radiusKm * 1000, color: '#4f46e5', weight: 1.5, fill: false, dashArray: '6 6',
    });
    radius.addTo(this.layers.radius);

    if (layers.zones) {
      for (const z of zones) {
        L.rectangle(z.bounds, {
          stroke: false, fillColor: zoneColor(z.score), fillOpacity: 0.12 + (z.score / 100) * 0.35,
        })
          .bindTooltip(`${z.score} % · autour de ${esc(z.label)} · ${eur(z.market)}/m²`)
          .addTo(this.layers.zones);
      }
    }
    if (layers.schools) {
      for (const s of schools) {
        L.circleMarker([s.lat, s.lng], { radius: 4, color: '#0f766e', fillColor: '#14b8a6', fillOpacity: 0.9, weight: 1 })
          .bindTooltip(`${esc(LEVEL_LABEL[s.level])} · ${esc(s.name)}`)
          .addTo(this.layers.schools);
      }
    }
    if (layers.transit) {
      for (const t of transit) {
        L.circleMarker([t.lat, t.lng], { radius: 4, color: '#1d4ed8', fillColor: '#60a5fa', fillOpacity: 0.9, weight: 1 })
          .bindTooltip(`${esc(KIND_LABEL[t.kind])} · ${esc(t.name)}`)
          .addTo(this.layers.transit);
      }
    }
    for (const l of listings) {
      const icon = L.divIcon({
        className: 'pin-wrap',
        html: `<div class="pin${l.analysis.pepite ? ' gold' : ''}" style="background:${esc(l.sourceColor)}">${esc(shortPrice(l.price))}</div>`,
        iconSize: null,
      });
      L.marker([l.lat, l.lng], { icon, title: l.title })
        .on('click', () => this.onSelect(l.id))
        .addTo(this.layers.listings);
    }

    const key = `${criteria.city.name}|${criteria.radiusKm}`;
    if (this.fitKey !== key) {
      this.fitKey = key;
      this.map.fitBounds(radius.getBounds(), { padding: [20, 20] });
    }
  }

  focusZone(zone) {
    this.map?.fitBounds(zone.bounds, { maxZoom: 15 });
  }

  invalidate() {
    this.map?.invalidateSize();
  }
}
