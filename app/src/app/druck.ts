/*
  Was auf Startnummern und Urkunden steht – aus dem Event und derselben Wertung berechnet wie Leaderboard und
  Siegerehrung (Plätze einschließlich Gleichständen und der Gleichstands-Auswahl des Events). Reine Funktionen,
  mit Tests abgesichert. Die Vorlagen (ansichten/druck) setzen diese Angaben nur noch.
*/
import { anzeigeName, istOhneNamen } from '../daten';
import type { EventDaten, Teilnahme, UrkundenPlaetze } from '../daten';
import { glatt, fmtLimit, fmtPace, limitFuer, mitAusscheiden, praezision, rundenSoll, scanCodeFuer, startartVon, teilwertung, welleDer, wertungsart } from '../rennlogik';
import type { FormatId } from '../rennlogik';
import { t } from '../texte/de';
import { leseDatum } from './datum';
import { alsLetzteImRennen, kurz, kurzFuer, teilWertungen } from './ergebnis';
import { abweichungText, schnellsteZeit } from './schaetzlauf';
import { gruppeVon, gruppenSummen, laufMinuten, spendeSicht } from './spendenlauf';
import type { WertungsEintrag } from './ergebnis';
import type { RennenSicht } from './useRennen';
import { streckeText } from './uebersicht';
import { laengeText } from './zahl';

const tx = t.druck;

/* ---------- Startnummern ---------- */

/** In der Beta zwei Formate (design/AENDERUNGEN.md, „Rückmeldungen nach Teilpaket 2.5“); A6 mit 4 × 4 cm kommt später. */
export type BlattFormat = 'a5' | 'a4';

/**
 * Maße der Startnummer in Millimetern (quer), wie viele auf ein A4-Blatt passen und die feste Größe des QR-Codes
 * (Kantenlänge des Codes selbst, ohne den hellen Rand). Gedruckt wird immer auf A4 hoch: Zwei A5-Startnummern
 * stehen untereinander, die A4-Startnummer wird um 90° gedreht.
 */
export const BLATT: Record<BlattFormat, { breite: number; hoehe: number; proSeite: number; qrCm: number; gedreht: boolean }> = {
  a5: { breite: 210, hoehe: 148.5, proSeite: 2, qrCm: 5, gedreht: false },
  a4: { breite: 297, hoehe: 210, proSeite: 1, qrCm: 6, gedreht: true }
};
/** Papier für jeden Ausdruck: A4 hoch. */
export const PAPIER = { breite: 210, hoehe: 297 } as const;

export const blattAnzahl = (anzahl: number, format: BlattFormat): number => Math.ceil(anzahl / BLATT[format].proSeite);

export interface StartnummerDaten { id: string; nummer: string; name: string; code: string | null }
export interface StartnummernKopf { event: string; datum: string; fuss: string; format: FormatId }

/** „04.12.2026“ */
function datumKurz(iso: string): string {
  const d = leseDatum(iso);
  return d ? [String(d.getDate()).padStart(2, '0'), String(d.getMonth() + 1).padStart(2, '0'), d.getFullYear()].join('.') : '';
}

/**
 * Weißer Rand um den QR-Code in Modulen. Drumherum bleibt das helle Papier frei, zusammen mindestens vier Module
 * Ruhezone (im Browser-Test „Startnummern drucken“ für beide Formate nachgemessen).
 */
export const QR_RAND = 2;
/** Mitte des QR-Codes in der Höhe: senkrecht mittig zur großen Nummer (Entwurf: 145 px + halbe Höhe). */
export const QR_MITTE = 242;

/** Große Nummer der Startnummer: Schriftgröße bei ein und zwei Stellen; ihr Feld ist immer so hoch (Zeilenhöhe 0,84). */
export const SN_ZAHL = 300;
export const SN_ZAHL_HOEHE = SN_ZAHL * 0.84;
/** Breite einer Ziffer der großen Nummer je Schriftgröße: Barlow Condensed 900 mit gleich breiten Ziffern (0,54), Laufweite −0,01. */
export const SN_ZIFFER = 0.53;
/** Freier Streifen zwischen Nummer oder Name und dem weißen Feld des QR-Codes, im Entwurf (712 px breit). */
export const SN_ABSTAND = 32;

/** Schriftgröße so, dass der Text in die Breite passt. */
export const passend = (text: string, breite: number, hoechstens: number, mindestens: number, proZeichen = 0.5): number =>
  Math.max(mindestens, Math.min(hoechstens, Math.floor(breite / (Math.max(1, text.length) * proZeichen))));

/**
 * Maße der Startnummer im Entwurf (712 px breit) – für die Druckvorlage und für das gezeichnete Bild in der PDF.
 * @param module Kantenlänge des QR-Codes in Modulen (ohne Rand)
 */
