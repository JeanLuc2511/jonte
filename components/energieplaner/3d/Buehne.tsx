"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type { Group } from "three";
import { ALLE_EBENEN, anteil, szene as szeneVon, weich, type Ebenen } from "@/lib/energie/ablauf";
import { masseFuer, type Masse } from "@/lib/energie/geometrie";
import { einbau, wasserEinbau } from "@/lib/energie/kabelwege";
import { waterModel, type Ergebnis, type PlanerZustand } from "@/lib/energie/kern";
import type { Auswahl } from "../teile";
import { Fluss } from "./Fluss";
import { Innenausbau } from "./Innenausbau";
import { Kabel } from "./Kabel";
import { Kamera } from "./Kamera";
import { Karosserie } from "./Karosserie";
import { Solar } from "./Solar";
import { Geraete, Technik } from "./Technik";
import { Wasser } from "./Wasser";
import { Stoff, Weich } from "./weich";

export interface BuehneProps {
  st: PlanerZustand;
  /** Ergebnis des Rechenkerns – das Modell zeigt nur, was er ausgibt */
  r: Ergebnis | null;
  /** Planer-Schritt 0…6 */
  szene: number;
  /** Zeit auf der Aufbau-Zeitleiste in Sekunden */
  fortschritt: number;
  /** Kamera-Ansicht (Standard: die des Schritts). Beim Abspielen folgt sie den Szenen. */
  ansicht?: number;
  /** Zeitleiste aktiv („Aufbau abspielen“): der Wagen rollt nach der Zeit ins Bild */
  leiste?: boolean;
  /** Entwickler-Modus (?dev=1): Dreiecke zählen, Kabellängen vergleichen */
  dev?: boolean;
  ebenen?: Ebenen;
  /** false hält das Rendern an (Bühne außerhalb des Bildschirms) */
  laeuft?: boolean;
  /** Liefert eine Funktion, die das aktuelle Bild als PNG-Daten-URL zurückgibt („Bild speichern“) */
  onBildgeber?: (hole: (() => string) | null) => void;
  /** Auswahl, gekoppelt mit Stückliste und Kabeltabelle */
  auswahl?: Auswahl;
  onAuswahl?: (a: Auswahl) => void;
}

declare global { interface Window { __ccInfo?: Record<string, unknown> } }

function Bildgeber({ melde }: { melde: (hole: (() => string) | null) => void }) {
  const gl = useThree((s) => s.gl), szene = useThree((s) => s.scene), kamera = useThree((s) => s.camera);
  useEffect(() => {
    // direkt nach dem Rendern auslesen – so braucht die Bühne keinen dauerhaft gehaltenen Zeichenpuffer
    melde(() => { gl.render(szene, kamera); return gl.domElement.toDataURL("image/png"); });
    return () => melde(null);
  }, [gl, szene, kamera, melde]);
  return null;
}

function Zaehler() {
  useFrame(({ gl }) => { window.__ccInfo = { ...window.__ccInfo, dreiecke: gl.info.render.triangles, aufrufe: gl.info.render.calls }; });
  return null;
}

/** Licht passend zur Reise: Sommer hell und warm, Winter kühl mit Schnee am Boden. */
function Umgebung({ trip, t }: { trip: string | null; t: number }) {
  const gilt = t >= szeneVon("reise").von - 0.01, winter = gilt && trip === "winter", kuehl = gilt && (trip === "winter" || trip === "langzeit");
  const sommer = gilt && (trip === "urlaub" || trip === "wochenende");
  return (
    <>
      <hemisphereLight args={[kuehl ? "#dfe9ff" : "#fff6dc", "#3a2c1c", sommer ? 1.3 : 1.1]} />
      <directionalLight position={winter ? [-7, 4, 5] : [-4, 9, 6]} intensity={sommer ? 2.0 : winter ? 1.3 : 1.6} color={kuehl ? "#e6efff" : "#fff3d6"} />
      <directionalLight position={[6, 4, -5]} intensity={0.45} color="#c1a2e5" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[1.5, 0.004, 0.9]} raycast={() => null}>
        <circleGeometry args={[11, 40]} />
        <Stoff farbe="#eef2f6" opaz={winter ? 0.92 : 0} rauh={1} glatt />
      </mesh>
    </>
  );
}

