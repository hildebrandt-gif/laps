/*
  Was die Rennansichten zeigen, aus dem Stand des Rennens berechnet: die Zeile über der Uhr, der Stand jeder
  Kachel, „Zuletzt im Ziel“ und die Angaben zu offenen Erfassungen. Reine Funktionen, mit Tests abgesichert.
  Race Control, Leaderboard und Urkunden verwenden dieselbe Rennlogik; hier wird nur beschriftet.
*/
import { aufloesungVon, fmtLimit, fmtPace, fmtZeit, glatt, mitAusscheiden, nachStartnummer, rundenSoll, sek, startartVon, startzeitVon, stoppuhrEinzeln, welleDer, wertungsart, mitDurchfahrten } from '../rennlogik';
import type { ErfassungsStand, Quelle, Regeln, Teilnehmer, Zeile } from '../rennlogik';

/** Millisekunden → gewertete Zeit (der Verlauf nennt sie unten kurz „sek“, in der Auflösung des Events) */
const sekIn = sek;
import { t } from '../texte/de';
import type { RennenSicht } from './useRennen';
import { streckeText } from './uebersicht';
import { laengeText } from './zahl';

const tx = t.rennen;

/** Zeile über der großen Uhr, z. B. „Pace Up · Runde 2 von 4 · 2,19 km“ oder „Classic Race · 5 km“. */
export function kopfZeile(regeln: Regeln, runde?: number, kurz = false): string {
  const format = t.formate[regeln.format].name;
  // Stoppuhr auf dem Smartphone: nur die Länge („Stoppuhr · 400 m“)
  if (kurz && regeln.format === 'stoppuhr') return tx.kopf.einfach(format, regeln.rundenKm > 0 ? laengeText(regeln.rundenKm) : '');
  if (regeln.format === 'pace-up') return tx.kopf.runde(format, (runde ?? 0) + 1, regeln.runden, laengeText(regeln.rundenKm));
  if (mitAusscheiden(regeln.format) && runde !== undefined) return tx.kopf.rundeOffen(format, runde + 1, laengeText(regeln.rundenKm));
  return tx.kopf.einfach(format, streckeText(regeln));
}

/** Limit mit dem nötigen Tempo: „Limit 6:00 · 5:00 min/km“; mit schneller: „Limit 5:30 · schneller als 4:35 min/km“. */
export function limitText(regeln: Regeln, limitSek: number, schneller = false): string {
  const tempo = regeln.rundenKm > 0 ? fmtPace(limitSek, regeln.rundenKm) : '';
  return (schneller ? tx.limit.schneller : tx.limit.tempo)(fmtLimit(limitSek), tempo);
}

/** Limit in Teilen („Limit “, „6:00“, „ · 5:00 min/km“), damit die Ansicht die Zahl hervorheben kann. */
export function limitTeile(regeln: Regeln, limitSek: number, schneller = false): { vor: string; limit: string; nach: string } {
  return tx.limit.teile(fmtLimit(limitSek), regeln.rundenKm > 0 ? fmtPace(limitSek, regeln.rundenKm) : '', schneller);
}

/** Abstand einer Rundenzeit zum Limit: „−1:13“ unter dem Limit, „+0:14“ darüber, „±0:00“ genau im Limit. */
export function abstandZumLimit(sekunden: number, limitSek: number): string {
  const d = sekunden - limitSek;
  return (d > 0 ? '+' : d < 0 ? '−' : '±') + fmtLimit(Math.abs(d));
}

