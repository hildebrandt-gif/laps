/*
  Spendenlauf: Abrechnung und Aushang als gesetzte Blätter (design/paket3/spendenlauf, „abrechnung“).
    – Spendenliste für den Veranstalter (A4): Nr., Name, Gruppe, Runden, Sponsoren, Betrag; Summe und Kästen je Gruppe.
    – Abrechnung je Person zum Mitgeben: zwei pro A4 zum Durchschneiden; bei sehr vielen Sponsoren ein eigenes A4.
      Wer keinen Sponsor hat oder nicht angetreten ist, bekommt kein Blatt (steht aber in der Spendenliste).
    – Aushang „Jetzt mitspenden“ mit dem QR-Code des Spendenlinks.
  Nur hier und in der Sponsorenliste stehen Beträge einzelner Personen.
*/
import { anzeigeName } from '../daten';
import { fmtEuro, fmtZeit, spendenstand } from '../rennlogik';
import type { SpendenPerson } from '../rennlogik';
import { t } from '../texte/de';
import { A4, BLATT_FARBE as F, kuerze, passendeGroesse, schreiber, textBreite, umbrich } from './blatt';
import type { Blatt, Schreiber } from './blatt';
import { leseDatum } from './datum';
import { gruppeVon, gruppenSummen, laufMinuten, spendeSicht } from './spendenlauf';
import type { RennenSicht } from './useRennen';
import type { Zellwert } from './xlsx';
import { laengeText } from './zahl';

const tx = t.spendenlauf.abrechnung;
/** Formatfarbe Grün, auf Papier */
const GRUEN = '#7ED3A2';
const LINKS = 56, RECHTS = A4.breite - 56, BREIT = RECHTS - LINKS;
const HALB = A4.hoehe / 2;
/** So viele Sponsoren passen auf ein halbes Blatt; darüber bekommt die Person ein ganzes A4. */
export const SPONSOREN_HALB = 5;
/** So viele Zeilen passen auf ein ganzes A4; was darüber liegt, steht zusammengefasst in der letzten Zeile. */
export const SPONSOREN_GANZ = 30;

const datumKurz = (iso: string): string => { const d = leseDatum(iso); return d ? d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : ''; };

/** Band in der Formatfarbe: links der Eventname, rechts Datum (und Ort). */
function band(w: Schreiber, oben: number, event: string, rechts: string) {
  w.flaeche(LINKS, oben, BREIT, 43, GRUEN, 8);
  const platz = BREIT - 36 - (rechts ? textBreite(rechts, 12.5, 'text', 700) + 20 : 0);
  w.text(LINKS + 18, oben + 29, kuerze(event.toUpperCase(), platz, 20, 'titel'), 20, { schrift: 'titel', gewicht: 800, sperrung: 0.01 });
  w.text(RECHTS - 18, oben + 27, rechts, 12.5, { gewicht: 700, anker: 'end', sperrung: 0.02 });
}
const kopfSpalte = (w: Schreiber, x: number, y: number, text: string, rechts = false) => w.text(x, y, text, 10.5, { gewicht: 700, farbe: F.mittel, sperrung: 0.12, gross: true, anker: rechts ? 'end' : 'start' });
const fuss = (w: Schreiber, y: number, links: string) => {
  w.text(LINKS, y, links, 12, { farbe: F.grau });
  w.text(RECHTS, y, tx.fuss, 12, { farbe: F.grau, anker: 'end' });
};

export interface Abrechnung {
  /** Seiten der Spendenliste */
  liste: Blatt[];
  /** Seiten mit den Abrechnungen je Person */
  blaetter: Blatt[];
  /** Zahl der Personen mit eigenem Abrechnungsblatt */
  personen: number;
  /** Personen ohne Sponsor (kein eigenes Blatt) */
  ohneSponsor: number;
}

