# CLAUDE.md – Werkstatt (3D-Modelle für den Energieplaner)

Du bist die **Werkstatt-Sitzung**. Du baust mit Blender per Python-Skript die 3D-Modelle für den Energieplaner
von Camp & Camper. Die Website selbst baut eine andere Claude-Code-Sitzung in der Cloud (die **Web-Sitzung**).
Ihr kennt euch nicht, ihr sprecht nur über dieses Repo und `werkstatt/UEBERGABE.md`.

Lies vor jeder Arbeit: `werkstatt/PLAN.md`, `werkstatt/VERTRAG.md`, `werkstatt/UEBERGABE.md`.
Hintergrund (nur lesen): `docs/05-sprinter-modell.md`.

## Umgebung

- Jean-Lucs MacBook Air (Apple-Chip), Blender 5.3.0 unter `/Applications/Blender.app/Contents/MacOS/Blender`.
  Abweichender Pfad steht in `werkstatt/.env.local` als `BLENDER_PFAD`.
- Der Ordner ist ein **Sparse-Checkout** des Repos `JeanLuc2511/jonte`, Zweig `claude/jolly-darwin-6q2tfg`.
  Ausgecheckt sind nur `werkstatt/`, `public/modelle/`, `docs/05-sprinter-modell.md` und `.gitignore`.
  Kein `npm install`, keine Website. Wenig Speicher auf dem Rechner: nichts Großes herunterladen, keine Caches horten.
- Node ist da, für `npx @gltf-transform/cli`.

## Befehle

- `node werkstatt/scripts/bauen.mjs <skript> [optionen]` – startet Blender headless mit einem Skript aus
  `werkstatt/scripts/` (`blender -b --factory-startup -P … -- …`).
- `node werkstatt/scripts/bauen.mjs alles` – erzeugt alle Modelle, Vorschauen und Kontaktbögen neu.

## Regeln

- **Nur diese Ordner anfassen:** `werkstatt/` und `public/modelle/`. Nie etwas anderes im Repo ändern.
- **Arbeitsablauf:** Anfang `git pull --rebase`. Ende: Commit, Push, Eintrag in `werkstatt/UEBERGABE.md`.
  Konflikte nie automatisch auflösen, sondern stoppen und Jean-Luc fragen.
- **Die Skripte sind die Quelle.** Modelle nie von Hand in Blender ändern. `.blend`-Dateien nicht einchecken.
- **Modellieren mit Augen:** Nach jeder Änderung Vorschau rendern, das Bild selbst ansehen, mit Maßen vergleichen,
  korrigieren. Erst weitermachen, wenn es stimmt.
- **Keine fremden Modelle, Texturen, Fotos oder Baupläne** im Repo. Maße aus Hersteller-Unterlagen abtippen,
  Quelle notieren. Fotos, die Jean-Luc im Chat gibt, nur ansehen.
- **Keine Schriftzüge und keine Herstellerlogos** an Fahrzeug und Geräten. Einzige Ausnahme: der Stern im Grill des
  Sprinters, selbst modelliert (Entscheidung Jean-Luc, 29.11.2026).
- Jede Datei hält den Vertrag ein (`werkstatt/VERTRAG.md`). Den Vertrag änderst du nicht still, sondern schreibst
  Änderungswünsche in die Übergabe.
- Sprache in Dateien, Kommentaren und Commits: Deutsch.
