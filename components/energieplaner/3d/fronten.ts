import type { Front } from "@/lib/daten/energie-fahrzeuge";

/**
 * Front-Silhouette je Fahrzeugfamilie als Seitenprofil des Fahrerhauses.
 * Punkte [u, v]: u von der Stoßstange (0) bis zur Trennwand (1), v von der Schwellerkante (0) bis zum Fahrerhausdach (1).
 * Nur die grobe Form – kein Kühlergrill eines Herstellers, keine Logos.
 * `scheibe` nennt die zwei Profilpunkte, zwischen denen die Windschutzscheibe liegt.
 */
export interface FrontProfil { p: [number, number][]; scheibe: [number, number]; licht: [number, number] }

export const FRONTEN: Record<Front, FrontProfil> = {
  /* kurze, schräge Haube, Scheibe läuft flach ins Dach */
  transit: { p: [[0, 0.06], [0, 0.3], [0.035, 0.4], [0.3, 0.47], [0.56, 0.965], [0.62, 1], [1, 1], [1, 0], [0.02, 0]], scheibe: [3, 4], licht: [0.31, 0.4] },
  /* neutral für „anderes Fahrzeug“ */
  neutral: { p: [[0, 0.05], [0, 0.32], [0.04, 0.42], [0.28, 0.48], [0.52, 0.96], [0.58, 1], [1, 1], [1, 0], [0.02, 0]], scheibe: [3, 4], licht: [0.32, 0.4] },
  /* längere, flache Haube, Scheibe steiler */
  sprinter: { p: [[0, 0.05], [0, 0.33], [0.03, 0.44], [0.34, 0.5], [0.54, 0.96], [0.6, 1], [1, 1], [1, 0], [0.02, 0]], scheibe: [3, 4], licht: [0.33, 0.42] },
  /* sehr kurze Nase, große Scheibe weit vorne */
  ducato: { p: [[0, 0.05], [0, 0.3], [0.04, 0.41], [0.2, 0.47], [0.49, 0.97], [0.56, 1], [1, 1], [1, 0], [0.02, 0]], scheibe: [3, 4], licht: [0.36, 0.45] },
  /* Bus: niedriger, Haube fast wie beim Pkw */
  bus: { p: [[0, 0.08], [0, 0.4], [0.04, 0.53], [0.36, 0.63], [0.6, 0.97], [0.66, 1], [1, 1], [1, 0], [0.02, 0]], scheibe: [3, 4], licht: [0.41, 0.51] },
  /* kleiner Kastenwagen: zwischen Bus und großem Kastenwagen */
  klein: { p: [[0, 0.08], [0, 0.38], [0.05, 0.5], [0.33, 0.58], [0.6, 0.97], [0.67, 1], [1, 1], [1, 0], [0.02, 0]], scheibe: [3, 4], licht: [0.39, 0.48] },
  /* Daily: lange, kantige Haube, Fahrerhaus hoch über dem Rahmen */
  daily: { p: [[0, 0.05], [0, 0.37], [0.02, 0.48], [0.38, 0.53], [0.55, 0.95], [0.6, 1], [1, 1], [1, 0], [0.02, 0]], scheibe: [3, 4], licht: [0.37, 0.46] },
};