/** Spendenliste und Abrechnungen eines Spendenlaufs, nach Startnummer. */
export function abrechnung(s: RennenSicht): Abrechnung {
  const stand = spendenstand(s.W.zeilen);
  const mitBlatt = stand.personen.filter(p => p.posten.length > 0 && p.status !== 'nicht-angetreten');
  const halbe = mitBlatt.filter(p => p.posten.length <= SPONSOREN_HALB);
  const ganze = mitBlatt.filter(p => p.posten.length > SPONSOREN_HALB);
  const blaetter: Blatt[] = [];
  for (let i = 0; i < halbe.length; i += 2) {
    const w = schreiber();
    personBlatt(w, s, halbe[i]!, 0, HALB);
    if (halbe[i + 1]) {
      // Schnittlinie in der Mitte
      w.linie(0, HALB, A4.breite, HALB, '#A8A195', 1, true);
      w.text(28, HALB + 4, '✂', 12, { farbe: '#A8A195' });
      personBlatt(w, s, halbe[i + 1]!, HALB, HALB);
    }
    blaetter.push(w.blatt());
  }
  for (const p of ganze) { const w = schreiber(); personBlatt(w, s, p, 0, A4.hoehe); blaetter.push(w.blatt()); }
  return { liste: spendenliste(s), blaetter, personen: mitBlatt.length, ohneSponsor: stand.personen.filter(p => p.posten.length === 0 && p.status !== 'nicht-angetreten').length };
}

/** Die Spendenliste: so viele Seiten wie nötig; Summe und Kästen je Gruppe stehen nach der letzten Zeile. */
export function spendenliste(s: RennenSicht): Blatt[] {
  const x = tx.liste;
  const regeln = s.rennen.regeln, event = s.daten.event;
  const sicht = spendeSicht(s);
  const personen = sicht.stand.personen;
  const gruppen = gruppenSummen(s, true);
  const mitGruppe = gruppen.length > 0;
  const rechtsOben = [datumKurz(event.datum), event.ort.trim()].filter(Boolean).join(' · ');
  // Spalten: Nr., Name, (Gruppe), Runden, Sponsoren, Betrag
  const xName = LINKS + 52, xGruppe = 352, xRunden = 518, xSponsoren = 634;
  const nameBreite = (mitGruppe ? xGruppe : xRunden - 70) - xName - 14;
  const zeile = personen.length > 14 ? 32 : 40;
  const UNTEN = A4.hoehe - 84; // darunter steht die Fußzeile
  const schluss = 96 + (gruppen.length ? Math.ceil(gruppen.length / 2) * 88 + 8 : 0);
  const seiten: Schreiber[] = [];
  let w!: Schreiber, y = 0;
  const neueSeite = () => {
    w = schreiber();
    seiten.push(w);
    band(w, 51, event.name, rechtsOben);
    if (seiten.length === 1) {
      w.text(LINKS - 2, 162, x.titel, 46, { schrift: 'titel', gewicht: 900, gross: true });
      w.text(LINKS, 187, kuerze(x.unter(laufMinuten(regeln), laengeText(regeln.rundenKm), sicht.ziel?.text ?? ''), BREIT, 14.5), 14.5, { farbe: F.mittel });
      y = 222;
    } else y = 132;
    kopfSpalte(w, LINKS, y, x.spalten.nr);
    kopfSpalte(w, xName, y, x.spalten.name);
    if (mitGruppe) kopfSpalte(w, xGruppe, y, x.spalten.gruppe);
    kopfSpalte(w, xRunden, y, x.spalten.runden, true);
    kopfSpalte(w, xSponsoren, y, x.spalten.sponsoren, true);
    kopfSpalte(w, RECHTS, y, x.spalten.betrag, true);
    y += 11;
    w.linie(LINKS, y, RECHTS, y, F.tinte, 1.5);
  };
  neueSeite();
  for (const p of personen) {
    if (y + zeile > UNTEN) neueSeite();
    const grund = y + zeile / 2 + 5.5;
    const fehlt = p.status === 'nicht-angetreten';
    const farbe = fehlt ? F.grau : F.tinte;
    w.text(LINKS, grund, p.teilnehmer.startnummer.padStart(2, '0'), 15, { farbe });
    w.text(xName, grund, kuerze(p.teilnehmer.name, nameBreite, 15, 'text', 700), 15, { gewicht: 700, farbe });
    if (mitGruppe) w.text(xGruppe, grund, kuerze(gruppeVon(s, p.teilnehmer.gruppen), xRunden - 70 - xGruppe, 15), 15, { farbe });
    if (fehlt) w.text(xSponsoren, grund, x.nichtAngetreten, 13.5, { farbe: F.grau, anker: 'end' });
    else {
      w.text(xRunden, grund, String(p.runden), 15, { anker: 'end' });
      w.text(xSponsoren, grund, String(p.posten.length), 15, { anker: 'end' });
    }
    w.text(RECHTS, grund, fmtEuro(p.cent), 15, { gewicht: 700, anker: 'end', farbe });
    y += zeile;
    w.linie(LINKS, y, RECHTS, y);
  }
  if (y + 16 + schluss > UNTEN) { neueSeite(); y -= 11; }
  y += 16;
  w.linie(LINKS, y, RECHTS, y, F.tinte, 2);
  w.text(LINKS, y + 52, x.summe(sicht.stand.runden, sicht.distanz, sicht.stand.sponsoren), 16, { gewicht: 700 });
  w.text(RECHTS, y + 58, sicht.betrag, 38, { schrift: 'titel', gewicht: 900, anker: 'end' });
  y += 84;
  const kasten = (BREIT - 16) / 2;
  gruppen.forEach((g, i) => {
    const links = LINKS + (i % 2) * (kasten + 16), oben = y + Math.floor(i / 2) * 88;
    w.flaeche(links, oben, kasten, 76, F.kasten, 8);
    w.text(links + 15, oben + 38, g.betrag, 26, { schrift: 'titel', gewicht: 900 });
    w.text(links + 15, oben + 59, kuerze(x.gruppe(g.name, g.runden, g.personen), kasten - 30, 13.5), 13.5, { farbe: F.mittel });
  });
  seiten.forEach((seite, i) => fuss(seite, A4.hoehe - 54, seiten.length > 1 ? `${x.fuss}  ·  ${x.weiter(i + 1, seiten.length)}` : x.fuss));
  return seiten.map(seite => seite.blatt());
}

