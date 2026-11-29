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
    tief = 0.0   # Sicke ersetzt durch die dunkle Schutzleiste (LEISTE), Punkte bleiben für gleiche Ringlänge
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
KINDER = {}       # teil → {kindname: Objekt mit Ursprung am Drehpunkt (Weltlage beim Bau)}
LEISTE = (-0.035, 0.150)   # Flankenschutz (dunkle Leiste) über Laderaumboden, ca. 0,59–0,78 m über Fahrbahn
TEIL_LAENGE = {}  # name → Nennlänge in X


def teil_fertig(name, objekte, x0, laenge=None):
    ob = wb.vereinen(name, objekte)
    zmin = min(v.co.z for v in ob.data.vertices)
    wb.ursprung(ob, (x0, 0.0, zmin))
    TEILE[name] = ob
    if laenge is not None:
        TEIL_LAENGE[name] = laenge
    return ob


def kind_fertig(teil, name, objekte, drehpunkt):
    """Bewegliches Teil (Tür) eines Karosserieteils, Ursprung am Drehpunkt."""
    ob = wb.vereinen(name, objekte)
    wb.ursprung(ob, drehpunkt)
    KINDER.setdefault(teil, {})[name] = ob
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


def einzug_bei(zq, z_oben, naht=None):
    h = profil_halb(z_oben, r=0.16 if naht else 0.14, naht=naht)
    for (e0, z0), (e1, z1) in zip(h, h[1:]):
        if z0 <= zq <= z1 and z1 > z0:
            return e0 + (e1 - e0) * (zq - z0) / (z1 - z0)
    return 0.0


Z_SCHIENE = (0.835, 0.862)   # Schiebetür-Laufschiene hinter der Tür (Beifahrerseite), ca. 1,47 m über Fahrbahn


def leisten(x0, x1, z_oben, naht=None, fahrer=True, beifahrer=True, schiene=False):
    """Dunkle Schutzleiste (Flankenschutz) und – auf der Beifahrerseite – die Laufschiene der Schiebetür."""
    out = []
    for an, ya, s_ in ((fahrer, Y_F, 1), (beifahrer, Y_B, -1)):
        if an:
            lo, hi = sorted((ya - s_ * 0.002, ya + s_ * 0.012))
            out.append(wb.kasten("leiste", x0, x1, lo, hi, LEISTE[0], LEISTE[1], "kunststoff", fase=0.0))
    if schiene:
        e = einzug_bei(sum(Z_SCHIENE) / 2, z_oben, naht)
        out.append(wb.kasten("schiene", x0, x1, Y_B + e - 0.014, Y_B + e + 0.002, Z_SCHIENE[0], Z_SCHIENE[1], "kunststoff", fase=0.0))
    return out


def feld(dach):
    z = dach_oben(dach)
    naht = Z_NAHT if dach != "normal" else None
    teile = [schale("schale", 0.0, 1.0, z, naht)] + innenausbau(0.0, 1.0, z) + leisten(0.0, 1.0, z, naht, schiene=True)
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
    teile_ = [schale("schale", 0.0, A, z, naht)] + innenausbau(0.0, A, z, spriegel=False) + leisten(0.0, A, z, naht, schiene=True)
    sh = teile_[0]
    # Radläufe aus der Außenhaut, dem Schweller und der Leiste schneiden
    for o in [sh] + [t for t in teile_ if t.name.startswith(("schweller", "unterboden", "boden", "leiste"))]:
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
    teile_ = [schale("schale", 0.0, Lt, z, naht)] + innenausbau(0.0, Lt, z, spriegel=False) + leisten(0.0, Lt, z, naht, beifahrer=False)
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
    # Griff (waagrecht, schwarz) vorne an der Tür, auf Höhe des Fahrertürgriffs
    y_g = Y_B + e_bei(0.44) - 0.004
    teile_.append(wb.kasten("griff", 0.08, 0.27, y_g - 0.022, y_g, 0.42, 0.46, "kunststoff", fase=0.01, segmente=2))
    # Schutzleiste auf der Tür
    teile_.append(wb.kasten("leiste", 0.004, L_t - 0.004, Y_B - 0.016, Y_B - 0.002, LEISTE[0], LEISTE[1], "kunststoff", fase=0.006))
    # Prägefeld oben (flaches, abgerundetes Feld, 4 mm erhaben) – typisch für das W907-Blech
    zf0, zf1 = 0.50, min(z_top - 0.12, 1.55)
    feld_ = []
    for x, zz in rundrechteck(L_t / 2, (zf0 + zf1) / 2, L_t - 0.22, zf1 - zf0, 0.07):
        feld_.append((x, zz))
    pr = []
    for x, zz in feld_:
        pr.append((x, Y_B + e_bei(zz) - 0.007, zz))
    for x, zz in feld_:
        pr.append((x, Y_B + e_bei(zz) + 0.01, zz))
    k = len(feld_)
    faces = [list(range(k))[::-1], list(range(k, 2 * k))] + [[i, (i + 1) % k, k + (i + 1) % k, k + i] for i in range(k)]
    pf = wb.objekt("praegung", pr, faces, "lack")
    wb.normalen_nach_aussen(pf)
    wb.fase(pf, 0.004, 40)
    teile_.append(pf)
    return teil_fertig(f"schiebetuer_{dach}", teile_, 0.0, L_t)


def hecktuer_hoehe(dach):
    return m(DAECHER[dach].get("hecktuerHoehe", {"m": m(DAECHER[dach]["laderaumHoehe"]) - 0.17}))


