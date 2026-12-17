# ImmoFinder, prototype en un seul fichier

`index.html` s'ouvre directement dans Chrome. Les annonces sont fictives ; les prix de référence viennent des **ventes réelles DVF** (Demandes de valeurs foncières géolocalisées, data.gouv.fr, Etalab, Licence Ouverte 2.0).

## Mettre à jour les références DVF

```bash
python3 scripts/build_dvf.py /tmp/dvf-cache data/dvf-ref.json
```

```bash
python3 scripts/embed_dvf.py data/dvf-ref.json index.html
```

Le premier script télécharge les fichiers par commune (`https://files.data.gouv.fr/geo-dvf/latest/csv/<année>/communes/<dép>/<code INSEE>.csv`) et calcule, pour chaque ville, la médiane du prix au m² des appartements et des maisons, et des médianes par carreau d'environ 670 m. Une vente est retenue si elle porte sur un seul logement (dépendances tolérées), avec une surface d'au moins 9 m² et un prix au m² entre 400 et 30 000 €.

Le second intègre le résultat dans `index.html` : les fichiers DVF n'envoient pas d'en-tête CORS, la page ne peut donc pas les lire en direct.

DVF ne couvre pas le Bas-Rhin, le Haut-Rhin et la Moselle (Strasbourg, Mulhouse, Metz) : ces villes gardent un repère indicatif.

Pour une autre commune, l'onglet « Prix DVF » de l'administration importe un fichier DVF téléchargé.

## Photos

Les 12 photos de `photos/` sont des **images d'illustration générées par IA** (Higgsfield) : elles ne montrent aucun logement réel et sont marquées comme telles dans la page. Chaque annonce fictive en reçoit quatre (extérieur, séjour, cuisine, chambre ou salle de bains), choisies selon son type. Pour les remplacer, gardez le même ordre de fichiers puis lancez :

```bash
python3 scripts/embed_photos.py
```

Avec de vraies sources, chaque annonce affichera ses propres photos.
