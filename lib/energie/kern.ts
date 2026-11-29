/**
 * Energieplaner – Rechenkern (ohne DOM).
 * Port von Sebs Prototyp (docs/prototyp/energieplaner.html, Objekt CC), gleiche Logik, gleiche Zahlen.
 * `npm run energie:vergleich` rechnet Beispielkonfigurationen durch den alten und den neuen Kern.
 *
 * Erweiterungen kommen nur dazu, bestehende Werte bleiben:
 *  - jede Kabelstrecke trägt zusätzlich `von` und `nach` (Punkt-IDs für die 3D-Leitungswege)
 */
import {
  AMP, BUNDLE, DEVICES, FUSES, HEAT, COOK, WATER, LATER, LAYOUTS, LNAME, PEOPLE, RHO, ROOFAREA, ROOFS, ROOFUSE,
  SAFE, SAMP, SHOWER, SIZES, SOLS, TNAME, TORDER, TRIPS, VEHICLES, WBASE,
  type Dach, type Fahrzeug, type Geraet, type Grundriss, type Klasse, type Reise, type Variante,
} from "./daten";

/* ---------- Typen ---------- */
type Zahlig = number | string | null | undefined;
export type Hoehe = "unter" | "unten" | "oben";
export interface PlatzPunkt { x: number; y: number; h: Hoehe }
export interface Platzierung { items: Record<string, PlatzPunkt>; sel: string; lf: number; lg: number }
export type Bestand = Record<string, string | number | boolean | undefined>;

/** Zustand des Planers – Feldnamen wie im Prototyp (`st`). */
export interface PlanerZustand {
  vehicle: string | null; variant: string | null; roof: string; roofUse: string; year: string | null;
  people: string | null; dog: boolean; layout: string | null;
  techPos: string; techX?: number; posX?: Record<string, number>;
  trip: string | null; days: number | null; drive: string;
  existing: Bestand; heat: string | null; cook: string | null; water: string | null;
  devices: Record<string, number | boolean>;
  over: Record<string, { w?: number; h?: number; open?: boolean }>;
  dogTouched: boolean; hasEx: boolean;
  assume: { yield?: Zahlig; driveH?: Zahlig; usable?: Zahlig };
  ui: Record<string, boolean>; preset: string | null;
  ext: boolean; extL: string | number;
  shower?: string; wTank?: number | null; wLf?: number; wLg?: number;
  place?: Platzierung | null;
  batAhX?: number; boostA?: number;
  budget?: number | null; bskip?: string[];
  psDrive?: boolean; psSolar?: boolean;
  /** Erweiterung: gewählte Sprinter-Kombination (`<laenge>-<dach>-<antrieb>-<bereifung>`); `variant` und `roof` folgen daraus */
  kombi?: string;
  _noAdv?: boolean;
}

export interface Last {
  id?: string; n: string; w: number; h: number; ac?: number; pos?: string;
  start?: number; startA?: number; drop?: number; peak?: number;
}
export interface Hinweis { t: "warn" | "info"; m: string; tag?: string }
export interface Kabel {
  n: string; L: number; U: number; I: number; A: number | null;
  fuse?: number | null; fuseType?: string | null; dropPct?: number; tag?: string; solar?: 1;
  /** Erweiterung für 3D: Punkt-IDs von Start und Ziel */
  von: string; nach: string;
}
export interface Extern { L: number; Ltot: number; S: number; wp: number; mpptA: number; whDay: number; cableA: number | null }
export interface Rat {
  changes: { key: "heat" | "water" | "cook"; to: string; wh: number; t: string }[];
  r2: { dailyWh: number; batAh: number; U: number; ok: boolean; have: number } | null;
}
export interface Autarkie { ok: boolean; want: number; have: number; top: { n: string; wh: number; pct: number }[]; adv: Rat | null }
export interface Ergebnis {
  veh: Fahrzeug; vr: Variante; cls: Klasse; lint: number; layout: Grundriss; people: number; trip: Reise; days: number;
  loads: Last[]; dailyWh: number; dcWh: number; acWh: number; hasAC: boolean; invW: number; acPeak: number; U: 12 | 24;
  batAh: number; batWh: number; needAh: number; wp: number; mods: number; modMax: number; modNeed: number; S: number; P: number;
  mppA: number; solarWh: number; drive: boolean; boostA: number; boostWh: number; balance: number; ext: Extern | null;
  daysNoSun: number; daysWithSun: number; yieldV: number; driveH: number; usableF: number; convA: number;
  mainFuse: number | null; Ibat: number; cables: Kabel[]; notes: Hinweis[]; techPos: number; autarky: Autarkie;
}
export type StufeId = "g" | "m" | "p";
export interface TeilStatus { k: "ok" | "up" | "swap" | "chk"; m: string }
export interface Teil {
  id: string; n: string; d: string; price: number; state?: TeilStatus | null;
  tier: number; later: boolean; buy: boolean; cost: number; grp?: "w";
}
export interface PlanOptionen { tmap?: Record<string, number>; later?: string[] }
export interface Plan {
  st: PlanerZustand; r: Ergebnis; comps: Teil[]; wcomps: Teil[]; eTotal: number; wTotal: number; total: number;
  tmap: Record<string, number>; later: string[];
}
export interface Wassermodell { lf: number; lg: number; perP: number; use: number; auto: number; manual: boolean; daysF: number; daysG: number }
interface Schnappschuss { batAh: number; U: number; have: number; days: number; dailyWh: number }
export interface Einsparung {
  id: string; label: string; kind: "tier" | "later" | "load" | "days"; saving: number;
  before: Schnappschuss; after: Schnappschuss; ids?: string[];
}
export interface Anpassung extends Plan { applied: Einsparung[]; full: number; met: boolean }

