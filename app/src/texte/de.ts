/*
  Alle nutzerseitigen Texte an einer Stelle (docs/05, Abschnitt 7).
  Eigennamen wie „Pace Up“ bleiben in jeder Sprache gleich. Die englische Übersetzung kommt später
  als zweite Datei mit denselben Schlüsseln.
*/
import { APP_NAME, DATEI_NAME } from './name';
import type { FormatId } from '../rennlogik';
import { appEinstellungen, proberennen } from './de/appEinstellungen';
import { assistent } from './de/assistent';
import { assistentFormat } from './de/assistentFormat';
import { assistentStrecke } from './de/assistentStrecke';
import { assistentTeilnehmer } from './de/assistentTeilnehmer';
import { assistentTestlauf } from './de/assistentTestlauf';
import { druck } from './de/druck';
import { ergebnis } from './de/ergebnis';
import { ersterStart } from './de/ersterStart';
import { eventEinstellungen } from './de/eventEinstellungen';
import { eventFertig } from './de/eventFertig';
import { formatRegeln } from './de/formatRegeln';
import { meineEvents } from './de/meineEvents';
import { rechtliches } from './de/rechtliches';
import { rennen } from './de/rennen';
import { schaetzlauf } from './de/schaetzlauf';
import { spendenlauf } from './de/spendenlauf';
import { startarten } from './de/startarten';
import { stoppuhr } from './de/stoppuhr';
import { wertungsgruppen } from './de/wertungsgruppen';

