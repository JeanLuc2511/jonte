/**
 * Energieplaner – Logik der Oberfläche (aus dem Prototyp übernommen, ohne DOM).
 * Formatierung, Pflichtangaben je Schritt, Platzierung mit Abstandsprüfung, Powerstation-Vergleich, Plan-Link.
 */
import { LAYOUTS, VEHICLES, type Fahrzeug, type Klasse } from "./daten";
import { SPRINTER_ID, STANDARD_KOMBI, gibtEs, kernDach, kernVariante, kombiName } from "./sprinter";
import {
  compute, components, fit, minTotal, plan, startZustand, waterComps, waterModel,
  type Ergebnis, type Platzierung, type PlanerZustand, type Hoehe, type StufeId,
} from "./kern";
import { PH, PL, POWER } from "./planer-daten";

export const eur = (x: number) => Math.round(x).toLocaleString("de-DE") + " €";
export const de = (x: number, d = 0) => x.toLocaleString("de-DE", { maximumFractionDigits: d });
export const tage = (n: number) => `${de(n)} ${n === 1 ? "Tag" : "Tage"}`;
export function dur(x: number, short?: boolean) {
  if (!isFinite(x)) return "unbegrenzt";
  let d = Math.floor(x + 1e-9), h = Math.round((x - d) * 24); if (h >= 24) { d++; h = 0; }
  const dt = d + " " + (d === 1 ? "Tag" : "Tage"), ht = h + " Std";
  return d === 0 ? ht : (h === 0 ? dt : dt + " " + (short ? ht : "und " + ht));
}

/** Fahrzeugklasse, sobald Fahrzeug und Länge gewählt sind. */
export function klasseVon(st: PlanerZustand): Klasse | null {
  const v = VEHICLES.find((x) => x.id === st.vehicle); if (!v || !st.variant) return null;
  return v.variants.find((x) => x.id === st.variant)?.cls ?? null;
}

/** Rechnet mit Platzhaltern für noch offene Angaben – so läuft die Vorschau ab dem Grundriss mit. */
export function vorschau(st: PlanerZustand): Ergebnis | null {
  try {
    return compute({ ...st, trip: st.trip || "urlaub", heat: st.heat || "keine", cook: st.cook || "kein", water: st.water || "kein", _noAdv: true });
  } catch { return null; }
}

/** Was im Schritt noch fehlt (wie `missing()` im Prototyp). */
export function offen(st: PlanerZustand, step: number): string[] {
  const m: string[] = [];
  if (step === 0) { if (!st.vehicle) m.push("Fahrzeug"); else if (!st.variant) m.push("Länge"); if (!st.year) m.push("Baujahr"); }
  if (step === 1) { if (!st.people) m.push("wer mitreist"); else if (!st.layout) m.push("Grundriss"); }
  if (step === 2) { if (!st.heat) m.push("Heizung"); if (!st.cook) m.push("Kochen"); if (!st.water) m.push("Warmwasser"); }
  if (step === 3) { if (!st.trip) m.push("Reiseart"); }
  return m;
}

