"use client";

import { ROOFS, ROOFUSE, VEHICLES, YEARS } from "@/lib/energie/daten";
import { defaultRoof } from "@/lib/energie/kern";
import { ohnePlatz, klasseVon } from "@/lib/energie/planer";
import { PRESETS } from "@/lib/energie/planer-daten";
import { LAYOUTS } from "@/lib/energie/daten";
import { Chips, Frage, Hinweis, Kachel, type SchrittProps } from "../teile";

/** Seitenansicht als Linienzeichnung – ersetzt die Fotos aus dem Prototyp. */
function VanSkizze({ len, hoch, bus }: { len: number; hoch: boolean; bus: boolean }) {
  const L = 96 + len * 30, H = hoch ? 54 : bus ? 38 : 46, y0 = 70 - H, x1 = 12 + L, nase = bus ? 30 : 34;
  return (
    <svg viewBox="0 0 250 86" className="h-16 w-full" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="miter" aria-hidden="true">
      <path d={`M12 70 V${y0} H${x1} L${x1 + nase * 0.55} ${y0 + H * 0.5} L${x1 + nase} ${y0 + H * 0.62} V70 Z`} />
      <path d={`M${x1 + 2} ${y0 + 5} L${x1 + nase * 0.5} ${y0 + H * 0.5} H${x1 + 2} Z`} />
      <path d={`M${x1 - 30} ${y0 + 8} h22 v${H - 14} h-22 z`} />
      <circle cx="40" cy="71" r="9" fill="var(--bg)" /><circle cx={x1 + nase - 18} cy="71" r="9" fill="var(--bg)" />
    </svg>
  );
}

export function SchrittFahrzeug({ st, aendere }: SchrittProps) {
  const v = VEHICLES.find((x) => x.id === st.vehicle);
  return (
    <>
      <h2 className="heading-l">Was fährst du?</h2>
      <p className="lead mt-3">Aus Fahrzeug und Länge leiten wir Dachfläche für Solar und typische Kabelwege ab. Du musst nichts ausmessen.</p>

      <div className="karte mt-6 p-4">
        <p className="label text-display">Schnellstart (optional)</p>
        <Hinweis className="!mt-1">Wähl ein Profil, wir füllen die späteren Fragen vor. Du kannst danach alles ändern.</Hinweis>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {PRESETS.map((p) => (
            <Kachel key={p.id} aktiv={st.preset === p.id} titel={p.n} text={p.d} onClick={() => aendere((s) => {
              if (s.preset === p.id) return { ...s, preset: null };
              const n = { ...s, ...structuredClone(p.v), preset: p.id, dogTouched: false, over: {} };
              const cls = klasseVon(n);
              if (n.layout && (!cls || !LAYOUTS[cls].some((l) => l.id === n.layout && l.ppl.includes(n.people!)))) return ohnePlatz({ ...n, layout: null });
              return n;
            })} />
          ))}
        </div>
      </div>

      <Frage>Dein Fahrzeug</Frage>
      <div className="grid gap-2 xs:grid-cols-2 xl:grid-cols-3">
        {[...VEHICLES].sort((a, b) => +(a.id === "anderes") - +(b.id === "anderes")).map((x) => (
          <Kachel key={x.id} aktiv={st.vehicle === x.id} titel={x.n} text={x.d} onClick={() => aendere((s) => {
            if (s.vehicle === x.id) return s;
            const roof = ROOFS.some((r) => r.id === s.roof && r.fam === x.fam) ? s.roof : defaultRoof(x.fam);
            return ohnePlatz({ ...s, vehicle: x.id, variant: null, layout: null, roof });
          })}>
            <VanSkizze len={x.variants[x.variants.length - 1].lint - 2.3} hoch={x.fam === "kw"} bus={x.fam === "bus"} />
          </Kachel>
        ))}
      </div>

      {v && (
        <>
          <Frage>Länge / Variante</Frage>
          <Chips werte={v.variants} wert={st.variant} onWahl={(id) => aendere((s) => (s.variant === id ? s : ohnePlatz({ ...s, variant: id, layout: null })))} />
          <Frage>{v.fam === "kw" ? "Dachhöhe" : "Dach"}</Frage>
          <Chips werte={ROOFS.filter((r) => r.fam === v.fam)} wert={st.roof} onWahl={(id) => aendere((s) => ({ ...s, roof: id }))} />
          {v.fam === "kw" && <Hinweis>Die Bezeichnungen unterscheiden sich je Hersteller (z. B. Sprinter: Standard, Hoch, Superhoch). Nimm die Variante, die deiner am nächsten kommt. Daraus schätzen wir die nutzbare Dachfläche für Solar.</Hinweis>}
          <Frage>Was ist schon auf dem Dach?</Frage>
          <Chips werte={ROOFUSE} wert={st.roofUse} onWahl={(id) => aendere((s) => ({ ...s, roofUse: id }))} />
          <Frage>Baujahr ungefähr</Frage>
          <Chips werte={YEARS} wert={st.year} onWahl={(id) => aendere((s) => ({ ...s, year: id }))} />
          <Hinweis>Das Baujahr verrät, welche Lichtmaschine verbaut ist. Davon hängt der passende Ladebooster ab.</Hinweis>
        </>
      )}
    </>
  );
}
