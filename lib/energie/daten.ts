/**
 * Energieplaner – Daten des Rechenkerns.
 * 1:1 aus Sebs Prototyp übernommen (docs/prototyp/energieplaner.html, Objekt CC).
 * Die Werte nicht ändern: `npm run energie:vergleich` prüft sie gegen den Prototyp.
 * Erweiterungen stehen ganz unten und kommen nur dazu.
 */

export type Klasse = "bus" | "mittel" | "gross";
export type Familie = "bus" | "kw";
export type ZonenTyp = "kueche" | "sitz" | "bett" | "bad" | "technik" | "garage";
/** [Typ, x0, x1, y0, y1] in Anteilen des Laderaums (x: vorne → hinten, y: Fahrer → Beifahrer) */
export type Zone = [ZonenTyp, number, number, number, number];
export interface Variante { id: string; n: string; cls: Klasse; lint: number }
export interface Fahrzeug { id: string; n: string; d: string; fam: Familie; off: number; variants: Variante[] }
export interface Dach { id: string; n: string; fam: Familie; a: number | null; v: number }
export interface Grundriss {
  id: string; n: string; d: string; ppl: string[]; zones: Zone[];
  pos: { tech: number; kueche: number; kuehl: number; sitz: number; bett: number };
}
export interface Reise { id: string; n: string; d: string; yield: number; days: number; heatH: number; season: string; fuer: string; im: string }
export interface Geraet {
  id: string; n: string; w?: number; h?: number; ac?: number; pos?: string; start?: number; startA?: number;
  drop?: number; peak?: number; def?: number; perP?: number; dog?: number;
}
export interface Stufe { id: "g" | "m" | "p"; n: string; b: string; d: string; tip?: number }

export const CONFIG = {kabelrechnerUrl:'https://camp-camper.de/kabelquerschnitt-rechner/',instagramUrl:'https://www.instagram.com/campundcamper/'};
export const RHO = 0.0178;
export const SIZES = [0.75,1,1.5,2.5,4,6,10,16,25,35,50,70,95,120,150];
export const SOLS = [2.5,4,6,10,16,25,35];
export const FUSES = [3,5,7.5,10,15,20,25,30,40,50,60,70,80,100,125,150,175,200,225,250,300,350,400,500];
export const AMP: Record<number, number> = {0.75:15,1:19,1.5:24,2.5:32,4:42,6:54,10:73,16:98,25:129,35:158,50:198,70:245,95:292,120:344,150:391};
export const SAMP: Record<number, number> = {2.5:41,4:55,6:70,10:98,16:132,25:176,35:218};

/* ---------- Fahrzeuge ---------- */
export const VEHICLES: Fahrzeug[] = [
 {id:'vwbus',n:'VW Bus',d:'T5, T6, T7',fam:'bus',off:1.8,variants:[{id:'kr',n:'Kurzer Radstand',cls:'bus',lint:2.3},{id:'lr',n:'Langer Radstand',cls:'bus',lint:2.7}]},
 {id:'klein',n:'Kleiner Kastenwagen',d:'Vito, Trafic, Transit Custom',fam:'bus',off:1.8,variants:[{id:'kr',n:'Kurz',cls:'bus',lint:2.3},{id:'lr',n:'Lang',cls:'bus',lint:2.7}]},
 {id:'sprinter',n:'Sprinter / Crafter',d:'Mercedes, VW, MAN TGE',fam:'kw',off:0.8,variants:[{id:'l2',n:'L2 (ca. 5,9 m)',cls:'mittel',lint:3.3},{id:'l3',n:'L3 (ca. 6,9 m)',cls:'gross',lint:4.3},{id:'l4',n:'L4 (ca. 7,4 m)',cls:'gross',lint:4.7}]},
 {id:'ducato',n:'Ducato / Jumper / Boxer',d:'Fiat, Citroën, Peugeot',fam:'kw',off:2.0,variants:[{id:'l2',n:'L2 (ca. 5,4 m)',cls:'mittel',lint:3.1},{id:'l3',n:'L3 (ca. 6,0 m)',cls:'mittel',lint:3.7},{id:'l4',n:'L4 (ca. 6,4 m)',cls:'gross',lint:4.1}]},
 {id:'transit',n:'Ford Transit',d:'Kastenwagen',fam:'kw',off:1.8,variants:[{id:'l2',n:'L2',cls:'mittel',lint:3.0},{id:'l3',n:'L3',cls:'gross',lint:3.7},{id:'l4',n:'L4',cls:'gross',lint:4.2}]},
 {id:'anderes',n:'Anderes Fahrzeug',d:'nach Größe',fam:'kw',off:1.5,variants:[{id:'s',n:'Klein (Bus-Größe)',cls:'bus',lint:2.5},{id:'m',n:'Mittel (bis 6 m)',cls:'mittel',lint:3.2},{id:'g',n:'Groß (über 6 m)',cls:'gross',lint:4.2}]}
];
export const ROOFS: Dach[] = [
 {id:'normal',n:'Normaldach',fam:'bus',a:1,v:1},{id:'hoch',n:'Hochdach',fam:'bus',a:1.05,v:1.1},{id:'aufstell',n:'Aufstelldach',fam:'bus',a:null,v:1},
 {id:'h1',n:'Flachdach (H1)',fam:'kw',a:1,v:.9},{id:'h2',n:'Mittelhoch (H2)',fam:'kw',a:1,v:1},
 {id:'h3',n:'Hochdach (H3)',fam:'kw',a:1.05,v:1.1},{id:'super',n:'Superhochdach',fam:'kw',a:1.05,v:1.2}];
