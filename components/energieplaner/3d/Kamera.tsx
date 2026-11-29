"use client";

import { OrbitControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { damp3 } from "maath/easing";
import { useEffect, useMemo, useRef } from "react";
import type { PerspectiveCamera } from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { gesamtLaenge, type Masse } from "@/lib/energie/geometrie";

/** Blickrichtung je Ansicht (vom Wagen zur Kamera) und Abstandsfaktor. Front zeigt nach −x, Beifahrerseite nach +z. */
const ANSICHTEN: { r: [number, number, number]; f: number; technik?: boolean }[] = [
  { r: [-0.72, 0.3, 0.62], f: 1.0 },   // 0 Fahrzeug: schräg von vorne seitlich
  { r: [-0.3, 0.7, 0.72], f: 0.95 },   // 1 Aufbau: schräg von oben
  { r: [-0.02, 1, 0.2], f: 0.86 },     // 2 Platzierung: von oben
  { r: [-0.42, 0.66, 0.66], f: 1.0 },  // 3 Reise: Dach im Blick
  { r: [-0.12, 0.55, 0.9], f: 0.62, technik: true }, // 4 Bestand / Technik: nah am Technikfach
  { r: [0.14, 0.6, 0.85], f: 0.9 },    // 5 Geräte
  { r: [-0.26, 0.52, 0.86], f: 0.95 }, // 6 Ergebnis
  { r: [0.8, 0.26, 0.56], f: 1.0 },   // 7 Türen: von hinten rechts in den Laderaum schauen
  { r: [-0.68, 0.24, -0.7], f: 1.08 }, // 8 Auftritt Sprinter: von vorn auf die Fahrerseite, der Wagen rollt von links ins Bild
];

export function Kamera({ m, ansicht, technikX, ruhig }: { m: Masse; ansicht: number; technikX: number | null; ruhig?: boolean }) {
  const steuer = useRef<OrbitControlsImpl>(null);
  const frei = useRef(false), erstes = useRef(true);
  const kamera = useThree((s) => s.camera) as PerspectiveCamera;
  const seiten = useThree((s) => s.size.width / Math.max(1, s.size.height));

  const ziel = useMemo(() => {
    const a = ANSICHTEN[ansicht] ?? ANSICHTEN[0], lang = gesamtLaenge(m);
    const mitteX = a.technik && technikX != null ? technikX * m.L * 0.6 + (m.L + m.heck - m.vorn) / 2 * 0.4 : (m.L + m.heck - m.vorn) / 2;
    const blick: [number, number, number] = [mitteX, m.boden + m.H * 0.4, m.B / 2];
    // Abstand so, dass die Hüllkugel des Wagens ins schmalere Blickfeld passt
    const halbV = (kamera.fov * Math.PI) / 360, halbH = Math.atan(Math.tan(halbV) * seiten);
    const radius = 0.5 * Math.hypot(lang, m.B + 0.4, m.H + m.boden);
    const abstand = (a.f * radius) / Math.sin(Math.min(halbV, halbH));
    const n = Math.hypot(...a.r);
    return { blick, pos: [blick[0] + (a.r[0] / n) * abstand, blick[1] + (a.r[1] / n) * abstand, blick[2] + (a.r[2] / n) * abstand] as [number, number, number] };
  }, [m, ansicht, technikX, seiten, kamera.fov]);

  // Neue Ansicht oder anderes Fahrzeug: Kamera fährt wieder selbst
  useEffect(() => { frei.current = false; }, [ansicht, m.familie]);

  useFrame((_, dt) => {
    const s = steuer.current; if (!s || frei.current) return;
    // reduzierte Bewegung: keine Kamerafahrt, die Ansicht springt
    if (erstes.current || ruhig) { kamera.position.set(...ziel.pos); s.target.set(...ziel.blick); erstes.current = false; }
    damp3(kamera.position, ziel.pos, 0.4, dt); damp3(s.target, ziel.blick, 0.4, dt);
    s.update();
  });

  return (
    <OrbitControls ref={steuer} makeDefault enablePan={false} minDistance={2.2} maxDistance={22} maxPolarAngle={Math.PI * 0.53}
      onStart={() => { frei.current = true; }} />
  );
}
