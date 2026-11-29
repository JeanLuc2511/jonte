"use client";

import { Environment, Lightformer } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { CanvasTexture, SRGBColorSpace, type Mesh } from "three";
import { szene } from "@/lib/energie/ablauf";
import type { Masse } from "@/lib/energie/geometrie";
import { Stoff } from "./weich";

/** Weicher Verlauf als Textur, im Browser gemalt – keine Bilddatei */
function verlauf(mal: (x: CanvasRenderingContext2D, n: number) => void, n = 256) {
  const c = document.createElement("canvas"); c.width = c.height = n;
  const x = c.getContext("2d"); if (x) mal(x, n);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
  return t;
}

const STIMMUNG = {
  neutral: { oben: "#ffffff", seite: "#fff6e8", kante: "#e4dcf2", staerke: 1, sonne: "#fffaf0" },
  sommer: { oben: "#fff6dc", seite: "#ffe2ae", kante: "#ffd9a8", staerke: 1.12, sonne: "#ffefc8" },
  kuehl: { oben: "#eaf1ff", seite: "#dde8ff", kante: "#b9c9ff", staerke: 0.95, sonne: "#e6efff" },
};

/**
 * Studio: Licht aus Lichtflächen (kein HDR-Bild), heller Fleck auf dem Boden.
 * Licht und Stimmung folgen der Reise: Sommer warm, Winter kühl mit Schnee.
 */
export function Studio({ trip, t }: { trip: string | null; t: number }) {
  const gilt = t >= szene("reise").von - 0.01, winter = gilt && trip === "winter";
  const art = !gilt ? "neutral" : trip === "winter" || trip === "langzeit" ? "kuehl" : trip === "urlaub" || trip === "wochenende" ? "sommer" : "neutral";
  const s = STIMMUNG[art];
  const boden = useMemo(() => verlauf((x, n) => {
    const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    g.addColorStop(0, "#4b4035"); g.addColorStop(0.3, "#372c21"); g.addColorStop(0.7, "#231910"); g.addColorStop(1, "#1e1409");
    x.fillStyle = g; x.fillRect(0, 0, n, n);
  }), []);
  return (
    <>
      <Environment key={art} resolution={256} frames={1}>
        <color attach="background" args={["#120d07"]} />
        <Lightformer form="rect" intensity={3.4 * s.staerke} color={s.oben} position={[1, 7, 1]} rotation-x={Math.PI / 2} scale={[10, 6, 1]} />
        <Lightformer form="rect" intensity={2.2 * s.staerke} color={s.seite} position={[-8, 2.5, -6]} rotation-y={Math.PI * 0.3} scale={[6, 4, 1]} />
        <Lightformer form="rect" intensity={2.2 * s.staerke} color={s.seite} position={[-7, 2.5, 8]} rotation-y={Math.PI * 0.8} scale={[6, 4, 1]} />
        <Lightformer form="rect" intensity={1.4} color={s.kante} position={[10, 3, -2]} rotation-y={-Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={0.5} color="#2a2118" position={[0, -3, 0]} rotation-x={-Math.PI / 2} scale={[20, 20, 1]} />
      </Environment>
      <hemisphereLight args={[s.oben, "#2a2118", 0.25]} />
      <directionalLight position={winter ? [-7, 4, 5] : [-5, 8, 5]} intensity={1.5 * s.staerke} color={s.sonne} />
      <directionalLight position={[-5, 6, -7]} intensity={1.1 * s.staerke} color={s.sonne} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[1.5, 0, 0.9]} raycast={() => null}>
        <circleGeometry args={[16, 48]} />
        {/* Der Verlauf läuft am Rand genau in den Hintergrund aus. Ohne Glanz: Der hellte den Boden bei flachem Blick grau auf. */}
        <meshBasicMaterial map={boden} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[1.5, 0.004, 0.9]} raycast={() => null}>
        <circleGeometry args={[11, 40]} />
        <Stoff farbe="#eef2f6" opaz={winter ? 0.9 : 0} rauh={1} glatt />
      </mesh>
    </>
  );
}

/** Weicher Kontaktschatten unter dem Wagen: ein gemalter Verlauf, der dem Wagen folgt. Kostet keinen zweiten Render-Durchgang. */
export function Bodenschatten({ m, rollt }: { m: Masse; rollt: React.RefObject<{ position: { x: number } } | null> }) {
  const netz = useRef<Mesh>(null);
  const bild = useMemo(() => verlauf((x, n) => {
    x.clearRect(0, 0, n, n); x.filter = `blur(${n * 0.07}px)`; x.fillStyle = "rgba(0,0,0,0.95)";
    x.fillRect(n * 0.17, n * 0.2, n * 0.66, n * 0.6);
  }), []);
  const lang = m.vorn + m.L + m.heck + 1.5, breit = m.B + 2 * m.wand + 1.5, mitte = (m.L + m.heck - m.vorn) / 2;
  useFrame((_, dt) => {
    const o = netz.current; if (!o) return;
    const k = Math.min(1, dt * 5);
    o.scale.x += (lang - o.scale.x) * k; o.scale.y += (breit - o.scale.y) * k;
    o.position.x += (mitte + (rollt.current?.position.x ?? 0) - o.position.x) * Math.min(1, dt * 30);
  });
  return (
    <mesh ref={netz} rotation={[-Math.PI / 2, 0, 0]} position={[mitte, 0.008, m.B / 2]} scale={[lang, breit, 1]} raycast={() => null}>
      <planeGeometry />
      <meshBasicMaterial map={bild} transparent opacity={0.8} depthWrite={false} />
    </mesh>
  );
}
