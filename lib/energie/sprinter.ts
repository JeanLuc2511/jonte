/**
 * Mercedes Sprinter (W907) im Planer: Auswahl aus Länge, Dach, Antrieb und Hinterachse.
 * Alle Zahlen kommen aus den Dateien der Werkstatt – hier wird nichts abgetippt:
 *  - `werkstatt/masse/sprinter.json`: Maße mit Quelle und `geprueft`, echte Kombinationen
 *  - `public/modelle/sprinter/aufbau.json`: Lage der Karosserie-Teile und Kennmaße je Kombination
 */
import aufbauDatei from "@/public/modelle/sprinter/aufbau.json";
import masseDatei from "@/werkstatt/masse/sprinter.json";
import type { Masse } from "./geometrie";

export const SPRINTER_ID = "mb-sprinter";
export const SPRINTER_GLB = "/modelle/sprinter/karosserie.glb";
export const STANDARD_KOMBI = "standard-hoch-heck-einzel";

export interface Mass { m: number; quelle: string; geprueft: boolean }
export type Feld = "laenge" | "dach" | "antrieb" | "bereifung";
export type Wahl = Record<Feld, string>;
export interface AufbauTeil { knoten: string; x: number; y: number; sx: number }
export interface AufbauRad { knoten: string; x: number; y: number; z: number }
export interface Kombination { teile: AufbauTeil[]; raeder: AufbauRad[]; masse: Record<string, number>; dreiecke?: number }

const KOMBIS = aufbauDatei.kombinationen as unknown as Record<string, Kombination>;
export const BEWEGUNG = aufbauDatei.bewegung;
export const KOMBI_SCHLUESSEL = Object.keys(KOMBIS);
export const kombination = (key: string): Kombination => KOMBIS[key] ?? KOMBIS[STANDARD_KOMBI];
export const gibtEs = (key: string | null | undefined): key is string => !!key && key in KOMBIS;

export const REIHE: Feld[] = ["laenge", "dach", "antrieb", "bereifung"];
export const FELDER: { id: Feld; name: string; werte: { id: string; n: string }[] }[] = [
  { id: "laenge", name: "Länge", werte: masseDatei.laengen.map((l) => ({ id: l.id, n: `${l.name} (${l.laengeAussen.m.toLocaleString("de-DE", { maximumFractionDigits: 2 })} m)` })) },
  { id: "dach", name: "Dach", werte: masseDatei.daecher.map((d) => ({ id: d.id, n: d.name })) },
  { id: "antrieb", name: "Antrieb", werte: masseDatei.antriebe.map((a) => ({ id: a.id, n: a.name })) },
  { id: "bereifung", name: "Hinterachse", werte: masseDatei.bereifung.map((b) => ({ id: b.id, n: b.name })) },
];
const NAME: Record<Feld, Record<string, string>> = {
  laenge: Object.fromEntries(masseDatei.laengen.map((l) => [l.id, l.name])),
  dach: Object.fromEntries(masseDatei.daecher.map((d) => [d.id, d.name])),
  antrieb: Object.fromEntries(masseDatei.antriebe.map((a) => [a.id, a.name])),
  bereifung: Object.fromEntries(masseDatei.bereifung.map((b) => [b.id, b.name])),
};
export const wahlName = (feld: Feld, id: string) => NAME[feld][id] ?? id;

export function wahlVon(key: string): Wahl {
  const [laenge, dach, antrieb, bereifung] = (gibtEs(key) ? key : STANDARD_KOMBI).split("-");
  return { laenge, dach, antrieb, bereifung };
}
export const schluessel = (w: Wahl) => `${w.laenge}-${w.dach}-${w.antrieb}-${w.bereifung}`;
const ALLE: Wahl[] = KOMBI_SCHLUESSEL.map(wahlVon);

/** Gibt es diese Ausprägung zusammen mit den drei anderen gerade gewählten? */
export const waehlbar = (aktuell: Wahl, feld: Feld, wert: string) => gibtEs(schluessel({ ...aktuell, [feld]: wert }));

/** Kurzer Grund, warum es eine Ausprägung mit der aktuellen Wahl nicht gibt („… gibt’s nur lang mit Heckantrieb“). */
export function grund(feld: Feld, wert: string): string {
  const mit = ALLE.filter((w) => w[feld] === wert), teile: string[] = [];
  for (const f of REIHE) {
    if (f === feld) continue;
    const alle = FELDER.find((x) => x.id === f)!.werte.map((x) => x.id), erlaubt = alle.filter((id) => mit.some((w) => w[f] === id));
    if (erlaubt.length === alle.length) continue;
    const namen = erlaubt.map((id) => (f === "laenge" ? wahlName(f, id).toLowerCase() : wahlName(f, id)));
    teile.push((f === "laenge" ? "" : "mit ") + namen.join(" oder "));
  }
  return teile.length ? `${wahlName(feld, wert)} gibt’s nur ${teile.join(" ")}.` : `${wahlName(feld, wert)} gibt’s in dieser Zusammenstellung nicht.`;
}