/* ---------- Helfer ---------- */
const fuseType = (n: number) => (n <= 30 ? "Flachsicherung" : n <= 150 ? "MIDI" : "MEGA");
const pick = (arr: number[], v: number): number | null => arr.find((x) => x >= v) ?? null;
export function fmt1(x: number) { return isFinite(x) ? x.toLocaleString("de-DE", { maximumFractionDigits: 1 }) : "∞"; }
export const defaultRoof = (fam: string) => (fam === "bus" ? "normal" : "h1");

/* ---------- Kabel-Baustein (identisch zum Kabelrechner) ---------- */
interface KabelEingabe { I: number; L: number; U: number; drop: number; start?: number; lay: "free" | "bundle" }
function cable(o: KabelEingabe) {
  const I = o.I * 1.1, fK = o.lay === "free" ? 1 : BUNDLE[3] * 0.73;
  const dUmax = o.U * o.drop / 100, aDrop = 2 * o.L * I * RHO / dUmax;
  const aStart = o.start ? 2 * o.L * o.start * RHO / (o.U * 0.1) : 0;
  const fuse = pick(FUSES, I * 1.25); if (!fuse) return null;
  const A = SIZES.find((s) => s >= aDrop && s >= aStart && AMP[s] * fK >= fuse);
  if (!A) return null;
  return { A, fuse, fuseType: fuseType(fuse), dropPct: 2 * o.L * I * RHO / A / o.U * 100 };
}
function solarCable(isc: number, vmp: number, S: number, P: number, L: number, dropPct = 2) {
  const V = vmp * S, Iop = isc * P, Ic = isc * 1.25 * P, dUmax = V * dropPct / 100;
  const aDrop = 2 * L * Iop * RHO / dUmax;
  const A = SOLS.find((s) => s >= aDrop && SAMP[s] * 0.7 >= Ic);
  return A ? { A, fuse: P >= 3 ? pick([6, 8, 10, 12, 15, 16, 20, 25, 30, 32], 1.5 * isc) : null } : null;
}
const r05 = (x: number) => Math.max(1, Math.ceil(x * 2) / 2);

/* ---------- Wasser (Teil 1, wird in compute gebraucht) ---------- */
type WasserZustand = Pick<PlanerZustand, "shower" | "water" | "days" | "wTank" | "wLf" | "wLg">;
export function showerOf(st: Pick<PlanerZustand, "shower" | "water">) {
  const x = st.shower || "normal"; return x === "loop" && st.water === "kein" ? "normal" : x;
}
export function perPerson(st: Pick<PlanerZustand, "shower" | "water">) { return WBASE + SHOWER[showerOf(st)]; }
export function waterAuto(st: WasserZustand, ppl: number) {
  const use = perPerson(st) * ppl; return Math.min(200, Math.max(40, Math.ceil((st.days || 3) * use / 0.95 / 10) * 10));
}
export function waterModel(r: { people: number }, st: WasserZustand): Wassermodell {
  const ppl = r.people, auto = waterAuto(st, ppl);
  const base = st.wTank != null ? st.wTank : auto;
  const lf = st.wLf != null ? st.wLf : base, lg = st.wLg != null ? st.wLg : base;
  const perP = perPerson(st), use = perP * ppl;
  return { lf, lg, perP, use, auto, manual: st.wTank != null, daysF: lf * 0.95 / use, daysG: lg * 0.95 / (use * 0.9) };
}

