"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ENERGIE_FAHRZEUGE } from "@/lib/daten/energie-fahrzeuge";
import { VEHICLES } from "@/lib/energie/daten";
import { defaultRoof, startZustand, type PlanerZustand, type StufeId } from "@/lib/energie/kern";
import { SPRINTER_ID, kombiAusLaenge } from "@/lib/energie/sprinter";
import { mitKombi, mitPlatz, offen, planAusCode, platzVorschlag, rechneErgebnis, vorschau } from "@/lib/energie/planer";
import { STEPS } from "@/lib/energie/planer-daten";
import { Ergebnis } from "./Ergebnis";
import { Modell } from "./Modell";
import { SchrittAufbau } from "./schritte/Aufbau";
import { SchrittBestand } from "./schritte/Bestand";
import { SchrittFahrzeug } from "./schritte/Fahrzeug";
import { SchrittGeraete } from "./schritte/Geraete";
import { SchrittPlatzierung } from "./schritte/Platzierung";
import { SchrittReise } from "./schritte/Reise";
import type { Auswahl } from "./teile";

const SCHRITTE = [SchrittFahrzeug, SchrittAufbau, SchrittPlatzierung, SchrittReise, SchrittBestand, SchrittGeraete];

/** Fahrzeugtypen der Garage → Fahrzeuge des Planers (Crafter und Sprinter teilen sich einen Eintrag). */
const AUS_GARAGE: Record<string, string> = { sprinter: SPRINTER_ID, crafter: "sprinter", ducato: "ducato", transit: "transit", daily: "daily", anderes: "anderes" };

/** Startzustand, optional mit vorbelegtem Fahrzeug (Einstieg aus „Meine Garage“). Die Länge wählt die nächste Variante. */
function anfang(start?: { fahrzeug?: string; laenge?: number }): PlanerZustand {
  const st = startZustand(), v = VEHICLES.find((x) => x.id === (AUS_GARAGE[start?.fahrzeug ?? ""] ?? start?.fahrzeug));
  if (!v) return st;
  if (v.id === SPRINTER_ID) return mitKombi(st, kombiAusLaenge(start?.laenge));
  let variant: string | null = null;
  if (start?.laenge && isFinite(start.laenge)) {
    const naechste = ENERGIE_FAHRZEUGE.filter((f) => f.id === v.id).map((f) => ({ id: f.variante, d: Math.abs(f.laengeAussen.m - start.laenge!) })).sort((a, b) => a.d - b.d)[0];
    if (naechste && naechste.d <= 0.45) variant = naechste.id;
  }
  return { ...st, vehicle: v.id, variant, roof: defaultRoof(v.fam) };
}