export const ROOFUSE = [{id:'frei',n:'Weitgehend frei',f:1},{id:'teil',n:'1–2 Dachfenster oder Lüfter',f:.75},{id:'voll',n:'Stark belegt / Dachträger',f:.5}];
export const YEARS = [{id:'alt',n:'Vor ca. 2015'},{id:'neu',n:'Ab ca. 2015 (Euro 6)'},{id:'unb',n:'Weiß ich nicht'}];
export const ROOFAREA: Record<Klasse, number> = {bus:2.2,mittel:3.4,gross:4.4};

/* ---------- Mitreisende & Grundrisse ---------- */
export const PEOPLE = [{id:'solo',n:'Solo',p:1},{id:'paar',n:'Zu zweit',p:2},{id:'familie',n:'Familie',p:4}];
/* zones: [Typ, x0,x1,y0,y1] in Anteilen des Aufbaus (x: vorne→hinten, y: Fahrer→Beifahrer)
   pos: Lage entlang der Länge (0 vorne, 1 hinten) für Technik, Küche, Kühlschrank, Sitzbereich, Bett */
export const LAYOUTS: Record<Klasse, Grundriss[]> = {
 bus:[
  {id:'b1',n:'Klappbank-Klassiker',d:'Küchenzeile links, Sitzbank wird zum Bett',ppl:['solo','paar','familie'],
   zones:[['kueche',.04,.48,0,.34],['sitz',.48,1,.38,1],['bett',.48,1,0,.36],['technik',.6,.82,.72,1]],pos:{tech:.7,kueche:.25,kuehl:.42,sitz:.6,bett:.75}},
  {id:'b2',n:'Solo-Längsbett',d:'Festes Bett längs, Küche gegenüber',ppl:['solo'],
   zones:[['kueche',.04,.52,0,.34],['bett',.4,1,.46,1],['technik',.76,1,0,.38]],pos:{tech:.88,kueche:.28,kuehl:.5,sitz:.2,bett:.7}},
  {id:'b3',n:'Heckküche mit Bettplatte',d:'Bettplattform mittig, Küche im Heck',ppl:['solo','paar'],
   zones:[['sitz',.02,.28,.4,1],['bett',.28,.8,0,1],['technik',.38,.6,.62,1],['kueche',.8,1,0,1]],pos:{tech:.5,kueche:.9,kuehl:.9,sitz:.15,bett:.55}},
  {id:'b4',n:'Bett vorne, Küche im Heck',d:'Bett direkt hinter den Sitzen, Küche hinten',ppl:['solo','paar'],
   zones:[['bett',.03,.44,0,1],['technik',.5,.72,.62,1],['kueche',.5,1,0,.36]],pos:{tech:.61,kueche:.75,kuehl:.85,sitz:.25,bett:.22}}
 ],
 mittel:[
  {id:'m1',n:'Querbett mit Garage',d:'Bett quer im Heck, Technik in der Garage',ppl:['solo','paar'],
   zones:[['kueche',.08,.46,0,.34],['sitz',.06,.34,.6,1],['bad',.48,.7,.62,1],['bett',.72,1,0,1],['technik',.74,1,0,.38]],pos:{tech:.87,kueche:.27,kuehl:.44,sitz:.2,bett:.86}},
  {id:'m2',n:'Längsbett mit Bad',d:'Großes Längsbett, Technik darunter',ppl:['solo','paar'],
   zones:[['kueche',.08,.5,0,.34],['bad',.52,.72,0,.4],['sitz',.06,.3,.6,1],['bett',.52,1,.44,1],['technik',.8,1,.48,1]],pos:{tech:.9,kueche:.29,kuehl:.47,sitz:.18,bett:.76}},
  {id:'m3',n:'Biker / Durchlade',d:'Hubbett hinten, unten Platz fürs Motorrad',ppl:['solo','paar'],
   zones:[['sitz',.04,.32,.58,1],['technik',.06,.3,.68,1],['kueche',.1,.5,0,.34],['garage',.56,1,0,1],['bett',.56,1,.08,.92]],pos:{tech:.18,kueche:.3,kuehl:.46,sitz:.18,bett:.78}},
  {id:'m4',n:'Familie mit Dinette',d:'Sitzgruppe für 4, Querbett plus Dachbett',ppl:['familie'],
   zones:[['sitz',.04,.38,0,1],['technik',.08,.3,.7,1],['kueche',.4,.7,0,.34],['bett',.72,1,0,1]],pos:{tech:.19,kueche:.55,kuehl:.68,sitz:.2,bett:.86}},
  {id:'m5',n:'Bett vorne, Garage hinten',d:'Bett hinter dem Fahrerhaus, hinten Platz für Fahrräder und Technik',ppl:['solo','paar'],
   zones:[['bett',.03,.4,0,1],['kueche',.43,.7,0,.34],['bad',.43,.62,.62,1],['technik',.64,.82,.62,1],['garage',.84,1,0,1]],pos:{tech:.72,kueche:.56,kuehl:.64,sitz:.25,bett:.21}},
  {id:'m6',n:'Familie: Bett vorne, Dinette hinten',d:'Elternbett vorne, Sitzgruppe und Küche dahinter',ppl:['familie'],
   zones:[['bett',.03,.34,0,1],['sitz',.37,.64,0,1],['kueche',.67,.95,0,.34],['technik',.7,.92,.66,1]],pos:{tech:.81,kueche:.81,kuehl:.9,sitz:.5,bett:.18}}
 ],
 gross:[
  {id:'g1',n:'Querbett mit großer Garage',d:'Viel Stauraum, Technik in der Garage',ppl:['solo','paar'],
   zones:[['sitz',.04,.3,.58,1],['kueche',.06,.44,0,.34],['bad',.46,.68,.6,1],['bett',.72,1,0,1],['technik',.74,1,0,.36]],pos:{tech:.87,kueche:.25,kuehl:.42,sitz:.17,bett:.86}},
  {id:'g2',n:'Einzelbetten längs',d:'Zwei Längsbetten, Technik darunter',ppl:['paar'],
   zones:[['sitz',.04,.3,.58,1],['kueche',.06,.42,0,.34],['bad',.44,.6,0,.4],['bett',.62,1,0,.44],['bett',.62,1,.56,1],['technik',.84,1,.56,1]],pos:{tech:.92,kueche:.24,kuehl:.4,sitz:.17,bett:.81}},
  {id:'g3',n:'Familie mit Dinette und Bad',d:'Sitzgruppe, Bad, Querbett',ppl:['familie'],
   zones:[['sitz',.04,.34,0,1],['technik',.06,.28,.7,1],['kueche',.36,.62,0,.34],['bad',.36,.58,.62,1],['bett',.7,1,0,1]],pos:{tech:.17,kueche:.49,kuehl:.6,sitz:.19,bett:.85}},
  {id:'g4',n:'Biker / Durchlade',d:'Hubbett hinten, große Garage',ppl:['solo','paar'],
   zones:[['sitz',.04,.3,.58,1],['technik',.06,.28,.68,1],['kueche',.08,.46,0,.34],['bad',.32,.5,.62,1],['garage',.54,1,0,1],['bett',.54,1,.08,.92]],pos:{tech:.17,kueche:.27,kuehl:.44,sitz:.17,bett:.77}},
  {id:'g5',n:'Bett vorne, große Heckgarage',d:'Bett hinter dem Fahrerhaus, Bad und Küche mittig, hinten Garage',ppl:['solo','paar'],
   zones:[['bett',.03,.34,0,1],['kueche',.37,.62,0,.34],['bad',.37,.58,.62,1],['technik',.62,.79,.62,1],['garage',.81,1,0,1]],pos:{tech:.69,kueche:.5,kuehl:.58,sitz:.2,bett:.18}},
  {id:'g6',n:'Familie: Bett vorne, Dinette und Bad',d:'Elternbett vorne, Sitzgruppe, Küche und Bad dahinter',ppl:['familie'],
   zones:[['bett',.03,.28,0,1],['sitz',.31,.56,0,1],['kueche',.59,.82,0,.34],['bad',.59,.78,.62,1],['technik',.83,.98,.62,1]],pos:{tech:.9,kueche:.7,kuehl:.78,sitz:.43,bett:.15}}
 ]
};

