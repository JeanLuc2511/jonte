/**
 * Energieplaner – Texte und Listen der Oberfläche, aus Sebs Prototyp übernommen.
 */
import type { PlanerZustand } from "./kern";

export const STEPS = ['Fahrzeug','Aufbau','Platzierung','Reise','Bestand','Geräte','Ergebnis'] as const;
export const PRESETS: { id: string; n: string; d: string; v: Partial<PlanerZustand> }[] = [
 {id:'we',n:'Wochenend-Camper',d:'Zu zweit, Wochenenden, Gaskocher, wenig Technik',v:{people:'paar',dog:false,trip:'wochenende',days:2,drive:'ja',heat:'diesel',cook:'gas',water:'kein',devices:{kuehl:1,licht:1,pumpe:1,usb:1}}},
 {id:'dn',n:'Digitalnomade',d:'Solo, lange unterwegs, Laptop und Internet',v:{people:'solo',dog:false,trip:'langzeit',days:3,drive:'ja',heat:'diesel',cook:'gas',water:'gas',devices:{kuehl:1,licht:1,pumpe:1,usb:1,laptop:1,starlink:1,luefter:1}}},
 {id:'fa',n:'Familie, lange unterwegs',d:'Zu viert, Sommerurlaub, Fernseher und Laptop',v:{people:'familie',dog:false,trip:'urlaub',days:3,drive:'ja',heat:'diesel',cook:'gas',water:'diesel',devices:{kuehl:1,licht:1,pumpe:1,usb:1,laptop:1,tv:1,luefter:1}}}
];
export const WHY: Record<string, [string, string]> = {
 wtank:['Hier lagert dein Trinkwasser. Die Größe bestimmt, wie lange du ohne Nachfüllen stehen kannst. Der Tank muss lebensmittelecht sein.','Einfüllstutzen, Entlüftung, Wasserstandsanzeige'],
 wgrau:['Sammelt Spül- und Duschwasser, bis du es an geeigneter Stelle ablässt. Plane ihn ungefähr so groß wie den Frischwassertank.','Ablassventil, Abwasserschlauch'],
 wpump:['Setzt das Wasser unter Druck, damit es aus Hahn und Dusche kommt. Sie läuft nur beim Zapfen und braucht wenig Strom.','Druckschalter, Absperrhahn'],
 wfilter:['Filtert Geschmack und Schwebstoffe aus dem Tankwasser. Wichtig, wenn du das Wasser trinken willst.','Filtergehäuse, Ersatzkartusche'],
 wboiler:['Macht Warmwasser für Spüle und Dusche. Der elektrische Boiler zieht viel Strom, der Diesel-Warmwasserbereiter sehr wenig.','Anschlussleitungen, Sicherheitsventil'],
 wpipe:['Verbindet Tank, Pumpe, Boiler und Hähne. Schläuche für Trinkwasser müssen lebensmittelecht sein.','Schellen, Verbinder, Absperrhähne'],
 wfrost:['Schützt Tank und Leitungen vor dem Einfrieren. Unterflur und im Winter besonders wichtig.','Heizmatte oder Dämmmatte, Thermostat'],
 wklein:['Die vielen kleinen Teile, ohne die kein Wassersystem dicht wird.','Dichtband, Schellen, Ventile'],
 bat:['Der Stromspeicher deines Vans. LiFePO4 (Lithium) ist leicht, hält viele Ladezyklen und lässt sich fast komplett nutzen. Seine Größe bestimmt, wie lange du ohne Strom von außen stehen kannst.','Laderegler, Hauptsicherung, Batteriemonitor'],
 sol:['Die Module auf dem Dach laden die Batterie tagsüber. Ihre Leistung (Wp) entscheidet, wie viel Strom du an einem sonnigen Tag gewinnst.','Solar-Laderegler, Solarkabel'],
 mppt:['Der Laderegler holt das Maximum aus den Solarmodulen und lädt die Batterie schonend. Ohne ihn geht es nicht.','Solarmodule, Batterie'],
 boost:['Lädt die Bordbatterie während der Fahrt über die Lichtmaschine. Moderne Fahrzeuge brauchen dafür einen Booster, der mit ihrer geregelten Lichtmaschine klarkommt.','Starterbatterie-Anschluss, Sicherungen'],
 inv:['Macht aus Batteriestrom normalen Haushaltsstrom (230 V) für Laptop, Kaffeemaschine oder Induktion. Seine Leistung bestimmt, welche Geräte laufen.','dicke Batteriekabel, Hauptsicherung'],
 conv:['Wandelt 24 V auf 12 V um, damit Licht, Kühlschrank und Pumpe wie gewohnt laufen.','Sicherungsverteiler'],
 lader:['Lädt die Batterie am Campingplatz oder in der Halle über Landstrom wieder voll. Praktisch nach mehreren Regentagen.','Landstrom-Einspeisung, Sicherung'],
 shunt:['Der Batteriemonitor zeigt dir genau, wie voll die Batterie ist, was du gerade verbrauchst und wie lange der Strom noch reicht.','Batterie'],
 fuse:['Schützt die Leitung direkt an der Batterie bei Kurzschluss. Lithium liefert sehr hohe Ströme, deshalb braucht es eine dafür gebaute Sicherung.','Hauptschalter, Batterie'],
 switch:['Trennt die ganze Anlage mit einem Griff. Wichtig bei Wartung, im Notfall und bei längerem Stehen.','Hauptsicherung'],
 dist:['Verteilt den Strom auf die einzelnen Stromkreise, jeder mit eigener Sicherung. So legt ein Defekt nicht alles lahm.','Kabel, Sicherungen'],
 kabel:['Kabel in passenden Querschnitten für jede Strecke. Zu dünne Kabel werden heiß und bremsen Geräte.','Kabelschuhe, Sicherungen'],
 extmod:['Mobile Solarmodule, die du dort aufstellst, wo die Sonne ist, zum Beispiel 20 Meter vom Van entfernt, während der Van im Schatten steht. Faltbar sind sie einfach zu verstauen.','Außen-Solarsteckdose, Verlängerungskabel, 2. Laderegler'],
 extsock:['Wetterfeste Steckdose außen am Van, an die du das Kabel der externen Module ansteckst. Von dort geht es fest verlegt zum zweiten Laderegler.','Verlängerungskabel, 2. Laderegler'],
 extmppt:['Ein eigener Laderegler für die externen Module. So passt deren Spannung zu deinem System, und die Dachmodule laufen unabhängig weiter.','Externe Module, Batterie'],
 extcable:['Das Kabel vom Modul zur Außensteckdose. Bei 20 bis 30 Metern muss es dick genug sein, sonst geht unterwegs zu viel Leistung verloren.','Externe Module, Außensteckdose'],
 klein:['Kabelschuhe, Schrumpfschlauch und Co. Ohne sie gelingt kein sauberer, sicherer Anschluss.','Kabelpaket']
};
export const SHOWERS = [{id:'keine',n:'Keine Dusche',d:'nur Kochen, Abwaschen, Zähneputzen'},{id:'normal',n:'Normale Dusche',d:'kurze Dusche mit der Pumpe'},{id:'loop',n:'Endlosdusche (fluviLOOP)',d:'Kreislaufdusche, 5 Liter pro Dusche'}];
export const POWER: { id: string; n: string; wh: number; acW: number; solarW: number | null; carW: number | null; kg: number | null; price: number; acc?: { n: string; carW: number } }[] = [
 {id:'anker',n:'Anker SOLIX C1000 Gen 2',wh:1024,acW:2000,solarW:600,carW:null,kg:11.3,price:999},
 {id:'ecoflow',n:'EcoFlow DELTA 3 Plus',wh:1024,acW:1800,solarW:1000,carW:100,kg:null,price:999},
 {id:'jackery',n:'Jackery Explorer 1000 v2',wh:1070,acW:1500,solarW:null,carW:100,kg:10.8,price:999},
 {id:'bluetti',n:'Bluetti Elite 200 V2',wh:2074,acW:2600,solarW:1000,carW:null,kg:24.4,price:1099,acc:{n:'Bluetti Charger 1',carW:560}}
];
export const PL: Record<string, { n: string; s: string; c: string; d: string }> = {heizung:{n:'Heizung',s:'H',c:'#c0392b',d:'Diesel-, Gas- oder Elektroheizung'},kuehl:{n:'Kühlschrank',s:'K',c:'#1d9a8a',d:'Kompressor-Kühlschrank'},strom:{n:'Elektrik-Technik',s:'E',c:'#7934c7',d:'Batterie, Verteiler, Wechselrichter'},frisch:{n:'Frischwassertank',s:'F',c:'#2f7fc1',d:'Trinkwasser, Pumpe'},grau:{n:'Grauwassertank',s:'G',c:'#6f6f6f',d:'Abwasser'},boiler:{n:'Warmwasser / Boiler',s:'B',c:'#e07b2d',d:'Boiler oder Diesel-Warmwasser'}};
export const PH = [{id:'unter',n:'Unterflur',lv:0},{id:'unten',n:'Innen unten',lv:1},{id:'oben',n:'Innen oben',lv:2}];
export const ICONS: Record<string, string> = {
 wtank:'<path d="M8 8h16v18H8z"/><path d="M8 14h16M13 4h6v4h-6z"/>',
 wgrau:'<path d="M8 8h16v18H8z"/><path d="M12 18l4 4 4-4M16 12v10"/>',
 wpump:'<circle cx="14" cy="16" r="8"/><path d="M22 16h6M14 11v10M10 16h8"/>',
 wfilter:'<rect x="10" y="4" width="12" height="24" rx="4"/><path d="M10 12h12M10 20h12"/>',
 wboiler:'<rect x="8" y="4" width="16" height="24" rx="5"/><path d="M13 20c0-3 3-4 3-8 2 2 3 4 3 6a3 3 0 01-6 2z"/>',
 wpipe:'<path d="M4 10h8v12h8V10h8"/>',
 wfrost:'<path d="M16 4v24M6 10l20 12M26 10L6 22"/>',
 wklein:'<path d="M8 24l8-16 8 16zM12 18h8"/>',
 bat:'<rect x="4" y="8" width="22" height="16" rx="2"/><path d="M9 5v3M21 5v3M9 16h4M19 14v4M17 16h4"/>',
 sol:'<path d="M4 22l3-14h18l3 14z"/><path d="M5.5 15h21M12 8l-1 14M20 8l1 14"/>',
 mppt:'<rect x="6" y="5" width="20" height="22" rx="3"/><path d="M11 12h10M11 17h6"/><circle cx="21" cy="21" r="2"/>',
 boost:'<path d="M17 4L8 18h7l-2 10 10-15h-7z"/>',
 inv:'<rect x="4" y="7" width="24" height="18" rx="3"/><path d="M9 16c2-4 4-4 6 0s4 4 6 0"/>',
 conv:'<rect x="5" y="8" width="22" height="16" rx="3"/><path d="M10 14h5l-2-2M22 18h-5l2 2"/>',
 shunt:'<circle cx="16" cy="17" r="10"/><path d="M16 17l5-5M10 21h12"/>',
 fuse:'<rect x="9" y="4" width="14" height="24" rx="3"/><path d="M16 4v24M12 12h8M12 20h8"/>',
 switch:'<circle cx="16" cy="16" r="11"/><path d="M16 9v8"/>',
 dist:'<rect x="4" y="9" width="24" height="14" rx="2"/><path d="M9 9v14M14 9v14M19 9v14M24 9v14"/>',
 kabel:'<path d="M5 22c6 0 6-12 12-12s6 12 12 12"/><circle cx="5" cy="22" r="2"/><circle cx="29" cy="22" r="2"/>',
 extmod:'<path d="M3 22l4-12h8l-3 12zM15 22l3-12h8l3 12z"/><circle cx="16" cy="5" r="2"/>',
 extsock:'<rect x="7" y="6" width="18" height="20" rx="4"/><circle cx="12.5" cy="14" r="1.6"/><circle cx="19.5" cy="14" r="1.6"/><path d="M12 20h8"/>',
 extmppt:'<rect x="6" y="5" width="20" height="22" rx="3"/><path d="M11 12h10M11 17h6"/><circle cx="21" cy="21" r="2"/>',
 extcable:'<path d="M4 10h6a4 4 0 010 8H8a4 4 0 000 8h20"/><circle cx="4" cy="10" r="2"/>',
 klein:'<path d="M8 24l8-16 8 16zM12 18h8"/>'
};