/* ---------- Hauptberechnung ---------- */
export function compute(st: PlanerZustand): Ergebnis {
  const veh = VEHICLES.find((v) => v.id === st.vehicle)!, vr = veh.variants.find((v) => v.id === st.variant)!;
  const cls = vr.cls, lint = vr.lint, layout = LAYOUTS[cls].find((l) => l.id === st.layout)!;
  const people = PEOPLE.find((p) => p.id === st.people)!.p;
  const trip = TRIPS.find((t) => t.id === st.trip)!;
  const days = st.days || trip.days;
  const AS = st.assume || {};
  const yieldV = Number(AS.yield) > 0 ? +AS.yield! : trip.yield;
  const driveH = Number(AS.driveH) >= 0 && AS.driveH !== "" && AS.driveH != null ? +AS.driveH : 1.5;
  const usableF = Math.min(1, Math.max(0.5, (Number(AS.usable) > 0 ? +AS.usable! : 90) / 100));
  const notes: Hinweis[] = [];
  const rf: Dach = ROOFS.find((x) => x.id === st.roof && x.fam === veh.fam) || ROOFS.find((x) => x.fam === veh.fam)!;
  /* Technik-Position */
  const techPos = typeof st.techX === "number" ? Math.min(0.95, Math.max(0.05, st.techX))
    : st.techPos === "vorne" ? 0.15 : st.techPos === "mitte" ? 0.5 : st.techPos === "heck" ? 0.9 : layout.pos.tech;
  const posOf = (k?: string) => (k === "mitte" ? 0.5 : ((layout.pos as Record<string, number>)[k as string] ?? 0.5));
  const lenTo = (k?: string, id?: string) =>
    r05((Math.abs(techPos - ((st.posX && id && st.posX[id] != null) ? st.posX[id] : posOf(k))) * lint + 1.0) * 1.2);

  /* Verbraucherliste */
  const loads: Last[] = [];
  const add = (o: Last) => { loads.push(o); };
  const heat = HEAT.find((h) => h.id === st.heat)!;
  if (heat.w) {
    add({ id: "heat", n: heat.id === "elektro" ? "Elektroheizung" : heat.n, w: heat.w, h: trip.heatH * rf.v, ac: heat.ac, pos: heat.pos, startA: heat.startA, drop: heat.drop, peak: heat.ac ? heat.w : 0 });
    if (heat.id === "elektro") notes.push({ t: "warn", tag: "elektro", m: "Elektrisch heizen ist autark praktisch nicht machbar: Schon wenige Stunden Heizen leeren selbst große Batterien. Für Heizung lieber Diesel oder Gas, elektrisch nur am Landstrom." });
  }
  const cook = COOK.find((c) => c.id === st.cook)!;
  if (cook.id === "induktion") {
    add({ n: "Induktionskochfeld", w: 1400, h: 0.25 * people, ac: 1, peak: cook.peak });
    notes.push({ t: "info", m: "Induktion braucht kurzzeitig rund 2.000 W. Das bestimmt die Größe von Wechselrichter, Batterie und Hauptsicherung." });
  } else if (cook.w) add({ n: cook.n, w: cook.w, h: cook.h!, ac: 0, pos: cook.pos, drop: cook.drop });
  const water = WATER.find((w) => w.id === st.water)!;
  if (water.id === "boiler") add({ n: "Elektro-Boiler", w: 1000, h: 0.4 + 0.1 * people, ac: 1, peak: water.peak });
  else if (water.w) add({ id: "water", n: water.n, w: water.w, h: water.h!, ac: 0, pos: water.pos, drop: water.drop });
  if (showerOf(st) === "loop") {
    add({ id: "loop", n: "fluviLOOP Endlosdusche", w: 120, h: people * 10 / 60, ac: 0, pos: "kueche", drop: 3 });
    notes.push({ t: "info", m: "Die fluviLOOP läuft mit 12 V, Nennstrom 10 A, Absicherung 15 A, Leitung mindestens 2,5 mm² (Herstellerangaben). Im Stromplan rechnen wir mit ca. 10 Minuten Laufzeit pro Dusche und Person bei voller Last. Das ist eine Schätzung, der echte Verbrauch ist meist niedriger. Die Dusche braucht Warmwasser aus Boiler oder Heizung (max. 65 °C, sonst Mischventil) und einen Duschablauf von mindestens 25 mm." });
  }
  for (const d of DEVICES) {
    if (!st.devices[d.id]) continue;
    const ov = (st.over || {})[d.id] || {};
    const w = ov.w ?? d.w!, h = ov.h ?? d.h!;
    add({ n: d.n, w, h: d.perP ? h * people : h, ac: d.ac, pos: d.pos, start: d.start, drop: d.drop, peak: d.ac ? w : 0, id: d.id });
  }

  /* Energie */
  let dcWh = 0, acWh = 0, acPeak = 0;
  for (const l of loads) { if (l.ac) { acWh += l.w * l.h; acPeak = Math.max(acPeak, l.peak || l.w); } else dcWh += l.w * l.h; }
  const hasAC = acWh > 0;
  const invIdle = hasAC ? 8 * 4 : 0;
  const dailyWh = Math.round(dcWh + acWh / 0.9 + invIdle);

  /* Wechselrichter */
  const INV = [600, 1000, 1600, 2000, 3000, 5000];
  const invW = hasAC ? pick(INV, acPeak * 1.2 + (acPeak > 500 ? 150 : 0)) || 5000 : 0;

  /* Systemspannung */
  const wh12 = dailyWh * days / usableF;
  const U: 12 | 24 = (invW >= 2000 || wh12 > 4800) ? 24 : 12;
  if (U === 24) notes.push({ t: "info", m: `Wir empfehlen ein 24-V-System: ${invW >= 2000 ? "Der große Wechselrichter" : "Die große Batterie"} wäre mit 12 V nur mit sehr dicken Kabeln machbar. Für deine 12-V-Geräte ist ein Wandler 24 → 12 V eingeplant.` });

  /* Batterie */
  const BAT = U === 12 ? [100, 150, 200, 280, 300, 400, 460, 560, 600] : [100, 150, 200, 280, 300, 400, 460];
  const needAh = wh12 / U;
  let batAh = pick(BAT, needAh); if (!batAh) { batAh = BAT[BAT.length - 1]; }
  if (st.batAhX! > 0) batAh = Math.max(batAh, pick(BAT, +st.batAhX!) || BAT[BAT.length - 1]);
  const batWh = batAh * U;

  /* Solar */
  const roof = rf.a === null ? 0.6 : ROOFAREA[cls] * rf.a;
  const roofF = ROOFUSE.find((r) => r.id === st.roofUse)!.f;
  const MOD = 200, modMax = Math.max(1, Math.floor(roof * roofF * 190 / MOD));
  let modNeed = Math.max(1, Math.ceil(dailyWh / yieldV / MOD));
  if (U === 24 && modNeed < 2) modNeed = 2;
  let mods = Math.min(modNeed, modMax);
  if (U === 24 && mods < 2) { mods = Math.min(2, modMax); }
  if (modNeed > modMax) notes.push({ t: "warn", m: `${trip.fuer[0].toUpperCase() + trip.fuer.slice(1)} bräuchtest du rund ${modNeed * MOD} Wp Solar, auf dein Dach passen etwa ${modMax * MOD} Wp. Den Rest holst du beim Fahren (Ladebooster), am Landstrom${st.ext ? " oder mit deinen externen Modulen" : " oder mit faltbaren Zusatzmodulen (siehe Schritt „Reise“)"}.` });
  const wp = mods * MOD, solarWh = Math.round(wp * yieldV);
  /* Verschaltung: S in Reihe (max 3 wegen 100-V-Regler), P parallel */
  const S = [3, 2, 1].find((s) => s <= mods && mods % s === 0 && !(U === 24 && s === 1)) || Math.min(mods, 2);
  const P = Math.max(1, Math.ceil(mods / S));
  const mppA = pick([10, 15, 20, 30, 50, 70, 100], wp / (U === 12 ? 13.5 : 27)) || 100;

  /* Booster */
  const drive = st.drive === "ja";
  const deficit = Math.max(0, dailyWh - solarWh);
  const BOOST = U === 12 ? [20, 30, 50] : [15, 20, 30];
  let boostA = drive ? pick(BOOST, deficit / (U * Math.max(driveH, 0.5))) || BOOST[BOOST.length - 1] : (U === 12 ? 30 : 20);
  boostA = Math.max(boostA, U === 12 ? 30 : 20);
  if (st.boostA! > 0) boostA = +st.boostA!;
  const boostWh = drive ? Math.round(boostA * U * driveH) : 0;
  if (st.year !== "alt") notes.push({ t: "info", m: "Bei Fahrzeugen ab ca. 2015 (Euro 6) sitzt meist eine „intelligente“ Lichtmaschine. Der Ladebooster muss dafür ausgelegt sein, das ist bei der Auswahl berücksichtigt." });

  /* Bilanz */
  const balance = solarWh + boostWh - dailyWh;
  const usable = batWh * usableF;
  const daysNoSun = usable / dailyWh;
  const daysWithSun = deficit > 0 ? usable / deficit : Infinity;
  /* Autarkie-Check: reicht die Batterie für die gewünschten Tage? */
  const topLoads = loads.map((l) => ({ n: l.n, wh: Math.round(l.ac ? l.w * l.h / 0.9 : l.w * l.h) })).sort((a, b) => b.wh - a.wh).slice(0, 3)
    .map((x) => ({ ...x, pct: Math.round(x.wh / Math.max(1, dailyWh) * 100) }));
  const autarky: Autarkie = { ok: daysNoSun >= days - 0.05, want: days, have: daysNoSun, top: topLoads, adv: null };
  if (!autarky.ok && !st._noAdv) autarky.adv = advice(st, loads, people, trip, heat, cook, water);
  if (autarky.ok) autarky.adv = null; else { for (let i = notes.length - 1; i >= 0; i--) if (notes[i].tag === "elektro") notes.splice(i, 1); }
  if (balance < 0) notes.push({ t: "info", m: `An einem typischen Tag fehlen dir ca. ${-balance} Wh. Deine Batterie überbrückt das rund ${fmt1(usable / (-balance))} Tage, dann brauchst du Landstrom, mehr Fahrzeit oder etwas Sparsamkeit.` });

  /* Wandler 24→12 */
  const dcPeakW = loads.filter((l) => !l.ac).reduce((s, l) => s + l.w, 0);
  const convA = U === 24 ? pick([10, 20, 30, 40, 70], dcPeakW / 12 * 1.25) || 70 : 0;

  /* Hauptsicherung */
  const Ibat = (invW ? invW / (U * 0.9) : 0) + (U === 24 ? convA * 12 / 24 / 0.9 : dcPeakW / 12);
  const mainFuse = pick([60, 80, 100, 125, 150, 175, 200, 225, 250, 300, 350, 400, 500], Ibat * 1.25);

  /* Kabelstrecken – `weg` ([von, nach]) ist die Erweiterung für die 3D-Leitungswege */
  const cables: Kabel[] = [];
  const cab = (n: string, o: KabelEingabe, weg: [string, string], extra?: { tag?: string }) => {
    const r = cable(o); cables.push({ n, L: o.L, U: o.U, I: o.I, ...(r || { A: null }), ...extra, von: weg[0], nach: weg[1] });
  };
  cab("Batterie → Hauptsicherung → Sammelschiene", { I: Ibat, L: 1, U, drop: 1, lay: "free" }, ["batterie", "sammelschiene"]);
  if (invW) cab(`Batterie → Wechselrichter ${invW} W`, { I: invW / (U * 0.9), L: 1.5, U, drop: 1, lay: "free" }, ["batterie", "wechselrichter"]);
  const bootL = r05((techPos * lint + veh.off + 0.5) * 1.2);
  const boostIn = U === 12 ? boostA : boostA * 24 / 12 / 0.9;
  cab("Starterbatterie → Ladebooster", { I: boostIn, L: bootL, U: 11.5, drop: 3, lay: "free" }, ["starterbatterie", "booster"], { tag: "boost" });
  cab("Ladebooster → Bordbatterie", { I: boostA, L: 1, U, drop: 1, lay: "free" }, ["booster", "batterie"]);
  const solL = r05((Math.abs(techPos - 0.5) * lint * 0.5 + 1.8) * 1.2);
  const sc = solarCable(11, 20.5, S, P, solL);
  let ext: Extern | null = null;
  if (st.ext) {
    const L0 = +st.extL || 20, S2 = (U === 24 || L0 > 10) ? 2 : 1, wpE = S2 * 200, mA = pick([10, 15, 20, 30, 50], wpE / (U === 12 ? 13.5 : 27)) || 50, lt = L0 + solL, ce = solarCable(11, 20.5, S2, 1, lt, 3);
    ext = { L: L0, Ltot: lt, S: S2, wp: wpE, mpptA: mA, whDay: Math.round(wpE * yieldV), cableA: ce ? ce.A : null };
    notes.push({ t: "info", m: `Externe Module: Bei Sonne bringen ${S2} faltbare Module (${wpE} Wp) rund ${ext.whDay} Wh pro Tag zusätzlich, auch wenn du im Schatten parkst. Sie laufen über einen eigenen Laderegler und zählen in der Bilanz nicht mit, weil sie nur bei Bedarf aufgestellt werden. MC4-Stecker nie unter Last trennen: Module abdecken oder Regler vorher abschalten.` });
  }
  cables.push({ n: `Solarmodule → Laderegler (${S} in Reihe${P > 1 ? `, ${P} parallel` : ""})`, L: solL, U: 20.5 * S, I: 11 * P, A: sc ? sc.A : null, fuse: sc && sc.fuse, fuseType: sc && sc.fuse ? "gPV je Strang" : null, solar: 1, von: "solar", nach: "mppt" });
  if (ext) cables.push({ n: `Externe Module (${ext.S} in Reihe) → Außensteckdose → 2. Laderegler`, L: ext.Ltot, U: 20.5 * ext.S, I: 11, A: ext.cableA, fuse: null, fuseType: null, solar: 1, von: "extern", nach: "mppt2" });
  cab(`Laderegler ${mppA} A → Batterie`, { I: mppA, L: 1, U, drop: 1, lay: "free" }, ["mppt", "batterie"]);
  if (ext) cab(`2. Laderegler ${ext.mpptA} A → Batterie`, { I: ext.mpptA, L: 1, U, drop: 1, lay: "free" }, ["mppt2", "batterie"]);
  if (U === 24) cab(`Batterie → Wandler 24/12 V`, { I: convA * 12 / 24 / 0.9, L: 1, U: 24, drop: 1, lay: "free" }, ["batterie", "wandler"]);
  for (const l of loads) {
    if (l.ac) continue;
    const L = lenTo(l.pos, l.id), I = l.w / 12;
    const start = l.startA || (l.start ? I * l.start : 0);
    cab(l.n, { I, L, U: 12, drop: l.drop || 3, start, lay: "bundle" }, ["verteiler", `geraet:${l.id ?? "dieselkocher"}`]);
  }

  return {
    veh, vr, cls, lint, layout, people, trip, days, loads, dailyWh, dcWh: Math.round(dcWh), acWh: Math.round(acWh), hasAC, invW, acPeak, U, batAh, batWh, needAh,
    wp, mods, modMax, modNeed, S, P, mppA, solarWh, drive, boostA, boostWh, balance, ext, daysNoSun, daysWithSun, yieldV, driveH, usableF, convA, mainFuse, Ibat, cables, notes, techPos, autarky,
  };
}

