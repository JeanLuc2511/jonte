/**
 * Energieplaner – wo Technik, Verbraucher und Solarmodule im Wagen sitzen und wie die Leitungen laufen.
 * Reine Geometrie ohne three.js. Das Modell rechnet nichts Eigenes: Jede Leitung gehört zu einer Zeile aus
 * `r.cables` (Länge, Querschnitt, Sicherung kommen von dort). Hier entsteht nur der Weg im Raum.
 *
 * Kabelkanäle je Fahrzeug, berechnet aus den Maßen:
 *  - Bodenkanal Fahrerseite und Beifahrerseite
 *  - Dachkanal mittig
 *  - Steigleitung an der Wand neben dem Technikfach
 *  - Durchführung ins Fahrerhaus (Bodenkanal Fahrerseite läuft nach vorne weiter)
 * Licht, Lüfter und Solar laufen über den Dachkanal, alles andere über den Boden. Wege sind rechtwinklig.
 */
import { technikFach, type Kasten, type Masse } from "./geometrie";
import type { Ergebnis, Kabel, PlanerZustand } from "./kern";

export type P3 = [number, number, number];
export type Gruppe = "v12" | "v24" | "v230" | "solar";

export interface Bauteil {
  /** ID der Stücklisten-Zeile (bat, fuse, dist, mppt, …) */
  id: string;
  /** Punkt-ID aus compute (`von` / `nach`) */
  punkt: string;
  name: string; k: Kasten; farbe: string;
  /** steht in „Was hast du schon?“ */
  vorhanden: boolean;
}
export interface Verbraucher { punkt: string; name: string; k: Kasten; farbe: string; dach: boolean; leuchtet?: boolean; anschluss: P3 }
export interface Leitung {
  /** Index in `r.cables`, −1 für die Prinzip-Leitung 230 V */
  index: number;
  kabel: Kabel | null; name: string; gruppe: Gruppe; punkte: P3[];
  /** Rohrradius in Metern – wächst mit der Wurzel aus dem Querschnitt */
  radius: number;
  /** Länge des 3D-Wegs (einfache Strecke), zum Vergleich mit der gerechneten Länge */
  laenge3d: number;
}
export interface Dachteil { k: Kasten; art: "fenster" | "traeger" }
export interface Einbau {
  fach: Kasten | null; teile: Bauteil[]; geraete: Verbraucher[];
  module: Kasten[]; dachteile: Dachteil[]; steckdose: Kasten | null; aussendose: Kasten | null; starter: Kasten;
  anker: Record<string, P3>; leitungen: Leitung[];
}

const kasten = (cx: number, y0: number, cz: number, lx: number, ly: number, lz: number): Kasten => ({ x0: cx - lx / 2, x1: cx + lx / 2, y0, y1: y0 + ly, z0: cz - lz / 2, z1: cz + lz / 2 });
const oben = (k: Kasten): P3 => [(k.x0 + k.x1) / 2, k.y1, (k.z0 + k.z1) / 2];
const klemme = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const laenge = (p: P3[]) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - p[i][0], q[1] - p[i][1], q[2] - p[i][2]), 0);
/** doppelte und fast gleiche Punkte raus */
const sauber = (p: P3[]) => p.filter((q, i) => i === 0 || Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1], q[2] - p[i - 1][2]) > 0.004);
export const rohrRadius = (A: number | null) => 0.006 + 0.0028 * Math.sqrt(A ?? 1.5);

const TECHNIK_FARBE: Record<string, string> = {
  bat: "#fde58b", fuse: "#d9534f", switch: "#d9534f", shunt: "#9a948a", dist: "#c98a4b",
  mppt: "#5aa9e6", extmppt: "#5aa9e6", boost: "#5aa9e6", inv: "#3f7fb8", conv: "#7fb3d9", lader: "#7fb3d9",
};

