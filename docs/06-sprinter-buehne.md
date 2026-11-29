# Camp & Camper – S1: Der Sprinter kommt in den Planer

Stand: 29.11.2026 · Grundlage: [05-sprinter-modell.md](05-sprinter-modell.md), `werkstatt/VERTRAG.md`,
`werkstatt/UEBERGABE.md` (Einträge W1 bis Nachtrag 3)

## Ziel

Wer im Energieplaner „Mercedes Sprinter“ wählt, soll kurz staunen. Der Wagen rollt ins Studio, man stellt Länge,
Dach und Antrieb um und sieht, wie er sich verwandelt. Türen gehen auf, die Wand wird aufgesägt, und der Ausbau
wächst hinein. Alles aus echten Maßen, alles flüssig.

## Was die Werkstatt geliefert hat

- `public/modelle/sprinter/karosserie.glb` (rund 300 KB, meshopt): 21 Teile, leere Knoten oberster Ebene,
  Form als `<name>_form` darunter. Bewegliche Kinder: `tuer_fahrer`, `tuer_beifahrer`,
  `tuer_hinten_fahrer_<dach>`, `tuer_hinten_beifahrer_<dach>`.
- `public/modelle/sprinter/aufbau.json`: 20 echte Kombinationen mit Teilen, Rädern, `masse` und dem Block `bewegung`.
- `werkstatt/masse/sprinter.json`: Maße mit Quelle und `geprueft`, Kombinationen, Hinweise.
- Vorschauen in `werkstatt/vorschau/` als Soll-Bild: So muss der Wagen in der Website aussehen.

**Die Ergänzungen der Werkstatt zum Vertrag (Übergabe W1, Punkte 1 bis 7, und Nachtrag 3) gelten als angenommen.**
Bitte in der Übergabe kurz bestätigen und nur widersprechen, wenn technisch etwas nicht geht.

## 1. Rechenkern und Planer

- Neues Fahrzeug `mb-sprinter` („Mercedes Sprinter“) in `VEHICLES`, nur ergänzt. Varianten, `lint` (= `masse.L`)
  und Größenklasse aus `sprinter.json` und `aufbau.json`. Größenklasse nach Laderaumlänge; welche Grenze, notierst du
  in den Entscheidungen. Der bisherige Eintrag `sprinter` heißt in der Auswahl „VW Crafter / MAN TGE“.
- Dächer auf die `ROOFS` des Kerns abbilden, passend zur Innenhöhe (Vorschlag: Normal → `h1`, Hoch → `h2`,
  Superhoch → `super`). Entscheidung mit Begründung notieren.
- Auswahl im Schritt „Fahrzeug“ für den Sprinter: vier Felder Länge, Dach, Antrieb, Hinterachse. Nur echte
  Kombinationen sind wählbar. Was es nicht gibt, ist ausgegraut, mit kurzem Grund beim Antippen
  („Superhochdach gibt’s nur lang mit Heckantrieb“).
- Darunter die Kennmaße der gewählten Kombination: Länge, Höhe, Radstand, Laderaum. Werte mit `geprueft: false`
  dezent mit `<Beispiel />` kennzeichnen.
- Garage: Fahrzeugtyp `sprinter` aus `/mein-camp/garage` startet künftig `mb-sprinter`, Länge passend vorbelegt.
- `npm run energie:vergleich` bleibt für alle bestehenden Fahrzeuge grün. Zusätzlich drei Sprinter-Fälle, die
  plausibel rechnen.

## 2. Sprinter auf der Bühne

- `useGLTF` lädt `karosserie.glb` einmal (meshopt-Decoder ist in drei dabei), Teile per Name klonen,
  nach `aufbau.json` setzen (`position`, `scale.x = sx`). Für alle anderen Fahrzeuge bleibt die bisherige
  parametrische Karosserie.
- Möbel, Technik, Kabel und Wasser stehen auf den Maßen aus `aufbau.json → masse`. Sie müssen im Sprinter genauso
  sitzen wie bisher, nur jetzt im echten Laderaum mit echten Radkästen.

