"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import type { Group } from "three";
import { ALLE_EBENEN, anteil, szene as szeneVon, szeneBei, weich, type Ebenen } from "@/lib/energie/ablauf";
import { masseFuer, type Masse } from "@/lib/energie/geometrie";
import { einbau } from "@/lib/energie/kabelwege";
import type { Ergebnis, PlanerZustand } from "@/lib/energie/kern";
import type { Auswahl } from "../teile";
import { Innenausbau } from "./Innenausbau";
import { Kabel } from "./Kabel";
import { Kamera } from "./Kamera";
import { Karosserie } from "./Karosserie";
import { Solar } from "./Solar";
import { Geraete, Technik } from "./Technik";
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
  ebenen?: Ebenen;
  /** Auswahl, gekoppelt mit Stückliste und Kabeltabelle */
  auswahl?: Auswahl;
  onAuswahl?: (a: Auswahl) => void;
}

declare global { interface Window { __ccInfo?: Record<string, unknown> } }

function Zaehler() {
  useFrame(({ gl }) => { window.__ccInfo = { ...window.__ccInfo, dreiecke: gl.info.render.triangles, aufrufe: gl.info.render.calls }; });
  return null;
}

function Wagen({ m, t, szene, spielt, r, st, ebenen, auswahl, onAuswahl, dev }: {
  m: Masse; t: number; szene: number; spielt: boolean; r: Ergebnis | null; st: PlanerZustand;
  ebenen: Ebenen; auswahl: Auswahl; onAuswahl: (a: Auswahl) => void; dev?: boolean;
}) {
  const rollt = useRef<Group>(null);
  const e = useMemo(() => (r ? einbau(m, r, st) : null), [m, r, st]);
  // Ab der Technik-Szene wird das Fahrerhaus durchsichtig, damit man die Leitung zur Starterbatterie sieht
  const hausOpaz = t >= szeneVon("technik").von ? 0.3 : 1;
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
            <Karosserie m={m} schnitt={schnitt} rollt={rollt} sichtbar={ebenen.karosserie} hausOpaz={hausOpaz} />
            {r && <Innenausbau m={m} r={r} st={st} t={t} sichtbar={ebenen.moebel} />}
            {e && (
              <>
                <Solar e={e} t={t} sichtbar={ebenen.solar} karosserie={ebenen.karosserie} auswahl={auswahl} onAuswahl={onAuswahl} />
                <Technik e={e} t={t} auswahl={auswahl} onAuswahl={onAuswahl} />
                <Geraete e={e} t={t} auswahl={auswahl} onAuswahl={onAuswahl} />
                <Kabel e={e} t={t} ebenen={ebenen} auswahl={auswahl} onAuswahl={onAuswahl} dev={dev} />
              </>
            )}
          </group>
        </Weich>
      </Weich>
    </>
  );
}

/** 3D-Bühne. Bekommt nur (st, r, szene, fortschritt) und rechnet daraus das Bild: gleiche Eingabe, gleiches Bild. */
const NICHTS = () => {};

export default function Buehne({ st, r, szene, fortschritt, spielt = false, dev, ebenen = ALLE_EBENEN, auswahl = null, onAuswahl = NICHTS }: BuehneProps) {
  const { vehicle, variant, roof } = st;
  const m = useMemo(() => masseFuer({ vehicle, variant, roof }), [vehicle, variant, roof]);
  return (
    <Canvas onPointerMissed={() => onAuswahl(null)} dpr={[1, 1.75]} camera={{ fov: 32, near: 0.2, far: 90, position: [-7, 3.4, 7] }} gl={{ antialias: true, powerPreference: "high-performance" }}>
      <color attach="background" args={["#1e1409"]} />
      <hemisphereLight args={["#fff6dc", "#3a2c1c", 1.15]} />
      <directionalLight position={[-4, 9, 6]} intensity={1.7} color="#fff3d6" />
      <directionalLight position={[6, 4, -5]} intensity={0.45} color="#c1a2e5" />
      <gridHelper args={[60, 60, "#4a3a26", "#33271a"]} position={[0, 0, 0]} />
      {m && <Wagen key={m.familie} m={m} t={fortschritt} szene={szene} spielt={spielt} r={r} st={st} ebenen={ebenen} auswahl={auswahl} onAuswahl={onAuswahl} dev={dev} />}
      {dev && <Zaehler />}
    </Canvas>
  );
}
