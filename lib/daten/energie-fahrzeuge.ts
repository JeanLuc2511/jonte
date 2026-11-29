/**
 * Maßtabelle für das 3D-Modell im Energieplaner. Eine Zeile pro Fahrzeug und Länge, Dächer als eigene Liste.
 * Alle Werte in Metern, von Hand aus den genannten Unterlagen abgetippt. Keine Bilder, Modelle oder Pläne übernommen.
 *
 * `geprueft: true`  – Wert steht so in einer Unterlage des Herstellers (siehe `quelle`).
 * `geprueft: false` – Sekundärquelle, abgeleitet oder geschätzt. Bitte in der Halle nachmessen.
 *
 * Der Rechenkern rechnet weiter mit `lint` aus lib/energie/daten.ts. Diese Tabelle steuert nur das Bild.
 */

export const QUELLEN = {
  "ford-transit-2025": "Ford Transit Kastenwagen, Broschüre 2025 (Abmessungen), Ford-Werke GmbH",
  "vw-crafter": "VW Nutzfahrzeuge: Abmessungen Crafter Kastenwagen (ab 2017)",
  "mb-sprinter-2019": "Mercedes-Benz Sprinter Preisliste, gültig ab 02.09.2019 (Technische Daten)",
  "fiat-ducato-2011": "Fiat Ducato Warentransport, Technische Daten (2011, Typ 250)",
  "vw-t61": "VW Nutzfahrzeuge: Katalog „Der Transporter 6.1“ (Technische Daten Kastenwagen)",
  "ford-custom-2023": "Ford Transit Custom, Broschüre 2023 (Abmessungen), Ford-Werke GmbH",
  "iveco-daily-2024": "Iveco Daily MY2024 Kastenwagen, Produktbroschüre",
  sekundaer: "Sekundärquelle (Händler-Datenblatt, ADAC-Autokatalog oder Maßdatenbank), nicht vom Hersteller bestätigt",
  abgeleitet: "Aus anderen Maßen der Zeile berechnet",
  schaetzung: "Schätzwert, keine Unterlage gefunden",
} as const;
export type Quelle = keyof typeof QUELLEN;

export interface Mass { m: number; quelle: Quelle; geprueft: boolean }
/** Wert aus einer Hersteller-Unterlage */
const h = (m: number, quelle: Quelle): Mass => ({ m, quelle, geprueft: true });
/** Wert aus einer Sekundärquelle */
const s = (m: number): Mass => ({ m, quelle: "sekundaer", geprueft: false });
/** Hersteller-Unterlage eines älteren Modelljahrs: für aktuelle Baujahre nicht gegengeprüft */
const alt = (m: number, quelle: Quelle): Mass => ({ m, quelle, geprueft: false });
/** Aus anderen Maßen berechnet */
const a = (m: number): Mass => ({ m: Math.round(m * 1000) / 1000, quelle: "abgeleitet", geprueft: false });
/** Schätzwert */
const g = (m: number): Mass => ({ m, quelle: "schaetzung", geprueft: false });

/** Front-Silhouette je Fahrzeugfamilie (nur grobe Form, kein Kühlergrill, keine Logos) */
export type Front = "transit" | "sprinter" | "ducato" | "bus" | "klein" | "daily" | "neutral";

export interface DachMasse {
  /** ID aus ROOFS im Rechenkern (h1, h2, h3, super, normal, hoch, aufstell) */
  id: string;
  innenhoehe: Mass;
  gesamthoehe: Mass;
  /** Dieses Dach gibt es für die Länge nicht ab Werk – Werte sind Schätzung für die nächstliegende Wahl */
  nichtAbWerk?: boolean;
}

