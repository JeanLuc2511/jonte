"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { CONFIG, TIERS } from "@/lib/energie/daten";
import { fmt1, type Ergebnis as Rechnung, type PlanerZustand, type StufeId, type Teil } from "@/lib/energie/kern";
import { de, dur, eur, planCode, powerPick, tage, type ErgebnisDaten } from "@/lib/energie/planer";
import { WHY } from "@/lib/energie/planer-daten";
import { Beispiel } from "@/components/Bausteine";
import { Grundriss2D } from "./Grundriss2D";
import { Chips, Schieber, TeilIcon, Zettel, type Auswahl } from "./teile";

interface Props {
  st: PlanerZustand;
  aendere: (f: (s: PlanerZustand) => PlanerZustand) => void;
  tier: StufeId; setTier: (t: StufeId) => void;
  gehe: (schritt: number) => void;
  neu: () => void;
  d: ErgebnisDaten;
  auswahl: Auswahl; onAuswahl: (a: Auswahl) => void;
}

const DEMO: Record<string, string> = {
  shop: "Demo: Hier landet später die komplette Liste mit Paketrabatt im Warenkorb des Fachshops.",
  rate: "Demo: Hier wählst du später die Ratenzahlung über einen Zahlungsanbieter.",
  einbau: "Demo: Hier öffnet sich später das Anfrageformular mit deiner Planung im Anhang.",
  bucht: "Demo: Hier geht es später mit deinem Plan direkt zur Buchung der Werkstattbucht.",
};

function Klappe({ titel, sub, children, offen }: { titel: string; sub?: string; children: ReactNode; offen?: boolean }) {
  return (
    <details className="group border-t border-line" open={offen}>
      <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 py-3">
        <span><span className="heading-s block">{titel}</span>{sub && <span className="text-[15px] text-muted">{sub}</span>}</span>
        <span className="label text-accent group-open:hidden">Aufklappen</span><span className="label hidden text-accent group-open:inline">Zuklappen</span>
      </summary>
      <div className="pb-6">{children}</div>
    </details>
  );
}

function AutarkieBox({ r, aendere, gehe }: { r: Rechnung } & Pick<Props, "aendere" | "gehe">) {
  const a = r.autarky; if (a.ok) return null;
  const ad = a.adv, liste = ad?.changes.map((c) => c.t).join(" und ");
  return (
    <Zettel ton="warn" className="mt-6">
      <b>Autark stehen klappt so nicht.</b>
      <p className="mt-2">Du wolltest {tage(a.want)} autark stehen. Mit dieser Auswahl hält selbst die größte Batterie unserer Planung ({r.batAh} Ah, {r.U} V) nur ca. {dur(a.have)}.</p>
      <p className="mt-2">Die größten Verbraucher: {a.top.map((t) => `${t.n} (${de(t.wh)} Wh, ${t.pct} %)`).join(", ")}.</p>
      {ad && ad.changes.length && ad.r2 ? (
        <>
          <p className="mt-2">{ad.r2.ok
            ? <><b>So klappt es:</b> {liste}. Dann sinkt dein Bedarf von {de(r.dailyWh)} auf {de(ad.r2.dailyWh)} Wh pro Tag, und {tage(a.want)} autark sind mit {ad.r2.batAh} Ah ({ad.r2.U} V) machbar.</>
            : <><b>Das hilft schon:</b> {liste}. Dann kommst du auf rund {dur(ad.r2.have)}. Für {de(a.want)} Tage brauchst du zusätzlich Landstrom oder weniger Verbraucher.</>}</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" className="btn btn-primary btn-klein" onClick={() => aendere((s) => { const n = { ...s }; for (const c of ad.changes) n[c.key] = c.to; return n; })}>Mit dieser Umstellung rechnen</button>
            <button type="button" className="btn btn-outline btn-klein" onClick={() => gehe(5)}>Geräte selbst ändern</button>
          </div>
        </>
      ) : (
        <>
          <p className="mt-2"><b>Was du tun kannst:</b> weniger Verbraucher wählen, kürzer autark planen oder zwischendurch Landstrom nutzen.</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" className="btn btn-primary btn-klein" onClick={() => gehe(5)}>Geräte ändern</button>
            <button type="button" className="btn btn-outline btn-klein" onClick={() => gehe(3)}>Autarkie-Tage ändern</button>
          </div>
        </>
      )}
    </Zettel>
  );
}

