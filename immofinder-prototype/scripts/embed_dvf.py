"""Intègre dvf-ref.json dans index.html (bloc <script id="dvf-data">)."""
import json, re, sys
src, html_path = sys.argv[1], sys.argv[2]
data = json.load(open(src))
for c in data["cities"].values():
    c["cells"] = [x for x in c["cells"] if x[4] >= 4]
payload = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
html = open(html_path, encoding="utf-8").read()
new, n = re.subn(r'(<script id="dvf-data" type="application/json">).*?(</script>)', lambda m: m.group(1) + payload + m.group(2), html, flags=re.S)
if n != 1:
    sys.exit("bloc dvf-data introuvable")
open(html_path, "w", encoding="utf-8").write(new)
print("intégré :", len(payload), "octets")
