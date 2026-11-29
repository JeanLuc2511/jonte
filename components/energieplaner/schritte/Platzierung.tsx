"use client";

import { COOK, HEAT, WATER } from "@/lib/energie/daten";
import { waterModel, type Hoehe } from "@/lib/energie/kern";
import { kabelText, mitPlatz, ohnePlatz, platzChecks, platzTeile, platzVorschlag } from "@/lib/energie/planer";
import { PH, PL } from "@/lib/energie/planer-daten";
import { Grundriss2D, SKIZZE } from "../Grundriss2D";
import { Chips, Frage, Hinweis, Zettel, type SchrittProps } from "../teile";

export function SchrittPlatzierung({ st, aendere, r }: SchrittProps) {
  if (!r) return <p>Bitte erst die vorigen Schritte ausfüllen.</p>;
  const P = st.place ?? platzVorschlag(r, st);
  const teile = platzTeile(st);
  const sel = teile.includes(P.sel) ? P.sel : "strom", q = P.items[sel];
  const chk = platzChecks(r, P, st);
  const W = SKIZZE.W[r.cls], px = (p: { x: number }) => SKIZZE.x0 + p.x * W, py = (p: { y: number }) => SKIZZE.y0 + p.y * SKIZZE.H;
  const WM = waterModel(r, st);
  const setze = (f: (p: typeof P) => typeof P) => aendere((s) => mitPlatz(s, f(s.place ?? platzVorschlag(r, s))));

  return (
    <>
      <h2 className="heading-l">Was kommt in deinen Van, und wohin?</h2>
      <p className="lead mt-3">Erst die großen Fragen, dann setzt du alles in den Grundriss. Daraus berechnen wir Kabel- und Leitungswege. Strom und Wasser sollten getrennt liegen, das prüfen wir gleich mit.</p>
      <Frage>Womit heizt du?</Frage>
      <Chips werte={HEAT} wert={st.heat} onWahl={(id) => aendere((s) => ({ ...s, heat: id }))} />
      <Frage>Womit kochst du?</Frage>
      <Chips werte={COOK} wert={st.cook} onWahl={(id) => aendere((s) => ({ ...s, cook: id }))} />
      <Frage>Warmwasser?</Frage>
      <Chips werte={WATER} wert={st.water} onWahl={(id) => aendere((s) => ({ ...s, water: id }))} />

      <Frage>Jetzt platzieren</Frage>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Was platzieren">
        {teile.map((k) => (
          <button key={k} type="button" className="chip" aria-pressed={sel === k} onClick={() => setze((p) => ({ ...p, sel: k }))}>
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold text-white" style={{ background: PL[k].c }}>{PL[k].s}</span>
            {PL[k].n}
          </button>
        ))}
      </div>
      <Hinweis><b>{PL[sel].n}:</b> {PL[sel].d}. Tipp in den Grundriss, um das Teil zu setzen. Dann wähl die Höhe:</Hinweis>
      <div className="mt-2">
        <Chips label="Höhe" werte={PH} wert={q.h} onWahl={(id) => setze((p) => ({ ...p, sel, items: { ...p.items, [sel]: { ...p.items[sel], h: id as Hoehe } } }))} />
      </div>
      <div className="mt-4 border border-line bg-[var(--cream)] p-2">
        <Grundriss2D
          lay={r.layout} cls={r.cls} ohneTechnik className="w-full"
          onTipp={(x, y) => setze((p) => ({ ...p, sel, items: { ...p.items, [sel]: { ...p.items[sel], x, y } } }))}
          extra={
            <g pointerEvents="none">
              {chk.pairs.map(([a, b, t]) => (
                <line key={a + b} x1={px(P.items[a])} y1={py(P.items[a])} x2={px(P.items[b])} y2={py(P.items[b])} stroke={t === "bad" ? "#7934c7" : "#a38879"} strokeWidth="2" strokeDasharray="4 3" />
              ))}
              {teile.map((k) => {
                const p = P.items[k], m = PL[k], an = sel === k;
                return (
                  <g key={k}>
                    <circle cx={px(p)} cy={py(p)} r={an ? 11 : 9} fill={m.c} stroke="#fff" strokeWidth="2" strokeDasharray={p.h === "unter" ? "3 2" : undefined} />
                    {an && <circle cx={px(p)} cy={py(p)} r="14" fill="none" stroke={m.c} strokeWidth="2" />}
                    <text x={px(p)} y={py(p) + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">{m.s}</text>
                  </g>
                );
              })}
            </g>
          }
        />
      </div>
      <Hinweis>Fahrerhaus links, Fahrerseite oben, Beifahrerseite unten. Gestrichelter Rand: unterflur. Gestrichelte Linie: zu dicht.</Hinweis>
      <Hinweis>Die Größe der Wassertanks legst du im nächsten Schritt fest, passend zu deiner Standzeit. Bis dahin rechnen wir mit {WM.lf} Litern Frischwasser und {WM.lg} Litern Abwasser.</Hinweis>
      <div className="mt-4 grid gap-2">
        {chk.list.map((c, i) => <Zettel key={i} ton={c.t}>{c.m}</Zettel>)}
      </div>
      <Hinweis>Die Lage der Elektrik-Technik fließt in deine Kabelberechnung ein: {kabelText(st)}. Die Abstände und Regeln sind Faustwerte für die Planung. Die genaue Ausführung klärt eine Fachkraft.</Hinweis>
      <button type="button" className="btn btn-ghost mt-1" onClick={() => aendere((s) => mitPlatz(ohnePlatz(s), platzVorschlag(r, s)))}>Auf Vorschlag zurücksetzen</button>
    </>
  );
}
