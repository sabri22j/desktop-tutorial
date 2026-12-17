'use client';
import { useEffect, useRef } from 'react';

export const POI_COLORS = {
  ecole: '#2563eb', universite: '#7c3aed', transport: '#0891b2', commerce: '#d97706',
  hopital: '#dc2626', service: '#4b5563', logement: '#0b2545',
};
export const POI_LABELS = {
  ecole: 'Écoles', universite: 'Universités', transport: 'Transports', commerce: 'Commerces', hopital: 'Hôpitaux', service: 'Services',
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const short = (p) => (p >= 10000 ? `${Math.round(p / 1000)} k€` : `${Math.round(p)} €`);

/** Carte OpenStreetMap : logements, écoles, universités, transports, commerces, hôpitaux, services. */
export default function MapView({ center, radiusKm = 3, listings = [], pois = [], layers = {}, selectedId = null, onSelect, height = 520 }) {
  const el = useRef(null);
  const map = useRef(null);
  const group = useRef(null);
  const leaflet = useRef(null);
  const fitted = useRef(false);
  const latest = useRef({});
  latest.current = { listings, pois, layers, selectedId, onSelect };

  useEffect(() => {
    let alive = true;
    if (!leaflet.current) leaflet.current = import('leaflet').then((m) => m.default ?? m);
    leaflet.current.then((L) => {
      if (!alive || !el.current) return;
      if (!map.current) {
        map.current = L.map(el.current, { scrollWheelZoom: false }).setView([center.lat, center.lng], 13);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map.current);
        group.current = L.layerGroup().addTo(map.current);
        L.circle([center.lat, center.lng], { radius: radiusKm * 1000, color: '#0b2545', weight: 1, dashArray: '6 6', fill: false }).addTo(map.current);
      }
      draw(L);
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listings, pois, layers, selectedId]);

  useEffect(() => () => { map.current?.remove(); map.current = null; group.current = null; fitted.current = false; }, []);

  function draw(L) {
    const { listings: ls, pois: ps, layers: ly, selectedId: sel, onSelect: pick } = latest.current;
    group.current.clearLayers();
    for (const p of ps) {
      if (!ly[p.category]) continue;
      L.circleMarker([p.lat, p.lng], { radius: 4, color: POI_COLORS[p.category], fillColor: POI_COLORS[p.category], fillOpacity: 0.85, weight: 1 })
        .bindTooltip(`${esc(POI_LABELS[p.category])} · ${esc(p.name)}`)
        .addTo(group.current);
    }
    if (ly.logement !== false) {
      for (const l of ls) {
        const icon = L.divIcon({
          className: 'pin-wrap',
          html: `<div class="pin${l.id === sel ? ' sel' : ''}${l.pepite ? ' gold' : ''}" style="background:${esc(l.sourceColor)}">${esc(short(l.price))}</div>`,
          iconSize: null,
        });
        L.marker([l.lat, l.lng], { icon, title: l.title, zIndexOffset: l.id === sel ? 1000 : 0 })
          .on('click', () => pick?.(l.id))
          .addTo(group.current);
      }
    }
    if (!fitted.current && ls.length) {
      const pts = ls.map((l) => [l.lat, l.lng]);
      map.current.fitBounds(pts, { padding: [30, 30], maxZoom: 14 });
      fitted.current = true;
    }
    if (sel) {
      const l = ls.find((x) => x.id === sel);
      if (l) map.current.panTo([l.lat, l.lng]);
    }
  }

  return <div ref={el} className="mapbox" style={{ height }} role="region" aria-label="Carte des logements et des points d’intérêt" />;
}
