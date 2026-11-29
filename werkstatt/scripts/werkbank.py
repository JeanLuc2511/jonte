"""
Werkbank – gemeinsame Helfer für alle Blender-Skripte der Werkstatt.

Koordinaten in Blender (siehe werkstatt/VERTRAG.md):
  +X nach hinten (Hecktür), +Z nach oben, Beifahrerseite bei negativem Y.
  Ursprung: Oberkante Laderaumboden, Trennwand, Innenseite Fahrerwand.
Export mit „+Y Up“ → in der Website +X hinten, +Y oben, +Z Beifahrerseite.
"""
import bpy
import bmesh
import json
import math
import os
import sys
from mathutils import Vector, Matrix

# ---------------------------------------------------------------- Aufruf

def argumente():
    """Optionen hinter „--“ als dict. Schalter ohne Wert werden True."""
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    out, i = {}, 0
    while i < len(a):
        k = a[i].lstrip("-")
        if i + 1 < len(a) and not a[i + 1].startswith("--"):
            out[k] = a[i + 1]; i += 2
        else:
            out[k] = True; i += 1
    return out


def pruefe_version():
    v = bpy.app.version
    if (v[0], v[1]) != (5, 3):
        print(f"⚠ WARNUNG: Blender {v[0]}.{v[1]} – die Werkstatt ist auf 5.3 abgestimmt.")
    else:
        print(f"Blender {v[0]}.{v[1]}.{v[2]} ✓")


def masse_laden(pfad):
    with open(pfad, encoding="utf8") as f:
        return json.load(f)


def m(wert):
    """Messwert-Objekt {m, quelle, geprueft} → Zahl (Zahlen gehen durch)."""
    return wert["m"] if isinstance(wert, dict) else wert


# ---------------------------------------------------------------- Szene

def szene_leeren():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.curves, bpy.data.cameras, bpy.data.lights):
        for b in list(coll):
            coll.remove(b)


def sammlung(name):
    c = bpy.data.collections.get(name)
    if not c:
        c = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(c)
    return c


# ---------------------------------------------------------------- Materialien

# Modellbau-Palette: matt, klare Farben. Die Website darf umfärben (Namen laut Vertrag).
FARBEN = {
    "lack":         ((0.86, 0.87, 0.88), 0.55, 0.0),
    "lack_dunkel":  ((0.30, 0.32, 0.34), 0.55, 0.0),
    "kunststoff":   ((0.075, 0.08, 0.085), 0.8, 0.0),
    "glas":         ((0.045, 0.06, 0.075), 0.06, 0.0),
    "gummi":        ((0.035, 0.035, 0.04), 0.9, 0.0),
    "felge":        ((0.55, 0.57, 0.60), 0.45, 0.6),
    "licht_vorn":   ((0.80, 0.85, 0.90), 0.2, 0.0),
    "licht_hinten": ((0.72, 0.06, 0.05), 0.35, 0.0),
    "innenblech":   ((0.70, 0.71, 0.72), 0.7, 0.0),
    "boden":        ((0.62, 0.48, 0.32), 0.8, 0.0),
    "polster":      ((0.16, 0.17, 0.19), 0.9, 0.0),
}


def material(name):
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    rgb, rau, met = FARBEN.get(name, ((0.8, 0.8, 0.8), 0.6, 0.0))
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = rau
    bsdf.inputs["Metallic"].default_value = met
    mat.diffuse_color = (*rgb, 1.0)      # Workbench-Vorschau
    mat.roughness = rau
    return mat


# ---------------------------------------------------------------- Geometrie

def objekt_aus_bmesh(name, bm, mat=None, sammlung_=None):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    (sammlung_ or bpy.context.scene.collection).objects.link(ob)
    if mat:
        me.materials.append(material(mat))
    return ob


