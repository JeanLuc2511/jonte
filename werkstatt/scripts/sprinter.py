"""
Sprinter-Karosserie (W907, Kastenwagen) aus werkstatt/masse/sprinter.json.

Ergebnis:
  public/modelle/sprinter/karosserie.glb   – alle Teile als benannte Knoten oberster Ebene
  public/modelle/sprinter/aufbau.json      – je Kombination Lage der Teile, Räder, Kennmaße
  werkstatt/vorschau/…                     – Vorschauen und Kontaktbogen
  werkstatt/build/pruefung/…               – Prüfansichten jeder Kombination (nicht eingecheckt)

Aufruf: node werkstatt/scripts/bauen.mjs sprinter [--nur standard-hoch-heck-einzel] [--ohne-pruefung]

Blender-Koordinaten: +X hinten, +Z oben, Beifahrerseite bei -Y, Ursprung Laderaumboden/Trennwand/Innenseite Fahrerwand.
Alle Teile sind quer (Y) in Fahrzeugkoordinaten modelliert, die Website setzt sie bei z = 0.
"""
import bpy, bmesh, json, math, os, sys
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import werkbank as wb

ARG = wb.argumente()
REPO = ARG.get("repo") or os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
MASSE = wb.masse_laden(os.path.join(REPO, "werkstatt", "masse", "sprinter.json"))
m = wb.m

# ================================================================ Grundmaße

ALLG = MASSE["allgemein"]
B_AUSSEN = m(ALLG["breiteAussen"])
B = m(ALLG["laderaumBreite"])
B_RK = m(ALLG["breiteZwischenRadkaesten"])
WAND = (B_AUSSEN - B) / 2
Y_F = WAND                 # Außenhaut Fahrerseite
Y_B = -(B + WAND)          # Außenhaut Beifahrerseite
Y_M = -B / 2               # Fahrzeugmitte
HALB = B_AUSSEN / 2
HECK = 0.07                # Hecktürstärke (wie HECK_DICKE der Website)
HECK_UEBER = 0.03          # Stoßfänger steht hinter der Tür über
RADLAUF_LUFT = 0.06        # Luft zwischen Reifen und Radlauf (beim am höchsten sitzenden Rad)

LAENGEN = {l["id"]: l for l in MASSE["laengen"]}
DAECHER = {d["id"]: d for d in MASSE["daecher"]}
ANTRIEBE = {a["id"]: a for a in MASSE["antriebe"]}
REIFEN = {r["id"]: r for r in MASSE["bereifung"]}
KOMBIS = MASSE["kombinationen"]

BODEN_REF = m(ANTRIEBE["heck"]["bodenhoehe"])           # Karosserie ist auf den Heckantrieb modelliert
BODEN_MIN = min(m(a["bodenhoehe"]) for a in ANTRIEBE.values())
RAD_R = m(REIFEN["einzel"]["raddurchmesser"]) / 2
RAD_B = m(REIFEN["einzel"].get("reifenbreite", {"m": 0.235}))
ZW_B = m(REIFEN["zwilling"].get("reifenbreite", {"m": 0.195})) if "zwilling" in REIFEN else 0.195
ZW_R = m(REIFEN["zwilling"]["raddurchmesser"]) / 2 if "zwilling" in REIFEN else RAD_R
SPUR_V = m(ALLG.get("spurVorn", {"m": 1.72}))
SPUR_H = m(ALLG.get("spurHinten", {"m": 1.71}))


def gesamthoehe(dach, antrieb="heck", laenge=None):
    """Gesamthöhe aus der Kombinationstabelle (erste passende Zeile)."""
    for k in KOMBIS:
        if k["dach"] == dach and k["antrieb"] == antrieb and (laenge is None or k["laenge"] == laenge):
            return m(k["gesamthoehe"])
    return None


DACH_STAERKE = 0.035   # Dachblech + Spriegel über der Innenhöhe (an der Dachkante, Wölbung kommt dazu)


def dach_oben(dach):
    """Oberkante Dach (Kante) über Laderaumboden, Bezug Heckantrieb: Innenhöhe + Dachstärke."""
    return m(DAECHER[dach]["laderaumHoehe"]) + DACH_STAERKE


def innenhoehe(dach, antrieb):
    d = DAECHER[dach]
    if antrieb == "front" and "laderaumHoeheFront" in d:
        return m(d["laderaumHoeheFront"])
    return m(d["laderaumHoehe"])


def versatz(antrieb):
    """Wie weit die Karosserie (ohne Laderaumboden) beim Antrieb über dem Bezug Heckantrieb sitzt.
    Frontantrieb: Boden tiefer, Innenraum höher → Karosserie relativ zum Boden höher."""
    return round(innenhoehe("normal", antrieb) - innenhoehe("normal", "heck"), 4)


Z_KAB = dach_oben("normal")      # Fahrerhausdach = Normaldach
Z_SCHWELLER = -0.20              # Unterkante Seitenwand
Z_SCHULTER = 0.40                # Schulterlinie (Seitensicke oben)
Z_SICKE = (0.06, 0.15)           # Seitensicke im Laderaum (Kanal)
Z_NAHT = Z_KAB - 0.10            # Naht zum Hochdach

# ================================================================ Querschnitt

def profil_halb(z_oben, r=0.14, sicke=True, naht=None, schulter=Z_SCHULTER, unten=Z_SCHWELLER, einzug=0.055):
    """Halbes Profil einer Seite von unten nach oben: Liste (einzug_von_aussen, z).
    Immer gleich viele Punkte, damit sich Ringe verbinden lassen."""
    s0, s1 = Z_SICKE
    tief = 0.012 if sicke else 0.0
    sch = min(schulter, z_oben - r - 0.05)
    tief = 0.02 if sicke else 0.0
    pts = [(0.035, unten), (0.0, unten + 0.05),
           (0.0, s0 - 0.02), (tief, s0), (tief, s1), (0.0, s1 + 0.02),
           (0.0, sch), (0.016, sch + 0.02)]
    z_arc = z_oben - r
    if naht is not None and naht < z_arc - 0.08:
        # bis zur Naht wie Normaldach, dann Fuge und Aufsatz mit eigenem Einzug
        e_n = 0.016 + (einzug - 0.016) * (naht - sch) / max(0.01, (Z_KAB - 0.14) - sch)
        pts += [(e_n, naht - 0.01), (e_n + 0.012, naht + 0.004), (e_n + 0.004, naht + 0.02)]
        e_top = e_n + 0.03
    else:
        z1 = sch + 0.02 + (z_arc - sch - 0.02) * 0.33
        z2 = sch + 0.02 + (z_arc - sch - 0.02) * 0.66
        e = lambda z: 0.016 + (einzug - 0.016) * (z - sch - 0.02) / max(0.01, z_arc - sch - 0.02)
        pts += [(e(z1), z1), (e(z1) + 1e-4, z1 + 1e-4), (e(z2), z2)]
        e_top = einzug
    # Dachkante als Viertelkreis (4 Segmente)
    cx, cz = e_top + r, z_arc
    for i in range(5):
        a = math.pi * (1 - i / 8)  # 180° → 90°
        pts.append((cx + r * math.cos(a), cz + r * math.sin(a)))
    return pts


def ring_offen(x, z_oben, **kw):
    """Profil Beifahrerseite unten → Dach → Fahrerseite unten (Blender y, z)."""
    h = profil_halb(z_oben, **kw)
    li = [(x, Y_B + e, z) for e, z in h]
    mitte = [(x, Y_M, z_oben + 0.012)]
    re = [(x, Y_F - e, z) for e, z in reversed(h)]
    return li + mitte + re


def ring_zu(x, z_oben, z_unten, breite_halb=HALB, r=0.14, **kw):
    """Geschlossener Ring für das Fahrerhaus: Profil plus Boden, schmaler/höher variierbar."""
    h = profil_halb(z_oben, r=r, sicke=False, unten=z_unten, **kw)
    d = HALB - breite_halb
    li = [(x, Y_B + e + d, z) for e, z in h]
    mitte = [(x, Y_M, z_oben + 0.012)]
    re = [(x, Y_F - e - d, z) for e, z in reversed(h)]
    unten = [(x, Y_M, z_unten - 0.005)]
    return li + mitte + re + unten


# ================================================================ Teile

TEILE = {}        # name → Objekt (Ursprung gesetzt)
TEIL_LAENGE = {}  # name → Nennlänge in X


