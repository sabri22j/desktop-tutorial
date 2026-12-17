import SearchForm from '@/components/SearchForm';

export default function Home() {
  return (
    <section className="hero">
      <div className="wrap">
        <p className="eyebrow">Recherche immobilière intelligente</p>
        <h1>Trouvez les meilleures opportunités, au bon prix et au bon endroit.</h1>
        <p className="lead">ImmoFinder réunit les annonces de plusieurs sources autorisées, compare chaque prix au marché du secteur et montre ce qui se trouve autour du logement.</p>
        <SearchForm />
        <ul className="badges">
          <li>Prix au m² comparé au quartier</li>
          <li>Score d’opportunité expliqué</li>
          <li>Écoles, transports, commerces, hôpitaux sur la carte</li>
          <li>Lien direct vers l’annonce d’origine</li>
        </ul>
      </div>
    </section>
  );
}