export function startnummerMass(kopf: StartnummernKopf, p: StartnummerDaten, blattMm: number, qrCm: number, module: number) {
  const qr = (qrCm * 10 * (712 / blattMm) * (module + 2 * QR_RAND)) / module;
  const zahl = /^\d+$/.test(p.nummer) ? p.nummer.padStart(2, '0') : p.nummer;
  // Platz links vom weißen Feld des QR-Codes: Nummer und Name enden 32 px davor (im Druck A5 gut 9 mm, A4 gut 13 mm)
  const platz = 712 - 54 - 54 - qr - SN_ABSTAND;
  return {
    qr, zahl,
    // Der Eventname hat den Platz bis zum Logo: Ein langer Name wird kleiner gesetzt, notfalls gekürzt.
    event: passend(kopf.event, 712 - 104 - 150 - 16, 40, 20, 0.48),
    // Ein- und zweistellig immer 300 px. Ab drei Stellen so groß, wie die Nummer in ihren Platz passt – sie berührt
    // das weiße Feld des QR-Codes nie (design/AENDERUNGEN.md, „Startnummer: lange Nummern und Lochmarken“).
    zahlGroesse: zahl.length <= 2 ? SN_ZAHL : Math.min(SN_ZAHL, Math.floor(platz / (zahl.length * SN_ZIFFER))),
    name: passend(p.name, platz, 54, 22, 0.47)
  };
}

/** Was auf der Startnummer einer Person steht. */
export const startnummerVon = (p: Teilnahme): StartnummerDaten => ({ id: p.id, nummer: p.startnummer, name: anzeigeName(p), code: scanCodeFuer(p.startnummer) });

export function startnummern(daten: EventDaten): { kopf: StartnummernKopf; liste: StartnummerDaten[] } {
  const regeln = daten.lauf.regeln;
  return {
    kopf: {
      event: daten.event.name, datum: datumKurz(daten.event.datum), format: regeln.format,
      fuss: [t.formate[regeln.format].name, streckeText(regeln), daten.event.ort.trim()].filter(Boolean).join(' · ')
    },
    liste: [...daten.teilnahmen].sort((a, b) => a.reihenfolge - b.reihenfolge).map(startnummerVon)
  };
}

/* ---------- Urkunden ---------- */

/** Eine Zeile der Rundenbalken. */
export interface UrkundeRunde {
  nr: number;
  zeit: string;
  /** Länge der Bahn (0 bis 1): Pace Race zeigt damit das Limit der Runde, sonst immer 1 */
  bahn: number;
  /** Füllung der Bahn (0 bis 1): die eigene Zeit */
  anteil: number;
  /** die schnellste Runde, in der Farbe des Formats */
  schnellste: boolean;
  /** hinter der Zeit: Pace Up die Veränderung zur eigenen Runde davor, Pace Race das Limit */
  extra?: { text: string; farbig: boolean };
  /** Schätzlauf: Beschriftung statt „R1“ („Prognose“, „Gelaufen“) */
  name?: string;
}

/**
 * Was auf einer Urkunde steht (design/AENDERUNGEN.md, „Urkunden je Format“, Teilpaket 2.16). Links Name und Platz-Block,
 * rechts der Teil des Formats: die große Angabe, der Zieleinlauf, die Rundenbalken, Marken; darunter die Werte.
 */
export interface UrkundeDaten {
  id: string;
  name: string;
  /** „Startnummer 05 · Pace Up“ */
  unter: string;
  /**
   * unten links: der große Platz (Plätze 1 bis 3, Gesamtwertung, sonst Kids-Wertung) oder „FINISHER“ mit „Platz 4 von 6“.
   * Pace Race und Last One Standing: statt „FINISHER“ groß die Zahl der geschafften Runden („7 RUNDEN“).
   */
  block: { art: 'platz'; zahl: number; wertung: string } | { art: 'wort'; wort: string; zeile: string } | { art: 'runden'; zahl: number; wort: string; zeile: string };
  /** Platz in der Gesamtwertung (für die Übersicht unter der Vorschau) */
  gesamtPlatz: number | null;
  /** weitere Auszeichnungen unter dem Namen, z. B. „Kids-Wertung: 1. Platz“ */
  zusatz: string[];
  /** rechts oben groß: „DEINE ZEIT“ mit der Zeit oder „IN 30 MINUTEN“ mit der Rundenzahl */
  held: { titel: string; art: 'gross' | 'mittel'; wert: string; /** Schätzlauf: ein Satz unter der großen Abweichung */ unter?: string } | { titel: string; art: 'zahlwort'; wert: string; wort: string; unter: string } | null;
  /** Classic Race über eine feste Strecke: alle Zieleinläufe auf einer Linie (Lage 0 bis 1), der eigene hervorgehoben */
  leiste: { titel: string; striche: number[]; eigen: number; erste: string; letzte: string; du: string } | null;
  runden: { titel: string; extra: 'keins' | 'schmal' | 'breit'; zeilen: UrkundeRunde[]; /** Schätzlauf: Die Zeilen tragen Namen statt Rundennummern. */ namen?: boolean } | null;
  /** Marken im Rahmen, höchstens zwei: „JEDE RUNDE SCHNELLER · keine Strafzeit“, „PRÄZISIONSPREIS“, „BIS ZUM SCHLUSS IM RENNEN“ */
  marken: { text: string; neben: string }[];
  werte: { titel: string; wert: string; unter: string }[];
  /** Spendenlauf: unter der großen Angabe die gemeinsam erlaufene Summe in Grün – nie der Betrag der einzelnen Person */
  summe?: { titel: string; wert: string; unter: string };
}
/** Die gemeinsame Summe auf der Dankes-Urkunde: Grün, das auf Papier gut lesbar ist (design/paket3/spendenlauf, „urkunde“). */
export const URKUNDE_SUMME = { farbe: '#1E8C57', groesse: 46, hoehe: 38 } as const;
export interface UrkundenKopf { event: string; fuss: string; format: FormatId }
/** Druckoptionen der Urkunden (je Event gemerkt) */
export interface UrkundenZeige { plaetze: UrkundenPlaetze; zieleinlauf: boolean }

