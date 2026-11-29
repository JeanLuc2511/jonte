/**
 * Energieplaner – Ablauf des Aufbaus. Eine Zeitleiste (Sekunden) für alle Szenen.
 * Im Planer zeigt jeder Schritt den Stand am Ende „seiner“ Szene; „Aufbau abspielen“ läuft die ganze Leiste durch.
 * Die 3D-Bausteine fragen nur: Wie weit ist ein Element zur Zeit t? (`anteil`)
 */
export interface Szene { id: string; titel: string; von: number; bis: number; kamera: number }

export const SZENEN: Szene[] = [
  { id: "fahrzeug", titel: "Fahrzeug", von: 0, bis: 3, kamera: 0 },
  { id: "aufbau", titel: "Ausbau", von: 3, bis: 7.5, kamera: 1 },
  { id: "platzierung", titel: "Technikfach", von: 7.5, bis: 9, kamera: 2 },
  { id: "reise", titel: "Solar", von: 9, bis: 11.5, kamera: 3 },
  { id: "bestand", titel: "Bestand", von: 11.5, bis: 12.5, kamera: 4 },
  { id: "geraete", titel: "Geräte", von: 12.5, bis: 15, kamera: 5 },
  { id: "technik", titel: "Technik", von: 15, bis: 18, kamera: 4 },
  { id: "kabel", titel: "Leitungen", von: 18, bis: 22.5, kamera: 6 },
  { id: "strom", titel: "Stromfluss", von: 22.5, bis: 24, kamera: 6 },
  { id: "wasser", titel: "Wasser", von: 24, bis: 26, kamera: 6 },
];
export const DAUER = SZENEN[SZENEN.length - 1].bis;
const S = Object.fromEntries(SZENEN.map((s) => [s.id, s])) as Record<string, Szene>;
export const szene = (id: string) => S[id];

/** Zeitpunkt, den ein Planer-Schritt zeigt (Schritt 7 = alles fertig). */
export const zeitFuerSchritt = (schritt: number) => [2.99, 7.49, 8.99, 11.49, 12.49, 14.99, DAUER][Math.max(0, Math.min(6, schritt))];
export const szeneBei = (t: number) => SZENEN.find((s) => t < s.bis) ?? SZENEN[SZENEN.length - 1];

const klemme = (x: number) => Math.max(0, Math.min(1, x));
/** Fortschritt 0…1 eines Elements, das bei `start` beginnt und `dauer` Sekunden braucht. */
export const anteil = (t: number, start: number, dauer: number) => (dauer <= 0 ? (t >= start ? 1 : 0) : klemme((t - start) / dauer));
/** Startzeit des k-ten von n Elementen, gleichmäßig über [von, bis − dauer] verteilt. */
export const staffel = (von: number, bis: number, k: number, n: number, dauer: number) => von + (n <= 1 ? 0 : (Math.max(0, bis - von - dauer) * k) / (n - 1));
export const weich = (x: number) => { const k = klemme(x); return k * k * (3 - 2 * k); };

/** Ebenen, die sich im Modell ein- und ausblenden lassen. */
export interface Ebenen { karosserie: boolean; moebel: boolean; v12: boolean; v24: boolean; v230: boolean; solar: boolean; wasser: boolean }
export const ALLE_EBENEN: Ebenen = { karosserie: true, moebel: true, v12: true, v24: true, v230: true, solar: true, wasser: true };
export const EBENEN_NAMEN: [keyof Ebenen, string][] = [
  ["karosserie", "Karosserie"], ["moebel", "Möbel"], ["v12", "12 V"], ["v24", "24 V"], ["v230", "230 V"], ["solar", "Solar"], ["wasser", "Wasser"],
];
