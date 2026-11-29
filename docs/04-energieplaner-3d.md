# Camp & Camper – Plan Energieplaner 3D

Stand: 29.11.2026 · Vorher: [03-verwaltung.md](03-verwaltung.md) · Prototyp: `docs/prototyp/energieplaner.html`

## Ziel

Sebastians Energieplaner bekommt ein 3D-Modell, das mitläuft. Wer einen Transit wählt, sieht einen Transit.
Wer auf „lang“ umstellt, sieht, wie der Wagen länger wird. Danach wächst Schritt für Schritt der Ausbau hinein:
Möbel, Technik, Solarmodule und am Ende jede einzelne Leitung mit Querschnitt und Sicherung.

- **Demo und Spielerei.** Es soll Spaß machen und Seb begeistern. Keine Planungssoftware für Profis.
- **Die Rechnung bleibt maßgeblich.** Das 3D-Modell zeigt, was der Rechenkern ausgibt. Es rechnet nichts Eigenes.
- **Erst ein Fahrzeug richtig, dann die Breite.** Der Ford Transit ist das Pilotfahrzeug.

## Ausgangslage

| Teil | Stand |
| --- | --- |
| Prototyp | Eine HTML-Datei von Seb. Rechenkern `CC` ohne DOM (Fahrzeuge, Grundrisse, Geräte, `compute`, `components`, `plan`, `fit`) plus Oberfläche mit 7 Schritten. Läuft ohne Backend. |
| Grundrisse | `CC.LAYOUTS` beschreibt Möbelzonen schon als Rechtecke in Anteilen des Laderaums (`[typ, x0, x1, y0, y1]`, x vorne → hinten, y Fahrer → Beifahrer). Das ist die perfekte Vorlage für 3D. |
| Kabel | `compute` liefert pro Strecke Länge, Strom, Spannung, Querschnitt, Sicherung. Die Länge entsteht aus 1D-Positionen entlang der Fahrzeuglänge (`techPos`, `layout.pos`, `posX`). Echte Wege gibt es noch nicht. |
| Website | Repo `jonte` (wird `camp-camper`): Next.js 16, React 19, Tailwind 4, Designsystem in `app/globals.css`, Garage mit Fahrzeugtypen in `lib/daten/fahrzeuge.ts`. |
| Unterschiede | Prototyp-Design ist hell und rund, die Website dunkel und eckig. Fahrzeuglisten unterscheiden sich (Prototyp: VW Bus, kleiner Kastenwagen, Sprinter/Crafter, Ducato, Transit, anderes; Website: Sprinter, Crafter, Ducato, Transit, Daily). |

## Grundentscheidungen

1. **Ort:** Der Planer zieht in die Website unter `/energieplaner`. Der Prototyp liegt unverändert als Referenz in `docs/prototyp/`.
2. **3D-Technik:** `three` mit `@react-three/fiber` (ab v9, wegen React 19) und `@react-three/drei` (OrbitControls, Html-Labels, Kamera-Helfer). Die 3D-Bühne wird mit `next/dynamic` und `ssr: false` nachgeladen, damit der Rest der Seite schlank bleibt.
3. **Fahrzeuge parametrisch statt fertiger 3D-Modelle.** Jedes Fahrzeug entsteht im Code aus einer Maßtabelle. Gründe:
   - Nur so kann der Wagen beim Wechsel von L2 auf L3 sichtbar wachsen (Morph statt Austausch).
   - Keine Lizenzfragen bei gekauften oder heruntergeladenen Modellen, keine Markenprobleme.
   - Klein und schnell, auch auf dem Handy.
   - Fotos, Prospekte und Baupläne dienen nur als **Maßreferenz**. Sie kommen nicht ins Repo und nicht auf die Seite.
4. **Stil: Werkstattmodell.** Stilisiert, Low-Poly, klare Kanten, passend zum Designsystem. Karosserie hell, Möbel in Holzton, Technik in Markenfarben (Gelb `#FDE58B` als Akzent, Lila `#7934C7` für Auswahl und Hervorhebung). Keine Herstellerlogos, kein nachgebauter Kühlergrill eines bestimmten Herstellers, nur die grobe Silhouette.
5. **Später austauschbar:** Die Karosserie liegt hinter einer Schnittstelle (`<Karosserie maße={…} />`). Wenn Seb irgendwann lizenzierte Modelle kauft, wird nur diese Komponente ersetzt. Ausbau, Technik und Kabel bleiben parametrisch.

## Koordinatensystem

Einheit Meter. Ursprung: Laderaumboden, Trennwand Fahrerhaus, Fahrerseite (Linkslenker).

