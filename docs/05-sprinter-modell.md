# Camp & Camper – Plan Sprinter-Modell

Stand: 29.11.2026 · Vorher: [04-energieplaner-3d.md](04-energieplaner-3d.md)

## Ziel

Der Energieplaner bekommt einen Mercedes Sprinter, den man sofort erkennt. Dazu Möbel, Geräte und Technik,
bei denen man ohne Beschriftung sieht, was sie sind: Bett, Küche, Kaffeemaschine, Laptop, Batterie, Wechselrichter.

- **Modellbau-Look, nicht fotorealistisch.** Wie ein gutes Architektur- oder Miniaturmodell: matte Flächen,
  leicht abgerundete Kanten, klare Farben, weiche Schatten. Aus Teilen zusammengesetzt, aber eindeutig.
- **Nur der Sprinter.** Erst wenn er überzeugt, folgen die anderen Fahrzeuge nach demselben Muster.
- **Alle echten Varianten.** Länge, Radstand, Dach und Antrieb wie beim aktuellen Sprinter (Baureihe W907),
  nur Kombinationen, die es ab Werk gibt.
- **Eine Quelle für alle Maße.** Dieselbe Tabelle steuert Rechenkern, Planer-Auswahl, Blender-Skript und 3D-Bühne.
- **Größen aus dem System.** Eine 280-Ah-Batterie ist im Modell größer als eine 100-Ah-Batterie,
  vier Solarmodule liegen als vier Module auf dem Dach, ein 2.000-W-Wechselrichter ist größer als einer mit 600 W.

## Werkzeug: Blender in der Cloud

Es gibt keine Browser-Version von Blender. Browser-Werkzeuge wie Spline oder Vectary muss ein Mensch per Maus
bedienen, Claude kann dort nicht bauen. Deshalb:

- **Blender läuft headless in der Cloud-Umgebung von Claude Code**, nicht auf Jean-Lucs Rechner.
  Claude Code lädt Blender dort herunter (Linux-Build von blender.org, rund 300 MB), schreibt Python-Skripte (`bpy`)
  und erzeugt daraus die Modelle. Auf dem eigenen Rechner wird nichts installiert.
- **Modellieren mit Augen:** Skript ausführen → Vorschau aus mehreren Blickwinkeln rendern → Bilder ansehen →
  mit Maßen und Vorbildern vergleichen → korrigieren. So lange, bis es stimmt.
- **Ergebnis:** GLB-Dateien in `public/modelle/`, komprimiert mit `@gltf-transform/cli` (meshopt).
  Die Modelle sind selbst gebaut. Es gibt keine Lizenzfragen, das öffentliche Repo ist in Ordnung.
- **Die Skripte sind die Quelle.** Wer ein Modell ändern will, ändert das Skript und erzeugt neu.
  Skripte und erzeugte GLB-Dateien werden beide eingecheckt.
- **Rückfall:** Lässt sich Blender in der Umgebung nicht installieren, baut Claude Code dieselbe Teilestruktur
  direkt mit three.js (Extrude mit Fase, Lathe, `three-bvh-csg`) und meldet das im Abschnitt „Entscheidungen“.

## Sprinter-Varianten

Neue Einträge in `lib/daten/energie-fahrzeuge.ts`, eigener Sprinter statt Crafter-Stellvertreter.
Der Crafter bleibt als eigenes Fahrzeug.

| Merkmal | Ausprägungen (W907, Kastenwagen) |
| --- | --- |
| Länge / Radstand | Kompakt, Standard, Lang, Extralang (Lang und Extralang mit gleichem Radstand, längerer Überhang) |
| Dach | Normaldach, Hochdach, Superhochdach |
| Antrieb | Frontantrieb, Heckantrieb, Allrad (ändert Bodenhöhe und Gesamthöhe) |
| Hinterachse | Einzelbereifung, Zwillingsbereifung (schwere Varianten) |

- Pro Merkmal die echten Maße mit Quelle: Außenlänge, Radstand, Überhang, Breite, Laderaumlänge, -breite,
  Breite zwischen den Radkästen, Laderaumhöhe je Dach, Gesamthöhe, Bodenhöhe je Antrieb, Schiebetür,
  Hecktür, Raddurchmesser. Quellen: Mercedes-Benz Preisliste bzw. Technische Daten Sprinter Kastenwagen,
  Aufbaurichtlinien (BAR) Sprinter.