/** „weiter“: Pace Race in der Pause – steht für die nächste Runde am Start; „wartet“: Wellen- und Einzelstart, noch nicht gestartet */
export type KachelArt = 'unterwegs' | 'im-ziel' | 'raus' | 'weiter' | 'wartet';
export interface KachelStand {
  art: KachelArt;
  text: string;
  /** Kurztext für das Smartphone („✓ 03:38“, „03:53 · Strafe“); fehlt er, gilt `text` */
  kurz?: string;
  /** Kürzester Text für kompakte Kacheln: nur die Zeit („✓ 03:41“); fehlt er, gilt `text` */
  knapp?: string;
  /** Es gibt eine offene Erfassung für diese Person (zählt noch nicht). */
  offen: boolean;
  /** Pace Up: in dieser Runde nicht schneller als in der davor */
  nichtSchneller?: boolean;
  /** Pace Race: in der gerade abgeschlossenen Runde ausgeschieden (eine Pause lang hervorgehoben) */
  frisch?: boolean;
  /** Wellenstart: die Welle der Person */
  welle?: number;
}

/** Startzeitpunkt, ab dem die Durchfahrten einer Person zählen: beim Wellen- und Einzelstart ihr eigener. */
const startDer = (s: RennenSicht, id: string): number | null => (startartVon(s.rennen.regeln) === 'gemeinsam' ? s.z.start : startzeitVon(s.rennen, id));

/**
 * Stand einer Person für ihre Kachel in Race Control. Schätzlauf: Sind die Zeiten verdeckt (`zeiten` = false), steht
 * nur „unterwegs“ oder „✓ im Ziel“ da; eingeblendet die Prognose bzw. Zeit und Prognose.
 * Wellen- und Einzelstart: Wer noch nicht gestartet ist, wartet; laufen mehrere Wellen, nennt die Kachel die Welle.
 */
export function kachelStand(s: RennenSicht, p: Teilnehmer, zeiten = true): KachelStand {
  const stand = standOhneStart(s, p, zeiten);
  const startart = startartVon(s.rennen.regeln);
  if (startart === 'gemeinsam' || s.st.phase !== 'laeuft' || stand.art === 'raus') return stand;
  // (Einzelstart mit Countdown: Bis zum Startsignal steht die Person weiter am Start.)
  const gestartet = startzeitVon(s.rennen, p.id) !== null && s.st.startet?.[p.id] === undefined;
  // Stoppuhr, einzeln gestartet: Wer wieder am Start steht, behält seine Zahlen („3 Runden · zuletzt 0:12“); ohne Zeit „am Start“
  if (stoppuhrEinzeln(s.rennen.regeln)) {
    if (gestartet) return stand;
    const wartet = t.startarten.rennen.einzeln.kachel.wartet;
    return (zeileVon(s, p.id)?.runden ?? 0) > 0 ? { ...stand, art: 'wartet' } : { art: 'wartet', text: wartet, offen: false };
  }
  if (startart === 'einzeln') return gestartet ? stand : { art: 'wartet', text: t.startarten.rennen.einzeln.kachel.wartet, offen: false };
  const tw = t.startarten.rennen.kachel;
  const welle = welleDer(s.rennen, p.id);
  if (!gestartet) return { art: 'wartet', text: tw.wartet(welle), offen: false, welle };
  const mehrere = (s.st.wellen ?? []).filter(w => w.start !== null).length > 1;
  return { ...stand, welle, ...(mehrere && stand.art === 'unterwegs' && stand.text === tx.control.kachel.unterwegs ? { text: tw.unterwegs(welle) } : {}) };
}