| Achse | Richtung | Bezug im Rechenkern |
| --- | --- | --- |
| x | von der Trennwand nach hinten bis zur Hecktür | `zones` x0/x1, `layout.pos`, `techPos` (Anteil × Laderaumlänge `lint`) |
| z | von der Fahrerseite zur Beifahrerseite | `zones` y0/y1 (Anteil × Laderaumbreite) |
| y | nach oben ab Laderaumboden | neu: Höhe je Möbeltyp und Einbauort |

Das Fahrerhaus liegt bei negativem x. Die Starterbatterie sitzt dort (Abstand aus `veh.off`).

## Fahrzeugdaten

Neue Datei `lib/daten/energie-fahrzeuge.ts`. Eine Zeile pro Fahrzeug und Länge, Dachvarianten als eigene Liste.
Jeder Wert bekommt eine Quelle und ein Prüf-Flag.

| Feld | Bedeutung |
| --- | --- |
| `id`, `variante` | z. B. `transit`, `l3` (passend zu `CC.VEHICLES`) |
| `laengeAussen`, `radstand`, `ueberhangHinten` | Silhouette und Lage der Hinterachse |
| `laderaumLaenge` | ersetzt `lint` aus dem Prototyp, Startwerte von dort übernehmen |
| `laderaumBreite`, `breiteZwischenRadkaesten` | Innenraum und Radkästen |
| `radkastenStart`, `radkastenLaenge`, `radkastenHoehe` | Radkästen als Block im Laderaum |
| `fahrerhausLaenge`, `fahrerhausHoehe` | Fahrerhaus und Front |
| `schiebetuer` | Position x und Breite, Beifahrerseite |
| `innenhoehe` je Dach | H1, H2, H3, Superhochdach bzw. Normal-, Hoch-, Aufstelldach beim Bus |
| `quelle`, `geprueft` | z. B. „Ford Aufbaurichtlinie (BEMM) 2024“, `false` bis jemand nachgemessen hat |

Quellen: die Aufbaurichtlinien der Hersteller (Ford, Mercedes-Benz, VW Nutzfahrzeuge, Stellantis) und die technischen Daten der Hersteller-Prospekte.
Wo eine Zahl fehlt, Schätzwert eintragen und `geprueft: false` lassen. Seb kann die Fahrzeuge in der Halle nachmessen.

## Aufbau-Choreografie

Jeder Schritt des Planers hat eine eigene Szene. Beim Weiterklicken baut sich das Modell weiter auf.
Im Ergebnis gibt es zusätzlich **„Aufbau abspielen“**: die ganze Geschichte in 20 bis 30 Sekunden.

| Planer-Schritt | Was im 3D passiert | Kamera |
| --- | --- | --- |
| 1. Fahrzeug | Wagen rollt ins Bild. Länge wechseln: Laderaum wächst oder schrumpft, Hinterachse wandert mit. Dach wechseln: Dach hebt oder senkt sich. Fahrzeugtyp wechseln: kurzer Überblendeffekt zum neuen Wagen. | schräg von vorne seitlich |
| 2. Aufbau | Beifahrerwand und Dach werden durchsichtig (Schnittmodell). Boden, Dämmung, dann wachsen die Möbelzonen aus dem Boden. Grundriss wechseln: Möbel fahren an ihre neuen Plätze. | schräg von oben |
| 3. Platzierung | Technikfach leuchtet an `techPos`. Verschieben im 2D-Grundriss bewegt es im 3D mit. | von oben |
| 4. Reise | Licht passend zur Reise (Sommer hell, Winter kühl mit Schnee am Boden). Solarmodule legen sich aufs Dach, so viele wie `mods`, mit Abstand zu Dachfenstern je nach `roofUse`. | schräg von oben |
| 5. Bestand | Vorhandene Teile erscheinen grau mit Haken („schon da“). | wie vorher |
| 6. Geräte | Verbraucher ploppen an ihren Plätzen auf: Kühlschrank in der Küche, Licht an der Decke, Pumpe unter der Spüle, Heizung unter dem Sitz. | Kamera fährt kurz zum neuen Gerät |
| 7. Ergebnis | Technik baut sich ins Fach: Batterie, Sammelschiene, Hauptsicherung, MPPT, Booster, Wechselrichter, Wandler. Dann werden die Leitungen gezogen, eine nach der anderen. Zum Schluss fließt Strom als wandernde Punkte. Wasser folgt mit Tanks und blauen Leitungen. | automatische Kamerafahrt, danach frei drehbar |

Bedienung im Ergebnis:
- Zeitleiste zum Vor- und Zurückspulen, Pause, Tempo 1× / 2×.
- Ebenen ein- und ausblenden: Karosserie, Möbel, 12 V, 24 V, 230 V, Solar, Wasser.
- Klick auf eine Leitung: Schild mit Strecke, Länge, Querschnitt, Sicherung (Werte aus `r.cables`).
- Klick auf ein Bauteil: passende Zeile der Stückliste wird hervorgehoben, und umgekehrt.

