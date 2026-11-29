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
- **Eine Quelle für alle Maße.** `werkstatt/masse/sprinter.json` steuert Rechenkern, Planer-Auswahl,
  Blender-Skripte und 3D-Bühne.
- **Größen aus dem System.** Eine 280-Ah-Batterie ist im Modell größer als eine 100-Ah-Batterie,
  vier Solarmodule liegen als vier Module auf dem Dach, ein 2.000-W-Wechselrichter ist größer als einer mit 600 W.

## Werkzeug: Blender per Skript

Es gibt keine Browser-Version von Blender. Browser-Werkzeuge wie Spline oder Vectary muss ein Mensch per Maus
bedienen, Claude kann dort nicht bauen. Deshalb baut Claude Code die Modelle mit Python-Skripten (`bpy`),
die Blender ohne Oberfläche ausführt.

- **Blender 5.3 läuft auf Jean-Lucs MacBook** und wird von einer lokalen Claude-Code-Sitzung gesteuert, der Werkstatt.
- **Modellieren mit Augen:** Skript ausführen → Vorschau rendern → Bild ansehen → mit Maßen vergleichen → korrigieren.
- **Die Skripte sind die Quelle.** Skripte, GLB-Dateien und Vorschaubilder werden eingecheckt, `.blend`-Dateien nicht.
- Die Modelle sind selbst gebaut. Es gibt keine Lizenzfragen, das öffentliche Repo ist in Ordnung.

## Arbeitsteilung und Git

Zwei Claude-Code-Sitzungen arbeiten **nacheinander** auf einem Zweig: `claude/jolly-darwin-6q2tfg`.
Jede beginnt mit `git pull --rebase` und endet mit Commit, Push und einem Eintrag in `werkstatt/UEBERGABE.md`.

| Sitzung | Wo | Macht | Gehört ihr |
| --- | --- | --- | --- |
| **Web** | Cloud | Rechenkern, Planer, Einbau der Modelle, Animationen, Licht, Leistung, lint und build | alles außer den Werkstatt-Ordnern |
| **Werkstatt** | lokal bei Jean-Luc, Ordner „Camp & Camper“ | Maße recherchieren, Blender-Skripte, Modelle, Vorschaubilder | `werkstatt/`, `public/modelle/` |

- **Die Werkstatt hat nicht das ganze Repo.** Ihr Ordner ist ein Sparse-Checkout mit nur `werkstatt/`,
  `public/modelle/`, `.gitignore` und dieser Datei. Kein `npm install`, wenig Speicher.
- **Alles für die Werkstatt** steht in `werkstatt/`: `CLAUDE.md` (Regeln), `PLAN.md` (Schritte W1 und W2),
  `VERTRAG.md` (Dateien, Knoten, Koordinaten, Grenzen), `UEBERGABE.md`.
- **Die Web-Sitzung liest** `werkstatt/masse/sprinter.json`, `werkstatt/masse/objekte.json`,
  `public/modelle/sprinter/aufbau.json` und die GLB-Dateien. Sie ändert in `werkstatt/` nur die Übergabe.

## Sprinter-Varianten

Datei `werkstatt/masse/sprinter.json` (Schema in `werkstatt/VERTRAG.md`), eigener Sprinter statt
Crafter-Stellvertreter. Die Website liest sie direkt ein. Der Crafter bleibt als eigenes Fahrzeug.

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

Front, Übergang zum höheren Dach, Wandfelder, Abschnitt über der Hinterachse, Schiebetür, Heck und Räder sind
eigene Teile. Die Wandfelder werden wiederholt und nur leicht gestreckt, damit nichts verzerrt. Wo jedes Teil je
Kombination steht, rechnet die Werkstatt aus und liefert es in `aufbau.json`. Die Website setzt die Teile und
animiert dazwischen. Knotennamen, Ursprung und Achsen: `werkstatt/VERTRAG.md`.

- **Erkennungsmerkmale stilisiert betonen:** Frontpartie und Scheinwerferform, ausgestellte Radläufe, Seitensicke,
  hohe senkrechte Rückleuchten, Stufe zum Hochdach. Der Mercedes-Stern sitzt selbst modelliert an Grill und Hecktür
  (Entscheidung Jean-Luc, 29.11.2026). Keine Schriftzüge.
- **Schnittmodell** künftig per Schnittebene (Clipping) statt durchsichtiger Wand. Die Kante der Schnittfläche
  bekommt eine helle Linie, wie bei einem Modell, das man aufgesägt hat.
- Grenze: rund 25.000 Dreiecke für die Karosserie, damit die Szene unter 60.000 bleibt.

## Bibliothek: Möbel, Geräte, Technik

Jedes Objekt ein eigenes kleines Modell in Blender, mit echten Maßen in `werkstatt/masse/objekte.json`.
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

| Schritt | Sitzung | Inhalt | Fertig, wenn |
| --- | --- | --- | --- |
| W1 | Werkstatt | Maße recherchieren, Werkbank, Sprinter-Karosserie, `aufbau.json`, Kontaktbogen | Man erkennt auf dem Kontaktbogen einen Sprinter. Jean-Luc schaut drüber |
| S1 | Web | `mb-sprinter` in Rechenkern und Planer aus `sprinter.json`, nur echte Kombinationen. Karosserie aus `karosserie.glb` und `aufbau.json`, Längen- und Dachwechsel animiert, Schnittebene, bisheriges Modell nur noch als Rückfall | lint, build und energie:vergleich grün, Wechsel Kompakt → Extralang wächst flüssig in der Vercel-Vorschau |
| W2 | Werkstatt | Bibliothek: Möbel, Geräte, Technik, Solar, `objekte.json`, Kontaktbogen | Jedes Objekt ohne Beschriftung erkennbar |
| S2 | Web | Bibliothek einbauen, Größen aus dem Ergebnis, Animationen, Licht und Material, Leistung | Batterie, Solar, Wechselrichter und Kühlschrank ändern sichtbar ihre Größe, Leistungsgrenzen eingehalten |

Details der Werkstatt-Schritte: `werkstatt/PLAN.md`.

## Vorbilder

- Maße aus den Mercedes-Unterlagen, Proportionen aus Seitenansichten und eigenen Fotos.
- Hilfreich, aber kein Muss: Fotos eines Sprinters aus Sebs Halle, möglichst aus Entfernung mit Zoom:
  Seite, Front, Heck, schräg vorne, Laderaum leer von hinten, Radkasten innen, Schiebetür offen.
  Jean-Luc gibt sie der Werkstatt direkt im Chat. Vorbilder werden nur angesehen, nie eingecheckt.

## Regeln

- Keine fremden 3D-Modelle, Texturen oder Bilddateien.
- Keine Schriftzüge und keine Herstellerlogos, auch nicht an Geräten. Einzige Ausnahme: der selbst modellierte
  Mercedes-Stern am Sprinter, an Grill und Hecktür (Entscheidung Jean-Luc, 29.11.2026). Fahrzeugnamen im Text sind in Ordnung.
- Rechenkern nur ergänzen, nie bestehende Werte ändern. Andere Fahrzeuge bleiben unverändert.
- Entscheidungen weiter im Abschnitt „Entscheidungen“ von `04-energieplaner-3d.md` notieren.