## 3. Die Show

| Moment | Was passiert |
| --- | --- |
| **Auftritt** | Beim ersten Laden rollt der Sprinter von links ins Studio. Die Räder drehen passend zur Strecke, beim Bremsen nickt die Karosserie leicht nach vorn und federt zurück. Scheinwerfer und Rückleuchten glimmen kurz auf. |
| **Länge** | Heck und Hinterachse gleiten nach hinten oder vorn, die Räder rollen dabei mit. Neue Wandfelder wachsen aus der Fuge, überzählige schrumpfen weg. Kein Überblenden, echtes Wachsen. |
| **Dach** | Das Dach fährt hoch oder runter, mit einem kleinen Überschwinger am Ende. Die Stufe über dem Fahrerhaus formt sich mit. |
| **Antrieb** | Die Karosserie hebt oder senkt sich um den Unterschied der Bodenhöhe (`karosserieVersatz`). Bei Zwillingsbereifung schiebt sich das zweite Rad seitlich heraus. |
| **Bemaßung** | Im Schritt „Fahrzeug“ zeichnen sich Maßlinien wie in einer technischen Zeichnung an den Wagen: Länge, Höhe, Radstand, Laderaumlänge. Die Zahlen zählen beim Wechsel hoch oder runter. |
| **Türen** | Beim Übergang zu „Aufbau“ gehen Hecktüren (90°) und Schiebetür auf (erst raus, dann nach hinten), die Kamera schaut kurz hinein. Klick auf eine Tür öffnet oder schließt sie jederzeit. |
| **Aufsägen** | Danach schneidet eine Schnittebene die Beifahrerwand und das Dach weg, von vorn nach hinten wandernd. Die Schnittkante leuchtet in Markengelb `#FDE58B`, wie frisch gesägtes Holz im Modellbau. Dann wächst der Ausbau hinein. |
| **Lackfarbe** | Kleine Farbwahl am Rand der Bühne: Arktikweiß, Grau, Blau, Dunkelgrün, Sand. Nur das Material `lack` wird umgefärbt, weich überblendet. |
| **Studio** | Licht aus Lichtflächen (`<Environment>` mit `<Lightformer>`), weiche Kontaktschatten, ganz leichte Bodenspiegelung. Licht und Stimmung folgen der Reise wie bisher (Winter kühl, Sommer warm). |

- Alle Bewegungen weich und kurz (0,6 bis 1,2 Sekunden), nie gleichzeitig mehr als zwei große Bewegungen.
- `prefers-reduced-motion`: kein Auftritt, keine Kamerafahrten, Wechsel ohne Animation.
- „Aufbau abspielen“ im Ergebnis beginnt künftig mit dem Auftritt und den Türen, dann geht es weiter wie bisher.

## 4. Qualität

- Unter 60.000 Dreiecken pro Szene, flüssig am Laptop, ordentlich am Handy. Wird nur gerendert, solange die Bühne
  im Bild ist.
- **Mit Augen prüfen:** Mit Playwright im Browser der Cloud-Umgebung Bilder der wichtigsten Zustände aufnehmen
  (Auftritt, Kompakt, Extralang, Superhochdach, Türen offen, aufgesägt mit Ausbau, Ergebnis). Selbst ansehen, mit den
  Werkstatt-Vorschauen vergleichen, korrigieren.
- Zum Schluss ein kurzes Video der Show mit Playwright (`recordVideo`) nach `docs/s1-vorschau/show.webm` und die
  Bilder als `docs/s1-vorschau/*.png`. Software-Rendering ist langsam, das ist für die Aufnahme egal.
- `npm run lint`, `npm run build`, `npm run energie:vergleich` grün, Commit, Push, Eintrag in `werkstatt/UEBERGABE.md`.
- Offene Wünsche an die Werkstatt (z. B. fehlende Knoten, bessere Drehpunkte) gehören in die Übergabe, nicht selbst
  in `werkstatt/` oder `public/modelle/` ändern.