/* ---------- Reisetyp ---------- */
export const TRIPS: Reise[] = [
 {id:'wochenende',n:'Wochenendtrips',d:'Frühling bis Herbst',yield:3.0,days:2,heatH:2,season:'Sommerhalbjahr',fuer:'für das Sommerhalbjahr',im:'im Sommerhalbjahr'},
 {id:'urlaub',n:'Urlaub im Sommer',d:'1–3 Wochen am Stück',yield:3.5,days:3,heatH:2,season:'Sommer',fuer:'für den Sommer',im:'im Sommer'},
 {id:'langzeit',n:'Langzeitreise',d:'Monate unterwegs, auch Übergangszeit',yield:1.5,days:3,heatH:6,season:'Übergangszeit',fuer:'für die Übergangszeit',im:'in der Übergangszeit'},
 {id:'winter',n:'Wintercamping',d:'Ski, Kälte, kurze Tage',yield:0.4,days:2,heatH:12,season:'Winter',fuer:'für den Winter',im:'im Winter'}
];

/* ---------- Geräte ---------- */
/* ac: läuft über Wechselrichter; pos: Grundriss-Position; start: Anlauffaktor; drop: Spannungsfall % */
export const HEAT: Geraet[] = [{id:'diesel',n:'Dieselheizung',w:20,ac:0,pos:'sitz',startA:10,drop:2},{id:'gas',n:'Gasheizung',w:12,ac:0,pos:'bett',drop:2},{id:'elektro',n:'Elektrisch',w:1000,ac:1},{id:'keine',n:'Keine Heizung',w:0}];
export const COOK: Geraet[] = [{id:'gas',n:'Gaskocher',w:0},{id:'induktion',n:'Induktion',ac:1,peak:2000},{id:'dieselkocher',n:'Dieselkocher',w:25,h:1.5,ac:0,pos:'kueche',drop:3},{id:'kein',n:'Kalte Küche / extern',w:0}];
export const WATER: Geraet[] = [{id:'kein',n:'Kein Warmwasser',w:0},{id:'gas',n:'Über Gasheizung',w:0},{id:'boiler',n:'Elektro-Boiler',ac:1,peak:1000},{id:'diesel',n:'Diesel-Warmwasser',w:25,h:2,ac:0,pos:'bett',drop:2}];
export const DEVICES: Geraet[] = [
 {id:'kuehl',n:'Kompressor-Kühlschrank',w:45,h:9,ac:0,pos:'kuehl',start:3,drop:2,def:1},
 {id:'licht',n:'LED-Beleuchtung',w:20,h:4,ac:0,pos:'mitte',drop:5,def:1},
 {id:'pumpe',n:'Wasserpumpe',w:60,h:.3,ac:0,pos:'kueche',start:2,drop:3,def:1},
 {id:'usb',n:'Handys & USB',w:8,h:3,ac:0,pos:'sitz',drop:3,perP:1,def:1},
 {id:'luefter',n:'Dachlüfter',w:25,h:6,ac:0,pos:'mitte',drop:3,dog:1},
 {id:'laptop',n:'Laptop',w:60,h:4,ac:1},
 {id:'starlink',n:'Starlink Mini',w:30,h:6,ac:0,pos:'mitte',drop:3},
 {id:'tv',n:'Monitor / TV',w:40,h:2,ac:0,pos:'sitz',drop:3},
 {id:'kaffee',n:'Kaffeemaschine',w:1200,h:.15,ac:1},
 {id:'kocher',n:'Wasserkocher',w:1800,h:.1,ac:1},
 {id:'ebike',n:'E-Bike laden',w:150,h:3,ac:1},
 {id:'foehn',n:'Föhn',w:1000,h:.1,ac:1}
];