def heck(dach):
    """Heck nach W907: Rahmen mit Säulen (hohe Rückleuchten, außenliegende Scharniere), zwei Hecktüren als
    bewegliche Kinder (Prägefelder, Griff, Stern), dunkler Stoßfänger mit Trittstufe. Beginnt bei x = 0 (= Laderaumlänge)."""
    z = dach_oben(dach)
    naht = Z_NAHT if dach != "normal" else None
    r = 0.16 if naht else 0.14
    h = profil_halb(z, r=r, naht=naht, sicke=False)
    ring = [(Y_B + e, zz) for e, zz in h] + [(Y_M, z + 0.012)] + [(Y_F - e, zz) for e, zz in reversed(h)]
    rahmen = wb.loft("rahmen", [[(0.0, y, zz) for y, zz in ring], [(HECK, y, zz) for y, zz in ring]], "lack", deckel=(True, True))
    B_t = m(ALLG["hecktuerBreite"])
    H_t = hecktuer_hoehe(dach)
    yt0, yt1 = Y_M - B_t / 2, Y_M + B_t / 2
    wb.boolesch(rahmen, wb.kasten("cut", -0.05, HECK + 0.05, yt0, yt1, -0.02, H_t, "innenblech", fase=0.0), material=True)
    wb.fase(rahmen, 0.010, 40)
    wb.glatt(rahmen, 30)
    teile_ = [rahmen]
    # Scharniere außen an den Säulen (silbern), je zwei
    for y_s, s_ in ((yt1, 1), (yt0, -1)):
        for zz in (0.12, H_t - 0.40):
            lo, hi = sorted((y_s - s_ * 0.03, y_s + s_ * 0.045))
            teile_.append(wb.kasten("scharnier", HECK - 0.005, HECK + 0.03, lo, hi, zz, zz + 0.075, "felge", fase=0.008))
    # Rückleuchten hoch in den Säulen, leicht um die Ecke gezogen; weißes Segment für Rückfahr-/Blinklicht
    zl0, zl1 = 0.62 - BODEN_REF, 1.32 - BODEN_REF
    for seite in (-1, 1):
        y_a = Y_B if seite < 0 else Y_F
        y_i = y_a - seite * 0.170
        lo, hi = sorted((y_a + seite * 0.006, y_i))
        teile_.append(wb.kasten("leuchte", HECK - 0.12, HECK + 0.024, lo, hi, zl0, zl1, "licht_hinten", fase=0.025, segmente=2))
        lo2, hi2 = sorted((y_i + seite * 0.02, y_i + seite * 0.09))
        teile_.append(wb.kasten("leuchte_w", HECK + 0.02, HECK + 0.028, lo2, hi2, zl0 + 0.10, zl0 + 0.24, "licht_vorn", fase=0.005))
        teile_.append(wb.kasten("leuchte_trenn", HECK + 0.02, HECK + 0.029, lo + 0.01, hi - 0.01, zl0 + 0.32, zl0 + 0.335, "kunststoff", fase=0.0))
    # Dritte Bremsleuchte oben in der Mitte
    teile_.append(wb.kasten("bremsleuchte", HECK - 0.01, HECK + 0.03, Y_M - 0.16, Y_M + 0.16, z - 0.075, z - 0.035, "licht_hinten", fase=0.01))
    # Stoßfänger: dunkel, über die ganze Breite und um die Ecken, mittig Trittstufe
    zb0, zb1 = 0.40 - BODEN_REF, 0.62 - BODEN_REF
    sf = wb.kasten("stossfaenger", -0.25, HECK + HECK_UEBER, Y_B - 0.014, Y_F + 0.014, zb0, zb1, "kunststoff", fase=0.04, segmente=2)
    teile_.append(sf)
    teile_.append(wb.kasten("tritt", HECK, HECK + HECK_UEBER + 0.11, Y_M - 0.55, Y_M + 0.55, zb1 - 0.06, zb1 - 0.015, "kunststoff", fase=0.012, segmente=2))
    for seite in (-1, 1):
        y_a = Y_B if seite < 0 else Y_F
        lo, hi = sorted((y_a - seite * 0.06, y_a - seite * 0.16))
        teile_.append(wb.kasten("reflektor", HECK + HECK_UEBER - 0.004, HECK + HECK_UEBER + 0.004, lo, hi, zb0 + 0.05, zb0 + 0.08, "licht_hinten", fase=0.004))
    ob = teil_fertig(f"heck_{dach}", teile_, 0.0)

    # ---- Hecktüren (Fahrerseite = +y in Blender), Drehpunkt an der Außenkante, Rückseite
    fuge = 0.004
    for seite, name in ((1, f"tuer_hinten_fahrer_{dach}"), (-1, f"tuer_hinten_beifahrer_{dach}")):
        y_aussen = (yt1 if seite > 0 else yt0) - seite * fuge
        y_innen = Y_M + seite * fuge
        lo, hi = sorted((y_aussen, y_innen))
        t = [wb.kasten("blatt", 0.0, HECK, lo, hi, -0.015, H_t - fuge, "lack", fase=0.008)]
        # Prägefeld oben (erhaben, abgerundet)
        zf0, zf1 = 0.62, H_t - 0.13
        b_f = (hi - lo) - 0.16
        feld_ = rundrechteck((lo + hi) / 2 + seite * 0.01, (zf0 + zf1) / 2, b_f, zf1 - zf0, 0.08)
        pr = wb.prisma("praegung", [(y, zz) for y, zz in feld_], HECK - 0.01, HECK + 0.006, "lack", achse="X")
        wb.fase(pr, 0.004, 40)
        t.append(pr)
        # Feld unten (Kennzeichenmulde links, schlichte Fläche rechts)
        if seite > 0:
            t.append(wb.kasten("kennzeichen", HECK - 0.004, HECK + 0.003, (lo + hi) / 2 - 0.27, (lo + hi) / 2 + 0.27, 0.03, 0.17, "lack_dunkel", fase=0.01))
        else:
            # Griff und Stern auf der Beifahrertür nahe der Fuge
            t.append(wb.kasten("griff", HECK, HECK + 0.03, hi - 0.24, hi - 0.06, 0.36, 0.41, "kunststoff", fase=0.012, segmente=2))
            t += stern_hinten(HECK + 0.006, hi - 0.10, 0.52, 0.048)
        kinder_y = y_aussen
        kind_fertig(f"heck_{dach}", name, t, (HECK, kinder_y, 0.0))
    return ob