/* ---------- Platzierung ---------- */
export function platzTeile(st: PlanerZustand): string[] {
  return ["strom", "frisch", "grau"]
    .concat(st.water === "boiler" || st.water === "diesel" ? ["boiler"] : [])
    .concat(st.heat && st.heat !== "keine" ? ["heizung"] : [])
    .concat(["kuehl"]);
}
export function platzVorschlag(r: Ergebnis, st: PlanerZustand): Platzierung {
  const p = r.layout.pos;
  const h = (x: number, y: number, hh: Hoehe) => ({ x, y, h: hh });
  const items = {
    strom: h(p.tech, 0.82, "oben"), frisch: h(Math.min(0.95, p.kueche + 0.02), 0.29, "unten"), grau: h(Math.min(0.95, p.kueche + 0.12), 0.29, "unten"),
    boiler: h(Math.max(0.05, p.kueche - 0.1), 0.29, "unten"), heizung: h((st.heat === "gas" ? p.bett : p.sitz) ?? 0.3, 0.6, "unten"), kuehl: h(p.kuehl, 0.2, "unten"),
  };
  const lf = r.people === 1 ? 60 : r.people === 2 ? 80 : 120;
  return { items, sel: "strom", lf, lg: lf };
}
/** Übernimmt die Platzierung in die Kabelrechnung (`syncPos` im Prototyp). */
export function mitPlatz(st: PlanerZustand, place: Platzierung): PlanerZustand {
  const i = place.items;
  return { ...st, place, techX: i.strom.x, posX: { heat: i.heizung.x, kuehl: i.kuehl.x, pumpe: i.frisch.x, water: i.boiler.x } };
}
export function ohnePlatz(st: PlanerZustand): PlanerZustand {
  const s = { ...st, place: null }; delete s.techX; delete s.posX; return s;
}
export interface PlatzCheck { t: "ok" | "info" | "warn" | "bad"; m: string }
export function platzChecks(r: Ergebnis, P: Platzierung, st: PlanerZustand) {
  const L = r.lint, D = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot((a.x - b.x) * L, (a.y - b.y) * 1.8);
  const lv = (h: string) => PH.find((x) => x.id === h)!.lv, out: PlatzCheck[] = [], pairs: [string, string, "bad" | "warn"][] = [];
  const it = P.items, S = it.strom, kue = r.layout.pos.kueche, teile = platzTeile(st);
  for (const k of teile) {
    if (!["frisch", "grau", "boiler"].includes(k)) continue; if (k === "boiler" && st.water === "boiler") continue;
    const W = it[k], d = D(S, W), lw = lv(W.h), ls = lv(S.h);
    if (ls <= lw && d < 0.5) { out.push({ t: "bad", m: `${PL[k].n} liegt nur ca. ${de(d, 1)} m neben der Elektrik und nicht tiefer als sie. Setz die Elektrik höher oder weiter weg. Austretendes Wasser läuft sonst direkt zur Technik.` }); pairs.push(["strom", k, "bad"]); }
    else if (ls <= lw && d < 1) { out.push({ t: "warn", m: `${PL[k].n} liegt mit ca. ${de(d, 1)} m ziemlich nah an der Elektrik, auf gleicher Höhe oder höher. Besser: Elektrik oben, Wasser unten, mit etwas Abstand.` }); pairs.push(["strom", k, "warn"]); }
    else if (d < 0.4) { out.push({ t: "warn", m: `${PL[k].n} und Elektrik liegen sehr dicht beieinander (ca. ${de(d, 1)} m). Prüf Spritzschutz und Abstand.` }); pairs.push(["strom", k, "warn"]); }
  }
  if (st.water === "boiler") out.push({ t: "info", m: "Der Elektro-Boiler hängt an der Elektrik. Halte seine Leitungen und die Stromversorgung sauber getrennt und gesichert." });
  const WM = waterModel(r, st), fr = it.frisch, lf = WM.lf;
  if (lf >= 60 && fr.x > 0.66) out.push({ t: "info", m: `Der Frischwassertank liegt im hinteren Drittel. ${lf} Liter wiegen ${lf} kg. Prüf die zulässige Achslast der Hinterachse im Fahrzeugschein.` });
  else if (lf >= 60 && fr.x < 0.25) out.push({ t: "info", m: `Der Frischwassertank liegt weit vorne. ${lf} Liter wiegen ${lf} kg. Prüf die Achslast der Vorderachse.` });
  if (WM.lg < WM.lf * 0.8) out.push({ t: "warn", m: "Der Abwassertank ist deutlich kleiner als der Frischwassertank. Er läuft zuerst über. Besser gleich groß planen." });
  for (const k of ["frisch", "boiler"]) {
    if (!teile.includes(k)) continue; const len = Math.abs(it[k].x - kue) * L + 1;
    if (len > 4.5) out.push({ t: "warn", m: `Der Weg von ${PL[k].n} bis zur Küche ist mit ca. ${de(len, 1)} m lang. Das kostet Druck${k === "boiler" ? ", das Warmwasser kommt spät" : ""} und erhöht das Frostrisiko.` });
  }
  const unter = ["frisch", "grau"].filter((k) => it[k].h === "unter");
  if (unter.length) out.push({ t: st.trip === "winter" ? "warn" : "info", m: `${unter.map((k) => PL[k].n).join(" und ")} liegt unterflur. Im Winter friert das schneller ein. Plane Dämmung oder eine Tankheizung ein. Beides braucht Strom.` });
  if (!out.some((o) => o.t === "bad" || o.t === "warn")) out.unshift({ t: "ok", m: "Strom und Wasser liegen sauber getrennt." });
  return { list: out, pairs };
}
export function kabelText(st: PlanerZustand): string {
  const r = vorschau(st); if (!r) return "";
  return components(r, st, "m").find((c) => c.id === "kabel")?.d ?? "";
}

