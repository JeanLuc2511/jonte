import { Color, DoubleSide, Group, Matrix4, Vector3, Vector4, type Mesh, type MeshStandardMaterial, type Object3D } from "three";
import { easeInOut, easeOut, easeOutBack, szene } from "@/lib/energie/ablauf";
import { BEWEGUNG, kennmasse, kombination } from "@/lib/energie/sprinter";

/** Was die Bemaßung und der Schatten im Bildtakt lesen: der Wagen, wie er gerade wirklich dasteht. */
export interface Live {
  vorn: number; L: number; heck: number; oben: number; boden: number; achseV: number; achseH: number;
  zahlen: { laenge: number; hoehe: number; radstand: number; laderaum: number };
}
export const liveStart = (): Live => ({ vorn: 2.4, L: 3.4, heck: 0.07, oben: 2, boden: 0.6, achseV: -1.4, achseH: 2.2, zahlen: { laenge: 0, hoehe: 0, radstand: 0, laderaum: 0 } });

interface Lage { knoten: string; x: number; y: number; z: number; sx: number; sy: number; sz: number }
interface Teil { obj: Object3D; knoten: string; von: Lage; nach: Lage; ist: Lage; weg: boolean; winkel: number; letztesX: number }
const NULL = 1e-4, DAUER = 0.95, PUNKT = new Vector3();
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const basis = (knoten: string) => knoten.replace(/_(normal|hoch|superhoch)$/, "");
/** Teile mit Schnittmaterial: die Hülle des Laderaums */
const HUELLE = new Set(["tueroeffnung", "feld", "achse", "heck", "schiebetuer"]);

/** Soll-Lage aller Teile einer Kombination. Wandfelder heißen nach ihrer Seite der Hinterachse, so finden sie sich wieder. */
function plan(kombi: string) {
  const k = kombination(kombi), lagen = new Map<string, Lage>();
  const achseX = k.teile.find((t) => basis(t.knoten) === "achse")?.x ?? 0;
  let v = 0, h = 0;
  for (const t of k.teile) {
    const b = basis(t.knoten), key = b === "feld" ? (t.x < achseX ? `feldV${v++}` : `feldH${h++}`) : b;
    lagen.set(key, { knoten: t.knoten, x: t.x, y: t.y, z: 0, sx: t.sx, sy: 1, sz: 1 });
  }
  k.raeder.forEach((r, i) => lagen.set(`rad${i}`, { knoten: r.knoten, x: r.x, y: r.y, z: r.z, sx: 1, sy: 1, sz: 1 }));
  const zahlen = Object.fromEntries(kennmasse(kombi).map((x) => [x.id, x.m])) as Live["zahlen"];
  return { lagen, masse: k.masse, zahlen };
}

export type TuerName = "heck" | "schiebe" | "fahrer" | "beifahrer";
export interface Wagengruppen { hoch: Group | null; rollt: Group | null; nick: Group | null }

/**
 * Mechanik des Sprinters, ohne React: Teile aus `karosserie.glb` klonen, nach `aufbau.json` setzen und zwischen
 * Kombinationen überblenden. Dazu die Show nach der Uhr (Auftritt, Türen, Säge), Lichter und Lack.
 * Die Komponente <Sprinter /> ruft nur `setze` und `bild` auf.
 */
export class SprinterAufbau {
  readonly gruppe = new Group();
  readonly live: Live = liveStart();
  private teile = new Map<string, Teil>();
  private lauf = { p: 1, bodenVon: 0, bodenNach: 0, obenVon: 0, obenNach: 0, zahlenVon: liveStart().zahlen, zahlenNach: liveStart().zahlen, saegeZ: 9, saegeY: 9, L: 3, heck: 0.07, radR: 0.35, tuerB: 1.26 };
  private tuer: Record<TuerName, number> = { heck: 0, schiebe: 0, fahrer: 0, beifahrer: 0 };
  private wunsch: Partial<Record<TuerName, number>> = {};
  private u = { saege: { value: new Vector4(-1, 9, 9, 0) }, inv: { value: new Matrix4() } };
  private glatt = new Map<string, MeshStandardMaterial>();
  private saege = new Map<string, MeshStandardMaterial>();
  private lackZiel = new Color("#eceeef");

  constructor(private vorlage: Object3D) {}

