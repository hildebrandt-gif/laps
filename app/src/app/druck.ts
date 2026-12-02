/*
  Was auf Startnummern und Urkunden steht – aus dem Event und derselben Wertung berechnet wie Leaderboard und
  Siegerehrung (Plätze einschließlich Gleichständen und der Gleichstands-Auswahl des Events). Reine Funktionen,
  mit Tests abgesichert. Die Vorlagen (ansichten/druck) setzen diese Angaben nur noch.
*/
import { anzeigeName } from '../daten';
import type { EventDaten } from '../daten';
import { fmtPace, kidsWertung, praezision, rundenSoll, scanCodeFuer, wertungsart } from '../rennlogik';
import type { FormatId } from '../rennlogik';
import { t } from '../texte/de';
import { leseDatum } from './datum';
import { kurz } from './ergebnis';
import type { RennenSicht } from './useRennen';
import { streckeText } from './uebersicht';
import { laengeText } from './zahl';

const tx = t.druck;

/* ---------- Startnummern ---------- */

export type BlattFormat = 'a5' | 'a6' | 'a4';
export type QrGroesse = 4 | 5 | 6;

/** Blattmaße in Millimetern (quer) und wie viele auf ein A4-Blatt passen. */
export const BLATT: Record<BlattFormat, { breite: number; hoehe: number; proSeite: number; seite: 'hoch' | 'quer' }> = {
  a5: { breite: 210, hoehe: 148.5, proSeite: 2, seite: 'hoch' },
  a6: { breite: 148.5, hoehe: 105, proSeite: 4, seite: 'quer' },
  a4: { breite: 297, hoehe: 210, proSeite: 1, seite: 'quer' }
};

/** Welche QR-Größen zu einem Format passen: A6 nur 4 cm, A5 bis 5 cm, A4 alle. */
export const qrGroessen = (format: BlattFormat): QrGroesse[] => (format === 'a6' ? [4] : format === 'a5' ? [4, 5] : [4, 5, 6]);
export const blattAnzahl = (anzahl: number, format: BlattFormat): number => Math.ceil(anzahl / BLATT[format].proSeite);

export interface StartnummerDaten { id: string; nummer: string; name: string; code: string | null }
export interface StartnummernKopf { event: string; datum: string; fuss: string; format: FormatId }

/** „04.12.2026“ */
function datumKurz(iso: string): string {
  const d = leseDatum(iso);
  return d ? [String(d.getDate()).padStart(2, '0'), String(d.getMonth() + 1).padStart(2, '0'), d.getFullYear()].join('.') : '';
}

export function startnummern(daten: EventDaten): { kopf: StartnummernKopf; liste: StartnummerDaten[] } {
  const regeln = daten.lauf.regeln;
  return {
    kopf: {
      event: daten.event.name, datum: datumKurz(daten.event.datum), format: regeln.format,
      fuss: [t.formate[regeln.format].name, streckeText(regeln), daten.event.ort.trim()].filter(Boolean).join(' · ')
    },
    liste: [...daten.teilnahmen].sort((a, b) => a.reihenfolge - b.reihenfolge).map(p => ({ id: p.id, nummer: p.startnummer, name: anzeigeName(p), code: scanCodeFuer(p.startnummer) }))
  };
}

/* ---------- Urkunden ---------- */

export interface UrkundeDaten {
  id: string;
  name: string;
  /** „Startnummer 05 · Pace Up“ */
  unter: string;
  /** Platz für den großen Block – nur für die Plätze 1 bis 3 (Gesamtwertung, sonst Kids-Wertung) */
  platz: { zahl: number; wertung: string } | null;
  /** Platz in der Gesamtwertung (für die Übersicht unter der Vorschau) */
  gesamtPlatz: number | null;
  /** weitere Auszeichnungen, z. B. „Kids-Wertung: 1. Platz“, „Präzisionspreis“ */
  zusatz: string[];
  runden: { nr: number; zeit: string; anteil: number; schnellste: boolean }[];
  werte: { titel: string; wert: string; unter: string }[];
}
export interface UrkundenKopf { event: string; fuss: string; format: FormatId }

/** „Freitag, 4. Dezember 2026“ */
function datumLang(iso: string): string {
  const d = leseDatum(iso);
  return d ? d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '';
}

/**
 * Urkunden für alle, die mitgelaufen sind (mindestens eine Zeit), in der Reihenfolge der Wertung.
 * Platzierungen stehen nur für die Plätze 1 bis 3 groß auf der Urkunde – Gleichstände eingeschlossen.
 */