/**
 * Name auf der Urkunde: sehr groß; lange Namen werden auf zwei möglichst gleich lange Zeilen verteilt und kleiner gesetzt,
 * nie abgeschnitten (design/AENDERUNGEN.md, „Urkunden & Druck“: Layout mit langen Namen). Eine Stelle für Vorschau,
 * Druck und das geteilte Bild. Schriftgröße in Bildpunkten des Entwurfs (Spalte 300 breit; Barlow Condensed in
 * Großbuchstaben braucht etwa 0,5 em je Zeichen).
 */
export function urkundenName(name: string): { zeilen: string[]; groesse: number } {
  const worte = name.trim().split(/\s+/).filter(Boolean);
  let zeilen = [worte.join(' ')];
  if (worte.length > 1 && zeilen[0]!.length > 9) {
    // Trennstelle so, dass die längere der beiden Zeilen möglichst kurz ist; bei Gleichstand die frühere
    let beste = Infinity;
    for (let i = 1; i < worte.length; i++) {
      const a = worte.slice(0, i).join(' '), b = worte.slice(i).join(' ');
      const lang = Math.max(a.length, b.length);
      if (lang < beste) { beste = lang; zeilen = [a, b]; }
    }
  }
  const laengste = Math.max(1, ...zeilen.map(z => z.length));
  return { zeilen, groesse: Math.max(20, Math.min(104, Math.floor(292 / (laengste * 0.5)))) };
}

/**
 * Maße der Urkunde im Entwurf (712 breit, A4 quer) und die Lage der Teile in der rechten Spalte. Eine Stelle für die
 * Vorlage (Vorschau und Druck) und das geteilte Bild, damit beide gleich aussehen.
 */
export const URKUNDE = {
  breite: 712, hoehe: (712 * 210) / 297, band: 44,
  /** Inhalt: von oben bis unten, linke Spalte, rechte Spalte */
  oben: 78, unten: 443, links: 40, linksBreite: 300, rechts: 376, rechtsBreite: 296,
  /** Höhe einer Überzeile, der Wertezeile, einer Marke, des Satzes unter der großen Angabe (Schätzlauf) */
  titel: 11, werte: 66.5, marke: 35, heldUnter: 22,
  /** größter und kleinster Abstand der Rundenbalken; darunter passen die Runden nicht mehr und entfallen */
  rundeWeit: 27, rundeEng: 8
} as const;

export interface UrkundeRaster {
  /** große Angabe: Oberkante der Überzeile, Schriftgröße, Zeilenhöhe */
  held: { y: number; groesse: number; hoehe: number } | null;
  leiste: { y: number } | null;
  /** Spendenlauf: Oberkante der Überzeile „Gemeinsam erlaufen“ */
  summe?: { y: number };
  /** Rundenbalken: Oberkante der Überzeile und Abstand der Zeilen; null, wenn zu viele Runden */
  runden: { y: number; abstand: number } | null;
  /** Oberkanten der Marken */
  marken: number[];
  werte: number;
}