/* Vorschlag, wenn die gewünschten Autarkie-Tage nicht erreicht werden */
export function advice(st: PlanerZustand, loads: Last[], people: number, trip: Reise, heat: Geraet, cook: Geraet, water: Geraet): Rat {
  const cand: Rat["changes"] = [];
  if (heat.id === "elektro") cand.push({ key: "heat", to: "diesel", wh: heat.w! * trip.heatH * (ROOFS.find((x) => x.id === st.roof) || { v: 1 }).v, t: "Dieselheizung statt elektrischer Heizung" });
  if (water.id === "boiler") cand.push({ key: "water", to: "diesel", wh: Math.round(1000 * (0.4 + 0.1 * people) / 0.9), t: "Diesel-Warmwasser statt Elektro-Boiler" });
  if (cook.id === "induktion") cand.push({ key: "cook", to: "gas", wh: Math.round(1400 * 0.25 * people / 0.9), t: "Gaskocher statt Induktion" });
  cand.sort((a, b) => b.wh - a.wh);
  const changes: Rat["changes"] = []; let r2: Ergebnis | null = null, s2: PlanerZustand = { ...st, _noAdv: true };
  for (const c of cand) { s2 = { ...s2, [c.key]: c.to }; changes.push(c); r2 = compute(s2); if (r2.autarky.ok) break; }
  return { changes, r2: r2 ? { dailyWh: r2.dailyWh, batAh: r2.batAh, U: r2.U, ok: r2.autarky.ok, have: r2.autarky.have } : null };
}