def teil_fertig(name, objekte, x0, laenge=None):
    ob = wb.vereinen(name, objekte)
    zmin = min(v.co.z for v in ob.data.vertices)
    wb.ursprung(ob, (x0, 0.0, zmin))
    TEILE[name] = ob
    if laenge is not None:
        TEIL_LAENGE[name] = laenge
    return ob


def schale(name, x0, x1, z_oben, naht=None, mat="lack"):
    """Wandschale (außen) eines Abschnitts, offen nach vorne/hinten und unten."""
    r = 0.16 if naht else 0.14
    ringe = [ring_offen(x0, z_oben, r=r, naht=naht), ring_offen(x1, z_oben, r=r, naht=naht)]
    ob = wb.loft(name, ringe, mat, deckel=(False, False))
    return ob


def innenausbau(x0, x1, z_oben, spriegel=True):
    """Boden, Unterboden, Innenblech, Spriegel und Wandunterkante eines Abschnitts."""
    H = m_dach_innen(z_oben)
    teile = []
    teile.append(wb.kasten("unterboden", x0, x1, Y_B + 0.04, Y_F - 0.04, Z_SCHWELLER + 0.02, -0.10, "kunststoff", fase=0.0))
    # Innenblech als offenes U (Seiten + Dach), 2 cm innerhalb der Laderaummaße
    yb, yf, zi = Y_B + WAND - 0.004, Y_F - WAND + 0.004, H
    rr = 0.10
    pts = [(yb, 0.0), (yb, zi - rr)]
    for i in range(1, 4):
        a = math.pi * (1 - i / 8)
        pts.append((yb + rr + rr * math.cos(a), zi - rr + rr * math.sin(a)))
    pts += [(yb + rr, zi), (yf - rr, zi)]
    for i in range(1, 4):
        a = math.pi * (0.5 - i / 8)
        pts.append((yf - rr + rr * math.cos(a), zi - rr + rr * math.sin(a)))
    pts += [(yf, zi - rr), (yf, 0.0)]
    ringe = [[(x0, y, z) for y, z in pts], [(x1, y, z) for y, z in pts]]
    ib = wb.loft("innen", ringe, "innenblech", deckel=(False, False))
    teile.append(ib)
    if spriegel:
        xm = (x0 + x1) / 2
        d = 0.025
        inner = [(y + (d if y < Y_M else -d) * (1 if abs(y - yb) < 1e-6 or abs(y - yf) < 1e-6 else 0.7),
                  min(z, zi - d) if z > zi - rr - 1e-6 else z) for y, z in pts]
        loop = [(xm - 0.025, y, z) for y, z in pts] + [(xm - 0.025, y, z) for y, z in reversed(inner)]
        loop2 = [(xm + 0.025, y, z) for y, z in pts] + [(xm + 0.025, y, z) for y, z in reversed(inner)]
        sp = wb.loft("spriegel", [loop, loop2], "innenblech", deckel=(True, True))
        teile.append(sp)
    # Wandunterkante: Streifen von Außenhaut zu Innenblech
    for y_a, y_i in ((Y_B + 0.035, Y_B + WAND), (Y_F - 0.035, Y_F - WAND)):
        lo, hi = sorted((y_a, y_i))
        teile.append(wb.kasten("schweller", x0, x1, lo, hi, Z_SCHWELLER, 0.0, "kunststoff", fase=0.0))
    return teile


def m_dach_innen(z_oben):
    return z_oben - 0.05


def feld(dach):
    z = dach_oben(dach)
    naht = Z_NAHT if dach != "normal" else None
    teile = [schale("schale", 0.0, 1.0, z, naht)] + innenausbau(0.0, 1.0, z)
    ob = teil_fertig(f"feld_{dach}", teile, 0.0, 1.0)
    return ob


def radlauf_bogen(name, xm, zm, r_in, r_aus, y0, y1, mat="kunststoff", seg=18, von=-8, bis=188):
    """Ausgestellter Radlauf: Ringsegment um (xm, zm), quer von y0 bis y1.
    Aus Einzelvierecken gebaut – ein C-förmiges Vieleck würde beim Triangulieren zur Scheibe."""
    verts, faces = [], []
    for i in range(seg + 1):
        a = math.radians(von + (bis - von) * i / seg)
        c, s_ = -math.cos(a), math.sin(a)
        for r in (r_aus, r_in):
            for y in (y0, y1):
                verts.append((xm + r * c, y, zm + r * s_))
    # je Station 4 Punkte: (aus,y0) (aus,y1) (in,y0) (in,y1)
    for i in range(seg):
        a, b = 4 * i, 4 * (i + 1)
        faces += [[a, b, b + 1, a + 1],          # außen (Bogenrücken)
                  [a + 2, a + 3, b + 3, b + 2],  # innen (zum Rad)
                  [a, a + 2, b + 2, b],          # Stirn y0
                  [a + 1, b + 1, b + 3, a + 3]]  # Stirn y1
    n = 4 * seg
    faces += [[0, 1, 3, 2], [n, n + 2, n + 3, n + 1]]
    ob = wb.objekt(name, verts, faces, mat)
    wb.normalen_nach_aussen(ob)
    if r_aus - r_in > 0.03:
        wb.fase(ob, 0.006, 30)
    return ob


def radhaus_innen(xm, zm, r_aus, y_aus, y_in):
    """Radhaus von außen gesehen: Schale über dem Rad und Rückwand (mittelgrau), damit der Reifen davor absetzt."""
    lo, hi = min(y_aus, y_in) + 0.02, max(y_aus, y_in) - 0.02
    schale_ = radlauf_bogen("radhausschale", xm, zm, r_aus - 0.004, r_aus + 0.002, lo, hi, "lack_dunkel", von=-5, bis=185)
    pts = [(xm, zm - 0.05)]
    for i in range(19):
        a = math.radians(-5 + 190 * i / 18)
        pts.append((xm - (r_aus - 0.002) * math.cos(a), zm + (r_aus - 0.002) * math.sin(a)))
    yw = hi if y_in > y_aus else lo
    wand = wb.prisma("radhauswand", pts[::-1], yw - 0.006, yw + 0.006, "lack_dunkel", achse="Y")
    return [schale_, wand]


def radlauf_mitte_z():
    """Radlaufmitte relativ zur Karosserie: das am höchsten sitzende Rad aller Antriebe."""
    return max(RAD_R - m(a["bodenhoehe"]) - versatz(a["id"]) for a in ANTRIEBE.values())


def laderaumboden():
    """Laderaumboden (Holz) als eigenes Teil, Nennlänge 1 m – wird auf die Laderaumlänge gestreckt.
    Getrennt von der Karosserie, weil die beim Frontantrieb relativ zum Boden höher sitzt."""
    b = wb.kasten("platte", 0.0, 1.0, Y_B + WAND, Y_F - WAND, -0.018, 0.0, "boden", fase=0.0)
    return teil_fertig("boden", [b], 0.0, 1.0)


def achse(dach):
    """Abschnitt über der Hinterachse: Radlauf außen, Radhaus innen. Radmitte bei x = Länge/2."""
    z = dach_oben(dach)
    naht = Z_NAHT if dach != "normal" else None
    A = ACHS_LAENGE
    xm = A / 2
    zm = radlauf_mitte_z()
    r_aus = RAD_R + RADLAUF_LUFT
    teile_ = [schale("schale", 0.0, A, z, naht)] + innenausbau(0.0, A, z, spriegel=False)
    sh = teile_[0]
    # Radläufe aus der Außenhaut und dem Schweller schneiden
    for o in [sh] + [t for t in teile_ if t.name.startswith("schweller") or t.name.startswith("unterboden") or t.name.startswith("boden")]:
        for y0, y1 in ((Y_B - 0.1, Y_B + 0.40), (Y_F - 0.40, Y_F + 0.1)):
            c = wb.zylinder("cut", (xm, (y0 + y1) / 2, zm), r_aus, y1 - y0, None, segmente=28)
            wb.boolesch(o, c)
    # Radhaus innen (Kasten auf dem Boden)
    rkH = RK_HOEHE
    for lo, hi in ((Y_B + WAND, Y_B + WAND + RK_B), (Y_F - WAND - RK_B, Y_F - WAND)):
        teile_.append(wb.kasten("radhaus", xm - RK_L / 2, xm + RK_L / 2, lo, hi, -0.10, rkH, "innenblech", fase=0.03, segmente=2))
        # Radhausschale unter Boden (dunkel), damit man nicht ins Leere schaut
        y_aus = Y_B if lo < Y_M else Y_F
        y_in = (Y_B + 0.42) if lo < Y_M else (Y_F - 0.42)
        teile_ += radhaus_innen(xm, zm, r_aus, y_aus, y_in)
    # Ausgestellte Radläufe (schwarz), stehen 2 cm über
    teile_.append(radlauf_bogen("radlauf_b", xm, zm, r_aus, r_aus + 0.075, Y_B - 0.022, Y_B + 0.03))
    teile_.append(radlauf_bogen("radlauf_f", xm, zm, r_aus, r_aus + 0.075, Y_F - 0.03, Y_F + 0.022))
    for t in teile_:
        if t.name.startswith("schale"):
            wb.glatt(t, 30)
    return teil_fertig(f"achse_{dach}", teile_, 0.0, A)


