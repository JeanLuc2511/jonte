# Plan Werkstatt – Sprinter und Bibliothek

Ziel, Look, Varianten, Segmente und die Liste der Objekte stehen in `docs/05-sprinter-modell.md`.
Wie die Dateien aussehen müssen, steht in `werkstatt/VERTRAG.md`. Hier steht, was die Werkstatt in welcher
Reihenfolge tut.

## Ablauf zwischen den Sitzungen

| Schritt | Sitzung | Inhalt |
| --- | --- | --- |
| W1 | Werkstatt | Maße recherchieren, Werkbank, Sprinter-Karosserie, Kontaktbogen |
| – | Jean-Luc | schaut den Kontaktbogen an, gibt Rückmeldung |
| S1 | Web | `mb-sprinter` im Rechenkern und Planer aus `sprinter.json`, Karosserie aus `karosserie.glb` und `aufbau.json` einbauen, Längenwechsel animieren, Schnittebene |
| W2 | Werkstatt | Bibliothek: Möbel, Geräte, Technik, Solar |
| S2 | Web | Bibliothek einbauen, Größen aus dem Ergebnis, Animationen, Licht, Leistung |

Jede Sitzung: Anfang `git pull --rebase`, Ende Commit, Push und Eintrag in `werkstatt/UEBERGABE.md`.

## W1 – Sprinter

1. **Maße:** `werkstatt/masse/sprinter.json` nach Vertrag füllen. Aktueller Sprinter Kastenwagen (W907), alle Längen,
   Dächer, Antriebe und Bereifungen, nur echte Kombinationen. Quellen: Mercedes-Benz Preislisten und Technische Daten
   Sprinter Kastenwagen, Aufbaurichtlinien. Jede Quelle mit Titel und Stand. Unsicheres mit `geprueft: false`.
2. **Werkbank** in `werkstatt/scripts/`:
   - `bauen.mjs`: startet Blender headless, liest `BLENDER_PFAD` aus `werkstatt/.env.local`, sonst den Standardpfad.
   - Python-Helfer: Maße laden, Teile mit Fase bauen, Materialien nach Vertrag, Kamera und Licht für Vorschauen,
     Vorschau rendern (Workbench oder Eevee, klein und schnell), GLB exportieren, Dreiecke zählen, Kontaktbogen setzen.
   - Prüfung beim Start: `bpy.app.version` ist 5.3, sonst Warnung.
   - Komprimieren mit `npx @gltf-transform/cli`, Größe und Dreiecke ins Protokoll.
3. **Karosserie:** Teile nach Vertrag modellieren, `aufbau.json` für jede Kombination berechnen.
   Erkennungsmerkmale stilisiert betonen (Front und Scheinwerfer, ausgestellte Radläufe, Seitensicke, hohe senkrechte
   Rückleuchten, Stufe zum Hochdach). Modellbau-Look: matt, leichte Fasen, klare Flächen.
4. **Prüfen mit Augen:** Für jede Kombination ein Zusammenbau in Blender aus `aufbau.json`, gerendert von vorne,
   seitlich, hinten und schräg vorne. Selbst ansehen, mit Maßen vergleichen, korrigieren.
5. **Kontaktbogen:** `werkstatt/vorschau/kontaktbogen_sprinter.png`. Alle Längen nebeneinander (Hochdach, Heckantrieb),
   alle Dächer übereinander (Standardlänge), dazu eine große Schrägansicht. Unter jedem Bild die Kombination.

**Fertig, wenn:** Man erkennt auf dem Kontaktbogen einen Sprinter, ohne dass es dransteht. Die Längen unterscheiden
sich sichtbar und stimmen mit `sprinter.json` überein. Grenzen aus dem Vertrag eingehalten.

## W2 – Bibliothek

Alle Objekte aus der Tabelle in `docs/05-sprinter-modell.md`, Abschnitt „Bibliothek“. Jedes Objekt mit Nennmaßen und
Regel in `werkstatt/masse/objekte.json`, beweglichen Teilen nach Vertrag und einer Vorschau.
Dazu `werkstatt/vorschau/kontaktbogen_objekte.png` mit allen Objekten in einem Raster, ohne Beschriftung im Bild
(Namen darunter).

**Fertig, wenn:** Jedes Objekt ist ohne Beschriftung erkennbar. Grenzen aus dem Vertrag eingehalten.
