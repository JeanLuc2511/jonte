"""
Gegenprobe: lädt die komprimierte karosserie.glb und baut eine Kombination nur aus aufbau.json zusammen –
so, wie es die Website tut (Knoten oberster Ebene setzen: position x/y/z, scale.x = sx).
Aufruf: node werkstatt/scripts/bauen.mjs gegenprobe [--kombi standard-hoch-heck-einzel]
"""
import bpy, json, os, sys
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import werkbank as wb

ARG = wb.argumente()
REPO = ARG.get("repo")
kombi = ARG.get("kombi", "standard-hoch-heck-einzel")
wb.pruefe_version()
wb.szene_leeren()
bpy.ops.import_scene.gltf(filepath=os.path.join(REPO, "public", "modelle", "sprinter", "karosserie.glb"))
aufbau = json.load(open(os.path.join(REPO, "public", "modelle", "sprinter", "aufbau.json")))
quelle = {o.name: o for o in bpy.data.objects if o.parent is None}
for o in quelle.values():
    o.hide_render = True
    for k in o.children_recursive:
        k.hide_render = True
e = aufbau["kombinationen"][kombi]

def setze(name, x, y, z, sx=1.0):
    # Website-Koordinaten (Y oben, Z Beifahrer) → Blender (Z oben, -Y Beifahrer)
    src = quelle[name]
    def kopie(o, eltern):
        k = o.copy(); k.parent = eltern
        bpy.context.scene.collection.objects.link(k)
        k.hide_render = False
        for c in o.children:
            kopie(c, k)
        return k
    neu = kopie(src, None)
    neu.location = (x, -z, y)
    neu.scale = (sx, 1, 1)

for t in e["teile"]:
    setze(t["knoten"], t["x"], t["y"], 0.0, t["sx"])
for r in e["raeder"]:
    setze(r["knoten"], r["x"], r["y"], r["z"])
ms = e["masse"]
wb.boden_ebene(-ms["bodenhoehe"])
wb.vorschau_einrichten(800, 480)
x_m = ms["L"] + 0.1 - ms["laengeAussen"] / 2
ziel = Vector((x_m, -ms["B"] / 2, -ms["bodenhoehe"] + ms["hoeheAussen"] / 2))
wb.kamera(ziel + Vector((-0.3, 0, -0.2)), (-0.62, -0.72, 0.30), 9.5 + ms["laengeAussen"] * 0.55)
aus = os.path.join(REPO, "werkstatt", "build", f"gegenprobe_{kombi}.png")
wb.rendern(aus)
print("Gegenprobe gerendert:", aus)
