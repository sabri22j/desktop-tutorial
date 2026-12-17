// Niveau de confiance d'une estimation de prix : il dépend du nombre de biens comparables.
export function confidenceLabel(comparables) {
  if (comparables < 3) return { level: 'faible', text: `Estimation peu fiable : ${comparables} bien(s) comparable(s) à proximité.` };
  if (comparables < 8) return { level: 'moyenne', text: `Estimation indicative : ${comparables} biens comparables à proximité.` };
  return { level: 'bonne', text: `Estimation indicative : ${comparables} biens comparables à proximité.` };
}
