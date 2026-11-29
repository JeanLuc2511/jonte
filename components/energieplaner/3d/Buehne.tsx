"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";
import { anteil, szeneBei, weich } from "@/lib/energie/ablauf";
import { masseFuer, type Masse } from "@/lib/energie/geometrie";
import type { Ergebnis, PlanerZustand } from "@/lib/energie/kern";
import { Innenausbau } from "./Innenausbau";
import { Kamera } from "./Kamera";
import { Karosserie } from "./Karosserie";
import { Weich } from "./weich";

export interface BuehneProps {
  st: PlanerZustand;
  /** Ergebnis des Rechenkerns – das Modell zeigt nur, was er ausgibt */
  r: Ergebnis | null;
  /** Planer-Schritt 0…6 */
  szene: number;
  /** Zeit auf der Aufbau-Zeitleiste in Sekunden */
  fortschritt: number;
  /** „Aufbau abspielen“ läuft: Kamera folgt den Szenen */
  spielt?: boolean;
  /** Entwickler-Modus (?dev=1): Dreiecke zählen, Kabellängen vergleichen */
  dev?: boolean;
}

declare global { interface Window { __ccInfo?: Record<string, unknown> } }

function Zaehler() {
  useFrame(({ gl }) => { window.__ccInfo = { ...window.__ccInfo, dreiecke: gl.info.render.triangles, aufrufe: gl.info.render.calls }; });
  return null;
}

function Wagen({ m, t, szene, spielt, r, st }: { m: Masse; t: number; szene: number; spielt: boolean; r: Ergebnis | null; st: PlanerZustand }) {
  const rollt = useRef<Group>(null);
  // Der Wagen rollt ins Bild: beim ersten Erscheinen und am Anfang von „Aufbau abspielen“
  const versatz = spielt ? (1 - weich(anteil(t, 0.1, 1.6))) * 7 : 0;
  const schnitt = t > 3.05;
  const ansicht = spielt ? szeneBei(t).kamera : szene;
  return (
    <>
      <Kamera m={m} ansicht={ansicht} technikX={r ? r.techPos : null} />
      <Weich pos={[0, m.boden, 0]}>
        <Weich pos={[versatz, 0, 0]} start={{ pos: [7, 0, 0] }} tempo={spielt ? 0.05 : 0.45}>
          <group ref={rollt}>
            <Karosserie m={m} schnitt={schnitt} rollt={rollt} />
            {r && <Innenausbau m={m} r={r} st={st} t={t} sichtbar />}
          </group>
        </Weich>
      </Weich>
    </>
  );
}

/** 3D-Bühne. Bekommt nur (st, r, szene, fortschritt) und rechnet daraus das Bild: gleiche Eingabe, gleiches Bild. */
export default function Buehne({ st, r, szene, fortschritt, spielt = false, dev }: BuehneProps) {
  const m = masseFuer(st);
  return (
    <Canvas dpr={[1, 1.75]} camera={{ fov: 32, near: 0.2, far: 90, position: [-7, 3.4, 7] }} gl={{ antialias: true, powerPreference: "high-performance" }}>
      <color attach="background" args={["#1e1409"]} />
      <hemisphereLight args={["#fff6dc", "#3a2c1c", 1.15]} />
      <directionalLight position={[-4, 9, 6]} intensity={1.7} color="#fff3d6" />
      <directionalLight position={[6, 4, -5]} intensity={0.45} color="#c1a2e5" />
      <gridHelper args={[60, 60, "#4a3a26", "#33271a"]} position={[0, 0, 0]} />
      {m && <Wagen key={m.familie} m={m} t={fortschritt} szene={szene} spielt={spielt} r={r} st={st} />}
      {dev && <Zaehler />}
    </Canvas>
  );
}