/** Bauteile im Technikfach: zwei Reihen entlang der längeren Seite, so skaliert, dass alles hineinpasst. */
function technikTeile(fach: Kasten, r: Ergebnis, st: PlanerZustand): Bauteil[] {
  const ex = st.hasEx ? st.existing : {};
  /* [id, Punkt, Name, Länge, Höhe, Tiefe, Reihe] */
  const roh: [string, string, string, number, number, number, 0 | 1][] = [
    ["bat", "batterie", `LiFePO4-Batterie ${r.batAh} Ah / ${r.U} V`, 0.3 + Math.min(0.26, r.batAh / 600 * 0.26), 0.21, 0.19, 0],
    ["fuse", "sicherung", `Hauptsicherung ${r.mainFuse} A`, 0.07, 0.07, 0.07, 0],
    ["switch", "schalter", "Batterie-Hauptschalter", 0.07, 0.08, 0.07, 0],
    ["shunt", "shunt", "Batteriemonitor mit Shunt", 0.06, 0.05, 0.06, 0],
    ["dist", "sammelschiene", "Sammelschiene und Sicherungsverteiler", 0.2, 0.06, 0.1, 0],
    ["mppt", "mppt", `MPPT-Laderegler ${r.mppA} A`, 0.12, 0.17, 0.07, 1],
    ...(r.ext ? [["extmppt", "mppt2", `2. MPPT-Laderegler ${r.ext.mpptA} A`, 0.11, 0.15, 0.07, 1] as [string, string, string, number, number, number, 0 | 1]] : []),
    ["boost", "booster", `Ladebooster ${r.boostA} A`, 0.13, 0.17, 0.07, 1],
    ...(r.invW ? [["inv", "wechselrichter", `Wechselrichter ${r.invW} W`, 0.2 + Math.min(0.16, r.invW / 5000 * 0.16), 0.12, 0.18, 1] as [string, string, string, number, number, number, 0 | 1]] : []),
    ...(r.U === 24 ? [["conv", "wandler", `Wandler 24 → 12 V, ${r.convA} A`, 0.11, 0.12, 0.07, 1] as [string, string, string, number, number, number, 0 | 1]] : []),
    ["lader", "lader", "Landstrom-Ladegerät", 0.15, 0.12, 0.08, 1],
  ];
  const lx = fach.x1 - fach.x0, lz = fach.z1 - fach.z0, laengs = lx >= lz;
  const lang = (laengs ? lx : lz) - 0.06, kurz = (laengs ? lz : lx) - 0.06, luecke = 0.025;
  const fv = Math.min(1, kurz / 0.42);
  const out: Bauteil[] = [];
  for (const reihe of [0, 1] as const) {
    const teile = roh.filter((t) => t[6] === reihe);
    const bedarf = teile.reduce((s, t) => s + t[3], 0) + luecke * (teile.length - 1);
    const f = Math.min(1, lang / bedarf);
    let u = 0.03;
    for (const [id, punkt, name, l, hh, t] of teile) {
      const ll = l * f, tt = t * fv, v0 = reihe === 0 ? 0.03 : 0.03 + kurz - tt;
      const k: Kasten = laengs
        ? { x0: fach.x0 + u, x1: fach.x0 + u + ll, y0: fach.y0 + 0.01, y1: fach.y0 + 0.01 + hh, z0: fach.z0 + v0, z1: fach.z0 + v0 + tt }
        : { x0: fach.x0 + v0, x1: fach.x0 + v0 + tt, y0: fach.y0 + 0.01, y1: fach.y0 + 0.01 + hh, z0: fach.z0 + u, z1: fach.z0 + u + ll };
      out.push({ id, punkt, name, k, farbe: TECHNIK_FARBE[id] ?? "#9a948a", vorhanden: !!ex[id] });
      u += ll + luecke * f;
    }
  }
  return out;
}