def objekt(name, verts, faces, mat=None, sammlung_=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.validate()
    ob = bpy.data.objects.new(name, me)
    (sammlung_ or bpy.context.scene.collection).objects.link(ob)
    if mat:
        me.materials.append(material(mat))
    return ob


def kasten(name, x0, x1, y0, y1, z0, z1, mat, fase=0.01, segmente=1):
    """Quader mit Fase (Modellbau-Kante)."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x = x0 if v.co.x < 0 else x1
        v.co.y = y0 if v.co.y < 0 else y1
        v.co.z = z0 if v.co.z < 0 else z1
    if fase > 0:
        f = min(fase, 0.49 * min(abs(x1 - x0), abs(y1 - y0), abs(z1 - z0)))
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=f, segments=segmente, affect="EDGES", profile=0.5)
    return objekt_aus_bmesh(name, bm, mat)


def zylinder(name, mitte, radius, breite, mat, achse="Y", segmente=24, fase=0.0):
    """Zylinder, Achse entlang Blender-Achse (Standard Y = quer zum Fahrzeug)."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segmente,
                          radius1=radius, radius2=radius, depth=breite)
    if fase > 0:
        kanten = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-6
                  and abs(abs(e.verts[0].co.z) - breite / 2) < 1e-6]
        bmesh.ops.bevel(bm, geom=kanten, offset=fase, segments=1, affect="EDGES")
    rot = {"X": Matrix.Rotation(math.pi / 2, 4, "Y"), "Y": Matrix.Rotation(math.pi / 2, 4, "X"), "Z": Matrix.Identity(4)}[achse]
    bmesh.ops.transform(bm, matrix=rot, verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(mitte), verts=bm.verts)
    return objekt_aus_bmesh(name, bm, mat)


def prisma(name, profil, y0, y1, mat, achse="Y"):
    """Ebenes Profil [(a, b), …] gegen den Uhrzeigersinn, entlang einer Achse extrudiert.
    achse Y: Profil in (x, z); achse X: Profil in (y, z); achse Z: Profil in (x, y)."""
    n = len(profil)

    def p3(a, b, t):
        return {"Y": (a, t, b), "X": (t, a, b), "Z": (a, b, t)}[achse]
    verts = [p3(a, b, y0) for a, b in profil] + [p3(a, b, y1) for a, b in profil]
    faces = [list(range(n))[::-1], list(range(n, 2 * n))]
    for i in range(n):
        j = (i + 1) % n
        faces.append([i, j, n + j, n + i])
    ob = objekt(name, verts, faces, mat)
    normalen_nach_aussen(ob)
    return ob


def loft(name, ringe, mat, deckel=(True, True)):
    """Verbindet gleich lange Ringe (Listen von 3D-Punkten) zu einer Hülle."""
    n = len(ringe[0])
    verts, faces = [], []
    for r in ringe:
        assert len(r) == n
        verts.extend(r)
    for k in range(len(ringe) - 1):
        a, b = k * n, (k + 1) * n
        for i in range(n):
            j = (i + 1) % n
            faces.append([a + i, a + j, b + j, b + i])
    if deckel[0]:
        faces.append(list(range(n))[::-1])
    if deckel[1]:
        faces.append(list(range((len(ringe) - 1) * n, len(ringe) * n)))
    ob = objekt(name, verts, faces, mat)
    normalen_nach_aussen(ob)
    return ob


def normalen_nach_aussen(ob):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()


def glatt(ob, winkel=35):
    """Glatte Schattierung mit harten Kanten ab `winkel` Grad (Modellbau: klare Flächen, weiche Rundungen)."""
    for p in ob.data.polygons:
        p.use_smooth = True
    try:
        mod = ob.modifiers.new("Glatt", "SMOOTH_BY_ANGLE")
        mod["Input_1"] = math.radians(winkel)
        anwenden(ob)
    except Exception:
        ob.data.set_sharp_from_angle(angle=math.radians(winkel))


def anwenden(ob):
    bpy.context.view_layer.objects.active = ob
    for o in bpy.context.selected_objects:
        o.select_set(False)
    ob.select_set(True)
    for mod in list(ob.modifiers):
        bpy.ops.object.modifier_apply(modifier=mod.name)


def boolesch(ob, schneider, art="DIFFERENCE", loeschen=True, material=False):
    """material=True: Schnittflächen bekommen das Material des Schneiders (z. B. innenblech)."""
    mod = ob.modifiers.new("Bool", "BOOLEAN")
    mod.operation = art
    mod.object = schneider
    mod.solver = "EXACT"
    if material:
        mod.material_mode = "TRANSFER"
    anwenden(ob)
    if loeschen:
        bpy.data.objects.remove(schneider, do_unlink=True)
    return ob


def fase(ob, breite=0.01, winkel=40, segmente=1):
    mod = ob.modifiers.new("Fase", "BEVEL")
    mod.width = breite
    mod.segments = segmente
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(winkel)
    mod.harden_normals = False
    anwenden(ob)