## Möbel aus den Grundrissen

`CC.LAYOUTS[cls].zones` wird 1:1 übernommen. Jede Zone wird ein Block: Grundfläche aus Anteil × Laderaummaß, Höhe nach Typ.

| Typ | Höhe (Startwert, anpassbar) | Darstellung |
| --- | --- | --- |
| `kueche` | 0,90 m, Oberschrank ab 1,50 m | Korpus mit Arbeitsplatte, Spüle angedeutet |
| `sitz` | 0,45 m | Sitzbank mit Polster |
| `bett` | Bus 0,65 m, Kastenwagen mit Garage 1,00 m | Bettplatte mit Matratze |
| `bad` | volle Innenhöhe | Kasten mit Tür |
| `technik` | 0,40 m | offenes Fach, später gefüllt |
| `garage` | unter dem Bett | nur Umriss, durchsichtig |

Radkästen werden berücksichtigt: Möbel über einem Radkasten bekommen eine Aussparung oder sitzen darauf.

## Leitungswege

Heute gibt es nur Längen. Für 3D braucht jede Strecke einen Weg.

1. **Rechenkern erweitern, nicht ändern:** `compute` gibt pro Strecke zusätzlich `von` und `nach` als Punkt-ID zurück (z. B. `batterie`, `starterbatterie`, `mppt`, `geraet:kuehl`). Die bisherigen Werte bleiben gleich.
2. **Kabelkanäle:** feste Trassen je Fahrzeug, berechnet aus den Maßen: Bodenkanal Fahrerseite, Bodenkanal Beifahrerseite, Dachkanal mittig, Steigleitungen an den Säulen, Durchführung zum Fahrerhaus.
3. **Routing:** Weg von Punkt zu Punkt über die Kanäle (rechtwinklig, Ecken gerundet). Licht, Lüfter und Solar laufen über den Dachkanal, alles andere über den Boden.
4. **Darstellung:** Rohr entlang des Wegs (`TubeGeometry`). Dicke wächst mit dem Querschnitt (Wurzel aus mm²), Farbe nach Gruppe: 12 V, 24 V, 230 V, Solar. Plus und Minus vorerst als ein Strang.
5. **Kontrolle:** Die Länge des 3D-Wegs wird neben der gerechneten Länge geloggt. Abweichung über 25 % im Entwickler-Modus anzeigen. Die Rechnung bleibt maßgeblich, bis wir entscheiden, die 3D-Länge zu übernehmen.

## Aufbau im Code

```
lib/energie/
  kern.ts            Port des Rechenkerns, gleiche Ergebnisse wie der Prototyp
  daten.ts           Fahrzeuge, Grundrisse, Geräte, Reisen (aus CC übernommen)
  geometrie.ts       Maßtabelle → Karosserie-, Innenraum- und Radkastenmaße
  kabelwege.ts       Kanäle und Routing
  ablauf.ts          Szenen je Schritt, Zeitleiste für „Aufbau abspielen“
lib/daten/energie-fahrzeuge.ts   Maßtabelle mit Quelle und Prüf-Flag
components/energieplaner/
  Planer.tsx         Schritte, Zustand `st`, ruft kern.ts
  schritte/…         ein Baustein je Schritt
  Ergebnis.tsx       Bilanz, Stückliste, Kabeltabelle, Angebote
  3d/Buehne.tsx      Canvas, Licht, Kamera, Ebenen-Schalter
  3d/Karosserie.tsx  parametrischer Wagen mit Morph
  3d/Innenausbau.tsx Möbel aus den Zonen
  3d/Technik.tsx     Batterie, Regler, Booster, Wechselrichter, Sicherungen
  3d/Solar.tsx       Module auf dem Dach
  3d/Kabel.tsx       Leitungen, Wachsen, Stromfluss, Schilder
  3d/Wasser.tsx      Tanks und Leitungen
app/energieplaner/page.tsx
docs/04-energieplaner-3d.md      dieser Plan
docs/prototyp/energieplaner.html Sebs Prototyp
```

Regeln für die Bühne:
- Die 3D-Komponenten bekommen nur `(st, r, szene, fortschritt)` und rechnen daraus alles. Gleiche Eingabe, gleiches Bild.
- Animationen laufen in `useFrame` mit weichen Übergängen (z. B. `maath/easing`), keine zusätzliche Animations-Bibliothek nötig.
- Unter 60.000 Dreiecke pro Szene. Ziel: flüssig am Laptop, mindestens 30 Bilder pro Sekunde am Handy.
- Ohne WebGL oder bei `prefers-reduced-motion`: statischer 2D-Grundriss wie im Prototyp, Planer funktioniert voll.

## Phasen

Jede Phase endet mit grünem `npm run lint` und `npm run build`.

