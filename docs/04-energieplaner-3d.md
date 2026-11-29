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
- Keine Herstellerlogos am Modell. Ausnahme seit 29.11.2026: der selbst modellierte Stern am Sprinter (Grill und Hecktür). Fahrzeugnamen im Text sind in Ordnung.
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

## Entscheidungen

Stand: 29.11.2026, nach der Umsetzung von Phase 0 bis 6. Alles hier wurde ohne Rückfrage entschieden und lässt sich ändern.

### Rechenkern und Vergleich

1. **Der Rechenkern steht im ersten `<script>` des Prototyps**, nicht im zweiten. Portiert wurde das Objekt `CC` von dort.
   Das zweite Skript ist die Oberfläche.
2. **Datentabellen sind automatisch aus dem Prototyp übernommen**, die Rechenlogik von Hand. `npm run energie:vergleich`
   lädt den alten Kern direkt aus `docs/prototyp/energieplaner.html` und rechnet 8 Konfigurationen durch beide Kerne
   (`compute`, `waterModel`, `plan` in drei Stufen, `minTotal`, `fit` mit Budget und als Katalog) plus alle Datentabellen:
   80 Vergleiche, 0 Abweichungen.
3. **Erweiterungen des Kerns, nur zusätzlich:** Jede Kabelstrecke trägt `von` und `nach`
   (`batterie`, `sammelschiene`, `wechselrichter`, `starterbatterie`, `booster`, `solar`, `mppt`, `extern`, `mppt2`, `wandler`,
   `verteiler`, `geraet:<id>`). Der Iveco Daily hängt als zusätzliches Fahrzeug hinten an `VEHICLES`. Das Vergleichsskript
   erlaubt genau diese beiden Abweichungen.
4. **Iveco Daily im Kern:** Der Prototyp kennt ihn nicht, die Garage der Website schon. Varianten L2/L3/L4 mit
   `lint` 3,1 / 3,5 / 4,7 m aus den Laderaumlängen des Herstellers, `off` (Abstand zur Starterbatterie) 1,5 m geschätzt.
5. **Der Kern rechnet weiter mit `lint`.** Die Maßtabelle steuert nur das Bild. Die Werte liegen teils auseinander:
   Transit L2 3,0 gegen 3,083 m, L3 3,7 gegen 3,533 m, L4 4,2 gegen 4,256 m. Seb entscheidet, ob `lint` angeglichen wird.

### Planer

6. **Nicht übernommen:** der achte Bildschirm „Reiseprofil durchrechnen“ (14-Tage-Simulation mit Lösungsvorschlägen),
   der E-Mail-Versand des Plans und der Rückruf-Kasten. Alle sieben Schritte, Budget-Anpassung, Dusch-Vergleich,
   Powerstation-Vergleich, Annahmen und Plan-Link sind drin. Die Angebotsknöpfe zeigen nur einen Demo-Hinweis.
7. **Keine Fotos:** Die eingebetteten Fahrzeugfotos des Prototyps sind durch Linienzeichnungen ersetzt.
8. **Design:** Schritte 1 bis 6 auf der gelben Bühne, Ergebnis auf Dunkel. „Bucht“ heißt überall Werkstattbucht.
   Der Text zum Selbsteinbau sagt, dass Werkzeug nur für Mitglieder inklusive ist.
9. **Der Planer steht offen auf der Website**, ohne Konto, mit eigenem Punkt in der Navigation. Mit sieben Punkten
   passt die Navigation erst ab 1280 px in eine Zeile, darunter gilt das Menü.
10. **Einstieg aus der Garage:** `/energieplaner?fahrzeug=…&laenge=…`. Crafter und Sprinter teilen sich einen Eintrag.
    Aus der Länge wird die nächste Variante gewählt, wenn sie höchstens 0,45 m abweicht.

### Maße

11. **`geprueft: true` heißt:** Der Wert steht in einer Unterlage des Herstellers. Abgetippt per Recherche aus den in
    `QUELLEN` genannten Dokumenten, nicht nachgemessen. Alles andere (Sekundärquelle, abgeleitet, geschätzt) ist `false`.
12. **Dächer, die es ab Werk nicht gibt,** bekommen Schätzwerte und `nichtAbWerk` (Transit H1 und Superhochdach,
    Transit L4 mit H2). Die Auswahl im Planer bleibt wie im Prototyp.
13. **Stellvertreter:** Sprinter/Crafter nutzt die Maße des VW Crafter (Normal-, Hoch-, Superhochdach als H1, H2, H3;
    „Superhochdach“ zeigt dieselben Werte wie H3). Kleiner Kastenwagen = Ford Transit Custom. VW Bus = T6.1.
14. **Ducato:** Das gefundene Datenblatt ist von 2011 (Typ 250). Alle Werte gelten deshalb als ungeprüft.
15. **„Anderes Fahrzeug“** hat keine Tabellenzeile. Der Wagen entsteht aus `lint` und Schätzwerten je Dachart.

### 3D-Modell