function standOhneStart(s: RennenSicht, p: Teilnehmer, zeiten: boolean): KachelStand {
  const k = tx.control.kachel;
  const { z, st } = s;
  const regeln = s.rennen.regeln;
  const offen = st.offen.some(e => e.teilnehmer === p.id);
  const zeile = s.W.zeilen.find(r => r.teilnehmer.id === p.id);
  if (z.dns[p.id]) return { art: 'raus', text: k.nichtAngetreten, offen: false };
  const mitOffen = (stand: KachelStand): KachelStand => (offen && stand.art === 'unterwegs' ? { ...stand, text: k.offen } : stand);

  // Stoppuhr: niemand ist „im Ziel“ – jede Kachel nennt die Zahl der Zeiten und die letzte („5 Runden · zuletzt 1:53“)
  if (regeln.format === 'stoppuhr') {
    const ks = t.stoppuhr.rennen.kachel, e = regeln.einheit ?? 'runden';
    const n = zeile?.runden ?? 0;
    const letzte = n ? fmtLimit(zeile!.abschnitte[n - 1]?.sek ?? 0, aufloesungVon(regeln)) : '';
    return { art: 'unterwegs', text: ks.gross(e, n, letzte), kurz: ks.kurz(e, n, letzte), knapp: ks.knapp(n, letzte), offen };
  }

  if (mitDurchfahrten(regeln.format)) {
    if (z.raus[p.id] !== undefined) return { art: 'raus', text: k.aufgegeben, offen };
    const sp = z.durchfahrten[p.id] ?? [];
    const soll = rundenSoll(regeln);
    if (regeln.format === 'schaetzlauf') {
      const c = t.schaetzlauf.control;
      const eigene = regeln.schaetzung !== 'gemeinsam';
      const prognose = zeile?.prognose != null ? fmtLimit(zeile.prognose) : null;
      if (sp.length >= soll) {
        if (!zeiten) return { art: 'im-ziel', text: c.imZiel, offen };
        const zeit = fmtZeit(sek(sp[sp.length - 1]!));
        return { art: 'im-ziel', text: !eigene ? k.imZiel(zeit) : prognose ? c.imZielMit(zeit, prognose) : c.imZielOhne(zeit), kurz: k.imZiel(zeit), knapp: k.imZiel(zeit), offen };
      }
      return mitOffen({ art: 'unterwegs', text: zeiten && eigene ? (prognose ? c.prognose(prognose) : c.ohnePrognose) : k.unterwegs, offen });
    }
    const a = aufloesungVon(regeln);
    if (sp.length >= soll) return { art: 'im-ziel', text: k.imZiel(fmtZeit(sek(sp[sp.length - 1]!, a), a)), offen };
    if (wertungsart(regeln) === 'zeit') return mitOffen({ art: 'unterwegs', text: k.runden(sp.length), offen });
    return mitOffen({ art: 'unterwegs', text: soll > 1 ? k.runde(sp.length + 1, soll) : k.unterwegs, offen });
  }

  // Pace Race: „✓ 04:47 · −1:13“ (Abstand zum Limit), „raus in Runde 4“, „aufgegeben“, in der Pause „weiter · 5 Runden“
  if (mitAusscheiden(regeln.format)) {
    const pr = tx.paceRace.kachel;
    const r = st.runde;
    const ruht = st.phase !== 'laeuft';
    const aus = zeile?.aus;
    if (aus) return { art: 'raus', text: aus.grund === 'aufgabe' ? k.aufgegeben : pr.raus(aus.runde + 1), offen, frisch: st.phase === 'pause' && r !== undefined && aus.runde >= r };
    if (r === undefined) return { art: 'unterwegs', text: k.unterwegs, offen };
    if (ruht) return { art: 'weiter', text: (st.phase === 'beendet' ? pr.geschafft : pr.weiter)(zeile?.runden ?? 0), offen: false };
    const a = zeile?.abschnitte[r];
    if (a?.sek !== undefined) return { art: 'im-ziel', text: pr.imZiel(fmtZeit(a.sek), abstandZumLimit(a.sek, st.limit ?? a.limit ?? a.sek)), knapp: k.imZiel(fmtZeit(a.sek)), offen };
    return mitOffen({ art: 'unterwegs', text: k.unterwegs, offen });
  }

  // Rundenformate: Stand in der laufenden bzw. zuletzt gelaufenen Runde
  const a = st.runde !== undefined ? zeile?.abschnitte[st.runde] : undefined;
  const aw = zeile?.status === 'ausser-wertung' ? ' · ' + k.ausserWertung : '';
  if (!a) return mitOffen({ art: 'unterwegs', text: k.unterwegs + aw, offen });
  if (a.zustand === 'pause') return { art: 'raus', text: k.setztAus, offen };
  if (a.zustand === 'raus' || a.zustand === 'gestoppt' || a.zustand === 'zu-spaet') return { art: 'raus', text: regeln.format === 'pace-up' ? k.fertig : k.aufgegeben, offen };
  if (a.sek !== undefined) {
    const zeit = fmtZeit(a.sek);
    if (a.vergleich === 'schneller') return { art: 'im-ziel', text: k.schneller(zeit) + aw, kurz: k.imZiel(zeit), knapp: k.imZiel(zeit), offen };
    if (a.vergleich === 'nicht-schneller') return { art: 'im-ziel', text: k.nichtSchneller(zeit) + aw, kurz: k.nichtSchnellerKurz, knapp: k.imZiel(zeit), offen, nichtSchneller: true };
    return { art: 'im-ziel', text: k.imZiel(zeit) + aw, offen };
  }
  return mitOffen({ art: 'unterwegs', text: k.unterwegs + aw, offen });
}