/** Solarmodule (200 Wp, ca. 1,50 × 0.68 m) aufs Dach legen, mit Abstand zu Dachfenster oder Träger. */
function dach(m: Masse, r: Ergebnis, st: PlanerZustand) {
  const y = m.H + m.dach, dachteile: Dachteil[] = [];
  if (st.roofUse === "teil") dachteile.push({ art: "fenster", k: kasten(m.L * 0.5, y, m.B / 2, 0.5, 0.06, 0.5) });
  if (st.roofUse === "voll") {
    dachteile.push({ art: "fenster", k: kasten(m.L * 0.3, y, m.B / 2, 0.5, 0.06, 0.5) }, { art: "fenster", k: kasten(m.L * 0.72, y, m.B / 2, 0.42, 0.1, 0.42) });
    for (const z of [0.06, m.B - 0.06]) dachteile.push({ art: "traeger", k: kasten(m.L / 2, y, z, m.L - 0.3, 0.05, 0.04) });
  }
  const sperren = dachteile.filter((d) => d.art === "fenster").map((d) => [d.k.x0 - 0.06, d.k.x1 + 0.06] as [number, number]);
  const breit = m.B + 2 * m.wand - 0.3;
  let platten: Kasten[] = [];
  for (let stufe = 0; stufe < 6 && platten.length < r.mods; stufe++) {
    const f = Math.pow(0.86, stufe), lang = 1.5 * f, kurzS = 0.68 * f, quer = breit >= lang;
    const dx = quer ? kurzS : lang, dz = quer ? lang : kurzS, jeReihe = quer ? 1 : Math.max(1, Math.floor((breit + 0.05) / (dz + 0.05)));
    platten = [];
    let x = 0.14;
    while (x + dx <= m.L - 0.1 && platten.length < r.mods) {
      const sperre = sperren.find(([a, b]) => x < b && x + dx > a);
      if (sperre) { x = sperre[1]; continue; }
      for (let j = 0; j < jeReihe && platten.length < r.mods; j++) {
        const cz = m.B / 2 + (j - (jeReihe - 1) / 2) * (dz + 0.05);
        platten.push(kasten(x + dx / 2, y + 0.03, cz, dx, 0.035, dz));
      }
      x += dx + 0.06;
    }
  }
  return { module: platten, dachteile };
}

/** Verbraucher an ihren Plätzen – eine Position je 12-V-Strecke aus dem Rechenkern. */
function verbraucher(m: Masse, r: Ergebnis, st: PlanerZustand): Verbraucher[] {
  const { L, B, H } = m, P = st.place?.items, pos = r.layout.pos as Record<string, number>;
  const zone = (typ: string) => r.layout.zones.find((z) => z[0] === typ);
  const mitteZ = (typ: string, sonst: number) => { const z = zone(typ); return z ? ((z[3] + z[4]) / 2) * B : sonst * B; };
  const wandZ = (typ: string) => { const z = zone(typ); return !z ? 0.05 : z[3] <= 0.03 ? 0.05 : z[4] >= 0.97 ? B - 0.05 : ((z[3] + z[4]) / 2) * B; };
  const hoehe = (h: string | undefined, normal: number, ly: number) => (h === "unter" ? -0.06 - ly : h === "oben" ? Math.min(1.0, H - ly - 0.1) : normal);
  const out: Verbraucher[] = [];
  for (const l of r.loads) {
    if (l.ac) continue;
    const id = l.id ?? "dieselkocher";
    const ant = st.posX && l.id && st.posX[l.id] != null ? st.posX[l.id] : l.pos === "mitte" ? 0.5 : (pos[l.pos as string] ?? 0.5);
    const cx = klemme(ant * L, 0.15, L - 0.15);
    let k: Kasten, farbe = "#9a948a", dachteil = false, leuchtet = false, unten = false;
    switch (id) {
      case "kuehl": k = kasten(klemme(cx, 0.3, L - 0.3), hoehe(P?.kuehl.h, 0.05, 0.78), klemme(P ? P.kuehl.y * B : mitteZ("kueche", 0.2), 0.27, B - 0.27), 0.5, 0.78, 0.48); farbe = "#e9eef0"; break;
      case "licht": k = kasten(L * 0.5, H - 0.045, B / 2, Math.min(1.6, L * 0.5), 0.025, 0.07); farbe = "#fff3c4"; dachteil = true; leuchtet = true; break;
      case "luefter": k = kasten(klemme(L * 0.5 + 0.55, 0.3, L - 0.3), H + m.dach, B / 2 + (st.roofUse === "frei" ? 0 : B * 0.24), 0.4, 0.09, 0.4); farbe = "#cfd6da"; dachteil = true; unten = true; break;
      case "starlink": k = kasten(klemme(L * 0.5 - 0.7, 0.25, L - 0.3), H + m.dach + 0.02, B / 2 - B * 0.24, 0.3, 0.035, 0.26); farbe = "#f4f4f4"; dachteil = true; unten = true; break;
      case "pumpe": k = kasten(cx, 0.05, klemme(P ? P.frisch.y * B : mitteZ("kueche", 0.2), 0.1, B - 0.1), 0.14, 0.11, 0.1); farbe = "#4aa8ff"; break;
      case "usb": k = kasten(cx, 0.56, wandZ("sitz"), 0.09, 0.05, 0.03); farbe = "#fde58b"; break;
      case "tv": k = kasten(cx, Math.min(1.15, H - 0.45), wandZ("sitz"), 0.5, 0.3, 0.035); farbe = "#2b241d"; break;
      case "heat": k = kasten(cx, hoehe(P?.heizung.h, 0.05, 0.14), klemme(P ? P.heizung.y * B : 0.6 * B, 0.1, B - 0.1), 0.36, 0.14, 0.16); farbe = "#c0563f"; break;
      case "water": k = kasten(cx, hoehe(P?.boiler.h, 0.05, 0.25), klemme(P ? P.boiler.y * B : mitteZ("kueche", 0.2), 0.14, B - 0.14), 0.3, 0.25, 0.25); farbe = "#e07b2d"; break;
      case "loop": { const bad = zone("bad"); k = kasten(bad ? ((bad[1] + bad[2]) / 2) * L : cx, 0.05, bad ? ((bad[3] + bad[4]) / 2) * B : mitteZ("kueche", 0.2), 0.5, 0.14, 0.26); farbe = "#4aa8ff"; break; }
      default: k = kasten(klemme(pos.kueche * L + 0.25, 0.2, L - 0.2), 0.946, mitteZ("kueche", 0.2), 0.3, 0.04, 0.26); farbe = "#3a332c";
    }
    out.push({ punkt: `geraet:${id}`, name: l.n, k, farbe, dach: dachteil, leuchtet, anschluss: unten ? [(k.x0 + k.x1) / 2, H - 0.03, (k.z0 + k.z1) / 2] : oben(k) });
  }
  return out;
}