  /** Material je Name: ein glattes und eines mit Säge (Schnitt per Shader, die Kante leuchtet gelb) */
  private stoff(vorlage: MeshStandardMaterial, mitSaege: boolean) {
    const karte = mitSaege ? this.saege : this.glatt, da = karte.get(vorlage.name);
    if (da) return da;
    const m = vorlage.clone(), u = this.u; m.name = vorlage.name; m.envMapIntensity = 0.9;
    if (m.name === "licht_vorn") m.emissive = new Color("#fff1c9");
    if (m.name === "licht_hinten") m.emissive = new Color("#ff2b1c");
    if (m.name === "glas") { m.envMapIntensity = 1.4; m.roughness = 0.08; }
    // Der Laderaumboden liegt auf gleicher Höhe wie der Boden der Wandfelder: nach vorn holen, sonst flimmert es
    if (m.name === "boden") { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -8; }
    if (mitSaege) {
      m.side = DoubleSide;
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uSaege = u.saege; sh.uniforms.uInv = u.inv;
        sh.vertexShader = sh.vertexShader
          .replace("#include <common>", "#include <common>\nuniform mat4 uInv;\nvarying vec3 vSaege;")
          .replace("#include <project_vertex>", "#include <project_vertex>\nvSaege = (uInv * modelMatrix * vec4(transformed, 1.0)).xyz;");
        sh.fragmentShader = sh.fragmentShader
          .replace("#include <common>", "#include <common>\nuniform vec4 uSaege;\nvarying vec3 vSaege;")
          .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
            // Beifahrerwand (z) und Dach (y) werden von vorn nach hinten weggesägt
            float sIn = max(vSaege.z - uSaege.y, vSaege.y - uSaege.z);
            if (vSaege.x < uSaege.x && sIn > 0.0) discard;`)
          .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
            float kante = 0.0;
            if (sIn > 0.0) kante = 1.0 - smoothstep(0.0, 0.09, vSaege.x - uSaege.x);
            if (vSaege.x < uSaege.x + 0.02 && sIn <= 0.0) kante = max(kante, 1.0 - smoothstep(0.0, 0.04, -sIn));
            totalEmissiveRadiance += vec3(0.992, 0.898, 0.545) * kante * uSaege.w;`);
      };
      m.customProgramCacheKey = () => "cc-saege";
    }
    karte.set(m.name, m);
    return m;
  }

  private baue(knoten: string) {
    const vorlage = this.vorlage.getObjectByName(knoten);
    if (!vorlage) return null;
    const obj = vorlage.clone(true), mitSaege = HUELLE.has(basis(knoten));
    obj.traverse((o) => {
      const netz = o as Mesh; if (!netz.isMesh) return;
      netz.material = this.stoff(netz.material as MeshStandardMaterial, mitSaege);
      netz.userData.huelle = mitSaege;
    });
    return obj;
  }

  /** Neue Kombination: Ziel-Lagen berechnen und den Übergang starten */
  setze(kombi: string, ruhig: boolean) {
    const g = this.gruppe, ziel = plan(kombi), L = this.lauf, m = ziel.masse, erstes = this.teile.size === 0, lv = this.live;
    const obenNach = m.H + m.dach + (m.karosserieVersatz ?? 0);
    for (const [key, soll] of ziel.lagen) {
      const e = this.teile.get(key);
      if (e && !erstes) {
        const von = { ...e.ist };
        if (e.knoten !== soll.knoten) {
          const neu = this.baue(soll.knoten); if (!neu) continue;
          g.remove(e.obj); g.add(neu); e.obj = neu;
          if (key.startsWith("rad")) von.sz = soll.knoten === "rad_zwilling" ? 0.5 : 1.5;
          // anderes Dach: Das neue Teil beginnt auf der alten Höhe und fährt dann hoch oder runter
          else von.sy = Math.max(0.4, (L.obenNach - e.ist.y) / Math.max(0.5, obenNach - soll.y));
          e.knoten = soll.knoten;
        }
        e.von = von; e.nach = soll; e.weg = false;
      } else if (!e) {
        const obj = this.baue(soll.knoten); if (!obj) continue;
        const von = { ...soll };
        if (!erstes) {
          if (key.startsWith("feld")) { von.x = this.teile.get(key.startsWith("feldV") ? "achse" : "heck")?.ist.x ?? soll.x; von.sx = NULL; }
          else von.sy = NULL;
        }
        g.add(obj);
        this.teile.set(key, { obj, knoten: soll.knoten, von, nach: soll, ist: { ...von }, weg: false, winkel: 0, letztesX: soll.x });
      }
    }
    for (const [key, e] of this.teile) {
      if (ziel.lagen.has(key)) continue;
      e.von = { ...e.ist }; e.weg = true;
      const nachbar = ziel.lagen.get(key.startsWith("feldV") ? "achse" : "heck");
      e.nach = key.startsWith("feld") && nachbar ? { ...e.ist, x: nachbar.x, sx: NULL } : { ...e.ist, sy: NULL };
    }
    L.bodenVon = erstes ? m.boden : lv.boden; L.bodenNach = m.boden;
    L.obenVon = erstes ? obenNach : lv.oben; L.obenNach = obenNach;
    L.zahlenVon = erstes ? ziel.zahlen : { ...lv.zahlen }; L.zahlenNach = ziel.zahlen;
    L.saegeZ = m.B - 0.06; L.saegeY = m.H - 0.06; L.L = m.L; L.heck = m.heck; L.radR = m.radR; L.tuerB = m.tuerB;
    L.p = erstes || ruhig ? 1 : 0;
  }

  setzeLack(farbe: string) { this.lackZiel.set(farbe); }

  /** Ein Bild weiter: Übergang, Auftritt, Türen, Säge, Lichter, Lack */
  bild(dt: number, t: number, w: Wagengruppen, o2: { ruhig: boolean; sichtbar: boolean }) {
    const L = this.lauf, lv = this.live, { ruhig } = o2;
    const tueren = szene("tueren"), saegen = szene("saegen");

    /* 1. Übergang zwischen Kombinationen: eine gemeinsame Kurve, damit Fugen dicht bleiben */
    if (L.p < 1) L.p = Math.min(1, L.p + dt / DAUER);
    // Entwickler-Modus: Übergang anhalten (window.__ccWechsel = 0…1), um ihn unterwegs zu fotografieren
    const halt = typeof window !== "undefined" ? window.__ccWechsel : undefined;
    if (typeof halt === "number" && L.p > halt && L.p < 1) L.p = halt;
    const e = easeInOut(L.p), eb = L.p >= 1 ? 1 : easeOutBack(L.p);
    lv.boden = mix(L.bodenVon, L.bodenNach, e); lv.oben = mix(L.obenVon, L.obenNach, eb);
    for (const k of ["laenge", "hoehe", "radstand", "laderaum"] as const) lv.zahlen[k] = mix(L.zahlenVon[k], L.zahlenNach[k], e);
    if (w.hoch) w.hoch.position.y = lv.boden;

    /* 2. Auftritt: von links ins Studio rollen, beim Bremsen nicken, Lichter glimmen auf */
    const rollX = ruhig ? 0 : (1 - easeOut((t - 0.15) / 2.1)) * 10;
    if (w.rollt) w.rollt.position.x = rollX;
    const s = t - 1.7;
    if (w.nick) w.nick.rotation.z = !ruhig && s > 0 && s < 2 ? 0.02 * Math.exp(-3.6 * s) * Math.sin(8.5 * s) : 0;
    const glimmen = ruhig ? 0 : Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.4) / 2.4))));

    /* 3. Türen: nach der Uhr oder nach Klick */
    if (t < tueren.von + 0.05) { delete this.wunsch.heck; delete this.wunsch.schiebe; }
    const auto: Record<TuerName, number> = { heck: easeInOut((t - tueren.von - 0.15) / 0.9), schiebe: Math.min(1, Math.max(0, (t - tueren.von - 0.4) / 1.1)), fahrer: 0, beifahrer: 0 };
    for (const k of ["heck", "schiebe", "fahrer", "beifahrer"] as const) {
      const soll = this.wunsch[k] ?? auto[k];
      this.tuer[k] = ruhig ? soll : this.tuer[k] + (soll - this.tuer[k]) * Math.min(1, dt * (this.wunsch[k] === undefined ? 14 : 5));
    }
    const o = this.tuer, grad = Math.PI / 180;

    /* 4. Teile setzen */
    for (const [key, x] of this.teile) {
      const a = x.von, b = x.nach, i = x.ist;
      i.x = mix(a.x, b.x, e); i.y = mix(a.y, b.y, e); i.z = mix(a.z, b.z, e); i.sx = mix(a.sx, b.sx, e); i.sy = mix(a.sy, b.sy, eb); i.sz = mix(a.sz, b.sz, eb);
      x.obj.position.set(i.x, i.y, i.z); x.obj.scale.set(i.sx, i.sy, i.sz);
      if (key.startsWith("rad")) {
        // Räder rollen mit der Strecke: beim Auftritt und wenn die Achse wandert
        const welt = rollX + i.x; x.winkel -= (welt - x.letztesX) / L.radR; x.letztesX = welt;
        x.obj.rotation.z = x.winkel;
      } else if (key === "schiebetuer") {
        // erst nach außen, dann nach hinten
        x.obj.position.z += 0.06 * Math.min(1, o.schiebe / 0.25);
        x.obj.position.x += (L.tuerB + 0.02) * easeInOut(Math.max(0, (o.schiebe - 0.25) / 0.75));
      } else if (key === "heck") {
        for (const kind of x.obj.children) {
          if (kind.name.startsWith("tuer_hinten_fahrer")) kind.rotation.y = BEWEGUNG.heck_hoch.tuer_hinten_fahrer_hoch.halb * grad * o.heck;
          if (kind.name.startsWith("tuer_hinten_beifahrer")) kind.rotation.y = BEWEGUNG.heck_hoch.tuer_hinten_beifahrer_hoch.halb * grad * o.heck;
        }
      } else if (key === "front") {
        for (const kind of x.obj.children) {
          if (kind.name === "tuer_fahrer") kind.rotation.y = BEWEGUNG.front.tuer_fahrer.offen * grad * o.fahrer;
          if (kind.name === "tuer_beifahrer") kind.rotation.y = BEWEGUNG.front.tuer_beifahrer.offen * grad * o.beifahrer;
        }
      }
    }
    if (L.p >= 1) for (const [key, x] of this.teile) if (x.weg) { this.gruppe.remove(x.obj); this.teile.delete(key); }
    lv.vorn = -(this.teile.get("front")?.ist.x ?? -lv.vorn); lv.L = this.teile.get("heck")?.ist.x ?? lv.L; lv.heck = L.heck;
    lv.achseV = this.teile.get("rad0")?.ist.x ?? lv.achseV; lv.achseH = this.teile.get("rad2")?.ist.x ?? lv.achseH;

    /* 5. Säge, Lichter, Lack */
    // erst sägen, wenn die Kamera von den Türen herübergeschwenkt ist
    const sp = (t - saegen.von - 0.75) / 1.2;
    this.u.saege.value.set(t < saegen.von ? -1 : mix(-0.05, L.L + L.heck + 0.2, easeInOut(sp)), L.saegeZ, L.saegeY, sp > 0 && sp < 1.1 ? 3.2 : 1.0);
    if (w.nick) this.u.inv.value.copy(w.nick.matrixWorld).invert();
    for (const karte of [this.glatt, this.saege]) {
      const vorn = karte.get("licht_vorn"), hinten = karte.get("licht_hinten"), farbe = karte.get("lack");
      if (vorn) vorn.emissiveIntensity = 0.25 + 2.6 * glimmen;
      if (hinten) hinten.emissiveIntensity = 0.3 + 2.2 * glimmen;
      if (farbe) { if (ruhig) farbe.color.copy(this.lackZiel); else farbe.color.lerp(this.lackZiel, Math.min(1, dt * 4)); }
    }
    this.gruppe.visible = o2.sichtbar;
  }

  private tuerVon(objekt: Object3D): TuerName | null {
    for (let p: Object3D | null = objekt; p && p !== this.gruppe; p = p.parent) {
      if (p.name.startsWith("tuer_hinten")) return "heck";
      if (p.name === "tuer_fahrer") return "fahrer";
      if (p.name === "tuer_beifahrer") return "beifahrer";
      if (p.name.startsWith("schiebetuer")) return "schiebe";
    }
    return null;
  }
  private gehoert(objekt: Object3D) { for (let p: Object3D | null = objekt; p; p = p.parent) if (p === this.gruppe) return true; return false; }
  /**
   * Welche Tür wurde getroffen? Es zählt die vorderste sichtbare Fläche des Wagens: Eine Tür hinter der Wand
   * geht nicht auf, und was weggesägt ist, lässt den Klick durch.
   */
  tuerBeiTreffer(treffer: { object: Object3D; point: Vector3 }[]): { name: TuerName; objekt: Object3D } | null {
    const u = this.u.saege.value;
    for (const t of treffer) {
      if (!this.gehoert(t.object)) continue;
      if (t.object.userData.huelle) {
        const p = PUNKT.copy(t.point).applyMatrix4(this.u.inv.value);
        if (p.x < u.x && (p.z > u.y || p.y > u.z)) continue;
      }
      const name = this.tuerVon(t.object);
      return name ? { name, objekt: t.object } : null;
    }
    return null;
  }
  /** Tür auf oder zu */
  schalte(name: TuerName) { this.wunsch[name] = this.tuer[name] > 0.5 ? 0 : 1; }

  raeume() {
    for (const e of this.teile.values()) this.gruppe.remove(e.obj);
    this.teile.clear();
    for (const m of [...this.glatt.values(), ...this.saege.values()]) m.dispose();
  }
}