/** Pace Race, Runde abgeschlossen: wer weiter ist, wer ausgeschieden ist und seit wann die Pause läuft. */
export interface PaceRacePause {
  /** die abgeschlossene Runde (0 = erste) */
  runde: number;
  weiter: number;
  raus: number;
  /** Namen derer, die beim Zielschluss nicht (rechtzeitig) zurück waren */
  nichtZurueck: string[];
  /** Namen derer, die in oder nach dieser Runde aufgegeben haben */
  aufgegeben: string[];
  /** Zeitpunkt, an dem die Runde abgeschlossen war: der Zielschluss oder, wenn alle vorher zurück waren, der letzte Zieleinlauf */
  seit: number;
}

export function paceRacePause(s: RennenSicht): PaceRacePause | null {
  const { st, z } = s;
  const r = st.runde;
  const runde = r === undefined ? undefined : z.runden[r];
  if (r === undefined || !runde || st.phase === 'laeuft' || st.phase === 'bereit') return null;
  const frisch = s.W.zeilen.filter(zeile => zeile.aus && zeile.aus.runde >= r).sort((a, b) => nachStartnummer(a.teilnehmer, b.teilnehmer));
  const aktive = st.aktive ?? [];
  const alleZurueck = aktive.every(id => runde.zeiten[id] !== undefined);
  return {
    runde: r,
    weiter: s.W.zeilen.filter(zeile => !zeile.aus && zeile.status !== 'nicht-angetreten' && !z.dns[zeile.teilnehmer.id]).length,
    raus: frisch.length,
    nichtZurueck: frisch.filter(zeile => zeile.aus!.grund === 'zeit').map(zeile => zeile.teilnehmer.name),
    aufgegeben: frisch.filter(zeile => zeile.aus!.grund === 'aufgabe').map(zeile => zeile.teilnehmer.name),
    seit: alleZurueck && aktive.length ? runde.start + Math.max(...aktive.map(id => runde.zeiten[id]!)) : st.zielschlussUm ?? runde.start
  };
}

export interface ZuletztImZiel { erfassung: string; teilnehmer: string; name: string; zeit: string; /** Zeitpunkt der Erfassung */ um: number }

/**
 * „Zuletzt im Ziel“: die letzten gezählten Erfassungen, neueste zuerst – je Person nur ihre letzte, denn nur die
 * lässt sich direkt zurücknehmen. Bei Rundenformaten nur aus der laufenden Runde.
 */
