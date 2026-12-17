"""Intègre les photos d'illustration (photos/0.jpg … 11.jpg) dans index.html.

Ordre : 0 immeuble haussmannien, 1 immeuble moderne, 2 maison, 3 maison de ville,
4 salon parisien, 5 salon moderne, 6 séjour avec salle à manger, 7 studio,
8 cuisine blanche, 9 cuisine avec îlot, 10 chambre, 11 salle de bains.
Images générées par IA (Higgsfield) : elles ne montrent aucun logement réel.
"""
import base64, json, os, re, sys
here = os.path.dirname(os.path.abspath(__file__))
root = os.path.dirname(here)
uris = ["data:image/jpeg;base64," + base64.b64encode(open(os.path.join(root, "photos", f"{i}.jpg"), "rb").read()).decode() for i in range(12)]
path = os.path.join(root, "index.html")
html = open(path, encoding="utf-8").read()
new, n = re.subn(r'(<script id="photo-data" type="application/json">).*?(</script>)', lambda m: m.group(1) + json.dumps(uris) + m.group(2), html, flags=re.S)
if n != 1:
    sys.exit("bloc photo-data introuvable")
open(path, "w", encoding="utf-8").write(new)
print("photos intégrées :", sum(map(len, uris)), "octets")
