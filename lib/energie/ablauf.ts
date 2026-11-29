/**
 * Energieplaner – Ablauf des Aufbaus. Eine Zeitleiste (Sekunden) für alle Szenen.
 * Im Planer zeigt jeder Schritt den Stand am Ende „seiner“ Szene; „Aufbau abspielen“ läuft die ganze Leiste durch.
 * Die 3D-Bausteine fragen nur: Wie weit ist ein Element zur Zeit t? (`anteil`)
 */
export interface Szene { id: string; titel: string; von: number; bis: number; kamera: number }

const klemme = (x: number) => Math.max(0, Math.min(1, x));

export const SZENEN: Szene[] = [
  { id: "fahrzeug", titel: "Auftritt", von: 0, bis: 3, kamera: 0 },
  { id: "tueren", titel: "Türen", von: 3, bis: 5.2, kamera: 7 },
  { id: "saegen", titel: "Aufsägen", von: 5.2, bis: 7.2, kamera: 1 },
  { id: "aufbau", titel: "Ausbau", von: 7.2, bis: 11.2, kamera: 1 },
  { id: "platzierung", titel: "Technikfach", von: 11.2, bis: 12.5, kamera: 2 },
  { id: "reise", titel: "Solar", von: 12.5, bis: 15, kamera: 3 },
  { id: "bestand", titel: "Bestand", von: 15, bis: 16, kamera: 4 },
  { id: "geraete", titel: "Geräte", von: 16, bis: 18.3, kamera: 5 },
  { id: "technik", titel: "Technik", von: 18.3, bis: 21, kamera: 4 },
  { id: "kabel", titel: "Leitungen", von: 21, bis: 25.3, kamera: 6 },
  { id: "strom", titel: "Stromfluss", von: 25.3, bis: 26.7, kamera: 6 },
  { id: "wasser", titel: "Wasser", von: 26.7, bis: 28.7, kamera: 6 },
];
export const DAUER = SZENEN[SZENEN.length - 1].bis;
const S = Object.fromEntries(SZENEN.map((s) => [s.id, s])) as Record<string, Szene>;
export const szene = (id: string) => S[id];

/** Zeitpunkt, den ein Planer-Schritt zeigt (Schritt 7 = alles fertig). */
const SCHRITT_SZENE = ["fahrzeug", "aufbau", "platzierung", "reise", "bestand", "geraete"];
export const zeitFuerSchritt = (schritt: number) => (schritt >= 6 ? DAUER : S[SCHRITT_SZENE[Math.max(0, schritt)]].bis - 0.01);

/**
 * Wie schnell die Zeit läuft, wenn das Modell einem Planer-Schritt hinterherfährt.
 * Auftritt, Türen und Aufsägen laufen in echter Zeit, der Rest dreimal so schnell.
 * Fahrzeuge ohne Türen-Show überspringen die beiden Szenen.
 */
export function folgeTempo(t: number, mitShow: boolean) {
  if (t < S.fahrzeug.bis) return 1;
  if (t < S.aufbau.von) return mitShow ? 1 : 8;
  return 3;
}
export const easeInOut = (x: number) => { const k = klemme(x); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
export const easeOutBack = (x: number) => { const k = klemme(x), c = 1.70158; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
export const easeOut = (x: number) => 1 - Math.pow(1 - klemme(x), 3);

/** Laufende Uhr der Bühne: wird im Bildtakt geschrieben, damit Bewegungen nicht ruckeln. */
export interface Uhr { zeit: number }
export const szeneBei = (t: number) => SZENEN.find((s) => t < s.bis) ?? SZENEN[SZENEN.length - 1];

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