/* ---------- Komponenten & Platzhalter-Produkte ---------- */
export function components(r: Ergebnis, st: PlanerZustand, tier: StufeId, opts?: PlanOptionen): Teil[] {
  opts = opts || {};
  const T0 = { g: 0, m: 1, p: 2 }[tier];
  let t = T0;
  const TF = (id: string) => (SAFE.includes(id) ? 2 : ((opts!.tmap && opts!.tmap[id] != null) ? opts!.tmap[id] : T0));
  const ex = st.existing || {};
  const list: Teil[] = [];
  type Roh = Pick<Teil, "id" | "n" | "d" | "price" | "state">;
  const c = (o: Roh) => { list.push({ ...o, tier: t, later: !!(opts!.later && opts!.later.includes(o.id)), buy: true, cost: 0 }); };
  /* Batterie */
  let batState: TeilStatus | null = null;
  if (ex.bat) {
    if (ex.batType === "agm") batState = { k: "swap", m: "Vorhandene AGM-Batterie: Mischbetrieb mit Lithium geht nicht. Empfehlung: Tausch." };
    else if ((+ex.batAh! || 0) * (+ex.batU! || 12) >= r.batWh && (+ex.batU! || 12) === r.U) batState = { k: "ok", m: "Deine vorhandene Batterie reicht aus." };
    else batState = { k: "up", m: `Vorhanden: ${ex.batAh || "?"} Ah / ${ex.batU || 12} V. Für deinen Bedarf zu klein bzw. andere Spannung.` };
  }
  t = TF("bat"); c({ id: "bat", n: `LiFePO4-Batterie ${r.batAh} Ah / ${r.U} V`, d: `${(r.batWh / 1000).toLocaleString("de-DE", { maximumFractionDigits: 1 })} kWh, reicht rechnerisch ca. ${fmt1(r.daysNoSun)} Tage auch ohne Sonne`, price: r.batWh * [0.32, 0.48, 0.8][t], state: batState });
  let solState: TeilStatus | null = null;
  if (ex.sol) { const have = +ex.solWp! || 0; solState = have >= r.wp ? { k: "ok", m: `Deine ${have} Wp reichen.` } : { k: "up", m: `Vorhanden: ${have} Wp. Ergänzung um ca. ${Math.max(0, r.wp - have)} Wp.` }; }
  t = TF("sol"); c({ id: "sol", n: `Solarmodule ${r.mods} × 200 Wp`, d: `${r.wp} Wp, ca. ${r.solarWh} Wh pro Tag ${r.trip.im}`, price: r.wp * [0.55, 0.75, 1.05][t], state: solState });
  t = TF("mppt"); c({ id: "mppt", n: `MPPT-Laderegler ${r.mppA} A`, d: `für ${r.wp} Wp an ${r.U} V`, price: [70, 120, 190][t] + r.mppA * [1.5, 2.5, 4][t], state: ex.mppt ? ((+ex.mpptA! || 0) >= r.mppA ? { k: "ok", m: `Dein Laderegler (${ex.mpptA} A) reicht.` } : { k: "up", m: `Vorhanden: ${ex.mpptA || "?"} A, für ${r.wp} Wp an ${r.U} V brauchst du ca. ${r.mppA} A.` }) : (ex.sol ? { k: "chk", m: "Bei vorhandenen Modulen den Regler passend zur Leistung wählen." } : null) });
  if (r.ext) {
    const e = r.ext;
    t = TF("extmod"); c({ id: "extmod", n: `Faltbare Solarmodule ${e.S} × 200 Wp`, d: `${e.wp} Wp mobil, ca. ${e.whDay} Wh pro Tag bei Sonne`, price: e.S * [180, 260, 380][t] });
    t = TF("extsock"); c({ id: "extsock", n: "Außen-Solarsteckdose (wetterfest)", d: "fest am Van, Anschluss für externe Module", price: [25, 40, 65][t] });
    t = TF("extmppt"); c({ id: "extmppt", n: `2. MPPT-Laderegler ${e.mpptA} A`, d: `für die externen Module an ${r.U} V`, price: [70, 120, 190][t] + e.mpptA * [1.5, 2.5, 4][t] });
    t = TF("extcable"); c({ id: "extcable", n: `Solar-Verlängerungskabel ${e.L} m, ${e.cableA ? e.cableA + " mm²" : "Querschnitt prüfen"}`, d: "vom Modul bis zur Außensteckdose, mit MC4-Steckern", price: e.Ltot * 2 * (0.25 + (e.cableA || 10) * 0.12) * [0.9, 1, 1.15][t] + [15, 20, 30][t] });
  }
  t = TF("boost"); c({ id: "boost", n: `Ladebooster ${r.U === 12 ? "12/12" : "12/24"} V, ${r.boostA} A`, d: r.drive ? `lädt ca. ${r.boostWh} Wh bei ${fmt1(r.driveH)} h Fahrt` : "lädt an Fahrtagen nach", price: [140, 230, 340][t] + r.boostA * [1, 2, 3][t], state: ex.boost ? ((+ex.boostA! || 0) > 0 && (+ex.boostA!) < r.boostA ? { k: "up", m: `Vorhanden: ${ex.boostA} A, empfohlen ca. ${r.boostA} A.${r.U === 24 ? " Muss außerdem 12 → 24 V können." : ""}` } : { k: "chk", m: r.U === 24 ? "Vorhandener Booster muss 12 → 24 V können." : "Vorhanden, Leistung und Eignung für deine Lichtmaschine prüfen." }) : null });
  if (r.invW) {
    let invState: TeilStatus | null = null; if (ex.inv) invState = (+ex.invW! || 0) >= r.invW ? { k: "ok", m: `Dein Wechselrichter reicht.` } : { k: "up", m: `Vorhanden: ${ex.invW || "?"} W, zu klein für ${r.acPeak} W.` };
    t = TF("inv"); c({ id: "inv", n: `Sinus-Wechselrichter ${r.invW} W`, d: `für deine 230-V-Geräte, das größte braucht ca. ${r.acPeak} W`, price: r.invW * [0.22, 0.38, 0.7][t], state: invState });
  }
  const have = (k: string, m?: string): TeilStatus | null => (ex[k] ? { k: "ok", m: m || "Hast du schon." } : null);
  if (r.U === 24) { t = TF("conv"); c({ id: "conv", n: `Wandler 24 → 12 V, ${r.convA} A`, d: "für deine 12-V-Geräte", price: [50, 85, 140][t], state: ex.conv ? ((+ex.convA! || 0) >= r.convA ? { k: "ok", m: `Dein Wandler (${ex.convA} A) reicht.` } : { k: "up", m: `Vorhanden: ${ex.convA || "?"} A, empfohlen ca. ${r.convA} A.` }) : null }); }
  const chgA = Math.min(60, Math.max(10, Math.round(r.batAh * 0.08 / 5) * 5));
  t = TF("lader"); c({ id: "lader", n: `Landstrom-Ladegerät ${r.U} V, ${chgA} A`, d: "lädt die Batterie am Campingplatz oder in der Halle voll", price: [chgA * 3 + 40, chgA * 5 + 60, chgA * 9 + 90][t], state: ex.lader ? ((+ex.laderA! || 0) >= chgA * 0.5 ? { k: "ok", m: "Dein Ladegerät passt, die Vollladung dauert nur etwas länger." } : { k: "chk", m: `Vorhanden: ${ex.laderA || "?"} A. Vollladen dauert sehr lange, empfohlen ca. ${chgA} A.` }) : null });
  t = TF("shunt"); c({ id: "shunt", n: "Batteriemonitor mit Shunt", d: "zeigt Ladezustand und Verbrauch", price: [35, 80, 140][t], state: have("shunt") });
  t = TF("fuse"); c({ id: "fuse", n: `Hauptsicherung ${r.mainFuse} A (Class T / MEGA) mit Halter`, d: "direkt an der Batterie", price: [40, 55, 80][t], state: ex.fuse ? { k: "chk", m: `Vorhanden${ex.fuseA ? `: ${ex.fuseA} A` : ""}. Sollte ca. ${r.mainFuse} A haben und für Lithium geeignet sein (hohes Schaltvermögen).` } : null });
  t = TF("switch"); c({ id: "switch", n: "Batterie-Hauptschalter", d: "trennt alles mit einem Griff", price: [20, 32, 50][t], state: have("switch") });
  t = TF("dist"); c({ id: "dist", n: "Sicherungsverteiler und Sammelschiene", d: `${r.cables.length} Stromkreise`, price: [30, 45, 70][t], state: ex.dist ? { k: "chk", m: `Vorhanden. Reicht für ${r.cables.length} Stromkreise?` } : null });
  /* Kabelpaket */
  let m = 0, money = 0; for (const k of r.cables) { if (!k.A) continue; const len = k.L * 2; m += len; money += len * (0.25 + k.A * 0.12); }
  t = TF("kabel"); c({ id: "kabel", n: "Kabelpaket rot/schwarz", d: `ca. ${Math.round(m)} m in passenden Querschnitten, inkl. Solarkabel`, price: money * [0.9, 1, 1.15][t] });
  t = TF("klein"); c({ id: "klein", n: "Kleinmaterial", d: "Kabelschuhe, Sicherungen, Schrumpfschlauch, Kabelbinder", price: [35, 45, 60][t] });
  for (const x of list) { x.buy = !(x.state && x.state.k === "ok"); x.cost = (x.buy && !x.later) ? x.price : 0; }
  return list;
}

