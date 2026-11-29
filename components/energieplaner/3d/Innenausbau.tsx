"use client";

import type { ReactNode } from "react";
import { staffel, szene } from "@/lib/energie/ablauf";
import type { Zone } from "@/lib/energie/daten";
import { bettHoehe, technikFach, zoneFlaeche, type Masse } from "@/lib/energie/geometrie";
import type { Ergebnis, PlanerZustand } from "@/lib/energie/kern";
import { FARBE, Quader, type V3 } from "./weich";

const AUFBAU = szene("aufbau");
/** Wann welches Stück des Ausbaus erscheint */
export const ZEIT = { daemmung: AUFBAU.von + 0.3, boden: AUFBAU.von + 0.9, moebelVon: AUFBAU.von + 1.4, moebelBis: AUFBAU.bis - 0.2 };

/**
 * Möbel aus den Grundrissen: jede Zone aus `layout.zones` wird ein Block, Grundfläche aus Anteil × Laderaummaß,
 * Höhe nach Typ. Wechselt der Grundriss, fahren die Blöcke an ihre neuen Plätze.
 */
export function Innenausbau({ m, r, st, t, sichtbar, ohneBoden }: {
  m: Masse; r: Ergebnis; st: PlanerZustand; t: number; sichtbar: boolean;
  /** Karosserie bringt Boden und Innenblech selbst mit (Sprinter aus der Werkstatt) */
  ohneBoden?: boolean;
}) {
  const lay = r.layout, { L, B, H } = m;
  const opaz = !sichtbar ? 0 : t >= szene("technik").von ? 0.28 : t >= szene("platzierung").von ? 0.5 : 1;
  const zaehler: Record<string, number> = {};
  const moebel = lay.zones.filter((z) => z[0] !== "technik");
  const teile: ReactNode[] = [];

  moebel.forEach((z, k) => {
    const typ = z[0], nr = (zaehler[typ] = (zaehler[typ] ?? 0) + 1), id = `${typ}${nr}`;
    const da = t >= staffel(ZEIT.moebelVon, ZEIT.moebelBis, k, moebel.length, 0.5);
    const f = zoneFlaeche(m, z), s = 0.012;
    const x0 = f.x0 + s, x1 = f.x1 - s, z0 = f.z0 + s, z1 = f.z1 - s;
    const anFahrer = z[3] <= 0.03, anBeifahrer = z[4] >= 0.97;
    /** Quader, der erst flach am Boden liegt und dann hochwächst */
    const q = (key: string, a: V3, b: V3, farbe: string, o = 1, kanten: boolean | string = true) => {
      const boden = Math.min(a[1], b[1]);
      teile.push(<Quader key={`${id}-${key}`} a={da ? a : [a[0], boden, a[2]]} b={da ? b : [b[0], boden, b[2]]} farbe={farbe} opaz={da ? opaz * o : 0} kanten={kanten} ausBoden />);
    };

    if (typ === "kueche") {
      q("korpus", [x0, 0.04, z0], [x1, 0.9, z1], FARBE.holz);
      q("platte", [x0 - 0.01, 0.9, z0], [x1 + 0.01, 0.935, z1 + 0.02], FARBE.holzDunkel);
      const lx = x1 - x0;
      q("spuele", [x0 + lx * 0.12, 0.93, z0 + 0.1], [x0 + lx * 0.12 + Math.min(0.38, lx * 0.3), 0.945, Math.min(z1 - 0.06, z0 + 0.42)], "#59606a", 1, false);
      q("kocher", [x0 + lx * 0.58, 0.93, z0 + 0.1], [x0 + lx * 0.58 + Math.min(0.42, lx * 0.3), 0.945, Math.min(z1 - 0.06, z0 + 0.42)], "#2b241d", 1, false);
      if (H >= 1.8 && (anFahrer || anBeifahrer)) {
        const oz0 = anFahrer ? z0 : z1 - 0.3, oz1 = anFahrer ? z0 + 0.3 : z1;
        q("oben", [x0, 1.48, oz0], [x1, Math.min(H - 0.04, 1.84), oz1], FARBE.holz);
      }
    } else if (typ === "sitz") {
      if (anFahrer && anBeifahrer && x1 - x0 > 1.1) {
        /* Dinette: zwei Bänke quer, Tisch dazwischen */
        const t0 = 0.48;
        q("bank1", [x0, 0.04, z0], [x0 + t0, 0.45, z1], FARBE.polster);
        q("lehne1", [x0, 0.45, z0], [x0 + 0.1, 0.92, z1], FARBE.polster);
        q("bank2", [x1 - t0, 0.04, z0], [x1, 0.45, z1], FARBE.polster);
        q("lehne2", [x1 - 0.1, 0.45, z0], [x1, 0.92, z1], FARBE.polster);
        const mx = (x0 + x1) / 2, tz0 = B * 0.12, tz1 = B * 0.62;
        q("tisch", [mx - 0.3, 0.7, tz0], [mx + 0.3, 0.735, tz1], FARBE.holzDunkel);
        q("bein", [mx - 0.03, 0.04, (tz0 + tz1) / 2 - 0.03], [mx + 0.03, 0.7, (tz0 + tz1) / 2 + 0.03], FARBE.unterbau, 1, false);
      } else {
        q("bank", [x0, 0.04, z0], [x1, 0.45, z1], FARBE.polster);
        if (anFahrer) q("lehne", [x0, 0.45, z0], [x1, 0.9, z0 + 0.1], FARBE.polster);
        else if (anBeifahrer) q("lehne", [x0, 0.45, z1 - 0.1], [x1, 0.9, z1], FARBE.polster);
        else q("lehne", [x0, 0.45, z0], [x0 + 0.1, 0.9, z1], FARBE.polster);
      }
    } else if (typ === "bett") {
      const oben = Math.min(bettHoehe(r.cls, lay, z as Zone), H - 0.75);
      const offen = oben > 0.7;
      if (!offen) q("korpus", [x0, 0.04, z0], [x1, oben - 0.16, z1], FARBE.holz);
      q("platte", [x0, oben - 0.16, z0], [x1, oben - 0.11, z1], FARBE.holzDunkel);
      q("matratze", [x0 + 0.02, oben - 0.11, z0 + 0.02], [x1 - 0.02, oben, z1 - 0.02], FARBE.matratze);
      const laengs = x1 - x0 >= z1 - z0;
      if (laengs) q("kissen", [x1 - 0.42, oben, z0 + 0.08], [x1 - 0.08, oben + 0.07, z1 - 0.08], "#ffffff", 1, false);
      else q("kissen", [x0 + 0.08, oben, z0 + 0.08], [x1 - 0.08, oben + 0.07, z0 + 0.42], "#ffffff", 1, false);
    } else if (typ === "bad") {
      q("kabine", [x0, 0.04, z0], [x1, H - 0.04, z1], FARBE.bad, 0.92);
      const tz = anBeifahrer ? z0 - 0.008 : z1 + 0.008;
      q("tuer", [x0 + 0.08, 0.1, Math.min(tz, tz + 0.012)], [x1 - 0.08, Math.min(H - 0.14, 1.85), Math.max(tz, tz + 0.012)], "#b9c3c8", 1, false);
    } else if (typ === "garage") {
      q("raum", [x0, 0.04, z0], [x1, 0.95, z1], FARBE.gelb, 0.07, FARBE.kanteHell);
    }
  });

  /* Technikfach: offenes Fach, leuchtet bei der Platzierung. Gefüllt wird es von <Technik /> */
  const fach = technikFach(m, lay, r.techPos, st.place);
  const fachDa = t >= ZEIT.moebelBis - 0.3, leuchtet = t >= szene("platzierung").von - 0.01 && t < szene("reise").von;

  return (
    <group>
      {/* Dämmung an Wand und Boden, dann der Holzboden */}
      {!ohneBoden && <>
      <Quader a={[0.01, 0, 0.001]} b={[L - 0.01, t >= ZEIT.daemmung ? H - 0.01 : 0, 0.03]} farbe="#4a4640" opaz={sichtbar && t >= ZEIT.daemmung ? 1 : 0} ausBoden />
      <Quader a={[0.01, 0, 0.03]} b={[L - 0.01, 0.022, B - 0.01]} farbe="#4a4640" opaz={sichtbar && t >= ZEIT.daemmung ? 1 : 0} />
      <Quader a={[0.01, 0.022, 0.03]} b={[t >= ZEIT.boden ? L - 0.01 : 0.02, 0.04, B - 0.01]} farbe={FARBE.holz} opaz={sichtbar && t >= ZEIT.boden ? 1 : 0} kanten />
      </>}
      {teile}
      {fach && (
        <Quader a={[fach.x0, fach.y0, fach.z0]} b={[fach.x1, fachDa ? fach.y1 : fach.y0, fach.z1]} farbe={FARBE.lila}
          opaz={sichtbar && fachDa ? (leuchtet ? 0.45 : 0.14) : 0} leucht={leuchtet ? 0.9 : 0} kanten={FARBE.lilaHell} kantenOpaz={sichtbar && fachDa ? 1 : 0} ausBoden />
      )}
    </group>
  );
}
