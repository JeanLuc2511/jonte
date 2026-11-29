"use client";

import { useGLTF } from "@react-three/drei";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo } from "react";
import type { Group } from "three";
import type { Uhr } from "@/lib/energie/ablauf";
import { SPRINTER_GLB } from "@/lib/energie/sprinter";
import { Bemassung } from "./Bemassung";
import { SprinterAufbau } from "./sprinter-aufbau";

/**
 * Der Sprinter aus der Werkstatt: Teile aus `karosserie.glb`, gesetzt nach `aufbau.json`.
 * Wechselt die Kombination, gleiten Heck und Hinterachse, Wandfelder wachsen aus der Fuge, das Dach fährt hoch.
 * Dazu die Show nach der Uhr: Auftritt, Türen, Aufsägen. Die Mechanik steckt in `SprinterAufbau`.
 */
export function Sprinter({ kombi, uhr, hoch, rollt, nick, sichtbar, lack, ruhig, bemassung, wand }: {
  kombi: string; uhr: React.RefObject<Uhr>;
  /** Gruppen des Wagens: Höhe über der Fahrbahn, Rollen, Nicken */
  hoch: React.RefObject<Group | null>; rollt: React.RefObject<Group | null>; nick: React.RefObject<Group | null>;
  sichtbar: boolean; lack: string;
  /** reduzierte Bewegung: kein Auftritt, Wechsel ohne Animation */
  ruhig: boolean;
  /** Maßlinien zeigen */
  bemassung: boolean; wand: number;
}) {
  const { scene } = useGLTF(SPRINTER_GLB, false, true);
  const aufbau = useMemo(() => new SprinterAufbau(scene), [scene]);
  useEffect(() => () => aufbau.raeume(), [aufbau]);
  // nur die Kombination startet einen Übergang
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => aufbau.setze(kombi, ruhig), [aufbau, kombi]);
  useEffect(() => aufbau.setzeLack(lack), [aufbau, lack]);
  useFrame((_, dt) => aufbau.bild(Math.min(dt, 0.1), uhr.current.zeit, { hoch: hoch.current, rollt: rollt.current, nick: nick.current }, { ruhig, sichtbar }));

  const klick = (ev: ThreeEvent<MouseEvent>) => {
    const t = aufbau.tuerBeiTreffer(ev.intersections); if (!t || t.objekt !== ev.object) return;
    ev.stopPropagation(); aufbau.schalte(t.name);
  };
  const zeiger = (ev: ThreeEvent<PointerEvent>) => { document.body.style.cursor = aufbau.tuerBeiTreffer(ev.intersections) ? "pointer" : ""; };

  return (
    <>
      <primitive object={aufbau.gruppe} onClick={klick} onPointerMove={zeiger} onPointerOut={() => { document.body.style.cursor = ""; }} />
      <Bemassung live={aufbau.live} wand={wand} an={bemassung} ruhig={ruhig} />
    </>
  );
}
