#!/usr/bin/env node
/**
 * Werkbank-Starter: startet Blender ohne Oberfläche mit einem Skript aus werkstatt/scripts/.
 *
 *   node werkstatt/scripts/bauen.mjs sprinter [optionen]   → werkstatt/scripts/sprinter.py
 *   node werkstatt/scripts/bauen.mjs alles                 → alle Modelle, Vorschauen und Kontaktbögen
 *
 * Blender-Pfad: BLENDER_PFAD aus werkstatt/.env.local, sonst der Standardpfad unter /Applications.
 * Nach dem Lauf werden alle frisch geschriebenen GLB-Dateien mit gltf-transform komprimiert
 * (meshopt, keine Texturkompression); Größe und Dreiecke kommen ins Protokoll.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync, renameSync, unlinkSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HIER = dirname(fileURLToPath(import.meta.url));
const WERKSTATT = resolve(HIER, "..");
const REPO = resolve(WERKSTATT, "..");
const STANDARD = "/Applications/Blender.app/Contents/MacOS/Blender";
const REIHENFOLGE = ["sprinter", "gegenprobe"]; // „alles“ – W2 ergänzt hier die Bibliothek

function blenderPfad() {
  const env = join(WERKSTATT, ".env.local");
  if (existsSync(env)) {
    for (const zeile of readFileSync(env, "utf8").split("\n")) {
      const m = zeile.match(/^\s*BLENDER_PFAD\s*=\s*"?([^"]+?)"?\s*$/);
      if (m) return m[1];
    }
  }
  return STANDARD;
}

function lauf(skript, optionen) {
  const py = join(HIER, `${skript}.py`);
  if (!existsSync(py)) { console.error(`Skript fehlt: ${py}`); process.exit(1); }
  const protokoll = join(WERKSTATT, "build", `${skript}.glb-liste.json`);
  mkdirSync(dirname(protokoll), { recursive: true });
  if (existsSync(protokoll)) unlinkSync(protokoll);
  const args = ["-b", "--factory-startup", "-noaudio", "--python-exit-code", "1", "-P", py, "--", "--repo", REPO, "--glb-liste", protokoll, ...optionen];
  console.log(`▶ Blender: ${skript}.py ${optionen.join(" ")}`);
  const t0 = Date.now();
  const r = spawnSync(blenderPfad(), args, { stdio: "inherit" });
  if (r.status !== 0) { console.error(`✖ Blender endete mit Status ${r.status}`); process.exit(r.status ?? 1); }
  console.log(`✔ ${skript}.py in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  if (existsSync(protokoll)) komprimieren(JSON.parse(readFileSync(protokoll, "utf8")));
}

/** Komprimiert jede GLB in-place und schreibt Größe + Dreiecke ins Protokoll. */
function komprimieren(liste) {
  const zeilen = [];
  for (const { datei, dreiecke } of liste) {
    const roh = `${datei}.roh.glb`;
    renameSync(datei, roh);
    const r = spawnSync("npx", ["--yes", "@gltf-transform/cli", "optimize", roh, datei,
      "--compress", "meshopt", "--texture-compress", "false",
      // Knoten nicht zusammenlegen, Namen und Ursprünge bleiben erhalten (Vertrag)
      "--join", "false", "--flatten", "false", "--instance", "false", "--palette", "false", "--simplify", "false"],
      { stdio: ["ignore", "ignore", "inherit"] });
    if (r.status !== 0) { renameSync(roh, datei); console.error(`✖ gltf-transform: ${datei}`); process.exit(1); }
    const vorher = statSync(roh).size, nachher = statSync(datei).size;
    unlinkSync(roh);
    const zeile = `${datei.replace(REPO + "/", "")}: ${(nachher / 1024).toFixed(1)} KB (roh ${(vorher / 1024).toFixed(1)} KB), ${dreiecke} Dreiecke`;
    console.log(`  ▪ ${zeile}`);
    zeilen.push({ datei: datei.replace(REPO + "/", ""), kb: +(nachher / 1024).toFixed(1), dreiecke });
  }
  writeFileSync(join(WERKSTATT, "build", "letzte-glb.json"), JSON.stringify(zeilen, null, 2));
}

const [skript, ...optionen] = process.argv.slice(2);
if (!skript) { console.log("Aufruf: node werkstatt/scripts/bauen.mjs <skript|alles> [optionen]"); process.exit(1); }
if (skript === "alles") for (const s of REIHENFOLGE) lauf(s, optionen);
else lauf(skript, optionen);
