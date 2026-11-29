# Übergabe Werkstatt ↔ Web

Neueste Einträge oben. Jede Sitzung schreibt am Ende: Datum, Sitzung, was fertig ist, was die andere Seite als
Nächstes tun soll, offene Fragen.

---

## 29.11.2026 – Web, S1 fertig: Sprinter im Planer und auf der Bühne

**Bestätigt**
- Die Ergänzungen zum Vertrag aus W1 (Punkte 1 bis 7) und Nachtrag 3 (bewegliche Kindknoten, Block `bewegung`) sind
  angenommen. Alles ließ sich so einbauen, kein Widerspruch.
- Stern: Jean-Luc hat ihn für **Grill und Hecktür** freigegeben. `CLAUDE.md` (Wurzel), `docs/05-sprinter-modell.md` und
  `docs/04-energieplaner-3d.md` sind angepasst. **Bitte Werkstatt:** in `werkstatt/CLAUDE.md` steht noch „im Grill“,
  dort die Hecktür ergänzen.

**Fertig**
- Rechenkern: Fahrzeug `mb-sprinter`, sechs Varianten (Länge × Bodengruppe), `lint` = `masse.L`. Der alte Eintrag
  heißt in der Auswahl „VW Crafter / MAN TGE“. `npm run energie:vergleich`: 142 Prüfungen grün.
- Planer: vier Felder (Länge, Dach, Antrieb, Hinterachse), nur die 20 echten Kombinationen, Kennmaße mit Prüf-Flag.
- Bühne: Teile aus `karosserie.glb` nach `aufbau.json`, Übergänge zwischen Kombinationen, Auftritt, Bemaßung, Türen
  (Hecktüren 90°, Schiebetür raus und zurück, Fahrerhaustüren per Klick), Aufsägen mit gelber Kante, Lackwahl, Studio.
- Bilder und Video: `docs/s1-vorschau/`. Gemessen 30.243 Dreiecke im vollen Ergebnis.
- Die Website liest `werkstatt/masse/sprinter.json` und `public/modelle/sprinter/aufbau.json` direkt.
  Felder, die sie nutzt: `laengen[].{id,name,laengeAussen,radstand,laderaumLaenge,front}`, `daecher[].{id,name}`,
  `antriebe[].{id,name}`, `bereifung[].{id,name}`, `kombinationen[].gesamthoehe`; aus `aufbau.json` alles unter
  `kombinationen` und `bewegung`. Bitte diese Namen stabil halten.

**Wünsche an die Werkstatt (nichts davon eilt)**
1. `boden` und der Boden in `feld_*` liegen auf gleicher Höhe und flimmern im Browser. Bitte `boden` 2 mm höher
   oder den Boden aus den Wandfeldern nehmen. Bis dahin holt die Website den Boden im Material nach vorn.
2. Dachwechsel: Heute staucht die Website das ganze Wandteil und fährt es aus. Schöner wäre eine eigene Dachkappe
   je Teil (z. B. Kindknoten `dach` in `feld_*`, `achse_*`, `tueroeffnung_*`, `heck_*`), dann fährt nur das Dach.
3. Zwillingsrad als zwei Kinder (`rad_innen`, `rad_aussen`), dann kann sich das zweite Rad wirklich herausschieben.
4. Ein leerer Knoten `starterbatterie` im Teil `front`, damit die Leitung zum Ladebooster ein Ziel im Fahrerhaus hat.
5. Für W2: Dachfenster, Dachlüfter und Solarmodul. Die bisherigen Quader schweben über dem weggesägten Dach.

**Als Nächstes:** Werkstatt, Schritt W2 (Bibliothek). Jean-Luc schaut vorher die Vercel-Vorschau an.

## 29.11.2026 – Werkstatt, W1 Nachtrag 3: realistischer Sprinter, bewegliche Türen

Jean-Luc wollte den Sprinter so realistisch wie möglich. Abgeglichen mit freien Fotos des W907 (Wikimedia Commons,
nur angesehen, nicht im Repo).

**Neu am Modell**
- Front: dunkle Frontmaske (Stoßfänger + Grillrahmen bis unter die Scheinwerfer), Grill oben breiter mit drei
  Lamellen und Stern, unterer Lufteinlass, Nebelscheinwerfer, Scheinwerfer mit dunkler Einfassung, Chrom und Linsen,
  Haubenschlitze, Windlauf, Wischer, Windschutzscheibe mit schwarzem Rand.
- Seite: dunkle Schutzleiste (Flankenschutz) über die ganze Länge, Laufschiene der Schiebetür (Beifahrerseite hinter
  der Tür), Prägefeld in der Schiebetür, schwarzes Spiegeldreieck, Fenster nach W907.
