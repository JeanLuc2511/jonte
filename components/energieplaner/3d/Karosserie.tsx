"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Shape, type Group } from "three";
import type { Masse } from "@/lib/energie/geometrie";
import { FRONTEN } from "./fronten";
import { FARBE, NIE, Quader, Stoff, Weich, ZYLINDER, type V3 } from "./weich";

/** Bodenfreiheit bis zur Schwellerkante */
const FREI = 0.22;
const FORM = (pkt: [number, number][], tiefe = 1) => {
  const s = new Shape(); pkt.forEach(([u, v], i) => (i ? s.lineTo(u, v) : s.moveTo(u, v))); s.closePath();
  return new ExtrudeGeometry(s, { depth: tiefe, bevelEnabled: false, steps: 1 });
};
/** Keil (rechtwinkliges Dreieck, Spitze vorne) – Übergang vom Fahrerhausdach zum Hochdach */
const KEIL = FORM([[0, 0], [1, 0], [1, 1]]);
/** Keil mit der hohen Seite vorne – Faltenbalg des Aufstelldachs */
const BALG = FORM([[0, 0], [1, 0], [0, 1]]);
/** Rechteck als Linie in der x-y-Ebene – Umriss der Schiebetür */
const RAHMEN = (() => {
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0], 3));
  return g;
})();

function Rad({ x, y, z, r, rollt }: { x: number; y: number; z: number; r: number; rollt: React.RefObject<Group | null> }) {
  const dreh = useRef<Group>(null);
  useFrame(() => { if (dreh.current && rollt.current) dreh.current.rotation.z = -rollt.current.position.x / r; });
  return (
    <Weich pos={[x, y, z]} skal={[r, r, 1]}>
      <group ref={dreh}>
        <mesh geometry={ZYLINDER} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.25, 1]} raycast={NIE}><Stoff farbe={FARBE.reifen} glatt /></mesh>
        <mesh geometry={ZYLINDER} rotation={[Math.PI / 2, 0, 0]} scale={[0.56, 0.27, 0.56]} raycast={NIE}><Stoff farbe={FARBE.felge} glatt /></mesh>
        <mesh position={[0.3, 0, 0]} scale={[0.16, 0.16, 0.28]} raycast={NIE}><boxGeometry /><Stoff farbe={FARBE.reifen} /></mesh>
      </group>
    </Weich>
  );
}

/**
 * Parametrische Karosserie: entsteht komplett aus der Maßtabelle. Wechselt Länge oder Dach, fahren die Teile
 * weich auf die neuen Maße – der Wagen wächst sichtbar, die Hinterachse wandert mit.
 * Später austauschbar: Wer ein lizenziertes Modell hat, ersetzt nur diese Komponente.
 */