def vereinen(name, objekte):
    """Fügt Objekte zu einem Mesh zusammen (Materialien bleiben pro Fläche erhalten)."""
    objekte = [o for o in objekte if o]
    for o in bpy.context.selected_objects:
        o.select_set(False)
    for o in objekte:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objekte[0]
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = name
    ob.data.name = name
    return ob


def ursprung(ob, punkt):
    """Setzt den Ursprung auf `punkt` (Weltkoordinaten), Geometrie bleibt stehen."""
    p = Vector(punkt)
    ob.data.transform(Matrix.Translation(-(p - ob.location)))
    ob.location = p


def spiegeln_y(ob, mitte_y):
    """Spiegelt Geometrie an der Ebene y = mitte_y (für Fahrer-/Beifahrerseite)."""
    ob.data.transform(Matrix.Translation((0, mitte_y, 0)) @ Matrix.Scale(-1, 4, (0, 1, 0)) @ Matrix.Translation((0, -mitte_y, 0)))
    ob.data.flip_normals()


def dreiecke(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


def kopie(ob, name=None, sammlung_=None):
    k = ob.copy()
    k.data = ob.data.copy()
    k.name = name or ob.name + "_k"
    (sammlung_ or bpy.context.scene.collection).objects.link(k)
    return k


# ---------------------------------------------------------------- Export

def export_glb(objekte, pfad, glb_liste=None):
    """Exportiert die Objekte als GLB (+Y oben). Trägt Datei und Dreiecke in die Liste für bauen.mjs ein."""
    os.makedirs(os.path.dirname(pfad), exist_ok=True)
    for o in bpy.context.selected_objects:
        o.select_set(False)
    for o in objekte:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=pfad, export_format="GLB", use_selection=True, export_yup=True,
                              export_apply=True, export_materials="EXPORT", export_extras=False,
                              export_cameras=False, export_lights=False, export_animations=False)
    n = sum(dreiecke(o) for o in objekte if o.type == "MESH")
    if glb_liste:
        liste = json.load(open(glb_liste)) if os.path.exists(glb_liste) else []
        liste.append({"datei": pfad, "dreiecke": n})
        json.dump(liste, open(glb_liste, "w"), indent=2)
    print(f"GLB {pfad}: {n} Dreiecke")
    return n


def export_glb_teile(teile, pfad, glb_liste=None, kinder=None):
    """teile: {name: Objekt}, kinder: {teil: {kindname: Objekt mit Ursprung am Drehpunkt}}.
    Je Teil ein leerer Knoten `name` ohne Transform, darunter die Form `name_form` und je beweglichem Kind ein
    leerer Knoten `kindname` am Drehpunkt (relativ zum Teil) mit der Form `kindname_form`.
    So bleibt die Quantisierung von gltf-transform auf den Formknoten, alle benannten Knoten sind frei beweglich."""
    kinder = kinder or {}
    alt = {}
    leere = []
    def leer_(name, eltern=None, ort=(0, 0, 0)):
        e = bpy.data.objects.new(name + "__tmp", None)
        bpy.context.scene.collection.objects.link(e)
        e.name = name
        e.parent = eltern
        e.location = ort
        leere.append(e)
        return e
    formen = []
    for name, ob in teile.items():
        alt[ob] = (name, ob.location.copy())
        ob.name = name + "_form"
        e = leer_(name)
        for kname, kob in kinder.get(name, {}).items():
            rel = kob.location - ob.location
            alt[kob] = (kname, kob.location.copy())
            kob.name = kname + "_form"
            ke = leer_(kname, e, rel)
            kob.parent = ke
            kob.location = (0, 0, 0)
            formen.append(kob)
        ob.parent = e
        ob.location = (0, 0, 0)
        formen.append(ob)
    bpy.context.view_layer.update()
    n = export_glb(leere + formen, pfad, glb_liste)
    for ob in formen:
        ob.parent = None
    for e in leere:
        bpy.data.objects.remove(e, do_unlink=True)
    for ob, (name, ort) in alt.items():
        ob.name = name
        ob.location = ort
    return n


# ---------------------------------------------------------------- Vorschau