def tueroeffnung(dach, laenge_oeffnung, h_oeffnung):
    """Wandabschnitt mit Öffnung für die Schiebetür (Beifahrerseite). Öffnung bei x = RAHMEN … Länge-RAHMEN."""
    z = dach_oben(dach)
    naht = Z_NAHT if dach != "normal" else None
    Lt = laenge_oeffnung + 2 * TUER_RAHMEN
    teile_ = [schale("schale", 0.0, Lt, z, naht)] + innenausbau(0.0, Lt, z, spriegel=False)
    for o in list(teile_):
        if o.name.startswith(("schale", "innen", "schweller")):
            c = wb.kasten("cut", TUER_RAHMEN, Lt - TUER_RAHMEN, Y_B - 0.2, Y_B + WAND + 0.03, -0.005, h_oeffnung, None, fase=0.0)
            wb.boolesch(o, c)
    # Türrahmen innen (Laibung) dunkel abgesetzt
    teile_.append(wb.kasten("trittstufe", TUER_RAHMEN, Lt - TUER_RAHMEN, Y_B + 0.01, Y_B + WAND + 0.01, Z_SCHWELLER + 0.02, -0.005, "kunststoff", fase=0.004))
    # Führungsschiene außen in Höhe der Schulter (typische Schiebetürschiene am Heckabschnitt)
    return teil_fertig(f"tueroeffnung_{dach}", teile_, 0.0, Lt)


