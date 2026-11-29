"use client";

import { ROOFS, ROOFUSE, VEHICLES, YEARS } from "@/lib/energie/daten";
import { defaultRoof } from "@/lib/energie/kern";
import { fahrzeugTitel, fahrzeugZusatz, mitKombi, ohnePlatz, klasseVon } from "@/lib/energie/planer";
import { FELDER, SPRINTER_ID, STANDARD_KOMBI, grund, kennmasse, naechste, waehlbar, wahlName, wahlVon, type Feld } from "@/lib/energie/sprinter";
import { Beispiel } from "@/components/Bausteine";
import { useState } from "react";
import { PRESETS } from "@/lib/energie/planer-daten";
import { LAYOUTS } from "@/lib/energie/daten";
import { Chips, Frage, Hinweis, Kachel, type SchrittProps } from "../teile";

/** Reihenfolge der Kacheln: Sprinter zuerst, „anderes Fahrzeug“ zuletzt */
const RANG = (id: string) => (id === SPRINTER_ID ? -1 : id === "anderes" ? 1 : 0);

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

/** Sprinter: vier Felder, nur echte Kombinationen. Was es so nicht gibt, ist ausgegraut und sagt beim Antippen, warum. */
function SprinterWahl({ st, aendere }: Pick<SchrittProps, "st" | "aendere">) {
  const kombi = st.kombi ?? STANDARD_KOMBI, wahl = wahlVon(kombi);
  const [frage, setFrage] = useState<{ feld: Feld; wert: string } | null>(null);
  const offen = frage && !waehlbar(wahl, frage.feld, frage.wert) ? frage : null;
  return (
    <>
      {FELDER.map((f) => (
        <div key={f.id}>
          <Frage>{f.name}</Frage>
          <div className="flex flex-wrap gap-2" role="group" aria-label={f.name}>
            {f.werte.map((w) => {
              const geht = waehlbar(wahl, f.id, w.id), an = wahl[f.id] === w.id;
              return (
                <button key={w.id} type="button" aria-pressed={an} aria-disabled={!geht} className={`chip !whitespace-normal text-left ${geht ? "" : "border-dashed opacity-45"}`}
                  onClick={() => { if (geht) { setFrage(null); aendere((s) => mitKombi(s, kombi.split("-").map((x, i) => (["laenge", "dach", "antrieb", "bereifung"][i] === f.id ? w.id : x)).join("-"))); } else setFrage({ feld: f.id, wert: w.id }); }}>
                  {w.n}
                </button>
              );
            })}
          </div>
          {offen?.feld === f.id && (
            <p role="status" className="mt-2 border-l-2 border-lila bg-surface px-3 py-2 text-[15px] leading-snug">
              {grund(offen.feld, offen.wert)}{" "}
              <button type="button" className="font-semibold underline underline-offset-4" onClick={() => { const ziel = naechste(wahl, offen.feld, offen.wert); setFrage(null); aendere((s) => mitKombi(s, ziel)); }}>
                Auf {wahlName(offen.feld, offen.wert)} umstellen
              </button>
            </p>
          )}
        </div>
      ))}
      <dl className="mt-6 grid grid-cols-2 border border-line-strong sm:grid-cols-4">
        {kennmasse(kombi).map((k, i) => (
          <div key={k.id} className={`p-3 ${i ? "border-l border-line" : ""} ${i === 2 ? "max-sm:border-l-0" : ""} ${i > 1 ? "max-sm:border-t max-sm:border-line" : ""}`}>
            <dt className="label text-muted">{k.name}</dt>
            <dd className="heading-s">{k.m.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 3 })} m</dd>
            {!k.geprueft && <Beispiel>Schätzwert</Beispiel>}
          </div>
        ))}
      </dl>
      <Hinweis>Maße aus den Mercedes-Unterlagen. Im Modell siehst du sie als Maßlinien am Wagen.</Hinweis>
    </>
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
        {[...VEHICLES].sort((a, b) => RANG(a.id) - RANG(b.id)).map((x) => (
          <Kachel key={x.id} aktiv={st.vehicle === x.id} titel={fahrzeugTitel(x)} text={fahrzeugZusatz(x)} onClick={() => aendere((s) => {
            if (s.vehicle === x.id) return s;
            if (x.id === SPRINTER_ID) return mitKombi(ohnePlatz({ ...s, layout: null }), s.kombi ?? STANDARD_KOMBI);
            const roof = ROOFS.some((r) => r.id === s.roof && r.fam === x.fam) ? s.roof : defaultRoof(x.fam);
            return ohnePlatz({ ...s, vehicle: x.id, variant: null, layout: null, roof });
          })}>
            <VanSkizze len={x.variants[x.variants.length - 1].lint - 2.3} hoch={x.fam === "kw"} bus={x.fam === "bus"} />
          </Kachel>
        ))}
      </div>

      {v && (
        <>
          {v.id === SPRINTER_ID ? <SprinterWahl st={st} aendere={aendere} /> : (
            <>
              <Frage>Länge / Variante</Frage>
              <Chips werte={v.variants} wert={st.variant} onWahl={(id) => aendere((s) => (s.variant === id ? s : ohnePlatz({ ...s, variant: id, layout: null })))} />
              <Frage>{v.fam === "kw" ? "Dachhöhe" : "Dach"}</Frage>
              <Chips werte={ROOFS.filter((r) => r.fam === v.fam)} wert={st.roof} onWahl={(id) => aendere((s) => ({ ...s, roof: id }))} />
            </>
          )}
          {v.fam === "kw" && v.id !== SPRINTER_ID && <Hinweis>Die Bezeichnungen unterscheiden sich je Hersteller (z. B. Sprinter: Standard, Hoch, Superhoch). Nimm die Variante, die deiner am nächsten kommt. Daraus schätzen wir die nutzbare Dachfläche für Solar.</Hinweis>}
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