/** Wo die Teile der rechten Spalte stehen (Oberkanten in Bildpunkten des Entwurfs). */
export function urkundeRaster(u: UrkundeDaten): UrkundeRaster {
  const M = URKUNDE;
  const werte = M.unten - M.werte;
  const n = u.runden?.zeilen.length ?? 0;
  const markenHoehe = u.marken.reduce((summe, _, i) => summe + (i ? 8 : 14) + M.marke, 0);
  // Die große Angabe wird kleiner, wenn die Runden sonst nicht passen (viele Runden bei fester Zeit).
  const stufen = u.held?.art === 'gross' ? [132] : u.held?.art === 'mittel' ? [84, 60] : u.held ? [112, 84, 60] : [0];
  let raster: UrkundeRaster = { held: null, leiste: null, runden: null, marken: [], werte };
  for (const groesse of stufen) {
    let y: number = M.oben;
    // lange Zeiten (mit Stunden) werden so weit kleiner, dass sie in die Spalte passen
    const passt = u.held ? Math.min(groesse, Math.floor(M.rechtsBreite / (u.held.art === 'zahlwort' ? breiteTitel(u.held.wert) + 0.12 + breiteTitel(u.held.wort) * 0.3 : breiteTitel(u.held.wert)))) : 0;
    const held = u.held ? { y, groesse: passt, hoehe: Math.round(passt * 0.84 * 10) / 10 } : null;
    if (held) y += M.titel + (u.held!.art === 'gross' ? 14 : 10) + held.hoehe + (u.held!.art !== 'zahlwort' && u.held!.unter ? M.heldUnter : 0);
    const leiste = u.leiste ? { y: y + 20 } : null;
    if (leiste) y = leiste.y + M.titel + 10 + 54;
    const summe = u.summe ? { y: y + 18 } : undefined;
    if (summe) y = summe.y + M.titel + 9 + URKUNDE_SUMME.hoehe + 5 + 15;
    const rundenY = y + (held ? 14 : 0);
    const frei = werte - 10 - markenHoehe - (rundenY + M.titel + 4);
    const abstand = n ? Math.min(M.rundeWeit, frei / n) : 0;
    const runden = n && abstand >= M.rundeEng ? { y: rundenY, abstand } : null;
    if (runden) y = rundenY + M.titel + 4 + n * abstand;
    const marken = u.marken.map((_, i) => y + 14 + i * (M.marke + 8));
    const stufe = { held, leiste, runden, marken, werte, ...(summe ? { summe } : {}) };
    // Passen die Runden in keiner Größe, bleibt die große Angabe groß und die Balken entfallen.
    if (runden || groesse === stufen[0]) raster = stufe;
    if (!n || abstand >= 12) break; // passt bequem
  }
  return raster;
}

/** Leiste „Zieleinlauf“: Breite, Anfang und Länge der Linie; der eigene Zeitpunkt steht dazwischen frei von den Zeiten an den Enden. */
export const LEISTE = { breite: 276, links: 14, lang: 248, duVon: 74, duBis: 202 } as const;

/** Beschriftung unter der Leiste: die erste und letzte Zeit an den Enden, der eigene Zeitpunkt unter dem eigenen Strich. */
export function leisteTexte(l: NonNullable<UrkundeDaten['leiste']>): { art: 'erste' | 'letzte' | 'du'; text: string; x: number; anker: 'start' | 'middle' | 'end' }[] {
  const L = LEISTE, lage = l.striche[l.eigen] ?? 0;
  const vorn = lage <= 0, hinten = lage >= 1 && !vorn;
  return [
    ...(vorn ? [] : [{ art: 'erste' as const, text: l.erste, x: L.links, anker: 'start' as const }]),
    ...(hinten ? [] : [{ art: 'letzte' as const, text: l.letzte, x: L.links + L.lang, anker: 'end' as const }]),
    vorn ? { art: 'du', text: l.du, x: L.links - 3, anker: 'start' }
      : hinten ? { art: 'du', text: l.du, x: L.links + L.lang + 3, anker: 'end' }
      : { art: 'du', text: l.du, x: Math.min(L.duBis, Math.max(L.duVon, L.links + lage * L.lang)), anker: 'middle' }
  ];
}

/** Geschätzte Breite in em: Ziffern und Buchstaben der Barlow Condensed (fett) sind schmal, Doppelpunkt und Punkt noch schmaler. */
const breiteTitel = (text: string): number => [...text].reduce((summe, z) => summe + (/[:.,·\s]/.test(z) ? 0.24 : 0.47), 0);

/**
 * Wertezeile: Passen die drei bis vier Werte nicht nebeneinander (lange Zeiten, lange Unterzeilen), werden sie
 * gemeinsam kleiner gesetzt. Faktor für die Schriftgrößen, höchstens 1.
 */
export function werteMass(werte: UrkundeDaten['werte']): number {
  const breite = werte.reduce((summe, w) => summe + Math.max(w.titel.length * 6.1, breiteTitel(w.wert) * 30, w.unter.length * 4.9), 0) + (werte.length - 1) * 10;
  return Math.max(0.7, Math.min(1, Math.round((URKUNDE.rechtsBreite / breite) * 100) / 100));
}

/** „Freitag, 4. Dezember 2026“ */
function datumLang(iso: string): string {
  const d = leseDatum(iso);
  return d ? d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '';
}