def stern_hinten(x, y, z, r):
    """Stern wie vorne, aber nach +X (hinten) blickend."""
    teile_ = stern(x, y, z, r)
    spiegel = Matrix.Translation((x, 0, 0)) @ Matrix.Scale(-1, 4, (1, 0, 0)) @ Matrix.Translation((-x, 0, 0))
    for o in teile_:
        o.data.transform(spiegel)
        o.data.flip_normals()
    return teile_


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
            # Stahlfelge: Schüssel (grau), Lochkranz (dunkel), Kunststoff-Radkappe in der Mitte
            teile_.append(wb.zylinder("felge", (0, yf, 0), felge_r, 0.014, "felge", segmente=20))
            teile_.append(wb.zylinder("felgenring", (0, yf + s * 0.006, 0), felge_r - 0.03, 0.006, "lack_dunkel", segmente=20))
            teile_.append(wb.zylinder("schuessel", (0, yf + s * 0.010, 0), felge_r - 0.045, 0.010, "felge", segmente=20))
            for k in range(8):
                a = k * math.pi / 4 + math.pi / 8
                cx, cz = 0.135 * math.cos(a), 0.135 * math.sin(a)
                loch = wb.kasten("loch", cx - 0.026, cx + 0.026, yf + s * 0.014 - 0.003, yf + s * 0.014 + 0.003, cz - 0.016, cz + 0.016, "gummi", fase=0.0)
                loch.data.transform(Matrix.Translation((cx, 0, cz)) @ Matrix.Rotation(-a + math.pi / 2, 4, "Y") @ Matrix.Translation((-cx, 0, -cz)))
                teile_.append(loch)
            kappe = wb.zylinder("radkappe", (0, yf + s * 0.022, 0), 0.085, 0.026, "kunststoff", segmente=16, fase=0.012)
            teile_.append(kappe)
    ob = wb.vereinen(name, teile_)
    wb.ursprung(ob, (0, 0, 0))
    TEILE[name] = ob
    return ob


def reifen(name, r, b, ym, seg=24):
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

def prisma_yz(name, profil_yz, x0, x1, mat):
    """Profil in (y, z), entlang X von x0 bis x1 extrudiert."""
    ob = wb.prisma(name, profil_yz, x0, x1, mat, achse="X")
    return ob


def prisma_xz(name, profil_xz, y0, y1, mat):
    """Profil in (x, z), entlang Y von y0 bis y1 extrudiert."""
    return wb.prisma(name, profil_xz, y0, y1, mat, achse="Y")


def rundrechteck(cx, cy, b, h, r, n=4):
    """Abgerundetes Rechteck um (cx, cy), Punkte gegen den Uhrzeigersinn."""
    pts = []
    for ex, ey, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        mx, my = cx + ex * (b / 2 - r), cy + ey * (h / 2 - r)
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            pts.append((mx + r * math.cos(a), my + r * math.sin(a)))
    return pts


