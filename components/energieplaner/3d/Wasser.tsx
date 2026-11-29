"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { TubeGeometry, type Mesh } from "three";
import { anteil, staffel, szene } from "@/lib/energie/ablauf";
import type { WasserEinbau, WasserLeitung } from "@/lib/energie/kabelwege";
import type { Auswahl } from "../teile";
import { kurve } from "./Kabel";
import { Schild } from "./Technik";
import { FARBE, Quader } from "./weich";

const FARBEN = { frisch: FARBE.wasser, warm: "#ff8a5c", ab: FARBE.abwasser };
const RADIAL = 5;

function Schlauch({ l, ziel, sichtbar, hervor }: { l: WasserLeitung; ziel: number; sichtbar: boolean; hervor: boolean }) {
  const netz = useRef<Mesh>(null), stand = useRef(0);
  const schluessel = l.punkte.map((p) => p.map((n) => n.toFixed(3)).join(",")).join(";");
  const { geo, segs } = useMemo(() => {
    const weg = kurve(l.punkte), n = Math.max(8, Math.min(72, Math.round(weg.getLength() * 11)));
    return { geo: new TubeGeometry(weg, n, 0.013, RADIAL, false), segs: n };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- der Schlüssel fasst die Punkte zusammen
  }, [schluessel]);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame((_, dt) => {
    stand.current += (ziel - stand.current) * Math.min(1, dt * 12);
    geo.setDrawRange(0, Math.round(stand.current * segs) * RADIAL * 6);
    if (netz.current) netz.current.visible = sichtbar && stand.current > 0.01;
  });
  const farbe = hervor ? FARBE.lila : FARBEN[l.art];
  return (
    <mesh ref={netz} geometry={geo} raycast={() => null}>
      <meshStandardMaterial color={farbe} emissive={farbe} emissiveIntensity={hervor ? 0.9 : 0.25} roughness={0.5} />
    </mesh>
  );
}

/** Wasser: Tanks an ihren Plätzen, Schläuche in Blau (frisch), Orange (warm) und Grau (Abwasser). */
export function Wasser({ w, t, sichtbar, auswahl, onAuswahl }: { w: WasserEinbau; t: number; sichtbar: boolean; auswahl: Auswahl; onAuswahl: (a: Auswahl) => void }) {
  const s = szene("wasser"), gewaehlt = auswahl?.art === "teil" ? auswahl.id : null;
  const n = w.leitungen.length, d = (s.bis - s.von - 0.7) / Math.max(1, n);
  return (
    <group>
      {w.teile.map((x, i) => {
        const da = t >= staffel(s.von + 0.1, s.von + 0.5, i, w.teile.length, 0.2), an = gewaehlt === x.id;
        return (
          <group key={x.id}>
            <Quader a={[x.k.x0, x.k.y0, x.k.z0]} b={da ? [x.k.x1, x.k.y1, x.k.z1] : [x.k.x1, x.k.y0, x.k.z1]} farbe={x.farbe} opaz={da && sichtbar ? 0.88 : 0} kanten hervor={an} ausBoden
              onClick={(ev) => { ev.stopPropagation(); onAuswahl(an ? null : { art: "teil", id: x.id }); }} />
            {da && sichtbar && an && <Schild pos={[(x.k.x0 + x.k.x1) / 2, x.k.y1 + 0.08, (x.k.z0 + x.k.z1) / 2]}>{x.name}</Schild>}
          </group>
        );
      })}
      {w.leitungen.map((l, i) => (
        <Schlauch key={l.name} l={l} ziel={anteil(t, s.von + 0.5 + i * d, d * 1.5)} sichtbar={sichtbar} hervor={gewaehlt === "wpipe"} />
      ))}
    </group>
  );
}