const tausendstel = (x: number): number => Math.round(x * 1000) / 1000;
/** „−0:12“, „+0:05“, „±0:00“ */
const veraenderung = (sek: number): string => (sek < 0 ? '−' : sek > 0 ? '+' : '±') + kurz(Math.abs(sek));

/** Name einer Wertung auf der Urkunde: „Kids-Wertung“, „Damen-Wertung“, „Wertung Jugend“. */
function wertungAufUrkunde(w: WertungsEintrag): string {
  const u = tx.urkunden;
  return w.id === 'kids' ? u.kidsWertung : w.id === 'damen' ? u.wertungen.damen : w.id === 'herren' ? u.wertungen.herren : w.id === 'divers' ? u.wertungen.divers : u.wertungen.gruppe(w.name);
}

/**
 * Urkunden für alle, die mitgelaufen sind (mindestens eine Zeit), in der Reihenfolge der Wertung.
 * Die Plätze 1 bis 3 stehen groß auf der Urkunde (Gleichstände eingeschlossen), alle anderen bekommen „FINISHER“ –
 * bei Pace Race und Last One Standing groß die Zahl der geschafften Runden (dort ist niemand „im Ziel“).
 * Wertung und Daten bleiben, wie sie sind: Hier wird nur gesetzt, was Leaderboard und Ergebnis schon zeigen.
 */