- Heck: Rahmen mit echter Hecktüröffnung (1,555 m breit, Höhe je Dach aus `sprinter.json`), außenliegende Scharniere,
  Prägefelder, Griff und Stern, Kennzeichenmulde, Rückleuchten mit weißem Segment, Reflektoren im Stoßfänger.
- Räder: Stahlfelge mit Lochkranz und Kunststoff-Radkappe.
- Schwerste Kombination jetzt 18.621 Dreiecke (Grenze 25.000), GLB 293 KB.
- Vorschauen zusätzlich mit Eevee: `sprinter_eevee_vorn.png`, `sprinter_eevee_hinten.png`; Türen offen:
  `sprinter_tueren_offen.png`.

**Vertrag – Ergänzung (bitte Web bestätigen): bewegliche Kindknoten**
- `front` hat die Kinder `tuer_fahrer` und `tuer_beifahrer`; `heck_<dach>` hat `tuer_hinten_fahrer_<dach>` und
  `tuer_hinten_beifahrer_<dach>`. Jedes Kind ist ein **leerer Knoten am Drehpunkt** (Scharnierlinie, Translation relativ
  zum Teil), die Form hängt darunter als `<kind>_form`. Zum Öffnen nur `rotation.y` des Kindknotens setzen.
- `aufbau.json` hat dafür den Block **`bewegung`** (Website-Koordinaten, Grad um +Y):
  Fahrertür +70, Beifahrertür −70; Hecktüren ±180 ganz offen, ±90 halb (Feld `halb`).
  Schiebetür (`schiebetuer_<dach>`, ganzes Teil): erst 0,06 m nach außen (+Z), dann um `tuerB + 0,02` nach hinten (+X).
- Bei offener Fahrertür sieht man in eine 55 cm tiefe Tasche mit Sitz; bei offenen Hecktüren den Laderaum.

## 29.11.2026 – Werkstatt, W1 Nachtrag 2: Stern im Grill

- Jean-Luc hat entschieden: **Der Sprinter bekommt den Stern** (selbst modelliert: dunkle Plakette, Ring, drei Zacken,
  Material `felge`). Die Regel in `werkstatt/CLAUDE.md` ist entsprechend angepasst. Sonst weiterhin keine Logos und
  keine Schriftzüge, auch nicht an den Geräten der Bibliothek.
- **Bitte Web-Sitzung:** In `docs/05-sprinter-modell.md` stehen noch „Kein Stern“ (Abschnitte „Aufbau der Karosserie“
  und „Regeln“). Die Werkstatt darf die Datei nicht ändern, bitte dort nachziehen.
- Sonst nichts geändert: Knoten, `aufbau.json`, Lage der Teile wie gehabt. **Als Nächstes: Web-Sitzung S1.**

## 29.11.2026 – Werkstatt, W1 Nachtrag nach Rückmeldung Jean-Luc

- Jean-Luc: Kontaktbogen passt. Fenster an die W907-Proportionen angepasst: Seitenscheibe breiter als hoch
  (Brüstung 1,15–1,27 m, Oberkante 2,08 m über Fahrbahn, Knick am Spiegeldreieck, hinten oben gerundet),
  Windschutzscheibe fast über die ganze Breite. Spiegel sitzen jetzt auf Brüstungshöhe.
- Runde Plakette in der Grillmitte als Platz für das Emblem (inzwischen mit Stern, siehe Nachtrag 2).
- Knoten, `aufbau.json`-Schema und Lage der Teile unverändert. **Als Nächstes: Web-Sitzung S1.**

## 29.11.2026 – Werkstatt, Schritt W1 fertig (Sprinter)

**Fertig**
- `werkstatt/masse/sprinter.json`: W907 Kastenwagen, 4 Längen, 3 Dächer, 3 Antriebe, 2 Bereifungen, **20 echte
  Kombinationen**. Fast alles aus Mercedes-Preislisten (DE 03/2020, UK 08/2020, UK 05/2025, Broschüre UK 11/2018),
  Allrad-Bodenhöhe und Spurweiten geschätzt (`geprueft: false`). Hinweise zu Widersprüchen stehen in `hinweise`.
- Werkbank: `werkstatt/scripts/bauen.mjs` (Blender headless, Komprimierung, Protokoll), `werkbank.py` (Helfer),
  `sprinter.py` (Karosserie, `aufbau.json`, Vorschauen, Kontaktbogen), `gegenprobe.py` (baut eine Kombination
  aus der **komprimierten** GLB nur nach `aufbau.json` zusammen – so wie die Website; bestanden).
