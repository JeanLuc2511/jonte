"use client";

import { PEOPLE } from "@/lib/energie/daten";
import { grundrisse, klasseVon, ohnePlatz } from "@/lib/energie/planer";
import { Grundriss2D } from "../Grundriss2D";
import { Chips, Frage, Hinweis, Kachel, type SchrittProps } from "../teile";

export function SchrittAufbau({ st, aendere }: SchrittProps) {
  const cls = klasseVon(st);
  const liste = st.people && cls ? grundrisse(cls, st.people) : [];
  return (
    <>
      <h2 className="heading-l">Wer reist mit?</h2>
      <p className="lead mt-3">Davon hängen Grundriss, Verbrauch und die Lage der Technik ab.</p>
      <div className="mt-6">
        <Chips werte={PEOPLE} wert={st.people} onWahl={(id) => aendere((s) => (s.people === id ? s : ohnePlatz({ ...s, people: id, layout: null })))} />
      </div>
      <div className="mt-2">
        <button type="button" className="chip" aria-pressed={st.dog} onClick={() => aendere((s) => ({ ...s, dog: !s.dog }))}>Mit Hund</button>
      </div>
      {cls && liste.length > 0 && (
        <>
          <Frage>Welcher Grundriss kommt deinem Plan am nächsten?</Frage>
          <div className="grid gap-2 sm:grid-cols-2">
            {liste.map((l) => (
              <Kachel key={l.id} aktiv={st.layout === l.id} titel={l.n} text={l.d} onClick={() => aendere((s) => ohnePlatz({ ...s, layout: l.id }))}>
                <Grundriss2D lay={l} cls={cls} className="mb-2 w-full" />
              </Kachel>
            ))}
          </div>
          <Hinweis>Im nächsten Schritt legst du fest, wo Technik, Tanks und Heizung hinkommen. Daraus berechnen wir die Kabelwege.</Hinweis>
        </>
      )}
    </>
  );
}