/** Nächste echte Kombination mit dieser Ausprägung: möglichst viel von der aktuellen Wahl bleibt. */
export function naechste(aktuell: Wahl, feld: Feld, wert: string): string {
  const gewicht: Record<Feld, number> = { laenge: 8, dach: 4, antrieb: 2, bereifung: 1 };
  const beste = ALLE.filter((w) => w[feld] === wert)
    .map((w) => ({ w, punkte: REIHE.reduce((s, f) => s + (w[f] === aktuell[f] ? gewicht[f] : 0), 0) }))
    .sort((a, b) => b.punkte - a.punkte)[0];
  return beste ? schluessel(beste.w) : schluessel(aktuell);
}

/** Variante und Dach für den Rechenkern (siehe VEHICLES und ROOFS in daten.ts). */
export const kernVariante = (key: string) => { const w = wahlVon(key); return `${w.laenge}-${w.antrieb === "front" ? "front" : "heck"}`; };
const KERN_DACH: Record<string, string> = { normal: "h1", hoch: "h2", superhoch: "super" };
export const kernDach = (key: string) => KERN_DACH[wahlVon(key).dach];

/** Kombination passend zur Außenlänge (Einstieg aus „Meine Garage“). */
export function kombiAusLaenge(laengeM?: number): string {
  if (!laengeM || !isFinite(laengeM)) return STANDARD_KOMBI;
  const l = [...masseDatei.laengen].sort((a, b) => Math.abs(a.laengeAussen.m - laengeM) - Math.abs(b.laengeAussen.m - laengeM))[0];
  return naechste(wahlVon(STANDARD_KOMBI), "laenge", l.id);
}

/** Maße fürs 3D-Modell – direkt die Zahlen aus `aufbau.json → masse`. */
export function masseSprinter(key: string): Masse {
  const k = gibtEs(key) ? key : STANDARD_KOMBI, m = kombination(k).masse;
  return {
    familie: SPRINTER_ID, front: "sprinter", L: m.L, B: m.B, H: m.H, wand: m.wand, dach: m.dach, heck: m.heck, boden: m.boden,
    vorn: m.vorn, kabH: m.kabH, achseH: m.achseH, achseV: m.achseV, radR: m.radR, rkX: m.rkX, rkL: m.rkL, rkH: m.rkH, rkB: m.rkB,
    tuerX: m.tuerX, tuerB: m.tuerB, aufstell: false, ausTabelle: true, kombi: k,
  };
}

/** Kennmaße der Kombination für die Anzeige: echte Tabellenwerte mit Prüf-Flag. */
export function kennmasse(key: string): { id: "laenge" | "hoehe" | "radstand" | "laderaum"; name: string; m: number; geprueft: boolean }[] {
  const w = wahlVon(key), l = masseDatei.laengen.find((x) => x.id === w.laenge)!;
  const vorn = w.antrieb === "front" && "front" in l ? (l as { front?: { radstand: Mass; laderaumLaenge: Mass } }).front : undefined;
  const hoehe = masseDatei.kombinationen.find((k) => k.laenge === w.laenge && k.dach === w.dach && k.antrieb === w.antrieb && k.bereifung === w.bereifung)?.gesamthoehe as Mass | undefined;
  const radstand = (vorn?.radstand ?? l.radstand) as Mass, laderaum = (vorn?.laderaumLaenge ?? l.laderaumLaenge) as Mass;
  return [
    { id: "laenge", name: "Länge", m: l.laengeAussen.m, geprueft: l.laengeAussen.geprueft },
    { id: "hoehe", name: "Höhe", m: hoehe?.m ?? kombination(key).masse.hoeheAussen, geprueft: !!hoehe?.geprueft },
    { id: "radstand", name: "Radstand", m: radstand.m, geprueft: radstand.geprueft },
    { id: "laderaum", name: "Laderaum", m: laderaum.m, geprueft: laderaum.geprueft },
  ];
}

/** Titel für Bühne und Ergebnis: „Standard · Hochdach · Heckantrieb“ */
export function kombiName(key: string) {
  const w = wahlVon(key);
  return `${wahlName("laenge", w.laenge)} · ${wahlName("dach", w.dach)} · ${wahlName("antrieb", w.antrieb)}${w.bereifung === "zwilling" ? " · Zwillingsbereifung" : ""}`;
}