/** Alles, was die Rechnung ergibt, an seinen Platz im Wagen legen und die Leitungen ziehen. */
export function einbau(m: Masse, r: Ergebnis, st: PlanerZustand): Einbau {
  const { L, B, H } = m;
  const fach = technikFach(m, r.layout, r.techPos, st.place);
  const teile = fach ? technikTeile(fach, r, st) : [];
  const geraete = verbraucher(m, r, st);
  const { module, dachteile } = dach(m, r, st);
  /* Starterbatterie im Fahrerhaus: Abstand aus `veh.off` */
  const starter = kasten(-klemme(r.veh.off, 0.5, m.vorn - 0.35), 0.02, B * 0.22, 0.3, 0.2, 0.18);
  const kz = r.layout.zones.find((z) => z[0] === "kueche");
  const steckdose = r.invW && kz ? kasten(((kz[1] + kz[2]) / 2) * L, Math.min(1.12, H - 0.5), kz[3] <= 0.5 ? 0.045 : B - 0.045, 0.09, 0.09, 0.03) : null;
  const aussendose = r.ext ? kasten(klemme(L - 0.35, 0.3, L), 0.85, -m.wand - 0.012, 0.14, 0.14, 0.03) : null;

  const anker: Record<string, P3> = { starterbatterie: oben(starter) };
  for (const t of teile) anker[t.punkt] = oben(t.k);
  anker.verteiler = anker.sammelschiene ?? [L / 2, 0.2, B / 2];
  for (const g of geraete) anker[g.punkt] = g.anschluss;
  if (module.length) {
    const xs = module.map((k) => (k.x0 + k.x1) / 2);
    anker.solar = [klemme((Math.min(...xs) + Math.max(...xs)) / 2 + 0.4, 0.2, L - 0.2), H + m.dach + 0.03, B / 2];
  }
  if (aussendose) anker.extern = [(aussendose.x0 + aussendose.x1) / 2, 0.92, -m.wand];
  if (steckdose) anker.steckdose = [(steckdose.x0 + steckdose.x1) / 2, steckdose.y0, (steckdose.z0 + steckdose.z1) / 2];
  const mitteFach: P3 = fach ? [(fach.x0 + fach.x1) / 2, fach.y1, (fach.z0 + fach.z1) / 2] : [L / 2, 0.3, B / 2];

  /* Kabelkanäle */
  const TECHNIK = new Set(["batterie", "sammelschiene", "wechselrichter", "booster", "mppt", "mppt2", "wandler", "verteiler"]);
  const fachSeiteZ = mitteFach[2] < B / 2 ? 0.045 : B - 0.045;
  const bodenZ = (z: number, spur: number) => (z < B / 2 ? 0.06 + spur * 0.016 : B - 0.06 - spur * 0.016);
  const yBoden = (spur: number) => 0.055 + (spur % 3) * 0.014;
  const yDach = (spur: number) => H - 0.05 - (spur % 3) * 0.014;
  const spuren = { boden: 0, dach: 0, fach: 0 };
  const wegBoden = (a: P3, b: P3, seiteZ: number): P3[] => {
    const s = spuren.boden++, y = yBoden(s), z = bodenZ(seiteZ, s % 4);
    return sauber([a, [a[0], y, a[2]], [a[0], y, z], [b[0], y, z], [b[0], y, b[2]], b]);
  };
  const wegDach = (a: P3, b: P3): P3[] => {
    const s = spuren.dach++, y = yDach(s), zD = B / 2 + ((s % 5) - 2) * 0.016, zW = fachSeiteZ + (fachSeiteZ < B / 2 ? 1 : -1) * (s % 4) * 0.014;
    return sauber([a, [a[0], a[1], zW], [a[0], y, zW], [a[0], y, zD], [b[0], y, zD], [b[0], y, b[2]], b]);
  };
  const wegFach = (a: P3, b: P3): P3[] => {
    const y = (fach ? fach.y1 : 0.45) + 0.03 + (spuren.fach++ % 5) * 0.014;
    return sauber([a, [a[0], y, a[2]], [b[0], y, a[2]], [b[0], y, b[2]], b]);
  };

  const leitungen: Leitung[] = r.cables.map((k, index) => {
    const a = anker[k.von] ?? mitteFach, b = anker[k.nach] ?? mitteFach;
    let punkte: P3[];
    if (TECHNIK.has(k.von) && TECHNIK.has(k.nach)) punkte = wegFach(a, b);
    else if (k.von === "solar") punkte = wegDach(b, a).reverse();
    else if (k.von === "starterbatterie" || k.von === "extern") punkte = wegBoden(a, b, 0);
    else if (geraete.find((g) => g.punkt === k.nach)?.dach) punkte = wegDach(a, b);
    else punkte = wegBoden(a, b, b[2]);
    return { index, kabel: k, name: k.n, gruppe: k.solar ? "solar" : k.U >= 24 ? "v24" : "v12", punkte, radius: rohrRadius(k.A), laenge3d: laenge(punkte) };
  });
  /* 230 V: nur als Prinzip gezeigt, nicht ausgelegt – gehört in Fachhand */
  if (steckdose && anker.wechselrichter) {
    const punkte = wegBoden(anker.wechselrichter, anker.steckdose, anker.steckdose[2]);
    leitungen.push({ index: -1, kabel: null, name: "230 V: Wechselrichter → Steckdose", gruppe: "v230", punkte, radius: rohrRadius(2.5), laenge3d: laenge(punkte) });
  }
  return { fach, teile, geraete, module, dachteile, steckdose, aussendose, starter, anker, leitungen };
}

