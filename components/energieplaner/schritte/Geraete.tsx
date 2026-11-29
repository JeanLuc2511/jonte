"use client";

import { DEVICES } from "@/lib/energie/daten";
import { de, dur } from "@/lib/energie/planer";
import { IconHaken } from "@/components/Icons";
import { Frage, type SchrittProps } from "../teile";

export function SchrittGeraete({ st, aendere, r }: SchrittProps) {
  const a = r?.autarky;
  return (
    <>
      <h2 className="heading-l">Welche Geräte willst du nutzen?</h2>
      <p className="lead mt-3">Heizung, Kochen und Warmwasser hast du schon bei der Platzierung gewählt. Jetzt die Geräte.</p>
      <Frage>Deine Geräte</Frage>
      <p className="-mt-1 mb-3 text-[14px] text-muted">Antippen zum An- und Abwählen. Die Werte sind typische Durchschnittswerte.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {DEVICES.map((d) => {
          const an = !!st.devices[d.id], ov = st.over[d.id] || {};
          const setzeOv = (p: { w?: number; h?: number; open?: boolean }) => aendere((s) => ({ ...s, over: { ...s.over, [d.id]: { ...s.over[d.id], ...p } } }));
          return (
            <div key={d.id} className={`border ${an ? "border-line-strong bg-surface-strong" : "border-line bg-surface"}`}>
              <button type="button" aria-pressed={an} className="flex min-h-[52px] w-full items-start gap-3 px-4 py-3 text-left"
                onClick={() => aendere((s) => ({ ...s, devices: { ...s.devices, [d.id]: an ? 0 : 1 }, dogTouched: d.id === "luefter" ? true : s.dogTouched }))}>
                <span className={`mt-0.5 inline-flex h-6 w-6 flex-none items-center justify-center rounded-[3px] border border-line-strong ${an ? "bg-[var(--border-strong)] text-bg" : ""}`}>{an && <IconHaken width={16} height={16} />}</span>
                <span>
                  <span className="block font-condensed text-[18px] font-semibold leading-tight">{d.n}</span>
                  <span className="block text-[14px] text-muted">{d.ac ? "230 V" : "12 V"} · {de(ov.w ?? d.w!)} W · {de(ov.h ?? d.h!, 2)} h/Tag{d.perP ? " je Person" : ""}</span>
                </span>
              </button>
              {an && (
                <div className="px-4 pb-3">
                  <button type="button" className="font-condensed text-[14px] font-semibold uppercase tracking-[0.06em] text-accent underline-offset-4 hover:underline" onClick={() => setzeOv({ open: !ov.open })}>{ov.open ? "Fertig" : "Anpassen"}</button>
                  {ov.open && (
                    <div className="mt-2 grid grid-cols-2 gap-3">
                      <label className="feld-label !mb-0">Watt
                        <input className="feld mt-1" type="number" value={ov.w ?? d.w} onChange={(e) => { const v = parseFloat(e.target.value); setzeOv({ w: v > 0 ? v : undefined }); }} />
                      </label>
                      <label className="feld-label !mb-0">Std./Tag
                        <input className="feld mt-1" type="number" step="0.1" value={ov.h ?? d.h} onChange={(e) => { const v = parseFloat(e.target.value.replace(",", ".")); setzeOv({ h: v >= 0 ? v : undefined }); }} />
                      </label>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {r && a && (
        <div className="mt-6 grid grid-cols-3 border border-line-strong">
          <div className="p-3"><b className="heading-s block">{de(r.dailyWh)} Wh</b><span className="text-[14px] text-muted">Verbrauch pro Tag</span></div>
          <div className="border-l border-line p-3"><b className="heading-s block">{r.batAh} Ah</b><span className="text-[14px] text-muted">Batterie, {r.U} V</span></div>
          <div className="border-l border-line p-3"><b className="heading-s block">{a.ok ? dur(a.have, true) : "nur " + dur(a.have, true)}</b><span className="text-[14px] text-muted">{a.ok ? "autark möglich" : `statt ${de(a.want)} Tagen gewünscht`}</span></div>
        </div>
      )}
    </>
  );
}
