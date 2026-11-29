"use client";

import { VEHICLES, ROOFS } from "@/lib/energie/daten";
import type { Ergebnis, PlanerZustand } from "@/lib/energie/kern";
import { de, dur, fahrzeugTitel } from "@/lib/energie/planer";
import { Grundriss2D } from "./Grundriss2D";

/**
 * Bühne ohne 3D: 2D-Grundriss mit den wichtigsten Zahlen. Wird gezeigt, wenn WebGL fehlt
 * oder das Gerät reduzierte Bewegung verlangt – der Planer bleibt voll nutzbar.
 */
export function Rueckfall2D({ st, r, hinweis }: { st: PlanerZustand; r: Ergebnis | null; hinweis?: React.ReactNode }) {
  const v = VEHICLES.find((x) => x.id === st.vehicle), vr = v?.variants.find((x) => x.id === st.variant);
  const dach = v && (ROOFS.find((x) => x.id === st.roof && x.fam === v.fam) ?? ROOFS.find((x) => x.fam === v.fam));
  return (
    <div className="raster flex h-full min-h-[280px] flex-col justify-between border border-line p-5">
      <div>
        <p className="label text-muted">Dein Van</p>
        <p className="heading-m mt-1">{v ? `${fahrzeugTitel(v)}${vr ? " · " + vr.n : ""}` : "Noch kein Fahrzeug gewählt"}</p>
        {v && dach && <p className="text-[15px] text-muted">{dach.n}{vr ? ` · Laderaum ca. ${de(vr.lint, 1)} m` : ""}</p>}
      </div>
      {r ? (
        <div className="mx-auto my-4 w-full max-w-[620px] border border-line bg-[var(--cream)] p-2">
          <Grundriss2D lay={r.layout} cls={r.cls} techPos={r.techPos} className="w-full" />
        </div>
      ) : (
        <p className="my-6 max-w-sm text-[15px] text-muted">Wähl Fahrzeug, Länge und Grundriss. Dann siehst du hier, wie dein Ausbau aussieht.</p>
      )}
      <div>
        {r && st.trip && (
          <dl className="grid grid-cols-3 border border-line text-[14px]">
            <div className="p-3"><dt className="text-muted">Verbrauch</dt><dd className="font-condensed text-[18px] font-semibold">{de(r.dailyWh)} Wh</dd></div>
            <div className="border-l border-line p-3"><dt className="text-muted">Batterie</dt><dd className="font-condensed text-[18px] font-semibold">{r.batAh} Ah / {r.U} V</dd></div>
            <div className="border-l border-line p-3"><dt className="text-muted">Autark</dt><dd className="font-condensed text-[18px] font-semibold">{dur(r.daysNoSun, true)}</dd></div>
          </dl>
        )}
        {hinweis && <div className="mt-3 text-[14px] text-muted">{hinweis}</div>}
      </div>
    </div>
  );
}
