"use client";

import type { ReactNode } from "react";
import type { Ergebnis, PlanerZustand, StufeId } from "@/lib/energie/kern";
import { ICONS } from "@/lib/energie/planer-daten";

/** Was jeder Schritt bekommt. `aendere` ersetzt den Zustand, `r` ist die laufende Vorschau-Rechnung. */
export interface SchrittProps {
  st: PlanerZustand;
  aendere: (f: (s: PlanerZustand) => PlanerZustand) => void;
  r: Ergebnis | null;
  tier: StufeId;
}

export function Frage({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return <label htmlFor={htmlFor} className="feld-label mt-7 !mb-2 !text-ink">{children}</label>;
}

export function Hinweis({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`mt-2 text-[15px] leading-snug text-muted ${className}`}>{children}</p>;
}

export function Chips<T extends string>({
  werte, wert, onWahl, label,
}: { werte: { id: T; n: string; aus?: boolean; titel?: string }[]; wert: T | null | undefined; onWahl: (id: T) => void; label?: string }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {werte.map((o) => (
        <button key={o.id} type="button" className="chip !whitespace-normal text-left disabled:cursor-not-allowed disabled:opacity-45" aria-pressed={wert === o.id} disabled={o.aus} title={o.titel} onClick={() => onWahl(o.id)}>
          {o.n}
        </button>
      ))}
    </div>
  );
}

/** Große Auswahlkachel mit Titel und Unterzeile. */
export function Kachel({
  aktiv, onClick, titel, text, children, className = "",
}: { aktiv: boolean; onClick: () => void; titel: string; text?: string; children?: ReactNode; className?: string }) {
  return (
    <button type="button" aria-pressed={aktiv} onClick={onClick} className={`option !flex-col !items-stretch !gap-1 ${className}`}>
      {children}
      <span className="font-condensed text-[18px] font-semibold leading-tight">{titel}</span>
      {text && <span className="font-sans text-[14px] font-normal leading-snug text-muted">{text}</span>}
    </button>
  );
}

const TON: Record<string, string> = { ok: "Passt", info: "Hinweis", warn: "Achtung", bad: "Zu dicht" };
/** Merkzettel mit Haarlinie links – für Hinweise, Warnungen und Prüfungen. */
export function Zettel({ ton = "info", children, className = "" }: { ton?: "ok" | "info" | "warn" | "bad"; children: ReactNode; className?: string }) {
  const stark = ton === "warn" || ton === "bad";
  return (
    <div className={`border-l-2 ${stark ? "border-lila" : "border-line-strong"} bg-surface px-4 py-3 text-[15px] leading-snug ${className}`}>
      <span className="label mr-2 text-display">{TON[ton]}</span>
      {children}
    </div>
  );
}

/** Linien-Icon je Bauteil (Pfade aus dem Prototyp, Strich nach Designsystem). */
export function TeilIcon({ id, className = "" }: { id: string; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true" className={className}
      dangerouslySetInnerHTML={{ __html: ICONS[id] || ICONS.klein }} />
  );
}

export function Schieber({
  id, min, max, step, wert, onWert, ausgabe, label,
}: { id: string; min: number; max: number; step: number; wert: number; onWert: (v: number) => void; ausgabe: string; label?: string }) {
  return (
    <div className="flex items-center gap-4">
      <input id={id} type="range" min={min} max={max} step={step} value={wert} aria-label={label} onChange={(e) => onWert(+e.target.value)}
        className="h-11 min-w-0 flex-1 accent-[var(--purple-500)]" />
      <output htmlFor={id} className="heading-s min-w-[7.5rem] text-right">{ausgabe}</output>
    </div>
  );
}

/** Was in 3D-Modell, Stückliste und Kabeltabelle gerade ausgewählt ist. */
export type Auswahl = { art: "kabel"; index: number } | { art: "teil"; id: string } | null;
