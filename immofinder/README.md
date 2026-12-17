# ImmoFinder

Moteur de recherche immobilier : annonces de sources autorisées, analyse de prix par rapport au secteur, score d’opportunité expliqué, carte OpenStreetMap et tableau de bord administrateur.

> **Données de démonstration.** Les annonces, photos, transactions DVF et points d’intérêt sont **fictifs**. Ils sont signalés dans l’interface et ne remplacent pas des données réelles. Les estimations de prix sont indicatives.

## Démarrage

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # tests des services (collecte, expiration, doublons, scores, quartiers)
npm run build && npm start
```

Sans configuration, l’application fonctionne avec un magasin **en mémoire** (les données repartent à zéro au redémarrage du serveur).

Comptes de démonstration (page « Se connecter », sans mot de passe) : *Claire Martin* et *Marc Dubois* (utilisateurs), *Administrateur démo* (administrateur).

## Fonctionnalités

| Domaine | Ce qui est fait |
|---|---|
| Accueil | Ville, code postal ou quartier ; budget min/max ; type ; surface min ; chambres ; achat ou location |
| Collecte | Une couche par source (`lib/connectors/sources.js`, `lib/services/collector.js`). Titre, photos, prix, surface, adresse, pièces, description, lien d’origine, date de publication |
| Expiration | Une annonce non revue lors d’une collecte réussie est marquée expirée et masquée. Elle réapparaît si elle revient |
| Liens | Vérification des liens d’origine (simulée en démonstration, HTTP réel sinon) |
| Doublons | Détection des biens publiés sur plusieurs sites ; validation et masquage par l’administrateur |
| Prix | Prix au m², comparaison au marché local (DVF pour l’achat, loyers pour la location), mention du nombre de comparables et du niveau de confiance |
| Score | Score sur 100 : budget, prix au m², proximité des écoles et des transports. Points forts et points de vigilance affichés |
| Carte | OpenStreetMap (Leaflet) : logements, écoles, universités, transports, commerces, hôpitaux, services ; couches activables |
| Fiche | Galerie, prix total, prix au m², surface, pièces, localisation, équipements, score, analyse du quartier, bouton « Voir l’annonce originale » (nouvel onglet) |
| Tri | Meilleures opportunités, prix, prix au m², distance des transports, proximité des écoles, surface, date de publication |
| Administration | Sources (ajout, collecte, erreurs), annonces et expirations, liens, doublons, utilisateurs (rôle, désactivation) |

## Architecture

```
app/                      pages (App Router) et routes API
  page.js                 accueil et formulaire de recherche
  recherche/page.js       résultats : liste + carte
  annonce/[id]/page.js    fiche détaillée
  admin/page.js           tableau de bord administrateur
  connexion/page.js       connexion de démonstration
  api/                    listings, session, admin/*, cron/collect
components/               interface (client et serveur)
lib/
  core/                   calculs purs, sans réseau ni DOM (testés) : scoring, dédoublonnage, DVF, géographie
  connectors/sources.js   une entrée par source : normalisation, lien d’origine, forme brute de démo
  services/               collecte, liens, doublons, recherche, quartier, tris, confiance
  data/                   données de démonstration et villes
  store/index.js          magasin de données (mémoire ; à remplacer par Supabase)
  auth.js, admin.js       session de démonstration et contrôle d’accès administrateur
sql/schema.sql            schéma Supabase et règles de sécurité (RLS), non testé
tests/                    tests des services
```

## Brancher les vraies sources

**Règle de base : aucune donnée n’est extraite par scraping.** Les sites d’annonces interdisent généralement cette pratique dans leurs conditions d’utilisation.

1. **Flux partenaires et APIs autorisées** : écrire un adaptateur dans `lib/services/collector.js` (`fetchRaw`) et lui associer `mode: 'api'`. La normalisation est dans `lib/connectors/sources.js`.
2. **Sources sans accès** (Leboncoin, SeLoger, agences) : elles restent en mode **lien**. Les liens de recherche et les liens vers les annonces sont vérifiés, mais le contenu n’est pas récupéré.
3. **DVF** (valeurs foncières) : fichiers data.gouv par département, à charger dans `public.dvf_transactions`.
4. **OpenStreetMap** : requêtes Overpass (écoles, universités, transports, commerces, hôpitaux, services) à charger dans `public.points_of_interest`.
5. **Géocodage** : API Adresse (`api-adresse.data.gouv.fr`) à la place de `lib/data/cities.js`.
6. **Mise à jour automatique** : appeler `GET /api/cron/collect` avec l’en-tête `Authorization: Bearer $CRON_SECRET` (par exemple toutes les 6 heures).

## Supabase (à mettre en place)

1. Créer un projet Supabase, puis exécuter `sql/schema.sql` dans l’éditeur SQL.
2. Copier `.env.example` vers `.env.local` et renseigner les clés.
3. Remplacer le magasin mémoire de `lib/store/index.js` par des requêtes sur les tables (même interface).
4. Remplacer le compte de démonstration de `lib/auth.js` par Supabase Auth (e-mail ou OAuth), avec le rôle stocké dans `profiles`.

## Limites connues

- Données entièrement fictives ; les scores et les prix n’ont de sens qu’en démonstration.
- Magasin en mémoire : aucune persistance entre redémarrages.
- Pas d’authentification réelle : les comptes de démonstration ne demandent pas de mot de passe.
- Les temps de trajet en transport ne sont pas disponibles : seules les distances et les temps de marche estimés (80 m/min) sont affichés.
- Les favoris et les alertes par e-mail ne sont pas implémentés dans cette version.
- Le schéma Supabase et le magasin Supabase n’ont pas été testés contre une instance réelle.