def schiebetuer(dach, laenge_oeffnung, h_oeffnung):
    """Schiebetür Beifahrerseite: Außenblatt folgt dem Profil, 4 cm stark."""
    z = dach_oben(dach)
    naht = Z_NAHT if dach != "normal" else None
    L_t = laenge_oeffnung + 0.05
    h = profil_halb(z, r=0.16 if naht else 0.14, naht=naht)
    z_top = h_oeffnung + 0.035
    # Profilpunkte im Türbereich (Beifahrerseite), außen 4 mm vor der Haut
    pts = [(e, zz) for e, zz in h if Z_SCHWELLER + 0.02 <= zz <= z_top]
    def e_bei(zq):
        for (e0, z0), (e1, z1) in zip(h, h[1:]):
            if z0 <= zq <= z1 and z1 > z0:
                return e0 + (e1 - e0) * (zq - z0) / (z1 - z0)
        return h[-1][0]
    pts = [(e_bei(Z_SCHWELLER + 0.025), Z_SCHWELLER + 0.025)] + pts + [(e_bei(z_top), z_top)]
    aussen = [(Y_B + e - 0.004, zz) for e, zz in pts]
    innen = [(y + 0.04, zz) for y, zz in reversed(aussen)]
    poly = aussen + innen
    x0 = 0.0
    blatt = wb.prisma("blatt", [(zz, y) for y, zz in poly], x0, L_t, "lack", achse="X")
    # prisma(achse X) erwartet (y, z): Punkte tauschen zurück
    blatt.data.transform(Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
    blatt.data.flip_normals()
    wb.normalen_nach_aussen(blatt)
    wb.fase(blatt, 0.008, 40)
    wb.glatt(blatt, 30)
    teile_ = [blatt]
    # Griff (waagrecht, schwarz) vorne an der Tür
    y_g = Y_B + e_bei(0.33) - 0.012
    teile_.append(wb.kasten("griff", 0.10, 0.30, y_g - 0.02, y_g, 0.30, 0.345, "kunststoff", fase=0.008))
    return teil_fertig(f"schiebetuer_{dach}", teile_, 0.0, L_t)


def heck(dach):
    """Hecktüren mit Fuge, hohe senkrechte Rückleuchten, Stoßfänger mit Trittstufe. Beginnt bei x = 0 (= Laderaumlänge)."""
    z = dach_oben(dach)
    naht = Z_NAHT if dach != "normal" else None
    r = 0.16 if naht else 0.14
    h = profil_halb(z, r=r, naht=naht, sicke=False)
    ring = ([(Y_B + e, zz) for e, zz in h] + [(Y_M, z + 0.012)] + [(Y_F - e, zz) for e, zz in reversed(h)])
    ring = [(y, zz) for y, zz in ring]
    # geschlossenes Profil (unten zu) entlang X extrudieren
    poly = ring
    verts0 = [(0.0, y, zz) for y, zz in poly]
    verts1 = [(HECK, y, zz) for y, zz in poly]
    tuer = wb.loft("tueren", [verts0, verts1], "lack", deckel=(True, True))
    wb.fase(tuer, 0.012, 40)
    wb.glatt(tuer, 30)
    teile_ = [tuer]
    z_tuer_oben = z - 0.17
    # Türfuge in der Mitte + Fugen an den Säulen (dunkle Linien)
    teile_.append(wb.kasten("fuge_m", HECK - 0.002, HECK + 0.004, Y_M - 0.004, Y_M + 0.004, -0.10, z_tuer_oben, "kunststoff", fase=0.0))
    for y in (Y_B + 0.20, Y_F - 0.20):
        teile_.append(wb.kasten("fuge_s", HECK - 0.002, HECK + 0.004, y - 0.003, y + 0.003, -0.10, z_tuer_oben, "kunststoff", fase=0.0))
    teile_.append(wb.kasten("fuge_o", HECK - 0.002, HECK + 0.004, Y_B + 0.20, Y_F - 0.20, z_tuer_oben - 0.003, z_tuer_oben + 0.003, "kunststoff", fase=0.0))
    # Griff (waagrecht) und Scharniere
    teile_.append(wb.kasten("griff", HECK, HECK + 0.03, Y_M - 0.22, Y_M - 0.04, 0.42, 0.47, "kunststoff", fase=0.008))
    for y in (Y_B + 0.21, Y_F - 0.21):
        for zz in (0.15, z_tuer_oben - 0.35):
            teile_.append(wb.kasten("scharnier", HECK, HECK + 0.025, y - 0.05, y + 0.05, zz, zz + 0.07, "kunststoff", fase=0.006))
    # Rückleuchten: hoch und senkrecht in den Säulen, leicht um die Ecke gezogen
    z_l0, z_l1 = 0.05 + (0.70 - BODEN_REF), 0.05 + (1.62 - BODEN_REF)
    for seite in (-1, 1):
        y_a = Y_B if seite < 0 else Y_F
        y_i = y_a - seite * 0.165
        lo, hi = sorted((y_a + seite * 0.006, y_i))
        teile_.append(wb.kasten("leuchte", HECK - 0.10, HECK + 0.022, lo, hi, z_l0, z_l1, "licht_hinten", fase=0.02, segmente=2))
        # Blinker/Rückfahrlicht-Segment (heller Streifen in der Mitte der Leuchte)
        teile_.append(wb.kasten("leuchte_w", HECK + 0.018, HECK + 0.026, lo + 0.02, hi - 0.02, z_l0 + 0.30, z_l0 + 0.40, "licht_vorn", fase=0.004))
    # Dritte Bremsleuchte oben
    teile_.append(wb.kasten("bremsleuchte", HECK - 0.01, HECK + 0.015, Y_M - 0.20, Y_M + 0.20, z - 0.11, z - 0.08, "licht_hinten", fase=0.006))
    # Stoßfänger schwarz mit Trittstufe, über die ganze Breite und um die Ecken
    zb0, zb1 = 0.40 - BODEN_REF, 0.64 - BODEN_REF
    teile_.append(wb.kasten("stossfaenger", -0.20, HECK + HECK_UEBER, Y_B - 0.012, Y_F + 0.012, zb0, zb1, "kunststoff", fase=0.035, segmente=2))
    teile_.append(wb.kasten("tritt", HECK, HECK + HECK_UEBER + 0.12, Y_M - 0.45, Y_M + 0.45, zb1 - 0.05, zb1 - 0.01, "kunststoff", fase=0.01))
    return teil_fertig(f"heck_{dach}", teile_, 0.0)


def e_naht(einzug=0.055):
    """Einzug der Außenhaut an der Hochdach-Naht (wie in profil_halb)."""
    sch = Z_SCHULTER
    return 0.016 + (einzug - 0.016) * (Z_NAHT - sch) / max(0.01, (Z_KAB - 0.14) - sch)


def uebergang(dach):
    """Stufe vom Fahrerhausdach zum höheren Dach: schräge, gerundete Haube über dem Fahrerhaus."""
    z = dach_oben(dach)
    x_vorn = X_VORN + 1.76   # kurz hinter der Oberkante der Windschutzscheibe
    e_n = e_naht()
    l_ = 0.02 - x_vorn
    stationen = [(x_vorn, Z_KAB + 0.012), (x_vorn + 0.18 * l_, Z_KAB + (z - Z_KAB) * 0.45),
                 (x_vorn + 0.45 * l_, Z_KAB + (z - Z_KAB) * 0.82), (x_vorn + 0.78 * l_, z - 0.008), (0.02, z)]
    ringe = []
    for x, zt in stationen:
        r = min(0.16, (zt - Z_NAHT) * 0.55)
        e_top = e_n + 0.03
        halb = [(e_n + 0.004, Z_NAHT + 0.02)]
        cx, cz = e_top + r, zt - r
        for i in range(5):
            a = math.pi * (1 - i / 8)
            halb.append((cx + r * math.cos(a), cz + r * math.sin(a)))
        ring = [(x, Y_B + e, zz) for e, zz in halb] + [(x, Y_M, zt + 0.012)] + [(x, Y_F - e, zz) for e, zz in reversed(halb)]
        ringe.append(ring)
    ob = wb.loft("haube", ringe, "lack", deckel=(True, False))
    wb.glatt(ob, 35)
    return teil_fertig(f"uebergang_{dach}", [ob], x_vorn)


def rad(name, zwilling=False):
    """Rad mit Reifen (gummi), Felge und Nabe; Achse entlang Blender-Y (= Website-Z), Ursprung Radmitte."""
    teile_ = []
    if zwilling:
        r, b = ZW_R, ZW_B
        mitten = [-(b / 2 + 0.008), b / 2 + 0.008]
    else:
        r, b = RAD_R, RAD_B
        mitten = [0.0]
    for i, ym in enumerate(mitten):
        teile_.append(reifen(f"reifen{i}", r, b, ym))
        felge_r = 0.203  # 16 Zoll
        for s in (-1, 1):
            if zwilling and ((i == 0 and s > 0) or (i == 1 and s < 0)):
                continue
            yf = ym + s * (b / 2 - 0.035)
            teile_.append(wb.zylinder("felge", (0, yf, 0), felge_r, 0.012, "felge", segmente=24, fase=0.0))
            teile_.append(wb.zylinder("nabe", (0, yf + s * 0.012, 0), 0.075, 0.03, "felge", segmente=12, fase=0.006))
            for k in range(6):  # Radbolzen-Kranz als kleine Kästchen
                a = k * math.pi / 3
                teile_.append(wb.kasten("bolzen", 0.11 * math.cos(a) - 0.012, 0.11 * math.cos(a) + 0.012,
                                        yf + s * 0.004 - 0.008, yf + s * 0.004 + 0.008,
                                        0.11 * math.sin(a) - 0.012, 0.11 * math.sin(a) + 0.012, "felge", fase=0.0))
    ob = wb.vereinen(name, teile_)
    wb.ursprung(ob, (0, 0, 0))
    TEILE[name] = ob
    return ob


def reifen(name, r, b, ym, seg=28):
    """Reifen als gedrehtes Profil (abgerundete Flanke, Lauffläche)."""
    rf = 0.205
    prof = [(rf, -b / 2 + 0.01), (r - 0.04, -b / 2), (r - 0.012, -b / 2 + 0.012), (r, -b / 2 + 0.035),
            (r, b / 2 - 0.035), (r - 0.012, b / 2 - 0.012), (r - 0.04, b / 2), (rf, b / 2 - 0.01)]
    verts, faces = [], []
    n = len(prof)
    for k in range(seg):
        a = 2 * math.pi * k / seg
        for rr, yy in prof:
            verts.append((rr * math.cos(a), ym + yy, rr * math.sin(a)))
    for k in range(seg):
        k2 = (k + 1) % seg
        for i in range(n - 1):
            faces.append([k * n + i, k * n + i + 1, k2 * n + i + 1, k2 * n + i])
        faces.append([k * n + n - 1, k * n, k2 * n, k2 * n + n - 1])  # innen zu
    ob = wb.objekt(name, verts, faces, "gummi")
    wb.normalen_nach_aussen(ob)
    wb.glatt(ob, 40)
    return ob


def stern(x, y, z, r):
    """Emblem: Plakette (gummi), Ring und Stern mit drei Zacken (felge), Blick nach -X."""
    teile_ = [wb.zylinder("plakette", (x + 0.004, y, z), r, 0.014, "gummi", achse="X", segmente=32, fase=0.003)]
    # Ring als Kranz aus Vierecken
    verts, faces, seg = [], [], 32
    r_a, r_i = r * 0.92, r * 0.80
    for i in range(seg):
        a = 2 * math.pi * i / seg
        for rr in (r_a, r_i):
            for xx in (x - 0.008, x - 0.002):
                verts.append((xx, y + rr * math.cos(a), z + rr * math.sin(a)))
    for i in range(seg):
        a, b = 4 * i, 4 * ((i + 1) % seg)
        faces += [[a, b, b + 1, a + 1], [a + 2, a + 3, b + 3, b + 2], [a, a + 2, b + 2, b], [a + 1, b + 1, b + 3, a + 3]]
    ring = wb.objekt("ring", verts, faces, "felge")
    wb.normalen_nach_aussen(ring)
    teile_.append(ring)
    # drei Zacken (oben, unten links, unten rechts) als flache Rauten mit Grat
    for k in range(3):
        a = math.radians(90 + 120 * k)
        ca, sa = math.cos(a), math.sin(a)
        cb, sb = -sa, ca            # quer zur Zacke
        spitze, breite, hinten = r * 0.84, r * 0.17, r * 0.10
        def p(l, q, xx):
            return (xx, y + l * ca + q * cb, z + l * sa + q * sb)
        v = [p(spitze, 0, x - 0.006), p(0, breite, x - 0.006), p(-hinten, 0, x - 0.006), p(0, -breite, x - 0.006),
             p(spitze * 0.5, 0, x - 0.014)]       # Grat steht vor
        f = [[0, 4, 1], [1, 4, 2], [2, 4, 3], [3, 4, 0], [0, 1, 2, 3]]
        z_ = wb.objekt("zacke", v, f, "felge")
        wb.normalen_nach_aussen(z_)
        teile_.append(z_)
    return teile_


# ---------------------------------------------------------------- Fahrerhaus

def front():
    """Fahrerhaus: Haube, Kühlermaske, Scheinwerfer, Stoßfänger, Scheiben, Türen, Spiegel, Sitze. Endet bei x = 0."""
    xv = X_VORN  # Front (Stoßfänger) bei negativem x
    zb = lambda h: h - BODEN_REF      # Höhe über Fahrbahn → über Laderaumboden
    unten_kab = zb(0.40)
    # Stationen: (Abstand von vorn, Dachlinie über Fahrbahn, Halbbreite, Dachkantenradius, Unterkante über Fahrbahn)
    xa = -X_VORN  # Länge Fahrerhaus
    z_kab_road = Z_KAB + BODEN_REF
    st = [
        (0.000, 1.000, HALB - 0.085, 0.10, 0.44),
        (0.035, 1.085, HALB - 0.040, 0.13, 0.42),
        (0.110, 1.130, HALB - 0.012, 0.17, 0.42),
        (0.400, 1.200, HALB - 0.004, 0.19, Z_SCHWELLER + BODEN_REF),
        (0.700, 1.260, HALB, 0.20, Z_SCHWELLER + BODEN_REF),
        (0.980, 1.330, HALB, 0.13, Z_SCHWELLER + BODEN_REF),
        (1.360, 1.830, HALB, 0.12, Z_SCHWELLER + BODEN_REF),
        (1.700, z_kab_road - 0.05, HALB, 0.12, Z_SCHWELLER + BODEN_REF),
        (1.840, z_kab_road, HALB, 0.14, Z_SCHWELLER + BODEN_REF),
        (xa, z_kab_road, HALB, 0.14, Z_SCHWELLER + BODEN_REF),
    ]
    X_WS0, X_WS1 = xv + 0.980, xv + 1.700  # Windschutzscheibe unten/oben
    ringe = []
    for dx, zt, bh, r, zu in st:
        ringe.append(ring_zu(xv + dx, zb(zt), zb(zu), breite_halb=bh, r=r, schulter=min(Z_SCHULTER, zb(zt) - r - 0.06)))
    schale_ = wb.loft("kabine", ringe, "lack")
    # Vorderer Radlauf
    xa_v = ACHSE_V
    zm = radlauf_mitte_z()
    r_aus = RAD_R + RADLAUF_LUFT
    for y0, y1 in ((Y_B - 0.1, Y_B + 0.42), (Y_F - 0.42, Y_F + 0.1)):
        c = wb.zylinder("cut", (xa_v, (y0 + y1) / 2, zm), r_aus, y1 - y0, None, segmente=28)
        wb.boolesch(schale_, c)
    wb.glatt(schale_, 32)
    teile_ = [schale_]
    teile_.append(radlauf_bogen("radlauf_b", xa_v, zm, r_aus, r_aus + 0.07, Y_B - 0.02, Y_B + 0.03, von=-5, bis=185))
    teile_.append(radlauf_bogen("radlauf_f", xa_v, zm, r_aus, r_aus + 0.07, Y_F - 0.03, Y_F + 0.02, von=-5, bis=185))
    for y_aus, y_in in ((Y_B, Y_B + 0.42), (Y_F, Y_F - 0.42)):
        teile_ += radhaus_innen(xa_v, zm, r_aus, y_aus, y_in)

    # --- Stoßfänger vorn: schwarz, um die Ecken gezogen (Grundriss gerundet)
    zs0, zs1 = zb(0.34), zb(0.62)
    plan = []
    rr = 0.22
    for i in range(7):
        a = math.pi / 2 * i / 6
        plan.append((xv - 0.04 + rr - rr * math.cos(a), Y_F + 0.012 - rr + rr * math.sin(a) * 0 + rr * (1 - math.sin(a)) * 0))
    plan = [(xv + 0.42, Y_F + 0.012)]
    for i in range(7):
        a = math.pi / 2 * (1 - i / 6)
        plan.append((xv - 0.045 + rr - rr * math.cos(a), Y_F + 0.012 - rr + rr * math.sin(a)))
    for i in range(7):
        a = math.pi / 2 * (i / 6)
        plan.append((xv - 0.045 + rr - rr * math.cos(a), Y_B - 0.012 + rr - rr * math.sin(a)))
    plan.append((xv + 0.42, Y_B - 0.012))
    plan = plan[::-1]
    sf = wb.prisma("stossfaenger", plan, zs0, zs1, "kunststoff", achse="Z")
    wb.fase(sf, 0.03, 40, segmente=2)
    teile_.append(sf)
    # Lufteinlass unten im Stoßfänger
    teile_.append(wb.kasten("einlass", xv - 0.052, xv - 0.035, Y_M - 0.55, Y_M + 0.55, zb(0.39), zb(0.48), "gummi", fase=0.01))

    # --- Kühlermaske: großes Trapez (unten breiter), Rahmen dunkel, drei silberne Lamellen (ohne Stern)
    def trapez(yo, yu, z0, z1, f=0.05):
        return [(Y_M - yu + f, z0), (Y_M + yu - f, z0), (Y_M + yu, z0 + f), (Y_M + yo, z1 - f), (Y_M + yo - f, z1),
                (Y_M - yo + f, z1), (Y_M - yo, z1 - f), (Y_M - yu, z0 + f)]
    gz0, gz1 = zb(0.63), zb(1.02)
    rahmen = wb.prisma("grill_rahmen", [(zz, y) for y, zz in trapez(0.43, 0.50, gz0, gz1)], xv - 0.035, xv + 0.03, "lack_dunkel", achse="X")
    rahmen.data.transform(Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))); rahmen.data.flip_normals(); wb.normalen_nach_aussen(rahmen)
    wb.fase(rahmen, 0.012, 40)
    teile_.append(rahmen)
    innen_ = wb.prisma("grill", [(zz, y) for y, zz in trapez(0.385, 0.45, gz0 + 0.04, gz1 - 0.04, 0.035)], xv - 0.042, xv + 0.0, "gummi", achse="X")
    innen_.data.transform(Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))); innen_.data.flip_normals(); wb.normalen_nach_aussen(innen_)
    teile_.append(innen_)
    for i in range(3):
        zz = gz0 + 0.04 + (gz1 - gz0 - 0.08) * (i + 0.5) / 3
        bh = 0.45 - (0.45 - 0.385) * (zz - gz0) / (gz1 - gz0) - 0.03
        teile_.append(wb.kasten("lamelle", xv - 0.055, xv - 0.025, Y_M - bh, Y_M + bh, zz - 0.026, zz + 0.026, "felge", fase=0.014, segmente=2))

    # Emblem in der Grillmitte: dunkle Plakette, darauf Ring und Dreizackstern (selbst modelliert, Entscheidung Jean-Luc 29.11.2026)
    z_mitte = gz0 + 0.04 + (gz1 - gz0 - 0.08) * 0.5
    teile_ += stern(xv - 0.058, Y_M, z_mitte, 0.085)

    # --- Scheinwerfer: breit, oben der Haubenkante folgend, innen spitz zum Grill, um die Ecke gezogen.
    #     Helle Linse mit dunklem Einsatz → heller Rand oben und außen (Tagfahrlicht-Bogen).
    for seite in (-1, 1):
        ya = Y_F if seite > 0 else Y_B
        kurve = [(xv - 0.008, Y_M + seite * 0.45), (xv - 0.008, Y_M + seite * 0.62), (xv - 0.008, ya - seite * 0.12),
                 (xv + 0.010, ya - seite * 0.06), (xv + 0.04, ya - seite * 0.022), (xv + 0.12, ya - seite * 0.006),
                 (xv + 0.22, ya - seite * 0.004)]
        z_unten = [zb(0.94), zb(0.86), zb(0.82), zb(0.82), zb(0.83), zb(0.86), zb(0.95)]
        z_oben = [zb(1.01), zb(1.045), zb(1.07), zb(1.075), zb(1.075), zb(1.07), zb(1.05)]
        n = len(kurve)
        verts, faces = [], []
        for (x, y), zu, zo in zip(kurve, z_unten, z_oben):
            verts += [(x, y, zu), (x, y, zo)]
        for (x, y), zu, zo in zip(kurve, z_unten, z_oben):
            ein = 0.06 if x > xv + 0.03 else 0.0
            verts += [(x + 0.06, y - seite * ein, zu), (x + 0.06, y - seite * ein, zo)]
        for i in range(n - 1):
            a_, b_ = 2 * i, 2 * (i + 1)
            faces.append([a_, b_, b_ + 1, a_ + 1])
            faces.append([2 * n + a_ + 1, 2 * n + b_ + 1, 2 * n + b_, 2 * n + a_])
            faces.append([a_ + 1, b_ + 1, 2 * n + b_ + 1, 2 * n + a_ + 1])
            faces.append([a_, 2 * n + a_, 2 * n + b_, b_])
        faces.append([0, 1, 2 * n + 1, 2 * n])
        faces.append([2 * n - 2, 4 * n - 2, 4 * n - 1, 2 * n - 1])
        sw = wb.objekt("scheinwerfer", verts, faces, "licht_vorn")
        wb.normalen_nach_aussen(sw)
        teile_.append(sw)
        # dunkler Einsatz auf der Frontfläche (lässt oben und außen einen hellen Bogen frei)
        ys = [Y_M + seite * 0.47, Y_M + seite * 0.62, ya - seite * 0.16]
        zu_ = [zb(0.95), zb(0.875), zb(0.84)]
        zo_ = [zb(0.995), zb(1.02), zb(1.035)]
        verts = [(xv - 0.014, y, z) for y, z in zip(ys, zu_)] + [(xv - 0.014, y, z) for y, z in zip(reversed(ys), reversed(zo_))]
        ein = wb.objekt("scheinwerfer_innen", verts, [list(range(6)) if seite < 0 else list(range(6))[::-1]], "lack_dunkel")
        sol = ein.modifiers.new("d", "SOLIDIFY"); sol.thickness = 0.006; wb.anwenden(ein)
        teile_.append(ein)
        # Linsen (Projektoren) im Einsatz
        for yy in (ya - seite * 0.26, ya - seite * 0.40):
            teile_.append(wb.zylinder("linse", (xv - 0.022, yy, zb(0.94)), 0.045, 0.014, "licht_vorn", achse="X", segmente=14))
        # Tagfahr-/Nebellicht im Stoßfänger
        teile_.append(wb.kasten("tfl", xv - 0.05, xv - 0.02, min(ya - seite * 0.30, ya - seite * 0.12), max(ya - seite * 0.30, ya - seite * 0.12),
                                zb(0.45), zb(0.50), "licht_vorn", fase=0.008))

    # --- Windschutzscheibe (folgt der Dachlinie zwischen den Stationen)
    def dach_z(x):
        pts = [(xv + dx, zb(zt)) for dx, zt, *_ in st]
        for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
            if x0 <= x <= x1:
                return z0 + (z1 - z0) * (x - x0) / (x1 - x0)
        return pts[-1][1]
    ws = []
    xs = [X_WS0 + 0.03, X_WS0 + 0.25, X_WS1 - 0.25, X_WS1 - 0.03]
    breit_u, breit_o = HALB - 0.135, HALB - 0.19   # W907: Scheibe fast über die ganze Breite, oben etwas schmaler
    for i, x in enumerate(xs):
        bh = breit_u + (breit_o - breit_u) * i / 3
        z = dach_z(x) + 0.006
        ws.append([(x, Y_M - bh, z), (x, Y_M + bh, z)])
    verts = [p for row in ws for p in row]
    faces = [[2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2] for i in range(3)]
    sch = wb.objekt("scheibe", verts, faces, "glas")
    sol = sch.modifiers.new("dick", "SOLIDIFY"); sol.thickness = 0.008
    wb.anwenden(sch)
    teile_.append(sch)

    # --- Seitenscheiben + Dreiecksfenster, beidseitig (folgen dem Einzug oberhalb der Schulter)
    h_ref = profil_halb(Z_KAB, r=0.14, sicke=False)
    def einzug(zq):
        for (e0, z0), (e1, z1) in zip(h_ref, h_ref[1:]):
            if z0 <= zq <= z1 and z1 > z0:
                return e0 + (e1 - e0) * (zq - z0) / (z1 - z0)
        return h_ref[-1][0]
    # W907-Proportionen (über Fahrbahn): Brüstung 1,15 m vorn am Spiegeldreieck, 1,27 m an der B-Säule,
    # Oberkante 2,08 m – das Fenster ist eher breit als hoch.
    z_fu = zb(1.15)
    z_fo = zb(2.08)
    # A-Säule: Linie von Scheibenfuß zur Dachkante
    def x_a(zq):
        t = (zq - dach_z(X_WS0)) / (dach_z(X_WS1) - dach_z(X_WS0))
        return X_WS0 + 0.10 + t * (X_WS1 - X_WS0) + 0.06
    x_tuer_h = -0.16  # Hinterkante Fahrertür (B-Säule)
    fenster = [(x_a(z_fu) + 0.03, z_fu), (x_a(z_fu) + 0.24, zb(1.22)), (x_tuer_h - 0.07, zb(1.27)),
               (x_tuer_h - 0.07, z_fo - 0.06), (x_tuer_h - 0.13, z_fo), (x_a(z_fo) + 0.05, z_fo)]
    for seite in (-1, 1):
        ya = Y_F if seite > 0 else Y_B
        verts = []
        for x, zz in fenster:
            verts.append((x, ya - seite * (einzug(zz) - 0.004), zz))
        for x, zz in fenster:
            verts.append((x, ya - seite * (einzug(zz) + 0.004), zz))
        k = len(fenster)
        faces = [list(range(k)), list(range(2 * k - 1, k - 1, -1))]
        faces += [[i, k + i, k + (i + 1) % k, (i + 1) % k] for i in range(k)]
        f = wb.objekt("seitenscheibe", verts, faces, "glas")
        wb.normalen_nach_aussen(f)
        teile_.append(f)
        # Türfugen (vorn hinter dem Radlauf, hinten an der B-Säule) und Griff
        for xf in (ACHSE_V + r_aus + 0.10, x_tuer_h):
            teile_.append(wb.kasten("fuge", xf - 0.003, xf + 0.003, min(ya, ya + seite * 0.004), max(ya, ya + seite * 0.004) + 0.0001,
                                    Z_SCHWELLER + 0.05, zb(1.25), "kunststoff", fase=0.0))
        teile_.append(wb.kasten("griff", x_tuer_h - 0.30, x_tuer_h - 0.12, min(ya, ya + seite * 0.018), max(ya, ya + seite * 0.018),
                                Z_SCHULTER - 0.06, Z_SCHULTER - 0.02, "kunststoff", fase=0.008))
        # Spiegel: Arm + großes Gehäuse, schwarz
        xs_ = x_a(z_fu) + 0.06
        teile_.append(wb.kasten("spiegelarm", xs_ - 0.03, xs_ + 0.05, min(ya, ya + seite * 0.20), max(ya, ya + seite * 0.20),
                                z_fu + 0.02, z_fu + 0.07, "kunststoff", fase=0.012))
        teile_.append(wb.kasten("spiegel", xs_ - 0.02, xs_ + 0.10, min(ya + seite * 0.14, ya + seite * 0.27), max(ya + seite * 0.14, ya + seite * 0.27),
                                z_fu - 0.02, z_fu + 0.34, "kunststoff", fase=0.03, segmente=2))
        # Seitenblinker/Leuchte im Radlauf-Bereich weggelassen (Modellbau)
    # --- Innen: Armaturenbrett, Lenkrad, Sitze
    teile_.append(wb.kasten("armaturen", X_WS0 - 0.05, X_WS0 + 0.45, Y_B + 0.12, Y_F - 0.12, zb(1.00), zb(1.30), "kunststoff", fase=0.04, segmente=2))
    lr = wb.zylinder("lenkrad", (X_WS0 + 0.55, Y_F - 0.42, zb(1.33)), 0.19, 0.03, "kunststoff", achse="X", segmente=20)
    lr.rotation_euler = (0, math.radians(-25), 0)
    wb.anwenden(lr)
    lr.data.transform(Matrix.Identity(4))
    teile_.append(lr)
    x_sitz = -0.85
    for (y0, y1) in ((Y_F - 0.72, Y_F - 0.20), (Y_B + 0.18, Y_B + 0.98)):
        teile_.append(wb.kasten("sitz", x_sitz - 0.30, x_sitz + 0.20, y0, y1, zb(0.95), zb(1.10), "polster", fase=0.04, segmente=2))
        teile_.append(wb.kasten("lehne", x_sitz + 0.12, x_sitz + 0.28, y0, y1, zb(1.10), zb(1.75), "polster", fase=0.04, segmente=2))
    # Trennwand (Innenseite Laderaum) – Innenblech
    teile_.append(wb.kasten("trennwand", -0.04, -0.002, Y_B + WAND, Y_F - WAND, 0.0, Z_KAB - 0.07, "innenblech", fase=0.0))
    return teil_fertig("front", teile_, X_VORN)