| Phase | Inhalt | Fertig, wenn |
| --- | --- | --- |
| 0. Übernahme | Prototyp nach `docs/prototyp/`. Rechenkern nach `lib/energie/kern.ts` portieren (TypeScript, gleiche Logik). Planer ohne 3D im Website-Design unter `/energieplaner`. | Vergleichsskript: 8 Beispielkonfigurationen (alle Reisetypen, 12 und 24 V, mit und ohne Bestand) liefern dieselben Zahlen wie der Prototyp. |
| 1. Transit in 3D | Maßtabelle Transit L2, L3, L4 mit H2 und H3. Parametrische Karosserie, Morph bei Längen- und Dachwechsel, OrbitControls, Kamera je Schritt. | Wechsel L2 → L4 zeigt flüssig den wachsenden Wagen, Hinterachse wandert mit, auch am Handy. |
| 2. Innenausbau | Möbel aus allen Grundrissen der Klassen `mittel` und `gross`, Schnittmodell, Radkästen. | Jeder Grundriss sieht im 3D aus wie die 2D-Skizze im Prototyp. |
| 3. Technik, Solar, Kabel | Bauteile im Technikfach, Module auf dem Dach, Kabelkanäle, Routing, Rohre mit Dicke und Farbe, Schilder beim Klick. | Jede Zeile der Kabeltabelle hat eine sichtbare Leitung. Klick zeigt dieselben Werte wie die Tabelle. |
| 4. Aufbau abspielen | Zeitleiste über alle Szenen, Stromfluss, Wasser, Ebenen-Schalter, Stückliste und 3D gekoppelt. | Die komplette Sequenz läuft in 20 bis 30 Sekunden durch und lässt sich spulen. |
| 5. Weitere Fahrzeuge | Sprinter/Crafter, Ducato/Jumper/Boxer, VW Bus, kleiner Kastenwagen, Daily. Nur Maßtabellen plus Front-Silhouette je Familie. | Alle Fahrzeuge aus `CC.VEHICLES` und der Garage haben ein Modell. Fehlende Maße sind als ungeprüft markiert. |
| 6. Feinschliff | Einstieg aus der Garage („Strom planen“ mit vorbelegtem Fahrzeug), Bild vom eigenen Plan speichern, Fallback, Performance. | Aus `/mein-camp/garage` startet der Planer mit dem richtigen Fahrzeug. |

Phase 0 und 1 zusammen sind die erste vorzeigbare Demo.

## Regeln

- Keine heruntergeladenen 3D-Modelle, Fotos oder Baupläne ins Repo. Maße abtippen, Quelle notieren.
- Keine Herstellerlogos am Modell. Fahrzeugnamen im Text sind in Ordnung.
- Rechenkern-Werte nicht verändern. Erweiterungen (z. B. `von`/`nach`) nur zusätzlich.
- Bei der Kabeltabelle und im Kabel-Schild ein klarer Hinweis: Richtwerte, Einbau von einer Fachkraft prüfen lassen. Gas und 230 V nie als Selbstbau-Anleitung darstellen.
- Die Angebotsbuttons bleiben Demo (Hinweistext wie im Prototyp), bis die Lead-Strecke über n8n steht.
- Texte im Ton der Website (per Du, Werkstattsprache), Design nach `CLAUDE.md`: eckig, Haarlinien, ein Primär-Button pro Abschnitt.

## Offene Fragen

- Welche Fahrzeuge nach dem Transit zuerst? Vorschlag: Sprinter und Ducato, weil sie am häufigsten ausgebaut werden.
- Kann Seb einen Transit in der Halle nachmessen (Laderaum, Radkästen, Schiebetür)? Dann wird das Pilotfahrzeug wirklich genau.
- Plus und Minus als getrennte Leitungen zeigen oder reicht ein Strang?
- Soll der Planer offen auf der Website stehen oder nur mit Konto (dann wäre er gleich ein Lead)?

## Startauftrag für Claude Code

```
Lies CLAUDE.md, README.md und docs/04-energieplaner-3d.md. Sebs Prototyp liegt in
docs/prototyp/energieplaner.html. Setze Phase 0 und Phase 1 aus dem Plan um:
Rechenkern nach lib/energie/kern.ts portieren und mit einem Vergleichsskript gegen den
Prototyp prüfen, den Planer im Website-Design unter /energieplaner bauen und den Ford Transit
(L2, L3, L4, Dach H2 und H3) als parametrisches 3D-Modell mit three, @react-three/fiber und
@react-three/drei ergänzen. Maße mit Quelle in lib/daten/energie-fahrzeuge.ts, unsichere Werte
mit geprueft: false. Keine fremden Modelle oder Bilder einbinden. Am Ende müssen
npm run lint und npm run build fehlerfrei laufen. Fasse zum Schluss zusammen, welche Maße
noch ungeprüft sind.
```
