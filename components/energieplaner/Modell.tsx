"use client";

import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";
import { zeitFuerSchritt } from "@/lib/energie/ablauf";
import { ROOFS, VEHICLES } from "@/lib/energie/daten";
import type { Ergebnis, PlanerZustand } from "@/lib/energie/kern";
import { Rueckfall2D } from "./Rueckfall2D";
import type { Auswahl } from "./teile";

const Buehne = dynamic(() => import("./3d/Buehne"), {
  ssr: false,
  loading: () => <div className="raster flex h-full items-center justify-center border border-line"><p className="label text-muted">Modell lädt</p></div>,
});

let webgl: boolean | null = null;
function hatWebGL() {
  if (webgl === null) {
    try { const c = document.createElement("canvas"); webgl = !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { webgl = false; }
  }
  return webgl;
}
const nichts = () => () => {};

/** Bühne des Planers: 3D-Modell, wenn der Browser es kann – sonst der 2D-Grundriss. */
export function Modell({ st, r, schritt, auswahl, onAuswahl }: { st: PlanerZustand; r: Ergebnis | null; schritt: number; auswahl: Auswahl; onAuswahl: (a: Auswahl) => void }) {
  const kann3d = useSyncExternalStore(nichts, hatWebGL, () => null);
  const dev = useSyncExternalStore(nichts, () => new URLSearchParams(location.search).has("dev"), () => false);
  const v = VEHICLES.find((x) => x.id === st.vehicle), vr = v?.variants.find((x) => x.id === st.variant);
  const dach = v && (ROOFS.find((x) => x.id === st.roof && x.fam === v.fam) ?? ROOFS.find((x) => x.fam === v.fam));

  if (kann3d === null) return <div className="raster h-full border border-line" />;
  if (!kann3d) return <Rueckfall2D st={st} r={r} hinweis="Dein Browser zeigt kein 3D. Du siehst den Grundriss, der Planer rechnet genauso." />;
  return (
    <div className="relative h-full overflow-hidden border border-line">
      <Buehne st={st} r={r} szene={schritt} fortschritt={zeitFuerSchritt(schritt)} dev={dev} auswahl={auswahl} onAuswahl={onAuswahl} />
      <div className="pointer-events-none absolute left-4 top-4 right-4">
        <p className="label text-muted">Dein Van</p>
        <p className="heading-s mt-1">{v ? `${v.n}${vr ? " · " + vr.n : ""}` : "Wähl dein Fahrzeug"}</p>
        {v && dach && <p className="text-[14px] text-muted">{dach.n}</p>}
      </div>
      {v && <p className="pointer-events-none absolute bottom-3 left-4 text-[13px] text-muted">Ziehen zum Drehen, Scrollen oder Zwei-Finger-Geste zum Zoomen</p>}
    </div>
  );
}
