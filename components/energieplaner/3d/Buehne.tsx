"use client";

import { Canvas, advance, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef } from "react";
import type { Group } from "three";
import { ALLE_EBENEN, anteil, szene as szeneVon, weich, type Ebenen, type Uhr } from "@/lib/energie/ablauf";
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
import { Sprinter } from "./Sprinter";
import { Bodenschatten, Studio } from "./Studio";
import { Geraete, Technik } from "./Technik";
import { Wasser } from "./Wasser";
import { Weich } from "./weich";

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
  /** Laufende Uhr im Bildtakt – für Bewegungen, die nicht ruckeln dürfen (Auftritt, Türen, Säge) */
  uhr?: React.RefObject<Uhr>;
  /** Lackfarbe des Sprinters */
  lack?: string;
  /** reduzierte Bewegung: kein Auftritt, keine Kamerafahrten, Wechsel ohne Animation */
  ruhig?: boolean;
  /** Entwickler-Modus (?dev=1): Dreiecke zählen, Kabellängen vergleichen */
  dev?: boolean;
  /** Taktmodus: Die Bühne rendert nur, wenn ein Skript `window.__ccWeiter(dt)` ruft (bildgenaues Video) */
  takt?: boolean;
  ebenen?: Ebenen;
  /** false hält das Rendern an (Bühne außerhalb des Bildschirms) */
  laeuft?: boolean;
  /** Liefert eine Funktion, die das aktuelle Bild als PNG-Daten-URL zurückgibt („Bild speichern“) */
  onBildgeber?: (hole: (() => string) | null) => void;
  /** Auswahl, gekoppelt mit Stückliste und Kabeltabelle */
  auswahl?: Auswahl;
  onAuswahl?: (a: Auswahl) => void;
}

declare global { interface Window { __ccInfo?: Record<string, unknown>; __ccHalt?: number; __ccWechsel?: number; __ccModell?: (dt: number) => void; __ccWeiter?: (dt: number) => void } }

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

function Wagen({ m, t, ansicht, schritt, uhr, lack, ruhig, r, st, ebenen, auswahl, onAuswahl, dev }: {
  m: Masse; t: number; ansicht: number; schritt: number; uhr: React.RefObject<Uhr>; lack: string; ruhig: boolean; r: Ergebnis | null; st: PlanerZustand;
  ebenen: Ebenen; auswahl: Auswahl; onAuswahl: (a: Auswahl) => void; dev?: boolean;
}) {
  const hoch = useRef<Group>(null), rollt = useRef<Group>(null), nick = useRef<Group>(null);
  const e = useMemo(() => (r ? einbau(m, r, st) : null), [m, r, st]);
  const w = useMemo(() => (r && e ? wasserEinbau(m, r, st, waterModel(r, st), e) : null), [m, r, st, e]);
  const glb = !!m.kombi;
  // Ab der Technik-Szene wird das Fahrerhaus durchsichtig, damit man die Leitung zur Starterbatterie sieht
  const hausOpaz = t >= szeneVon("technik").von ? 0.3 : 1;
  // Der Wagen rollt ins Bild, sobald er gewählt ist, und am Anfang von „Aufbau abspielen“
  const versatz = ruhig ? 0 : (1 - weich(anteil(t, 0.1, 1.6))) * 7;
  const schnitt = t > szeneVon("saegen").von + 0.2;
  const innen = (
    <>
      {r && <Innenausbau m={m} r={r} st={st} t={t} sichtbar={ebenen.moebel} ohneBoden={glb} />}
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
    </>
  );
  return (
    <>
      {/* Sprinter: Auftritt von der Fahrerseite gesehen, damit er von links ins Bild rollt. Ohne Türen-Show bleibt die Kamera stehen. */}
      <Kamera m={m} ansicht={glb ? (ansicht === 0 ? 8 : ansicht) : ansicht === 7 ? 0 : ansicht} technikX={r ? r.techPos : null} ruhig={ruhig} />
      <Bodenschatten m={m} rollt={rollt} />
      {glb ? (
        <group ref={hoch} position={[0, m.boden, 0]}>
          <group ref={rollt}>
            <group ref={nick}>
              <Suspense fallback={null}>
                <Sprinter kombi={m.kombi!} uhr={uhr} hoch={hoch} rollt={rollt} nick={nick} sichtbar={ebenen.karosserie} lack={lack} ruhig={ruhig}
                  bemassung={schritt === 0 && t > 2.3 && ebenen.karosserie} wand={m.wand} />
              </Suspense>
              {innen}
            </group>
          </group>
        </group>
      ) : (
        <Weich pos={[0, m.boden, 0]}>
          <Weich pos={[versatz, 0, 0]} start={{ pos: [ruhig ? 0 : 7, 0, 0] }} tempo={0.06}>
            <group ref={rollt}>
              <Karosserie m={m} schnitt={schnitt} rollt={rollt} sichtbar={ebenen.karosserie} hausOpaz={hausOpaz} />
              {innen}
            </group>
          </Weich>
        </Weich>
      )}
    </>
  );
}

/** 3D-Bühne. Bekommt nur (st, r, szene, fortschritt) und rechnet daraus das Bild: gleiche Eingabe, gleiches Bild. */
const NICHTS = () => {};
const STEHT: Uhr = { zeit: 0 };

export default function Buehne({ st, r, szene, fortschritt, ansicht, uhr, lack = "#eceeef", ruhig = false, dev, takt = false, ebenen = ALLE_EBENEN, laeuft = true, onBildgeber, auswahl = null, onAuswahl = NICHTS }: BuehneProps) {
  const { vehicle, variant, roof, kombi } = st;
  const m = useMemo(() => masseFuer({ vehicle, variant, roof, kombi }), [vehicle, variant, roof, kombi]);
  const eigeneUhr = useRef<Uhr>(STEHT);
  useEffect(() => {
    if (!takt) return;
    let sim = 0;
    window.__ccWeiter = (dt) => { window.__ccModell?.(dt); sim += dt; advance(sim); };
    return () => { delete window.__ccWeiter; };
  }, [takt]);
  return (
    <Canvas frameloop={laeuft && !takt ? "always" : "never"} onPointerMissed={() => onAuswahl(null)} dpr={[1, 1.6]} camera={{ fov: 32, near: 0.2, far: 90, position: [-7, 3.4, 7] }} gl={{ antialias: true, powerPreference: "high-performance" }}>
      <color attach="background" args={["#1e1409"]} />
      <Studio trip={st.trip} t={fortschritt} />
      {m && <Wagen key={m.familie} m={m} t={fortschritt} ansicht={ansicht ?? szene} schritt={szene} uhr={uhr ?? eigeneUhr} lack={lack} ruhig={ruhig} r={r} st={st} ebenen={ebenen} auswahl={auswahl} onAuswahl={onAuswahl} dev={dev} />}
      {onBildgeber && <Bildgeber melde={onBildgeber} />}
      {dev && <Zaehler />}
    </Canvas>
  );
}