export const BUNDLE = [1,1,.8,.7,.65,.6,.57,.52,.48,.45,.43];

/* ---------- Komponenten & Platzhalter-Produkte ---------- */
export const TIERS: Stufe[] = [
 {id:'g',n:'Günstig',b:'z. B. Renogy',d:'Solide Technik zum kleinen Preis. Weniger Zusatzfunktionen und einfachere Überwachung.'},
 {id:'m',n:'Preis-Leistung',b:'z. B. ECTIVE',d:'Gutes Verhältnis aus Preis und Leistung, für die meisten Ausbauten die passende Wahl.',tip:1},
 {id:'p',n:'Premium-Qualität',b:'z. B. Victron',d:'Hochwertige Marken mit App-Überwachung, guter Erweiterbarkeit und langer Garantie.'}];
export const SAFE = ['fuse','switch','dist','kabel','klein','wfilter','wpipe'];
export const WBASE = 8;
export const SHOWER: Record<string, number> = {keine:0,normal:15,loop:5};
export const TNAME: Record<string, string> = {wboiler:'Warmwasser-Boiler',wpump:'Wasserpumpe',wtank:'Frischwassertank',wgrau:'Grauwassertank',inv:'Wechselrichter',mppt:'Laderegler',boost:'Ladebooster',conv:'Wandler 24 → 12 V',lader:'Landstrom-Ladegerät',shunt:'Batteriemonitor',sol:'Solarmodule',bat:'Batterie'};
export const TORDER = ['inv','wboiler','mppt','boost','wpump','conv','lader','shunt','sol','wtank','wgrau','bat'];
export const LATER = [['extmod','extsock','extmppt','extcable'],['lader'],['shunt'],['wboiler'],['wfrost']];
export const LNAME: Record<string, string> = {wboiler:'Warmwasser-Boiler',wfrost:'Tankheizung oder Dämmung',extmod:'Externe Solarmodule samt Zubehör',lader:'Landstrom-Ladegerät',shunt:'Batteriemonitor'};

