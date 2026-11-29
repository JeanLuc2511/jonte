"use client";

import { Chips, Frage, Hinweis, type SchrittProps } from "../teile";

const G1: [string, string][] = [["bat", "Bordbatterie"], ["sol", "Solarmodule"], ["mppt", "Solar-Laderegler"], ["boost", "Ladebooster"], ["lader", "Landstrom-Ladegerät"]];
const G2: [string, string][] = [["inv", "Wechselrichter"], ["conv", "Wandler 24 → 12 V"], ["shunt", "Batteriemonitor"], ["fuse", "Hauptsicherung"], ["switch", "Hauptschalter"], ["dist", "Sicherungsverteiler"]];

export function SchrittBestand({ st, aendere }: SchrittProps) {
  const e = st.existing;
  const setze = (k: string, v: string | boolean) => aendere((s) => ({ ...s, existing: { ...s.existing, [k]: v } }));
  const knopf = ([k, n]: [string, string]) => (
    <button key={k} type="button" className="chip" aria-pressed={!!e[k]} onClick={() => setze(k, !e[k])}>{n}</button>
  );
  const zahl = (k: string, lab: string, ph: string) => (
    <div key={k}>
      <label className="feld-label" htmlFor={`ex-${k}`}>{lab}</label>
      <input className="feld" type="number" inputMode="numeric" id={`ex-${k}`} value={String(e[k] ?? "")} placeholder={ph} onChange={(ev) => setze(k, ev.target.value)} />
    </div>
  );
  const details = st.hasEx && (e.sol || e.mppt || e.boost || e.inv || e.conv || e.lader || e.fuse);
  return (
    <>
      <h2 className="heading-l">Was hast du schon?</h2>
      <p className="lead mt-3">Dann planen wir nur, was wirklich fehlt. Bei einem Neuausbau einfach weiter.</p>
      <div className="mt-6">
        <Chips werte={[{ id: "0", n: "Nein, Neuausbau" }, { id: "1", n: "Ja, einiges ist schon da" }]} wert={st.hasEx ? "1" : "0"}
          onWahl={(id) => aendere((s) => ({ ...s, hasEx: id === "1", existing: id === "1" ? s.existing : {} }))} />
      </div>
      {st.hasEx && (
        <>
          <Frage>Laden und speichern</Frage>
          <div className="flex flex-wrap gap-2">{G1.map(knopf)}</div>
          <Frage>Verteilen und absichern</Frage>
          <div className="flex flex-wrap gap-2">{G2.map(knopf)}</div>
        </>
      )}
      {st.hasEx && e.bat && (
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div>
            <label className="feld-label" htmlFor="ex-batType">Batterietyp</label>
            <select className="feld" id="ex-batType" value={e.batType === "agm" ? "agm" : "lfp"} onChange={(ev) => setze("batType", ev.target.value)}>
              <option value="lfp">Lithium (LiFePO4)</option><option value="agm">Blei (AGM / Gel)</option>
            </select>
          </div>
          {zahl("batAh", "Kapazität (Ah)", "z. B. 100")}
          <div>
            <label className="feld-label" htmlFor="ex-batU">Spannung</label>
            <select className="feld" id="ex-batU" value={String(e.batU) === "24" ? "24" : "12"} onChange={(ev) => setze("batU", ev.target.value)}>
              <option value="12">12 V</option><option value="24">24 V</option>
            </select>
          </div>
        </div>
      )}
      {details && (
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {e.sol && zahl("solWp", "Solarleistung gesamt (Wp)", "z. B. 200")}
          {e.mppt && zahl("mpptA", "Laderegler (A)", "z. B. 30")}
          {e.boost && zahl("boostA", "Ladebooster (A)", "z. B. 30")}
          {e.inv && zahl("invW", "Wechselrichter (W)", "z. B. 1000")}
          {e.conv && zahl("convA", "Wandler (A)", "z. B. 20")}
          {e.lader && zahl("laderA", "Ladegerät (A)", "z. B. 20")}
          {e.fuse && zahl("fuseA", "Hauptsicherung (A)", "z. B. 200")}
        </div>
      )}
      {st.hasEx && <Hinweis>Eckdaten sind optional. Mit ihnen sagen wir dir genauer, ob dein Bestand reicht oder ergänzt werden muss.</Hinweis>}
    </>
  );
}