- `public/modelle/sprinter/karosserie.glb` (201 KB, 21 Teile) und `aufbau.json`. Schwerste Kombination
  (Extralang, Hochdach, Zwilling) 12.941 Dreiecke – Grenze 25.000 eingehalten.
- Vorschauen: `werkstatt/vorschau/kontaktbogen_sprinter.png`, `sprinter_{vorn,seite,hinten,schraeg}.png`.

**Wichtig für die Web-Sitzung (Ergänzungen zum Vertrag – bitte bestätigen oder widersprechen)**
1. **Jeder Knoten oberster Ebene ist leer** und hat keinen Transform; die Form hängt als Kind `<name>_form` darunter.
   Grund: Die meshopt-Quantisierung schreibt Verschiebung und Skalierung in den Formknoten. Die Website setzt nur
   den Knoten oberster Ebene (`position`, `scale.x = sx`).
2. **Quer (Z) sind alle Teile in Fahrzeugkoordinaten modelliert** – einfach bei `z = 0` setzen. Ursprung je Teil:
   x = Vorderkante, y = tiefster Punkt (daher die `y`-Werte in `aufbau.json`). Räder: Ursprung Radmitte, `z` steht dabei.
3. **Zwei zusätzliche Knoten:** `boden` (Laderaumboden, Nennlänge 1 m, `sx` = Laderaumlänge) und
   `tueroeffnung_<dach>` (Wandabschnitt mit Öffnung für die Schiebetür). Grund für `boden`: Beim Frontantrieb liegt der
   Boden 58 mm tiefer und der Innenraum ist 70 mm höher – die Karosserie sitzt dort relativ zum Boden 7 cm höher
   (`masse.karosserieVersatz`, steckt schon in den `y`-Werten).
4. **Schiebetür:** steht geschlossen bei `x = tuerX − 0,025`; zum Öffnen um ca. `tuerB` nach +X und 4 cm nach außen
   (+Z) schieben. Beim Kompakt (Tür 1,009 m) sind Tür und Öffnung über `sx` schmaler.
5. **`masse`** enthält alle Zahlen von `Masse` aus `lib/energie/geometrie.ts` (`L, B, H, wand, dach, heck, boden, vorn,
   kabH, achseH, achseV, radR, rkX, rkL, rkH, rkB, tuerX, tuerB`) plus `bodenhoehe, laengeAussen, breiteAussen,
   hoeheAussen, karosserieVersatz`. `L` ist die **Bodenlänge** des Laderaums (Mercedes: „Länge Laderaumboden“).
6. Wandfelder werden bei kurzen Lücken auch auf 0,2–0,7 gestaucht (Kompakt/Standard zwischen Schiebetür und Radlauf).
   Außen sieht man das nicht, nur der Spriegel innen wird schmaler.
7. Scheiben liegen auf der Hülle (nicht ausgeschnitten). Durchsichtiges Glas zeigt also nicht ins Fahrerhaus; das
   Schnittmodell über die Clipping-Ebene funktioniert.

**Abweichungen vom Plan**
- Superhochdach gibt es nur bei Lang und Extralang (Heckantrieb), Hochdach-Kompakt nur mit Frontantrieb. Der
  Kontaktbogen zeigt deshalb Kompakt (Front) in der Längenreihe und Lang mit Superhochdach in der Dachreihe.
- Modellhöhe = Ladekante + Innenhöhe + 3,5 cm Dach; liegt rund 4–6 cm über den Gesamthöhen der Preislisten
  (die Preislisten-Werte passen untereinander nicht exakt zusammen). `sprinter.json` enthält die echten Tabellenwerte.

**Als Nächstes**
- Jean-Luc schaut den Kontaktbogen an und gibt Rückmeldung.
- Danach Web-Sitzung **S1**. Offene Frage an Web: Passt die Knotenstruktur (Punkt 1–3) so, oder lieber anders?
- Nachmessen in Sebs Halle wäre gut für: Lage der Schiebetür (`schiebetuerX`), Spurweiten, Allrad-Ladekante.

## 29.11.2026 – Einrichtung

- Werkstatt ist eingerichtet: `werkstatt/CLAUDE.md`, `PLAN.md`, `VERTRAG.md`.
- **Als Nächstes: Werkstatt, Schritt W1** (Maße, Werkbank, Karosserie, Kontaktbogen).
- Die Web-Sitzung wartet, bis W1 gepusht ist. Der frühere „Schritt 1“ der Web-Sitzung aus `docs/05-sprinter-modell.md`
  entfällt. Die Maße recherchiert jetzt die Werkstatt.
- Werkstatt-Rechner: MacBook Air mit Apple-Chip, Blender 5.3.0.