- **Kombinationstabelle:** Welche Länge gibt es mit welchem Dach und Antrieb? Der Planer bietet nur diese an.
- **Rechenkern nur ergänzen (Regel aus `CLAUDE.md`):** Der Mercedes Sprinter kommt als neues Fahrzeug
  `mb-sprinter` in `VEHICLES` dazu. Seine Varianten, `lint` und Größenklasse werden aus der Maßtabelle erzeugt.
  Der bisherige Eintrag `sprinter` bleibt unverändert und heißt in der Auswahl künftig „Crafter / MAN TGE“.
  Das Vergleichsskript bleibt für alle bestehenden Fahrzeuge grün und bekommt zusätzlich Sprinter-Fälle.

## Aufbau der Karosserie

Damit der Wagen beim Längenwechsel weiter sichtbar wächst, besteht er aus Segmenten:

| Segment | Inhalt | Verhalten |
| --- | --- | --- |
| `front` | Motorhaube, Kühlermaske (stilisiert, ohne Stern), Scheinwerfer, Stoßfänger, Frontscheibe, Fahrerhaus, Türen, Spiegel | gleich für alle Längen |
| `dach_uebergang_*` | Übergang Fahrerhaus → Normal-, Hoch-, Superhochdach | je Dach ein Teil |
| `mitte` | Seitenwände, Sicken, Dach | aus wiederholten Feldern zusammengesetzt, **nicht gestreckt**: Anzahl und Breite der Felder je Länge, damit nichts verzerrt |
| `achse_hinten` | Radhaus außen und innen, Räder, bei Bedarf Zwilling | wandert mit dem Radstand |
| `heck` | Hecktüren, senkrechte Rückleuchten, Stoßfänger | wandert mit der Länge |
| `schiebetuer` | Beifahrerseite | kann für die Animation aufgleiten |
| `innen` | Blechinnenseite mit Spriegeln, Radkästen, Boden, Säulen | für das Schnittmodell |

- Knotennamen nach diesem Schema, Ursprung und Achsen wie in `04-energieplaner-3d.md` (Trennwand, Boden, Fahrerseite).
- **Erkennungsmerkmale stilisiert betonen:** Frontpartie und Scheinwerferform, ausgestellte Radläufe, Seitensicke,
  hohe senkrechte Rückleuchten, Stufe zum Hochdach. Kein Stern, keine Schriftzüge.
- **Schnittmodell** künftig per Schnittebene (Clipping) statt durchsichtiger Wand. Die Kante der Schnittfläche
  bekommt eine helle Linie, wie bei einem Modell, das man aufgesägt hat.
- Grenze: rund 25.000 Dreiecke für die Karosserie, damit die Szene unter 60.000 bleibt.

## Bibliothek: Möbel, Geräte, Technik

Jedes Objekt ein eigenes kleines Modell in Blender, mit echten Maßen in `lib/daten/energie-objekte.ts`.
Wo die Größe vom Ergebnis abhängt, steht die Regel dabei (z. B. Batterie nach Ah, Kühlschrank nach Litern).

| Gruppe | Objekte | Kleine Animation |
| --- | --- | --- |
| Möbel | Bett mit Lattenrost, Matratze, Kissen und Decke · Küchenblock mit Fronten, Griffen, Arbeitsplatte, Spüle, Hahn · Oberschrank · Sitzbank und Dinette mit Tisch · Klappbank · Bad mit Kassettentoilette und Duschwanne | Matratze plumpst ins Bett, Schubladen fahren kurz auf |
| Küche | Gaskocher · Induktionsfeld · Kompressor-Kühlschrank · Dieselkocher | Flamme bzw. glühendes Feld, Kühlschranktür öffnet kurz |
| Geräte | Kaffeemaschine · Wasserkocher · Laptop · Monitor/TV · Handys mit Ladekabel · Föhn · E-Bike in der Garage · Starlink Mini | Dampf aus Kaffeemaschine und Kocher, Laptop klappt auf und leuchtet, E-Bike-Akku blinkt |
| Licht und Luft | LED-Spots · Dachlüfter · Dieselheizung mit Auslass | Spots gehen an, Lüfterhaube öffnet und dreht |
| Wasser | Frischwassertank · Grauwassertank · Pumpe · Boiler · Dusche | Wasserstand steigt, Tropfen |
| Technik | LiFePO4-Batterie mit Polen · MPPT-Regler mit Kühlrippen · Ladebooster · Wechselrichter mit Lüftergitter · Sammelschiene · Sicherungen (Flach, MIDI, MEGA) · Hauptschalter · Batteriemonitor · Landstrom-Ladegerät · CEE-Einspeisung außen · Wandler 24/12 V | Bauteil setzt sich mit leichtem Federn ins Fach, Status-LED leuchtet |
| Dach | Solarmodul mit Zellraster · Dachdurchführung · Halterungen | Module legen sich nacheinander ab |

