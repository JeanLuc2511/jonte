"use client";

import { staffel, szene } from "@/lib/energie/ablauf";
import type { Einbau } from "@/lib/energie/kabelwege";
import type { Auswahl } from "../teile";
import { FARBE, Quader } from "./weich";

/** Solarmodule legen sich aufs Dach – so viele, wie der Rechenkern ausgibt (`mods`), mit Abstand zu Dachfenstern. */
export function Solar({ e, t, sichtbar, karosserie, auswahl, onAuswahl }: {
  e: Einbau; t: number; sichtbar: boolean; karosserie: boolean; auswahl: Auswahl; onAuswahl: (a: Auswahl) => void;
}) {
  const s = szene("reise"), an = auswahl?.art === "teil" && auswahl.id === "sol";
  return (
    <group>
      {e.dachteile.map((d, i) => (
        <Quader key={`d${i}`} a={[d.k.x0, d.k.y0, d.k.z0]} b={[d.k.x1, d.k.y1, d.k.z1]} farbe={d.art === "fenster" ? FARBE.glas : FARBE.unterbau} opaz={karosserie ? 1 : 0} kanten />
      ))}
      {e.module.map((k, i) => {
        const da = t >= staffel(s.von + 0.4, s.bis - 0.3, i, e.module.length, 0.4), hoch = da ? 0 : 1.1;
        return (
          <Quader key={`m${i}`} a={[k.x0, k.y0 + hoch, k.z0]} b={[k.x1, k.y1 + hoch, k.z1]} farbe="#1f2c4d" opaz={da && sichtbar ? 1 : 0} kanten="#9fb3d9" hervor={an}
            onClick={(ev) => { ev.stopPropagation(); onAuswahl(an ? null : { art: "teil", id: "sol" }); }} />
        );
      })}
    </group>
  );
}