function BudgetKarte({ st, aendere, d }: Pick<Props, "st" | "aendere" | "d">) {
  const { full, bMin, bMax, budgetOn, fr, comps, katalog } = d;
  if (bMax <= bMin) return null;
  const val = budgetOn ? Math.min(bMax, Math.max(bMin, st.budget!)) : bMax, skip = st.bskip || [];
  const wirkung = (a: NonNullable<typeof fr>["applied"][number]) => {
    if (a.id === "wl3") return "Weniger Wasser an Bord, dafür günstiger.";
    if (a.kind === "tier") return "Marke wechselt auf „Günstig“, gleiche Funktion.";
    if (a.kind === "later") return "Das kaufst du später, der Einbau bleibt vorbereitet.";
    const p: string[] = [];
    if (a.before.U !== a.after.U) p.push(`System ${a.before.U} → ${a.after.U} V`, `Batterie ${de(a.before.batAh * a.before.U / 1000, 1)} → ${de(a.after.batAh * a.after.U / 1000, 1)} kWh`);
    else if (a.before.batAh !== a.after.batAh) p.push(`Batterie ${a.before.batAh} → ${a.after.batAh} Ah`);
    p.push(`autark ${dur(a.after.have)}`);
    return p.join(", ");
  };
  const zeile = (id: string, label: string, sub: string, preis: string, an: boolean) => (
    <label key={id} className="flex min-h-[52px] cursor-pointer items-start gap-3 border-t border-line py-3">
      <input type="checkbox" className="mt-1 h-5 w-5 flex-none accent-[var(--purple-500)]" checked={an}
        onChange={(e) => aendere((s) => ({ ...s, bskip: e.target.checked ? (s.bskip || []).filter((x) => x !== id) : (s.bskip || []).concat(id) }))} />
      <span className="flex-1"><b className="block">{label}</b><span className="text-[14px] text-muted">{sub}</span></span>
      <em className="font-condensed text-[16px] font-semibold not-italic">{preis}</em>
    </label>
  );
  const spaeter = comps.filter((c) => c.later && c.buy);
  return (
    <div className="karte mt-6 p-5">
      <h3 className="heading-s">Mein Budget</h3>
      <p className="mt-2 text-[15px] text-muted">Voll ausgebaut kostet dein Plan ca. {eur(full)}. Zu viel? Stell dein Budget ein, wir schlagen Abstriche vor. An Sicherungen, Schaltern, Verteiler, Kabeln, Wasserfilter und Trinkwasserschläuchen sparen wir nie.</p>
      <div className="mt-3">
        <Schieber id="ep-budget" label="Mein Budget in Euro" min={bMin} max={bMax} step={50} wert={val} ausgabe={val >= bMax ? "voll" : "ca. " + eur(val)}
          onWert={(v) => aendere((s) => ({ ...s, budget: v >= bMax ? null : v, bskip: [] }))} />
      </div>
      <p className="mt-1 text-[14px] text-muted">Ab ca. {eur(bMin)} bekommst du ein sicheres Minimalsystem: 1 Tag autark, kleinere Wassertanks, Sicherheits- und Hygieneteile in hoher Qualität.</p>
      {budgetOn && fr && (
        <>
          {!fr.met && <Zettel ton="warn" className="mt-4">Mit diesen Einstellungen landest du bei ca. {eur(fr.total)}. Wähl einzelne Einsparungen wieder ab oder erhöh das Budget leicht.</Zettel>}
          <h4 className="label mt-5 text-display">So kommen wir auf dein Budget</h4>
          <div className="mt-2">
            {fr.applied.map((a) => zeile(a.id, a.label, wirkung(a), "−" + eur(a.saving), true))}
            {skip.map((id) => { const c = katalog.find((x) => x.id === id); return c ? zeile(id, c.label, "Du hast diese Einsparung abgewählt, dafür greifen weitere.", "", false) : null; })}
          </div>
          <p className="mt-2 text-[14px] text-muted">Häkchen raus, wenn du eine Einsparung nicht willst. Wir suchen dann eine andere.</p>
          <Zettel className="mt-4"><b>In Etappen:</b> Zuerst Batterie, Sicherungen, Verteilung und Kabel. Die Kabel sind für den Endausbau dimensioniert, du musst später nichts neu verlegen.{spaeter.length ? ` Später kommen dazu: ${spaeter.map((c) => c.n).join(", ")}.` : ""}</Zettel>
          <button type="button" className="btn btn-outline btn-klein mt-4" onClick={() => aendere((s) => ({ ...s, budget: null, bskip: [] }))}>Zurück zum vollen Plan ({eur(full)})</button>
        </>
      )}
    </div>
  );
}