export interface FahrzeugMasse {
  /** `id` und `variante` passen zu VEHICLES im Rechenkern */
  id: string; variante: string;
  /** Welches echte Fahrzeug die Zeile beschreibt */
  modell: string;
  front: Front;
  laengeAussen: Mass; breiteAussen: Mass; radstand: Mass; ueberhangHinten: Mass;
  /** ersetzt im Bild `lint` aus dem Prototyp */
  laderaumLaenge: Mass; laderaumBreite: Mass; breiteZwischenRadkaesten: Mass;
  /** Radkasten als Block im Laderaum: Beginn ab Trennwand, Länge, Höhe */
  radkastenStart: Mass; radkastenLaenge: Mass; radkastenHoehe: Mass;
  fahrerhausLaenge: Mass; fahrerhausHoehe: Mass;
  /** Laderaumboden über der Fahrbahn (unbeladen) */
  bodenhoehe: Mass; raddurchmesser: Mass;
  /** Schiebetür auf der Beifahrerseite: Beginn ab Trennwand und Breite der Öffnung */
  schiebetuer: { x: Mass; breite: Mass };
  daecher: DachMasse[];
}

/** Dicke der Hecktüren – damit wird aus Außenlänge und Laderaum die Lage von Front und Achsen. */
export const HECK_DICKE = 0.07;

interface Zeile {
  id: string; variante: string; modell: string; front: Front;
  lang: Mass; breit: Mass; radstand: Mass; ueberhang: Mass; laderaum: Mass; lBreite: Mass; lRad: Mass;
  tuer: Mass; boden: Mass; rad: Mass; kabH: Mass; daecher: DachMasse[];
}
/** Baut eine Zeile und leitet daraus Fahrerhaus und Radkasten ab. */
function zeile(z: Zeile): FahrzeugMasse {
  const achse = z.laderaum.m + HECK_DICKE - z.ueberhang.m;
  const rkL = z.rad.m + 0.16;
  return {
    id: z.id, variante: z.variante, modell: z.modell, front: z.front,
    laengeAussen: z.lang, breiteAussen: z.breit, radstand: z.radstand, ueberhangHinten: z.ueberhang,
    laderaumLaenge: z.laderaum, laderaumBreite: z.lBreite, breiteZwischenRadkaesten: z.lRad,
    radkastenStart: a(achse - rkL / 2), radkastenLaenge: g(rkL), radkastenHoehe: g(0.3),
    fahrerhausLaenge: a(z.lang.m - z.laderaum.m - HECK_DICKE), fahrerhausHoehe: z.kabH,
    bodenhoehe: z.boden, raddurchmesser: z.rad,
    schiebetuer: { x: g(0.12), breite: z.tuer },
    daecher: z.daecher,
  };
}
const dach = (id: string, innen: Mass, gesamt: Mass, nichtAbWerk?: boolean): DachMasse => ({ id, innenhoehe: innen, gesamthoehe: gesamt, ...(nichtAbWerk ? { nichtAbWerk } : {}) });

/* ---------- Ford Transit (Pilotfahrzeug) ---------- */
const FT = "ford-transit-2025";
const transit = (variante: string, lang: number, radstand: number, ueberhang: number, laderaum: number, daecher: DachMasse[], boden: Mass): FahrzeugMasse =>
  zeile({
    id: "transit", variante, modell: `Ford Transit Kastenwagen ${variante.toUpperCase()}`, front: "transit",
    lang: h(lang, FT), breit: h(2.059, FT), radstand: h(radstand, FT), ueberhang: h(ueberhang, FT), laderaum: h(laderaum, FT), lBreite: h(1.784, FT), lRad: h(1.392, FT),
    tuer: h(1.3, FT), boden, rad: g(0.72), kabH: g(1.9), daecher,
  });
/* Laderaumhöhen: Frontantrieb (H2 1,886 / H3 2,125). L4 gibt es nur mit Heckantrieb und H3 (2,025). */
const TRANSIT_DAECHER = (gesamtH2: number, gesamtH3: number): DachMasse[] => [
  dach("h1", g(1.6), g(2.25), true),
  dach("h2", h(1.886, FT), h(gesamtH2, FT)),
  dach("h3", h(2.125, FT), h(gesamtH3, FT)),
  dach("super", g(2.3), g(2.95), true),
];

