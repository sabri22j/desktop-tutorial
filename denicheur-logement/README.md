# Dénicheur de logement

Application web (HTML, CSS, JavaScript modules, sans dépendance de build) qui :

- **agrège** des annonces de plusieurs portails (Leboncoin, SeLoger, Bien'ici) et agences (Stéphane Plaza, Orpi, Century 21) ;
- **normalise** les formats hétérogènes vers un modèle commun ;
- **déduplique** un même bien publié sur plusieurs sites et regroupe ses liens ;
- **analyse les zones** (grille de cellules, prix/m² du marché, distances aux écoles et transports) et les met en évidence sur la carte ;
- calcule un **score de compatibilité sur 100 %** selon le budget, le prix/m² par rapport au marché, la proximité et les priorités choisies ;
- signale les **pépites** (prix/m² ≥ 10 % sous le marché) et les **points de vigilance** (dépassement de budget, DPE F/G ou absent…) ;
- propose des **alertes** sauvegardées et des **favoris** (stockés dans le navigateur).

Chaque annonce affiche sa source et un bouton « Voir sur [source] » qui ouvre l'annonce d'origine dans un nouvel onglet (`target="_blank" rel="noopener noreferrer"`).

> **Données de démonstration.** Toutes les annonces, écoles, arrêts et transactions sont fictives mais réalistes, générées de façon reproductible. Les formats d'URL des sites sont indicatifs.

## Lancer le projet

```bash
npm start          # http://localhost:8080 (serveur statique, aucune dépendance)
npm test           # tests unitaires du moteur (Node 18+)
```

La carte utilise Leaflet et les tuiles OpenStreetMap (chargés depuis un CDN) ; sans connexion, la liste et les fiches restent disponibles.

## Architecture

```
index.html
css/style.css
js/
  app.js                    contrôleur de l'interface (formulaire, rendu, alertes, favoris)
  core/                     logique PURE (testable sous Node, sans DOM)
    geo.js                  distances haversine, marche à pied, décalages en mètres
    normalize.js            modèle d'annonce commun + parsing (prix, surface, DPE…)
    dedupe.js               regroupement des biens publiés sur plusieurs sites
    market.js               prix/m² médian autour d'un point (DVF ou loyers)
    scoring.js              filtres obligatoires, score d'annonce et de zone, priorités
    zones.js                Zone Finder : grille et meilleures cellules
    criteria.js             valeurs par défaut, résolution de la localisation
    labels.js               libellés français
  connectors/               COUCHE D'AGRÉGATION
    sources.js              une entrée par site : normalize (brut → modèle), toRaw, urlFor
    connectors.js           récupération (fetchRaw) + normalisation par source
    opendata.js             DVF et OpenStreetMap (données de démonstration ici)
  services/aggregator.js    collecte multi-sources (cache), analyse, isolation des pannes
  data/
    mock-generator.js       génération des données fictives (seedée)
    mock-backend.js         « backend » de démonstration
    cities.js               gazetteer (Lyon, Lille, Bordeaux, Nantes) et géocodage
  state/store.js            persistance localStorage
  ui/
    render.js               gabarits HTML (cartes, fiche, alertes), échappement
    map.js                  carte Leaflet : zones, annonces, écoles, transports
tests/core.test.mjs         20 tests : normalisation, dédoublonnage, filtres, scores, zones, connecteurs
scripts/serve.mjs           serveur statique
```

Les couches sont séparées : `core/` ne dépend ni du réseau ni du DOM ; `connectors/` est le seul endroit qui parle aux sources ; `ui/` ne fait que du rendu.

## Brancher les vraies sources

1. **Portails et agences** : remplacer `fetchRaw` dans `js/connectors/connectors.js` par un appel à l'API partenaire. `normalize` et `toRaw` restent valables si le format est proche. Leboncoin, SeLoger ou Bien'ici n'ouvrent pas leurs annonces publiquement : l'accès passe par un accord de flux partenaire. Le scraping de ces sites est en général contraire à leurs conditions d'utilisation.
2. **DVF (valeurs foncières)** : fichiers par département sur `files.data.gouv.fr` (geo-dvf, CSV), filtrés par rayon dans `js/connectors/opendata.js`.
3. **Écoles et transports** : requêtes Overpass sur `overpass-api.de` (`amenity=school`, `highway=bus_stop`, `railway=tram_stop`, `station=subway`, `railway=station`).
4. **Géocodage** : remplacer `js/data/cities.js` par l'API Adresse (`api-adresse.data.gouv.fr`).
5. **Carte** : Leaflet est déjà en place ; un fournisseur de tuiles payant (Mapbox, etc.) se branche dans `js/ui/map.js`.

Pour ajouter une source, ajouter une entrée dans `SOURCES` (`js/connectors/sources.js`) avec son nom, sa couleur, `urlFor`, `toRaw` et `normalize`. Les tests vérifient que chaque source se normalise sans rejet.

## Méthode de scoring

- **Filtres obligatoires** : type, surface min, pièces min, équipements obligatoires, DPE max, transaction, rayon. Le budget max est toléré jusqu'à +10 % (score de budget dégressif).
- **Critères pondérés** (0 à 1 chacun, moyenne pondérée sur 100) :
  - *budget* : 100 % sous le budget max ;
  - *prix/m²* : 100 % si ≤ 0,9 × marché, 0 % si ≥ 1,2 × marché ;
  - *écoles* et *transports* : 100 % sous le temps de marche max (80 m/min), puis décroissance linéaire.
- **Priorités** : Équilibré, Priorité transports, Priorité écoles, Meilleur prix/m² (voir `PRESETS`).
- **Marché de référence** : DVF autour du bien pour l'achat (médiane à 800 m, au moins 3 transactions) ; loyers observés pour la location.
- **Zones** : cellules de 350 m, scorées avec les mêmes pondérations. Seules les cellules ≥ 55 % sont affichées.

## Limites connues

- Les données sont fictives : les scores n'ont de sens qu'en démonstration.
- Les alertes sont vérifiées dans l'onglet ouvert (ou via « Simuler de nouvelles annonces ») ; une vraie alerte nécessite un service serveur (planification et notifications push).
- Les favoris et alertes sont stockés localement dans le navigateur, pas dans un compte.