export function urkunden(s: RennenSicht, mitKids: boolean): { kopf: UrkundenKopf; liste: UrkundeDaten[]; kinder: number } {
  const regeln = s.rennen.regeln;
  const paceUp = regeln.format === 'pace-up';
  const art = paceUp ? null : wertungsart(regeln);
  const km = regeln.rundenKm;
  const w = tx.urkunden.werte;
  const kids = mitKids ? new Map(kidsWertung(s.W).map(z => [z.teilnehmer.id, z.platz])) : new Map<string, number | null>();
  const preis = paceUp && s.optionen.praezision
    ? new Set(praezision(s.z, { regeln, teilnehmer: s.rennen.teilnehmer.filter(p => !s.z.dns[p.id]) }, s.W).liste.filter(e => e.dabei && e.platz === 1).map(e => e.zeile.teilnehmer.id))
    : new Set<string>();

  const liste: UrkundeDaten[] = s.W.zeilen.filter(z => z.abschnitte.some(a => a?.sek !== undefined)).map(z => {
    const p = z.teilnehmer;
    const zeiten = z.abschnitte.map((a, i) => ({ nr: i + 1, sek: a?.sek })).filter((r): r is { nr: number; sek: number } => r.sek !== undefined);
    const laengste = Math.max(...zeiten.map(r => r.sek));
    const schnellste = zeiten.reduce((a, b) => (b.sek < a.sek ? b : a));
    const kidsPlatz = kids.get(p.id) ?? null;
    const platz = z.platz !== null && z.platz <= 3 ? { zahl: z.platz, wertung: tx.urkunden.gesamtwertung }
      : kidsPlatz !== null && kidsPlatz <= 3 ? { zahl: kidsPlatz, wertung: tx.urkunden.kidsWertung } : null;
    const zusatz = [
      ...(kidsPlatz !== null && kidsPlatz <= 3 && platz?.wertung !== tx.urkunden.kidsWertung ? [tx.urkunden.auchKids(kidsPlatz)] : []),
      ...(preis.has(p.id) ? [tx.urkunden.praezision] : [])
    ];
    const laufzeit = zeiten.reduce((summe, r) => summe + r.sek, 0);
    const rundeInfo = { titel: w.schnellsteRunde, wert: kurz(schnellste.sek), unter: w.rundePace(schnellste.nr, km > 0 ? fmtPace(schnellste.sek, km) : '') };
    const werte = art === 'strecke'
      ? [{ titel: w.strecke, wert: laengeText(km) || '–', unter: '' }, { titel: w.zielzeit, wert: kurz(laufzeit), unter: '' }, { titel: w.pace, wert: km > 0 ? fmtPace(laufzeit, km) : '–', unter: km > 0 ? 'min/km' : '' }]
      : [
        { titel: w.runden, wert: String(zeiten.length), unter: laengeText(zeiten.length * km) },
        paceUp
          ? { titel: w.wertung, wert: z.status === 'ausser-wertung' ? kurz(laufzeit) : kurz(z.gesamt), unter: z.status === 'ausser-wertung' ? w.ausserWertung : z.strafen ? w.mitStrafe(kurz(z.strafen)) : w.ohneStrafe }
          : art === 'zeit' ? { titel: w.laufzeit, wert: w.minuten(Math.round((regeln.dauerSek ?? 0) / 60)), unter: '' }
          : { titel: w.gesamtzeit, wert: kurz(laufzeit), unter: '' },
        rundeInfo
      ];
    return {
      id: p.id, name: p.name, unter: tx.urkunden.startnummer(p.startnummer.padStart(2, '0'), t.formate[regeln.format].name),
      platz, gesamtPlatz: z.platz, zusatz,
      runden: rundenSoll(regeln) === 1 && !paceUp ? [] : zeiten.map(r => ({ nr: r.nr, zeit: kurz(r.sek), anteil: laengste ? r.sek / laengste : 1, schnellste: r === schnellste && zeiten.length > 1 })),
      werte
    };
  });
  return {
    kopf: { event: s.daten.event.name, format: regeln.format, fuss: [s.daten.event.ort.trim(), datumLang(s.daten.event.datum), streckeText(regeln)].filter(Boolean).join(' · ') },
    liste,
    kinder: mitKids ? s.rennen.teilnehmer.filter(p => p.kind).length : 0
  };
}