# ================================================================ Aufbau je Kombination

def laenge_werte(lid, antrieb="heck"):
    l = dict(LAENGEN[lid])
    if antrieb == "front" and "front" in l:
        l.update(l["front"])
    return dict(radstand=m(l["radstand"]), L_aussen=m(l["laengeAussen"]), ueberhang=m(l["ueberhangHinten"]),
                L=m(l["laderaumLaenge"]), tuerB=m(l["schiebetuerBreite"]), tuerX=m(l["schiebetuerX"]))


def kombi_schluessel(k):
    return f'{k["laenge"]}-{k["dach"]}-{k["antrieb"]}-{k["bereifung"]}'


def stuecke(lw):
    """Zerlegt den Laderaum in Türöffnung, Felder, Achsabschnitt. Liefert [(art, x0, sx)]."""
    L = lw["L"]
    x_tuer0 = lw["tuerX"] - TUER_RAHMEN
    x_tuer1 = lw["tuerX"] + lw["tuerB"] + TUER_RAHMEN
    x_hinten = L + HECK + HECK_UEBER
    achse_h = x_hinten - lw["ueberhang"]
    a0, a1 = achse_h - ACHS_LAENGE / 2, achse_h + ACHS_LAENGE / 2
    out = []
    lucken = []
    # Vor der Tür (meist ~0): als Feldstück
    if x_tuer0 > 0.001:
        lucken.append((0.0, x_tuer0))
    out.append(("tuer", x_tuer0, 1.0))
    if a0 < x_tuer1 - 1e-3:
        print(f"⚠ Achsabschnitt überlappt Schiebetür um {x_tuer1 - a0:.3f} m – Türöffnung wird gekürzt dargestellt")
    lucken.append((x_tuer1, a0))
    out.append(("achse", a0, 1.0))
    lucken.append((a1, L))
    for x0, x1 in lucken:
        g = x1 - x0
        if g <= 0.005:
            continue
        n = max(1, round(g / 1.0))
        sx = g / n
        if not 0.80 <= sx <= 1.25:
            # lieber ein Feld mehr oder weniger, wenn es näher an 1,0 bringt
            for n2 in (n - 1, n + 1):
                if n2 >= 1 and abs(g / n2 - 1) < abs(sx - 1):
                    n, sx = n2, g / n2
        if not 0.80 <= sx <= 1.25:
            print(f"  Hinweis: Feldstreckung {sx:.2f} (Lücke {g:.3f} m)")
        for i in range(n):
            out.append(("feld", x0 + i * sx, sx))
    return sorted(out, key=lambda s: s[1]), achse_h


