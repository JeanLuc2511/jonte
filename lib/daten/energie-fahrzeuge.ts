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
  id: string; variante: string; modell: string; front: Front; q: Quelle;
  lang: number; breit: number; radstand: number; ueberhang: Mass; laderaum: number; lBreite: Mass; lRad: Mass;
  tuer: Mass; boden: Mass; rad?: Mass; kabH: Mass; daecher: DachMasse[];
}
/** Baut eine Zeile und leitet daraus Fahrerhaus und Radkasten ab. */
function zeile(z: Zeile): FahrzeugMasse {
  const rad = z.rad ?? g(0.7);
  const achse = z.laderaum + HECK_DICKE - z.ueberhang.m;
  const rkL = rad.m + 0.16;
  return {
    id: z.id, variante: z.variante, modell: z.modell, front: z.front,
    laengeAussen: h(z.lang, z.q), breiteAussen: h(z.breit, z.q), radstand: h(z.radstand, z.q), ueberhangHinten: z.ueberhang,
    laderaumLaenge: h(z.laderaum, z.q), laderaumBreite: z.lBreite, breiteZwischenRadkaesten: z.lRad,
    radkastenStart: a(achse - rkL / 2), radkastenLaenge: g(rkL), radkastenHoehe: g(0.3),
    fahrerhausLaenge: a(z.lang - z.laderaum - HECK_DICKE), fahrerhausHoehe: z.kabH,
    bodenhoehe: z.boden, raddurchmesser: rad,
    schiebetuer: { x: g(0.12), breite: z.tuer },
    daecher: z.daecher,
  };
}
const dach = (id: string, innen: Mass, gesamt: Mass, nichtAbWerk?: boolean): DachMasse => ({ id, innenhoehe: innen, gesamthoehe: gesamt, ...(nichtAbWerk ? { nichtAbWerk } : {}) });

/* ---------- Ford Transit (Pilotfahrzeug) ---------- */
const FT = "ford-transit-2025";
const transit = (variante: string, lang: number, radstand: number, ueberhang: number, laderaum: number, daecher: DachMasse[], boden: Mass): FahrzeugMasse =>
  zeile({
    id: "transit", variante, modell: `Ford Transit Kastenwagen ${variante.toUpperCase()}`, front: "transit", q: FT,
    lang, breit: 2.059, radstand, ueberhang: h(ueberhang, FT), laderaum, lBreite: h(1.784, FT), lRad: h(1.392, FT),
    tuer: h(1.3, FT), boden, rad: g(0.72), kabH: g(1.9), daecher,
  });
/* Laderaumhöhen: Frontantrieb (H2 1,886 / H3 2,125). L4 gibt es nur mit Heckantrieb und H3 (2,025). */
const TRANSIT_DAECHER = (gesamtH2: number, gesamtH3: number): DachMasse[] => [
  dach("h1", g(1.6), g(2.25), true),
  dach("h2", h(1.886, FT), h(gesamtH2, FT)),
  dach("h3", h(2.125, FT), h(gesamtH3, FT)),
  dach("super", g(2.3), g(2.95), true),
];

export const ENERGIE_FAHRZEUGE: FahrzeugMasse[] = [
  transit("l2", 5.531, 3.3, 1.208, 3.083, TRANSIT_DAECHER(2.533, 2.769), h(0.605, FT)),
  transit("l3", 5.981, 3.75, 1.208, 3.533, TRANSIT_DAECHER(2.53, 2.767), h(0.592, FT)),
  transit("l4", 6.704, 3.75, 1.931, 4.256, [
    dach("h1", g(1.6), g(2.3), true),
    dach("h2", g(1.786), g(2.54), true),
    dach("h3", h(2.025, FT), h(2.778, FT)),
    dach("super", g(2.3), g(3.0), true),
  ], h(0.677, FT)),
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
