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
- **Eine Quelle für alle Maße.** Dieselbe Tabelle (`lib/daten/modelle/sprinter.json`) steuert Rechenkern,
  Planer-Auswahl, Blender-Skript und 3D-Bühne.
- **Größen aus dem System.** Eine 280-Ah-Batterie ist im Modell größer als eine 100-Ah-Batterie,
  vier Solarmodule liegen als vier Module auf dem Dach, ein 2.000-W-Wechselrichter ist größer als einer mit 600 W.

## Werkzeug: Blender per Skript

Es gibt keine Browser-Version von Blender. Browser-Werkzeuge wie Spline oder Vectary muss ein Mensch per Maus
bedienen, Claude kann dort nicht bauen. Deshalb baut Claude Code die Modelle mit Python-Skripten (`bpy`),
die Blender ohne Oberfläche ausführt: `blender -b --factory-startup -P scripts/modelle/<skript>.py -- <optionen>`.

- **Blender läuft auf Jean-Lucs Rechner** und wird dort von einer lokalen Claude-Code-Sitzung gesteuert
  (Abschnitt „Arbeitsteilung und Git“). Die Skripte laufen genauso headless in jeder anderen Umgebung mit Blender.
- **Pfad zu Blender** steht in `.env.local` als `BLENDER_PFAD` (nicht eingecheckt). `scripts/modelle/bauen.mjs`
  liest ihn und ruft Blender auf. Ohne Pfad bricht es mit einer klaren Meldung ab.
- **Feste Blender-Version:** die Hauptversion, die Jean-Luc installiert hat. Sie wird in `scripts/modelle/README.md`
  notiert. Jedes Skript prüft beim Start `bpy.app.version` und warnt bei Abweichung.
- **Modellieren mit Augen:** Skript ausführen → Vorschau aus mehreren Blickwinkeln rendern (Eevee oder Workbench,
  klein, wenige Sekunden) → Bilder ansehen → mit Maßen und Vorbildern vergleichen → korrigieren. So lange, bis es stimmt.
- **Ergebnis:** GLB-Dateien in `public/modelle/`, komprimiert mit `npx @gltf-transform/cli` (meshopt).
  Die Modelle sind selbst gebaut. Es gibt keine Lizenzfragen, das öffentliche Repo ist in Ordnung.
- **Die Skripte sind die Quelle.** Wer ein Modell ändern will, ändert das Skript und erzeugt neu.
  Skripte, GLB-Dateien und Vorschaubilder werden eingecheckt. `.blend`-Dateien nicht (`*.blend`, `*.blend1`
  in `.gitignore`), außer als bewusst abgelegte Arbeitsdatei in `scripts/modelle/arbeit/`.
- **Rückfall:** Klappt Blender nicht, baut Claude Code dieselbe Teilestruktur direkt mit three.js
  (Extrude mit Fase, Lathe, `three-bvh-csg`) und notiert das im Abschnitt „Entscheidungen“.

## Arbeitsteilung und Git

Zwei Claude-Code-Sitzungen arbeiten nacheinander auf **einem** Zweig: `claude/jolly-darwin-6q2tfg`.
Nie gleichzeitig. Jede Sitzung beginnt mit `git pull --rebase` und endet mit Commit und Push.

| Sitzung | Wo | Macht | Gehört ihr |
| --- | --- | --- | --- |
| **Web** | Cloud (bisherige Sitzung) | Maßtabelle, Rechenkern, Planer, Einbau der Modelle in die Bühne, Animationen, Licht, Leistung, lint und build | `lib/`, `components/`, `app/`, `package.json` |
| **Werkstatt** | lokal bei Jean-Luc, mit Blender | Blender-Skripte, Modelle, Vorschaubilder | `scripts/modelle/`, `public/modelle/`, `docs/modelle/` |

- **Gemeinsame Maße als JSON:** `lib/daten/modelle/sprinter.json` ist die eine Quelle. TypeScript importiert sie,
  die Blender-Skripte lesen sie mit Python. Ändern darf sie nur die Web-Sitzung. Braucht die Werkstatt ein neues Maß,
  schreibt sie es in die Übergabe.