16. **Möbelhöhen:** Küche 0,90 m, Oberschrank ab 1,48 m (nur ab 1,80 m Innenhöhe), Sitzbank 0,45 m, Bad volle Höhe.
    Bett: Bus 0,65 m, Heckbett 1,00 m, Hubbett über der Durchlade 1,25 m, Bett vorne 0,65 m. Eine Sitzzone über die
    ganze Breite wird zur Dinette mit Tisch.
17. **Radkästen:** Möbel am Boden umschließen den Radkasten. Das Technikfach sitzt darauf, wenn es darüber liegt.
18. **Technikfach:** Grundfläche aus der Zone, entlang der Länge auf `techPos` geschoben. Mit Platzierung folgt es
    quer dem gesetzten Punkt, die Höhe kommt aus „Unterflur / Innen unten / Innen oben“.
19. **Sichtbarkeit:** Ab der Platzierung werden Möbel halb durchsichtig, ab der Technik-Szene auch das Fahrerhaus.
    Sonst sähe man Technik und Leitungen nicht.
20. **Leitungen:** Plus und Minus als ein Strang. Radius 6 mm + 2,8 mm × Wurzel aus dem Querschnitt. Farben: 12 V gelb,
    24 V orange, 230 V rot, Solar grün, Wasser blau, Auswahl lila. Verbraucher gehen vom Sicherungsverteiler ab.
21. **230 V** ist nur eine Prinzip-Leitung vom Wechselrichter zu einer Steckdose. Sie steht nicht in der Kabeltabelle
    und wird nicht ausgelegt. Das Schild sagt: gehört in Fachhand.
22. **Kontrolle der Länge:** Im Entwickler-Modus (`?dev=1`) steht der 3D-Weg im Kabel-Schild. Verglichen wird
    3D-Weg × 1,2 (Reserve wie im Kern) mit der gerechneten Länge. Abweichungen über 25 % sind normal, weil der Kern
    nur entlang der Fahrzeuglänge rechnet. Die Rechnung bleibt maßgeblich.
23. **Zeitleiste:** 26 Sekunden über zehn Szenen. Jeder Planer-Schritt zeigt den Stand am Ende seiner Szene.
24. **Auswahl:** Liegen Leitungen im selben Kanal, trifft der Klick die vorderste. Die Seite springt nicht von selbst
    zur Liste, dafür gibt es „In der Liste zeigen“. Auswahl aus der Liste holt das Modell ins Bild.
25. **Bild speichern** enthält das Modell und eine Fußzeile, aber keine Schilder.
26. **Reduzierte Bewegung:** Erst der 2D-Grundriss, mit Knopf „3D-Modell trotzdem laden“.
27. **Am Handy** klebt die Bühne unter der Kopfzeile, damit man beim Antippen sieht, was sich ändert.

### Leistung

28. Gemessen im Entwickler-Modus: rund 16.000 bis 18.000 Dreiecke im vollen Ergebnis (Grenze 60.000).
    Gerendert wird nur, solange die Bühne im Bild ist, mit höchstens 1,6-facher Pixeldichte.
    Die Bildrate wurde nur mit Software-Rendering geprüft, nicht auf echten Geräten.

### S1 – Sprinter auf der Bühne (29.11.2026)

Auftrag: `06-sprinter-buehne.md`. Modell und Maße kommen von der Werkstatt (`karosserie.glb`, `aufbau.json`, `sprinter.json`).

**Rechenkern und Planer**

29. **Stern am Sprinter erlaubt** (Entscheidung Jean-Luc): selbst modelliert, an Grill und Hecktür. Regeln in `CLAUDE.md`,
    `05-sprinter-modell.md` und hier angepasst. Schriftzüge und andere Logos bleiben verboten.
30. **`mb-sprinter` im Kern, nur ergänzt.** Sechs Varianten aus Länge und Bodengruppe (`kompakt-front`, `kompakt-heck`,
    `standard-front`, `standard-heck`, `lang-heck`, `extralang-heck`), weil der Laderaumboden beim Frontantrieb 2 cm
    länger ist. `lint` ist `masse.L` aus `aufbau.json`; das Vergleichsskript prüft die Gleichheit für alle 20 Kombinationen.
    Allrad rechnet wie Heckantrieb. `off` 0,8 m wie beim bisherigen Eintrag. Der Zustand merkt sich die Kombination in `kombi`.
31. **Größenklasse nach Laderaumlänge:** unter 3,9 m „mittel“, ab 3,9 m „gross“. Kompakt (2,71 m) ist damit „mittel“
    und nicht „bus“: Der Wagen ist so breit und hoch wie die anderen, die Kastenwagen-Grundrisse passen besser.
32. **Dächer:** Normaldach → `h1`, Hochdach → `h2`, Superhochdach → `super`. Der Heizfaktor des Kerns (0,9 / 1,0 / 1,2)
    wächst so mit der Innenhöhe (1,72 / 2,01 / 2,24 m). `h3` bleibt beim Sprinter ungenutzt.