def vorschau_einrichten(breite=800, hoehe=500, hintergrund=(0.46, 0.46, 0.46)):
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_WORKBENCH"
    sc.render.resolution_x, sc.render.resolution_y = breite, hoehe
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = False
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    sc.render.image_settings.compression = 100
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sh = sc.display.shading
    sh.light = "STUDIO"
    sh.studio_light = "paint.sl"   # hellstes neutrales Studiolicht (Modellbau-Look)
    sh.color_type = "MATERIAL"
    sh.show_shadows = True
    sh.shadow_intensity = 0.35
    sh.show_cavity = True
    sh.cavity_type = "BOTH"
    sh.cavity_ridge_factor = 0.6
    sh.cavity_valley_factor = 1.0
    sh.show_object_outline = True
    sh.object_outline_color = (0.25, 0.25, 0.25)
    sh.show_specular_highlight = True
    sc.display.light_direction = (0.35, 0.45, 0.82)
    sc.display.shadow_shift = 0.05
    sc.display.render_aa = "16"
    if not sc.world:
        sc.world = bpy.data.worlds.new("Welt")
    sc.world.color = hintergrund


def vorschau_eevee(breite=1200, hoehe=700, hintergrund=(0.80, 0.81, 0.83)):
    """Realistischere Vorschau: Eevee mit Sonne, Himmelslicht, weichen Schatten und Raytracing (nur Prüfbilder)."""
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x, sc.render.resolution_y = breite, hoehe
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = False
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    sc.render.image_settings.compression = 90
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    ee = sc.eevee
    ee.taa_render_samples = 48
    try:
        ee.use_raytracing = True
        ee.ray_tracing_options.resolution_scale = "2"
        ee.use_shadows = True
        ee.fast_gi_method = "GLOBAL_ILLUMINATION"
    except Exception as e:
        print("Eevee-Option fehlt:", e)
    if not sc.world:
        sc.world = bpy.data.worlds.new("Welt")
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (*hintergrund, 1)
    bg.inputs["Strength"].default_value = 0.9
    sonne = bpy.data.objects.get("Sonne")
    if not sonne:
        sonne = bpy.data.objects.new("Sonne", bpy.data.lights.new("Sonne", "SUN"))
        sc.collection.objects.link(sonne)
    sonne.data.energy = 3.2
    sonne.data.angle = math.radians(8)
    sonne.rotation_euler = (math.radians(38), math.radians(8), math.radians(-35))
    boden = bpy.data.materials.get("_boden_vorschau")
    if boden:
        boden.use_nodes = True
        b = boden.node_tree.nodes.get("Principled BSDF")
        b.inputs["Base Color"].default_value = (0.62, 0.63, 0.64, 1)
        b.inputs["Roughness"].default_value = 0.9


def kamera(ziel, richtung, abstand, ortho=None, linse=50, name="Kamera"):
    """Kamera blickt aus `richtung` (Vektor vom Ziel zur Kamera) auf `ziel`.
    ortho = Bildbreite in Metern für orthografische Ansicht."""
    cam = bpy.data.objects.get(name)
    if not cam:
        cam = bpy.data.objects.new(name, bpy.data.cameras.new(name))
        bpy.context.scene.collection.objects.link(cam)
    r = Vector(richtung).normalized()
    cam.location = Vector(ziel) + r * abstand
    cam.rotation_euler = (-r).to_track_quat("-Z", "Y").to_euler()
    cam.data.clip_end = 1000
    if ortho:
        cam.data.type = "ORTHO"
        cam.data.ortho_scale = ortho
    else:
        cam.data.type = "PERSP"
        cam.data.lens = linse
    bpy.context.scene.camera = cam
    return cam


def boden_ebene(hoehe, groesse=400, farbe=(1.0, 1.0, 1.0)):
    """Schattenfänger: große Ebene in Hintergrundfarbe."""
    name = "Bodenebene"
    if bpy.data.objects.get(name):
        bpy.data.objects.remove(bpy.data.objects[name], do_unlink=True)
    mat = bpy.data.materials.get("_boden_vorschau") or bpy.data.materials.new("_boden_vorschau")
    mat.diffuse_color = (*farbe, 1)
    s = groesse / 2
    ob = objekt(name, [(-s, -s, hoehe), (s, -s, hoehe), (s, s, hoehe), (-s, s, hoehe)], [[0, 1, 2, 3]])
    ob.data.materials.append(mat)
    return ob


