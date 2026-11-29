"use client";

import type { ReactNode } from "react";
import type { Grundriss, Klasse } from "@/lib/energie/daten";

/** Breite des Laderaums in der Skizze je Klasse (wie im Prototyp). */
export const SKIZZE = { x0: 62, y0: 12, H: 96, W: { bus: 200, mittel: 228, gross: 252 } as Record<Klasse, number> };

const ZC: Record<string, [string, string, string]> = {
  bett: ["#fde58b", "#331654", "Bett"], kueche: ["#c1a2e5", "#331654", "Küche"], sitz: ["#ffffff", "#331654", "Sitzen"],
  bad: ["#eed5c7", "#331654", "Bad"], garage: ["url(#cc-schraffur)", "#331654", "Garage"], technik: ["#7934c7", "#331654", "Technik"],
};
const REIHE = ["garage", "sitz", "bad", "kueche", "bett", "technik"];

/**
 * 2D-Grundriss aus den Möbelzonen (Port von `layoutSvg`). Fahrerhaus links, Heck rechts,
 * Fahrerseite oben. Dient als Auswahlbild, als Platzierungsfläche und als Rückfall ohne 3D.
 */
export function Grundriss2D({
  lay, cls, techPos, ohneTechnik, extra, onTipp, className = "",
}: {
  lay: Grundriss; cls: Klasse; techPos?: number | null; ohneTechnik?: boolean; extra?: ReactNode;
  onTipp?: (x: number, y: number) => void; className?: string;
}) {
  const { x0, y0, H } = SKIZZE, W = SKIZZE.W[cls];
  const zones = [...lay.zones].sort((a, b) => REIHE.indexOf(a[0]) - REIHE.indexOf(b[0]));
  const tz = ohneTechnik ? null : zones.find((q) => q[0] === "technik");
  const schieb = (a: number, b: number): [number, number] => {
    if (techPos == null) return [a, b];
    const w = b - a, xa = Math.max(0, Math.min(1 - w, techPos - w / 2)); return [xa, xa + w];
  };
  const teile: ReactNode[] = [];
  let technikDa = false;
  zones.forEach(([t, a, b, c, d], i) => {
    let xa = a, xb = b;
    if (t === "technik") { if (ohneTechnik || technikDa) return; [xa, xb] = schieb(a, b); technikDa = true; }
    const [f, s, lab] = ZC[t]; const x = x0 + xa * W, y = y0 + c * H, w = (xb - xa) * W, h = (d - c) * H;
    let lx = x + w / 2, ly = y + h / 2, show = w > 34 && h > 18;
    if (t !== "technik" && tz) {
      const [ta, tb] = schieb(tz[1], tz[2]);
      const ov = Math.min(xb, tb) - Math.max(xa, ta), vy = Math.min(d, tz[4]) - Math.max(c, tz[3]);
      if (ov > 0 && vy > 0) {
        const left = Math.max(0, ta - xa) * W, right = Math.max(0, xb - tb) * W, top = Math.max(0, tz[3] - c) * H, bot = Math.max(0, d - tz[4]) * H;
        const best = Math.max(left, right), bestV = Math.max(top, bot);
        if (best >= 36 && best >= bestV * 1.2) lx = left >= right ? x + left / 2 : x + w - right / 2;
        else if (bestV >= 16) ly = top >= bot ? y + top / 2 : y + h - bot / 2;
        else show = false;
      }
    }
    teile.push(
      <g key={`${t}-${i}`}>
        <rect x={x} y={y} width={w} height={h} fill={f} stroke={s} strokeWidth="1.2" />
        {show && <text x={lx} y={ly + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill={t === "technik" ? "#fff" : "#331654"} className="plan-text" style={{ letterSpacing: "0.04em" }}>{lab}</text>}
      </g>,
    );
  });
  return (
    <svg
      viewBox={`0 0 ${x0 + W + 14} 120`} role="img" aria-label={`Grundriss ${lay.n}`} className={className}
      style={onTipp ? { cursor: "crosshair", touchAction: "manipulation" } : undefined}
      onClick={onTipp ? (e) => {
        const rc = e.currentTarget.getBoundingClientRect(), vb = e.currentTarget.viewBox.baseVal;
        const cx = (e.clientX - rc.left) / rc.width * vb.width, cy = (e.clientY - rc.top) / rc.height * vb.height;
        onTipp(Math.min(0.98, Math.max(0.02, (cx - x0) / W)), Math.min(0.97, Math.max(0.03, (cy - y0) / H)));
      } : undefined}
    >
      <defs>
        <pattern id="cc-schraffur" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" fill="#fffcf3" /><line x1="0" y1="0" x2="0" y2="6" stroke="#e6c0ab" strokeWidth="2" />
        </pattern>
      </defs>
      <path d={`M${x0} ${y0 - 4} h-34 l-22 14 v76 l22 14 h34z`} fill="#fde58b" stroke="#331654" strokeWidth="1.5" />
      <rect x="16" y="26" width="20" height="22" fill="#fffcf3" stroke="#331654" /><rect x="16" y="72" width="20" height="22" fill="#fffcf3" stroke="#331654" />
      <rect x={x0} y={y0 - 4} width={W + 4} height={H + 8} fill="#fffcf3" stroke="#331654" strokeWidth="1.5" />
      {teile}{extra}
    </svg>
  );
}