/* ---------- Powerstation als Alternative ---------- */
export function powerPick(r: Ergebnis, st: PlanerZustand) {
  const want = st.days || 3, drive = st.psDrive !== false && r.drive, hh = Math.max(r.driveH || 1.5, 0.5);
  const ok: { m: (typeof POWER)[number]; d: number }[] = [];
  for (const m of POWER) { if (r.acPeak > m.acW) continue; ok.push({ m, d: m.wh * 0.9 / r.dailyWh }); }
  if (!ok.length) return null;
  const eff = (m: (typeof POWER)[number]) => (m.acc ? m.acc.carW : (m.carW || 0));
  const good = ok.filter((x) => x.d >= want).sort((a, b) => a.m.price - b.m.price);
  const fine = drive ? good.filter((x) => eff(x.m) * hh >= 0.5 * r.dailyWh) : good;
  const best = fine[0] || good[0] || ok.slice().sort((a, b) => b.d - a.d)[0];
  if (best.d < Math.max(1, 0.5 * want)) return null;
  return best;
}

/* ---------- Plan-Link ---------- */
export function planCode(st: PlanerZustand): string {
  const o: Partial<PlanerZustand> = { ...st }; delete o.ui;
  const bytes = new TextEncoder().encode(JSON.stringify(o));
  let bin = ""; bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin);
}
export function planAusCode(code: string): PlanerZustand | null {
  try {
    const bin = atob(code), bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const o = JSON.parse(new TextDecoder().decode(bytes));
    const t: PlanerZustand = { ...startZustand(), ...o, ui: {} };
    compute(t);
    return t;
  } catch { return null; }
}

/** Gültige Grundrisse für Klasse und Mitreisende. */
export const grundrisse = (cls: Klasse, people: string) => LAYOUTS[cls].filter((l) => l.ppl.includes(people));

/* ---------- Ergebnis (wie `sResult` im Prototyp, ohne Darstellung) ---------- */

export function rechneErgebnis(st: PlanerZustand, tier: StufeId) {
  const full = plan(st, tier, {}).total, mn = minTotal(st, tier);
  const bMin = Math.ceil(mn.total / 50) * 50, bMax = Math.max(bMin, Math.ceil(full / 50) * 50);
  const budgetOn = st.budget != null && st.budget < full && bMax > bMin;
  const fr = budgetOn ? fit(st, tier, st.budget!, st.bskip || []) : null;
  const sv = fr ? fr.st : st;
  const r = compute(sv), comps = fr ? fr.comps : components(r, sv, tier);
  const total = fr ? fr.total : full;
  const wList = fr ? fr.wcomps : waterComps(r, sv, tier, {});
  const wTotal = Math.round(wList.reduce((a, x) => a + x.cost, 0)), eTotal = total - wTotal;
  const W = waterModel(r, sv), W0 = waterModel(compute({ ...st, _noAdv: true }), st);
  const r0 = fr ? compute({ ...st, _noAdv: true }) : r, comps0 = fr ? components(r0, st, tier, {}) : comps;
  const katalog = bMax > bMin ? fit(st, tier, -1, []).applied : [];
  return { full, mn, bMin, bMax, budgetOn, fr, sv, r, comps, total, wList, wTotal, eTotal, W, W0, r0, comps0, katalog };
}
export type ErgebnisDaten = ReturnType<typeof rechneErgebnis>;

/* ---------- Fahrzeugnamen und Sprinter-Wahl ---------- */

/** Der bisherige Eintrag `sprinter` steht für den Crafter. Der Kern bleibt unverändert, nur die Anzeige heißt anders. */
const ANZEIGE: Record<string, { n: string; d: string }> = { sprinter: { n: "VW Crafter / MAN TGE", d: "Kastenwagen" } };
export const fahrzeugTitel = (v: Pick<Fahrzeug, "id" | "n">) => ANZEIGE[v.id]?.n ?? v.n;
export const fahrzeugZusatz = (v: Pick<Fahrzeug, "id" | "d">) => ANZEIGE[v.id]?.d ?? v.d;

/** Setzt eine Sprinter-Kombination: Variante und Dach des Rechenkerns folgen daraus. */
export function mitKombi(st: PlanerZustand, kombi: string): PlanerZustand {
  const k = gibtEs(kombi) ? kombi : STANDARD_KOMBI, variant = kernVariante(k);
  const neu = { ...st, vehicle: SPRINTER_ID, kombi: k, variant, roof: kernDach(k) };
  // andere Größenklasse oder Länge: Grundriss und Platzierung passen nicht mehr
  return st.vehicle === SPRINTER_ID && st.variant === variant ? neu : ohnePlatz({ ...neu, layout: klasseVon(neu) === klasseVon(st) && st.vehicle === SPRINTER_ID ? st.layout : null });
}
/** Unterzeile unter dem Fahrzeugnamen: beim Sprinter die Kombination, sonst die Variante. */
export function variantenTitel(st: PlanerZustand): string {
  if (st.vehicle === SPRINTER_ID) return kombiName(st.kombi ?? STANDARD_KOMBI);
  return VEHICLES.find((x) => x.id === st.vehicle)?.variants.find((x) => x.id === st.variant)?.n ?? "";
}