def aufbau_fuer(k):
    dach, antrieb, ber = k["dach"], k["antrieb"], k["bereifung"]
    lw = laenge_werte(k["laenge"], antrieb)
    boden = m(ANTRIEBE[antrieb]["bodenhoehe"])
    dy = versatz(antrieb)
    st, achse_h = stuecke(lw)
    x_hinten = lw["L"] + HECK + HECK_UEBER
    x_vorn = x_hinten - lw["L_aussen"]
    achse_v = achse_h - lw["radstand"]
    teile_ = []
    def setze(knoten, x, sx=1.0, dy_=None):
        ob = TEILE[knoten]
        teile_.append({"knoten": knoten, "x": round(x, 4), "y": round(ob.location.z + (dy if dy_ is None else dy_), 4), "sx": round(sx, 4)})
    setze("boden", 0.0, lw["L"], 0.0)
    setze("front", x_vorn)
    if dach != "normal":
        setze(f"uebergang_{dach}", TEILE[f"uebergang_{dach}"].location.x)
    for art, x0, sx in st:
        if art == "tuer":
            setze(f"tueroeffnung_{dach}", x0, (lw["tuerB"] + 2 * TUER_RAHMEN) / (TB_BAU + 2 * TUER_RAHMEN))
        elif art == "achse":
            setze(f"achse_{dach}", x0)
        else:
            setze(f"feld_{dach}", x0, sx)
    setze(f"schiebetuer_{dach}", lw["tuerX"] - 0.025, (lw["tuerB"] + 0.05) / (TB_BAU + 0.05))
    setze(f"heck_{dach}", lw["L"])
    r = RAD_R if ber == "einzel" else ZW_R
    yr = round(r - boden, 4)
    yv = round(RAD_R - boden, 4)
    # Website-z = -Blender-y; Radmitte quer aus Spurweite
    zf = lambda spur: round(-(Y_M + spur / 2), 4)
    zb_ = lambda spur: round(-(Y_M - spur / 2), 4)
    raeder = [{"knoten": "rad", "x": round(achse_v, 4), "y": yv, "z": zf(SPUR_V)},
              {"knoten": "rad", "x": round(achse_v, 4), "y": yv, "z": zb_(SPUR_V)}]
    hk = "rad" if ber == "einzel" else "rad_zwilling"
    spur_h = SPUR_H if ber == "einzel" else SPUR_H_ZW
    raeder += [{"knoten": hk, "x": round(achse_h, 4), "y": yr, "z": zf(spur_h)},
               {"knoten": hk, "x": round(achse_h, 4), "y": yr, "z": zb_(spur_h)}]
    H = innenhoehe(dach, antrieb)
    z_dach = dach_oben(dach) + dy
    b_rk = m(ALLG["breiteZwischenRadkaestenFront"]) if antrieb == "front" and "breiteZwischenRadkaestenFront" in ALLG else B_RK
    masse = {
        "L": lw["L"], "B": B, "H": H, "bodenhoehe": boden, "boden": boden,
        "achseV": round(achse_v, 4), "achseH": round(achse_h, 4), "radR": r,
        "wand": round(WAND, 4), "dach": round(z_dach - H, 4), "heck": HECK,
        "vorn": round(-x_vorn, 4), "kabH": round(Z_KAB + dy, 4), "karosserieVersatz": dy,
        "rkX": round(achse_h - RK_L / 2, 4), "rkL": RK_L, "rkH": round(RK_HOEHE + dy, 4), "rkB": round((B - b_rk) / 2, 4),
        "tuerX": lw["tuerX"], "tuerB": lw["tuerB"],
        "laengeAussen": lw["L_aussen"], "breiteAussen": B_AUSSEN,
        "hoeheAussen": round(z_dach + 0.012 + boden, 4),
    }
    return {"teile": teile_, "raeder": raeder, "masse": masse}


