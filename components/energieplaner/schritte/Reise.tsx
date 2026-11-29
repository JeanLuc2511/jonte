"use client";

import { PEOPLE, SHOWER, TRIPS, WBASE } from "@/lib/energie/daten";
import { compute, plan, showerOf, waterModel } from "@/lib/energie/kern";
import { de, dur, eur, tage } from "@/lib/energie/planer";
import { SHOWERS } from "@/lib/energie/planer-daten";
import { Beispiel } from "@/components/Bausteine";
import { Chips, Frage, Hinweis, Kachel, Schieber, Zettel, type SchrittProps } from "../teile";

function DuschVergleich({ st, tier }: Pick<SchrittProps, "st" | "tier">) {
  const rows: { id: string; n: string; lf: number; wh: number; total: number }[] = [];
  for (const x of SHOWERS) {
    if (x.id === "loop" && st.water === "kein") continue;
    try {
      const s2 = { ...st, shower: x.id, _noAdv: true, trip: st.trip || "urlaub", heat: st.heat || "keine", cook: st.cook || "kein", water: st.water || "kein" };
      delete s2.wTank;
      const r2 = compute(s2), pl = plan(s2, tier, {}), W2 = waterModel(r2, s2);
      rows.push({ id: x.id, n: x.n, lf: W2.lf, wh: r2.dailyWh, total: pl.total });
    } catch { /* unvollständige Angaben: Zeile auslassen */ }
  }
  if (rows.length < 2) return null;
  const cur = showerOf(st), nor = rows.find((x) => x.id === "normal"), lp = rows.find((x) => x.id === "loop");
  const dl = nor && lp ? nor.lf - lp.lf : 0, dc = nor && lp ? lp.total - nor.total : 0, dw = nor && lp ? lp.wh - nor.wh : 0;
  return (
    <>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[26rem] text-left text-[15px]">
          <thead className="label text-muted"><tr><th className="py-2 pr-3">Variante</th><th className="py-2 pr-3 text-right">Tanks</th><th className="py-2 pr-3 text-right">Strom pro Tag</th><th className="py-2 text-right">Strom und Wasser</th></tr></thead>
          <tbody>
            {rows.map((x) => (
              <tr key={x.id} className={`border-t border-line ${x.id === cur ? "bg-surface-strong" : ""}`}>
                <td className="py-2 pr-3 font-semibold">{x.n}</td><td className="py-2 pr-3 text-right">{x.lf} Liter</td>
                <td className="py-2 pr-3 text-right">{de(x.wh)} Wh</td><td className="py-2 text-right">ca. {eur(x.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {nor && lp && (
        <Hinweis>
          <b>Endlosdusche statt normaler Dusche:</b> {dl > 0 ? `ca. ${dl} Liter weniger Tank (${dl} kg weniger Gewicht)` : "gleiche Tankgröße"},{" "}
          {dc > 0 ? `Mehrpreis ca. ${eur(dc)} (die Dusche kostet ca. 2.790 €, kleinere Tanks sparen einen Teil)` : `Ersparnis ca. ${eur(-dc)}`}, Strom {dw >= 0 ? "+" : ""}{de(dw)} Wh pro Tag{dw > 0 ? " (Schätzwert, siehe Hinweise im Ergebnis)" : ""}.
          Sie braucht Warmwasser aus Boiler oder Heizung. <Beispiel>Beispielpreise</Beispiel>
        </Hinweis>
      )}
    </>
  );
}

export function SchrittReise({ st, aendere, tier }: SchrittProps) {
  const t = TRIPS.find((x) => x.id === st.trip);
  const ppl = PEOPLE.find((x) => x.id === st.people)?.p ?? 2;
  const W = waterModel({ people: ppl }, st), need = W.auto, days = st.days ?? t?.days ?? 3;
  return (
    <>
      <h2 className="heading-l">Wie reist du?</h2>
      <p className="lead mt-3">Die Reiseart bestimmt, wie viel Sonne wir einplanen können und wie viel geheizt wird.</p>
      <div className="mt-6 grid gap-2 sm:grid-cols-2">
        {TRIPS.map((x) => (
          <Kachel key={x.id} aktiv={st.trip === x.id} titel={x.n} text={x.d} onClick={() => aendere((s) => (s.trip === x.id ? s : { ...s, trip: x.id, days: x.days }))} />
        ))}
      </div>
      {t && (
        <>
          <Frage htmlFor="ep-tage">Wie viele Tage willst du autark stehen?</Frage>
          <Schieber id="ep-tage" min={1} max={7} step={1} wert={days} ausgabe={tage(days)} onWert={(v) => aendere((s) => ({ ...s, days: v }))} />
          <Hinweis>Autark heißt: ohne Landstrom und ohne Fahren. Die Batterie soll so lange reichen, auch wenn die Sonne mal nicht scheint.</Hinweis>

          <Frage>Wie duschst du?</Frage>
          <Chips label="Duschart" wert={showerOf(st)} onWahl={(id) => aendere((s) => ({ ...s, shower: id }))}
            werte={SHOWERS.map((x) => ({ id: x.id, n: `${x.n} (${WBASE + SHOWER[x.id]} L pro Person und Tag)`, aus: x.id === "loop" && st.water === "kein", titel: x.id === "loop" && st.water === "kein" ? "Braucht Warmwasser aus Boiler oder Heizung" : undefined }))} />
          {st.water === "kein" && <Hinweis>Die Endlosdusche braucht Warmwasser. Wähl bei der Platzierung einen Boiler oder eine Heizung mit Warmwasser, wenn du sie nutzen willst.</Hinweis>}
          <DuschVergleich st={st} tier={tier} />
          <Zettel className="mt-4"><b>Deine Tankgröße:</b> Für {tage(days)} mit {ppl} {ppl === 1 ? "Person" : "Personen"} empfehlen wir ca. <b>{need} Liter</b> Frischwasser und einen gleich großen Abwassertank. Das ist Wasser ohne Nachfüllen. Wer unterwegs auffüllt, kommt mit weniger aus.</Zettel>
          <Frage htmlFor="ep-tank">Tankgröße anpassen</Frage>
          <Schieber id="ep-tank" min={20} max={200} step={10} wert={W.lf} ausgabe={`${W.lf} Liter`} onWert={(v) => aendere((s) => ({ ...s, wTank: v }))} />
          {W.manual && <button type="button" className="btn btn-ghost" onClick={() => aendere((s) => { const n = { ...s }; delete n.wTank; return n; })}>Auf Empfehlung zurücksetzen</button>}
          <Hinweis>{W.lf} Liter wiegen {W.lf} kg. Die Lage im Van prüfst du bei der Platzierung. Der Abwassertank ist gleich groß.</Hinweis>
          {W.manual && W.lf < need && <Zettel ton="warn" className="mt-3">Mit {W.lf} Litern reicht dein Wasser nur ca. {dur(W.daysF)}. Für {tage(days)} bräuchtest du ca. {need} Liter.</Zettel>}

          <Frage>Fährst du an den meisten Reisetagen ein Stück?</Frage>
          <Chips werte={[{ id: "ja", n: "Ja, fast täglich" }, { id: "nein", n: "Nein, eher stehen" }]} wert={st.drive} onWahl={(id) => aendere((s) => ({ ...s, drive: id }))} />
          <Frage>Willst du im Schatten stehen und trotzdem Solarstrom nutzen?</Frage>
          <Chips werte={[{ id: "0", n: "Nein, das Dach reicht" }, { id: "1", n: "Ja, mit externen Solarmodulen" }]} wert={st.ext ? "1" : "0"} onWahl={(id) => aendere((s) => ({ ...s, ext: id === "1" }))} />
          <Zettel className="mt-4"><b>Unser Tipp:</b> Plan eine Außen-Solarsteckdose ein. Daran schließt du faltbare Module an, die du 10 bis 30 Meter vom Van entfernt in die Sonne stellst. So parkst du im Schatten und lädst trotzdem.</Zettel>
          {st.ext && (
            <>
              <Frage>Wie weit stehen die Module ungefähr vom Van entfernt?</Frage>
              <Chips werte={[{ id: "10", n: "bis 10 m" }, { id: "20", n: "bis 20 m" }, { id: "30", n: "bis 30 m" }]} wert={String(st.extL || "20")} onWahl={(id) => aendere((s) => ({ ...s, extL: id }))} />
              <Hinweis>Je weiter weg, desto dicker muss das Kabel sein. Das rechnen wir für dich mit.</Hinweis>
            </>
          )}
        </>
      )}
    </>
  );
}
