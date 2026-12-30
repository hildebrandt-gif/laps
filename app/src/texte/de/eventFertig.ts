// Abschluss des Assistenten (design/screens/EventFertig)
import { startabstand } from './assistentStrecke';

const runden = (n: number) => (n === 1 ? '1 Runde' : `${n} Runden`);
const minuten = (n: string) => (n === '1' ? '1 Minute' : `${n} Minuten`);
const a = (laenge: string) => (laenge ? ` à ${laenge}` : '');

export const eventFertig = {
  marke: 'Fertig · Dein Event ist gespeichert',
  /** Überschrift in zwei Zeilen */
  titel: ['Dein Rennen', 'steht!'],

  /* Zusammenfassung in einem Satz: „Freitag, 4. Dezember, 18:30, Ort · 14 Leute laufen Pace Up mit 4 Runden à 2,19 km. Regel.“ */
  datum: (wochentag: string, tag: number, monat: string, jahr?: number) => `${wochentag}, ${tag}. ${monat}${jahr ? ' ' + jahr : ''}`,
  /** Startzeit, wenn kein Datum davorsteht */
  uhrzeit: (zeit: string) => `${zeit} Uhr`,
  /** Wer läuft – der Formatname folgt direkt danach. */
  wer: (n: number, kinder: number) => {
    if (n === 0) return 'Noch ohne Teilnehmer:';
    if (n === 1) return kinder ? '1 Kind läuft' : '1 Person läuft';
    return kinder ? `${n} Leute, davon ${kinder === 1 ? '1 Kind' : kinder + ' Kinder'}, laufen` : `${n} Leute laufen`;
  },
  /** Wort vor dem Formatnamen, wenn Teilnehmer davorstehen („laufen ein Classic Race“) */
  artikel: { klassisch: 'ein', 'pace-up': '', 'last-one-standing': '', 'pace-race': 'ein', schaetzlauf: 'ein', spendenlauf: 'einen', stoppuhr: '' },
  /** Strecke und Regeln – stehen direkt hinter dem Formatnamen. Ohne eingetragene Länge (leer) entfällt sie. */
  strecke: {
    strecke: (laenge: string) => (laenge ? `über ${laenge}` : ''),
    runden: (n: number, laenge: string) => `über ${runden(n)}${a(laenge)}`,
    zeit: (min: string, laenge: string) => `über ${minuten(min)}${laenge ? ` mit Runden à ${laenge}` : ''}`,
    paceUp: (n: number, laenge: string) => `mit ${runden(n)}${a(laenge)}`,
    paceRace: (laenge: string) => (laenge ? `mit Runden à ${laenge}` : ''),
    /** Spendenlauf ohne feste Zeit („Bis ich beende“) */
    offen: (laenge: string) => (laenge ? `mit Runden à ${laenge}` : '')
  },
  /** Die Regel in einem Satz, passend zur Wertungsart */
  regel: {
    strecke: 'Wer zuerst im Ziel ist, gewinnt.',
    runden: 'Wer zuerst im Ziel ist, gewinnt.',
    zeit: 'Wer die meisten Runden schafft, gewinnt.',
    paceUp: 'Jede Runde muss schneller sein als die davor.',
    spendenlauf: 'Jede Runde zählt für den guten Zweck.',
    /** tempo: nötiges Tempo in Runde 1 (min/km), leer ohne Rundenlänge */
    paceRace: (limit: string, tempo: string, kuerzer: number) => `Das Limit beginnt bei ${limit}${tempo ? ` (schneller als ${tempo} min/km)` : ''} und wird jede Runde ${kuerzer} s kürzer.`,
    /** Last One Standing: sek = Startabstand in Sekunden */
    los: (sek: number, tempo: string) => `${sek === 60 ? 'Jede Minute' : `Alle ${startabstand(sek)}`} startet eine neue Runde${tempo ? ` (schneller als ${tempo} min/km)` : ''}. Wer zu spät ist, scheidet aus.`
  },
  meter: (m: number) => `${m} m`,
  kilometer: (km: string) => `${km} km`,

  start: { titel: 'Zum Start', text: 'Rennen bereit machen und loslaufen' },
  drucken: { titel: 'Startnummern drucken', text: (n: number) => `${n} Stück mit QR-Code` },
  spaeter: { titel: 'Später weitermachen', text: 'Das Event liegt in „Meine Events“' },

  /* Startnummer rechts */
  karte: {
    titel: 'Vorschau der Startnummer',
    /** Solange niemand eingetragen ist */
    beispielNummer: '1',
    beispielName: 'Max Mustermann',
    /** „04.12.“ */
    datum: (tag: string, monat: string) => `${tag}.${monat}.`
  }
} as const;