def rendern(pfad):
    os.makedirs(os.path.dirname(pfad), exist_ok=True)
    bpy.context.scene.render.filepath = pfad
    bpy.ops.render.render(write_still=True)
    return pfad


# ---------------------------------------------------------------- Kontaktbogen

def _bild_laden(pfad):
    import numpy as np
    img = bpy.data.images.load(pfad, check_existing=False)
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    bpy.data.images.remove(img)
    return px[::-1]  # oben zuerst


def schrift_bild(text, breite, hoehe, groesse=0.42, farbe=(0.15, 0.15, 0.15), hintergrund=(1, 1, 1)):
    """Rendert eine Textzeile (Blender-Standardschrift) als Bild-Array, oben zuerst."""
    import numpy as np
    alte = bpy.context.window.scene if bpy.context.window else bpy.context.scene
    sc = bpy.data.scenes.new("_schrift")
    sc.render.engine = "BLENDER_WORKBENCH"
    sc.render.resolution_x, sc.render.resolution_y = breite, hoehe
    sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = "Standard"
    sc.display.shading.light = "FLAT"
    sc.display.shading.color_type = "SINGLE"
    sc.display.shading.single_color = farbe
    sc.display.render_aa = "16"
    sc.world = bpy.data.worlds.new("_schriftwelt")
    sc.world.color = hintergrund
    cu = bpy.data.curves.new("_t", "FONT")
    cu.body = text
    cu.align_x, cu.align_y = "CENTER", "CENTER"
    cu.size = groesse
    to = bpy.data.objects.new("_t", cu)
    sc.collection.objects.link(to)
    cam = bpy.data.objects.new("_tc", bpy.data.cameras.new("_tc"))
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = breite / hoehe
    cam.location = (0, 0, 5)
    sc.collection.objects.link(cam)
    sc.camera = cam
    pfad = os.path.join(bpy.app.tempdir, "_schrift.png")
    sc.render.filepath = pfad
    bpy.ops.render.render(write_still=True, scene=sc.name)
    px = _bild_laden(pfad)
    bpy.data.scenes.remove(sc)
    return px


def kontaktbogen(zeilen, pfad, rand=16, titel=None, beschriftung_h=34, hintergrund=(1, 1, 1)):
    """zeilen: Liste von Zeilen, jede Zeile Liste von (bildpfad, beschriftung).
    Bilder einer Zeile stehen nebeneinander, darunter die Beschriftung. Breite höchstens 1600 px."""
    import numpy as np
    bilder = [[(_bild_laden(p), t) for p, t in z] for z in zeilen]
    breiten = [sum(b.shape[1] for b, _ in z) + rand * (len(z) + 1) for z in bilder]
    W = max(breiten)
    titel_h = 46 if titel else 0
    H = titel_h + sum(max(b.shape[0] for b, _ in z) + beschriftung_h + rand for z in bilder) + rand
    bogen = np.ones((H, W, 4), dtype=np.float32)
    bogen[..., :3] = hintergrund
    y = rand
    if titel:
        t = schrift_bild(titel, W - 2 * rand, titel_h, groesse=0.5, hintergrund=hintergrund)
        bogen[y:y + titel_h, rand:rand + t.shape[1]] = t
        y += titel_h
    for z in bilder:
        zh = max(b.shape[0] for b, _ in z)
        x = rand + (W - (sum(b.shape[1] for b, _ in z) + rand * (len(z) + 1))) // 2
        for b, text in z:
            h, w = b.shape[:2]
            bogen[y:y + h, x:x + w] = b
            if text:
                t = schrift_bild(text, w, beschriftung_h, groesse=0.36 if w > 500 else 0.42, hintergrund=hintergrund)
                bogen[y + h:y + h + beschriftung_h, x:x + w] = t
            x += w + rand
        y += zh + beschriftung_h + rand
    img = bpy.data.images.new("_bogen", W, H, alpha=False)
    img.pixels[:] = bogen[::-1].ravel()
    img.filepath_raw = pfad
    img.file_format = "PNG"
    bpy.context.scene.render.image_settings.compression = 100
    img.save_render(pfad)
    bpy.data.images.remove(img)
    print(f"Kontaktbogen {pfad}: {W}×{H}")
    if W > 1600:
        print("⚠ Kontaktbogen breiter als 1600 px")
    return pfad