/* ---------- Wasser ---------- */
export function waterComps(r: Ergebnis, st: PlanerZustand, tier: StufeId, opts?: PlanOptionen): Teil[] {
  opts = opts || {};
  const T0 = { g: 0, m: 1, p: 2 }[tier], TF = (id: string) => (SAFE.includes(id) ? 2 : ((opts!.tmap && opts!.tmap[id] != null) ? opts!.tmap[id] : T0));
  const W = waterModel(r, st), L = r.lint, kue = r.layout.pos.kueche, pl = st.place && st.place.items ? st.place.items : null, list: Teil[] = [];
  const fx = pl ? pl.frisch.x : Math.min(0.95, kue + 0.02), bx = pl ? pl.boiler.x : Math.max(0.05, kue - 0.1);
  const hasB = st.water === "boiler" || st.water === "diesel";
  const c = (o: { id: string; n: string; d: string; price: (t: number) => number }) => {
    const t = TF(o.id), price = o.price(t), later = !!(opts!.later && opts!.later.includes(o.id));
    list.push({ id: o.id, n: o.n, d: o.d, tier: t, price, buy: true, later, cost: later ? 0 : price, grp: "w" });
  };
  c({ id: "wtank", n: `Frischwassertank ${W.lf} Liter`, d: "lebensmittelecht, mit Einfüllstutzen und Entlüftung", price: (t) => W.lf * [0.9, 1.3, 2.0][t] + [20, 30, 45][t] });
  c({ id: "wgrau", n: `Grauwassertank ${W.lg} Liter`, d: "für Spülwasser und Dusche, mit Ablassventil", price: (t) => W.lg * [0.7, 1, 1.5][t] + [15, 25, 40][t] });
  if (showerOf(st) === "loop") c({ id: "wloop", n: "fluviLOOP Endlosdusche (Pundmann)", d: "5 Liter pro Dusche, 12 V, 26 × 52 × 14 cm, 9,2 kg, mit UV-C-Filter", price: () => 2790 });
  c({ id: "wpump", n: `Druckwasserpumpe ${r.U === 24 ? "(12 V über den Wandler)" : "12 V"}`, d: "fördert das Wasser zu Hahn und Dusche", price: (t) => [45, 75, 140][t] });
  c({ id: "wfilter", n: "Wasserfilter (Aktivkohle)", d: "für Trinkwasser aus dem Tank", price: (t) => [15, 30, 55][t] });
  if (st.water === "boiler") c({ id: "wboiler", n: "Elektro-Boiler 10 Liter", d: "läuft über den Wechselrichter, siehe Stromplan", price: (t) => [140, 230, 380][t] });
  if (st.water === "diesel") c({ id: "wboiler", n: "Diesel-Warmwasserbereiter", d: "heizt Wasser mit wenigen Watt Strom", price: (t) => [450, 700, 1100][t] });
  const len = Math.abs(fx - kue) * L + 1 + (hasB ? Math.abs(bx - kue) * L + 1 : 0) + 4;
  c({ id: "wpipe", n: `Wasserschlauch und Fittings, ca. ${Math.round(len)} m`, d: "lebensmittelecht, mit Schellen und Anschlüssen", price: (t) => len * [3, 4.5, 7][t] + [25, 35, 55][t] });
  if ((pl && ["frisch", "grau"].some((k) => pl[k].h === "unter")) || st.trip === "winter") c({ id: "wfrost", n: "Tankheizung oder Dämmung", d: "gegen Einfrieren, braucht etwas Strom", price: (t) => [60, 110, 180][t] });
  c({ id: "wklein", n: "Kleinmaterial Wasser", d: "Absperrhähne, Schellen, Ablassventil, Dichtband", price: (t) => [25, 35, 50][t] });
  return list;
}