/* ---------- Erweiterungen (nicht im Prototyp) ---------- */
/* Iveco Daily: steht in der Garage der Website, fehlte im Prototyp. Kommt hinten an die Liste, die Fahrzeuge des
   Prototyps bleiben unverändert. `lint` aus den Laderaumlängen des Herstellers (3,13 / 3,54 / 4,68 m), `off` geschätzt. */
VEHICLES.push({id:'daily',n:'Iveco Daily',d:'Kastenwagen',fam:'kw',off:1.5,variants:[{id:'l2',n:'L2 (ca. 5,7 m)',cls:'mittel',lint:3.1},{id:'l3',n:'L3 (ca. 6,2 m)',cls:'mittel',lint:3.5},{id:'l4',n:'L4 (ca. 7,3 m)',cls:'gross',lint:4.7}]});
/* Mercedes Sprinter (W907): eigener Eintrag statt Crafter-Stellvertreter. Variante = Länge + Bodengruppe
   (Frontantrieb hat einen tieferen, 2 cm längeren Laderaumboden; Allrad rechnet wie Heckantrieb).
   `lint` ist `masse.L` aus public/modelle/sprinter/aufbau.json – das Vergleichsskript prüft die Gleichheit.
   Größenklasse nach Laderaumlänge: unter 3,9 m „mittel“, ab 3,9 m „gross“. `off` wie beim bisherigen Sprinter-Eintrag. */
VEHICLES.push({id:'mb-sprinter',n:'Mercedes Sprinter',d:'Kastenwagen (W907)',fam:'kw',off:0.8,variants:[
 {id:'kompakt-front',n:'Kompakt, Frontantrieb',cls:'mittel',lint:2.732},{id:'kompakt-heck',n:'Kompakt',cls:'mittel',lint:2.71},
 {id:'standard-front',n:'Standard, Frontantrieb',cls:'mittel',lint:3.397},{id:'standard-heck',n:'Standard',cls:'mittel',lint:3.375},
 {id:'lang-heck',n:'Lang',cls:'gross',lint:4.41},{id:'extralang-heck',n:'Extralang',cls:'gross',lint:4.81}]});
