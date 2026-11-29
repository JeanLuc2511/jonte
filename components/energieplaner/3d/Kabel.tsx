"use client";

import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { CurvePath, LineCurve3, QuadraticBezierCurve3, TubeGeometry, Vector3, type Curve, type Group, type Mesh } from "three";
import { anteil, szene, type Ebenen } from "@/lib/energie/ablauf";
import type { Einbau, Leitung, P3 } from "@/lib/energie/kabelwege";
import { de } from "@/lib/energie/planer";
import type { Auswahl } from "../teile";
import { FARBE } from "./weich";

const RADIAL = 5, RADIAL_KLICK = 3;

/** Rechtwinkliger Weg mit gerundeten Ecken */
export function kurve(punkte: P3[]): CurvePath<Vector3> {
  const v = punkte.map((p) => new Vector3(...p)), weg = new CurvePath<Vector3>();
  let von = v[0];
  for (let i = 1; i < v.length; i++) {
    const p = v[i];
    if (i === v.length - 1) { weg.add(new LineCurve3(von, p)); break; }
    const rein = p.clone().sub(v[i - 1]), raus = v[i + 1].clone().sub(p);
    const rad = Math.min(0.05, rein.length() / 2, raus.length() / 2);
    const a = p.clone().addScaledVector(rein.normalize(), -rad), b = p.clone().addScaledVector(raus.normalize(), rad);
    if (a.distanceTo(von) > 1e-4) weg.add(new LineCurve3(von, a));
    weg.add(new QuadraticBezierCurve3(a, p, b) as Curve<Vector3>);
    von = b;
  }
  return weg;
}

/** Zeitfenster einer Leitung in der Szene „Leitungen“: eine nach der anderen */
export function kabelZeit(i: number, n: number) {
  const s = szene("kabel"), d = (s.bis - s.von - 0.3) / Math.max(1, n);
  return { start: s.von + 0.15 + i * d, dauer: d * 1.6 };
}