/* ---------- Budget-Logik ---------- */
export function plan(st: PlanerZustand, tier: StufeId, o?: PlanOptionen): Plan {
  const r = compute({ ...st, _noAdv: true });
  const comps = components(r, st, tier, o), wcomps = waterComps(r, st, tier, o);
  const eTotal = Math.round(comps.reduce((a, x) => a + x.cost, 0)), wTotal = Math.round(wcomps.reduce((a, x) => a + x.cost, 0));
  const total = eTotal + wTotal;
  return { st, r, comps, wcomps, eTotal, wTotal, total, tmap: (o && o.tmap) || {}, later: (o && o.later) || [] };
}

export function fit(st0: PlanerZustand, tier: StufeId, budget: number | null, skip?: string[]): Anpassung {
  skip = skip || [];
  const T0 = { g: 0, m: 1, p: 2 }[tier];
  let s: PlanerZustand = { ...st0, devices: { ...st0.devices } }, later: string[] = [];
  const tmap: Record<string, number> = {}, applied: Einsparung[] = [];
  const ev = () => plan(s, tier, { tmap, later });
  let cur = ev(); const full = cur.total;
  const snap = (p: Plan): Schnappschuss => ({ batAh: p.r.batAh, U: p.r.U, have: p.r.daysNoSun, days: p.r.autarky.want, dailyWh: p.r.dailyWh });
  const rec = (id: string, label: string, kind: Einsparung["kind"], before: Plan, after: Plan, extra?: { ids: string[] }) =>
    applied.push({ id, label, kind, saving: Math.max(0, before.total - after.total), before: snap(before), after: snap(after), ...(extra || {}) });
  const done = () => budget != null && cur.total <= budget;
  const go = (force: boolean) => force || !done();
  const stage = (force: boolean) => {
    /* 1: Marke runter */
    for (const id of TORDER) {
      if (!go(force)) return; const key = "tier-" + id; if (skip!.includes(key)) continue;
      if ((tmap[id] != null ? tmap[id] : T0) === 0) continue;
      const c0 = cur.comps.concat(cur.wcomps).find((x) => x.id === id); if (!c0 || !c0.buy) continue;
      const old = tmap[id]; tmap[id] = 0; const nx = ev();
      if (nx.total >= cur.total - 0.5) { if (old == null) delete tmap[id]; else tmap[id] = old; continue; }
      rec(key, `${TNAME[id]} auf „Günstig“`, "tier", cur, nx); cur = nx;
    }
    /* 2: später nachrüsten */
    for (const grp of LATER) {
      if (!go(force)) return; const key = "later-" + grp[0]; if (skip!.includes(key)) continue;
      if (grp[0] === "extmod" && !s.ext) continue;
      const any = cur.comps.concat(cur.wcomps).some((x) => grp.includes(x.id) && x.buy && !x.later); if (!any) continue;
      later = later.concat(grp); const nx = ev();
      rec(key, `${LNAME[grp[0]]} später nachrüsten`, "later", cur, nx, { ids: grp }); cur = nx;
    }
    /* 3: große Verbraucher */
    const used: string[] = [];
    for (;;) {
      if (!go(force)) return;
      const cand: { k: string; l: string; f: (x: PlanerZustand) => PlanerZustand }[] = [];
      if (s.heat === "elektro") cand.push({ k: "heat3", l: "Elektroheizung → Dieselheizung", f: (x) => ({ ...x, heat: "diesel" }) });
      if (s.water === "boiler") cand.push({ k: "water3", l: "Elektro-Boiler → Diesel-Warmwasser", f: (x) => ({ ...x, water: "diesel" }) });
      { const w = waterModel(cur.r, s); if (w.lf > 60) cand.push({ k: "wl3", l: `Wassertanks kleiner: ${w.lf} → 60 Liter (reicht für ca. ${fmt1(60 * 0.95 / w.use)} Tage)`, f: (x) => ({ ...x, wLf: 60, wLg: 60 }) }); }
      if (showerOf(s) === "loop") cand.push({ k: "shower3", l: "Endlosdusche → normale Dusche (dann größere Tanks nötig)", f: (x) => ({ ...x, shower: "normal" }) });
      if (s.cook === "induktion") cand.push({ k: "cook3", l: "Induktion → Gaskocher", f: (x) => ({ ...x, cook: "gas" }) });
      for (const [d, n] of [["kaffee", "Kaffeemaschine"], ["kocher", "Wasserkocher"], ["foehn", "Föhn"]]) if (s.devices[d]) cand.push({ k: "dev-" + d, l: n + " weglassen", f: (x) => ({ ...x, devices: { ...x.devices, [d]: false } }) });
      let best: { c: (typeof cand)[number]; g: number; nx: Plan } | null = null;
      for (const c of cand) {
        if (skip!.includes(c.k) || used.includes(c.k)) continue;
        const sv = s; s = c.f(s); const nx = ev(); s = sv;
        const g = cur.total - nx.total; if (g > 0.5 && (!best || g > best.g)) best = { c, g, nx };
      }
      if (!best) break;
      used.push(best.c.k); s = best.c.f(s); rec(best.c.k, best.c.l, "load", cur, best.nx); cur = best.nx;
    }
    /* 4: Autarkie-Tage */
    if (!skip!.includes("days")) {
      const from = cur, d0 = cur.r.autarky.want; let d = d0;
      while (d > 1 && (force || !done())) { d = Math.max(1, Math.ceil(d) - 1); s = { ...s, days: d }; cur = ev(); }
      if (d < d0) rec("days", `Autarkie von ${fmt1(d0)} auf ${fmt1(d)} ${d === 1 ? "Tag" : "Tage"} reduzieren`, "days", from, cur);
    }
  };
  stage(false);
  return { ...cur, applied, full, met: budget == null ? true : cur.total <= budget, st: s };
}

