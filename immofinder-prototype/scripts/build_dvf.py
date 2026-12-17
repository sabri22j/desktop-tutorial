"""Calcule des références de prix au m² à partir des ventes DVF géolocalisées
(data.gouv.fr, Etalab) et écrit dvf-ref.json, intégré ensuite à index.html.

Usage : python3 build_dvf.py <dossier_cache> <sortie.json>
"""
import csv, io, json, statistics, sys, time, urllib.request, collections, os

YEARS = [2024, 2025]
BASE = "https://files.data.gouv.fr/geo-dvf/latest/csv/{y}/communes/{dep}/{code}.csv"
CELL = 0.006  # ~670 m en latitude

CITIES = {
 "Paris": [f"751{i:02d}" for i in range(1, 21)], "Marseille": [f"132{i:02d}" for i in range(1, 17)],
 "Lyon": [f"6938{i}" for i in range(1, 10)], "Toulouse": ["31555"], "Nice": ["06088"], "Nantes": ["44109"],
 "Montpellier": ["34172"], "Strasbourg": ["67482"], "Bordeaux": ["33063"], "Lille": ["59350"], "Rennes": ["35238"],
 "Reims": ["51454"], "Toulon": ["83137"], "Saint-Étienne": ["42218"], "Le Havre": ["76351"], "Grenoble": ["38185"],
 "Dijon": ["21231"], "Angers": ["49007"], "Nîmes": ["30189"], "Villeurbanne": ["69266"], "Clermont-Ferrand": ["63113"],
 "Le Mans": ["72181"], "Aix-en-Provence": ["13001"], "Brest": ["29019"], "Tours": ["37261"], "Amiens": ["80021"],
 "Limoges": ["87085"], "Annecy": ["74010"], "Perpignan": ["66136"], "Metz": ["57463"], "Besançon": ["25056"],
 "Orléans": ["45234"], "Rouen": ["76540"], "Mulhouse": ["68224"], "Caen": ["14118"], "Nancy": ["54395"],
 "Avignon": ["84007"], "Poitiers": ["86194"], "La Rochelle": ["17300"], "Pau": ["64445"], "Bayonne": ["64102"],
 "Ajaccio": ["2A004"], "Bastia": ["2B033"], "Cannes": ["06029"], "Valence": ["26362"], "Chambéry": ["73065"],
 "Lorient": ["56121"], "Vannes": ["56260"], "Saint-Malo": ["35288"], "Troyes": ["10387"],
}

def dep_of(code):
    return code[:2] if not code.startswith("97") else code[:3]

def fetch(cache, y, code):
    path = os.path.join(cache, f"{y}-{code}.csv")
    if not os.path.exists(path):
        url = BASE.format(y=y, dep=dep_of(code), code=code)
        for attempt in range(3):
            try:
                with urllib.request.urlopen(url, timeout=60) as r:
                    data = r.read()
                break
            except Exception as e:  # 404 = pas de fichier pour cette année
                if getattr(e, "code", None) == 404:
                    data = b""
                    break
                time.sleep(2 * (attempt + 1))
        else:
            raise RuntimeError(f"échec {url}")
        open(path, "wb").write(data)
    return open(path, encoding="utf-8").read()

def sales(text):
    """Ventes d'un seul logement (appartement ou maison), dépendances tolérées."""
    muts = collections.defaultdict(list)
    for r in csv.DictReader(io.StringIO(text)):
        muts[r["id_mutation"]].append(r)
    for rows in muts.values():
        if rows[0]["nature_mutation"] != "Vente":
            continue
        homes = [r for r in rows if r["type_local"] in ("Appartement", "Maison")]
        others = [r for r in rows if r["type_local"] not in ("Appartement", "Maison", "Dépendance", "")]
        if len(homes) != 1 or others:
            continue
        h = homes[0]
        try:
            price, surf = float(rows[0]["valeur_fonciere"]), float(h["surface_reelle_bati"])
            lat, lng = float(h["latitude"]), float(h["longitude"])
        except ValueError:
            continue
        if surf < 9 or price < 15000:
            continue
        ppm = price / surf
        if not 400 <= ppm <= 30000:
            continue
        yield {"t": "m" if h["type_local"] == "Maison" else "a", "ppm": ppm, "lat": lat, "lng": lng, "date": rows[0]["date_mutation"]}

def main(cache, out):
    os.makedirs(cache, exist_ok=True)
    result = {"source": "DVF géolocalisées, data.gouv.fr (Etalab), Licence Ouverte 2.0", "years": YEARS, "cell": CELL, "cities": {}}
    for name, codes in CITIES.items():
        s, names = [], set()
        for code in codes:
            for y in YEARS:
                text = fetch(cache, y, code)
                if text:
                    first = next(csv.DictReader(io.StringIO(text)), None)
                    if first:
                        names.add(first["nom_commune"])
                    s.extend(sales(text))
        if not s:
            print("AUCUNE VENTE", name, codes); continue
        dates = sorted(x["date"] for x in s)
        city = {"n": len(s), "from": dates[0], "to": dates[-1], "communes": sorted(names)}
        for t in "am":
            v = [x["ppm"] for x in s if x["t"] == t]
            if len(v) >= 5:
                city[t] = [round(statistics.median(v)), len(v)]
        cells = collections.defaultdict(list)
        for x in s:
            cells[(round(x["lat"] / CELL), round(x["lng"] / CELL), x["t"])].append(x["ppm"])
        city["cells"] = [[i, j, t, round(statistics.median(v)), len(v)] for (i, j, t), v in cells.items() if len(v) >= 3]
        result["cities"][name] = city
        print(f"{name:18} {len(s):6} ventes  appart {city.get('a')}  maison {city.get('m')}  {sorted(names)[:2]}")
    json.dump(result, open(out, "w"), ensure_ascii=False, separators=(",", ":"))

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