function PowerKarte({ st, aendere, d }: Pick<Props, "st" | "aendere" | "d">) {
  const { r, comps, eTotal } = d;
  const pk = powerPick(r, st); if (!pk) return null;
  const m = pk.m, want = st.days || 3, drive = st.psDrive !== false && !!r.drive, solar = st.psSolar !== false, hh = Math.max(r.driveH || 1.5, 0.5);
  const solIds = ["sol", "mppt", "extmod", "extsock", "extmppt", "extcable"];
  const sysNo = Math.round(eTotal - comps.filter((c) => solIds.includes(c.id)).reduce((a, x) => a + x.cost, 0));
  const need = !!m.acc && drive && !(m.carW && m.carW * hh >= 0.5 * r.dailyWh);
  const carW = need ? m.acc!.carW : m.carW;
  const ck: { t: "ok" | "info" | "warn"; m: string }[] = [];
  ck.push(pk.d >= want ? { t: "ok", m: `Ohne Sonne und ohne Fahren reicht sie ca. ${dur(pk.d)}. Du wolltest ${tage(want)}.` } : { t: "warn", m: `Ohne Sonne und ohne Fahren reicht sie nur ca. ${dur(pk.d)}, du wolltest ${tage(want)}.` });
  if (r.acPeak > 0) ck.push({ t: "ok", m: `Dein größtes 230-V-Gerät braucht ca. ${de(r.acPeak)} W, der Ausgang schafft ${de(m.acW)} W.` });
  if (drive) {
    if (carW == null) ck.push({ t: "warn", m: "Wie schnell sie im Fahrzeug lädt, steht in den Herstellerangaben nicht eindeutig. Das klären wir vor dem Kauf." });
    else { const wh = carW * hh, pc = Math.round(wh / r.dailyWh * 100); ck.push({ t: pc >= 100 ? "ok" : "warn", m: `Beim Fahren (${de(hh, 1)} Std) lädt sie ca. ${de(wh)} Wh nach${need ? ` (mit ${m.acc!.n}, Preis folgt)` : ""}. Das sind ca. ${pc} % deines Tagesverbrauchs von ${de(r.dailyWh)} Wh.${pc < 100 ? " Allein über das Fahren kommst du so nicht aus. Plan Solar oder Landstrom ein." : ""}` }); }
  }
  if (solar) {
    if (m.solarW == null) ck.push({ t: "info", m: "Solar: Module schließt du per Stecker an. Den genauen Eingang (Spannung und Leistung) prüfen wir im Datenblatt." });
    else ck.push(r.wp <= m.solarW ? { t: "ok", m: `Solar: Der Eingang nimmt bis ${de(m.solarW)} W. Dein geplantes Dachsolar mit ${de(r.wp)} Wp passt (ca. ${de(r.solarWh)} Wh pro Tag).` } : { t: "warn", m: `Solar: Der Eingang nimmt nur ${de(m.solarW)} W, dein Dachsolar hat ${de(r.wp)} Wp. Mehr wird nicht genutzt.` });
  }
  ck.push({ t: "info", m: `Gewicht${m.kg ? " ca. " + de(m.kg, 1) + " kg" : " bitte beim Hersteller prüfen"}. Sie muss im Van sicher befestigt sein, sonst fliegt sie bei einem Unfall los. Plan Lüftung ein.` });
  ck.push({ t: "info", m: "Fest verbaute 12-V-Verbraucher (Licht, Pumpe, Kühlschrank) brauchen weiter Sicherung, Verteiler und Kabel. Das ist im Powerstation-Preis nicht enthalten." });
  ck.push({ t: "warn", m: "Geht in der Powerstation etwas kaputt, tauschst du meist die ganze Station. Beim Einbau-System tauschst du nur das defekte Einzelteil." });
  const jaNein = (wert: boolean, f: (v: boolean) => void, label: string) => (
    <Chips label={label} werte={[{ id: "1", n: "Ja" }, { id: "0", n: "Nein" }]} wert={wert ? "1" : "0"} onWahl={(id) => f(id === "1")} />
  );
  const zeilen: [string, string, string][] = [
    ["Preis", `ca. ${eur(sysNo)} (ohne Solar)`, `ca. ${eur(m.price)} (Platzhalter, ohne Solar)${need ? ` plus ${m.acc!.n}, Preis folgt` : ""}`],
    ["Autark ohne Sonne und Fahren", dur(r.daysNoSun), dur(pk.d)],
    ["Laden beim Fahren", r.drive ? `Ladebooster ${r.boostA} A` : "nicht vorgesehen", carW == null ? "unklar" : `ca. ${de(carW)} W${need ? " (mit Zusatzgerät)" : ""}`],
    ["Einbau", "Kabel, Sicherungen und Technik fest verbauen", "hinstellen und anschließen"],
    ["Wenn etwas kaputt geht", "Einzelteil tauschen", "ganze Station tauschen"],
  ];
  return (
    <div className="karte mt-8 p-5">
      <span className="badge badge-leise">Alternative zum Einbau</span>
      <h3 className="heading-s mt-3">Reicht dir vielleicht eine Powerstation?</h3>
      <p className="mt-2 text-[15px] text-muted">Für kleinere Anlagen ist sie oft einfacher: hinstellen, anschließen, fertig. Mit deinem Verbrauch von {de(r.dailyWh)} Wh pro Tag passt diese am besten: <b className="text-ink">{m.n}</b> ({de(m.wh)} Wh). <Beispiel>Beispielgerät</Beispiel></p>
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex flex-wrap items-center gap-3"><span className="text-[15px] text-muted">Beim Fahren laden?</span>{jaNein(drive, (v) => aendere((s) => ({ ...s, psDrive: v })), "Laden beim Fahren")}</div>
        <div className="flex flex-wrap items-center gap-3"><span className="text-[15px] text-muted">Solarmodule anschließen?</span>{jaNein(solar, (v) => aendere((s) => ({ ...s, psSolar: v })), "Solar anschließen")}</div>
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[34rem] text-left text-[15px]">
          <thead className="label text-muted"><tr><th className="py-2 pr-3" /><th className="py-2 pr-3">Dein Einbau-System</th><th className="py-2">{m.n}</th></tr></thead>
          <tbody>{zeilen.map(([l, a, b]) => <tr key={l} className="border-t border-line align-top"><td className="py-2 pr-3 text-muted">{l}</td><td className="py-2 pr-3">{a}</td><td className="py-2">{b}</td></tr>)}</tbody>
        </table>
      </div>
      <div className="mt-4 grid gap-2">{ck.map((c, i) => <Zettel key={i} ton={c.t}>{c.m}</Zettel>)}</div>
      <p className="mt-3 text-[14px] text-muted">Preise sind unverbindliche Herstellerpreise als Platzhalter. Die Daten stammen aus Herstellerangaben und Tests.</p>
    </div>
  );
}