export function Karosserie({ m, schnitt, sichtbar = true, hausOpaz = 1, rollt }: {
  m: Masse;
  /** Schnittmodell: Beifahrerwand, Dach und Heck werden durchsichtig */
  schnitt: boolean;
  /** Ebene „Karosserie“ ein oder aus */
  sichtbar?: boolean;
  /** Deckkraft des Fahrerhauses (durchsichtig, sobald Leitungen nach vorne laufen) */
  hausOpaz?: number;
  rollt: React.RefObject<Group | null>;
}) {
  const { L, B, H, wand: w, dach: d, heck, boden } = m;
  const yU = -(boden - FREI), yD = H + d, x1 = L + heck;
  const voll = sichtbar ? 1 : 0, glas = sichtbar ? (schnitt ? 0.07 : 1) : 0, kantenGlas = sichtbar ? (schnitt ? 0.45 : 1) : 0;
  const front = FRONTEN[m.front], vorn = voll * hausOpaz;
  const haus = useMemo(() => {
    const [i, j] = front.scheibe, a = front.p[i], b = front.p[j];
    const n = 0.012, dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), nx = -dy / len * n, ny = dx / len * n;
    const k = (t: number): [number, number] => [a[0] + dx * t, a[1] + dy * t];
    const s0 = k(0.06), s1 = k(0.94);
    return {
      koerper: FORM(front.p),
      scheibe: FORM([[s0[0] + nx, s0[1] + ny], [s1[0] + nx, s1[1] + ny], s1, s0], 0.84),
      fenster: FORM([[a[0] + dx * 0.22 + 0.05, a[1] + dy * 0.22], [b[0] + 0.03, b[1] - 0.06], [0.9, b[1] - 0.06], [0.9, a[1] + dy * 0.22]], 0.006),
    };
  }, [front]);
  const hausH = m.kabH + d - yU, hausB = B + 2 * w;
  const hausSkal: V3 = [m.vorn, hausH, hausB];
  const stufe = Math.max(0.001, yD - (m.kabH + d)), keilL = Math.min(0.95, m.vorn * 0.42);
  const radY = m.radR - boden, zL = -w - 0.02 + 0.125, zR = B + w + 0.02 - 0.125;
  const tuerH = Math.min(H - 0.12, 1.75);

  return (
    <group>
      {/* Laderaum */}
      <Quader a={[-0.02, yU, -w + 0.03]} b={[x1 - 0.02, -0.05, B + w - 0.03]} farbe={FARBE.unterbau} opaz={voll} />
      <Quader a={[0, -0.05, -w]} b={[x1, 0, B + w]} farbe={FARBE.boden} opaz={voll} kanten />
      <Quader a={[0, yU, -w]} b={[x1, yD, 0]} farbe={FARBE.karosserie} opaz={voll} kanten />
      <Quader a={[0, yU, B]} b={[x1, 0, B + w]} farbe={FARBE.karosserie} opaz={voll} kanten />
      <Quader a={[0, 0, B]} b={[x1, yD, B + w]} farbe={FARBE.karosserie} opaz={glas} kanten kantenOpaz={kantenGlas} />
      <Quader a={[0, H, -w]} b={[x1, yD, B + w]} farbe={FARBE.karosserie} opaz={glas} kanten kantenOpaz={kantenGlas} />
      <Quader a={[L, yU, -w]} b={[x1, yD, B + w]} farbe={FARBE.karosserieDunkel} opaz={sichtbar ? (schnitt ? 0.16 : 1) : 0} kanten kantenOpaz={kantenGlas} />
      {/* Radkästen im Laderaum */}
      <Quader a={[m.rkX, 0, 0]} b={[m.rkX + m.rkL, m.rkH, m.rkB]} farbe={FARBE.karosserieDunkel} opaz={voll} kanten />
      <Quader a={[m.rkX, 0, B - m.rkB]} b={[m.rkX + m.rkL, m.rkH, B]} farbe={FARBE.karosserieDunkel} opaz={voll} kanten />
      {/* Schiebetür als Umriss auf der Beifahrerseite */}
      <Weich pos={[m.tuerX, 0.03, B + w + 0.004]} skal={[m.tuerB, tuerH, 1]}>
        <lineSegments geometry={RAHMEN} raycast={NIE}><lineBasicMaterial color={schnitt ? FARBE.kanteHell : FARBE.kante} transparent opacity={sichtbar ? 0.9 : 0} /></lineSegments>
      </Weich>
      <Quader a={[m.tuerX + 0.08, tuerH * 0.52, B + w]} b={[m.tuerX + 0.3, tuerH * 0.52 + 0.04, B + w + 0.03]} farbe={FARBE.unterbau} opaz={voll} />

      {/* Fahrerhaus: Seitenprofil quer über die Breite gezogen */}
      <Weich pos={[-m.vorn, yU, -w]} skal={hausSkal}>
        <mesh geometry={haus.koerper} raycast={NIE}><Stoff farbe={FARBE.karosserie} opaz={vorn} /></mesh>
        <mesh geometry={haus.scheibe} position={[0, 0, 0.08]} raycast={NIE}><Stoff farbe={FARBE.glas} opaz={vorn} rauh={0.3} /></mesh>
        <mesh geometry={haus.fenster} position={[0, 0, -0.004]} raycast={NIE}><Stoff farbe={FARBE.glas} opaz={vorn} rauh={0.3} /></mesh>
        <mesh geometry={haus.fenster} position={[0, 0, 0.998]} raycast={NIE}><Stoff farbe={FARBE.glas} opaz={vorn} rauh={0.3} /></mesh>
        {/* Stoßstange, Lufteinlass (neutral), Scheinwerfer, Spiegel */}
        <mesh position={[0.012, 0.12, 0.5]} scale={[0.05, 0.16, 1.01]} raycast={NIE}><boxGeometry /><Stoff farbe={FARBE.unterbau} opaz={vorn} /></mesh>
        <mesh position={[0.004, 0.26, 0.5]} scale={[0.012, 0.07, 0.46]} raycast={NIE}><boxGeometry /><Stoff farbe={FARBE.unterbau} opaz={vorn} /></mesh>
        {[0.13, 0.87].map((z) => (
          <mesh key={z} position={[0.012, (front.licht[0] + front.licht[1]) / 2, z]} scale={[0.03, front.licht[1] - front.licht[0], 0.17]} raycast={NIE}><boxGeometry /><Stoff farbe="#fff7d6" opaz={vorn} leucht={0.5} leuchtFarbe="#fde58b" /></mesh>
        ))}
        {[-0.035, 1.035].map((z) => (
          <mesh key={z} position={[front.p[front.scheibe[0]][0] + 0.07, front.p[front.scheibe[0]][1] + 0.1, z]} scale={[0.035, 0.09, 0.07]} raycast={NIE}><boxGeometry /><Stoff farbe={FARBE.unterbau} opaz={vorn} /></mesh>
        ))}
      </Weich>
      {/* Übergang zum höheren Dach */}
      <Weich pos={[-keilL, m.kabH + d, -w]} skal={[keilL, stufe, hausB]}>
        <mesh geometry={KEIL} raycast={NIE}><Stoff farbe={FARBE.karosserie} opaz={stufe > 0.02 ? glas : 0} /></mesh>
      </Weich>
      {/* Aufstelldach: klappt vorne hoch */}
      <Weich pos={[0.12, yD, -w + 0.06]} skal={[Math.max(0.2, L - 0.3), m.aufstell ? 0.6 : 0.001, hausB - 0.12]}>
        <mesh geometry={BALG} raycast={NIE}><Stoff farbe="#c9b28a" opaz={m.aufstell && sichtbar ? (schnitt ? 0.25 : 0.95) : 0} /></mesh>
      </Weich>
      {/* Sitze im Fahrerhaus – man sieht sie durchs Schnittmodell */}
      {[0.18, 0.62].map((f) => (
        <group key={f}>
          <Quader a={[-0.95, 0.25, B * f]} b={[-0.45, 0.42, B * (f + 0.22)]} farbe={FARBE.polster} opaz={voll} />
          <Quader a={[-0.52, 0.42, B * f]} b={[-0.4, 1.05, B * (f + 0.22)]} farbe={FARBE.polster} opaz={voll} />
        </group>
      ))}

      {/* Räder: die Hinterachse wandert mit der Länge */}
      {[m.achseV, m.achseH].map((x, i) => (
        <group key={i}>
          <Rad x={x} y={radY} z={zL} r={m.radR} rollt={rollt} />
          <Rad x={x} y={radY} z={zR} r={m.radR} rollt={rollt} />
        </group>
      ))}
    </group>
  );
}
