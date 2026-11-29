"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ALLE_EBENEN, DAUER, EBENEN_NAMEN, szeneBei, zeitFuerSchritt, type Ebenen } from "@/lib/energie/ablauf";
import { ROOFS, VEHICLES } from "@/lib/energie/daten";
import type { Ergebnis, PlanerZustand } from "@/lib/energie/kern";
import { Rueckfall2D } from "./Rueckfall2D";
import type { Auswahl } from "./teile";

const Buehne = dynamic(() => import("./3d/Buehne"), {
  ssr: false,
  loading: () => <div className="raster flex h-full items-center justify-center border border-line"><p className="label text-muted">Modell lädt</p></div>,
});

let webgl: boolean | null = null;
function hatWebGL() {
  if (webgl === null) {
    try { const c = document.createElement("canvas"); webgl = !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { webgl = false; }
  }
  return webgl;
}
const nichts = () => () => {};
const RUHIG = "(prefers-reduced-motion: reduce)";
const ruhigAbo = (f: () => void) => { const mq = window.matchMedia(RUHIG); mq.addEventListener("change", f); return () => mq.removeEventListener("change", f); };

const PUNKT: Record<keyof Ebenen, string> = { karosserie: "#efe9dc", moebel: "#c9a473", v12: "#fde58b", v24: "#f2994a", v230: "#e5484d", solar: "#4cc38a", wasser: "#4aa8ff" };
const LEISTE = "pointer-events-auto flex min-h-11 items-center gap-2 border border-line bg-dunkel/90 px-3 font-condensed text-[14px] font-semibold uppercase tracking-[0.06em] text-ink hover:bg-[#33271a]";

/** Bühne des Planers: 3D-Modell, wenn der Browser es kann – sonst der 2D-Grundriss. */
export function Modell({ st, r, schritt, auswahl, onAuswahl }: {
  st: PlanerZustand; r: Ergebnis | null; schritt: number; auswahl: Auswahl; onAuswahl: (a: Auswahl) => void;
}) {
  const kann3d = useSyncExternalStore(nichts, hatWebGL, () => null);
  const dev = useSyncExternalStore(nichts, () => new URLSearchParams(location.search).has("dev"), () => false);
  const [lauf, setLauf] = useState<{ zeit: number; spielt: boolean } | null>(null);
  const [tempo, setTempo] = useState(1);
  const [ebenen, setEbenen] = useState<Ebenen>(ALLE_EBENEN);
  const [ebenenOffen, setEbenenOffen] = useState(false);
  // Wer reduzierte Bewegung eingestellt hat, bekommt erst den ruhigen 2D-Grundriss
  const ruhig = useSyncExternalStore(ruhigAbo, () => window.matchMedia(RUHIG).matches, () => false);
  const [trotzdem, setTrotzdem] = useState(false);
  // Rendern nur, solange die Bühne im Bild ist
  const rahmen = useRef<HTMLDivElement>(null);
  const [imBild, setImBild] = useState(true);
  useEffect(() => {
    const el = rahmen.current; if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setImBild(e.isIntersecting), { rootMargin: "80px" });
    io.observe(el); return () => io.disconnect();
  }, [kann3d, ruhig, trotzdem]);
  const bild = useRef<(() => string) | null>(null);
  const merkeBild = useCallback((hole: (() => string) | null) => { bild.current = hole; }, []);

  const imErgebnis = schritt === 6, aktiv = imErgebnis ? lauf : null, spielt = !!aktiv?.spielt;
  const zeit = aktiv ? aktiv.zeit : zeitFuerSchritt(schritt);
  const ansicht = aktiv && aktiv.zeit < DAUER ? szeneBei(aktiv.zeit).kamera : schritt;

  // „Aufbau abspielen“: Zeit läuft mit dem Bildtakt, der Zustand wird höchstens 30-mal pro Sekunde erneuert
  useEffect(() => {
    if (!spielt) return;
    let id = 0, letzte = performance.now(), stau = 0;
    const takt = (jetzt: number) => {
      stau += ((jetzt - letzte) / 1000) * tempo; letzte = jetzt;
      if (stau >= 1 / 30) {
        const d = stau; stau = 0;
        setLauf((l) => (!l ? l : l.zeit + d >= DAUER ? { zeit: DAUER, spielt: false } : { ...l, zeit: l.zeit + d }));
      }
      id = requestAnimationFrame(takt);
    };
    id = requestAnimationFrame(takt);
    return () => cancelAnimationFrame(id);
  }, [spielt, tempo]);

  const v = VEHICLES.find((x) => x.id === st.vehicle), vr = v?.variants.find((x) => x.id === st.variant);
  const dach = v && (ROOFS.find((x) => x.id === st.roof && x.fam === v.fam) ?? ROOFS.find((x) => x.fam === v.fam));

  if (kann3d === null) return <div className="raster h-full border border-line" />;
  if (!kann3d) return <Rueckfall2D st={st} r={r} hinweis="Dein Browser zeigt kein 3D. Du siehst den Grundriss, der Planer rechnet genauso." />;
  if (ruhig && !trotzdem) {
    return <Rueckfall2D st={st} r={r} hinweis={<>Du hast reduzierte Bewegung eingestellt, deshalb siehst du den ruhigen Grundriss. Der Planer rechnet genauso.{" "}
      <button type="button" className="font-semibold text-accent underline underline-offset-4" onClick={() => setTrotzdem(true)}>3D-Modell trotzdem laden</button></>} />;
  }

  const speichern = () => {
    const url = bild.current?.(); if (!url) return;
    const foto = new Image();
    foto.onload = () => {
      const rand = Math.round(foto.height * 0.12), c = document.createElement("canvas"), x = c.getContext("2d"); if (!x) return;
      c.width = foto.width; c.height = foto.height + rand;
      x.fillStyle = "#1e1409"; x.fillRect(0, 0, c.width, c.height); x.drawImage(foto, 0, 0);
      const schrift = getComputedStyle(document.body).fontFamily, links = Math.round(rand * 0.3);
      x.fillStyle = "#fde58b"; x.font = `600 ${Math.round(rand * 0.3)}px ${schrift}`;
      x.fillText(`Mein Energieplan · ${v ? v.n : ""}${vr ? " " + vr.n : ""}`, links, foto.height + rand * 0.42);
      x.fillStyle = "#eed5c7"; x.font = `${Math.round(rand * 0.21)}px ${schrift}`;
      x.fillText(`${r && st.trip ? `${r.batAh} Ah / ${r.U} V · ${r.wp} Wp Solar · ` : ""}Camp & Camper Energieplaner · Richtwerte, kein Installationsplan`, links, foto.height + rand * 0.78);
      c.toBlob((blob) => {
        if (!blob) return;
        const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "energieplan.png"; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      }, "image/png");
    };
    foto.src = url;
  };

  const zurListe = () => {
    if (!auswahl) return;
    const id = auswahl.art === "kabel" ? `ep-kabel-${auswahl.index}` : `ep-teil-${auswahl.id}`;
    const ziel = document.getElementById(id);
    ziel?.closest("details")?.setAttribute("open", "");
    ziel?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <div ref={rahmen} className="relative h-full overflow-hidden border border-line">
      <Buehne st={st} r={r} szene={schritt} fortschritt={zeit} ansicht={ansicht} leiste={!!aktiv} dev={dev} ebenen={ebenen} laeuft={imBild} onBildgeber={merkeBild} auswahl={auswahl} onAuswahl={onAuswahl} />

      <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-3 sm:inset-x-4 sm:top-4">
        <div className="min-w-0">
          <p className="label text-muted">Dein Van</p>
          <p className="heading-s mt-1 truncate">{v ? `${v.n}${vr ? " · " + vr.n : ""}` : "Wähl dein Fahrzeug"}</p>
          {v && dach && <p className="text-[14px] text-muted">{dach.n}{aktiv ? ` · ${szeneBei(zeit).titel}` : ""}</p>}
        </div>
        {r && schritt >= 1 && (
          <div className="flex flex-col items-end gap-1">
            <button type="button" className={LEISTE} aria-expanded={ebenenOffen} onClick={() => setEbenenOffen((o) => !o)}>Ebenen</button>
            {ebenenOffen && (
              <div className="pointer-events-auto flex w-40 flex-col border border-line bg-dunkel/95">
                {EBENEN_NAMEN.map(([k, n]) => (
                  <button key={k} type="button" aria-pressed={ebenen[k]} onClick={() => setEbenen((e) => ({ ...e, [k]: !e[k] }))}
                    className={`flex min-h-11 items-center gap-3 border-b border-line px-3 text-left font-condensed text-[15px] font-semibold last:border-b-0 hover:bg-[#33271a] ${ebenen[k] ? "text-ink" : "text-muted line-through opacity-60"}`}>
                    <span className="h-3 w-3 flex-none rounded-full" style={{ background: ebenen[k] ? PUNKT[k] : "transparent", border: `1px solid ${PUNKT[k]}` }} />{n}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-col gap-2 sm:inset-x-4">
        {auswahl && imErgebnis && (
          <div className="flex gap-2">
            <button type="button" className={LEISTE} onClick={zurListe}>In der Liste zeigen</button>
            <button type="button" className={LEISTE} onClick={() => onAuswahl(null)}>Auswahl aufheben</button>
          </div>
        )}
        {imErgebnis && r ? (
          aktiv ? (
            <div className="pointer-events-auto flex flex-wrap items-center gap-2 border border-line bg-dunkel/90 p-2">
              <button type="button" className="btn btn-primary btn-klein !min-h-11 !px-4" onClick={() => setLauf((l) => (!l ? l : l.zeit >= DAUER ? { zeit: 0, spielt: true } : { ...l, spielt: !l.spielt }))}>
                {spielt ? "Pause" : aktiv.zeit >= DAUER ? "Nochmal" : "Weiter"}
              </button>
              <input type="range" min={0} max={DAUER} step={0.05} value={aktiv.zeit} aria-label="Aufbau vor- und zurückspulen" onChange={(e) => setLauf({ zeit: +e.target.value, spielt: false })}
                className="h-11 min-w-[8rem] flex-1 accent-[var(--yellow-400)]" />
              <span className="w-24 text-center font-condensed text-[14px] font-semibold uppercase tracking-[0.06em] text-muted">{szeneBei(zeit).titel}</span>
              <button type="button" className={LEISTE} aria-label={`Tempo, aktuell ${tempo}-fach`} onClick={() => setTempo((t) => (t === 1 ? 2 : 1))}>{tempo}×</button>
              <button type="button" className={`${LEISTE} max-sm:hidden`} onClick={speichern}>Bild speichern</button>
              <button type="button" className={LEISTE} onClick={() => setLauf(null)}>Fertig</button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="btn btn-primary btn-klein pointer-events-auto" onClick={() => { onAuswahl(null); setLauf({ zeit: 0, spielt: true }); }}>Aufbau abspielen</button>
              <button type="button" className={LEISTE} onClick={speichern}>Bild speichern</button>
              <p className="text-[13px] text-muted max-md:hidden">Tipp auf eine Leitung oder ein Bauteil. Ziehen dreht den Wagen.</p>
            </div>
          )
        ) : (
          v && (
            <div className="flex items-center justify-between gap-3">
              <p className="text-[13px] text-muted max-sm:hidden">Ziehen zum Drehen, Scrollen oder zwei Finger zum Zoomen</p>
              {r && schritt >= 1 && <button type="button" className={`${LEISTE} ml-auto`} onClick={speichern}>Bild speichern</button>}
            </div>
          )
        )}
      </div>
    </div>
  );
}