- **Übergabe:** `docs/modelle/UEBERGABE.md`. Jede Sitzung schreibt am Ende hinein: was fertig ist, was die andere
  Seite als Nächstes tun soll, offene Fragen. Die Sitzungen kennen sich nicht, nur über diese Datei und das Repo.
- **Modell-Vertrag:** `docs/modelle/VERTRAG.md` legt fest, was jede GLB-Datei enthält: Dateiname, Knotennamen,
  Ursprung, Achsen, Einheit, Dreiecksgrenze, Materialnamen, benannte bewegliche Teile (z. B. `deckel`, `tuer`).
  Die Web-Sitzung schreibt ihn in Schritt 1, die Werkstatt hält sich daran. Änderungen nur über die Übergabe.
- **Lokal braucht es kein `npm install`.** Die Werkstatt braucht nur Git, Node (für `npx`) und Blender.
  Getestet wird die Website in der Cloud und in der Vercel-Vorschau des Zweigs.
- **Konflikte vermeiden:** Jede Sitzung fasst nur ihre eigenen Ordner an. Kommt es doch zu einem Konflikt,
  wird er nicht automatisch aufgelöst, sondern in der Übergabe beschrieben.

## Sprinter-Varianten

Neue Datei `lib/daten/modelle/sprinter.json`, eigener Sprinter statt Crafter-Stellvertreter.
`lib/daten/energie-fahrzeuge.ts` liest sie für den Sprinter ein.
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

Die Phasen laufen abwechselnd in der Web- und der Werkstatt-Sitzung, in dieser Reihenfolge.
Jede Phase endet mit Commit, Push und einem Eintrag in `docs/modelle/UEBERGABE.md`.
Die Web-Sitzung pusht nur mit grünem `npm run lint`, `npm run build` und `npm run energie:vergleich`.

| Schritt | Sitzung | Inhalt | Fertig, wenn |
| --- | --- | --- | --- |
| 1. Maße und Vertrag | Web | `lib/daten/modelle/sprinter.json` mit allen Varianten, Kombinationen und Quellen. Neues Fahrzeug `mb-sprinter` im Rechenkern, Auswahl im Planer. `VERTRAG.md`, leere `UEBERGABE.md`, `.gitignore` für `.blend`. Lader in der Bühne, der eine GLB nach Vertrag lädt und sonst das bisherige Modell zeigt | Planer bietet nur echte Kombinationen an, Vergleichsskript grün, Vercel-Vorschau läuft |
| 2. Werkbank | Werkstatt | `scripts/modelle/` mit `bauen.mjs`, gemeinsamen Python-Helfern (Maße laden, Fase, Materialien, Vorschau rendern, GLB exportieren, Dreiecke zählen), README mit Blender-Version. Ein Testobjekt nach Vertrag | Testobjekt liegt als GLB in `public/modelle/`, Vorschaubild in `docs/modelle/` |
| 3. Karosserie | Werkstatt | Sprinter in Segmenten für alle Längen, Dächer, Antriebe, Bereifung. Kontaktbogen aus vier Blickwinkeln je Variante | Man erkennt auf den Bildern einen Sprinter. Jean-Luc schaut drüber, bevor es weitergeht |
| 4. Einbau Karosserie | Web | Segmente laden, Längen- und Dachwechsel animiert, Achse wandert, Schnittebene, Platzhalter-Modell nur noch als Rückfall | Wechsel Kompakt → Extralang wächst flüssig, auch in der Vercel-Vorschau |
| 5. Bibliothek | Werkstatt | Alle Möbel, Geräte und Technik aus der Tabelle, mit benannten beweglichen Teilen | Jedes Objekt ist auf dem Kontaktbogen ohne Beschriftung erkennbar |
| 6. Einbau Bibliothek | Web | Objekte an ihre Plätze, Größen aus dem Ergebnis, Animationen | Batterie, Solar, Wechselrichter und Kühlschrank ändern sichtbar ihre Größe mit der Planung |
| 7. Licht und Feinschliff | Web | Lichtflächen, Schatten, Materialien, Leistung; bei Bedarf Rückfragen an die Werkstatt über die Übergabe | Leistungsgrenzen eingehalten, Kontaktbogen und Vorschau-Link für Jean-Luc |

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
