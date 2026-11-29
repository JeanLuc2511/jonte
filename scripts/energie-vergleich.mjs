/**
 * Vergleicht den Rechenkern aus Sebs Prototyp (docs/prototyp/energieplaner.html, Objekt CC)
 * mit dem TypeScript-Port in lib/energie/. Aufruf: npm run energie:vergleich
 *
 * Erlaubte Abweichungen: nur die dokumentierten Erweiterungen des neuen Kerns
 *  - Kabelstrecken tragen zusätzlich `von` und `nach`
 *  - zusätzliche Fahrzeuge am Ende von VEHICLES (die Fahrzeuge des Prototyps müssen unverändert vorne stehen)
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);
const wurzel = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

/* ---- alter Kern: erstes <script> mit „const CC={}" aus dem Prototyp ---- */
const html = fs.readFileSync(path.join(wurzel, "docs/prototyp/energieplaner.html"), "utf8");
const skript = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((s) => s.includes("const CC={}"));
if (!skript) throw new Error("Rechenkern im Prototyp nicht gefunden");
const ALT = new Function(`${skript}\nreturn CC;`)();

/* ---- neuer Kern: TypeScript nach CommonJS übersetzen ---- */
const ziel = path.join(wurzel, "node_modules/.cache/energie-vergleich");
fs.mkdirSync(ziel, { recursive: true });
for (const datei of ["daten", "kern"]) {
  const quelle = fs.readFileSync(path.join(wurzel, "lib/energie", datei + ".ts"), "utf8");
  const js = ts.transpileModule(quelle, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  fs.writeFileSync(path.join(ziel, datei + ".cjs"), js.replace(/require\("\.\/daten"\)/g, 'require("./daten.cjs")'));
}
const NEU = { ...require(path.join(ziel, "daten.cjs")), ...require(path.join(ziel, "kern.cjs")) };

/* ---- Vergleich ---- */
const ZUSATZ = new Set(["von", "nach"]);
const norm = (v, neu) => {
  if (typeof v === "number") return Number.isFinite(v) ? Math.round(v * 1e9) / 1e9 : String(v);
  if (Array.isArray(v)) return v.map((x) => norm(x, neu));
  if (v && typeof v === "object") {
    const o = {};
    for (const k of Object.keys(v).sort()) {
      if (v[k] === undefined || typeof v[k] === "function") continue;
      if (neu && ZUSATZ.has(k)) continue;
      o[k] = norm(v[k], neu);
    }
    return o;
  }
  return v;
};
let fehler = 0, geprueft = 0;
function gleich(name, alt, neu) {
  geprueft++;
  const a = JSON.stringify(norm(alt, false)), b = JSON.stringify(norm(neu, true));
  if (a === b) return;
  fehler++;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  console.error(`✗ ${name}\n   alt: …${a.slice(Math.max(0, i - 60), i + 80)}\n   neu: …${b.slice(Math.max(0, i - 60), i + 80)}`);
}

/* Datentabellen */
gleich("VEHICLES (Prototyp-Fahrzeuge)", ALT.VEHICLES, NEU.VEHICLES.slice(0, ALT.VEHICLES.length));
for (const k of ["ROOFS", "ROOFUSE", "YEARS", "PEOPLE", "LAYOUTS", "TRIPS", "HEAT", "COOK", "WATER", "DEVICES", "TIERS", "SAFE", "WBASE", "SHOWER", "CONFIG"]) gleich(k, ALT[k], NEU[k]);

/* Beispielkonfigurationen: alle Reisetypen, 12 und 24 V, mit und ohne Bestand */
const basis = { roof: "h2", roofUse: "teil", year: "neu", dog: false, techPos: "auto", days: null, drive: "ja", existing: {}, devices: { kuehl: 1, licht: 1, pumpe: 1, usb: 1 }, over: {}, assume: {}, ext: false, extL: "20" };
const FAELLE = [
  ["1 Wochenende, Transit L2, 12 V, Neuausbau", { vehicle: "transit", variant: "l2", people: "paar", layout: "m1", trip: "wochenende", days: 2, heat: "diesel", cook: "gas", water: "kein" }],
  ["2 Urlaub, Sprinter L3, Familie, 12 V, Diesel-Warmwasser", { vehicle: "sprinter", variant: "l3", roof: "h3", people: "familie", layout: "g3", trip: "urlaub", days: 3, heat: "diesel", cook: "gas", water: "diesel", devices: { kuehl: 1, licht: 1, pumpe: 1, usb: 1, laptop: 1, tv: 1, luefter: 1 } }],
  ["3 Langzeit, Ducato L4, 24 V (Induktion), externe Module", { vehicle: "ducato", variant: "l4", roof: "h3", people: "paar", layout: "g1", trip: "langzeit", days: 3, heat: "diesel", cook: "induktion", water: "boiler", ext: true, extL: "30", shower: "loop", devices: { kuehl: 1, licht: 1, pumpe: 1, usb: 1, laptop: 1, starlink: 1, kaffee: 1 } }],
  ["4 Winter, VW Bus kurz, Aufstelldach, 12 V, steht viel", { vehicle: "vwbus", variant: "kr", roof: "aufstell", roofUse: "frei", year: "alt", people: "solo", layout: "b2", trip: "winter", days: 2, drive: "nein", heat: "gas", cook: "gas", water: "gas" }],
  ["5 Wochenende, Transit L3, 12 V, mit Bestand (reicht teils)", { vehicle: "transit", variant: "l3", roof: "h3", people: "paar", layout: "g2", trip: "wochenende", days: 2, heat: "diesel", cook: "gas", water: "kein", existing: { bat: true, batType: "lfp", batAh: "200", batU: "12", sol: true, solWp: "100", mppt: true, mpptA: "10", boost: true, boostA: "20", shunt: true, switch: true, fuse: true, fuseA: "100", dist: true, lader: true, laderA: "10" } }],
  ["6 Winter, Sprinter L4, 24 V, mit Bestand (AGM, zu klein)", { vehicle: "sprinter", variant: "l4", roof: "super", roofUse: "voll", people: "familie", layout: "g6", trip: "winter", days: 4, heat: "elektro", cook: "induktion", water: "boiler", dog: true, existing: { bat: true, batType: "agm", batAh: "100", batU: "12", inv: true, invW: "1000", conv: true, convA: "10", boost: true }, devices: { kuehl: 1, licht: 1, pumpe: 1, usb: 1, luefter: 1, kocher: 1, foehn: 1, ebike: 1 } }],
  ["7 Urlaub, kleiner Kastenwagen lang, eigene Annahmen und Platzierung", { vehicle: "klein", variant: "lr", roof: "hoch", people: "paar", layout: "b3", trip: "urlaub", days: 5, heat: "diesel", cook: "dieselkocher", water: "diesel", assume: { yield: 2.8, driveH: 0.5, usable: 80 }, over: { kuehl: { w: 60, h: 10 } }, wTank: 60, techX: 0.3, posX: { heat: 0.2, kuehl: 0.85, pumpe: 0.8, water: 0.4 }, place: { sel: "strom", lf: 80, lg: 80, items: { strom: { x: 0.3, y: 0.8, h: "oben" }, frisch: { x: 0.8, y: 0.3, h: "unter" }, grau: { x: 0.9, y: 0.3, h: "unten" }, boiler: { x: 0.4, y: 0.3, h: "unten" }, heizung: { x: 0.2, y: 0.6, h: "unten" }, kuehl: { x: 0.85, y: 0.2, h: "unten" } } } }],
  ["8 Langzeit, anderes Fahrzeug groß, 24 V über große Batterie, Technik vorne", { vehicle: "anderes", variant: "g", roof: "h1", people: "familie", layout: "g3", trip: "langzeit", days: 7, techPos: "vorne", heat: "diesel", cook: "gas", water: "diesel", batAhX: 300, boostA: 50, devices: { kuehl: 1, licht: 1, pumpe: 1, usb: 1, laptop: 1, starlink: 1, tv: 1, luefter: 1, ebike: 1 } }],
];
const spannungen = new Set(), reisen = new Set();
for (const [name, teil] of FAELLE) {
  const st = { ...basis, ...teil };
  const kopie = () => JSON.parse(JSON.stringify(st));
  const ra = ALT.compute(kopie()), rn = NEU.compute(kopie());
  spannungen.add(rn.U); reisen.add(st.trip);
  gleich(`${name} · compute`, ra, rn);
  gleich(`${name} · waterModel`, ALT.waterModel(ra, kopie()), NEU.waterModel(rn, kopie()));
  for (const tier of ["g", "m", "p"]) gleich(`${name} · plan ${tier}`, ALT.plan(kopie(), tier, {}), NEU.plan(kopie(), tier, {}));
  const mn = ALT.minTotal(kopie(), "m"), voll = ALT.plan(kopie(), "m", {}).total;
  gleich(`${name} · minTotal`, mn, NEU.minTotal(kopie(), "m"));
  const budget = Math.round((mn.total + voll) / 2);
  gleich(`${name} · fit Budget ${budget}`, ALT.fit(kopie(), "m", budget, []), NEU.fit(kopie(), "m", budget, []));
  gleich(`${name} · fit alles (Katalog)`, ALT.fit(kopie(), "m", -1, []), NEU.fit(kopie(), "m", -1, []));
  console.log(`✓ ${name}: ${rn.U} V, ${rn.dailyWh} Wh/Tag, ${rn.batAh} Ah, ${rn.wp} Wp, ${rn.cables.length} Strecken, ca. ${voll} €`);
  for (const k of rn.cables) if (!k.von || !k.nach) { fehler++; console.error(`✗ ${name}: Strecke „${k.n}" ohne von/nach`); }
}
if (spannungen.size < 2 || reisen.size < 4) { fehler++; console.error("✗ Abdeckung: nicht alle Reisetypen oder Spannungen dabei"); }

/* Mercedes Sprinter: neu im Kern, im Prototyp nicht vorhanden. Deshalb kein Vergleich, sondern Plausibilität. */
const aufbau = JSON.parse(fs.readFileSync(path.join(wurzel, "public/modelle/sprinter/aufbau.json"), "utf8"));
const mb = NEU.VEHICLES.find((v) => v.id === "mb-sprinter");
const pruefe = (ok, text) => { geprueft++; if (!ok) { fehler++; console.error(`✗ Sprinter: ${text}`); } };
pruefe(!!mb, "mb-sprinter fehlt in VEHICLES");
for (const [key, k] of Object.entries(aufbau.kombinationen)) {
  const [laenge, , antrieb] = key.split("-"), vr = mb?.variants.find((v) => v.id === `${laenge}-${antrieb === "front" ? "front" : "heck"}`);
  pruefe(vr && Math.abs(vr.lint - k.masse.L) < 1e-9, `${key}: lint ${vr?.lint} ist nicht masse.L ${k.masse.L}`);
  pruefe(vr && vr.cls === (k.masse.L < 3.9 ? "mittel" : "gross"), `${key}: Größenklasse ${vr?.cls} passt nicht zur Laderaumlänge`);
}
const SPRINTER = [
  ["S1 Sprinter Kompakt Normaldach Front, Wochenende", { variant: "kompakt-front", roof: "h1", kombi: "kompakt-normal-front-einzel", people: "paar", layout: "m1", trip: "wochenende", days: 2, heat: "diesel", cook: "gas", water: "kein" }, 12],
  ["S2 Sprinter Standard Hochdach Heck, Urlaub mit Bestand", { variant: "standard-heck", roof: "h2", kombi: "standard-hoch-heck-einzel", people: "paar", layout: "m2", trip: "urlaub", days: 3, heat: "diesel", cook: "gas", water: "diesel", existing: { bat: true, batAh: "100", batU: "12", sol: true, solWp: "200" } }, 12],
  ["S3 Sprinter Extralang Superhochdach Zwilling, Langzeit mit Induktion", { variant: "extralang-heck", roof: "super", kombi: "extralang-superhoch-heck-zwilling", people: "familie", layout: "g3", trip: "langzeit", days: 4, heat: "diesel", cook: "induktion", water: "boiler", devices: { kuehl: 1, licht: 1, pumpe: 1, usb: 1, laptop: 1, luefter: 1 } }, 24],
];
for (const [name, teil, spannung] of SPRINTER) {
  const st = { ...basis, vehicle: "mb-sprinter", ...teil };
  let r = null, pl = null;
  try { r = NEU.compute(JSON.parse(JSON.stringify(st))); pl = NEU.plan(JSON.parse(JSON.stringify(st)), "m", {}); } catch (e) { pruefe(false, `${name}: ${e.message}`); continue; }
  const masse = aufbau.kombinationen[st.kombi].masse;
  pruefe(r.lint === masse.L, `${name}: lint ${r.lint} statt ${masse.L}`);
  pruefe(r.U === spannung, `${name}: ${r.U} V statt ${spannung} V`);
  pruefe(r.dailyWh > 300 && r.dailyWh < 6000, `${name}: Verbrauch ${r.dailyWh} Wh unplausibel`);
  pruefe(r.batAh >= 100 && r.mods >= 1 && r.mods <= r.modMax, `${name}: Batterie ${r.batAh} Ah, ${r.mods} von ${r.modMax} Modulen`);
  pruefe(r.cables.every((k) => k.von && k.nach && k.L >= 1 && k.L < 40), `${name}: Kabelstrecke ohne von/nach oder mit unplausibler Länge`);
  pruefe(r.cables.filter((k) => !k.A).length <= 1, `${name}: mehrere Strecken ohne Querschnitt`);
  pruefe(pl.total > 1000 && pl.total < 20000, `${name}: Gesamtpreis ${pl.total} € unplausibel`);
  console.log(`✓ ${name}: ${r.U} V, ${r.dailyWh} Wh/Tag, ${r.batAh} Ah, ${r.wp} Wp, ${r.cables.length} Strecken, ca. ${pl.total} €`);
}

console.log(`\n${geprueft} Prüfungen, ${fehler} Abweichungen.`);
if (fehler) { console.error("Der neue Kern weicht vom Prototyp ab."); process.exit(1); }
console.log("Alter und neuer Kern liefern dieselben Ergebnisse.");