def front():
    """Fahrerhaus nach den W907-Vorbildern: Haube, dunkle Frontmaske (Stoßfänger + Grill), Scheinwerfer,
    Scheiben, Fahrer-/Beifahrertür als bewegliche Kinder, Spiegel, Sitze. Endet bei x = 0."""
    xv = X_VORN
    zb = lambda h: h - BODEN_REF
    xa = -X_VORN
    z_kab_road = Z_KAB + BODEN_REF
    S = Z_SCHWELLER + BODEN_REF
    # (Abstand von vorn, Oberkante über Fahrbahn, Halbbreite, Kantenradius oben, Unterkante über Fahrbahn)
    st = [
        (0.000, 1.020, HALB - 0.075, 0.10, 0.44),
        (0.030, 1.090, HALB - 0.035, 0.13, 0.42),
        (0.090, 1.125, HALB - 0.012, 0.16, 0.42),
        (0.250, 1.160, HALB - 0.004, 0.18, S),
        (0.550, 1.225, HALB, 0.18, S),
        (0.820, 1.290, HALB, 0.16, S),
        (0.990, 1.340, HALB, 0.13, S),
        (1.360, 1.830, HALB, 0.12, S),
        (1.700, z_kab_road - 0.05, HALB, 0.12, S),
        (1.840, z_kab_road, HALB, 0.14, S),
        (xa, z_kab_road, HALB, 0.14, S),
    ]
    X_WS0, X_WS1 = xv + 0.990, xv + 1.700
    ringe = [ring_zu(xv + dx, zb(zt), zb(zu), breite_halb=bh, r=r, schulter=min(Z_SCHULTER, zb(zt) - r - 0.06))
             for dx, zt, bh, r, zu in st]
    kab = wb.loft("kabine", ringe, "lack")
    xa_v, zm, r_aus = ACHSE_V, radlauf_mitte_z(), RAD_R + RADLAUF_LUFT
    for y0, y1 in ((Y_B - 0.1, Y_B + 0.42), (Y_F - 0.42, Y_F + 0.1)):
        wb.boolesch(kab, wb.zylinder("cut", (xa_v, (y0 + y1) / 2, zm), r_aus, y1 - y0, None, segmente=32))

    def dach_z(x):
        pts = [(xv + dx, zb(zt)) for dx, zt, *_ in st]
        for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
            if x0 <= x <= x1:
                return z0 + (z1 - z0) * (x - x0) / (x1 - x0)
        return pts[-1][1]

    def x_a(zq):  # Linie der A-Säule (hinter der Scheibenkante)
        t = (zq - dach_z(X_WS0)) / (dach_z(X_WS1) - dach_z(X_WS0))
        return X_WS0 + 0.10 + t * (X_WS1 - X_WS0) + 0.06

    h_ref = profil_halb(Z_KAB, r=0.14, sicke=False)

    def einzug(zq):
        for (e0, z0), (e1, z1) in zip(h_ref, h_ref[1:]):
            if z0 <= zq <= z1 and z1 > z0:
                return e0 + (e1 - e0) * (zq - z0) / (z1 - z0)
        return 0.0 if zq < h_ref[0][1] else h_ref[-1][0]

    # ---------------- Türen: Kontur (x, z) – vorn hinter dem Radlauf, oben bis unter die Dachkante, vorn entlang der A-Säule
    x_tv = xa_v + r_aus + 0.085            # Vorderkante unten
    x_th = -0.16                            # Hinterkante (B-Säule)
    z_tu, z_to = Z_SCHWELLER + 0.025, Z_KAB - 0.095
    z_br = zb(1.13)                         # Brüstung vorn
    kontur = [(x_tv, z_tu), (x_th, z_tu), (x_th, z_to - 0.05), (x_th - 0.05, z_to), (x_a(z_to) + 0.01, z_to),
              (x_a(z_br) - 0.02, z_br), (x_tv, z_br - 0.05)]
    def kontur_off(d):
        cx = sum(p[0] for p in kontur) / len(kontur); cz = sum(p[1] for p in kontur) / len(kontur)
        out = []
        for x, z in kontur:
            vx, vz = x - cx, z - cz
            l = math.hypot(vx, vz)
            out.append((x + vx / l * d, z + vz / l * d))
        return out
    tueren = {}
    for seite, name in ((1, "tuer_fahrer"), (-1, "tuer_beifahrer")):
        ya = Y_F if seite > 0 else Y_B
        # Tür = Schnitt der Hülle mit dem Konturprisma (12 cm tief)
        k = wb.kopie(kab, "tuer_haut")
        lo, hi = sorted((ya + seite * 0.1, ya - seite * 0.12))
        c = prisma_xz("cut", kontur, lo, hi, "innenblech")
        wb.boolesch(k, c, "INTERSECT", material=True)
        # Öffnung in der Kabine: 4 mm Fuge rundum, 55 cm tief (Blick auf den Sitz bei offener Tür)
        lo2, hi2 = sorted((ya + seite * 0.1, ya - seite * 0.55))
        c2 = prisma_xz("cut", kontur_off(0.004), lo2, hi2, "innenblech")
        wb.boolesch(kab, c2, material=True)
        tueren[name] = (seite, ya, [k])
    wb.glatt(kab, 32)
    teile_ = [kab]
    teile_.append(radlauf_bogen("radlauf_b", xa_v, zm, r_aus, r_aus + 0.065, Y_B - 0.02, Y_B + 0.03, von=-4, bis=184))
    teile_.append(radlauf_bogen("radlauf_f", xa_v, zm, r_aus, r_aus + 0.065, Y_F - 0.03, Y_F + 0.02, von=-4, bis=184))
    for y_aus, y_in in ((Y_B, Y_B + 0.42), (Y_F, Y_F - 0.42)):
        teile_ += radhaus_innen(xa_v, zm, r_aus, y_aus, y_in)

    # ---------------- Frontmaske (dunkler Kunststoff): Stoßfänger + Grillrahmen, um die Ecken bis zum Radlauf
    rr = 0.20
    def plan_band(x_vorn, dy, x_hinten):
        p = [(x_hinten, Y_F + dy)]
        for i in range(8):
            a = math.pi / 2 * (1 - i / 7)
            p.append((x_vorn + rr - rr * math.cos(a), Y_F + dy - rr + rr * math.sin(a)))
        for i in range(8):
            a = math.pi / 2 * (i / 7)
            p.append((x_vorn + rr - rr * math.cos(a), Y_B - dy + rr - rr * math.sin(a)))
        p.append((x_hinten, Y_B - dy))
        return p[::-1]
    unten = wb.prisma("stossfaenger", plan_band(xv - 0.04, 0.014, xa_v - r_aus - 0.02), zb(0.33), zb(0.64), "kunststoff", achse="Z")
    wb.fase(unten, 0.035, 40, segmente=2)
    teile_.append(unten)
    # obere Maskenkante unter den Scheinwerfern (bis 0,86 m), schmaler Absatz
    mitte = wb.prisma("maske", plan_band(xv - 0.02, 0.006, xa_v - r_aus - 0.05), zb(0.62), zb(0.86), "kunststoff", achse="Z")
    wb.fase(mitte, 0.02, 40, segmente=2)
    teile_.append(mitte)
    # Grill: Trapez, oben breiter (W907), Rahmen + Gitter + drei Lamellen
    def trapez(yo, yu, z0, z1, f=0.05):
        return [(Y_M - yu + f, z0), (Y_M + yu - f, z0), (Y_M + yu, z0 + f), (Y_M + yo, z1 - f), (Y_M + yo - f, z1),
                (Y_M - yo + f, z1), (Y_M - yo, z1 - f), (Y_M - yu, z0 + f)]
    gz0, gz1 = zb(0.66), zb(1.035)
    rahmen = prisma_yz("grill_rahmen", trapez(0.50, 0.43, gz0, gz1, 0.07), xv - 0.045, xv + 0.03, "kunststoff")
    wb.fase(rahmen, 0.014, 40, segmente=2)
    teile_.append(rahmen)
    teile_.append(prisma_yz("grill", trapez(0.455, 0.39, gz0 + 0.04, gz1 - 0.04, 0.05), xv - 0.052, xv, "gummi"))
    for i in range(3):
        zz = gz0 + 0.04 + (gz1 - gz0 - 0.08) * (i + 0.5) / 3
        t = (zz - gz0) / (gz1 - gz0)
        bh = 0.39 + (0.455 - 0.39) * t - 0.03
        teile_.append(wb.kasten("lamelle", xv - 0.068, xv - 0.035, Y_M - bh, Y_M + bh, zz - 0.022, zz + 0.022, "lack_dunkel", fase=0.012, segmente=2))
    teile_ += stern(xv - 0.074, Y_M, gz0 + 0.04 + (gz1 - gz0 - 0.08) * 0.5, 0.085)
    # unterer Lufteinlass mit Gitter und Nebelscheinwerfer-Mulden
    teile_.append(wb.kasten("einlass", xv - 0.058, xv - 0.035, Y_M - 0.40, Y_M + 0.40, zb(0.44), zb(0.58), "gummi", fase=0.015))
    for s_ in (-1, 1):
        yy = Y_M + s_ * 0.73
        teile_.append(wb.kasten("nebel_mulde", xv - 0.03, xv + 0.02, yy - 0.10, yy + 0.10, zb(0.44), zb(0.56), "gummi", fase=0.03, segmente=2))
        teile_.append(wb.zylinder("nebel", (xv - 0.025, yy, zb(0.50)), 0.038, 0.012, "licht_vorn", achse="X", segmente=16))

    # ---------------- Scheinwerfer: Unterkante steigt nach innen, innen spitz am Grill, außen um die Ecke gezogen
    for seite in (-1, 1):
        ya = Y_F if seite > 0 else Y_B
        kurve = [(xv - 0.012, Y_M + seite * 0.505), (xv - 0.012, Y_M + seite * 0.62), (xv - 0.010, ya - seite * 0.13),
                 (xv + 0.012, ya - seite * 0.065), (xv + 0.045, ya - seite * 0.028), (xv + 0.13, ya - seite * 0.010),
                 (xv + 0.25, ya - seite * 0.006)]
        z_u = [zb(1.005), zb(0.94), zb(0.885), zb(0.875), zb(0.88), zb(0.91), zb(1.03)]
        z_o = [zb(1.035), zb(1.07), zb(1.095), zb(1.10), zb(1.10), zb(1.095), zb(1.08)]
        n = len(kurve)
        verts, faces = [], []
        for (x, y), zu, zo in zip(kurve, z_u, z_o):
            verts += [(x, y, zu), (x, y, zo)]
        for (x, y), zu, zo in zip(kurve, z_u, z_o):
            ein = 0.06 if x > xv + 0.03 else 0.0
            verts += [(x + 0.07, y - seite * ein, zu), (x + 0.07, y - seite * ein, zo)]
        for i in range(n - 1):
            a_, b_ = 2 * i, 2 * (i + 1)
            faces += [[a_, b_, b_ + 1, a_ + 1], [2 * n + a_ + 1, 2 * n + b_ + 1, 2 * n + b_, 2 * n + a_],
                      [a_ + 1, b_ + 1, 2 * n + b_ + 1, 2 * n + a_ + 1], [a_, 2 * n + a_, 2 * n + b_, b_]]
        faces += [[0, 1, 2 * n + 1, 2 * n], [2 * n - 2, 4 * n - 2, 4 * n - 1, 2 * n - 1]]
        sw = wb.objekt("scheinwerfer", verts, faces, "licht_vorn")
        wb.normalen_nach_aussen(sw)
        teile_.append(sw)
        # dunkle Einfassung 1,2 cm rundum (wie das schwarze Gehäuse hinter der klaren Scheibe)
        v2 = []
        for (x, y), zu, zo in zip(kurve, z_u, z_o):
            seit = x > xv + 0.03          # Teil auf der Flanke: nicht nach außen überstehen
            xx, yy = (x + 0.012, y - seite * 0.003) if seit else (x + 0.005, y)
            v2 += [(xx, yy, zu - 0.014), (xx, yy, zo + (0.0 if seit else 0.012))]
        for (x, y), zu, zo in zip(kurve, z_u, z_o):
            ein = 0.06 if x > xv + 0.03 else 0.0
            v2 += [(x + 0.07, y - seite * ein, zu - 0.014), (x + 0.07, y - seite * ein, zo + 0.012)]
        v2[0] = (v2[0][0], v2[0][1] - seite * 0.012, v2[0][2]); v2[1] = (v2[1][0], v2[1][1] - seite * 0.012, v2[1][2])
        rand = wb.objekt("scheinwerfer_rand", v2, [f[:] for f in faces], "kunststoff")
        wb.normalen_nach_aussen(rand)
        teile_.append(rand)
        # Chrom-Innenleben: breiter Reflektorstreifen
        y0r, y1r = sorted((Y_M + seite * 0.60, ya - seite * 0.13))
        teile_.append(wb.kasten("chrom", xv - 0.014, xv - 0.008, y0r, y1r, zb(0.95), zb(1.05), "felge", fase=0.006))
        # Innenleben: Reflektoren (hell) und Tagfahrlicht-Bogen
        for yy in (ya - seite * 0.24, ya - seite * 0.38):
            teile_.append(wb.zylinder("reflektor", (xv - 0.018, yy, zb(0.995)), 0.055, 0.010, "felge", achse="X", segmente=16))
            teile_.append(wb.zylinder("linse", (xv - 0.024, yy, zb(0.995)), 0.032, 0.008, "licht_vorn", achse="X", segmente=12))
        y0, y1 = sorted((Y_M + seite * 0.62, ya - seite * 0.12))
        teile_.append(wb.kasten("tfl", xv - 0.020, xv - 0.012, y0, y1, zb(1.065), zb(1.08), "licht_vorn", fase=0.004))
        # Blinker unten im Scheinwerfer (bernsteinfarben gibt es nicht im Vertrag → licht_vorn, schmal)
    # Lüftungsschlitze hinten auf der Haube
    for seite in (-1, 1):
        yy = Y_M + seite * 0.62
        xs = X_WS0 - 0.10
        teile_.append(wb.kasten("haubenschlitz", xs - 0.07, xs + 0.07, yy - 0.13, yy + 0.13, dach_z(xs) - 0.004, dach_z(xs) + 0.008, "kunststoff", fase=0.006))
    # Windlauf + Scheibenwischer
    teile_.append(wb.kasten("windlauf", X_WS0 - 0.03, X_WS0 + 0.04, Y_M - 0.80, Y_M + 0.80, dach_z(X_WS0) - 0.01, dach_z(X_WS0) + 0.012, "kunststoff", fase=0.006))
    for yy in (Y_M + 0.35, Y_M - 0.30):
        teile_.append(wb.kasten("wischer", X_WS0 + 0.02, X_WS0 + 0.05, yy - 0.33, yy + 0.33, dach_z(X_WS0 + 0.035) + 0.008, dach_z(X_WS0 + 0.035) + 0.022, "gummi", fase=0.004))

    # ---------------- Windschutzscheibe (fast volle Breite, dunkler Rand)
    def scheibe(name, rand, mat, dz):
        xs = [X_WS0 + 0.03 + rand, X_WS0 + 0.25, X_WS1 - 0.25, X_WS1 - 0.03 - rand]
        bu, bo = HALB - 0.135 - rand, HALB - 0.19 - rand
        ws = []
        for i, x in enumerate(xs):
            bh = bu + (bo - bu) * i / 3
            z = dach_z(x) + dz
            ws.append([(x, Y_M - bh, z), (x, Y_M + bh, z)])
        verts = [p for row in ws for p in row]
        ob = wb.objekt(name, verts, [[2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2] for i in range(3)], mat)
        sol = ob.modifiers.new("dick", "SOLIDIFY"); sol.thickness = 0.006
        wb.anwenden(ob)
        return ob
    teile_.append(scheibe("scheibe_rand", 0.0, "kunststoff", 0.004))
    teile_.append(scheibe("scheibe", 0.05, "glas", 0.008))

    # ---------------- Teile der Türen: Fenster, schwarzes Spiegeldreieck, Spiegel, Griff, Schutzleiste
    z_fu, z_fo = zb(1.15), zb(2.08)
    # W907: kleines schwarzes Dreieck unten vorn (Spiegelfuß), darüber folgt die Fensterkante der A-Säule
    z_d = zb(1.42)
    fenster = [(x_a(z_fu) + 0.23, zb(1.20)), (x_th - 0.075, zb(1.27)), (x_th - 0.075, z_fo - 0.06), (x_th - 0.135, z_fo),
               (x_a(z_fo) + 0.035, z_fo), (x_a(z_d) + 0.055, z_d)]
    dreieck = [(x_a(z_fu) + 0.02, z_fu), (x_a(z_fu) + 0.215, zb(1.19)), (x_a(z_d) + 0.04, z_d - 0.01)]
    def flaeche_seite(name, poly, ya, seite, mat, ab=0.004, dick=0.006):
        verts = [(x, ya - seite * (einzug(z) - ab), z) for x, z in poly] + \
                [(x, ya - seite * (einzug(z) - ab + dick), z) for x, z in poly]
        k = len(poly)
        faces = [list(range(k)), list(range(2 * k - 1, k - 1, -1))] + [[i, k + i, k + (i + 1) % k, (i + 1) % k] for i in range(k)]
        ob = wb.objekt(name, verts, faces, mat)
        wb.normalen_nach_aussen(ob)
        return ob
    kinder = {}
    for name, (seite, ya, haut) in tueren.items():
        t = list(haut)
        t.append(flaeche_seite("fenster", fenster, ya, seite, "glas"))
        t.append(flaeche_seite("dreieck", dreieck, ya, seite, "kunststoff", ab=0.006))
        # Spiegel am Dreieck: Fuß + großes Gehäuse
        xs_ = x_a(z_fu) + 0.10
        y_arm0, y_arm1 = sorted((ya, ya + seite * 0.17))
        t.append(wb.kasten("spiegelfuss", xs_ - 0.05, xs_ + 0.06, y_arm0, y_arm1, z_fu + 0.01, z_fu + 0.07, "kunststoff", fase=0.015, segmente=2))
        y_s0, y_s1 = sorted((ya + seite * 0.12, ya + seite * 0.27))
        sp = wb.kasten("spiegel", xs_ - 0.03, xs_ + 0.09, y_s0, y_s1, z_fu - 0.03, z_fu + 0.33, "kunststoff", fase=0.035, segmente=3)
        t.append(sp)
        t.append(wb.kasten("spiegelglas", xs_ + 0.088, xs_ + 0.095, y_s0 + 0.015, y_s1 - 0.015, z_fu + 0.0, z_fu + 0.30, "glas", fase=0.0))
        # Griff (schwarz, waagrecht) unter dem Fenster
        y_g0, y_g1 = sorted((ya, ya + seite * 0.022))
        t.append(wb.kasten("griff", x_th - 0.36, x_th - 0.17, y_g0, y_g1, zb(1.05), zb(1.09), "kunststoff", fase=0.01, segmente=2))
        # Schutzleiste (Flankenschutz) unten an der Tür
        y_l0, y_l1 = sorted((ya - seite * 0.002, ya + seite * 0.012))
        t.append(wb.kasten("leiste", x_tv + 0.01, x_th - 0.006, y_l0, y_l1, LEISTE[0], LEISTE[1], "kunststoff", fase=0.008))
        kinder[name] = (t, (x_tv, ya, z_tu))   # Drehpunkt: Vorderkante unten an der Außenhaut (Scharnierlinie)
    # Schutzleiste an der Kabine hinter der Tür bis zur Trennwand
    for seite in (-1, 1):
        ya = Y_F if seite > 0 else Y_B
        y_l0, y_l1 = sorted((ya - seite * 0.002, ya + seite * 0.012))
        teile_.append(wb.kasten("leiste", x_th + 0.004, 0.0, y_l0, y_l1, LEISTE[0], LEISTE[1], "kunststoff", fase=0.0))

    # ---------------- Innen: Armaturen, Lenkrad, Sitze, Trennwand
    teile_.append(wb.kasten("armaturen", X_WS0 - 0.05, X_WS0 + 0.45, Y_B + 0.12, Y_F - 0.12, zb(1.00), zb(1.30), "kunststoff", fase=0.04, segmente=2))
    lr = wb.zylinder("lenkrad", (X_WS0 + 0.55, Y_F - 0.42, zb(1.33)), 0.19, 0.03, "kunststoff", achse="X", segmente=20)
    lr.data.transform(Matrix.Translation((X_WS0 + 0.55, Y_F - 0.42, zb(1.33))) @ Matrix.Rotation(math.radians(-25), 4, "Y") @ Matrix.Translation((-(X_WS0 + 0.55), -(Y_F - 0.42), -zb(1.33))))
    teile_.append(lr)
    x_sitz = -0.85
    for (y0, y1) in ((Y_F - 0.72, Y_F - 0.20), (Y_B + 0.18, Y_B + 0.98)):
        teile_.append(wb.kasten("sitz", x_sitz - 0.30, x_sitz + 0.20, y0, y1, zb(0.95), zb(1.10), "polster", fase=0.04, segmente=2))
        teile_.append(wb.kasten("lehne", x_sitz + 0.12, x_sitz + 0.28, y0, y1, zb(1.10), zb(1.75), "polster", fase=0.04, segmente=2))
    teile_.append(wb.kasten("trennwand", -0.04, -0.002, Y_B + WAND, Y_F - WAND, 0.0, Z_KAB - 0.07, "innenblech", fase=0.0))
    ob = teil_fertig("front", teile_, X_VORN)
    for name, (t, dreh) in kinder.items():
        kind_fertig("front", name, t, dreh)
    return ob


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

