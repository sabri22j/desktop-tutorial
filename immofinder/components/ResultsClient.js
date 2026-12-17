'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import ListingCard from './ListingCard';
import { POI_LABELS } from './MapView';

const MapView = dynamic(() => import('./MapView'), { ssr: false, loading: () => <div className="mapbox placeholder">Chargement de la carte…</div> });

const SORTS = {
  opportunite: ['Meilleures opportunités', (a, b) => (b.score ?? 0) - (a.score ?? 0)],
  prix: ['Prix croissant', (a, b) => a.price - b.price],
  pm2: ['Prix au m² croissant', (a, b) => a.pm2 - b.pm2],
  transport: ['Distance des transports', (a, b) => (a.transit?.minutes ?? 1e9) - (b.transit?.minutes ?? 1e9)],
  ecole: ['Proximité des écoles', (a, b) => (a.school?.minutes ?? 1e9) - (b.school?.minutes ?? 1e9)],
  surface: ['Surface décroissante', (a, b) => b.surface - a.surface],
  date: ['Publication récente', (a, b) => String(b.publishedAt ?? '').localeCompare(String(a.publishedAt ?? ''))],
};

export default function ResultsClient({ listings, pois, center, radiusKm, stats, summary }) {
  const [sort, setSort] = useState('opportunite');
  const [selected, setSelected] = useState(null);
  const [view, setView] = useState('liste');
  const [layers, setLayers] = useState({ logement: true, ecole: true, universite: true, transport: true, commerce: false, hopital: false, service: false });
  const sorted = useMemo(() => [...listings].sort(SORTS[sort][1]), [listings, sort]);
  const toggle = (k) => setLayers({ ...layers, [k]: !layers[k] });

  return (
    <section className="results wrap">
      <div className="results-head">
        <div>
          <h1 className="h2">{summary}</h1>
          <p className="muted small">{stats.matched} annonce(s) compatible(s) · {stats.unique} bien(s) uniques après déduplication · {stats.fetched} annonce(s) actives dans la base</p>
        </div>
        <div className="toolbar">
          <label className="sort">Trier par
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              {Object.entries(SORTS).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </label>
          <div className="viewtabs" role="tablist" aria-label="Affichage">
            <button role="tab" aria-selected={view === 'liste'} className={view === 'liste' ? 'on' : ''} onClick={() => setView('liste')}>Liste</button>
            <button role="tab" aria-selected={view === 'carte'} className={view === 'carte' ? 'on' : ''} onClick={() => setView('carte')}>Carte</button>
          </div>
        </div>
      </div>

      <div className="split">
        <div className={`list ${view === 'carte' ? 'hide-m' : ''}`}>
          {sorted.length === 0 && (
            <div className="empty">
              <p>Aucune annonce ne correspond à ces critères.</p>
              <p className="muted small">Essayez d’élargir le budget, de réduire la surface minimale ou de choisir une autre ville.</p>
              <Link href="/" className="btn">Modifier la recherche</Link>
            </div>
          )}
          {sorted.map((l) => (
            <ListingCard key={l.id} l={l} active={selected === l.id} onHover={() => setSelected(l.id)} />
          ))}
        </div>

        <aside className={`mapcol ${view === 'liste' ? 'hide-m' : ''}`}>
          <div className="layers" role="group" aria-label="Couches de la carte">
            <label><input type="checkbox" checked={layers.logement} onChange={() => toggle('logement')} /> Logements</label>
            {Object.entries(POI_LABELS).map(([k, label]) => (
              <label key={k}><input type="checkbox" checked={!!layers[k]} onChange={() => toggle(k)} /> {label}</label>
            ))}
          </div>
          <MapView center={center} radiusKm={radiusKm} listings={sorted} pois={pois} layers={layers} selectedId={selected} onSelect={setSelected} height={560} />
          <p className="muted small">Distances à vol d’oiseau ; temps de marche estimés à 80 m/min. Les temps de trajet en transport ne sont pas disponibles dans les données de démonstration.</p>
        </aside>
      </div>
    </section>
  );
}