function TeilZeile({ c, alt, budget, aktiv, onKlick }: { c: Teil; alt?: Teil; budget: boolean; aktiv: boolean; onKlick: () => void }) {
  const w = WHY[c.id], ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (aktiv) ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [aktiv]);
  const marken: string[] = [];
  if (budget) {
    if (c.later && c.buy) marken.push("Später nachrüsten");
    else { if (alt && alt.n !== c.n) marken.push("Geändert, vorher: " + alt.n); if (alt && alt.tier !== c.tier) marken.push("Marke: Günstig"); }
  }
  const leise = !(c.buy && !c.later);
  return (
    <div ref={ref} className={`flex gap-4 border-t border-line px-3 py-4 ${aktiv ? "bg-surface-strong outline outline-2 -outline-offset-2 outline-[var(--purple-500)]" : ""} ${leise ? "opacity-70" : ""}`}>
      <button type="button" onClick={onKlick} className="flex h-11 w-11 flex-none items-center justify-center border border-line text-display hover:bg-surface-strong" aria-label={`${c.n} im Modell zeigen`} aria-pressed={aktiv}>
        <TeilIcon id={c.id} />
      </button>
      <div className="min-w-0 flex-1">
        <b className="block font-condensed text-[18px] leading-tight">{c.n}</b>
        <span className="block text-[14px] text-muted">{c.d}</span>
        {marken.length > 0 && <span className="badge badge-leise mt-2 !whitespace-normal">{marken.join(" · ")}</span>}
        {c.state && <span className={`badge mt-2 !whitespace-normal ${c.state.k === "ok" ? "badge-live" : ""}`}>{c.state.m}</span>}
        {w && (
          <details className="mt-2 text-[14px]">
            <summary className="cursor-pointer font-condensed font-semibold uppercase tracking-[0.06em] text-accent">Wofür ist das?</summary>
            <p className="mt-1 text-muted">{w[0]}</p><p className="mt-1 text-muted"><em>Dazu gehört: {w[1]}</em></p>
          </details>
        )}
      </div>
      <div className="flex-none text-right font-condensed text-[16px] font-semibold">
        {c.later && c.buy ? <>später<br /><span className="text-[13px] font-normal text-muted">ab {eur(c.price)}</span></> : c.buy ? <>ab {eur(c.price)}</> : "vorhanden"}
      </div>
    </div>
  );
}