function Wagen({ m, t, ansicht, leiste, r, st, ebenen, auswahl, onAuswahl, dev }: {
  m: Masse; t: number; ansicht: number; leiste: boolean; r: Ergebnis | null; st: PlanerZustand;
  ebenen: Ebenen; auswahl: Auswahl; onAuswahl: (a: Auswahl) => void; dev?: boolean;
}) {
  const rollt = useRef<Group>(null);
  const e = useMemo(() => (r ? einbau(m, r, st) : null), [m, r, st]);
  const w = useMemo(() => (r && e ? wasserEinbau(m, r, st, waterModel(r, st), e) : null), [m, r, st, e]);
  // Ab der Technik-Szene wird das Fahrerhaus durchsichtig, damit man die Leitung zur Starterbatterie sieht
  const hausOpaz = t >= szeneVon("technik").von ? 0.3 : 1;
  // Der Wagen rollt ins Bild: beim ersten Erscheinen und am Anfang von „Aufbau abspielen“
  const versatz = leiste ? (1 - weich(anteil(t, 0.1, 1.6))) * 7 : 0;
  const schnitt = t > 3.05;
  return (
    <>
      <Kamera m={m} ansicht={ansicht} technikX={r ? r.techPos : null} />
      <Weich pos={[0, m.boden, 0]}>
        <Weich pos={[versatz, 0, 0]} start={{ pos: [7, 0, 0] }} tempo={leiste ? 0.05 : 0.45}>
          <group ref={rollt}>
            <Karosserie m={m} schnitt={schnitt} rollt={rollt} sichtbar={ebenen.karosserie} hausOpaz={hausOpaz} />
            {r && <Innenausbau m={m} r={r} st={st} t={t} sichtbar={ebenen.moebel} />}
            {e && (
              <>
                <Solar e={e} t={t} sichtbar={ebenen.solar} karosserie={ebenen.karosserie} auswahl={auswahl} onAuswahl={onAuswahl} />
                <Technik e={e} t={t} auswahl={auswahl} onAuswahl={onAuswahl} />
                <Geraete e={e} t={t} auswahl={auswahl} onAuswahl={onAuswahl} />
                <Kabel e={e} t={t} ebenen={ebenen} auswahl={auswahl} onAuswahl={onAuswahl} dev={dev} />
                <Fluss e={e} t={t} ebenen={ebenen} />
                {w && <Wasser w={w} t={t} sichtbar={ebenen.wasser} auswahl={auswahl} onAuswahl={onAuswahl} />}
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

export default function Buehne({ st, r, szene, fortschritt, ansicht, leiste = false, dev, ebenen = ALLE_EBENEN, laeuft = true, onBildgeber, auswahl = null, onAuswahl = NICHTS }: BuehneProps) {
  const { vehicle, variant, roof } = st;
  const m = useMemo(() => masseFuer({ vehicle, variant, roof }), [vehicle, variant, roof]);
  return (
    <Canvas frameloop={laeuft ? "always" : "never"} onPointerMissed={() => onAuswahl(null)} dpr={[1, 1.6]} camera={{ fov: 32, near: 0.2, far: 90, position: [-7, 3.4, 7] }} gl={{ antialias: true, powerPreference: "high-performance" }}>
      <color attach="background" args={["#1e1409"]} />
      <Umgebung trip={st.trip} t={fortschritt} />
      <gridHelper args={[60, 60, "#4a3a26", "#33271a"]} position={[0, 0, 0]} />
      {m && <Wagen key={m.familie} m={m} t={fortschritt} ansicht={ansicht ?? szene} leiste={leiste} r={r} st={st} ebenen={ebenen} auswahl={auswahl} onAuswahl={onAuswahl} dev={dev} />}
      {onBildgeber && <Bildgeber melde={onBildgeber} />}
      {dev && <Zaehler />}
    </Canvas>
  );
}