def dreiecke_teil(name):
    return wb.dreiecke(TEILE[name]) + sum(wb.dreiecke(k) for k in KINDER.get(name, {}).values())


def bewegung(dach_liste, tuerB_max):
    """Wie sich die Türen öffnen (Website-Koordinaten, Winkel in Grad um die Y-Achse des Kindknotens)."""
    b = {"front": {"tuer_fahrer": {"art": "drehen", "achse": [0, 1, 0], "offen": 70},
                   "tuer_beifahrer": {"art": "drehen", "achse": [0, 1, 0], "offen": -70}}}
    for d in dach_liste:
        b[f"heck_{d}"] = {f"tuer_hinten_fahrer_{d}": {"art": "drehen", "achse": [0, 1, 0], "offen": 180, "halb": 90},
                          f"tuer_hinten_beifahrer_{d}": {"art": "drehen", "achse": [0, 1, 0], "offen": -180, "halb": -90}}
        b[f"schiebetuer_{d}"] = {"selbst": {"art": "schieben", "hinweis": "erst nach außen (z), dann nach hinten (x); x = Türbreite der Kombination + 0,02",
                                            "schritte": [{"z": 0.06}, {"x": "tuerB+0.02"}]}}
    return b


def zusammenbau(eintrag, coll, offen=0.0):
    """Baut eine Kombination aus den Teilen; offen = 0 … 1 öffnet alle Türen anteilig (Prüfbilder)."""
    obs = []
    bw = bewegung(list(DAECHER), 0)
    for t in eintrag["teile"]:
        src = TEILE[t["knoten"]]
        o = src.copy()
        o.location = (t["x"], 0.0, t["y"])
        o.scale = (t["sx"], 1, 1)
        if t["knoten"].startswith("schiebetuer") and offen:
            tb = eintrag["masse"]["tuerB"]
            o.location = (t["x"] + offen * (tb + 0.02), -0.06 * min(1.0, offen * 4), t["y"])
        coll.objects.link(o)
        obs.append(o)
        for kname, kob in KINDER.get(t["knoten"], {}).items():
            k = kob.copy()
            rel = kob.location - src.location
            k.location = Vector((t["x"], 0.0, t["y"])) + Vector((rel.x * t["sx"], rel.y, rel.z))
            winkel = bw.get(t["knoten"], {}).get(kname, {}).get("halb" if "hinten" in kname else "offen", 0)
            k.rotation_euler = (0, 0, math.radians(winkel * offen))
            coll.objects.link(k)
            obs.append(k)
    for r in eintrag["raeder"]:
        o = TEILE[r["knoten"]].copy()
        o.location = (r["x"], -r["z"], r["y"])
        coll.objects.link(o)
        obs.append(o)
    return obs