# ================================================================ Zusammenbau & Vorschau

def zusammenbau(eintrag, coll):
    obs = []
    for t in eintrag["teile"]:
        src = TEILE[t["knoten"]]
        o = src.copy()
        o.location = (t["x"], 0.0, t["y"])
        o.scale = (t["sx"], 1, 1)
        coll.objects.link(o)
        obs.append(o)
    for r in eintrag["raeder"]:
        o = TEILE[r["knoten"]].copy()
        o.location = (r["x"], -r["z"], r["y"])
        coll.objects.link(o)
        obs.append(o)
    return obs


def ansicht(eintrag, blick, pfad, breite=800, hoehe=460, ortho_rand=1.08, ortho=None, ziel_z=None):
    ms = eintrag["masse"]
    L_ges = ms["laengeAussen"]
    x_mitte = ms["L"] + HECK + HECK_UEBER - L_ges / 2
    z_boden = -ms["bodenhoehe"]
    hoehe_ges = ms["hoeheAussen"]
    ziel = Vector((x_mitte, Y_M, z_boden + (ziel_z if ziel_z is not None else hoehe_ges * 0.5)))
    wb.boden_ebene(z_boden)
    if blick == "seite":       # Beifahrerseite (Schiebetür)
        wb.kamera(ziel, (0, -1, 0), 30, ortho=ortho or L_ges * ortho_rand)
    elif blick == "fahrer":
        wb.kamera(ziel, (0, 1, 0), 30, ortho=ortho or L_ges * ortho_rand)
    elif blick == "vorn":
        wb.kamera(ziel, (-1, 0, 0), 30, ortho=ortho or max(B_AUSSEN * 1.5, hoehe_ges * 1.18 * breite / hoehe))
    elif blick == "hinten":
        wb.kamera(ziel, (1, 0, 0), 30, ortho=ortho or max(B_AUSSEN * 1.5, hoehe_ges * 1.18 * breite / hoehe))
    elif blick == "schraeg":
        wb.kamera(ziel + Vector((-0.3, 0, -0.2)), (-0.62, -0.72, 0.30), 9.5 + L_ges * 0.55, linse=50)
    elif blick == "schraeg_hinten":
        wb.kamera(ziel, (0.70, -0.62, 0.42), 9 + L_ges * 0.45, linse=50)
    wb.vorschau_einrichten(breite, hoehe)
    wb.rendern(pfad)


# ================================================================ Ablauf

