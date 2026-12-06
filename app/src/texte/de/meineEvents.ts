// Meine Events (design/screens/Main)
import { APP_NAME } from '../name';
import type { Abstand } from '../../app/datum';

const EINHEIT = {
  tage: ['Tag', 'Tagen'], wochen: ['Woche', 'Wochen'], monate: ['Monat', 'Monaten'], jahre: ['Jahr', 'Jahren']
} as const;

export const meineEvents = {
  untertitel: 'Meine Events',
  beta: 'Beta',
  neuesEvent: 'Neues Event',
  /** „heute“, „morgen“, „in 3 Tagen“, „vor 2 Wochen“ – aus dem Datum berechnet */
  abstand: (a: Abstand): string => {
    if (a.art === 'heute' || a.art === 'morgen' || a.art === 'gestern') return a.art;
    return `${a.art} ${a.zahl} ${EINHEIT[a.einheit][a.zahl === 1 ? 0 : 1]}`;
  },
  datumOffen: 'Datum offen',
  held: {
    naechstes: 'Nächstes Event',
    laeuft: 'Läuft gerade',
    laeuftRunde: (n: number) => `Läuft gerade · Runde ${n}`,
    laeuftPause: (n: number) => `Läuft gerade · Pause nach Runde ${n}`,
    rennzeit: 'Rennzeit',
    rundenzeit: 'Runde läuft seit',
    naechste: 'Nächste Runde',
    vonHand: (n: number) => `Runde ${n} · Start von Hand`,
    noch: 'Noch',
    unterwegs: 'Unterwegs',
    unterwegsText: (n: number, von: number) => `${n} von ${von}`,
    vorbereitung: (schritt: number) => `In Vorbereitung · Schritt ${schritt} von 4`,
    wann: 'Wann',
    strecke: 'Strecke',
    dabei: 'Dabei',
    streckeOffen: 'noch offen',
    niemand: 'noch niemand',
    dabeiText: (n: number, kinder: number) => (kinder ? `${n} · davon ${kinder} ${kinder === 1 ? 'Kind' : 'Kids'}` : String(n)),
    zumStart: 'Zum Start',
    fortsetzen: 'Vorbereitung fortsetzen',
    rennleitung: 'Zur Rennleitung',
    leaderboard: 'Leaderboard',
    startnummern: 'Startnummern drucken',
    einstellungen: 'Einstellungen'
  },
  kostenlos: {
    titel: 'Kostenlose Beta',
    marke: 'Beta',
    kopf: 'Alles ist freigeschaltet',
    text: `Kein Konto, keine Bezahlfunktionen – deine Rückmeldung hilft, ${APP_NAME} besser zu machen.`,
    feedback: 'Feedback senden'
  },
  alle: 'Alle Events',
  karte: {
    startbereit: 'Startbereit',
    vorbereitung: 'In Vorbereitung',
    laeuft: 'Läuft',
    laeuftJetzt: 'Rennen läuft',
    abgeschlossen: 'Abgeschlossen',
    sieg: 'Abgeschlossen · Sieg',
    nichtLesbar: 'Nicht lesbar',
    nichtLesbarText: 'Daten passen nicht zusammen',
    schritt: (schritt: number) => `Schritt ${schritt} von 4`,
    keineTeilnehmer: 'noch keine Teilnehmer',
    ohneWertung: 'ohne Wertung',
    runden: (n: number) => (n === 1 ? '1 Runde' : `${n} Runden`),
    zumStart: 'Zum Start',
    fortsetzen: 'Fortsetzen',
    rennleitung: 'Rennleitung',
    ergebnis: 'Ergebnis',
    einstellungen: 'Einstellungen',
    oeffnen: 'Öffnen'
  },
  /** Strecke und Regeln in einer Zeile */
  mal: (n: number, laenge: string) => `${n} × ${laenge}`,
  minuten: (min: number, laenge: string) => (laenge ? `${min} min · ${laenge}` : `${min} min`),
  /** Pace Race: Die Rundenzahl steht nicht fest */
  rundenA: (laenge: string) => `Runden à ${laenge}`,
  fuss: { sicherungLaden: 'Sicherung laden', bausteine: 'Design-Bausteine ansehen' }
} as const;
