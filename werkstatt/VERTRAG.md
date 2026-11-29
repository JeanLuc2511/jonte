# Vertrag Werkstatt ↔ Web

Was die Werkstatt liefert und worauf sich die Website verlässt. Änderungen nur über `werkstatt/UEBERGABE.md`,
nie still. Version: 1 (29.11.2026).

## Koordinaten und Einheiten

- Meter. Ursprung: **Oberkante Laderaumboden, an der Trennwand zum Fahrerhaus, Innenseite Fahrerwand.**
- Website und glTF: **+X nach hinten** (zur Hecktür), **+Y nach oben**, **+Z zur Beifahrerseite** (Linkslenker).
  Das Fahrerhaus liegt bei negativem X. Die Fahrbahn liegt bei `y = -bodenhoehe`.
- In Blender (Z oben) heißt das: +X nach hinten, +Z nach oben, **Beifahrerseite bei negativem Y**.
  Export mit „+Y Up“ (Standard des glTF-Exporters), dann stimmt es in der Website.

## Dateien

| Datei | Inhalt |
| --- | --- |
| `werkstatt/masse/sprinter.json` | alle Maße und echten Kombinationen des Sprinters (Schema unten). Die Website liest diese Datei direkt |
| `public/modelle/sprinter/karosserie.glb` | alle Karosserie-Teile als benannte Knoten oberster Ebene |
| `public/modelle/sprinter/aufbau.json` | je Kombination: welche Teile wo stehen, Räder, Kennmaße |
| `werkstatt/masse/objekte.json` | Nennmaße und Größenregel jedes Objekts der Bibliothek |
| `public/modelle/objekte/<id>.glb` | ein Objekt der Bibliothek je Datei |
| `werkstatt/vorschau/*.png` | Vorschaubilder und Kontaktbögen (klein, höchstens 1600 px breit) |

Alle GLB-Dateien komprimiert mit `npx @gltf-transform/cli optimize <ein> <aus> --compress meshopt --texture-compress false`.
Keine Bildtexturen. Farbe kommt aus Materialien, Details aus Geometrie.

## `sprinter.json`

Jeder Messwert ist ein Objekt `{ "m": 1.234, "quelle": "<id aus quellen>", "geprueft": true }`.
`geprueft: true` nur, wenn der Wert so in einer Hersteller-Unterlage steht.

```json
{
  "version": 1,
  "modell": "Mercedes-Benz Sprinter Kastenwagen (W907)",
  "quellen": { "<id>": "Titel, Herausgeber, Stand" },
  "allgemein": { "breiteAussen": {}, "laderaumBreite": {}, "breiteZwischenRadkaesten": {},
                 "fahrerhausLaenge": {}, "hecktuerBreite": {}, "hecktuerHoehe": {} },
  "laengen":  [ { "id": "kompakt|standard|lang|extralang", "name": "", "radstand": {}, "laengeAussen": {},
                  "ueberhangHinten": {}, "laderaumLaenge": {}, "schiebetuerBreite": {}, "schiebetuerX": {} } ],
  "daecher":  [ { "id": "normal|hoch|superhoch", "name": "", "laderaumHoehe": {}, "schiebetuerHoehe": {} } ],
  "antriebe": [ { "id": "front|heck|allrad", "name": "", "bodenhoehe": {} } ],
  "bereifung":[ { "id": "einzel|zwilling", "name": "", "raddurchmesser": {} } ],
  "kombinationen": [ { "laenge": "standard", "dach": "hoch", "antrieb": "heck", "bereifung": "einzel",
                       "gesamthoehe": {}, "hinweis": "" } ]
}
```

Weitere Felder sind erlaubt. Fehlende Werte: Schätzung mit `"quelle": "schaetzung", "geprueft": false`.

## `karosserie.glb`

Knoten oberster Ebene, jeweils mit eigenem Ursprung an der vorderen unteren Fahrerseiten-Ecke des Teils
(Ausnahme: Räder, Ursprung in der Radmitte):

