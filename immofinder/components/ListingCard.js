import Link from 'next/link';

const eur = (n) => `${Math.round(n).toLocaleString('fr-FR')} €`;
const TYPE = { appartement: 'Appartement', maison: 'Maison', studio: 'Studio' };

export default function ListingCard({ l, active, onHover }) {
  const photo = l.photos?.[0];
  return (
    <article className={`card${active ? ' active' : ''}`} onMouseEnter={onHover}>
      <Link href={`/annonce/${encodeURIComponent(l.id)}`} className="photo" aria-label={`Voir la fiche : ${l.title}`}>
        {photo ? <img src={photo} alt={`Photo de démonstration — ${l.title}`} loading="lazy" /> : <span className="nophoto">Pas de photo</span>}
        <span className="src" style={{ background: l.sourceColor }}>{l.source}</span>
        {l.verdict?.tone === 'good' && <span className="tag gold">Bonne affaire</span>}
        {l.verdict?.tone !== 'good' && l.pepite && <span className="tag gold">Sous le marché</span>}
      </Link>
      <div className="body">
        <div className="row">
          <span className="price">{eur(l.price)}{l.transaction === 'location' ? <small> / mois</small> : null}</span>
          <span className={`score s${l.score >= 75 ? 'hi' : l.score >= 55 ? 'mid' : 'lo'}`} title="Score d’opportunité sur 100">{l.score} / 100</span>
        </div>
        <h3><Link href={`/annonce/${encodeURIComponent(l.id)}`}>{l.title}</Link></h3>
        <p className="meta">{TYPE[l.type]} · {l.surface} m² · {l.rooms ? `${l.rooms} pièce${l.rooms > 1 ? 's' : ''}` : 'pièces n.d.'} · {eur(l.pm2)}/m²
          {l.market ? <> · marché ≈ {eur(l.market)}/m²</> : null}</p>
        <p className="loc">{l.district ? `${l.district}, ` : ''}{l.city}</p>
        <ul className="prox">
          {l.school && <li>École · {l.school.minutes} min à pied</li>}
          {l.transit && <li>Transport · {l.transit.minutes} min à pied</li>}
        </ul>
        {l.location && <p className="loc-score"><b>{l.location.total} %</b> valeur de l’emplacement</p>}
        {l.confidence && <p className={`conf ${l.confidence.level}`}>Confiance {l.confidence.level}</p>}
        <div className="actions">
          <Link className="btn small ghost" href={`/annonce/${encodeURIComponent(l.id)}`}>Voir la fiche</Link>
          {l.url.startsWith('https://')
            ? <a className="btn small primary" href={l.url} target="_blank" rel="noopener noreferrer">Voir l’annonce originale ↗</a>
            : <Link className="btn small primary" href={l.url}>Voir l’annonce</Link>}
        </div>
      </div>
    </article>
  );
}
