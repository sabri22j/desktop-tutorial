// Données ouvertes : valeurs foncières (DVF) et points d'intérêt (écoles, transports).
//
// Branchement réel (à faire ensuite) :
//   - DVF : fichiers par département sur files.data.gouv.fr (geo-dvf, CSV), filtrés par rayon.
//   - OpenStreetMap : Overpass API, ex. node["amenity"="school"](around:R,lat,lng); et
//     node["highway"="bus_stop"] / ["railway"="tram_stop"] / ["station"="subway"] / ["railway"="station"].
// Ici, les données viennent du générateur de démonstration.
import { getCityData } from '../data/mock-backend.js';

export async function loadOpenData(city) {
  const data = getCityData(city);
  return {
    dvf: data.dvf,
    schools: data.schools,
    transit: data.transit,
  };
}