/* ---------- Wasser: Tanks und Leitungen ---------- */
export interface WasserTeil { id: string; name: string; k: Kasten; farbe: string }
export interface WasserLeitung { name: string; art: "frisch" | "warm" | "ab"; punkte: P3[]; laenge3d: number }
export interface WasserEinbau { teile: WasserTeil[]; leitungen: WasserLeitung[] }

/** Tanks an ihre Plätze (aus der Platzierung, sonst neben die Küche) und die Schläuche dazwischen. */
export function wasserEinbau(m: Masse, r: Ergebnis, st: PlanerZustand, liter: { lf: number; lg: number }, e: Einbau): WasserEinbau {
  const { L, B, H } = m, P = st.place?.items, kue = r.layout.pos.kueche;
  const kz = r.layout.zones.find((z) => z[0] === "kueche"), bad = r.layout.zones.find((z) => z[0] === "bad");
  const kuecheZ = kz ? ((kz[3] + kz[4]) / 2) * B : 0.2 * B;
  const tank = (l: number, x: number, z: number, h?: string): Kasten => {
    const hoch = l > 100 ? 0.4 : 0.3, tief = l > 100 ? 0.45 : 0.38, lang = Math.max(0.3, l / 1000 / (hoch * tief));
    const y0 = h === "unter" ? -0.06 - hoch : h === "oben" ? Math.min(1.0, H - hoch - 0.1) : 0.05;
    const cx = klemme(x * L, lang / 2 + 0.03, L - lang / 2 - 0.03), cz = klemme(z, tief / 2 + 0.03, B - tief / 2 - 0.03);
    return kasten(cx, y0, cz, lang, hoch, tief);
  };
  const frisch = tank(liter.lf, P ? P.frisch.x : Math.min(0.95, kue + 0.02), P ? P.frisch.y * B : kuecheZ, P?.frisch.h);
  let grau = tank(liter.lg, P ? P.grau.x : Math.min(0.95, kue + 0.12), P ? P.grau.y * B : kuecheZ, P?.grau.h);
  const schneidet = (a: Kasten, b: Kasten) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0 && a.y0 < b.y1 && a.y1 > b.y0;
  if (schneidet(frisch, grau)) {
    /* Tanks sollen sich im Bild nicht durchdringen: Grauwasser rückt hinter oder vor den Frischwassertank */
    const lang = grau.x1 - grau.x0, hinten = frisch.x1 + 0.04 + lang <= L - 0.02;
    const x0 = hinten ? frisch.x1 + 0.04 : Math.max(0.02, frisch.x0 - 0.04 - lang);
    grau = { ...grau, x0, x1: x0 + lang };
  }
  const teile: WasserTeil[] = [
    { id: "wtank", name: `Frischwassertank ${liter.lf} Liter`, k: frisch, farbe: "#4aa8ff" },
    { id: "wgrau", name: `Grauwassertank ${liter.lg} Liter`, k: grau, farbe: "#8a9099" },
  ];
  let boiler: P3 | null = e.anker["geraet:water"] ?? null;
  if (st.water === "boiler") {
    const k = kasten(klemme((P ? P.boiler.x : Math.max(0.05, kue - 0.1)) * L, 0.2, L - 0.2), P?.boiler.h === "oben" ? Math.min(1.0, H - 0.4) : 0.05, klemme(P ? P.boiler.y * B : kuecheZ, 0.16, B - 0.16), 0.28, 0.28, 0.28);
    teile.push({ id: "wboiler", name: "Elektro-Boiler 10 Liter", k, farbe: "#e07b2d" });
    boiler = oben(k);
  }
  const pumpe = e.anker["geraet:pumpe"] ?? [frisch.x1, frisch.y1, (frisch.z0 + frisch.z1) / 2];
  const spuele: P3 = kz ? [(kz[1] + (kz[2] - kz[1]) * 0.2) * L + 0.1, 0.95, kuecheZ] : [kue * L, 0.95, kuecheZ];
  const dusche: P3 | null = bad && st.shower !== "keine" ? [((bad[1] + bad[2]) / 2) * L, Math.min(1.7, H - 0.2), ((bad[3] + bad[4]) / 2) * B] : null;
  let spur = 0;
  const weg = (a: P3, b: P3): P3[] => {
    const s = spur++, y = 0.1 + (s % 4) * 0.022, z = klemme(kuecheZ < B / 2 ? 0.13 + s * 0.02 : B - 0.13 - s * 0.02, 0.05, B - 0.05);
    return sauber([a, [a[0], y, a[2]], [a[0], y, z], [b[0], y, z], [b[0], y, b[2]], b]);
  };
  const leitungen: WasserLeitung[] = [];
  const zieh = (name: string, art: WasserLeitung["art"], a: P3, b: P3) => { const punkte = weg(a, b); leitungen.push({ name, art, punkte, laenge3d: laenge(punkte) }); };
  zieh("Frischwassertank → Pumpe", "frisch", oben(frisch), pumpe);
  zieh("Pumpe → Spüle", "frisch", pumpe, spuele);
  if (boiler) { zieh("Pumpe → Warmwasser", "frisch", pumpe, boiler); zieh("Warmwasser → Spüle", "warm", boiler, spuele); }
  if (dusche) zieh(boiler ? "Warmwasser → Dusche" : "Pumpe → Dusche", boiler ? "warm" : "frisch", boiler ?? pumpe, dusche);
  zieh("Spüle → Grauwassertank", "ab", spuele, oben(grau));
  if (dusche) zieh("Dusche → Grauwassertank", "ab", [dusche[0], 0.06, dusche[2]], oben(grau));
  return { teile, leitungen };
}