export function urkunden(s: RennenSicht, mitKids: boolean, zeige: UrkundenZeige = { plaetze: 'alle', zieleinlauf: true }): { kopf: UrkundenKopf; liste: UrkundeDaten[]; kinder: number; art: 'strecke' | 'runden' | 'zeit' | 'pace-up' | 'ausscheiden' | 'schaetzlauf' | 'spendenlauf' } {
  const regeln = s.rennen.regeln;
  // Zeiten in der Auflösung des Events (Zehntel nur beim Classic Race über eine Strecke oder Runden)
  const kurz = kurzFuer(s);
  const paceUp = regeln.format === 'pace-up';
  // Pace Race: statt einer Gesamtzeit die geschafften Runden und ihre Limits (design/AENDERUNGEN.md)
  const ausscheiden = mitAusscheiden(regeln.format);
  // Schätzlauf: groß die Abweichung, darunter Prognose und gelaufene Zeit als zwei Balken (design/paket3/schaetzlauf/urkunden)
  const schaetzlauf = regeln.format === 'schaetzlauf';
  const eigene = regeln.schaetzung !== 'gemeinsam';
  const schnell = schaetzlauf ? schnellsteZeit(s) : null;
  // Spendenlauf: Dankes-Urkunde – für alle gleich aufgebaut, mit der gemeinsamen Summe und ohne eigenen Betrag
  const spendenlauf = regeln.format === 'spendenlauf';
  const spende = spendenlauf ? spendeSicht(s) : null;
  const art = spendenlauf ? 'spendenlauf' : schaetzlauf ? 'schaetzlauf' : paceUp ? 'pace-up' : ausscheiden ? 'ausscheiden' : rundenSoll(regeln) === 1 ? 'strecke' : wertungsart(regeln) === 'zeit' ? 'zeit' : 'runden';
  const km = regeln.rundenKm;
  const u = tx.urkunden, w = u.werte;
  const mitWellen = startartVon(regeln) === 'wellen';
  // Auswahl „Platzierung“: alle Plätze, nur Platz 1 bis 3 (alle anderen „Finisher“ ohne Platz) oder keine
  const mitPlatz = zeige.plaetze !== 'keine' && !spendenlauf;
  const zeigePlatz = (platz: number | null): platz is number => platz !== null && (zeige.plaetze === 'alle' || (zeige.plaetze === 'podest' && platz <= 3));
  // Kids, Damen, Herren, Divers und jede Wertungsgruppe: der Platz jeder Person in ihrer Wertung (nur, was Angaben hat)
  const teilwertungen = mitKids && mitPlatz
    ? teilWertungen(s).map(x => ({ name: wertungAufUrkunde(x), plaetze: new Map(teilwertung(s.W, x.auswahl).map(z => [z.teilnehmer.id, z.platz])) }))
    : [];
  const genau = paceUp ? praezision(s.z, { regeln, teilnehmer: s.rennen.teilnehmer.filter(p => !s.z.dns[p.id]) }, s.W) : null;
  const praezisionVon = new Map((genau?.liste ?? []).filter(e => e.dabei).map(e => [e.zeile.teilnehmer.id, e]));
  const platzierte = s.W.zeilen.filter(z => z.platz !== null).length;
  // Zieleinlauf: alle Zielzeiten der Gewerteten, erst ab drei Personen im Ziel
  const zielzeiten = art === 'strecke' ? s.W.zeilen.filter(z => z.platz !== null && z.gesamt !== null).map(z => z.gesamt!) : [];
  const fruehste = Math.min(...zielzeiten), spaeteste = Math.max(...zielzeiten);

  // Stoppuhr: ohne Wertung gibt es keine Urkunden – auch nicht über die direkte Adresse der Seite (design/AENDERUNGEN.md, „Stoppuhr“)
  const liste: UrkundeDaten[] = s.W.zeilen.filter(z => regeln.format !== 'stoppuhr' && z.abschnitte.some(a => a?.sek !== undefined)).map(z => {
    const p = z.teilnehmer;
    // Pace Race: nur die geschafften Runden (im Limit); eine Runde über dem Limit steht nicht auf der Urkunde
    const zeiten = z.abschnitte.map((a, i) => ({ nr: i + 1, sek: ausscheiden && !a?.imLimit ? undefined : a?.sek })).filter((r): r is { nr: number; sek: number } => r.sek !== undefined);
    const laengste = Math.max(0, ...zeiten.map(r => r.sek));
    const schnellste = zeiten.length ? zeiten.reduce((a, b) => (b.sek < a.sek ? b : a)) : null;
    const laufzeit = glatt(zeiten.reduce((summe, r) => summe + r.sek, 0));
    const limit = (nr: number): number | null => s.z.runden[nr - 1]?.limit || limitFuer(regeln, nr - 1) || null;

    // unten links: großer Platz oder „FINISHER“ (Pace Race und Last One Standing: die Rundenzahl)
    // Platz 1 bis 3 in einer eigenen Wertung: groß, wenn es in der Gesamtwertung kein Podestplatz ist, sonst als Zeile darunter
    const podeste = teilwertungen.map(x => ({ zahl: x.plaetze.get(p.id) ?? null, wertung: x.name })).filter((x): x is { zahl: number; wertung: string } => x.zahl !== null && x.zahl <= 3);
    const gross = !mitPlatz ? null
      : z.platz !== null && z.platz <= 3 ? { zahl: z.platz, wertung: schaetzlauf ? u.schaetzlauf.wertung : u.gesamtwertung }
      : podeste[0] ?? null;
    const block: UrkundeDaten['block'] = spendenlauf ? { art: 'wort', wort: t.spendenlauf.urkunde.danke, zeile: t.spendenlauf.urkunde.dankeZeile }
      : gross ? { art: 'platz', ...gross }
      // Schätzlauf ohne Prognose: im Ziel, aber ohne Platz – „FINISHER · ohne Prognose gelaufen“
      : schaetzlauf && z.platz === null && z.imZiel ? { art: 'wort', wort: u.finisher, zeile: u.schaetzlauf.ohnePrognose }
      // Pace Race und Last One Standing: groß die geschafften Runden; wer keine geschafft hat, bekommt „DABEI“ statt „0 Runden“
      : ausscheiden && z.platz !== null ? (z.runden > 0 ? { art: 'runden', zahl: z.runden, wort: u.rundenWort(z.runden), zeile: zeige.plaetze === 'alle' ? u.platzVon(z.platz, platzierte) : '' } : { art: 'wort', wort: u.dabei, zeile: '' })
      : { art: 'wort', wort: z.platz !== null ? u.finisher : u.dabei, zeile: zeige.plaetze === 'alle' && z.platz !== null ? (schaetzlauf ? u.schaetzlauf.platzVon : u.platzVon)(z.platz, platzierte) : '' };
    const zusatz = podeste.filter(x => x !== gross).map(x => u.auch(x.wertung, x.zahl));

    // Werte der unteren Zeile
    const platzWert = zeigePlatz(z.platz) ? [{ titel: w.platz, wert: String(z.platz), unter: w.von(platzierte) }] : [];
    const rundeWert = schnellste && zeiten.length > 1 ? [{ titel: w.schnellsteRunde, wert: kurz(schnellste.sek), unter: w.rundeNr(schnellste.nr) }] : [];
    const kmWert = (anzahl: number) => (km > 0 ? [{ titel: w.strecke, wert: laengeText(anzahl * km), unter: '' }] : []);
    const rundenWert = { titel: w.runden, wert: String(zeiten.length), unter: laengeText(zeiten.length * km) };

    const balken = (extra: (r: { nr: number; sek: number }, i: number) => UrkundeRunde['extra'], bahn: (r: { nr: number; sek: number }) => [number, number] = r => [1, laengste ? r.sek / laengste : 1]): UrkundeRunde[] =>
      zeiten.map((r, i) => ({ nr: r.nr, zeit: kurz(r.sek), bahn: tausendstel(bahn(r)[0]), anteil: tausendstel(bahn(r)[1]), schnellste: r === schnellste && zeiten.length > 1, ...(extra(r, i) ? { extra: extra(r, i) } : {}) }));
    const ohne = () => undefined;

    let held: UrkundeDaten['held'] = null, leiste: UrkundeDaten['leiste'] = null, runden: UrkundeDaten['runden'] = null;
    let marken: UrkundeDaten['marken'] = [], werte: UrkundeDaten['werte'];
    let summe: UrkundeDaten['summe'];
    if (art === 'spendenlauf') {
      const x = t.spendenlauf.urkunde;
      const anzahl = zeiten.length, min = laufMinuten(regeln), distanz = laengeText(anzahl * km);
      held = { titel: x.gelaufen, art: 'zahlwort', wert: String(anzahl), wort: u.rundenWort(anzahl), unter: min !== null ? x.inMinuten(distanz, min) : distanz };
      summe = { titel: x.gemeinsam, wert: spende!.betrag, unter: x.von(spende!.amStart, gruppenSummen(s).map(g => g.name)) };
      const gruppe = gruppeVon(s, p.gruppen);
      werte = [
        ...(km > 0 ? [{ titel: x.distanz, wert: distanz, unter: '' }] : []),
        // feste Zeit: die Laufzeit für alle; „Bis ich beende“: die eigene Zeit bis zur letzten Runde
        min !== null ? { titel: x.laufzeit, wert: String(min), unter: x.min } : { titel: x.laufzeit, wert: kurz(laufzeit), unter: '' },
        ...(gruppe ? [{ titel: x.gruppe, wert: gruppe, unter: '' }] : [])
      ];
    } else if (art === 'schaetzlauf') {
      const su = u.schaetzlauf;
      const prognose = z.prognose ?? null, abweichung = z.abweichung ?? null;
      if (prognose !== null && abweichung !== null && z.platz !== null) {
        held = { titel: eigene ? su.neben : su.nebenZielzeit, art: 'gross', wert: abweichungText(abweichung), unter: su.satz(abweichung, !eigene) };
        const laenger = Math.max(prognose, laufzeit, 1);
        runden = {
          titel: eigene ? su.balken : su.balkenZielzeit, extra: 'keins', namen: true,
          zeilen: [
            { nr: 1, name: eigene ? su.prognose : su.zielzeit, zeit: kurz(prognose), bahn: 1, anteil: tausendstel(prognose / laenger), schnellste: false },
            { nr: 2, name: su.gelaufen, zeit: kurz(laufzeit), bahn: 1, anteil: tausendstel(laufzeit / laenger), schnellste: true }
          ]
        };
      } else held = { titel: u.deineZeit, art: 'gross', wert: kurz(laufzeit) };
      // die schnellste gelaufene Zeit: eine Auszeichnung, kein Platz – auch ohne Prognose
      marken = schnell?.ids.includes(p.id) ? [{ text: su.schnellste, neben: su.schnellsteNeben }] : [];
      werte = [...kmWert(1), ...(km > 0 ? [{ titel: w.pace, wert: fmtPace(laufzeit, km), unter: w.minKm }] : []), ...platzWert];
    } else if (art === 'strecke') {
      held = { titel: u.deineZeit, art: 'gross', wert: kurz(laufzeit) };
      if (zeige.zieleinlauf && zielzeiten.length >= 3 && z.platz !== null && z.gesamt !== null) {
        const spanne = spaeteste - fruehste;
        const striche = zielzeiten.map(zeit => (spanne ? (zeit - fruehste) / spanne : 0.5));
        leiste = { titel: u.zieleinlauf, striche, eigen: zielzeiten.indexOf(z.gesamt), erste: kurz(fruehste), letzte: kurz(spaeteste), du: u.du(kurz(z.gesamt)) };
      }
      werte = [...kmWert(1), ...(km > 0 ? [{ titel: w.pace, wert: fmtPace(laufzeit, km), unter: w.minKm }] : []), ...platzWert];
    } else if (art === 'runden') {
      held = { titel: u.deineZeit, art: 'mittel', wert: kurz(laufzeit) };
      runden = { titel: u.deineRunden(zeiten.length), extra: 'keins', zeilen: balken(ohne) };
      werte = [rundenWert, ...(km > 0 ? [{ titel: w.pace, wert: fmtPace(laufzeit, zeiten.length * km), unter: w.minKm }] : []), ...rundeWert, ...platzWert];
    } else if (art === 'zeit') {
      const anzahl = zeiten.length;
      held = { titel: u.inMinuten(Math.round((regeln.dauerSek ?? 0) / 60)), art: 'zahlwort', wert: String(anzahl), wort: u.rundenWort(anzahl), unter: laengeText(anzahl * km) };
      runden = { titel: u.deineRunden(anzahl), extra: 'keins', zeilen: balken(ohne) };
      werte = [...kmWert(anzahl), { titel: w.schnitt, wert: anzahl ? kurz(Math.round(laufzeit / anzahl)) : '–', unter: w.proRunde }, ...rundeWert, ...platzWert];
    } else if (art === 'pace-up') {
      // hinter jeder Runde die Veränderung zur eigenen Runde davor
      runden = { titel: u.deineRunden(zeiten.length), extra: 'schmal', zeilen: balken((r, i) => (i === 0 ? { text: u.start, farbig: false } : { text: veraenderung(r.sek - zeiten[i - 1]!.sek), farbig: r.sek < zeiten[i - 1]!.sek })) };
      const ausserWertung = z.status === 'ausser-wertung';
      const jedeSchneller = !ausserWertung && !z.strafen && zeiten.length > 1 && zeiten.every((r, i) => r.nr === i + 1 && (i === 0 || r.sek < zeiten[i - 1]!.sek));
      const e = praezisionVon.get(p.id);
      marken = [...(jedeSchneller ? [{ text: u.jedeRundeSchneller, neben: u.keineStrafzeit }] : []), ...(e?.platz === 1 ? [{ text: u.praezision, neben: '' }] : [])];
      werte = [
        { titel: w.wertung, wert: ausserWertung ? kurz(laufzeit) : kurz(z.gesamt), unter: ausserWertung ? w.ausserWertung : z.strafen ? w.mitStrafe(kurz(z.strafen)) : w.ohneStrafe },
        // Differenz zwischen erster und letzter vollständiger Runde: Sie entscheidet nach den Regelverstößen die Präzisionswertung.
        ...(e && e.erste !== undefined && e.letzte !== undefined
          ? [{ titel: w.runde1bis(genau!.letzteVolle + 1), wert: veraenderung(e.letzte - e.erste), unter: zeigePlatz(e.platz) ? w.praezisionPlatz(e.platz) : '' }]
          : []),
        ...rundeWert, ...platzWert
      ];
    } else {
      // Pace Race: je geschaffter Runde das Limit (Länge der Bahn) und die eigene Zeit (Füllung)
      const limits = zeiten.map(r => limit(r.nr) ?? r.sek);
      const groesstes = Math.max(1, ...limits);
      runden = zeiten.length ? {
        titel: u.rundenImLimit(zeiten.length), extra: 'breit',
        zeilen: balken((r, i) => ({ text: u.limit(fmtLimit(limits[i]!)), farbig: false }), r => { const l = limit(r.nr) ?? r.sek; return [l / groesstes, Math.min(1, r.sek / l)]; })
      } : null;
      marken = alsLetzteImRennen(s, z) ? [{ text: u.bisZumSchluss, neben: '' }] : [];
      const letztes = z.runden > 0 ? limit(z.runden) : null;
      // Der Platz steht schon im großen Block („1. PLATZ“ der Gesamtwertung oder „Platz 4 von 6“ unter der Rundenzahl): unten nicht noch einmal.
      const platzImBlock = (block.art === 'platz' && z.platz !== null && block.zahl === z.platz && block.wertung === u.gesamtwertung) || (block.art === 'runden' && block.zeile !== '');
      werte = [
        // die geschaffte Strecke; darunter klein die Rundenzahl, wenn sie nicht groß im Block steht
        ...(km > 0 && z.runden > 0 ? [{ titel: w.strecke, wert: laengeText(z.runden * km), unter: block.art === 'runden' ? '' : w.rundenZahl(z.runden) }] : []),
        // festes Limit (Last One Standing): der Startabstand statt des „letzten Limits“
        regeln.limitSchritt > 0
          ? { titel: w.letztesLimit, wert: letztes !== null ? fmtLimit(letztes) : '–', unter: letztes !== null ? w.rundeNr(z.runden) : '' }
          : { titel: w.startabstand, wert: fmtLimit(limitFuer(regeln, 0)), unter: w.proRunde },
        ...rundeWert, ...(platzImBlock ? [] : platzWert)
      ];
    }
    return {
      id: p.id, name: p.name,
      // Wellenstart: dahinter klein die Welle („Startnummer 05 · Classic Race · Welle 2“)
      unter: (istOhneNamen(p) ? u.nurFormat(t.formate[regeln.format].name) : u.startnummer(p.startnummer.padStart(2, '0'), t.formate[regeln.format].name)) + (mitWellen ? ` · ${t.startarten.welle(welleDer(s.rennen, p.id))}` : ''),
      block, gesamtPlatz: z.platz, zusatz, held, leiste, runden, marken, werte, ...(summe ? { summe } : {})
    };
  });
  // Spendenlauf: Es gibt keine Plätze – die Urkunden stehen wie die Liste nach Startnummer
  return {
    kopf: { event: s.daten.event.name, format: regeln.format, fuss: [s.daten.event.ort.trim(), datumLang(s.daten.event.datum), streckeText(regeln), schaetzlauf ? u.schaetzlauf.ohneUhr : ''].filter(Boolean).join(' · ') },
    liste,
    kinder: mitKids ? s.rennen.teilnehmer.filter(p => p.kind).length : 0,
    art
  };
}