def main():
    global X_VORN, ACHSE_V, ACHS_LAENGE, RK_L, RK_B, RK_HOEHE, TUER_RAHMEN, SPUR_H_ZW
    wb.pruefe_version()
    wb.szene_leeren()
    # Bezug für das Fahrerhaus: Standardlänge
    ls = laenge_werte("standard")
    x_hinten = ls["L"] + HECK + HECK_UEBER
    X_VORN = x_hinten - ls["L_aussen"]
    ACHSE_V = x_hinten - ls["ueberhang"] - ls["radstand"]
    # Prüfen, ob alle Längen dieselbe Fahrerhauslänge ergeben
    for lid in LAENGEN:
        lw = laenge_werte(lid)
        xv = lw["L"] + HECK + HECK_UEBER - lw["L_aussen"]
        av = lw["L"] + HECK + HECK_UEBER - lw["ueberhang"] - lw["radstand"]
        print(f"Länge {lid}: Front bei x={xv:.3f}, Vorderachse bei x={av:.3f}")
    ACHS_LAENGE = round(2 * (RAD_R + RADLAUF_LUFT + 0.075) + 0.06, 3)
    RK_L = round(2 * (RAD_R + 0.06), 3)
    RK_B = (B - B_RK) / 2
    RK_HOEHE = m(ALLG.get("radkastenHoehe", {"m": 0.30}))
    TUER_RAHMEN = 0.04
    SPUR_H_ZW = m(ALLG.get("spurHintenZwilling", {"m": 1.66}))

    lager = wb.sammlung("Teile")
    print("Baue Teile …")
    laderaumboden()
    front()
    for d in DAECHER:
        feld(d); achse(d); heck(d)
        h_t = m(DAECHER[d]["schiebetuerHoehe"])
        # Schiebetür: Breite je Länge kann abweichen – das Teil wird auf die Standardbreite gebaut,
        # abweichende Breiten bekommen eigene Knoten (siehe unten)
        if d != "normal":
            uebergang(d)
    breiten = sorted({laenge_werte(l)["tuerB"] for l in LAENGEN})
    if len(breiten) > 1:
        print(f"Schiebetürbreiten {breiten}: gebaut wird die größte, schmalere über sx in aufbau.json")
    tb = max(breiten)
    global TB_BAU
    TB_BAU = tb
    for d in DAECHER:
        h_t = m(DAECHER[d]["schiebetuerHoehe"])
        tueroeffnung(d, tb, h_t)
        schiebetuer(d, tb, h_t)
    rad("rad")
    if "zwilling" in REIFEN:
        rad("rad_zwilling", zwilling=True)

    # Alle Teile in den Lager-Ordner, ausblenden fürs Rendern
    for ob in TEILE.values():
        for c in ob.users_collection:
            c.objects.unlink(ob)
        lager.objects.link(ob)
    print("Teile:", ", ".join(f"{n} ({wb.dreiecke(o)})" for n, o in TEILE.items()))

    # ---- aufbau.json
    aufbau = {"version": 1, "quelle": "werkstatt/scripts/sprinter.py aus werkstatt/masse/sprinter.json",
              "knoten": {n: {"dreiecke": wb.dreiecke(o), "laenge": TEIL_LAENGE.get(n)} for n, o in TEILE.items()},
              "kombinationen": {}}
    for k in KOMBIS:
        aufbau["kombinationen"][kombi_schluessel(k)] = aufbau_fuer(k)
    # Dreiecke der schwersten Kombination
    max_d, max_k = 0, None
    for key, e in aufbau["kombinationen"].items():
        n = sum(wb.dreiecke(TEILE[t["knoten"]]) for t in e["teile"]) + sum(wb.dreiecke(TEILE[r["knoten"]]) for r in e["raeder"])
        e["dreiecke"] = n
        if n > max_d:
            max_d, max_k = n, key
    print(f"Höchste Dreieckszahl: {max_d} ({max_k}) – Grenze 25.000 {'✓' if max_d <= 25000 else '✖'}")
    aufbau["dreieckeMax"] = {"kombination": max_k, "dreiecke": max_d}
    pfad_aufbau = os.path.join(REPO, "public", "modelle", "sprinter", "aufbau.json")
    os.makedirs(os.path.dirname(pfad_aufbau), exist_ok=True)
    with open(pfad_aufbau, "w", encoding="utf8") as f:
        json.dump(aufbau, f, ensure_ascii=False, indent=1)
    print("aufbau.json geschrieben")

    # ---- GLB: jedes Teil als leerer Knoten oberster Ebene (Vertragsname, ohne Transform) mit der Form
    #      als Kind „<name>_form“. Die Quantisierung von gltf-transform legt ihre Verschiebung/Skalierung
    #      auf den Formknoten – der Knoten oberster Ebene bleibt frei für die Lage aus aufbau.json.
    wb.export_glb_teile(TEILE, os.path.join(REPO, "public", "modelle", "sprinter", "karosserie.glb"), ARG.get("glb-liste"))

    # ---- Vorschauen
    lager.hide_render = True
    vorschau = os.path.join(REPO, "werkstatt", "vorschau")
    pruef = os.path.join(REPO, "werkstatt", "build", "pruefung")
    nur = ARG.get("nur")
    def bau(key):
        coll = bpy.data.collections.new("Zusammenbau")
        bpy.context.scene.collection.children.link(coll)
        zusammenbau(aufbau["kombinationen"][key], coll)
        return coll
    def weg(coll):
        for o in list(coll.objects):
            bpy.data.objects.remove(o, do_unlink=True)
        bpy.data.collections.remove(coll)

    if not ARG.get("ohne-pruefung"):
        for key, e in aufbau["kombinationen"].items():
            if nur and key != nur:
                continue
            coll = bau(key)
            for blick in ("vorn", "seite", "hinten", "schraeg"):
                ansicht(e, blick, os.path.join(pruef, key, f"{blick}.png"), 640, 400)
            weg(coll)

    # ---- Kontaktbogen
    if ARG.get("ohne-bogen"):
        return
    namen_l = {l["id"]: l["name"] for l in MASSE["laengen"]}
    namen_d = {d["id"]: d["name"] for d in MASSE["daecher"]}
    def text(key):
        l, d, a, b = key.split("-")
        e = aufbau["kombinationen"][key]["masse"]
        return f"{namen_l[l]} · {namen_d[d]} · {ANTRIEBE[a]['name']} · {REIFEN[b]['name']} – {e['laengeAussen']:.3f} m"
    kacheln = os.path.join(REPO, "werkstatt", "build", "bogen")
    # große Schrägansicht: Standard, Hochdach, Heck
    gross = "standard-hoch-heck-einzel"
    coll = bau(gross)
    p_gross = ansicht(aufbau["kombinationen"][gross], "schraeg", os.path.join(kacheln, "gross.png"), 1000, 560) or os.path.join(kacheln, "gross.png")
    p_hinten = os.path.join(kacheln, "gross_hinten.png")
    ansicht(aufbau["kombinationen"][gross], "schraeg_hinten", p_hinten, 540, 560)
    for blick in ("vorn", "seite", "hinten", "schraeg"):
        ansicht(aufbau["kombinationen"][gross], blick, os.path.join(vorschau, f"sprinter_{blick}.png"), 800, 480)
    weg(coll)
    # Längen nebeneinander (Hochdach; Kompakt mit Hochdach gibt es nur mit Frontantrieb), gleicher Maßstab
    laengen_keys = ["kompakt-hoch-front-einzel", "standard-hoch-heck-einzel", "lang-hoch-heck-einzel", "extralang-hoch-heck-einzel"]
    laengen_keys = [k for k in laengen_keys if k in aufbau["kombinationen"]]
    L_max = max(aufbau["kombinationen"][k]["masse"]["laengeAussen"] for k in laengen_keys)
    zeile_l = []
    for k in laengen_keys:
        coll = bau(k)
        p = os.path.join(kacheln, f"laenge_{k}.png")
        ansicht(aufbau["kombinationen"][k], "seite", p, 372, 210, ortho=L_max * 1.04)
        l_, d_, a_, b_ = k.split("-")
        zeile_l.append((p, f"{namen_l[l_]}{' (Front)' if a_ == 'front' else ''} – {aufbau['kombinationen'][k]['masse']['laengeAussen']:.3f} m"))
        weg(coll)
    # Dächer übereinander (Standardlänge; Superhochdach gibt es nur ab Lang)
    dach_keys = ["standard-normal-heck-einzel", "standard-hoch-heck-einzel", "lang-superhoch-heck-einzel"]
    dach_keys = [k for k in dach_keys if k in aufbau["kombinationen"]]
    zeilen_d = []
    for k in dach_keys:
        coll = bau(k)
        p = os.path.join(kacheln, f"dach_{k}.png")
        ansicht(aufbau["kombinationen"][k], "seite", p, 640, 250, ortho=L_max * 1.04, ziel_z=1.4)
        pv = os.path.join(kacheln, f"dachv_{k}.png")
        ansicht(aufbau["kombinationen"][k], "vorn", pv, 300, 250, ortho=3.6, ziel_z=1.4)
        ph = os.path.join(kacheln, f"dachh_{k}.png")
        ansicht(aufbau["kombinationen"][k], "hinten", ph, 300, 250, ortho=3.6, ziel_z=1.4)
        hoehe = aufbau["kombinationen"][k]["masse"]["hoeheAussen"]
        zeilen_d.append([(p, text(k)), (pv, f"vorn – Höhe {hoehe:.2f} m"), (ph, "hinten")])
        weg(coll)
    zeilen = [[(p_gross, text(gross)), (p_hinten, "Heck schräg von hinten")]]
    zeilen.append(zeile_l)
    zeilen += zeilen_d
    wb.kontaktbogen(zeilen, os.path.join(vorschau, "kontaktbogen_sprinter.png"),
                    titel="Sprinter Kastenwagen (W907) – Werkstatt W1")


main()