export function minTotal(st0: PlanerZustand, tier: StufeId): Plan {
  const s: PlanerZustand = { ...st0, devices: { ...st0.devices } }, tmap: Record<string, number> = {};
  for (const id of TORDER) tmap[id] = 0;
  const later = ["extmod", "extsock", "extmppt", "extcable", "lader", "shunt", "wboiler", "wfrost"];
  if (showerOf(s) === "loop") s.shower = "normal"; if (s.heat === "elektro") s.heat = "diesel"; if (s.water === "boiler") s.water = "diesel"; if (s.cook === "induktion") s.cook = "gas";
  for (const d of ["kaffee", "kocher", "foehn"]) s.devices[d] = false;
  s.days = 1; { const w = waterModel(compute({ ...s, _noAdv: true }), s); if (w.lf > 60) { s.wLf = 60; s.wLg = 60; } }
  for (const id of ["wtank", "wgrau", "wpump"]) tmap[id] = 0;
  return plan(s, tier, { tmap, later });
}

/** Startzustand wie im Prototyp. */
export function startZustand(): PlanerZustand {
  return {
    vehicle: null, variant: null, roof: "normal", roofUse: "teil", year: null, people: null, dog: false, layout: null, techPos: "auto",
    trip: null, days: null, drive: "ja", existing: {}, heat: null, cook: null, water: null, devices: { kuehl: 1, licht: 1, pumpe: 1, usb: 1 },
    over: {}, dogTouched: false, hasEx: false, assume: {}, ui: {}, preset: null, ext: false, extL: "20",
  };
}