- Animationen laufen im Code (three.js), nicht in Blender. Die Modelle liefern nur Form und benannte Teile
  (z. B. `deckel` am Laptop, `tuer` am Kühlschrank).
- Unter 1.200 Dreiecke je Objekt.
- Einheitlicher Stil und eine gemeinsame Farbpalette in `components/energieplaner/3d/stil.ts`.

## Licht und Material

- Umgebungslicht ohne Bilddatei: Lichtflächen im Code (`<Environment>` mit `<Lightformer>` aus drei), wie ein Fotostudio.
- Weiche Kontaktschatten unter dem Fahrzeug, in Blender gebackene Umgebungsverdeckung für Karosserie und Möbel.
- Materialien: Lack matt-seidig, Glas getönt, Gummi, Multiplex-Holz, Filz, Metall gebürstet. Keine Fotos als Texturen.
- Ziel: flüssig am Laptop, am Handy mindestens 30 Bilder pro Sekunde, unter 60.000 Dreiecken pro Szene.
  Alle Modelle zusammen komprimiert unter 3 MB.

## Phasen

Nach jeder Phase `npm run lint` und `npm run build` fehlerfrei, dann ein Commit.

| Phase | Inhalt | Fertig, wenn |
| --- | --- | --- |
| A. Werkbank | Blender headless einrichten, Skript-Gerüst in `scripts/modelle/`, Vorschau-Renderer, Export und Kompression, Laden in der Bühne | Ein Testobjekt kommt aus Blender bis in den Planer. Vorschaubild liegt in `docs/modelle/` |
| B. Sprinter-Maße | Varianten- und Kombinationstabelle mit Quellen, neues Fahrzeug `mb-sprinter` im Rechenkern (aus der Tabelle erzeugt), Auswahl im Planer | Planer bietet nur echte Kombinationen an, Vergleichsskript grün, neue Sprinter-Fälle rechnen plausibel |
| C. Karosserie | Sprinter in Segmenten, Längen- und Dachwechsel animiert, Schnittebene | Vorschaubilder von vorne, seitlich, hinten und schräg: man erkennt einen Sprinter. Wechsel Kompakt → Extralang wächst flüssig |
| D. Bibliothek | Alle Objekte der Tabelle, Größen aus dem Ergebnis, Animationen | Jedes Objekt ist auf dem Kontaktbogen ohne Beschriftung erkennbar |
| E. Licht und Feinschliff | HDRI, Schatten, Materialien, Leistung | Kontaktbogen aller Varianten in `docs/modelle/`, Leistungsgrenzen eingehalten |

## Vorbilder

- Maße aus den Mercedes-Unterlagen, Proportionen aus Seitenansichten und eigenen Fotos.
- Hilfreich, aber kein Muss: Fotos eines Sprinters aus Sebs Halle, möglichst aus Entfernung mit Zoom:
  Seite, Front, Heck, schräg vorne, Laderaum leer von hinten, Radkasten innen, Schiebetür offen.
  Jean-Luc gibt sie Claude Code direkt im Chat. Vorbilder werden nur angesehen, nie eingecheckt.

## Regeln

- Keine fremden 3D-Modelle, Texturen oder Bilddateien.
- Kein Mercedes-Stern, keine Schriftzüge, keine Herstellerlogos an Geräten. Fahrzeugnamen im Text sind in Ordnung.
- Rechenkern nur ergänzen, nie bestehende Werte ändern. Andere Fahrzeuge bleiben unverändert.
- Entscheidungen weiter im Abschnitt „Entscheidungen“ von `04-energieplaner-3d.md` notieren.