def ansicht(eintrag, blick, pfad, breite=800, hoehe=460, ortho_rand=1.08, ortho=None, ziel_z=None, eevee=False):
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
    elif blick == "oben":
        wb.kamera(ziel, (0, 0, 1), 30, ortho=ortho or L_ges * 1.25)
    elif blick == "schraeg_hinten":
        wb.kamera(ziel + Vector((0, 0, -0.25)), (0.70, -0.62, 0.38), 10.5 + L_ges * 0.5, linse=50)
    if eevee:
        wb.vorschau_eevee(breite, hoehe)
    else:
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
    for ob in list(TEILE.values()) + [k for d in KINDER.values() for k in d.values()]:
        for c in ob.users_collection:
            c.objects.unlink(ob)
        lager.objects.link(ob)
    print("Teile:", ", ".join(f"{n} ({wb.dreiecke(o)})" for n, o in TEILE.items()))

    # ---- aufbau.json
    aufbau = {"version": 1, "quelle": "werkstatt/scripts/sprinter.py aus werkstatt/masse/sprinter.json",
              "knoten": {n: {"dreiecke": wb.dreiecke(o), "laenge": TEIL_LAENGE.get(n)} for n, o in TEILE.items()},
              "kinder": {t: {k: {"dreiecke": wb.dreiecke(o)} for k, o in d.items()} for t, d in KINDER.items()},
              "bewegung": bewegung(list(DAECHER), 0),
              "kombinationen": {}}
    for k in KOMBIS:
        aufbau["kombinationen"][kombi_schluessel(k)] = aufbau_fuer(k)
    # Dreiecke der schwersten Kombination
    max_d, max_k = 0, None
    for key, e in aufbau["kombinationen"].items():
        n = sum(dreiecke_teil(t["knoten"]) for t in e["teile"]) + sum(wb.dreiecke(TEILE[r["knoten"]]) for r in e["raeder"])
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
    wb.export_glb_teile(TEILE, os.path.join(REPO, "public", "modelle", "sprinter", "karosserie.glb"), ARG.get("glb-liste"), KINDER)

    # ---- Vorschauen
    lager.hide_render = True
    vorschau = os.path.join(REPO, "werkstatt", "vorschau")
    pruef = os.path.join(REPO, "werkstatt", "build", "pruefung")
    nur = ARG.get("nur")
    def bau(key, offen=0.0):
        coll = bpy.data.collections.new("Zusammenbau")
        bpy.context.scene.collection.children.link(coll)
        zusammenbau(aufbau["kombinationen"][key], coll, offen)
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
    p_gross = os.path.join(kacheln, "gross.png")
    ansicht(aufbau["kombinationen"][gross], "schraeg", p_gross, 1000, 560, eevee=True)
    ansicht(aufbau["kombinationen"][gross], "schraeg", os.path.join(vorschau, "sprinter_eevee_vorn.png"), 1200, 700, eevee=True)
    ansicht(aufbau["kombinationen"][gross], "schraeg_hinten", os.path.join(vorschau, "sprinter_eevee_hinten.png"), 1200, 700, eevee=True)
    p_hinten = os.path.join(kacheln, "gross_hinten.png")
    ansicht(aufbau["kombinationen"][gross], "schraeg_hinten", p_hinten, 540, 560, eevee=True)
    for blick in ("vorn", "seite", "hinten", "schraeg"):
        ansicht(aufbau["kombinationen"][gross], blick, os.path.join(vorschau, f"sprinter_{blick}.png"), 800, 480)
    weg(coll)
    # Türen offen: Fahrer-/Beifahrertür 70°, Hecktüren 90°, Schiebetür ganz auf
    coll = bau(gross, offen=1.0)
    p_off_v = os.path.join(kacheln, "offen_vorn.png")
    p_off_h = os.path.join(kacheln, "offen_hinten.png")
    ansicht(aufbau["kombinationen"][gross], "schraeg", p_off_v, 780, 460, eevee=True)
    ansicht(aufbau["kombinationen"][gross], "schraeg_hinten", p_off_h, 780, 460, eevee=True)
    p_off_o = os.path.join(kacheln, "offen_oben.png")
    ansicht(aufbau["kombinationen"][gross], "oben", p_off_o, 780, 300)
    p_off_r = os.path.join(kacheln, "offen_hinten_gerade.png")
    ansicht(aufbau["kombinationen"][gross], "hinten", p_off_r, 780, 300, ortho=5.2)
    weg(coll)
    wb.kontaktbogen([[(p_off_v, "Fahrertür, Beifahrertür und Schiebetür offen"), (p_off_h, "Hecktüren 90° offen")],
                     [(p_off_o, "von oben"), (p_off_r, "von hinten")]],
                    os.path.join(vorschau, "sprinter_tueren_offen.png"))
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
