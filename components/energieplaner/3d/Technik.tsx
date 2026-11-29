"use client";

import { Html } from "@react-three/drei";
import { staffel, szene } from "@/lib/energie/ablauf";
import type { Kasten } from "@/lib/energie/geometrie";
import type { Einbau } from "@/lib/energie/kabelwege";
import type { Auswahl } from "../teile";
import { FARBE, Quader, type V3 } from "./weich";

const A = (k: Kasten): V3 => [k.x0, k.y0, k.z0], B = (k: Kasten): V3 => [k.x1, k.y1, k.z1];
const flach = (k: Kasten): V3 => [k.x1, k.y0, k.z1];
const mitte = (k: Kasten): V3 => [(k.x0 + k.x1) / 2, k.y1 + 0.06, (k.z0 + k.z1) / 2];

export function Schild({ pos, children }: { pos: V3; children: React.ReactNode }) {
  return (
    <Html position={pos} center zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
      <span className="block whitespace-nowrap border border-[var(--yellow-400)] bg-[var(--earth-950)] px-2 py-1 font-condensed text-[12px] font-bold uppercase tracking-[0.08em] text-[var(--yellow-400)]">{children}</span>
    </Html>
  );
}

/** Technik im Fach: Batterie, Sammelschiene, Hauptsicherung, Laderegler, Booster, Wechselrichter, Wandler. */
export function Technik({ e, t, auswahl, onAuswahl }: { e: Einbau; t: number; auswahl: Auswahl; onAuswahl: (a: Auswahl) => void }) {
  const bestand = szene("bestand"), technik = szene("technik");
  const neue = e.teile.filter((x) => !x.vorhanden);
  const gewaehlt = auswahl?.art === "teil" ? auswahl.id : null;
  return (
    <group>
      {e.teile.map((x) => {
        const ab = x.vorhanden ? bestand.von + 0.15 : staffel(technik.von + 0.2, technik.bis - 0.2, neue.indexOf(x), neue.length, 0.4);
        const da = t >= ab, an = gewaehlt === x.id;
        return (
          <group key={x.id}>
            <Quader a={A(x.k)} b={da ? B(x.k) : flach(x.k)} farbe={x.vorhanden ? FARBE.grau : x.farbe} opaz={da ? 1 : 0} kanten hervor={an} ausBoden
              onClick={(ev) => { ev.stopPropagation(); onAuswahl(an ? null : { art: "teil", id: x.id }); }} />
            {da && x.vorhanden && (an || (t >= bestand.von && t < bestand.bis)) && <Schild pos={mitte(x.k)}>Schon da</Schild>}
            {da && an && !x.vorhanden && <Schild pos={mitte(x.k)}>{x.name}</Schild>}
          </group>
        );
      })}
      {/* Starterbatterie im Fahrerhaus */}
      <Quader a={A(e.starter)} b={B(e.starter)} farbe="#6f7780" kanten />
    </group>
  );
}

/** Verbraucher an ihren Plätzen: Kühlschrank in der Küche, Licht an der Decke, Pumpe am Tank, Heizung unter dem Sitz. */
export function Geraete({ e, t, auswahl, onAuswahl }: { e: Einbau; t: number; auswahl: Auswahl; onAuswahl: (a: Auswahl) => void }) {
  const g = szene("geraete");
  const kabel = auswahl?.art === "kabel" ? auswahl.index : -2;
  return (
    <group>
      {e.geraete.map((x, i) => {
        const da = t >= staffel(g.von + 0.2, g.bis - 0.3, i, e.geraete.length, 0.3);
        const index = e.leitungen.find((l) => l.kabel?.nach === x.punkt)?.index ?? -2, an = index === kabel;
        const m: V3 = [(x.k.x0 + x.k.x1) / 2, (x.k.y0 + x.k.y1) / 2, (x.k.z0 + x.k.z1) / 2];
        return (
          <group key={x.punkt}>
            <Quader a={da ? A(x.k) : m} b={da ? B(x.k) : m} farbe={x.farbe} opaz={da ? 1 : 0} kanten hervor={an} leucht={x.leuchtet ? 0.9 : 0} leuchtFarbe="#fde58b" tempo={0.12}
              onClick={(ev) => { ev.stopPropagation(); onAuswahl(an ? null : { art: "kabel", index }); }} />
            {da && an && <Schild pos={mitte(x.k)}>{x.name}</Schild>}
          </group>
        );
      })}
      {e.steckdose && <Quader a={A(e.steckdose)} b={B(e.steckdose)} farbe="#ffffff" opaz={t >= g.bis - 0.3 ? 1 : 0} kanten />}
      {e.aussendose && <Quader a={A(e.aussendose)} b={B(e.aussendose)} farbe={FARBE.solar} opaz={t >= szene("reise").bis - 0.3 ? 1 : 0} kanten hervor={auswahl?.art === "teil" && auswahl.id === "extsock"} />}
    </group>
  );
}
