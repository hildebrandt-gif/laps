// Rennen durchführen: Event-Leiste, Rennen bereit, Countdown, Race Control, Nummerneingabe, Hinweise, Pause
// (design/screens: RennenBereit, Countdown, RaceControl, Startnummer, FehlerZuFrueh, RundenPause; design/AENDERUNGEN.md)
import type { Grund } from '../../rennlogik';

const runden = (n: number): string => (n === 1 ? '1 Runde' : `${n} Runden`);

export const rennen = {
  leiste: { titel: 'Event', leaderboard: 'Leaderboard', raceControl: 'Race Control', einstellungen: 'Einstellungen', zurueck: 'Zu Meine Events' },
  marke: {
    startbereit: 'Startbereit',
    geplant: (zeit: string) => `Startbereit · geplant ${zeit}`,
    runde: (n: number) => `Runde ${n}`,
    laeuft: 'Rennen läuft',
    pause: 'Pause',
    beendet: 'Rennen beendet',
    scannerAktiv: 'Scanner aktiv',
    offen: (n: number) => `${n} offen`
  },
  /** Zeile über der großen Zahl: Format und das Wichtigste der Strecke */
  kopf: {
    runde: (format: string, runde: number, von: number, strecke: string) => `${format} · Runde ${runde} von ${von}${strecke ? ' · ' + strecke : ''}`,
    einfach: (format: string, strecke: string) => (strecke ? `${format} · ${strecke}` : format)
  },

  bereit: {
    titel: 'Startbereit',
    dabei: (n: number) => `${n} dabei`,
    fehlen: (n: number) => (n === 1 ? '1 nicht angetreten' : `${n} nicht angetreten`),
    toeneAn: '✓ Töne an',
    toeneAus: 'Töne aus',
    scannerBereit: '✓ Scanner bereit',
    start: { runde: (n: number) => `Runde ${n}`, rennen: 'Rennen', starten: 'Starten', mitCountdown: 'Countdown ab 10 · Töne ab 3', mitCountdownStumm: 'Countdown ab 10', sofort: 'Start sofort beim Antippen' },
    hinweis: 'Wer fehlt? Person antippen: Sie gilt dann als „nicht angetreten“ und blockiert keine Runde. Noch einmal antippen nimmt es zurück.',
    suchen: 'Name oder Nummer suchen',
    amStart: '✓ am Start',
    nichtAngetreten: 'nicht angetreten',
    kachel: (name: string, fehlt: boolean) => (fehlt ? `${name}: nicht angetreten – antippen zum Zurücknehmen` : `${name}: am Start – antippen für „nicht angetreten“`),
    niemand: 'Noch niemand eingetragen. Über „+ Nachmeldung“ kommen Teilnehmer dazu.',
    ansage: 'Ansage vor dem Start',
    nachmeldung: '+ Nachmeldung',
    regelnZeigen: 'Regeln zeigen',
    keinStart: 'Zum Starten braucht es mindestens eine Person am Start.'
  },

  /** Ein Satz für die Ansage vor dem Start und die Punkte unter „Regeln zeigen“ */
  regeln: {
    titel: (format: string) => `Regeln · ${format}`,
    verstanden: 'Schließen',
    ansage: {
      strecke: '„Alle starten gemeinsam. Wer zuerst im Ziel ist, gewinnt.“',
      runden: (n: number) => `„Alle starten gemeinsam und laufen ${runden(n)}. Wer zuerst alle Runden geschafft hat, gewinnt.“`,
      zeit: (min: number) => `„Gelaufen wird ${min} Minuten. Wer die meisten Runden schafft, gewinnt.“`,
      paceUp: (n: number) => `„Wir laufen ${runden(n)}, jede Runde starten alle gemeinsam. Jede Runde muss schneller sein als die eigene davor – sonst gibt es Strafzeit.“`
    },
    punkte: {
      strecke: ['Alle starten gemeinsam.', 'Im Ziel wird jede Person einmal erfasst.', 'Wer zuerst im Ziel ist, gewinnt.', 'Bei gleicher Zeit gibt es denselben Platz (1, 1, 3).'],
      runden: (n: number) => ['Alle starten gemeinsam.', `Gelaufen werden ${runden(n)}; jede Zieldurchfahrt wird erfasst.`, 'Wer zuerst alle Runden geschafft hat, gewinnt.', 'Bei gleicher Zeit gibt es denselben Platz (1, 1, 3).'],
      zeit: (min: number) => ['Alle starten gemeinsam.', `Gelaufen wird ${min} Minuten; jede Zieldurchfahrt zählt eine Runde.`, 'Eine Runde zählt nur, wenn sie vor Ablauf der Zeit im Ziel erfasst wird.', 'Die meisten Runden gewinnen. Bei gleich vielen Runden liegt vorn, wer die letzte Runde früher beendet hat.'],
      paceUp: (n: number) => [
        `Gelaufen werden ${runden(n)}. Jede Runde starten alle gemeinsam.`,
        'Runde 1 ist die Ausgangsrunde ohne Strafe.',
        'Ab Runde 2 muss jede Runde schneller sein als die eigene davor.',
        'Wer nicht schneller ist, bekommt Strafzeit: langsamste Zeit der Runde minus eigene Zeit. Kinder und Erwachsene werden dabei getrennt betrachtet.',
        'Gewertet wird die Laufzeit plus Strafen. Die kleinste Gesamtzeit gewinnt; gleiche Zeit = gleicher Platz.',
        'Wer eine Runde aussetzt, läuft danach außer Wertung weiter.'
      ]
    }
  },

  countdown: { runde: (n: number) => `Runde ${n}`, rennen: 'Start', text: 'Bei 0 startet die Zeit', los: 'LOS!', abbrechen: 'Abbrechen', ansage: (n: number) => `Noch ${n}` },

  control: {
    rennzeit: 'Rennzeit',
    imZiel: (n: number, von: number) => ({ zahl: String(n), rest: `von ${von} im Ziel` }),
    fuehrung: (runde: number, von: number) => `Führung: Runde ${runde} von ${von}`,
    noch: 'Noch',
    abgelaufen: 'Zeit abgelaufen',
    bis: (uhrzeit: string) => `bis ${uhrzeit}`,
    zieleingabe: 'Zieleingabe',
    zieleingabeText: 'Kachel antippen oder Startnummer eintippen.',
    startnummer: 'Startnummer',
    suchen: 'Name oder Nummer suchen',
    filter: { alle: (n: number) => `Alle ${n}`, unterwegs: (n: number) => `Unterwegs ${n}`, imZiel: (n: number) => `Im Ziel ${n}` },
    liste: 'Läufer',
    nichtsGefunden: 'Niemand gefunden.',
    kachel: {
      unterwegs: 'unterwegs',
      runde: (n: number, von: number) => `Runde ${n} von ${von}`,
      runden: (n: number) => (n === 0 ? 'unterwegs' : runden(n)),
      imZiel: (zeit: string) => `✓ ${zeit}`,
      schneller: (zeit: string) => `✓ ${zeit} · schneller`,
      nichtSchneller: (zeit: string) => `✓ ${zeit} · nicht schneller`,
      aufgegeben: 'aufgegeben',
      fertig: 'fertig',
      setztAus: 'setzt aus',
      nichtAngetreten: 'nicht angetreten',
      ausserWertung: 'a. W.',
      offen: 'offen'
    },
    zuletzt: 'Zuletzt im Ziel · Antippen zum Zurücknehmen',
    zuruecknehmen: (name: string) => `${name} zurücknehmen`,
    zurueckgenommen: (name: string) => `${name} zurückgenommen`,
    beenden: 'Rennen beenden',
    korrekturAus: 'Korrekturmodus: aus',
    korrekturAn: 'Korrekturmodus: an',
    erfasst: (name: string, text: string) => `${name} · ${text}`,
    erfasstRunde: (runde: number, zeit: string) => `Runde ${runde} · ${zeit}`,
    erfasstZiel: (zeit: string) => `im Ziel · ${zeit}`,
    letzteRunde: 'letzte Runde!'
  },

  ende: {
    titel: 'Rennen wirklich beenden?',
    unterwegs: (n: number) => (n === 1 ? '1 Läufer ist noch unterwegs:' : `${n} Läufer sind noch unterwegs:`),
    folge: 'Wer beim Beenden noch unterwegs ist, wird mit den bis dahin erfassten Runden gewertet.',
    alleDa: 'Alle sind im Ziel.',
    weiter: 'Weiterlaufen lassen',
    beenden: 'Rennen beenden',
    offen: 'Es gibt noch offene Erfassungen. Bitte erst bestätigen oder verwerfen – sonst würde ohne diese Zeiten gewertet.'
  },

  nummer: {
    titel: '123 Nummer',
    fenster: 'Zieleingabe',
    schliessen: 'Schließen',
    leer: 'Nummer eintippen',
    leerText: 'das Feld ist beim Öffnen leer',
    erfasst: (name: string, zeit: string) => `✓ ${name} · ${zeit} erfasst`,
    bereit: 'bereit für die nächste Nummer',
    unbekannt: 'Unbekannte Nummer',
    unbekanntText: 'gehört zu keinem Teilnehmer dieses Events',
    unterwegs: 'unterwegs',
    unterwegsRunde: (n: number) => `unterwegs in Runde ${n}`,
    zeitHinweis: 'Zeit zählt beim Tipp auf den grünen Knopf',
    laeuft: (zeit: string) => `läuft: ${zeit}`,
    taste: (ziffer: string) => `Ziffer ${ziffer}`,
    zurueck: 'Letzte Ziffer löschen',
    loeschen: 'Eingabe löschen',
    imZiel: 'im Ziel',
    bestaetigen: (name: string) => `✓ ${name} im Ziel`,
    fuss: 'Nummer schon eintippen, wenn der Läufer kommt, und an der Ziellinie grün drücken. „Eingabe löschen“ leert nur das Feld, das Fenster schließt allein über ✕. Falsche Person? In „Zuletzt im Ziel“ zurücknehmen.'
  },

  /** Warum eine Erfassung nicht gezählt wurde – in Alltagssprache */
  grund: {
    'im-ziel': 'schon im Ziel · wird nicht noch einmal gezählt',
    'schon-erfasst': 'in dieser Runde schon im Ziel · wird nicht noch einmal gezählt',
    aufgegeben: 'aufgegeben · wird nicht gezählt',
    ausgeschieden: 'ausgeschieden · wird nicht gezählt',
    fertig: 'läuft diese Runde nicht mit · wird nicht gezählt',
    'nicht-angetreten': 'nicht angetreten · wird nicht gezählt',
    unbekannt: 'gehört zu keinem Teilnehmer dieses Events',
    'nicht-gestartet': 'das Rennen läuft noch nicht',
    'keine-runde': 'gerade läuft keine Runde',
    beendet: 'das Rennen ist beendet',
    'zeit-abgelaufen': 'die Laufzeit ist abgelaufen · Runde zählt nicht',
    doppelt: 'gerade erst erfasst · nicht doppelt gezählt',
    'ungueltige-zeit': 'Zeitpunkt passt nicht · nicht gezählt'
  } as Partial<Record<Grund, string>>,
  grundSonst: 'wird nicht gezählt',
  nichtGezaehlt: (name: string, grund: string) => `${name}: ${grund}`,

  hinweis: {
    bereich: 'Offene Erfassung',
    nachfrage: { marke: 'Ungewöhnlich schnell', titel: (name: string) => `${name} war ungewöhnlich schnell zurück`, aus: 'Sicherheitsnachfrage für dieses Rennen ausschalten' },
    scansperre: { marke: 'Scan zurückgehalten', titel: (name: string) => `${name} wurde sehr früh gescannt`, aus: 'Scansperre für dieses Rennen ausschalten' },
    text: (seit: string, runde: number | null) => ({ vor: runde ? `Runde ${runde} läuft erst seit ` : 'Das Rennen läuft erst seit ', zeit: seit, nach: '. Die Erfassung zählt noch nicht. Du kannst währenddessen normal weiter erfassen.' }),
    festgehalten: (uhrzeit: string) => `festgehalten um ${uhrzeit}`,
    verwerfen: 'Verwerfen',
    zaehlen: 'Trotzdem zählen',
    nur: (name: string) => `Die Bestätigung gilt nur für ${name}. Weitere auffällige Erfassungen werden wieder zurückgehalten.`,
    weitere: (n: number) => (n === 1 ? 'Dazu 1 weitere offene Erfassung.' : `Dazu ${n} weitere offene Erfassungen.`),
    verworfen: (name: string) => `Erfassung von ${name} verworfen`,
    gezaehlt: (name: string) => `${name} gezählt`,
    nichtMoeglich: (name: string, grund: string) => `${name} lässt sich nicht mehr zählen: ${grund}`
  },

  pause: {
    abgeschlossen: (n: number) => `Runde ${n} abgeschlossen`,
    vonHand: (n: number) => `Runde ${n} startest du von Hand, wenn alle bereit sind.`,
    pauseSeit: 'Pause seit',
    fakten: { langsamste: 'Langsamste Zeit', strafen: 'Strafen in dieser Runde', dabei: 'Am Start', keine: 'keine' },
    amStart: (n: number) => `Am Start für Runde ${n}`,
    zeit: (runde: number, zeit: string) => `R${runde}: ${zeit}`,
    schneller: '✓ schneller',
    strafe: (zeit: string) => `✗ +${zeit} Strafe`,
    nichtSchneller: '✗ nicht schneller',
    erste: '✓',
    fertig: 'läuft nicht mehr mit',
    strafenTitel: (n: number) => `Strafen in Runde ${n}`,
    alleSchneller: 'Alle waren schneller als in der Runde davor.',
    ersteRunde: 'Runde 1 ist die Ausgangsrunde ohne Strafe.',
    stand: (n: number) => `Stand nach Runde ${n}`,
    standZeile: (zeit: string, strafen: string | null) => (strafen ? `${zeit} · davon ${strafen} Strafe` : zeit),
    ausserWertung: 'außer Wertung',
    zeitenPruefen: 'Zeiten prüfen'
  },

  nachmeldung: {
    marke: 'Nachmelden',
    titel: 'Wer läuft noch mit?',
    name: 'Name',
    startnummer: 'Startnummer',
    aendern: 'Ändern',
    nummerFeld: 'Startnummer ändern',
    kids: 'Kids-Wertung',
    keinKind: 'Kein Kind',
    kind: 'Kind',
    hinzufuegen: (name: string) => (name ? `${name} hinzufügen` : 'Hinzufügen'),
    naechste: 'Hinzufügen & nächste Person',
    angemeldet: (n: number) => `Angemeldet · ${n}`,
    suchen: 'Name oder Nummer suchen',
    bearbeiten: (name: string) => `${name} bearbeiten`,
    nameVon: (name: string) => `Name von ${name}`,
    weitere: (n: number) => `+ ${n} weitere`,
    hinzugefuegt: (name: string, nr: string) => `${name} hinzugefügt · Nr. ${nr}`,
    /** Hinweise je nach Format und Stand des Rennens */
    hinweis: {
      klassisch: 'Die Zeit zählt ab dem gemeinsamen Start.',
      paceUp: (runde: number) => `Pace Up: Wer jetzt dazukommt, läuft ab Runde ${runde} außer Wertung mit.`,
      los: 'Last One Standing: Nachmelden ist nur bis zum Start der ersten Runde möglich.'
    },
    gesperrt: {
      'zu-spaet': 'Bei Last One Standing ist Nachmelden nur bis zum Start der ersten Runde möglich.',
      beendet: 'Das Rennen ist beendet. Nachmelden ist nicht mehr möglich.',
      'keine-runde-uebrig': 'Die letzte Runde läuft schon. Nachmelden ist nicht mehr möglich.'
    } as Partial<Record<Grund, string>>,
    fehler: {
      'name-fehlt': 'Bitte einen Namen eintragen.',
      'nummer-vergeben': 'Diese Startnummer ist schon vergeben.',
      'nummer-ungueltig': 'Die Startnummer muss eine Zahl von 1 bis 9999 sein.',
      sonst: 'Das hat nicht geklappt. Bitte noch einmal versuchen.'
    }
  },

  beendet: {
    titel: 'Rennen beendet',
    text: 'Leaderboard, Siegerehrung und Urkunden kommen mit dem nächsten Teilpaket.',
    zumStand: 'Zum Leaderboard'
  },
  standFolgt: { titel: 'Leaderboard', text: 'Das Leaderboard kommt mit dem nächsten Teilpaket (2.4).' }
} as const;