export const de = {
  app: {
    name: APP_NAME,
    /** Anfang der Dateinamen: Sicherung eines Events, Rohdaten eines nicht lesbaren Events */
    datei: { sicherung: `${DATEI_NAME}-sicherung`, rohdaten: `${DATEI_NAME}-rohdaten` },
    beta: 'BETA',
    laedt: `${APP_NAME} wird geladen …`,
    speicherFehler: {
      titel: 'Der Speicher dieses Geräts lässt sich nicht öffnen',
      text: `${APP_NAME} speichert alles auf diesem Gerät. Im privaten Modus des Browsers ist das nicht möglich. Bitte ${APP_NAME} in einem normalen Fenster oder vom Home-Bildschirm öffnen.`
    },
    zurueck: 'Meine Events',
    nameAendern: (name: string) => `${name}: Name ändern`,
    nameFeld: (name: string) => `Name von ${name}`,
    sonnenmodus: { an: 'Sonnenmodus einschalten', aus: 'Sonnenmodus ausschalten', kurzAn: '☀ Sonne', kurzAus: '☾ Dunkel' },
    update: { text: `Eine neue Version von ${APP_NAME} ist bereit.`, knopf: 'Jetzt aktualisieren' },
    offlineBereit: `${APP_NAME} ist jetzt auch ohne Internet nutzbar.`,
    abbrechen: 'Abbrechen',
    schliessen: 'Schließen'
  },

  formate: {
    'pace-up': { name: 'Pace Up', regel: 'Jede Runde schneller als deine eigene letzte – sonst gibt’s Strafzeit.' },
    klassisch: { name: 'Classic Race', regel: 'Startschuss, laufen – wer zuerst im Ziel ist, gewinnt.' },
    'last-one-standing': { name: 'Last One Standing', regel: 'Im festen Takt startet eine neue Runde. Wer zu spät ist, scheidet aus.' },
    'pace-race': { name: 'Pace Race', regel: 'Ein Limit für alle, das jede Runde kürzer wird. Wer zu langsam ist, scheidet aus.' },
    schaetzlauf: { name: 'Schätzlauf', regel: 'Zielzeit schätzen, ohne Uhr laufen. Tempo ist egal.' },
    spendenlauf: { name: 'Spendenlauf', regel: 'Runden sammeln für den guten Zweck, mit Abrechnung für die Sponsoren.' },
    stoppuhr: { name: 'Stoppuhr', regel: 'Eine Uhr für alle, jeder Tipp hält eine Zeit fest. Ohne Wertung.' }
  } satisfies Record<FormatId, { name: string; regel: string }>,

  /* Bereiche mit vielen Texten liegen als eigene Dateien im Ordner de/ */
  assistent: { ...assistent, format: assistentFormat, strecke: assistentStrecke, teilnehmer: assistentTeilnehmer, testlauf: assistentTestlauf, fertig: eventFertig },
  ersterStart,
  meineEvents,
  rechtliches,
  rennen,
  ergebnis,
  wertungsgruppen,
  schaetzlauf,
  spendenlauf,
  startarten,
  stoppuhr,
  druck,
  formatRegeln,
  eventEinstellungen,
  appEinstellungen,
  proberennen,

  events: {
    titel: 'Meine Events',
    marke: 'Alle Events',
    neu: 'Neues Event',
    leer: {
      titel: 'Dein eigener Wettkampftag',
      text: 'Lege dein erstes Event an. Alles bleibt auf diesem Gerät und wird nach jeder Eingabe gespeichert. Ein Konto ist nicht nötig.',
      knopf: 'Erstes Event anlegen'
    },
    oeffnen: 'Öffnen',
    sicherungLaden: 'Sicherung laden',
    stand: {
      'in-vorbereitung': 'In Vorbereitung',
      startbereit: 'Startbereit',
      laeuft: 'Läuft',
      abgeschlossen: 'Abgeschlossen',
      'nicht-lesbar': 'Nicht lesbar'
    },
    teilnehmer: (n: number) => (n === 1 ? '1 Teilnehmer' : `${n} Teilnehmer`),
    kinder: (n: number) => (n === 1 ? 'davon 1 Kind' : `davon ${n} Kinder`),
    ohneDatum: 'Datum offen',
    bausteine: 'Design-Bausteine ansehen'
  },

  neuesEvent: {
    titel: 'Neues Event',
    name: 'Eventname',
    namePlatzhalter: 'z. B. Lauftreff-Abend',
    format: 'Welches Wettkampfformat?',
    anlegen: 'Event anlegen',
    nameFehlt: 'Bitte einen Namen für das Event eintragen.'
  },

  event: {
    nichtGefunden: { titel: 'Dieses Event gibt es nicht mehr', text: 'Es wurde gelöscht oder liegt auf einem anderen Gerät.' },
    nichtLesbar: {
      titel: 'Dieses Event lässt sich nicht lesen',
      text: `Die gespeicherten Daten passen nicht zusammen. ${APP_NAME} verändert sie nicht. Du kannst die Rohdaten als Datei sichern.`,
      knopf: 'Rohdaten sichern'
    },
    abschnitt: { event: 'Event', format: 'Wettkampfformat', zieleingabe: 'Zieleingabe', teilnehmer: 'Teilnehmer', daten: 'Daten' },
    scanner: 'Bluetooth-Scanner',
    scannerText: 'Standardmäßig aus. Eingeschaltet hört die App auf Scans der Startnummern; Antippen und Nummerneingabe gehen immer.',
    name: 'Eventname',
    datum: 'Datum',
    ort: 'Ort',
    ortPlatzhalter: 'z. B. Sportplatz',
    formatGesperrt: 'Das Rennen hat begonnen. Das Format lässt sich nicht mehr wechseln.',
    folgt: {
      titel: 'So geht es weiter',
      text: 'Die Event-Einstellungen im neuen Aussehen, Leaderboard, Siegerehrung und Urkunden kommen mit den nächsten Teilpaketen. Bis dahin kannst du hier Angaben und Teilnehmer ändern und die Sicherung speichern.'
    },
    teilnehmerName: 'Name',
    kind: 'Kind',
    hinzufuegen: 'Hinzufügen',
    entfernen: (name: string) => `${name} entfernen`,
    keineTeilnehmer: 'Noch niemand eingetragen.',
    teilnehmerGesperrt: 'Das Rennen hat begonnen. Die Teilnehmerliste bleibt bestehen.',
    hinzugefuegt: (name: string, nr: string) => `${name} hinzugefügt · Nr. ${nr}`,
    teilnehmerNameFehlt: 'Bitte einen Namen eintragen.',
    sicherung: 'Sicherung speichern',
    sicherungText: 'Speichert das ganze Event als Datei – als Sicherheitskopie oder zum Übertragen auf ein anderes Gerät.',
    sicherungGespeichert: 'Sicherung gespeichert',
    loeschen: 'Event löschen',
    loeschenFrage: { titel: 'Event löschen?', text: (name: string) => `„${name}“ wird mit allen Teilnehmern und Zeiten von diesem Gerät gelöscht. Das lässt sich nicht rückgängig machen.`, ja: 'Löschen' },
    geloescht: (name: string) => `„${name}“ wurde gelöscht`,
    gespeichert: 'Gespeichert'
  },

  sicherung: {
    geladen: (name: string) => `Sicherung geladen: „${name}“`,
    frage: {
      titel: 'Vorhandenen Stand ersetzen?',
      text: (name: string, wann: string) => `„${name}“ gibt es auf diesem Gerät schon. Die Sicherung stammt vom ${wann}.`,
      folge: 'Ersetzen überschreibt den jetzigen Stand dieses Events mit dem der Sicherung: Zeiten, Teilnehmer und Einstellungen. Überspringen lässt es, wie es ist.',
      von: (n: number, von: number) => `Event ${n} von ${von}, die es schon gibt.`,
      ersetzen: 'Vorhandenen Stand ersetzen',
      ueberspringen: 'Überspringen'
    },
    ergebnis: {
      titel: 'Sicherung geladen',
      titelNichts: 'Nichts geändert',
      neu: 'Neu geladen',
      ersetzt: 'Ersetzt durch den Stand der Sicherung',
      uebersprungen: 'Übersprungen, auf dem Gerät unverändert',
      ok: 'Fertig'
    },
    fehler: {
      'kein-objekt': 'Diese Datei lässt sich nicht lesen.',
      'keine-sicherung': `Diese Datei ist keine Sicherung von ${APP_NAME}.`,
      'version-zu-neu': `Diese Sicherung stammt aus einer neueren Version von ${APP_NAME}. Bitte ${APP_NAME} aktualisieren.`,
      'version-unbekannt': `Diese Datei ist keine gültige Sicherung von ${APP_NAME}.`,
      sonst: 'Diese Sicherung ist beschädigt: Die Angaben passen nicht zusammen. Es wurde nichts geändert.'
    }
  },

  bausteine: {
    titel: `${APP_NAME} Stil`,
    marke: 'Design-System',
    text: 'Sportlich, ruhig, hochwertig. Wenige Flächen statt vieler Rahmen, große Zahlen in schmaler Schrift, eine Akzentfarbe für die Hauptaktion und eine eigene Farbe pro Format.',
    farben: 'Farben',
    formatfarben: 'Formatfarben',
    schrift: 'Schrift',
    schriftTitel: 'Dein Rennen steht!',
    schriftText: 'Alle starten gemeinsam. Wer zuerst im Ziel ist, gewinnt. Inter für Text, Beschriftungen und Knöpfe.',
    knoepfe: 'Knöpfe',
    weiter: 'Weiter',
    zurueck: 'Zurück',
    eingabe: 'Eingabe',
    eventname: 'Eventname',
    wertung: 'Wertung',
    wertungWahl: ['Strecke', 'Runden', 'Zeit'],
    runden: 'Runden',
    weniger: 'weniger',
    mehr: 'mehr',
    navigation: 'Navigation',
    reiter: ['Leaderboard', 'Race Control', 'Einstellungen'],
    schritte: ['Format', 'Strecke & Regeln', 'Teilnehmer', 'Testlauf'],
    schritteTitel: 'Schritte',
    marken: 'Status',
    hinweise: 'Hinweise',
    meldungZeigen: 'Meldung zeigen',
    fehlerZeigen: 'Fehler zeigen',
    rueckfrageZeigen: 'Rückfrage zeigen',
    beispielMeldung: 'Anna · Runde 1 · 09:40',
    beispielFehler: 'Unbekannte Startnummer',
    beispielFrage: { titel: 'Rennen beenden?', text: 'Noch 3 Läufer sind unterwegs.', ja: 'Rennen beenden' },
    startnummer: 'Startnummer',
    farbnamen: {
      grund: 'Grund', flaeche: 'Fläche', feld: 'Feld', 'linie-stark': 'Linie stark',
      text: 'Text', 'text-leise': 'Text leise', akzent: 'Akzent', erfolg: 'Erledigt', gold: 'Gold', gefahr: 'Gefahr'
    }
  }
} as const;

export const t = de;