| Knoten | Teil | Hinweis |
| --- | --- | --- |
| `front` | Fahrerhaus mit Haube, Kühlermaske (stilisiert), Scheinwerfern, Stoßfänger, Scheiben, Türen, Spiegeln, Sitzen | endet bei x = 0 |
| `uebergang_hoch`, `uebergang_superhoch` | Stufe vom Fahrerhausdach zum höheren Dach | beim Normaldach entfällt sie |
| `feld_<dach>` | Wandfeld: Seitenwände, Sicken, Dach, Boden, Innenblech mit Spriegel | Nennlänge 1,00 m. Muss bei Streckung in X zwischen 0,80 und 1,25 gut aussehen |
| `achse_<dach>` | Wandabschnitt über der Hinterachse mit Radlauf, Radhaus außen und innen | feste Länge, Radmitte bei x = Länge / 2 |
| `schiebetuer_<dach>` | Schiebetür Beifahrerseite | wird von der Website zum Öffnen verschoben |
| `heck_<dach>` | Hecktüren, senkrechte Rückleuchten, Stoßfänger | beginnt bei der Laderaumlänge |
| `rad`, `rad_zwilling` | ein Rad bzw. ein Zwillingsrad, Achse entlang Z | rollt um Z |

- Materialnamen (die Website darf sie umfärben): `lack`, `lack_dunkel`, `kunststoff`, `glas`, `gummi`, `felge`,
  `licht_vorn`, `licht_hinten`, `innenblech`, `boden`, `polster`.
- Höchstens 25.000 Dreiecke für die längste Kombination mit Superhochdach und Zwillingsrädern.

## `aufbau.json`

Die Werkstatt rechnet in Python aus, wo jedes Teil je Kombination steht. Die Website setzt nur und animiert dazwischen.

```json
{
  "version": 1,
  "kombinationen": {
    "standard-hoch-heck-einzel": {
      "teile": [ { "knoten": "front", "x": -1.62, "y": 0, "sx": 1 },
                 { "knoten": "feld_hoch", "x": 0, "y": 0, "sx": 1.04 } ],
      "raeder": [ { "knoten": "rad", "x": -0.9, "y": -0.05, "z": -0.12 } ],
      "masse": { "L": 0, "B": 0, "H": 0, "bodenhoehe": 0, "achseV": 0, "achseH": 0, "radR": 0 }
    }
  }
}
```

Der Schlüssel ist `<laenge>-<dach>-<antrieb>-<bereifung>`. `masse` liefert die Kennzahlen, mit denen die Website
Möbel, Technik und Kabel platziert (gleiche Bedeutung wie `Masse` in `lib/energie/geometrie.ts`).

## Objekte der Bibliothek

- Ursprung: Mitte der Grundfläche, steht auf y = 0. **Bedienseite zeigt nach +Z.**
- Echte Nennmaße eines typischen Geräts, eingetragen in `objekte.json`:
  `{ "id": "batterie", "name": "", "nenn": { "b": 0, "h": 0, "t": 0 }, "regel": "fest|nach_ah|nach_liter|nach_watt|nach_wp", "bezug": 200, "achse": "x|y|z|alle" }`.
  Beispiel: Batterie mit `bezug` 200 Ah. Bei 100 Ah skaliert die Website auf der genannten Achse entsprechend.
- **Benannte bewegliche Teile** (Kinderknoten, Ursprung am Drehpunkt): `deckel`, `tuer`, `schublade_1…n`, `haube`,
  `rotor`, `matratze`, `kissen`, `bildschirm`. Leuchtende Flächen bekommen das Material `led`.
  Wo Dampf oder Luft austritt, ein leerer Knoten `austritt`.
- Höchstens 1.200 Dreiecke je Objekt. Materialnamen frei, aber kurz und deutsch.