function Rohr({ l, ziel, sichtbar, hervor, onClick }: { l: Leitung; ziel: number; sichtbar: boolean; hervor: boolean; onClick: () => void }) {
  const netz = useRef<Mesh>(null), stand = useRef(0);
  const schluessel = l.punkte.map((p) => p.map((n) => n.toFixed(3)).join(",")).join(";") + l.radius.toFixed(4);
  const { geo, klick, segs } = useMemo(() => {
    const weg = kurve(l.punkte), n = Math.max(10, Math.min(96, Math.round(weg.getLength() * 14)));
    return { geo: new TubeGeometry(weg, n, l.radius, RADIAL, false), klick: new TubeGeometry(weg, Math.max(6, Math.round(n / 2)), 0.045, RADIAL_KLICK, false), segs: n };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- der Schlüssel fasst Punkte und Radius zusammen
  }, [schluessel]);
  useEffect(() => () => { geo.dispose(); klick.dispose(); }, [geo, klick]);
  useFrame((_, dt) => {
    stand.current += (ziel - stand.current) * Math.min(1, dt * 12);
    geo.setDrawRange(0, Math.round(stand.current * segs) * RADIAL * 6);
    if (netz.current) netz.current.visible = sichtbar && stand.current > 0.01;
  });
  const farbe = hervor ? FARBE.lila : FARBE[l.gruppe];
  return (
    <group>
      <mesh ref={netz} geometry={geo} raycast={() => null}>
        <meshStandardMaterial color={farbe} emissive={farbe} emissiveIntensity={hervor ? 0.9 : 0.35} roughness={0.6} />
      </mesh>
      {sichtbar && ziel > 0.5 && (
        <mesh geometry={klick} onClick={(e) => { e.stopPropagation(); onClick(); }}
          onPointerOver={() => { document.body.style.cursor = "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }}>
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}

/** Schild an der Leitung: dieselben Werte wie in der Kabeltabelle. */
function KabelSchild({ l, dev }: { l: Leitung; dev?: boolean }) {
  const pos = useMemo(() => kurve(l.punkte).getPointAt(0.5).toArray() as P3, [l]);
  const k = l.kabel, abw = k ? (l.laenge3d * 1.2 - k.L) / k.L : 0;
  return (
    <Html position={pos} center zIndexRange={[30, 0]} style={{ pointerEvents: "none" }}>
      <div className="w-[15.5rem] border border-[var(--yellow-400)] bg-[var(--earth-950)] p-3 text-left text-[13px] leading-snug text-white">
        <p className="font-condensed text-[15px] font-bold leading-tight text-[var(--yellow-400)]">{l.name}</p>
        {k ? (
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
            <dt className="text-[var(--sand-300)]">Länge</dt><dd>ca. {de(k.L, 1)} m</dd>
            <dt className="text-[var(--sand-300)]">Querschnitt</dt><dd className="font-semibold">{k.A ? de(k.A, 2) + " mm²" : "prüfen"}</dd>
            <dt className="text-[var(--sand-300)]">Sicherung</dt><dd>{k.fuse ? de(k.fuse, 1) + " A " + (k.fuseType || "") : k.solar ? "keine nötig" : "–"}</dd>
            {dev && <><dt className="text-[var(--sand-300)]">3D-Weg</dt><dd>{de(l.laenge3d, 2)} m{Math.abs(abw) > 0.25 ? ` · weicht ${de(abw * 100)} % ab` : ""}</dd></>}
          </dl>
        ) : <p className="mt-2">Nur als Prinzip gezeigt. 230 V planen und bauen wir im Planer nicht aus. Das gehört in Fachhand.</p>}
        <p className="mt-2 border-t border-white/20 pt-2 text-[12px] text-[var(--sand-300)]">Richtwerte. Einbau von einer Fachkraft prüfen lassen.</p>
      </div>
    </Html>
  );
}

/** Nur im Entwickler-Modus: Bildschirmpunkt je Leitung, damit Tests gezielt klicken können */
function Messpunkte({ e }: { e: Einbau }) {
  const kamera = useThree((s) => s.camera), groesse = useThree((s) => s.size);
  const mitten = useMemo(() => e.leitungen.map((l) => kurve(l.punkte).getPointAt(0.5)), [e]);
  const ort = useRef<Group>(null);
  useFrame(() => {
    const g = ort.current; if (!g) return;
    window.__ccInfo = { ...window.__ccInfo, kabelPx: mitten.map((p) => {
      const q = g.localToWorld(p.clone()).project(kamera);
      return [Math.round(((q.x + 1) / 2) * groesse.width), Math.round(((1 - q.y) / 2) * groesse.height)];
    }) };
  });
  return <group ref={ort} />;
}

/** Leitungen als Rohre: Dicke nach Querschnitt, Farbe nach 12 V / 24 V / 230 V / Solar. Sie wachsen eine nach der anderen. */
export function Kabel({ e, t, ebenen, auswahl, onAuswahl, dev }: {
  e: Einbau; t: number; ebenen: Ebenen; auswahl: Auswahl; onAuswahl: (a: Auswahl) => void; dev?: boolean;
}) {
  const n = e.leitungen.length;
  const gewaehlt = auswahl?.art === "kabel" ? auswahl.index : -2, paket = auswahl?.art === "teil" && auswahl.id === "kabel";
  useEffect(() => {
    if (!dev) return;
    window.__ccInfo = { ...window.__ccInfo, kabel: e.leitungen.filter((l) => l.kabel).map((l) => ({ n: l.name, gerechnet: l.kabel!.L, weg3d: +l.laenge3d.toFixed(2), abweichung: +((l.laenge3d * 1.2 - l.kabel!.L) / l.kabel!.L).toFixed(2) })) };
  }, [dev, e]);
  return (
    <group>
      {dev && <Messpunkte e={e} />}
      {e.leitungen.map((l, i) => {
        const z = kabelZeit(i, n), an = gewaehlt === l.index;
        return (
          <group key={l.index}>
            <Rohr l={l} ziel={anteil(t, z.start, z.dauer)} sichtbar={ebenen[l.gruppe]} hervor={an || paket} onClick={() => onAuswahl(an ? null : { art: "kabel", index: l.index })} />
            {an && ebenen[l.gruppe] && <KabelSchild l={l} dev={dev} />}
          </group>
        );
      })}
    </group>
  );
}
