"use client";

import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, type Group } from "three";
import type { Live } from "./sprinter-aufbau";

const MASSE = ["laenge", "radstand", "laderaum", "hoehe"] as const;
const NAMEN = { laenge: "Länge", radstand: "Radstand", laderaum: "Laderaum", hoehe: "Höhe" };
const SCHILD = [0.24, 0.62, 0.5, 0.55];
const SEGMENTE = 5; // Maßlinie, zwei Endstriche, zwei Hilfslinien
const zahl = (m: number) => m.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " m";

/**
 * Maßlinien wie in einer technischen Zeichnung: Länge, Radstand, Laderaum, Höhe.
 * Sie zeichnen sich von der Mitte her an den Wagen und folgen ihm, wenn er wächst. Die Zahlen zählen mit.
 */
export function Bemassung({ live, wand, an, ruhig }: { live: Live; wand: number; an: boolean; ruhig: boolean }) {
  const geo = useMemo(() => {
    const g = new BufferGeometry(), a = new Float32BufferAttribute(new Float32Array(MASSE.length * SEGMENTE * 6), 3);
    a.setUsage(DynamicDrawUsage); g.setAttribute("position", a);
    return g;
  }, []);
  const stand = useRef(0);
  const schilder = useRef<(Group | null)[]>([]), huellen = useRef<(HTMLDivElement | null)[]>([]), texte = useRef<(HTMLElement | null)[]>([]);

  useFrame((_, dt) => {
    const l = live, ziel = an ? 1 : 0;
    stand.current = ruhig ? ziel : stand.current + (ziel - stand.current) * Math.min(1, dt * 3.2);
    const f = stand.current, p = geo.getAttribute("position") as Float32BufferAttribute;
    const grund = -l.boden + 0.015, z0 = -wand, hinten = l.L + l.heck;
    /* je Maß: Anfang a, Ende b, Richtung der Endstriche, Fußpunkte der Hilfslinien */
    const linien: [number[], number[], number[], number[], number[]][] = [
      [[-l.vorn, grund, z0 - 0.85], [hinten, grund, z0 - 0.85], [0, 0, 0.09], [-l.vorn, grund, z0 - 0.1], [hinten, grund, z0 - 0.1]],
      [[l.achseV, grund, z0 - 0.42], [l.achseH, grund, z0 - 0.42], [0, 0, 0.09], [l.achseV, grund, z0 - 0.1], [l.achseH, grund, z0 - 0.1]],
      [[0, l.oben + 0.3, z0 + 0.02], [l.L, l.oben + 0.3, z0 + 0.02], [0, 0.09, 0], [0, l.oben + 0.03, z0 + 0.02], [l.L, l.oben + 0.03, z0 + 0.02]],
      [[hinten + 0.12, grund, z0 - 0.5], [hinten + 0.12, l.oben, z0 - 0.5], [0, 0, 0.09], [hinten + 0.12, grund, z0 - 0.06], [hinten + 0.12, l.oben, z0 - 0.06]],
    ];
    let i = 0;
    const strich = (a: number[], b: number[]) => { p.setXYZ(i++, a[0], a[1], a[2]); p.setXYZ(i++, b[0], b[1], b[2]); };
    linien.forEach(([a, b, t, fa, fb], n) => {
      const m = a.map((v, k) => (v + b[k]) / 2), a2 = a.map((v, k) => m[k] + (v - m[k]) * f), b2 = b.map((v, k) => m[k] + (v - m[k]) * f);
      strich(a2, b2);
      const e = Math.max(0, (f - 0.75) / 0.25);
      strich(a2.map((v, k) => v - t[k] * e), a2.map((v, k) => v + t[k] * e));
      strich(b2.map((v, k) => v - t[k] * e), b2.map((v, k) => v + t[k] * e));
      strich(fa, fa.map((v, k) => v + (a[k] - v) * e)); strich(fb, fb.map((v, k) => v + (b[k] - v) * e));
      // Schild auf der Linie: bei Länge und Radstand versetzt, damit sie sich nicht verdecken
      const lage = SCHILD[n];
      schilder.current[n]?.position.set(a[0] + (b[0] - a[0]) * lage, a[1] + (b[1] - a[1]) * lage, a[2] + (b[2] - a[2]) * lage);
      const h = huellen.current[n]; if (h) { h.style.opacity = String(Math.max(0, (f - 0.35) / 0.65)); h.style.visibility = f < 0.03 ? "hidden" : "visible"; }
      const t2 = texte.current[n], wert = zahl(l.zahlen[MASSE[n]]); if (t2 && t2.textContent !== wert) t2.textContent = wert;
    });
    p.needsUpdate = true;
    geo.setDrawRange(0, f < 0.02 ? 0 : MASSE.length * SEGMENTE * 2);
  });

  return (
    <group>
      <lineSegments geometry={geo} frustumCulled={false} raycast={() => null}>
        <lineBasicMaterial color="#fde58b" transparent opacity={0.95} />
      </lineSegments>
      {MASSE.map((id, n) => (
        <group key={id} ref={(g) => { schilder.current[n] = g; }}>
          <Html center zIndexRange={[15, 0]} style={{ pointerEvents: "none" }}>
            <div ref={(d) => { huellen.current[n] = d; }} style={{ opacity: 0, visibility: "hidden" }} className="origin-center whitespace-nowrap border border-[var(--yellow-400)] bg-[var(--earth-950)] px-2 py-1 text-center leading-none max-sm:scale-[0.72]">
              <span className="block font-condensed text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--sand-300)]">{NAMEN[id]}</span>
              <span ref={(e) => { texte.current[n] = e; }} className="mt-1 block font-condensed text-[15px] font-bold tabular-nums text-[var(--yellow-400)]" />
            </div>
          </Html>
        </group>
      ))}
    </group>
  );
}