export function Ergebnis({ st, aendere, tier, setTier, gehe, neu, d, auswahl, onAuswahl }: Props) {
  const { r, r0, fr, comps, comps0, wList, total, wTotal, eTotal, W, W0 } = d;
  const [msg, setMsg] = useState<Record<string, string>>({});
  const [link, setLink] = useState("");
  const kabelRef = useRef<HTMLTableSectionElement>(null);
  const kabelIndex = auswahl?.art === "kabel" ? auswahl.index : -1;
  useEffect(() => { if (kabelIndex >= 0) kabelRef.current?.children[kabelIndex]?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [kabelIndex]);
  const T = TIERS.find((t) => t.id === tier)!;
  const maxBar = Math.max(r.dailyWh, r.solarWh, r.boostWh, r.ext ? r.ext.whDay : 0, 1);
  const bars: [string, number, string][] = [["Verbrauch pro Tag", r.dailyWh, "var(--sand-300)"], [`Solar ${r.trip.im}`, r.solarWh, "var(--yellow-400)"],
    ...(r.drive ? [[`Ladebooster (${fmt1(r.driveH)} h Fahrt)`, r.boostWh, "var(--purple-300)"] as [string, number, string]] : []),
    ...(r.ext ? [["Externe Module (nur bei Sonne)", r.ext.whDay, "var(--yellow-500)"] as [string, number, string]] : [])];
  const warns = r.notes.filter((n) => n.t === "warn"), infos = r.notes.filter((n) => n.t !== "warn");
  const rec = (r.U === 24 || r.invW >= 2000) ? "einbau" : "bucht";
  const C: Record<string, { t: string; p: string; b: string }> = {
    shop: { t: "Alles bei uns bestellen", p: "Die komplette Liste mit Paketrabatt, auf Wunsch in Raten. Versand oder Abholung in der Halle in Münster.", b: "Jetzt bestellen" },
    einbau: { t: "Wir bauen es ein", p: "Wir bauen dein System fachgerecht in deinen Van ein. Du bekommst ein Angebot auf Basis dieser Planung.", b: "Angebot anfragen" },
    bucht: { t: "Selbst einbauen", p: "Buch dir eine Werkstattbucht in unserer Halle in Münster. Wir helfen bei Fragen. Werkzeug ist für Mitglieder inklusive, sonst gilt die Werkzeugpauschale pro Tag.", b: "Werkstattbucht buchen" },
  };
  const recWhy = rec === "einbau" ? "Bei 24 V und großem Wechselrichter fließen hohe Ströme. Das machen wir gern fachgerecht für dich." : "Dieses System ist mit Anleitung gut selbst machbar. Buch dir eine Werkstattbucht, wir helfen bei Fragen. Werkzeug ist für Mitglieder inklusive, sonst gilt die Werkzeugpauschale pro Tag.";
  const order = [rec, ...["einbau", "bucht", "shop"].filter((k) => k !== rec)];
  const kpi = (a: number, b: number, u: string, f: (x: number) => string = String) => (
    <><b className="heading-m block">{f(b)}{u}</b>{fr && a !== b && <span className="block text-[13px] text-muted line-through">vorher {f(a)}{u}</span>}</>
  );
  const A = st.assume || {};
  const annahme = (k: "yield" | "driveH" | "usable", label: string, ph: string, klein: string, step: string) => (
    <div>
      <label className="feld-label" htmlFor={`as-${k}`}>{label}</label>
      <input className="feld" type="number" step={step} id={`as-${k}`} value={A[k] == null ? "" : String(A[k])} placeholder={ph}
        onChange={(e) => { const v = parseFloat(e.target.value.replace(",", ".")); aendere((s) => { const as = { ...s.assume }; if (v >= 0) as[k] = v; else delete as[k]; return { ...s, assume: as }; }); }} />
      <span className="mt-1 block text-[13px] text-muted">{klein}</span>
    </div>
  );
  const extSpaeter = comps.some((c) => c.id === "extmod" && c.later && c.buy);
  const wasserTage = Math.min(W.daysF, W.daysG), wasserOk = wasserTage >= r.autarky.want;
  const teilAktiv = (id: string) => auswahl?.art === "teil" && auswahl.id === id;
  const waehleTeil = (id: string) => onAuswahl(teilAktiv(id) ? null : { art: "teil", id });

  return (
    <>
      <p className="eyebrow">Ergebnis</p>
      <h2 className="display-l mt-5">Dein Strom- und Wassersystem</h2>
      <p className="lead mt-4">{r.veh.n} {r.vr.n}, Grundriss „{r.layout.n}“, {r.people === 1 ? "solo" : r.people === 2 ? "zu zweit" : "Familie"}{st.dog ? " mit Hund" : ""}, {r.trip.n}, {tage(r.days)} autark. <Beispiel>Produkte und Preise sind Platzhalter</Beispiel></p>

      {fr && <Zettel className="mt-6"><b>Angepasst an dein Budget von ca. {eur(st.budget!)}:</b> Du stehst jetzt {dur(r.daysNoSun)} autark (vorher {dur(r0.daysNoSun)}). Verbrauch {de(r.dailyWh)} Wh pro Tag (vorher {de(r0.dailyWh)} Wh), Batterie {r.batAh} Ah / {r.U} V (vorher {r0.batAh} Ah / {r0.U} V){r.invW ? `, Wechselrichter ${r.invW} W` : ", kein Wechselrichter mehr"}. Wasser: {W.lf} Liter Frischwasser, reicht ca. {dur(W.daysF)}{W.lf !== W0.lf ? ` (vorher ${W0.lf} Liter)` : ""}.</Zettel>}
      <AutarkieBox r={r} aendere={aendere} gehe={gehe} />

      <div className="mt-6 grid border border-line-strong md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="p-5">
          <span className="label text-muted">So lange stehst du autark{r.autarky.ok ? ` (gewünscht: ${tage(r.autarky.want)})` : ""}</span>
          <b className="display-l mt-2 block">{dur(r.daysNoSun)}</b>
          <span className="text-[15px] text-muted">ohne Sonne und ohne Fahren</span>
        </div>
        <div className="border-t border-line p-5 text-[15px] md:border-l md:border-t-0">
          {!r.ext ? <p>Du willst auch im Schatten länger stehen? Faltbare externe Solarmodule stellst du bei Sonne einfach woanders auf. Das nimmst du bei den Angaben zur Reise (Schritt 4) dazu.</p> : (() => {
            const e = r.ext!, net = e.whDay - r.dailyWh;
            return <><p><b>{extSpaeter ? "Sobald du die externen Module nachrüstest, gilt:" : "Mit deinen externen Modulen in der Sonne:"}</b></p>
              <p className="mt-1">Du stehst im Schatten, der Verbrauch läuft, und die Module bringen bei Sonne ca. {de(e.whDay)} Wh pro Tag. {net >= 0 ? <>Das deckt deinen Verbrauch von {de(r.dailyWh)} Wh. <b>Du kannst so lange stehen, wie die Sonne scheint.</b></> : <>Es fehlen {de(-net)} Wh pro Tag, deshalb hältst du so insgesamt ca. <b>{dur(r.batWh * r.usableF / (-net))}</b> durch.</>}</p></>;
          })()}
          <p className="mt-3 border-t border-line pt-3"><span className="label mr-2 text-muted">Und das Wasser?</span>
            {wasserOk ? <><b>Reicht auch für {tage(r.autarky.want)}.</b> Frischwasser {dur(W.daysF)}, Abwassertank {dur(W.daysG)} (bei {W.perP} Litern pro Person und Tag).</>
              : <><b>Das Wasser ist vor dem Strom am Ende.</b> Der {W.daysF <= W.daysG ? "Frischwassertank" : "Abwassertank"} reicht nur ca. {dur(wasserTage)}, du willst {tage(r.autarky.want)} stehen. Dafür bräuchtest du Tanks mit ca. {Math.ceil(r.autarky.want * W.use / 0.95 / 10) * 10} Litern, oder du füllst unterwegs nach.</>}
          </p>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 border border-line lg:grid-cols-4">
        <div className="p-4">{kpi(r0.dailyWh, r.dailyWh, " Wh", (x) => de(x))}<span className="text-[14px] text-muted">Verbrauch pro Tag</span></div>
        <div className="border-l border-line p-4">{kpi(r0.batAh, r.batAh, " Ah")}<span className="text-[14px] text-muted">LiFePO4-Batterie, {r.U} V</span></div>
        <div className="border-t border-line p-4 lg:border-l lg:border-t-0">{kpi(r0.wp, r.wp, " Wp")}<span className="text-[14px] text-muted">Solar auf dem Dach</span></div>
        <div className="border-l border-t border-line p-4 lg:border-t-0"><b className="heading-m block">{r.invW ? r.invW + " W" : "–"}</b>{fr && r0.invW !== r.invW && <span className="block text-[13px] text-muted line-through">vorher {r0.invW ? r0.invW + " W" : "–"}</span>}<span className="text-[14px] text-muted">{r.invW ? "Wechselrichter" : "kein Wechselrichter nötig"}</span></div>
      </div>
      {warns.length > 0 && <div className="mt-4 grid gap-2">{warns.map((n, i) => <Zettel key={i} ton="warn">{n.m}</Zettel>)}</div>}

      <div className="karte mt-6 p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <span className="text-[15px] text-muted">Gesamt „{T.n}“, Strom und Wasser, ohne Einbau<br /><span className="text-[14px]">Strom {eur(eTotal)} plus Wasser {eur(wTotal)}, inkl. MwSt. <Beispiel>Beispielpreise</Beispiel></span></span>
          <b className="display-l">ca. {eur(total)}</b>
        </div>
        <div className="mt-4"><Chips werte={TIERS.map((t) => ({ id: t.id, n: t.n + (t.tip ? " · Unser Tipp" : "") }))} wert={tier} onWahl={setTier} /></div>
        <p className="mt-3 text-[15px] text-muted"><b className="text-ink">{T.n}</b> ({T.b}): {T.d}</p>
      </div>
      <BudgetKarte st={st} aendere={aendere} d={d} />

      <h3 className="heading-m mt-12">Und jetzt?</h3>
      <div className="mt-4 grid gap-3 lg:grid-cols-3">
        {order.map((k, i) => (
          <div key={k} className={`karte flex flex-col p-5 ${i === 0 ? "!border-line-strong" : ""}`}>
            {i === 0 && <span className="badge mb-3 self-start">Unser Vorschlag</span>}
            <b className="heading-s">{C[k].t}</b>
            <p className="mt-2 flex-1 text-[15px] text-muted">{i === 0 ? recWhy : C[k].p}</p>
            <button type="button" className={`btn btn-klein mt-4 ${i === 0 ? "btn-primary" : "btn-outline"}`} onClick={() => setMsg((m) => ({ ...m, [k]: DEMO[k] }))}>{C[k].b}</button>
            {k === "shop" && (
              <>
                <button type="button" className="btn btn-ghost btn-klein mt-2" onClick={() => setMsg((m) => ({ ...m, rate: DEMO.rate }))}>In Raten zahlen</button>
                <p className="text-[14px] text-muted">Beispiel: 12 Monatsraten à ca. {eur(total / 12)}. Rabatt und Konditionen folgen.</p>
                {msg.rate && <p role="status" className="mt-2 text-[14px] text-display">{msg.rate}</p>}
              </>
            )}
            {msg[k] && <p role="status" className="mt-2 text-[14px] text-display">{msg[k]}</p>}
          </div>
        ))}
      </div>
      <p className="mt-3 text-[14px] text-muted">Die Knöpfe sind noch eine Demo. Es wird nichts bestellt, gebucht oder verschickt.</p>

      <h3 className="heading-m mt-12">Das brauchst du</h3>
      <p className="mt-2 text-[15px] text-muted">Tipp auf das Symbol eines Teils, dann leuchtet es im Modell auf. Umgekehrt geht es auch.</p>
      <div className="mt-4 border-b border-line">
        {comps.map((c) => <TeilZeile key={c.id} c={c} alt={comps0.find((x) => x.id === c.id)} budget={!!fr} aktiv={teilAktiv(c.id)} onKlick={() => waehleTeil(c.id)} />)}
      </div>
      {fr && comps0.some((c) => !comps.some((x) => x.id === c.id) && c.buy) && <Zettel className="mt-4"><b>Entfällt mit deinem Budget:</b> {comps0.filter((c) => !comps.some((x) => x.id === c.id) && c.buy).map((c) => c.n).join(", ")}.</Zettel>}

      <h3 className="heading-m mt-12">Wasser</h3>
      <p className="mt-2 text-[15px] text-muted">Passend zu deinen Tanks ({W.lf} Liter Frischwasser, {W.lg} Liter Abwasser, reicht bei {W.perP} Litern pro Person und Tag ca. {dur(W.daysF)}) und deiner Platzierung. Alles, was mit Trinkwasser in Berührung kommt, ist lebensmittelecht. <button type="button" className="text-accent underline underline-offset-4" onClick={() => gehe(2)}>Platzierung ändern</button></p>
      <div className="mt-4 border-b border-line">
        {wList.map((c) => <TeilZeile key={c.id} c={c} budget={false} aktiv={teilAktiv(c.id)} onKlick={() => waehleTeil(c.id)} />)}
      </div>
      <div className="mt-6 flex flex-wrap items-end justify-between gap-4 border border-line-strong p-5">
        <span className="text-[15px] text-muted">Strom und Wasser zusammen<br /><span className="text-[14px]">Strom {eur(eTotal)} plus Wasser {eur(wTotal)}, ohne Einbau</span></span>
        <b className="heading-l">ca. {eur(total)}</b>
      </div>
      <PowerKarte st={st} aendere={aendere} d={d} />

      <h3 className="heading-m mt-12 mb-4">Mehr Details</h3>
      <Klappe titel="Kabel und Sicherungen" sub="Querschnitte und Sicherungen je Strecke. Tipp auf eine Zeile zeigt die Leitung im Modell." offen>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-left text-[15px]">
            <thead className="label text-muted"><tr><th className="py-2 pr-3">Strecke</th><th className="py-2 pr-3 text-right">Länge</th><th className="py-2 pr-3 text-right">Querschnitt</th><th className="py-2 text-right">Sicherung</th></tr></thead>
            <tbody ref={kabelRef}>
              {r.cables.map((k, i) => (
                <tr key={i} tabIndex={0} aria-selected={kabelIndex === i} onClick={() => onAuswahl(kabelIndex === i ? null : { art: "kabel", index: i })}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onAuswahl(kabelIndex === i ? null : { art: "kabel", index: i }); } }}
                  className={`cursor-pointer border-t border-line hover:bg-surface ${kabelIndex === i ? "bg-surface-strong outline outline-2 -outline-offset-2 outline-[var(--purple-500)]" : ""}`}>
                  <td className="py-3 pr-3 pl-2">{k.n}</td><td className="py-3 pr-3 text-right whitespace-nowrap">ca. {de(k.L, 1)} m</td>
                  <td className="py-3 pr-3 text-right font-semibold whitespace-nowrap">{k.A ? de(k.A, 2) + " mm²" : "prüfen"}</td>
                  <td className="py-3 pr-2 text-right whitespace-nowrap">{k.fuse ? de(k.fuse, 1) + " A " + (k.fuseType || "") : k.solar ? "keine nötig" : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Zettel ton="warn" className="mt-4"><b>Richtwerte.</b> Lass den Einbau von einer Fachkraft prüfen, bevor du die Anlage in Betrieb nimmst. Arbeiten an 230 V und Gas gehören in Fachhand.</Zettel>
        <p className="mt-3 text-[15px] text-muted">Die Kabellängen sind aus deinem Grundriss geschätzt, inklusive ca. 20 % Reserve für die Kabelführung. Für die exakte Auslegung nimmst du den Kabelquerschnitt-Rechner.</p>
        <a className="btn btn-outline btn-klein mt-3" href={CONFIG.kabelrechnerUrl} target="_blank" rel="noopener noreferrer">Zum Kabelquerschnitt-Rechner</a>
      </Klappe>
      <Klappe titel="Energiebilanz und Technik im Grundriss" sub="Wie viel Strom du brauchst und gewinnst">
        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <div className="grid gap-3">
              {bars.map(([n, v, c]) => (
                <div key={n} className="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-3 text-[15px]">
                  <span className="text-muted">{n}</span>
                  <span className="h-3 bg-surface-strong"><i className="block h-full" style={{ width: `${(v / maxBar * 100).toFixed(1)}%`, background: c }} /></span>
                  <em className="font-condensed font-semibold not-italic">{de(v)} Wh</em>
                </div>
              ))}
            </div>
            <p className="mt-4 text-[15px] text-muted"><b className="text-ink">So rechnen wir die Autarkie:</b> {de(r.batWh / 1000, 1)} kWh Batterie × {de(r.usableF * 100)} % nutzbar = {de(Math.round(r.batWh * r.usableF))} Wh. Geteilt durch {de(r.dailyWh)} Wh Verbrauch pro Tag ergibt {dur(r.daysNoSun)}. {r.balance >= 0 ? `Mit Solar auf dem Dach${r.drive ? " und täglichem Fahren" : ""} gleichst du den Verbrauch im Schnitt aus.` : `Mit Solar auf dem Dach${r.drive ? " und täglichem Fahren" : ""} fehlen dir pro Tag ca. ${de(-r.balance)} Wh. Die Batterie reicht dann rund ${dur(r.batWh * r.usableF / (-r.balance))}.`}</p>
          </div>
          <div>
            <div className="border border-line bg-[var(--cream)] p-2"><Grundriss2D lay={r.layout} cls={r.cls} techPos={r.techPos} className="w-full" /></div>
            <p className="mt-2 text-[15px] text-muted">{r.U} V System · Laderegler {r.mppA} A · Ladebooster {r.boostA} A{r.U === 24 ? ` · Wandler 24/12 V ${r.convA} A` : ""}</p>
          </div>
        </div>
      </Klappe>
      {infos.length > 0 && (
        <Klappe titel={`Hinweise (${infos.length})`} sub="Was wir bei der Planung berücksichtigt haben">
          <div className="grid gap-2">{infos.map((n, i) => <Zettel key={i}>{n.m}</Zettel>)}</div>
        </Klappe>
      )}
      <Klappe titel="Annahmen ansehen und ändern" sub="Sonnenertrag, Fahrzeit, nutzbare Batterie">
        <div className="grid gap-4 sm:grid-cols-3">
          {annahme("yield", "Solarertrag (Wh pro Wp und Tag)", String(r.trip.yield), `Standard für „${r.trip.n}“: ${r.trip.yield}`, "0.1")}
          {annahme("driveH", "Fahrzeit pro Tag (Stunden)", "1,5", "Standard: 1,5 h. Wirkt nur beim Ladebooster.", "0.5")}
          {annahme("usable", "Nutzbare Batterie (%)", "90", "Standard: 90 % bei LiFePO4.", "1")}
        </div>
        <p className="mt-4 text-[15px] text-muted">Fest eingerechnet: Wechselrichter-Wirkungsgrad 90 %, ca. 20 % Reserve bei Kabellängen, Spannungsfall je nach Verbraucher 1 bis 5 %, Sicherung mit 25 % Aufschlag auf den Strom. Leer lassen heißt Standardwert.</p>
      </Klappe>

      <div className="karte mt-8 p-5">
        <h3 className="heading-s">Plan speichern oder teilen</h3>
        <p className="mt-2 text-[15px] text-muted">Der Link enthält deine Angaben. Damit öffnest du deinen Plan jederzeit wieder.</p>
        <div className="mt-3 flex flex-wrap gap-3">
          <input className="feld min-w-0 flex-1" readOnly aria-label="Link zu deinem Plan" value={link} placeholder="Link wird beim Kopieren erzeugt" onFocus={(e) => e.currentTarget.select()} />
          <button type="button" className="btn btn-outline btn-klein" onClick={() => {
            const url = `${location.origin}${location.pathname}#plan=${planCode(st)}`; setLink(url);
            navigator.clipboard?.writeText(url).then(() => setMsg((m) => ({ ...m, link: "Link kopiert." })), () => setMsg((m) => ({ ...m, link: "Markier den Link und kopier ihn von Hand." })));
          }}>Link kopieren</button>
        </div>
        {msg.link && <p role="status" className="mt-2 text-[14px] text-display">{msg.link}</p>}
        <p className="mt-4 text-[14px] text-muted">Schaltplan per E-Mail und Rückruf von Seb kommen, sobald die Anfrage-Strecke steht. Bis dahin: <a className="text-accent underline underline-offset-4" href="/kontakt">Schreib uns</a>.</p>
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <button type="button" className="btn btn-outline" onClick={() => gehe(5)}>Angaben ändern</button>
        <button type="button" className="btn btn-ghost" onClick={neu}>Neu planen</button>
      </div>
      <p className="mt-8 max-w-4xl text-[13px] leading-relaxed text-muted">Diese Planung ist eine unverbindliche Orientierung auf Basis deiner Angaben und typischer Durchschnittswerte. Maßgeblich sind die Angaben der Hersteller und die geltenden Normen. Das Modell ist eine Prinzipdarstellung, kein Installationsplan. Vor der Inbetriebnahme sollte eine Elektrofachkraft die Anlage prüfen. Camp &amp; Camper übernimmt keine Haftung für Schäden aus der Nutzung, soweit gesetzlich zulässig.</p>
    </>
  );
}
