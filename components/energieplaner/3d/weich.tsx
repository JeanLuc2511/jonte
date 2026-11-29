"use client";

import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { damp, damp3 } from "maath/easing";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { BoxGeometry, CylinderGeometry, EdgesGeometry, type Group, type LineBasicMaterial, type MeshStandardMaterial } from "three";

/** Farben des Werkstattmodells (Designsystem: Gelb als Akzent, Lila für Auswahl). */
export const FARBE = {
  karosserie: "#efe9dc", karosserieDunkel: "#d8d0c0", unterbau: "#2b241d", glas: "#39424e", reifen: "#191614", felge: "#9a948a",
  kante: "#1e1409", kanteHell: "#fde58b", boden: "#6b5f52", holz: "#c9a473", holzDunkel: "#a38058", polster: "#7a6a8f", matratze: "#f3ead2",
  bad: "#d5dcdf", gelb: "#fde58b", lila: "#7934c7", lilaHell: "#a577d9", grau: "#8b8b8b",
  v12: "#fde58b", v24: "#f2994a", v230: "#e5484d", solar: "#4cc38a", wasser: "#4aa8ff", abwasser: "#8a9099",
} as const;

export const WUERFEL = new BoxGeometry(1, 1, 1);
export const WUERFEL_KANTEN = new EdgesGeometry(WUERFEL);
export const ZYLINDER = new CylinderGeometry(1, 1, 1, 20);
export const ZYLINDER_GROB = new CylinderGeometry(1, 1, 1, 10);

type V3 = [number, number, number];
const NIE = () => null;

/** Gruppe, die weich an ihren Platz und auf ihre Größe fährt. So wächst der Wagen, statt zu springen. */
export function Weich({ pos, skal = [1, 1, 1], start, tempo = 0.22, children }: {
  pos: V3; skal?: V3; start?: { pos?: V3; skal?: V3 }; tempo?: number; children?: ReactNode;
}) {
  const ref = useRef<Group>(null);
  const anfang = useRef({ pos: start?.pos ?? pos, skal: start?.skal ?? skal });
  useLayoutEffect(() => {
    const g = ref.current; if (!g) return;
    g.position.set(...anfang.current.pos); g.scale.set(...anfang.current.skal);
  }, []);
  useFrame((_, dt) => {
    const g = ref.current; if (!g) return;
    damp3(g.position, pos, tempo, dt); damp3(g.scale, skal, tempo, dt);
  });
  return <group ref={ref}>{children}</group>;
}

/** Material, dessen Deckkraft und Hervorhebung weich wechseln. */
export function Stoff({ farbe, opaz = 1, hervor = false, leucht = 0, leuchtFarbe, rauh = 0.85, glatt = false }: {
  farbe: string; opaz?: number; hervor?: boolean; leucht?: number; leuchtFarbe?: string; rauh?: number; glatt?: boolean;
}) {
  const ref = useRef<MeshStandardMaterial>(null);
  const [anfang] = useState(opaz);
  useFrame((_, dt) => {
    const m = ref.current; if (!m) return;
    damp(m, "opacity", opaz, 0.18, dt);
    damp(m, "emissiveIntensity", hervor ? 0.85 : leucht, 0.15, dt);
    // `transparent` bleibt fest an: ein Wechsel zur Laufzeit würde den Shader neu übersetzen
    m.depthWrite = m.opacity > 0.55; m.visible = m.opacity > 0.012;
  });
  return <meshStandardMaterial ref={ref} color={farbe} transparent opacity={anfang} emissive={hervor ? FARBE.lila : leuchtFarbe ?? farbe} emissiveIntensity={0} roughness={rauh} metalness={0} flatShading={!glatt} />;
}

function KantenStoff({ farbe, opaz }: { farbe: string; opaz: number }) {
  const ref = useRef<LineBasicMaterial>(null);
  const [anfang] = useState(opaz);
  useFrame((_, dt) => {
    const m = ref.current; if (!m) return;
    damp(m, "opacity", opaz, 0.18, dt); m.visible = m.opacity > 0.012;
  });
  return <lineBasicMaterial ref={ref} color={farbe} transparent opacity={anfang} />;
}

export interface QuaderProps {
  /** zwei gegenüberliegende Ecken */
  a: V3; b: V3;
  farbe: string; opaz?: number; hervor?: boolean; leucht?: number; leuchtFarbe?: string;
  /** Kantenlinien: true = dunkel, oder eine Farbe */
  kanten?: boolean | string; kantenOpaz?: number;
  /** wächst beim ersten Erscheinen aus dem Boden */
  ausBoden?: boolean; tempo?: number;
  onClick?: (e: ThreeEvent<MouseEvent>) => void;
  children?: ReactNode;
}
/** Quader zwischen zwei Ecken – der Grundbaustein für Karosserie, Möbel und Technik. */
export function Quader({ a, b, farbe, opaz = 1, hervor, leucht, leuchtFarbe, kanten, kantenOpaz, ausBoden, tempo, onClick, children }: QuaderProps) {
  const pos: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const skal: V3 = [Math.max(1e-4, Math.abs(b[0] - a[0])), Math.max(1e-4, Math.abs(b[1] - a[1])), Math.max(1e-4, Math.abs(b[2] - a[2]))];
  const start = ausBoden ? { pos: [pos[0], Math.min(a[1], b[1]), pos[2]] as V3, skal: [skal[0], 1e-4, skal[2]] as V3 } : undefined;
  return (
    <Weich pos={pos} skal={skal} start={start} tempo={tempo}>
      <mesh geometry={WUERFEL} raycast={onClick ? undefined : NIE} onClick={onClick}
        onPointerOver={onClick ? () => { document.body.style.cursor = "pointer"; } : undefined}
        onPointerOut={onClick ? () => { document.body.style.cursor = ""; } : undefined}>
        <Stoff farbe={farbe} opaz={opaz} hervor={hervor} leucht={leucht} leuchtFarbe={leuchtFarbe} />
      </mesh>
      {kanten && (
        <lineSegments geometry={WUERFEL_KANTEN} raycast={NIE}>
          <KantenStoff farbe={typeof kanten === "string" ? kanten : FARBE.kante} opaz={kantenOpaz ?? (opaz <= 0.01 ? 0 : opaz < 1 ? 0.55 : 1)} />
        </lineSegments>
      )}
      {children}
    </Weich>
  );
}

export { NIE };
export type { V3 };