export function zuletztImZiel(s: RennenSicht, anzahl = 4): ZuletztImZiel[] {
  const { z } = s;
  const klassisch = mitDurchfahrten(s.rennen.regeln.format);
  const stoppuhr = s.rennen.regeln.format === 'stoppuhr';
  const runde = klassisch ? undefined : z.runden[z.runden.length - 1];
  const rundenStart = klassisch ? z.start : runde?.start;
  if (rundenStart === null || rundenStart === undefined || s.st.phase !== 'laeuft') return [];
  const gesehen = new Set<string>();
  const liste: ZuletztImZiel[] = [];
  if (stoppuhrEinzeln(s.rennen.regeln)) {
    // Einzeln gestartet: die zuletzt festgehaltene Zeit jeder Person, die wieder am Start steht. Läuft schon ihr nächster
    // Versuch, steht stattdessen dessen Start in „Zuletzt“ (startsZuletzt) – die Zeit davor wird im Korrekturmodus gelöscht.
    for (let i = z.erfassungen.length - 1; i >= 0 && liste.length < anzahl; i--) {
      const e = z.erfassungen[i]!;
      if ((e.zustand !== 'gueltig' && e.zustand !== 'bestaetigt') || gesehen.has(e.teilnehmer)) continue;
      gesehen.add(e.teilnehmer);
      const um = z.stopps?.[e.teilnehmer] ?? [];
      if (z.starts?.[e.teilnehmer] !== undefined || um[um.length - 1] !== e.zeit) continue;
      const p = s.rennen.teilnehmer.find(x => x.id === e.teilnehmer);
      if (p) liste.push({ erfassung: e.id, teilnehmer: p.id, name: p.name, zeit: fmtLimit(zeileVon(s, p.id)?.abschnitte[um.length - 1]?.sek ?? 0, aufloesungVon(s.rennen.regeln)), um: e.zeit });
    }
    return liste;
  }
  for (let i = z.erfassungen.length - 1; i >= 0 && liste.length < anzahl; i--) {
    const e = z.erfassungen[i]!;
    if (e.zustand !== 'gueltig' && e.zustand !== 'bestaetigt') continue;
    // Classic Race, Schätzlauf, Spendenlauf: Gezählt wird ab dem eigenen Start (Wellen- und Einzelstart)
    const start = klassisch ? startDer(s, e.teilnehmer) : rundenStart;
    if (start === null || e.zeit < start || gesehen.has(e.teilnehmer)) continue;
    gesehen.add(e.teilnehmer);
    // Zählt die Erfassung noch? (Sie kann inzwischen zurückgenommen oder korrigiert worden sein.)
    const ms = e.zeit - start;
    const zaehlt = klassisch ? (z.durchfahrten[e.teilnehmer] ?? []).includes(ms) : runde!.zeiten[e.teilnehmer] === ms;
    if (!zaehlt) continue;
    const p = s.rennen.teilnehmer.find(x => x.id === e.teilnehmer);
    // Stoppuhr: Es steht die Zeit dieser Runde da, nicht die Zeit seit dem Start („Mia 1:53“)
    const a = aufloesungVon(s.rennen.regeln);
    const zeit = stoppuhr ? fmtLimit(zeileVon(s, e.teilnehmer)?.abschnitte[(z.durchfahrten[e.teilnehmer] ?? []).indexOf(ms)]?.sek ?? 0, a) : fmtZeit(sek(ms, a), a);
    if (p) liste.push({ erfassung: e.id, teilnehmer: p.id, name: p.name, zeit, um: e.zeit });
  }
  return liste;
}

