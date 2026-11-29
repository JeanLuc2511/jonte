/**
 * Energieplaner – aus der Maßtabelle werden die Maße fürs 3D-Modell.
 *
 * Koordinaten (Meter): Ursprung am Laderaumboden, Trennwand zum Fahrerhaus, Fahrerseite.
 *  x: von der Trennwand nach hinten bis zur Hecktür   (Anteil × Laderaumlänge)
 *  z: von der Fahrerseite zur Beifahrerseite          (Anteil × Laderaumbreite)
 *  y: nach oben ab Laderaumboden
 * Das Fahrerhaus liegt bei negativem x.
 */
import { HECK_DICKE, masseVon, type Front } from "@/lib/daten/energie-fahrzeuge";
import { ROOFS, VEHICLES } from "./daten";
import type { PlanerZustand } from "./kern";

export interface Masse {
  /** Schlüssel für Übergänge: wechselt die Familie, wird überblendet statt gemorpht */
  familie: string; front: Front;
  /** Laderaum innen: Länge, Breite, Höhe */
  L: number; B: number; H: number;
  /** Seitenwand-, Dach- und Heckstärke */
  wand: number; dach: number; heck: number;
  /** Laderaumboden über der Fahrbahn */
  boden: number;
  /** Länge von Front bis Trennwand, Dachhöhe des Fahrerhauses über dem Laderaumboden */
  vorn: number; kabH: number;
  /** Achsen (x) und Radradius */
  achseH: number; achseV: number; radR: number;
  /** Radkasten im Laderaum: Beginn, Länge, Höhe, Breite je Seite */
  rkX: number; rkL: number; rkH: number; rkB: number;
  /** Schiebetür Beifahrerseite: Beginn und Breite */
  tuerX: number; tuerB: number;
  /** Aufstelldach (VW Bus): Dach klappt vorne hoch */
  aufstell: boolean;
  /** true, wenn die Zeile aus der Maßtabelle stammt; sonst aus `lint` geschätzt */
  ausTabelle: boolean;
}

/** Innenhöhen, wenn keine Tabellenzeile da ist (Schätzung je Dachart). */
const HOEHE: Record<string, number> = { normal: 1.4, hoch: 1.9, aufstell: 1.4, h1: 1.65, h2: 1.9, h3: 2.1, super: 2.25 };

export function masseFuer(st: Pick<PlanerZustand, "vehicle" | "variant" | "roof">): Masse | null {
  const veh = VEHICLES.find((v) => v.id === st.vehicle); if (!veh) return null;
  const vr = veh.variants.find((v) => v.id === st.variant) ?? veh.variants[Math.min(1, veh.variants.length - 1)];
  const roof = (ROOFS.find((r) => r.id === st.roof && r.fam === veh.fam) ?? ROOFS.find((r) => r.fam === veh.fam)!).id;
  const t = masseVon(veh.id, vr.id);
  if (t) {
    const d = t.daecher.find((x) => x.id === roof) ?? t.daecher[0];
    const L = t.laderaumLaenge.m, B = t.laderaumBreite.m, achseH = L + HECK_DICKE - t.ueberhangHinten.m;
    const H = d.innenhoehe.m, boden = t.bodenhoehe.m;
    return {
      familie: veh.id, front: t.front, L, B, H,
      wand: Math.max(0.05, (t.breiteAussen.m - B) / 2), dach: Math.max(0.04, Math.min(0.09, d.gesamthoehe.m - H - boden)), heck: HECK_DICKE, boden,
      vorn: t.fahrerhausLaenge.m, kabH: Math.min(t.fahrerhausHoehe.m, H + 0.05),
      achseH, achseV: achseH - t.radstand.m, radR: t.raddurchmesser.m / 2,
      rkX: t.radkastenStart.m, rkL: t.radkastenLaenge.m, rkH: t.radkastenHoehe.m, rkB: Math.max(0.05, (B - t.breiteZwischenRadkaesten.m) / 2),
      tuerX: t.schiebetuer.x.m, tuerB: t.schiebetuer.breite.m, aufstell: roof === "aufstell", ausTabelle: true,
    };
  }
  /* Keine Tabellenzeile („anderes Fahrzeug“): neutraler Wagen aus der Laderaumlänge des Rechenkerns */
  const bus = veh.fam === "bus", L = vr.lint, B = bus ? 1.7 : 1.8, H = HOEHE[roof] ?? 1.9;
  const vorn = bus ? 2.25 : 2.35, ueberhang = bus ? 0.95 : Math.min(1.9, 1.0 + Math.max(0, L - 3.8)), achseH = L + HECK_DICKE - ueberhang;
  const radstand = vorn + achseH - (bus ? 0.9 : 1.0), radR = bus ? 0.33 : 0.35;
  return {
    familie: veh.id, front: "neutral", L, B, H, wand: 0.12, dach: 0.05, heck: HECK_DICKE, boden: bus ? 0.56 : 0.6,
    vorn, kabH: Math.min(bus ? 1.42 : 1.85, H + 0.05), achseH, achseV: achseH - radstand, radR,
    rkX: achseH - radR - 0.08, rkL: radR * 2 + 0.16, rkH: 0.3, rkB: bus ? 0.22 : 0.2,
    tuerX: 0.12, tuerB: bus ? 1.0 : 1.25, aufstell: roof === "aufstell", ausTabelle: false,
  };
}

/** Gesamtlänge des Wagens (Front bis Heck) – für Kameraabstand. */
export const gesamtLaenge = (m: Masse) => m.vorn + m.L + m.heck;
