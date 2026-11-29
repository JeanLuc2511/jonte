"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ALLE_EBENEN, DAUER, EBENEN_NAMEN, folgeTempo, szene, szeneBei, zeitFuerSchritt, type Ebenen, type Uhr } from "@/lib/energie/ablauf";
import { fahrzeugTitel, variantenTitel } from "@/lib/energie/planer";
import { SPRINTER_ID } from "@/lib/energie/sprinter";
import { LACKE } from "./lacke";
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
  const takt = useSyncExternalStore(nichts, () => { const q = new URLSearchParams(location.search); return q.has("dev") && q.has("takt"); }, () => false);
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

  /* ---------- Zeit ----------
     Das Modell läuft auf einer Zeitleiste. Im Planer fährt die Zeit dem Schritt hinterher (so spielen Auftritt, Türen und
     Aufsägen von selbst), im Ergebnis läuft sie mit „Aufbau abspielen“ frei. `uhr` wird im Bildtakt geschrieben,
     der React-Zustand `zeit` höchstens 30-mal pro Sekunde. */
  const ziel = zeitFuerSchritt(schritt), glb = st.vehicle === SPRINTER_ID, still = ruhig;
  const [zeitRoh, setZeit] = useState(() => (schritt === 0 ? 0 : ziel));
  const [stelle, setStelle] = useState({ wert: schritt === 0 ? 0 : ziel, nr: 0 });
  const [leiste, setLeiste] = useState<null | "spielt" | "pause">(null);
  const uhr = useRef<Uhr>({ zeit: 0 });
  const imErgebnis = schritt === 6, modus = imErgebnis ? leiste : null, spielt = modus === "spielt";
  const stell = (wert: number) => { setZeit(wert); setStelle((x) => ({ wert, nr: x.nr + 1 })); };
  // Neues Fahrzeug im ersten Schritt: Auftritt von vorn
  const [fahrzeug, setFahrzeug] = useState(st.vehicle);
  if (fahrzeug !== st.vehicle) { setFahrzeug(st.vehicle); if (schritt === 0) stell(0); }
  // reduzierte Bewegung: Die Zeit springt direkt ans Ziel
  const zeit = still && !modus ? ziel : zeitRoh;
  const ansicht = zeit >= DAUER - 0.02 ? 6 : szeneBei(zeit).kamera;

  useEffect(() => { uhr.current.zeit = stelle.wert; }, [stelle]);
  useEffect(() => {
    if (modus === "pause") return;
    if (still && !modus) { uhr.current.zeit = ziel; return; }
    let id = 0, letzte = performance.now(), stau = 0;
    const tueren = szene("tueren").von, aufbau = szene("aufbau").von;
    /** Zeit um dt weiterdrehen; true, wenn das Ziel erreicht ist */
    const weiter = (dt: number) => {
      let z = uhr.current.zeit, fertig = false;
      if (modus === "spielt") {
        z += dt * tempo * (!glb && z >= tueren && z < aufbau ? 8 : 1);
        if (z >= DAUER) { z = DAUER; fertig = true; }
      } else {
        if (z < ziel) z = Math.min(ziel, z + dt * folgeTempo(z, glb)); else if (z > ziel) z = Math.max(ziel, z - dt * 14);
        fertig = z === ziel;
      }
      if (dev) {
        // Entwickler-Modus: Zeit anhalten (window.__ccHalt = Sekunden), damit Tests einen Zustand in Ruhe fotografieren können
        const halt = window.__ccHalt;
        if (typeof halt === "number" && z > halt) { z = halt; fertig = false; }
        window.__ccInfo = { ...window.__ccInfo, zeit: z };
      }
      uhr.current.zeit = z; stau += dt;
      if (fertig || stau >= 1 / 30) { stau = 0; setZeit(z); }
      if (fertig && modus === "spielt") setLeiste("pause");
      return fertig;
    };
    // Taktmodus (?dev=1&takt=1): Die Zeit läuft nicht von selbst, ein Skript dreht sie Bild für Bild weiter (für das Video)
    if (takt) { let aus = false; window.__ccModell = (dt) => { if (!aus) aus = weiter(dt); }; return () => { delete window.__ccModell; }; }
    const bildtakt = (jetzt: number) => {
      const dt = Math.min(0.1, (jetzt - letzte) / 1000); letzte = jetzt;
      if (weiter(dt)) return;
      id = requestAnimationFrame(bildtakt);
    };
    id = requestAnimationFrame(bildtakt);
    return () => cancelAnimationFrame(id);
  }, [modus, ziel, tempo, glb, still, stelle.nr, dev, takt]);

  const [lack, setLack] = useState<string>(LACKE[0].id);
  const lackFarbe = LACKE.find((x) => x.id === lack)?.farbe ?? LACKE[0].farbe;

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
      x.fillText(`Mein Energieplan · ${v ? fahrzeugTitel(v) : ""} ${glb ? variantenTitel(st) : vr ? vr.n : ""}`, links, foto.height + rand * 0.42);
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
      <Buehne st={st} r={r} szene={schritt} fortschritt={zeit} ansicht={ansicht} uhr={uhr} lack={lackFarbe} ruhig={still} dev={dev} takt={takt} ebenen={ebenen} laeuft={imBild} onBildgeber={merkeBild} auswahl={auswahl} onAuswahl={onAuswahl} />

      <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-3 sm:inset-x-4 sm:top-4">
        <div className="min-w-0">
          <p className="label text-muted">Dein Van</p>
          <p className="heading-s mt-1 truncate">{v ? `${fahrzeugTitel(v)}${!glb && vr ? " · " + vr.n : ""}` : "Wähl dein Fahrzeug"}</p>
          {v && dach && <p className="text-[14px] text-muted">{glb ? variantenTitel(st) : dach.n}{modus ? ` · ${szeneBei(zeit).titel}` : ""}</p>}
          {glb && (
            <div className="pointer-events-auto -ml-2 mt-1 flex" role="group" aria-label="Lackfarbe">
              {LACKE.map((l) => (
                <button key={l.id} type="button" aria-pressed={lack === l.id} aria-label={`Lackfarbe ${l.n}`} title={l.n} onClick={() => setLack(l.id)} className="flex h-11 w-11 items-center justify-center">
                  <span className={`block h-6 w-6 border ${lack === l.id ? "border-[var(--yellow-400)] outline outline-2 outline-offset-2 outline-[var(--yellow-400)]" : "border-white/40"}`} style={{ background: l.farbe }} />
                </button>
              ))}
            </div>
          )}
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
          modus ? (
            <div className="pointer-events-auto flex flex-wrap items-center gap-2 border border-line bg-dunkel/90 p-2">
              <button type="button" className="btn btn-primary btn-klein !min-h-11 !px-4" onClick={() => { if (zeit >= DAUER) { stell(0); setLeiste("spielt"); } else setLeiste(spielt ? "pause" : "spielt"); }}>
                {spielt ? "Pause" : zeit >= DAUER ? "Nochmal" : "Weiter"}
              </button>
              <input type="range" min={0} max={DAUER} step={0.05} value={zeit} aria-label="Aufbau vor- und zurückspulen" onChange={(e) => { setLeiste("pause"); stell(+e.target.value); }}
                className="h-11 min-w-[8rem] flex-1 accent-[var(--yellow-400)]" />
              <span className="w-24 text-center font-condensed text-[14px] font-semibold uppercase tracking-[0.06em] text-muted">{szeneBei(zeit).titel}</span>
              <button type="button" className={LEISTE} aria-label={`Tempo, aktuell ${tempo}-fach`} onClick={() => setTempo((t) => (t === 1 ? 2 : 1))}>{tempo}×</button>
              <button type="button" className={`${LEISTE} max-sm:hidden`} onClick={speichern}>Bild speichern</button>
              <button type="button" className={LEISTE} onClick={() => setLeiste(null)}>Fertig</button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="btn btn-primary btn-klein pointer-events-auto" onClick={() => { onAuswahl(null); stell(0); setLeiste("spielt"); }}>Aufbau abspielen</button>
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