/** Offene Erfassung: wie lange die Runde der Person im Moment der Erfassung lief (Sekunden) und in welcher Runde. */
export function offeneAngaben(s: RennenSicht, e: ErfassungsStand): { seitSek: number; runde: number | null } {
  const { z } = s;
  if (mitDurchfahrten(s.rennen.regeln.format)) {
    const sp = z.durchfahrten[e.teilnehmer] ?? [];
    const beginn = (startDer(s, e.teilnehmer) ?? e.zeit) + (sp.length ? sp[sp.length - 1]! : 0);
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

/* ---------- Korrekturmodus ---------- */

/** Stand einer Person im Korrekturmodus: für den Filter, die Zeile in der Personenliste und (ohne Haken) für die Karte. */
export interface KorrekturStand { art: 'unterwegs' | 'im-ziel' | 'raus'; text: string; karte: string }

/**
 * Wie auf der Kachel in Race Control, nur ausgeschrieben: „unterwegs · Runde 3“, „✓ im Ziel · 06:41“, „nicht angetreten“.
 * Bei einer einzelnen Strecke ohne Runde; Pace Up und Pace Race nennen die laufende Runde und die Zeit dieser Runde.
 */
export function korrekturStand(s: RennenSicht, p: Teilnehmer): KorrekturStand {
  const ks = tx.korrektur.stand;
  const { z, st } = s;
  const regeln = s.rennen.regeln;
  const stand = kachelStand(s, p);
  const klassisch = mitDurchfahrten(regeln.format);
  const zeile = zeileVon(s, p.id);
  const aw = !klassisch && zeile?.status === 'ausser-wertung' ? ' · ' + tx.control.kachel.ausserWertung : '';
  const gleich = (art: KorrekturStand['art'], text: string): KorrekturStand => ({ art, text, karte: text });
  // Stoppuhr: Es gibt kein „unterwegs“ und kein „im Ziel“ – überall steht dasselbe wie auf der Kachel
  if (regeln.format === 'stoppuhr') return gleich('unterwegs', stand.text);

  if (stand.art === 'unterwegs') {
    if (stand.text === tx.control.kachel.offen) return gleich('unterwegs', ks.offen);
    if (st.phase !== 'laeuft') return gleich('unterwegs', stand.text);
    const runde = klassisch
      ? (rundenSoll(regeln) > 1 ? (z.durchfahrten[p.id]?.length ?? 0) + 1 : null)
      : st.runde !== undefined ? st.runde + 1 : null;
    return gleich('unterwegs', (runde ? ks.unterwegsRunde(runde) : ks.unterwegs) + aw);
  }
  if (stand.art === 'im-ziel') {
    const sp = z.durchfahrten[p.id] ?? [];
    const ms = klassisch ? sp[sp.length - 1] : undefined;
    const a = aufloesungVon(regeln);
    const sekunden = ms !== undefined ? sek(ms, a) : st.runde !== undefined ? zeile?.abschnitte[st.runde]?.sek : undefined;
    if (sekunden === undefined) return gleich('im-ziel', stand.text);
    const zeit = fmtZeit(sekunden, a);
    return { art: 'im-ziel', text: ks.imZiel(zeit) + aw, karte: (klassisch && sp.length > 1 ? ks.karteImZielRunden(sp.length, zeit) : ks.karteImZiel(zeit)) + aw };
  }
  // Pace Race zwischen den Runden („weiter · 5 Runden“) zählt hier zu „Im Ziel“
  return gleich(stand.art === 'weiter' ? 'im-ziel' : 'raus', stand.text);
}

/**
 * Eine Zeile im Erfassungsverlauf des Korrekturmodus: entweder ein gezählter Zieleinlauf, so wie er jetzt gilt
 * (also auch nach Korrekturen), oder eine Erfassung, die nicht zählt (offen, abgelehnt, verworfen, zurückgenommen).
 * Nichts geht verloren: Was nicht zählt, lässt sich von hier aus nachträglich werten.
 */
export type VerlaufZeile = {
  schluessel: string;
  teilnehmer: Teilnehmer;
  zeitpunkt: number;
  /** Rundenzeit in ganzen Sekunden; bei nicht gezählten Erfassungen die Zeit, die die Runde gehabt hätte */
  sek: number;
  /** nur Classic Race mit mehreren Runden: Rennzeit in ganzen Sekunden beim Zieleinlauf bzw. bei der Erfassung (nur Anzeige) */
  rennzeit?: number;
  /** Erfassungsweg; null, wenn die Zeit von Hand eingetragen oder korrigiert wurde */
  quelle: Quelle | null;
} & ({ art: 'einlauf'; /** 0 = erste Runde bzw. Durchfahrt */ runde: number } | { art: 'erfassung'; erfassung: ErfassungsStand });

const zaehlt = (e: ErfassungsStand): boolean => e.zustand === 'gueltig' || e.zustand === 'bestaetigt';

/** Erfassungsverlauf, neueste zuerst. Grundlage der Zieleinläufe ist der aktuelle Stand, nicht die Liste der Erfassungen. */
export function korrekturVerlauf(s: RennenSicht): VerlaufZeile[] {
  const { z } = s;
  const klassisch = mitDurchfahrten(s.rennen.regeln.format);
  // Zeiten in der Auflösung des Events (Zehntel nur beim Classic Race und bei der Stoppuhr)
  const a = aufloesungVon(s.rennen.regeln);
  const sek = (ms: number): number => sekIn(ms, a);
  /** Millisekunden, abgerundet auf die Auflösung */
  const ab = (ms: number): number => Math.round(sek(ms) * 1000);
  const wer = new Map(s.rennen.teilnehmer.map(p => [p.id, p]));
  const quelle = (id: string, zeitpunkt: number) => z.erfassungen.find(e => e.teilnehmer === id && e.zeit === zeitpunkt && zaehlt(e))?.quelle ?? null;
  const liste: VerlaufZeile[] = [];
  // Classic Race mit mehreren Runden: zur Rundenzeit kommt die Rennzeit dazu – die Uhr, nach der der Verlauf sortiert ist
  // (Wellen- und Einzelstart: die Uhr der Person, ab ihrem eigenen Start)
  const rennzeit = (id: string, zeitpunkt: number) => { const start = startDer(s, id); return klassisch && start !== null && rundenSoll(s.rennen.regeln) > 1 ? { rennzeit: sek(zeitpunkt - start) } : {}; };
  const einlauf = (p: Teilnehmer, runde: number, sekunden: number, zeitpunkt: number) =>
    liste.push({ art: 'einlauf', schluessel: `${p.id}/${runde}`, teilnehmer: p, runde, sek: sekunden, zeitpunkt, ...rennzeit(p.id, zeitpunkt), quelle: quelle(p.id, zeitpunkt) });

  const stoppuhr = s.rennen.regeln.format === 'stoppuhr';
  const einzeln = stoppuhrEinzeln(s.rennen.regeln);
  const durchgaenge = s.st.durchgaenge ?? [];
  if (einzeln) {
    // Einzeln gestartet: Jede Zeit steht mit dem Zeitpunkt ihres Stopps da; eine gemeinsame Uhr gibt es nicht.
    if (z.start === null) return [];
    for (const zeile of s.W.zeilen) {
      zeile.abschnitte.forEach((a, i) => {
        const zeitpunkt = a?.um ?? z.start!;
        liste.push({ art: 'einlauf', schluessel: `${zeile.teilnehmer.id}/${i}`, teilnehmer: zeile.teilnehmer, runde: i, sek: a?.sek ?? 0, zeitpunkt, quelle: quelle(zeile.teilnehmer.id, zeitpunkt) });
      });
    }
  } else if (stoppuhr) {
    // Stoppuhr: Jede Zeit zählt ab der vorigen Zeit der Person oder ab dem Start ihres Durchgangs; daneben steht die Uhr des Durchgangs.
    const start = z.start;
    if (start === null) return [];
    for (const zeile of s.W.zeilen) {
      const sp = z.durchfahrten[zeile.teilnehmer.id] ?? [];
      zeile.abschnitte.forEach((a, i) => {
        const zeitpunkt = start + (sp[i] ?? 0);
        liste.push({ art: 'einlauf', schluessel: `${zeile.teilnehmer.id}/${i}`, teilnehmer: zeile.teilnehmer, runde: i, sek: a?.sek ?? 0, zeitpunkt, rennzeit: a?.kumuliert ?? 0, quelle: quelle(zeile.teilnehmer.id, zeitpunkt) });
      });
    }
  } else if (klassisch) {
    if (z.start === null) return [];
    for (const [id, sp] of Object.entries(z.durchfahrten)) {
      const p = wer.get(id);
      const start = startDer(s, id);
      if (p && start !== null) sp.forEach((ms, i) => einlauf(p, i, glatt(sek(ms) - (i ? sek(sp[i - 1]!) : 0)), start + ms));
    }
  } else {
    z.runden.forEach((runde, r) => {
      for (const [id, ms] of Object.entries(runde.zeiten)) {
        const p = wer.get(id);
        if (p) einlauf(p, r, sek(ms), runde.start + ms);
      }
    });
  }

  for (const e of z.erfassungen) {
    // Was nicht zählt (offen, doppelt erfasst, verworfen, zurückgenommen, abgelehnt), steht immer dabei (Teilpaket 2.18).
    if (zaehlt(e)) continue;
    const p = wer.get(e.teilnehmer);
    if (!p) continue;
    let beginn: number | null = null;
    let uhr: { rennzeit?: number } | null = null;
    if (einzeln) {
      // die Zeit, die diese Erfassung gehabt hätte: ab dem Start des Versuchs, der in diesem Moment lief (sonst 0:00)
      const lief = z.starts?.[e.teilnehmer];
      const sp = z.durchfahrten[e.teilnehmer] ?? [], um = z.stopps?.[e.teilnehmer] ?? [];
      const i = um.findIndex((stopp, n) => stopp - (sp[n] ?? 0) <= e.zeit && e.zeit <= stopp);
      beginn = lief !== undefined && lief <= e.zeit ? lief : i >= 0 ? um[i]! - sp[i]! : e.zeit;
      uhr = {};
    } else if (stoppuhr && z.start !== null) {
      // die Zeit, die diese Erfassung gehabt hätte: ab der letzten gezählten Zeit davor oder ab dem Start ihres Durchgangs
      const durchgang = durchgaenge.filter(d => d <= e.zeit).at(-1) ?? z.start;
      const davor = (z.durchfahrten[e.teilnehmer] ?? []).map(ms => z.start! + ms).filter(x => x < e.zeit && x >= durchgang).at(-1);
      beginn = davor !== undefined ? durchgang + ab(davor - durchgang) : durchgang;
      uhr = { rennzeit: sek(e.zeit - durchgang) };
    } else if (klassisch) {
      // Wellen- und Einzelstart: Eine Erfassung vor dem eigenen Start hat keine Laufzeit – sie steht mit 0:00 im Verlauf.
      const start = startDer(s, e.teilnehmer) ?? e.zeit;
      const davor = (z.durchfahrten[e.teilnehmer] ?? []).filter(ms => start + ms < e.zeit);
      // eine einzelne Strecke: die Rennzeit (wie beim Zieleinlauf darüber), sonst die Zeit seit der letzten gezählten Runde
      beginn = Math.min(e.zeit, start + (davor.length && rundenSoll(s.rennen.regeln) > 1 ? ab(davor[davor.length - 1]!) : 0));
    } else {
      for (const runde of z.runden) if (runde.start <= e.zeit) beginn = runde.start;
    }
    if (beginn === null || e.zeit < beginn) continue;
    liste.push({ art: 'erfassung', schluessel: e.id, teilnehmer: p, erfassung: e, sek: sek(e.zeit - beginn), zeitpunkt: e.zeit, ...(uhr ?? rennzeit(e.teilnehmer, e.zeit)), quelle: e.quelle });
  }
  return liste.sort((a, b) => b.zeitpunkt - a.zeitpunkt || a.teilnehmer.name.localeCompare(b.teilnehmer.name, 'de'));
}