33. **Der alte Eintrag `sprinter` heißt nur in der Anzeige „VW Crafter / MAN TGE“.** Der Wert im Kern bleibt
    („Sprinter / Crafter“), sonst wäre der Vergleich mit dem Prototyp rot.
34. **Auswahl:** vier Felder. Was es mit der aktuellen Wahl nicht gibt, ist gestrichelt und ausgegraut. Antippen zeigt den
    Grund und den Knopf „Auf … umstellen“. Der stellt auf die nächste echte Kombination um, die Länge bleibt möglichst.
35. **Kennmaße** zeigen die Tabellenwerte von Mercedes, auch die Gesamthöhe. Das Modell ist wie von der Werkstatt
    notiert 4 bis 6 cm höher.
36. **Garage:** Typ `sprinter` startet `mb-sprinter` (Länge passend, sonst Hochdach, Heckantrieb, Einzelbereifung).
    Typ `crafter` startet weiter den Crafter-Eintrag.
37. **Vergleichsskript:** drei Sprinter-Fälle mit Plausibilitätsgrenzen statt Vergleich, weil der Prototyp den Wagen
    nicht kennt. Zusammen 142 Prüfungen.

**Bühne und Show**

38. **Zeitleiste verlängert:** neue Szenen „Türen“ und „Aufsägen“, zusammen 28,7 Sekunden. Im Planer fährt die Zeit dem
    Schritt hinterher: Auftritt, Türen und Säge in echter Zeit, der Rest dreifach. Fahrzeuge ohne Türen überspringen
    die beiden Szenen. Jedes Fahrzeug rollt jetzt beim Wählen ins Bild.
39. **Auftritt von der Fahrerseite gesehen**, damit der Wagen vorwärts von links hereinrollt. Danach schwenkt die
    Kamera zur Beifahrerseite mit der Schiebetür.
40. **Dachwechsel:** Das neue Dach-Teil beginnt gestaucht auf der alten Höhe und fährt mit Überschwinger aus.
    Dabei streckt sich die ganze Wand kurz mit. Eine eigene Dachkappe wäre schöner (Wunsch an die Werkstatt).
41. **Zwillingsbereifung:** Das Zwillingsrad wächst seitlich aus der halben Breite. Zwei einzelne Räder gibt das Modell nicht her.
42. **Aufsägen per Shader statt Clipping-Ebenen:** Wand und Dach sind zwei Flächen, das geht nicht in einer Ebene.
    Weg fällt alles 6 cm innerhalb von Beifahrerwand und Dach. Heck und Fahrerwand bleiben, die Kante leuchtet gelb.
43. **Türen bleiben nach der Show offen.** Ein Klick schließt oder öffnet sie. Es zählt die vorderste sichtbare Fläche:
    Eine Tür hinter der Wand geht nicht auf. Die Schiebetür ist nach dem Sägen weg und nicht mehr klickbar.
44. **Studio:** Licht aus Lichtflächen. Der Kontaktschatten ist ein gemalter Verlauf und kein zweiter Render-Durchgang.
    Eine Bodenspiegelung gibt es nicht: Ein echter Spiegel rendert die Szene doppelt, und bloßer Glanz hellte den
    Boden bei flachem Blick grau auf. Der Boden ist ein matter Lichtfleck, der in den Hintergrund ausläuft.
45. **Lackfarben** sind frei gemischt, keine Herstellercodes.
46. **Bemaßung:** Länge und Radstand am Boden, Laderaum über der Dachkante, Höhe seitlich am Heck.
47. **Bleibt sichtbar:** Das Fahrerhaus des Sprinters wird nicht durchsichtig, die Leitung zur Starterbatterie
    verschwindet darin. Dachfenster und Solarmodule schweben über dem weggesägten Dach.
48. **Boden flimmerte:** Laderaumboden und Boden der Wandfelder liegen auf gleicher Höhe. Der Boden wird im Material
    nach vorn geholt (Wunsch an die Werkstatt: 2 mm Abstand).
49. **Reduzierte Bewegung:** weiter erst der 2D-Grundriss. Wer das 3D-Modell lädt, bekommt es ohne Auftritt,
    ohne Kamerafahrt und ohne Übergänge.
50. **Video bildgenau statt mit `recordVideo`:** Software-Rendering schafft ein Bild pro Sekunde, die Aufnahme hätte
    geruckelt. Im Taktmodus (`?dev=1&takt=1`) dreht ein Skript die Zeit je Bild um 1/24 s weiter, ffmpeg setzt zusammen.
51. **Gemessen:** 30.243 Dreiecke im vollen Ergebnis mit Sprinter (Grenze 60.000). Bildrate weiter nur mit
    Software-Rendering geprüft, nicht auf echten Geräten.

### Noch offen

- Transit in der Halle nachmessen: Radkästen, Schiebetür-Position, Fahrerhaushöhe, Raddurchmesser.
- Ducato, Daily und Sprinter gegen aktuelle Hersteller-Unterlagen prüfen.
- Die offenen Fragen weiter oben (Reihenfolge der Fahrzeuge, Plus und Minus getrennt, Planer nur mit Konto) bleiben.
