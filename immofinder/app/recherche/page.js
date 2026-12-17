import SearchForm from '@/components/SearchForm';
import ResultsClient from '@/components/ResultsClient';
import { getStore, getPois } from '@/lib/store';
import { buildCriteria, runSearch } from '@/lib/services/search';
import { publicListing } from '@/lib/api-shape';

export const dynamic = 'force-dynamic';

export default async function Recherche({ searchParams }) {
  const state = await getStore();
  let criteria;
  let result;
  try {
    criteria = buildCriteria(searchParams);
    result = runSearch(state, criteria);
  } catch (err) {
    return (
      <section className="wrap page">
        <h1 className="h2">Recherche</h1>
        <SearchForm defaults={searchParams} />
        <p className="error">{err.message}</p>
      </section>
    );
  }
  const pois = getPois(criteria.city.name).map((p) => ({ id: p.id, category: p.category, name: p.name, lat: p.lat, lng: p.lng }));
  const summary = `${result.listings.length} opportunité${result.listings.length > 1 ? 's' : ''} à ${criteria.city.name}${criteria.district ? ` · ${criteria.district}` : ''}`;
  const listings = result.listings.map((l) => publicListing({ ...l, analysis: l.analysis }));

  return (
    <>
      <section className="searchband">
        <div className="wrap"><SearchForm defaults={searchParams} /></div>
      </section>
      <ResultsClient listings={listings} pois={pois} center={criteria.center} radiusKm={criteria.radiusKm} stats={result.stats} summary={summary} />
    </>
  );
}
