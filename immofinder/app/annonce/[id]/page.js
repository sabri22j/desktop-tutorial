import Link from 'next/link';
import { notFound } from 'next/navigation';
import Gallery from '@/components/Gallery';
import MapView, { POI_LABELS } from '@/components/MapView';
import { getStore, getPois } from '@/lib/store';
import { scoreSingle } from '@/lib/services/search';
import { neighborhood } from '@/lib/services/neighborhood';
import { publicListing } from '@/lib/api-shape';
import { FEATURE_KEYS } from '@/lib/services/constants';

export const dynamic = 'force-dynamic';
const eur = (n) => `${Math.round(n).toLocaleString('fr-FR')} €`;
const TYPE = { appartement: 'Appartement', maison: 'Maison', studio: 'Studio' };
const FEAT = { balcon: 'Balcon', jardin: 'Jardin', parking: 'Parking', ascenseur: 'Ascenseur' };

export async function generateMetadata({ params }) {
  const state = await getStore();
  const l = state.listings.get(decodeURIComponent(params.id));
  return { title: l ? `${l.title} — ImmoFinder` : 'Annonce introuvable — ImmoFinder' };
}

export default async function Fiche({ params }) {
  const state = await getStore();
  const raw = state.listings.get(decodeURIComponent(params.id));
  if (!raw || raw.hidden) notFound();
  const analysis = scoreSingle(state, raw);
  const l = publicListing({ ...raw, analysis });
  const nb = neighborhood(raw, getPois(raw.city));
  const pois = getPois(raw.city).map((p) => ({ id: p.id, category: p.category, name: p.name, lat: p.lat, lng: p.lng }));
  const layers = { logement: true, ecole: true, universite: true, transport: true, commerce: true, hopital: true, service: false };
  const expired = Boolean(raw.expiredAt);

  return (
    <article className="wrap page fiche">
      <nav className="crumbs"><Link href="/recherche">Résultats</Link> / <span>{l.city}</span></nav>

      {expired && (
        <div className="notice warn">Cette annonce n’est plus disponible sur le site d’origine (détectée expirée le {new Date(raw.expiredAt).toLocaleDateString('fr-FR')}). Les informations sont conservées pour référence.</div>
      )}

      {analysis.verdict && <p className={`verdict ${analysis.verdict.tone}`}>{analysis.verdict.label}</p>}

      <div className="fiche-top">
        <div className="fiche-media">
          <Gallery photos={l.photos} title={l.title} />
          <p className="muted small">Photos de démonstration : elles seront remplacées par les photos fournies par chaque source.</p>
        </div>

        <div className="fiche-info">
          <span className="src" style={{ background: l.sourceColor }}>{l.source}</span>
          <h1 className="h2">{l.title}</h1>
          <p className="muted">{l.district ? `${l.district}, ` : ''}{l.city} ({raw.zip})</p>

          <div className="price-block">
            <span className="price">{eur(l.price)}{l.transaction === 'location' ? ' / mois' : ''}</span>
            <span className="pm2">{eur(l.pm2)} / m²</span>
          </div>

          {l.url.startsWith('https://') ? (
            <>
              <a className="btn primary big" href={l.url} target="_blank" rel="noopener noreferrer">Voir l’annonce originale sur {l.source} ↗</a>
              <p className="muted small">Lien vers la page officielle de l’annonce. Dernière vérification : {raw.linkStatus ?? 'non vérifié'}.</p>
            </>
          ) : (
            <p className="muted small">Annonce publiée directement sur ImmoFinder par un particulier.</p>
          )}

          <dl className="facts">
            <div><dt>Prix total</dt><dd>{eur(l.price)}</dd></div>
            <div><dt>Prix au m²</dt><dd>{eur(l.pm2)}</dd></div>
            <div><dt>Surface</dt><dd>{l.surface} m²</dd></div>
            <div><dt>Pièces</dt><dd>{l.rooms ?? 'non renseigné'}</dd></div>
            <div><dt>Type</dt><dd>{TYPE[l.type]}</dd></div>
            <div><dt>DPE</dt><dd>{l.dpe ?? 'non renseigné'}</dd></div>
            <div><dt>Publiée le</dt><dd>{l.publishedAt ? new Date(l.publishedAt).toLocaleDateString('fr-FR') : 'n.d.'}</dd></div>
            <div><dt>Localisation</dt><dd>{l.city} {raw.zip}</dd></div>
          </dl>
        </div>

        <aside className="score-card" aria-label="Score d’opportunité">
          <p className="eyebrow">Score d’opportunité</p>
          <div className={`bigscore s${l.score >= 75 ? 'hi' : l.score >= 55 ? 'mid' : 'lo'}`}>{l.score}<span>/100</span></div>
          <p className="small">{l.pepite ? 'Prix au m² nettement inférieur au marché du secteur.' : 'Score calculé selon le budget, le prix au m², et la proximité des écoles et des transports.'}</p>
          {analysis.confidence && <p className={`conf ${analysis.confidence.level}`}>{analysis.confidence.text}</p>}
          <p className="small muted">Estimation indicative, non une certitude : elle dépend des biens comparables disponibles et des données de démonstration.</p>
        </aside>
      </div>

      <section className="block two">
        <div>
          <h2 className="h3">Pourquoi ce logement</h2>
          {l.pros.length ? <ul className="pros">{l.pros.map((p) => <li key={p}>{p}</li>)}</ul> : <p className="muted">Aucun point fort particulier relevé.</p>}
          <h3 className="h4">Points de vigilance</h3>
          {l.cons.length ? <ul className="cons">{l.cons.map((p) => <li key={p}>{p}</li>)}</ul> : <p className="muted">Rien à signaler.</p>}
        </div>
        <div>
          <h2 className="h3">Prix au m² par rapport au secteur</h2>
          {analysis.market ? (
            <>
              <p>Prix de cette annonce : <b>{eur(l.pm2)}/m²</b></p>
              <p>Référence du secteur : <b>{eur(analysis.market)}/m²</b> ({analysis.ratio <= 1 ? `${Math.round((1 - analysis.ratio) * 100)} % en dessous` : `${Math.round((analysis.ratio - 1) * 100)} % au-dessus`})</p>
              <p className="muted small">Référence : {raw.transaction === 'achat' ? 'valeurs foncières (DVF) autour du bien' : 'loyers observés dans la zone'}.</p>
            </>
          ) : <p className="muted">Pas assez de biens comparables pour une référence de prix.</p>}
          <h2 className="h3">Équipements</h2>
          <ul className="feats">
            {FEATURE_KEYS.map((k) => <li key={k} className={raw.features[k] ? 'yes' : 'no'}>{raw.features[k] ? '✓' : '—'} {FEAT[k]}</li>)}
          </ul>
        </div>
      </section>

      {analysis.location && (
        <section className="block">
          <h2 className="h3">Valeur de l’emplacement : {analysis.location.total} %</h2>
          <p className="muted small">Chaque commodité rapporte des points selon sa distance à pied : pleins points sous 5 min, zéro au-delà de 20 min.</p>
          <ul className="loc-parts">
            {analysis.location.parts.map((p) => (
              <li key={p.category}>
                <span>{p.label}</span>
                <b>{p.points} / {p.weight} pts</b>
                <div className="bar"><i style={{ width: `${Math.round(p.factor * 100)}%` }} /></div>
                <small>{p.nearest ? `${p.nearest.name} · ${p.nearest.minutes} min à pied (${p.nearest.km} km)` : 'Aucun équipement de ce type à proximité des données'}</small>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="block">
        <h2 className="h3">Analyse du quartier</h2>
        <p className="muted small">Points d’intérêt dans un rayon de 1 km. Les distances sont à vol d’oiseau ; le temps de marche est estimé à 80 m/min. Les temps de trajet en transport ne sont pas disponibles.</p>
        <ul className="nb">{nb.lines.map((line) => <li key={line}>{line}</li>)}</ul>
        <ul className="counts">
          {Object.entries(POI_LABELS).map(([k, label]) => <li key={k}><b>{nb.counts[k]}</b> {label.toLowerCase()}</li>)}
        </ul>
        <div className="fiche-map">
          <MapView center={{ lat: raw.lat, lng: raw.lng }} radiusKm={1} listings={[l]} pois={pois} layers={layers} selectedId={l.id} height={380} />
        </div>
      </section>

      <section className="block">
        <h2 className="h3">Description</h2>
        <p>{l.description ?? 'Aucune description fournie.'}</p>
        <p className="muted small">Description de démonstration : le texte exact figure sur l’annonce d’origine.</p>
      </section>

      {l.url.startsWith('https://') && (
        <div className="fiche-bottom">
          <a className="btn primary big" href={l.url} target="_blank" rel="noopener noreferrer">Voir l’annonce originale sur {l.source} ↗</a>
        </div>
      )}
    </article>
  );
}