/* ---------- Sprinter / Crafter: Maße vom VW Crafter (baugleich MAN TGE) ---------- */
/* Der Mercedes Sprinter weicht um wenige Zentimeter ab (Laderaum 3,272 / 4,307 / 4,707 m laut Preisliste 2019). */
const VC = "vw-crafter";
const CRAFTER_DAECHER: DachMasse[] = [
  dach("h1", h(1.726, VC), h(2.355, VC)),
  dach("h2", h(1.961, VC), h(2.59, VC)),
  dach("h3", h(2.189, VC), h(2.798, VC)),
  dach("super", h(2.189, VC), h(2.798, VC)),
];
const crafter = (variante: string, name: string, lang: number, radstand: number, ueberhang: number, laderaum: number): FahrzeugMasse =>
  zeile({
    id: "sprinter", variante, modell: `VW Crafter Kastenwagen ${name} (Frontantrieb)`, front: "sprinter",
    lang: h(lang, VC), breit: h(2.04, VC), radstand: h(radstand, VC), ueberhang: h(ueberhang, VC), laderaum: h(laderaum, VC), lBreite: h(1.832, VC), lRad: h(1.38, VC),
    tuer: h(1.311, VC), boden: h(0.57, VC), rad: g(0.72), kabH: g(1.77), daecher: CRAFTER_DAECHER,
  });

/* ---------- Ducato / Jumper / Boxer: Datenblatt Typ 250 von 2011, für aktuelle Baujahre nicht gegengeprüft ---------- */
const FD = "fiat-ducato-2011";
const DUCATO_DAECHER: DachMasse[] = [
  dach("h1", alt(1.662, FD), alt(2.254, FD)),
  dach("h2", alt(1.932, FD), alt(2.522, FD)),
  dach("h3", alt(2.172, FD), alt(2.76, FD)),
  dach("super", g(2.172), g(2.76), true),
];
const ducato = (variante: string, lang: number, radstand: number, ueberhang: number, laderaum: number): FahrzeugMasse =>
  zeile({
    id: "ducato", variante, modell: `Fiat Ducato Kastenwagen ${variante.toUpperCase()} (baugleich Jumper, Boxer)`, front: "ducato",
    lang: alt(lang, FD), breit: alt(2.05, FD), radstand: alt(radstand, FD), ueberhang: alt(ueberhang, FD), laderaum: alt(laderaum, FD), lBreite: alt(1.87, FD), lRad: alt(1.422, FD),
    tuer: alt(1.25, FD), boden: alt(0.535, FD), rad: a(0.682), kabH: g(1.71), daecher: DUCATO_DAECHER,
  });

/* ---------- VW Bus: T6.1 Kastenwagen ---------- */
const VT = "vw-t61";
const t6 = (variante: string, name: string, lang: number, radstand: number, laderaum: number, boden: number, hochAbWerk: boolean): FahrzeugMasse =>
  zeile({
    id: "vwbus", variante, modell: `VW T6.1 Kastenwagen ${name}`, front: "bus",
    lang: h(lang, VT), breit: h(1.904, VT), radstand: h(radstand, VT), ueberhang: h(0.993, VT), laderaum: h(laderaum, VT), lBreite: h(1.7, VT), lRad: h(1.244, VT),
    tuer: h(1.017, VT), boden: h(boden, VT), rad: g(0.68), kabH: g(1.43),
    daecher: [
      dach("normal", h(1.41, VT), h(1.99, VT)),
      hochAbWerk ? dach("hoch", h(1.94, VT), h(2.477, VT)) : dach("hoch", g(1.94), g(2.477), true),
      dach("aufstell", h(1.41, VT), h(1.99, VT)),
    ],
  });

/* ---------- Kleiner Kastenwagen: stellvertretend Ford Transit Custom (ab 2023) ---------- */
const FC = "ford-custom-2023";
const custom = (variante: string, name: string, lang: number, radstand: number, laderaum: number): FahrzeugMasse =>
  zeile({
    id: "klein", variante, modell: `Ford Transit Custom ${name} (stellvertretend für Vito, Trafic)`, front: "klein",
    lang: h(lang, FC), breit: h(2.032, FC), radstand: h(radstand, FC), ueberhang: h(0.992, FC), laderaum: h(laderaum, FC), lBreite: h(1.777, FC), lRad: h(1.392, FC),
    tuer: h(1.03, FC), boden: h(0.585, FC), rad: g(0.69), kabH: g(1.45),
    daecher: [dach("normal", h(1.433, FC), g(2.0)), dach("hoch", g(1.8), g(2.37), true), dach("aufstell", h(1.433, FC), g(2.0))],
  });