/** „0,50 € pro Runde × 15“, „1,00 € pro Runde × 15, höchstens 10,00 €“, „Festbetrag“ */
export function vereinbart(p: SpendenPerson, i: number): string {
  const sp = p.posten[i]!.sponsor;
  return sp.art === 'fest' ? tx.blatt.fest : tx.blatt.proRunde(fmtEuro(sp.cent), p.runden, sp.hoechstCent ? fmtEuro(sp.hoechstCent) : '');
}
/** Name des Sponsors auf der Abrechnung; ohne Namen „Sponsor 1“, „Sponsor 2“. */
export const sponsorName = (p: SpendenPerson, i: number): string => p.posten[i]!.sponsor.name.trim() || tx.blatt.sponsor(i + 1);

/** Abrechnung einer Person in den Kasten ab `oben` mit der Höhe `hoehe` (halbes oder ganzes A4). */
function personBlatt(w: Schreiber, s: RennenSicht, p: SpendenPerson, oben: number, hoehe: number) {
  const b = tx.blatt;
  const regeln = s.rennen.regeln, event = s.daten.event;
  const teilnahme = s.daten.teilnahmen.find(x => x.id === p.teilnehmer.id);
  const name = teilnahme ? anzeigeName(teilnahme) : p.teilnehmer.name;
  band(w, oben + 38, event.name, datumKurz(event.datum));
  const titel = b.titel(name).toUpperCase();
  const groesse = passendeGroesse(titel, BREIT, 36, 20);
  w.text(LINKS - 1, oben + 127, kuerze(titel, BREIT, groesse, 'titel'), groesse, { schrift: 'titel', gewicht: 900 });
  w.text(LINKS, oben + 151, b.unter(p.teilnehmer.startnummer.padStart(2, '0'), gruppeVon(s, p.teilnehmer.gruppen)), 14.5, { farbe: F.mittel });
  // drei Werte: Runden, Distanz, Laufzeit
  const min = laufMinuten(regeln);
  const letzte = s.z.durchfahrten[p.teilnehmer.id]?.slice(-1)[0];
  const werte: [string, string][] = [
    [String(p.runden), b.runden(p.runden)],
    ...(regeln.rundenKm > 0 ? [[laengeText(p.runden * regeln.rundenKm), b.gelaufen] as [string, string]] : []),
    ...(min !== null ? [[b.min(min), b.laufzeit] as [string, string]] : letzte !== undefined ? [[fmtZeit(Math.round(letzte / 1000)), b.laufzeit] as [string, string]] : [])
  ];
  let x = LINKS;
  for (const [wert, unter] of werte) {
    w.text(x - 1, oben + 196, wert, 28, { schrift: 'titel', gewicht: 900 });
    w.text(x, oben + 213, unter, 13, { farbe: F.mittel });
    x += Math.max(textBreite(wert, 28, 'titel'), textBreite(unter, 13)) + 30;
  }
  // Tabelle der Sponsoren
  const platz = hoehe - 257 - 150; // zwischen Tabellenkopf und Summe
  const anzahl = Math.min(p.posten.length, SPONSOREN_GANZ);
  const mehr = p.posten.length - anzahl;
  const zeilen = anzahl + (mehr ? 1 : 0);
  const zeile = Math.max(20, Math.min(40, platz / zeilen));
  const schrift = Math.min(15, zeile * 0.5 + 2);
  const namen = p.posten.slice(0, anzahl).map((_, i) => sponsorName(p, i));
  const spalte = Math.max(110, Math.min(300, Math.max(...namen.map(n => textBreite(n, schrift, 'text', 700))) + 28));
  let y = oben + 245;
  kopfSpalte(w, LINKS, y, b.spalten.sponsor);
  kopfSpalte(w, LINKS + spalte, y, b.spalten.vereinbart);
  kopfSpalte(w, RECHTS, y, b.spalten.betrag, true);
  y += 11;
  w.linie(LINKS, y, RECHTS, y, F.tinte, 1.5);
  const betragBreite = 96;
  for (let i = 0; i < anzahl; i++) {
    const grund = y + zeile / 2 + schrift * 0.36;
    w.text(LINKS, grund, kuerze(namen[i]!, spalte - 14, schrift, 'text', 700), schrift, { gewicht: 700 });
    w.text(LINKS + spalte, grund, kuerze(vereinbart(p, i), BREIT - spalte - betragBreite, schrift), schrift);
    w.text(RECHTS, grund, fmtEuro(p.posten[i]!.cent), schrift, { gewicht: 700, anker: 'end' });
    y += zeile;
    w.linie(LINKS, y, RECHTS, y);
  }
  if (mehr) {
    const grund = y + zeile / 2 + schrift * 0.36;
    w.text(LINKS, grund, b.weitere(mehr), schrift, { farbe: F.mittel });
    w.text(RECHTS, grund, fmtEuro(p.posten.slice(anzahl).reduce((n, q) => n + q.cent, 0)), schrift, { gewicht: 700, anker: 'end' });
    y += zeile;
    w.linie(LINKS, y, RECHTS, y);
  }
  y += 16;
  w.linie(LINKS, y, RECHTS, y, F.tinte, 2);
  w.text(LINKS, y + 50, kuerze(b.summe(name), BREIT - 170, 16, 'text', 700), 16, { gewicht: 700 });
  w.text(RECHTS, y + 56, fmtEuro(p.cent), 34, { schrift: 'titel', gewicht: 900, anker: 'end' });
  fuss(w, oben + hoehe - 44, b.dank);
}

