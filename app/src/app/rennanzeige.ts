/*
  Was die Rennansichten zeigen, aus dem Stand des Rennens berechnet: die Zeile über der Uhr, der Stand jeder
  Kachel, „Zuletzt im Ziel“ und die Angaben zu offenen Erfassungen. Reine Funktionen, mit Tests abgesichert.
  Race Control, Leaderboard und Urkunden verwenden dieselbe Rennlogik; hier wird nur beschriftet.
*/
import { fmtZeit, rundenSoll, sek, wertungsart } from '../rennlogik';
import type { ErfassungsStand, Regeln, Teilnehmer, Zeile } from '../rennlogik';
import { t } from '../texte/de';
import type { RennenSicht } from './useRennen';
import { streckeText } from './uebersicht';
import { laengeText } from './zahl';

const tx = t.rennen;

/** Zeile über der großen Uhr, z. B. „Pace Up · Runde 2 von 4 · 2,19 km“ oder „Klassisches Rennen · 5 km“. */
export function kopfZeile(regeln: Regeln, runde?: number): string {
  const format = t.formate[regeln.format].name;
  if (regeln.format === 'pace-up') return tx.kopf.runde(format, (runde ?? 0) + 1, regeln.runden, laengeText(regeln.rundenKm));
  return tx.kopf.einfach(format, streckeText(regeln));
}

export type KachelArt = 'unterwegs' | 'im-ziel' | 'raus';
export interface KachelStand {
  art: KachelArt;
  text: string;
  /** Es gibt eine offene Erfassung für diese Person (zählt noch nicht). */
  offen: boolean;
  /** Pace Up: in dieser Runde nicht schneller als in der davor */
  nichtSchneller?: boolean;
}

/** Stand einer Person für ihre Kachel in Race Control. */
export function kachelStand(s: RennenSicht, p: Teilnehmer): KachelStand {
  const k = tx.control.kachel;
  const { z, st } = s;
  const regeln = s.rennen.regeln;
  const offen = st.offen.some(e => e.teilnehmer === p.id);
  const zeile = s.W.zeilen.find(r => r.teilnehmer.id === p.id);
  if (z.dns[p.id]) return { art: 'raus', text: k.nichtAngetreten, offen: false };
  const mitOffen = (stand: KachelStand): KachelStand => (offen && stand.art === 'unterwegs' ? { ...stand, text: k.offen } : stand);

  if (regeln.format === 'klassisch') {
    if (z.raus[p.id] !== undefined) return { art: 'raus', text: k.aufgegeben, offen };
    const sp = z.durchfahrten[p.id] ?? [];
    const soll = rundenSoll(regeln);
    if (sp.length >= soll) return { art: 'im-ziel', text: k.imZiel(fmtZeit(sek(sp[sp.length - 1]!))), offen };
    if (wertungsart(regeln) === 'zeit') return mitOffen({ art: 'unterwegs', text: k.runden(sp.length), offen });
    return mitOffen({ art: 'unterwegs', text: soll > 1 ? k.runde(sp.length + 1, soll) : k.unterwegs, offen });
  }

  // Rundenformate: Stand in der laufenden bzw. zuletzt gelaufenen Runde
  const a = st.runde !== undefined ? zeile?.abschnitte[st.runde] : undefined;
  const aw = zeile?.status === 'ausser-wertung' ? ' · ' + k.ausserWertung : '';
  if (!a) return mitOffen({ art: 'unterwegs', text: k.unterwegs + aw, offen });
  if (a.zustand === 'pause') return { art: 'raus', text: k.setztAus, offen };
  if (a.zustand === 'raus' || a.zustand === 'gestoppt' || a.zustand === 'zu-spaet') return { art: 'raus', text: regeln.format === 'pace-up' ? k.fertig : k.aufgegeben, offen };
  if (a.sek !== undefined) {
    const zeit = fmtZeit(a.sek);
    if (a.vergleich === 'schneller') return { art: 'im-ziel', text: k.schneller(zeit) + aw, offen };
    if (a.vergleich === 'nicht-schneller') return { art: 'im-ziel', text: k.nichtSchneller(zeit) + aw, offen, nichtSchneller: true };
    return { art: 'im-ziel', text: k.imZiel(zeit) + aw, offen };
  }
  return mitOffen({ art: 'unterwegs', text: k.unterwegs + aw, offen });
}

export interface ZuletztImZiel { erfassung: string; teilnehmer: string; name: string; zeit: string }

/**
 * „Zuletzt im Ziel“: die letzten gezählten Erfassungen, neueste zuerst – je Person nur ihre letzte, denn nur die
 * lässt sich direkt zurücknehmen. Bei Rundenformaten nur aus der laufenden Runde.
 */
export function zuletztImZiel(s: RennenSicht, anzahl = 4): ZuletztImZiel[] {
  const { z } = s;
  const klassisch = s.rennen.regeln.format === 'klassisch';
  const runde = klassisch ? undefined : z.runden[z.runden.length - 1];
  const start = klassisch ? z.start : runde?.start;
  if (start === null || start === undefined || s.st.phase !== 'laeuft') return [];
  const gesehen = new Set<string>();
  const liste: ZuletztImZiel[] = [];
  for (let i = z.erfassungen.length - 1; i >= 0 && liste.length < anzahl; i--) {
    const e = z.erfassungen[i]!;
    if (e.zustand !== 'gueltig' && e.zustand !== 'bestaetigt') continue;
    if (e.zeit < start || gesehen.has(e.teilnehmer)) continue;
    gesehen.add(e.teilnehmer);
    // Zählt die Erfassung noch? (Sie kann inzwischen zurückgenommen oder korrigiert worden sein.)
    const ms = e.zeit - start;
    const zaehlt = klassisch ? (z.durchfahrten[e.teilnehmer] ?? []).includes(ms) : runde!.zeiten[e.teilnehmer] === ms;
    if (!zaehlt) continue;
    const p = s.rennen.teilnehmer.find(x => x.id === e.teilnehmer);
    if (p) liste.push({ erfassung: e.id, teilnehmer: p.id, name: p.name, zeit: fmtZeit(sek(ms)) });
  }
  return liste;
}

/** Offene Erfassung: wie lange die Runde der Person im Moment der Erfassung lief (Sekunden) und in welcher Runde. */
export function offeneAngaben(s: RennenSicht, e: ErfassungsStand): { seitSek: number; runde: number | null } {
  const { z } = s;
  if (s.rennen.regeln.format === 'klassisch') {
    const sp = z.durchfahrten[e.teilnehmer] ?? [];
    const beginn = (z.start ?? e.zeit) + (sp.length ? sp[sp.length - 1]! : 0);
    return { seitSek: Math.max(0, sek(e.zeit - beginn)), runde: rundenSoll(s.rennen.regeln) > 1 ? sp.length + 1 : null };
  }
  const runde = z.runden[z.runden.length - 1];
  return { seitSek: runde ? Math.max(0, sek(e.zeit - runde.start)) : 0, runde: z.runden.length || null };
}

/** Wer ist noch unterwegs? (für die Rückfrage vor „Rennen beenden“) */
export function nochUnterwegs(s: RennenSicht): Teilnehmer[] {
  const imZiel = new Set(s.st.imZiel ?? []);
  return s.rennen.teilnehmer.filter(p => (s.st.aktive ?? []).includes(p.id) && !imZiel.has(p.id));
}

/** Zeile der Wertung zu einer Person. */
export const zeileVon = (s: RennenSicht, id: string): Zeile | undefined => s.W.zeilen.find(r => r.teilnehmer.id === id);