export function Planer({ start }: { start?: { fahrzeug?: string; laenge?: number } }) {
  const [st, setSt] = useState<PlanerZustand>(() => anfang(start));
  const [step, setStep] = useState(0);
  const [maxStep, setMaxStep] = useState(0);
  const [tier, setTier] = useState<StufeId>("m");
  const [auswahl, setAuswahl] = useState<Auswahl>(null);
  const oben = useRef<HTMLDivElement>(null), modell = useRef<HTMLDivElement>(null);
  // Auswahl aus Stückliste oder Kabeltabelle: das Modell kommt ins Bild
  const ausListe = (a: Auswahl) => { setAuswahl(a); if (a) modell.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); };

  // Geteilter Plan aus dem Link (#plan=…) – erst im Browser lesbar.
  useEffect(() => {
    const lies = () => {
      if (!location.hash.startsWith("#plan=")) return;
      const plan = planAusCode(location.hash.slice(6));
      if (plan) { setSt(plan); setStep(6); setMaxStep(6); }
    };
    lies();
    window.addEventListener("hashchange", lies);
    return () => window.removeEventListener("hashchange", lies);
  }, []);

  const r = useMemo(() => vorschau(st), [st]);
  const ergebnis = useMemo(() => {
    if (step !== 6) return null;
    try { return rechneErgebnis(st, tier); } catch { return null; }
  }, [st, tier, step]);
  const fehlt = offen(st, step);

  const gehe = (n: number) => {
    setSt((s) => {
      let neu = s;
      // Platzierung beim ersten Besuch vorschlagen (fließt in die Kabelwege ein)
      if (n === 2 && !s.place) { const v = vorschau(s); if (v) neu = mitPlatz(s, platzVorschlag(v, s)); }
      // Mit Hund: Dachlüfter vorschlagen, solange du ihn nicht selbst abgewählt hast
      if (n === 5 && s.dog && !s.dogTouched) neu = { ...neu, devices: { ...neu.devices, luefter: 1 } };
      return neu;
    });
    setStep(n); setMaxStep((m) => Math.max(m, n)); setAuswahl(null);
    oben.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const neu = () => {
    history.replaceState(null, "", location.pathname + location.search);
    setSt(anfang()); setStep(0); setMaxStep(0); setAuswahl(null);
  };

  const Schritt = SCHRITTE[step];
  const buehne = <Modell st={ergebnis?.sv ?? st} r={ergebnis?.r ?? r} schritt={step} auswahl={auswahl} onAuswahl={setAuswahl} />;

  return (
    <section className="seite scroll-mt-4 pb-8 pt-5 lg:pb-12 lg:pt-6" ref={oben}>
      <nav aria-label="Schritte" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-3">
        {STEPS.map((s, i) => (
          <button key={s} type="button" disabled={i > maxStep} aria-current={i === step ? "step" : undefined} onClick={() => gehe(i)}
            className={`flex min-h-11 flex-none items-center gap-2 border px-3 font-condensed text-[15px] font-semibold uppercase tracking-[0.06em] disabled:cursor-not-allowed disabled:opacity-40 ${i === step ? "border-line-strong bg-gelb text-dunkel" : "border-line text-ink hover:bg-surface-strong"}`}>
            <span className="opacity-70">{i + 1}</span>{s}
          </button>
        ))}
      </nav>

      {step < 6 ? (
        <div className="mt-3 grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-8">
          {/* Die Bühne bleibt beim Ausfüllen im Blick: am Handy klebt sie unter der Kopfzeile, am Laptop rechts */}
          <div className="sticky top-[108px] z-20 -mx-5 h-[34vh] min-h-[220px] bg-dunkel sm:mx-0 sm:h-[360px] lg:top-32 lg:order-2 lg:h-[min(640px,calc(100vh-14rem))] lg:self-start">{buehne}</div>
          <div className="buehne einblenden p-5 sm:p-8 lg:order-1" key={step}>
            <Schritt st={st} aendere={setSt} r={r} tier={tier} />
            <p role="status" className="mt-8 min-h-6 text-[15px] font-semibold">{fehlt.length ? "Noch offen: " + fehlt.join(", ") : ""}</p>
            <div className="mt-2 flex flex-wrap justify-between gap-3">
              {step > 0 ? <button type="button" className="btn btn-outline" onClick={() => gehe(step - 1)}>Zurück</button> : <span />}
              <button type="button" className="btn btn-primary" disabled={fehlt.length > 0} onClick={() => gehe(step + 1)}>{step === 5 ? "Mein System berechnen" : "Weiter"}</button>
            </div>
          </div>
        </div>
      ) : ergebnis ? (
        <div className="mt-3">
          <div ref={modell} className="h-[380px] scroll-mt-32 sm:h-[460px] lg:h-[min(680px,calc(100vh-14rem))]">{buehne}</div>
          <div className="einblenden mt-10">
            <Ergebnis st={st} aendere={setSt} tier={tier} setTier={setTier} gehe={gehe} neu={neu} d={ergebnis} auswahl={auswahl} onAuswahl={ausListe} />
          </div>
        </div>
      ) : (
        <div className="karte mt-3 p-6">
          <p>Da fehlt noch eine Angabe. Geh die Schritte bitte noch einmal durch.</p>
          <button type="button" className="btn btn-outline mt-4" onClick={() => gehe(0)}>Zum ersten Schritt</button>
        </div>
      )}
    </section>
  );
}