/**
 * Aushang „Jetzt mitspenden“ (A4 hoch): Eventname, QR-Code, Link in Klartext. AnyRace nimmt kein Geld an –
 * „Die Spende geht direkt an den Veranstalter.“ Ohne Spendenlink gibt es keinen Aushang.
 */
export function aushang(event: { name: string; datum: string; ort: string; spendenlink?: string }): Blatt | null {
  const link = event.spendenlink?.trim() ?? '';
  if (!link) return null;
  const q = t.spendenlauf.qr;
  const w = schreiber();
  const mitte = A4.breite / 2;
  w.flaeche(0, 0, A4.breite, 150, GRUEN);
  const name = event.name.toUpperCase();
  const groesse = passendeGroesse(name, BREIT, 54, 26);
  w.text(mitte, 78 + groesse * 0.2, kuerze(name, BREIT, groesse, 'titel'), groesse, { schrift: 'titel', gewicht: 900, anker: 'middle' });
  w.text(mitte, 124, [datumKurz(event.datum), event.ort.trim()].filter(Boolean).join(' · '), 15, { gewicht: 700, anker: 'middle', sperrung: 0.02 });
  w.text(mitte, 268, q.titel, 84, { schrift: 'titel', gewicht: 900, anker: 'middle', gross: true });
  w.text(mitte, 306, q.aushang.scannen, 19, { farbe: F.mittel, anker: 'middle' });
  const qr = 420;
  w.flaeche(mitte - qr / 2 - 14, 346, qr + 28, qr + 28, F.kasten, 18);
  w.qr(mitte - qr / 2, 360, qr, link);
  // der Link in Klartext: bis zu drei Zeilen in großer Schrift; ein sehr langer Link steht kleiner auf bis zu sechs
  // Zeilen, damit auch die längste erlaubte Adresse vollständig lesbar bleibt
  const klartext = link.replace(/^https:\/\//i, '');
  const gross = umbrich(klartext, 46, 3);
  const passt = gross.join('') === klartext;
  const zeilen = passt ? gross : umbrich(klartext, 62, 6);
  const hoehe = passt ? 28 : 22;
  zeilen.forEach((zeile, i) => w.text(mitte, 852 + i * hoehe, zeile, passt ? 19 : 14.5, { gewicht: 700, anker: 'middle' }));
  const y = 852 + zeilen.length * hoehe + 24;
  w.linie(mitte - 38, y - 22, mitte + 38, y - 22, GRUEN, 6);
  w.text(mitte, y + 14, q.direkt, 16, { farbe: F.mittel, anker: 'middle' });
  w.logo(mitte - (28 * 393.83) / 101.28 / 2, A4.hoehe - 78, 28);
  return w.blatt();
}

/**
 * Die Spendenliste als Tabelle für Excel: eine Zeile je Sponsor mit Vereinbarung und Betrag; die Summe der Person steht
 * in ihrer ersten Zeile, die Gesamtsumme am Ende. Beträge als Zahlen in Euro, damit sich damit rechnen lässt.
 */
export function spendenTabelle(s: RennenSicht): { zeilen: Zellwert[][]; kopfzeile: number } {
  const x = tx.tabelle;
  const regeln = s.rennen.regeln, event = s.daten.event;
  const sicht = spendeSicht(s);
  const euro = (cent: number): number => cent / 100;
  const km = (runden: number): Zellwert => (regeln.rundenKm > 0 ? Math.round(runden * regeln.rundenKm * 1000) / 1000 : '');
  const nummer = (startnummer: string): Zellwert => (/^[1-9]\d{0,8}$/.test(startnummer) ? Number(startnummer) : startnummer);
  const zeilen: Zellwert[][] = [
    [event.name],
    [tx.liste.unter(laufMinuten(regeln), laengeText(regeln.rundenKm), sicht.ziel?.text ?? '')],
    [[datumKurz(event.datum), event.ort.trim()].filter(Boolean).join(' · ')],
    [],
    [...x.spalten]
  ];
  for (const p of sicht.stand.personen) {
    const vorn: Zellwert[] = [nummer(p.teilnehmer.startnummer), p.teilnehmer.name, gruppeVon(s, p.teilnehmer.gruppen)];
    if (p.status === 'nicht-angetreten') { zeilen.push([...vorn, x.nichtAngetreten, '', '', '', '', '', 0, 0]); continue; }
    if (!p.posten.length) { zeilen.push([...vorn, p.runden, km(p.runden), x.ohneSponsor, '', '', '', 0, 0]); continue; }
    p.posten.forEach((posten, i) => zeilen.push([
      ...vorn, p.runden, km(p.runden), sponsorName(p, i), x.art[posten.sponsor.art], euro(posten.sponsor.cent),
      posten.sponsor.hoechstCent ? euro(posten.sponsor.hoechstCent) : '', euro(posten.cent), i === 0 ? euro(p.cent) : ''
    ]));
  }
  zeilen.push([]);
  zeilen.push([x.summe, '', '', sicht.stand.runden, km(sicht.stand.runden), sicht.stand.sponsoren, '', '', '', euro(sicht.stand.cent), euro(sicht.stand.cent)]);
  return { zeilen, kopfzeile: 4 };
}
