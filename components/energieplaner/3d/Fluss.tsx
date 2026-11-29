"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Object3D, SphereGeometry, type InstancedMesh, type Vector3 } from "three";
import { szene, type Ebenen } from "@/lib/energie/ablauf";
import type { Einbau } from "@/lib/energie/kabelwege";
import { kurve } from "./Kabel";

const KUGEL = new SphereGeometry(1, 8, 6), HILF = new Object3D(), MAX = 160;

/** Stromfluss: Punkte wandern von der Quelle zum Ziel, sobald alle Leitungen liegen. */
export function Fluss({ e, t, ebenen }: { e: Einbau; t: number; ebenen: Ebenen }) {
  const netz = useRef<InstancedMesh>(null);
  const bahnen = useMemo(() => e.leitungen.map((l) => {
    const weg = kurve(l.punkte), len = weg.getLength();
    return { gruppe: l.gruppe, len, punkte: weg.getSpacedPoints(Math.max(8, Math.round(len * 10))) as Vector3[], anzahl: Math.max(1, Math.min(7, Math.round(len * 1.1))), radius: l.radius + 0.012 };
  }), [e]);
  const an = t >= szene("strom").von;
  useEffect(() => { if (netz.current && !an) { netz.current.count = 0; } }, [an]);
  useFrame(({ clock }) => {
    const m = netz.current; if (!m) return;
    if (!an) { m.count = 0; return; }
    let i = 0; const zeit = clock.elapsedTime;
    for (const b of bahnen) {
      if (!ebenen[b.gruppe]) continue;
      for (let k = 0; k < b.anzahl && i < MAX; k++) {
        const u = ((zeit * 0.9) / b.len + k / b.anzahl) % 1, f = u * (b.punkte.length - 1), j = Math.floor(f);
        HILF.position.lerpVectors(b.punkte[j], b.punkte[Math.min(j + 1, b.punkte.length - 1)], f - j);
        HILF.scale.setScalar(b.radius); HILF.updateMatrix(); m.setMatrixAt(i++, HILF.matrix);
      }
    }
    m.count = i; m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={netz} args={[KUGEL, undefined, MAX]} raycast={() => null} frustumCulled={false}>
      <meshBasicMaterial color="#fffbe6" />
    </instancedMesh>
  );
}