/* ---------- Iveco Daily (im Rechenkern als zusätzliches Fahrzeug ergänzt) ---------- */
const ID = "iveco-daily-2024";
const DAILY_DAECHER: DachMasse[] = [
  dach("h1", h(1.545, ID), s(2.28)),
  dach("h2", h(1.9, ID), s(2.66)),
  dach("h3", h(2.1, ID), s(2.86)),
  dach("super", g(2.1), g(2.86), true),
];
/* Überhang hinten steht in keiner gefundenen Unterlage: aus Länge, Radstand und geschätztem Überhang vorn (1,0 m) */
const daily = (variante: string, name: string, lang: number, radstand: number, laderaum: number): FahrzeugMasse =>
  zeile({
    id: "daily", variante, modell: `Iveco Daily Kastenwagen Radstand ${name}`, front: "daily",
    lang: h(lang, ID), breit: s(2.01), radstand: h(radstand, ID), ueberhang: g(Math.round((lang - radstand - 1.0) * 1000) / 1000), laderaum: h(laderaum, ID), lBreite: h(1.8, ID), lRad: s(1.317),
    tuer: h(1.2, ID), boden: g(0.72), rad: g(0.72), kabH: g(1.6), daecher: DAILY_DAECHER,
  });

export const ENERGIE_FAHRZEUGE: FahrzeugMasse[] = [
  transit("l2", 5.531, 3.3, 1.208, 3.083, TRANSIT_DAECHER(2.533, 2.769), h(0.605, FT)),
  transit("l3", 5.981, 3.75, 1.208, 3.533, TRANSIT_DAECHER(2.53, 2.767), h(0.592, FT)),
  transit("l4", 6.704, 3.75, 1.931, 4.256, [
    dach("h1", g(1.6), g(2.3), true),
    dach("h2", g(1.786), g(2.54), true),
    dach("h3", h(2.025, FT), h(2.778, FT)),
    dach("super", g(2.3), g(3.0), true),
  ], h(0.677, FT)),
  crafter("l2", "mittellang", 5.986, 3.64, 1.346, 3.45),
  crafter("l3", "lang", 6.836, 4.49, 1.346, 4.3),
  crafter("l4", "lang mit Überhang", 7.391, 4.49, 1.901, 4.855),
  ducato("l2", 5.413, 3.45, 1.015, 3.12),
  ducato("l3", 5.998, 4.035, 1.015, 3.705),
  ducato("l4", 6.363, 4.035, 1.38, 4.07),
  t6("kr", "kurzer Radstand", 4.904, 3.0, 2.353, 0.568, false),
  t6("lr", "langer Radstand", 5.304, 3.4, 2.753, 0.566, true),
  custom("kr", "L1", 5.05, 3.1, 2.602),
  custom("lr", "L2", 5.45, 3.5, 3.002),
  daily("l2", "3520", 5.72, 3.52, 3.13),
  daily("l3", "3520L", 6.18, 3.52, 3.54),
  daily("l4", "4100", 7.28, 4.1, 4.68),
];

export const masseVon = (id: string | null, variante: string | null) =>
  ENERGIE_FAHRZEUGE.find((f) => f.id === id && f.variante === variante);

/** Alle Maße einer Zeile als Liste – für die Übersicht der ungeprüften Werte. */
export function alleMasse(f: FahrzeugMasse): [string, Mass][] {
  const out: [string, Mass][] = [];
  for (const [k, v] of Object.entries(f)) {
    if (v && typeof v === "object" && "m" in v) out.push([k, v as Mass]);
  }
  out.push(["schiebetuer.x", f.schiebetuer.x], ["schiebetuer.breite", f.schiebetuer.breite]);
  for (const d of f.daecher) out.push([`dach.${d.id}.innenhoehe`, d.innenhoehe], [`dach.${d.id}.gesamthoehe`, d.gesamthoehe]);
  return out;
}
