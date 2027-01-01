// Rennen durchführen: Event-Leiste, Rennen bereit, Countdown, Race Control, Nummerneingabe, Hinweise, Pause
// (design/screens: RennenBereit, Countdown, RaceControl, Startnummer, FehlerZuFrueh, RundenPause; design/AENDERUNGEN.md)
import { APP_NAME } from '../name';
import type { Grund } from '../../rennlogik';

const runden = (n: number): string => (n === 1 ? '1 Runde' : `${n} Runden`);

export const rennen = {
  /** steht überall statt des Namens, wenn der Name entfernt wurde („Namen entfernen“ im Korrekturmodus) */
  ohneNamen: (nr: string) => `Startnummer ${nr}`,
  /** auf den Kacheln steht die Nummer schon groß daneben */
  kachelOhneNamen: 'ohne Namen',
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
    /** Pace Race: Die Rundenzahl steht nicht fest */
    rundeOffen: (format: string, runde: number, strecke: string) => `${format} · Runde ${runde}${strecke ? ' · ' + strecke : ''}`,
    einfach: (format: string, strecke: string) => (strecke ? `${format} · ${strecke}` : format)
  },

  /** Pace Race: Wo ein Limit steht, steht das nötige Tempo dabei (ohne Rundenlänge entfällt es) */
  limit: {
    tempo: (limit: string, tempo: string) => (tempo ? `Limit ${limit} · ${tempo} min/km` : `Limit ${limit}`),
    schneller: (limit: string, tempo: string) => (tempo ? `Limit ${limit} · schneller als ${tempo} min/km` : `Limit ${limit}`),
    /** dieselbe Angabe in Teilen, damit die Zahl des Limits hervorgehoben werden kann */
    teile: (limit: string, tempo: string, schneller: boolean) => ({ vor: 'Limit ', limit, nach: tempo ? ` · ${schneller ? 'schneller als ' : ''}${tempo} min/km` : '' })
  },

  /** Pace Race in Race Control (design/screens/LivePaceRace) */
  paceRace: {
    zielschluss: 'Zeit bis zum Zielschluss',
    bis: 'Bis zum Zielschluss',
    /** Der Zielschluss ist erreicht, aber eine zurückgehaltene Erfassung ist noch nicht entschieden */
    wartet: 'Zielschluss · erst die offene Erfassung entscheiden',
    rundenzeit: 'Rundenzeit',
    nochImRennen: (n: number, von: number) => `${n} von ${von} noch im Rennen`,
    kasten: { titel: 'Das Limit wird kürzer', jedeRunde: (schritt: string) => `jede Runde −${schritt}`, limit: 'Limit', pace: 'Pace', runde: (n: number) => `R${n}`, zeile: (runde: number, limit: string, tempo: string) => (tempo ? `Runde ${runde}: Limit ${limit}, ${tempo} min/km` : `Runde ${runde}: Limit ${limit}`) },
    kachel: {
      /** Zeit und Abstand zum Limit: Minus heißt unter dem Limit */
      imZiel: (zeit: string, abstand: string) => `✓ ${zeit} · ${abstand}`,
      raus: (runde: number) => `raus in Runde ${runde}`,
      weiter: (n: number) => `weiter · ${runden(n)}`,
      /** nach dem Rennende: wer bis zuletzt dabei war */
      geschafft: (n: number) => runden(n)
    },
    filter: { imRennen: (n: number) => `Im Rennen ${n}`, ausgeschieden: (n: number) => `Ausgeschieden ${n}` },
    pause: {
      abgeschlossen: (n: number) => `Runde ${n} abgeschlossen`,
      bilanz: (weiter: number, raus: number) => `${weiter} weiter · ${raus} ausgeschieden`,
      /** Wer beim Zielschluss nicht zurück war: bis zu drei Namen, sonst „und 2 weitere“ */
      nichtZurueck: (namen: string[]) => {
        if (!namen.length) return 'Alle waren rechtzeitig zurück.';
        if (namen.length === 1) return `${namen[0]} war beim Zielschluss nicht zurück.`;
        const liste = namen.length <= 3 ? `${namen.slice(0, -1).join(', ')} und ${namen[namen.length - 1]}` : `${namen.slice(0, 2).join(', ')} und ${namen.length - 2} weitere`;
        return `${liste} waren beim Zielschluss nicht zurück.`;
      },
      aufgegeben: (namen: string[]) => (namen.length === 1 ? `${namen[0]} hat aufgegeben.` : `${namen.slice(0, -1).join(', ')} und ${namen[namen.length - 1]} haben aufgegeben.`),
      pauseSeit: { vor: 'Pause seit ', nach: '. Die nächste Runde startest du, wenn alle bereit sind.' },
      starten: (n: number) => `Runde ${n} starten`
    }
  },

  /** Last One Standing in Race Control: Start der nächsten Runde im Takt (Teilpaket 3.1, design/AENDERUNGEN.md Nr. 33) */
  los: {
    /** neben der Uhr, solange die Runde läuft: Der Zielschluss ist zugleich der nächste Start */
    bis: (n: number) => `Bis Zielschluss · dann startet Runde ${n}`,
    bisAngehalten: 'Bis zum Zielschluss · Start angehalten',
    /** in der Wartezeit, wenn alle vor dem Zielschluss zurück sind */
    startetIn: (n: number) => `Runde ${n} startet in`,
    startUhr: 'Zeit bis zum Start der nächsten Runde',
    anhalten: 'Start anhalten',
    fortsetzen: 'Wieder automatisch starten',
    /** Zusatz hinter „Pause seit 00:42“ */
    pause: {
      geplant: (n: number, uhr: string) => `. Runde ${n} startet von selbst um ${uhr}.`,
      angehalten: (n: number) => `. Der automatische Start ist angehalten: Runde ${n} startest du von Hand.`,
      verpasst: (n: number, uhr: string) => `. Der geplante Start um ${uhr} ist verstrichen: Runde ${n} startest du von Hand.`
    },
    angehalten: 'Automatischer Start angehalten',
    fortgesetzt: 'Die nächste Runde startet wieder automatisch',
    nichtMehr: 'Der geplante Start ist schon vorbei. Bitte von Hand starten.',
    nachgeholt: (n: number, uhr: string) => `Runde ${n} läuft seit ${uhr} · Start nachgeholt`
  },

  bereit: {
    titel: 'Startbereit',
    dabei: (n: number) => `${n} dabei`,
    fehlen: (n: number) => (n === 1 ? '1 nicht angetreten' : `${n} nicht angetreten`),
    toeneAn: '✓ Töne an',
    toeneAus: 'Töne aus',
    scannerBereit: '✓ Scanner bereit',
    start: { runde: (n: number) => `Runde ${n}`, rennen: 'Rennen', starten: 'Starten', mitCountdown: 'Countdown ab 3 · mit Tönen', mitCountdownStumm: 'Countdown ab 3', sofort: 'Start sofort beim Antippen' },
    hinweis: 'Wer fehlt? Person antippen: Sie gilt dann als „nicht angetreten“ und blockiert keine Runde. Noch einmal antippen nimmt es zurück.',
    suchen: 'Name oder Nummer suchen',
    amStart: '✓ am Start',
    nichtAngetreten: 'nicht angetreten',
    kachel: (name: string, fehlt: boolean) => (fehlt ? `${name}: nicht angetreten – antippen zum Zurücknehmen` : `${name}: am Start – antippen für „nicht angetreten“`),
    niemand: 'Noch niemand eingetragen. Über „+ Nachmeldung“ kommen Teilnehmer dazu.',
    nachmeldung: '+ Nachmeldung',
    regelnZeigen: 'Regeln zeigen',
    keinStart: 'Zum Starten braucht es mindestens eine Person am Start.'
  },

  countdown: { runde: (n: number) => `Runde ${n}`, rennen: 'Start', text: 'Bei 0 startet die Zeit', los: 'LOS!', abbrechen: 'Abbrechen', ansage: (n: number) => `Noch ${n}` },

  control: {
    rennzeit: 'Rennzeit',
    imZiel: (n: number, von: number) => ({ zahl: String(n), rest: `von ${von} im Ziel` }),
    /** Smartphone: unter „8 von 14 im Ziel“ */
    nochUnterwegs: (n: number) => `${n} unterwegs`,
    fuehrung: (runde: number, von: number) => `Führung: Runde ${runde} von ${von}`,
    noch: 'Noch',
    abgelaufen: 'Zeit abgelaufen',
    bis: (uhrzeit: string) => `bis ${uhrzeit}`,
    startnummer: 'Startnummer',
    kamera: 'Kamera',
    suchen: 'Name oder Nummer suchen',
    filter: { alle: (n: number) => `Alle ${n}`, unterwegs: (n: number) => `Unterwegs ${n}`, imZiel: (n: number) => `Im Ziel ${n}` },
    liste: 'Läufer',
    nichtsGefunden: 'Niemand gefunden.',
    /** am unteren Rand der Kacheln, wenn nicht alle auf einmal zu sehen sind */
    weitere: '↓ weitere Teilnehmer · wischen',
    kachel: {
      unterwegs: 'unterwegs',
      runde: (n: number, von: number) => `Runde ${n} von ${von}`,
      runden: (n: number) => (n === 0 ? 'unterwegs' : runden(n)),
      imZiel: (zeit: string) => `✓ ${zeit}`,
      schneller: (zeit: string) => `✓ ${zeit} · schneller`,
      nichtSchneller: (zeit: string) => `✓ ${zeit} · nicht schneller`,
      /** Kurztext auf kleinen Kacheln (Smartphone), solange die Runde läuft: Ob und wie viel Strafe es gibt, steht erst am Rundenende fest. */
      nichtSchnellerKurz: 'nicht schneller',
      /** Kurztext in der Pause, wenn es wirklich eine Strafe gab */
      strafeKurz: (zeit: string) => `${zeit} · Strafe`,
      aufgegeben: 'aufgegeben',
      fertig: 'fertig',
      setztAus: 'setzt aus',
      nichtAngetreten: 'nicht angetreten',
      ausserWertung: 'a. W.',
      offen: 'offen'
    },
    zuletzt: 'Zuletzt',
    zuruecknehmen: (name: string) => `${name} zurücknehmen`,
    zurueckgenommen: (name: string) => `${name} zurückgenommen`,
    beenden: 'Rennen beenden',
    korrekturAus: 'Korrekturmodus',
    nachmelden: 'Teilnehmer nachmelden',
    /** Smartphone: „⋯“ fasst die seltenen Aktionen zusammen */
    mehr: 'Mehr: Nachmelden, Korrekturmodus, Rennen beenden',
    mehrTitel: 'Mehr',
    seiteWechseln: 'Zieleingabe auf die andere Seite stellen',
    startZurueck: {
      knopf: 'Start zurücknehmen',
      frage: { titel: 'Start zurücknehmen?', text: 'Die Zeit wird gelöscht. Danach lässt sich neu starten.', ja: 'Start zurücknehmen' },
      erledigt: 'Start zurückgenommen',
      zuSpaet: 'Der Start lässt sich nicht mehr zurücknehmen: Es ist schon jemand erfasst.'
    },
    zuletztLeiste: 'Zuletzt im Ziel',
    erfasst: (name: string, text: string) => `${name} · ${text}`,
    erfasstRunde: (runde: number, zeit: string) => `Runde ${runde} · ${zeit}`,
    erfasstZiel: (zeit: string) => `im Ziel · ${zeit}`,
    letzteRunde: 'letzte Runde!'
  },

  ende: {
    titel: 'Rennen wirklich beenden?',
    unterwegs: (n: number) => (n === 1 ? '1 Läufer ist noch unterwegs:' : `${n} Läufer sind noch unterwegs:`),
    folge: 'Wer schon Runden hat, wird mit den bis dahin erfassten Runden gewertet.',
    /* Teilpaket 2.17, Nr. 14: Wer keine einzige Erfassung hat, gilt mit dem Beenden als „nicht angetreten“ */
    ohneErfassung: (n: number) => (n === 1 ? '1 ohne Erfassung gilt als nicht angetreten.' : `${n} ohne Erfassung gelten als nicht angetreten.`),
    alleDa: 'Alle sind im Ziel.',
    weiter: 'Weiterlaufen lassen',
    beenden: 'Rennen beenden',
    offen: 'Es gibt noch offene Erfassungen. Bitte erst bestätigen oder verwerfen – sonst würde ohne diese Zeiten gewertet.',
    /* Pace Up: Gewertet werden nur die abgeschlossenen Runden */
    rundeLaeuft: (runde: number) => `Runde ${runde} läuft noch und zählt dann nicht.`,
    rundeLaeuftText: 'Das gilt auch für alle, die in dieser Runde schon im Ziel sind.',
    gewertet: (n: number) => (n === 0 ? 'Es ist noch keine Runde abgeschlossen: Es gäbe keine Wertung.' : n === 1 ? 'Gewertet wird die eine abgeschlossene Runde.' : `Gewertet werden die ${n} abgeschlossenen Runden.`),
    entfallen: (n: number) => (n === 1 ? 'Die letzte Runde entfällt.' : `Die restlichen ${n} Runden entfallen.`),
    /* Pace Race: Beenden während einer Runde ist ein sofortiger Zielschluss */
    paceRace: {
      unterwegs: (n: number) => (n === 1 ? '1 Läufer ist noch unterwegs:' : `${n} Läufer sind noch unterwegs:`),
      folge: (runde: number) => `Wer noch unterwegs ist, wird für Runde ${runde} nicht gewertet.`,
      alleDa: 'Gewertet werden die bisher geschafften Runden.'
    },
    weiterPace: 'Weiterlaufen'
  },

  nummer: {
    titel: '123 Nummer',
    fenster: 'Zieleingabe',
    schliessen: 'Schließen',
    leer: 'Nummer eintippen',
    leerText: 'An der Ziellinie bestätigen',
    /* Smartphone im Querformat: Nummerneingabe und Kamera sind dort nicht bedienbar */
    hochkant: 'Bitte hochkant halten',
    hochkantText: 'Nummerneingabe und Kamera gehen nur im Hochformat. Antippen geht weiter.',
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
    /* Einzelstart: Die Nummer einer wartenden Person ist ihr Start. */
    starten: (name: string) => `▸ ${name} starten`,
    gestartet: (name: string) => `▸ ${name} gestartet`,
    amStart: 'am Start · die Uhr startet beim Tipp auf den grünen Knopf',
    /* mit Countdown (im Event eingeschaltet): 3, 2, 1, dann läuft die Uhr */
    amStartCountdown: 'am Start · der Countdown startet beim Tipp auf den grünen Knopf',
    startet: (name: string) => `▸ ${name} startet`,
    startetIn: (sek: number) => `startet in ${sek}`,
    fuss: 'Nummer schon eintippen, wenn der Läufer kommt, und an der Ziellinie grün drücken. „Eingabe löschen“ leert nur das Feld, das Fenster schließt allein über ✕. Falsche Person? In „Zuletzt im Ziel“ zurücknehmen.'
  },

  /** Zieleingabe mit der Kamera: bleibt offen, liest einen QR-Code nach dem anderen */
  kamera: {
    reiter: 'Kamera',
    bild: 'Kamerabild',
    hinweis: 'QR-Code der Startnummer scannen',
    aktiv: 'Kamera aktiv · weiter scannen',
    ziellinie: 'Kamera nur auf die Ziellinie richten.',
    startet: 'Kamera startet …',
    bereit: 'Noch kein Code gelesen.',
    wer: (nummer: string, name: string) => `${nummer} · ${name}`,
    erfasst: (zeit: string) => `erfasst um ${zeit} · Kamera bleibt offen`,
    /** Einzelstart: Der Scan einer wartenden Person ist ihr Start */
    gestartet: 'gestartet · Kamera bleibt offen',
    startetGleich: 'startet in 3 · Kamera bleibt offen',
    offen: 'noch nicht gezählt · siehe Hinweis',
    unbekannt: 'Unbekannter oder ungültiger QR-Code',
    unbekanntText: 'gehört zu keiner Startnummer dieses Events',
    fuss: 'Die Kamera bleibt offen. Die Zeit zählt in dem Moment, in dem der Code erkannt wird. Falsche Person? Mit ↶ zurücknehmen.',
    zurueck: (name: string) => `${name} zurücknehmen`,
    zurueckgenommen: (name: string) => `${name} zurückgenommen`,
    keineErlaubnis: {
      titel: 'Kein Zugriff auf die Kamera',
      text: `${APP_NAME} darf die Kamera gerade nicht benutzen. Tippe auf „Erneut versuchen“ und wähle „Erlauben“. Erscheint keine Frage, erlaube die Kamera in den Einstellungen des Geräts unter Safari → Kamera. Bis dahin geht die Zieleingabe per Antippen oder Startnummer.`
    },
    keineKamera: {
      titel: 'Keine Kamera gefunden',
      text: 'Dieses Gerät hat keine Kamera, oder eine andere App benutzt sie gerade. Die Zieleingabe geht per Antippen oder Startnummer.'
    },
    zurNummer: 'Zur Nummerneingabe',
    nochmal: 'Erneut versuchen'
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
    'noch-nicht': 'Die Runde startet von selbst zum geplanten Zeitpunkt.',
    'keine-runde': 'gerade läuft keine Runde',
    beendet: 'das Rennen ist beendet',
    'zeit-abgelaufen': 'die Laufzeit ist abgelaufen · Runde zählt nicht',
    'limit-ueberschritten': 'nach dem Zielschluss · wird nicht gezählt',
    doppelt: 'gerade erst erfasst · nicht doppelt gezählt',
    'schon-offen': 'noch einmal zu früh erfasst · gehört zum offenen Hinweis',
    'ungueltige-zeit': 'Zeitpunkt passt nicht · nicht gezählt',
    // Wellenstart und Einzelstart
    wartet: 'noch nicht gestartet · wird nicht gezählt',
    'schon-gestartet': 'ist schon gestartet',
    'schon-erfassungen': 'Es gibt schon Erfassungen.',
    angehalten: 'Der Start ist angehalten.'
  } as Partial<Record<Grund, string>>,
  grundSonst: 'wird nicht gezählt',
  nichtGezaehlt: (name: string, grund: string) => `${name}: ${grund}`,

  hinweis: {
    bereich: 'Offene Erfassung',
    nachfrage: { marke: 'Ungewöhnlich schnell', titel: (name: string) => `${name} war ungewöhnlich schnell zurück` },
    scansperre: { marke: 'Scan zurückgehalten', titel: (name: string) => `${name} wurde sehr früh gescannt` },
    /* ein Auswahlfeld für beide Hinweise (Entscheidung vom 02.12.2026) */
    aus: 'Bei diesem Rennen keine Hinweise mehr',
    text: (seit: string, runde: number | null) => ({ vor: runde ? `Runde ${runde} läuft erst seit ` : 'Das Rennen läuft erst seit ', zeit: seit, nach: '. Die Erfassung zählt noch nicht. Du kannst währenddessen normal weiter erfassen.' }),
    ausgeschaltet: 'Ausgeschaltet. Wieder einschalten unter Einstellungen → Optionen.',
    festgehalten: (laufzeit: string) => `festgehalten bei ${laufzeit}`,
    /* dieselbe Person mehrfach zu früh erfasst: ein Hinweis, er gilt für die erste Erfassung */
    mehrfach: (n: number) => `${n}× erfasst`,
    nochNicht: 'noch nicht gezählt',
    weitereKurz: (n: number) => `+ ${n} weitere`,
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
    fertig: 'läuft nicht mehr mit',
    strafenTitel: (n: number) => `Strafen in Runde ${n}`,
    alleSchneller: 'Alle waren schneller als in der Runde davor.',
    ersteRunde: 'Runde 1 ist die Ausgangsrunde ohne Strafe.',
    stand: (n: number) => `Stand nach Runde ${n}`,
    standZeile: (zeit: string, strafen: string | null) => (strafen ? `${zeit} · davon ${strafen} Strafe` : zeit),
    ausserWertung: 'außer Wertung',
    zeitenPruefen: 'Zeiten prüfen'
  },

  korrektur: {
    marke: 'Korrekturmodus',
    oeffnen: 'Korrekturmodus',
    banner: { vor: 'Antippen öffnet jetzt die Korrektur. Scans und Nummerneingaben werden ', fett: 'weiter erfasst', nach: ', das Rennen läuft im Hintergrund weiter.' },
    bannerRuhe: 'Antippen öffnet die Korrektur. Platzierungen und Strafen werden nach jeder Änderung neu berechnet.',
    beenden: 'Korrekturmodus beenden',
    uhr: { runde: (n: number, zeit: string) => `Runde ${n} · ${zeit}`, laeuft: (zeit: string) => `Rennzeit ${zeit}` },
    /* Teilpaket 2.18: links eine Zeile je Person, über den Knopf „Verlauf“ alle Erfassungen der Reihe nach */
    personen: 'Personen',
    keinePersonen: 'Noch keine Teilnehmer.',
    /* Stand in der Personenliste; in der Karte ohne Haken */
    stand: {
      unterwegs: 'unterwegs',
      unterwegsRunde: (n: number) => `unterwegs · Runde ${n}`,
      offen: 'offene Erfassung',
      imZiel: (zeit: string) => `✓ im Ziel · ${zeit}`,
      karteImZiel: (zeit: string) => `im Ziel · ${zeit}`,
      karteImZielRunden: (n: number, zeit: string) => `im Ziel · ${runden(n)} · ${zeit}`
    },
    verlauf: {
      knopf: 'Verlauf',
      zurueck: 'Personen',
      titel: 'Verlauf',
      anzahl: (n: number) => (n === 1 ? '1 Erfassung' : `${n} Erfassungen`),
      leer: 'Noch keine Erfassung.',
      zurPerson: { titel: (name: string) => `Alle Erfassungen von ${name}`, text: 'wechselt zur Person' }
    },
    erfassungen: (n: number) => `Erfassungen · ${n}`,
    keineErfassung: 'Noch keine Erfassung.',
    rundeZiel: (n: number) => `Runde ${n} · Ziel`,
    nichtGezaehltKurz: 'nicht gezählt',
    offenKurz: 'offen',
    /* Classic Race mit mehreren Runden: neben der Rundenzeit klein die Rennzeit beim Zieleinlauf */
    bei: (rennzeit: string) => `bei ${rennzeit}`,
    /* kurzer Grund einer nicht gezählten Erfassung; steht dort, wo sonst die Quelle steht (kurz halten, die Spalte ist schmal) */
    grundKurz: {
      doppelscan: 'Doppelscan', doppeltGetippt: 'Doppeltipp', doppelt: 'doppelt',
      zuSchnell: 'zu schnell', verworfen: 'verworfen', zurueckgenommen: 'zurück­genommen', zuSpaet: 'zu spät',
      schonImZiel: 'schon im Ziel', aufgegeben: 'aufgegeben', ausgeschieden: 'aus­geschieden', laeuftNichtMit: 'läuft nicht mit',
      nichtAngetreten: 'nicht angetreten', nachZielschluss: 'nach Zielschluss', zeitPasstNicht: 'Zeit passt nicht'
    },
    status: 'Status ändern',
    /* vierter Filter neben „Alle · Unterwegs · Im Ziel“: nicht angetreten, aufgegeben, ausgeschieden */
    filterRaus: (n: number) => `Raus ${n}`,
    runde: (n: number) => `Runde ${n}`,
    ziel: 'Ziel',
    quelle: { tippen: 'Antippen', nummer: 'Nummer', scan: 'Scan', rennleitung: 'Rennleitung', automatik: 'Automatik', korrektur: 'Korrektur' },
    per: (quelle: string) => `per ${quelle}`,
    zustandLang: { offen: 'Offen', abgelehnt: 'Nicht gezählt', verworfen: 'Verworfen – zählt nicht.', zurueckgenommen: 'Zurückgenommen – zählt nicht.', doppelt: 'Doppelt angetippt: innerhalb von 5 Sekunden nach einer Erfassung derselben Person. Zählt nicht.' },
    ausgewaehlt: 'Ausgewählt',
    schliessen: 'Auswahl schließen',
    nichtsGewaehlt: 'Links eine Person antippen: Dort stehen alle ihre Erfassungen, auch die nicht gezählten.',
    nichtsGewaehltVerlauf: 'Links eine Erfassung antippen.',
    personSuchen: 'Name oder Nummer suchen',
    zeitRunde: 'Zeit dieser Runde',
    zielzeit: 'Zielzeit',
    zeitSpeichern: 'Zeit speichern',
    zeitGespeichert: (name: string) => `Zeit von ${name} gespeichert`,
    zeitUngueltig: 'Bitte eine Zeit wie 8:47 eingeben.',
    // in Events mit Zeiten in Zehnteln
    zeitUngueltigZehntel: 'Bitte eine Zeit wie 0:12,3 eingeben.',
    nachtragen: { runde: (runde: number) => `Zeit für Runde ${runde} nachtragen`, ziel: 'Zielzeit nachtragen', rennzeit: (runde: number) => `Runde ${runde} nachtragen · Rennzeit beim Zieleinlauf`, knopf: 'Zeit nachtragen', zeile: 'Erfassung nachtragen', getan: (name: string) => `Zeit für ${name} nachgetragen` },
    weitere: 'Weitere Korrekturen',
    nameEntfernen: {
      knopf: 'Namen entfernen',
      titel: 'Namen entfernen?',
      text: 'Der Name wird gelöscht. Zeiten und Plätze bleiben erhalten. Das lässt sich nicht rückgängig machen.',
      ja: 'Namen entfernen',
      getan: (ersatz: string) => `Name entfernt. Es steht jetzt überall „${ersatz}“.`,
      fehler: 'Der Name ließ sich nicht entfernen. Bitte noch einmal versuchen.'
    },
    umbuchen: {
      titel: 'Auf andere Person umbuchen', text: 'z. B. Kachel daneben erwischt', kurz: 'Umbuchen',
      wahl: (name: string) => `Zieleinlauf von ${name} umbuchen auf …`,
      getan: (von: string, nach: string) => `Zieleinlauf von ${von} auf ${nach} umgebucht`,
      frage: { titel: 'Zeit ersetzen?', text: (nach: string) => `${nach} hat für diese Runde schon eine Erfassung. Soll sie durch diesen Zieleinlauf ersetzt werden?`, nein: 'Abbrechen', ja: 'Ersetzen' }
    },
    loeschen: { kurz: 'Löschen', titel: 'Zieleinlauf löschen', text: (name: string) => `${name} gilt dann wieder als unterwegs`, getan: (name: string) => `Zieleinlauf von ${name} gelöscht` },
    wiederHolen: { titel: 'Wieder ins Rennen holen', text: 'Aufgabe zurücknehmen', getan: (name: string) => `${name} ist wieder im Rennen` },
    aufgabe: { titel: 'Aufgabe eintragen', text: 'Läufer hört freiwillig auf', getan: (name: string) => `Aufgabe von ${name} eingetragen` },
    /* Pace Up: aufhören, aussetzen, wieder einsteigen */
    fertig: { titel: 'Läuft nicht mehr mit', text: 'wird ab dieser Runde nicht mehr erwartet', getan: (name: string) => `${name} läuft nicht mehr mit` },
    versehen: { titel: 'Wieder ins Rennen holen', text: '„Läuft nicht mehr mit“ war ein Versehen', getan: (name: string) => `${name} ist wieder im Rennen` },
    wiederEin: { titel: 'Steigt wieder ein', text: 'läuft ab der nächsten Runde außer Wertung mit', getan: (name: string, runde: number) => `${name} läuft ab Runde ${runde} wieder mit` },
    dns: { titel: 'Nicht angetreten', text: 'blockiert keine Runde und wird nicht gewertet', getan: (name: string) => `${name} gilt als nicht angetreten` },
    dnsZurueck: { titel: 'Doch angetreten', text: '„Nicht angetreten“ zurücknehmen', getan: (name: string) => `${name} ist wieder dabei` },
    /* nicht gezählte Erfassung */
    erfasstUm: (uhrzeit: string, quelle: string) => `erfasst um ${uhrzeit} · per ${quelle}`,
    nichtGezaehlt: (grund: string) => `Zählt nicht: ${grund}.`,
    offenText: 'Die Erfassung wurde zurückgehalten und zählt noch nicht.',
    zaehlen: 'Trotzdem zählen',
    verwerfen: 'Verwerfen',
    richtigstellen: { feld: 'Tatsächlich im Ziel bei (Rennzeit)', knopf: 'Zeitpunkt richtigstellen', hinweis: 'Für eine versehentlich zu spät erfasste Runde: Liegt der tatsächliche Zeitpunkt vor dem Ablauf der Laufzeit, zählt sie.', getan: (name: string) => `Runde von ${name} zählt jetzt` },
    fehler: {
      'schon-erfasst': 'Für diese Runde gibt es schon eine Zeit.',
      'nicht-mitgelaufen': 'Diese Person ist in dieser Runde nicht mitgelaufen.',
      'zeit-abgelaufen': 'Dieser Zeitpunkt liegt nach dem Ablauf der Laufzeit. Die Runde bleibt ungültig.',
      'ungueltige-zeit': 'Diese Zeit passt nicht zu den übrigen Zeiten.',
      reihenfolge: 'Erst die Runden davor eintragen.',
      'im-ziel': 'Diese Person ist schon im Ziel.',
      aufgegeben: 'Diese Person hat aufgegeben. Erst über „Status ändern“ wieder ins Rennen holen.',
      'offene-erfassungen': 'Es gibt noch eine offene Erfassung. Bitte erst bestätigen oder verwerfen.',
      'keine-runde-uebrig': 'Es ist keine Runde mehr übrig.',
      'zu-spaet': 'Das lässt sich nicht mehr zurücknehmen.',
      beendet: 'Das Rennen ist beendet.'
    } as Partial<Record<Grund, string>>,
    fehlerSonst: 'Das lässt sich so nicht korrigieren.'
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
    /** Auswahlfeld, standardmäßig aus: druckt nach dem Hinzufügen die Startnummer dieser Person (A5 quer) */
    drucken: 'Startnummer mit QR-Code gleich drucken',
    angemeldet: (n: number) => `Angemeldet · ${n}`,
    suchen: 'Name oder Nummer suchen',
    bearbeiten: (name: string) => `${name} bearbeiten`,
    nameVon: (name: string) => `Name von ${name}`,
    weitere: (n: number) => `+ ${n} weitere`,
    hinzugefuegt: (name: string, nr: string) => `${name} hinzugefügt · Nr. ${nr}`,
    /** Hinweise je nach Format und Stand des Rennens */
    hinweis: {
      klassisch: 'Die Zeit zählt ab dem gemeinsamen Start.',
      paceUp: (runde: number) => `Läuft ab Runde ${runde} mit · außer Wertung`,
      ausscheiden: (format: string) => `${format}: Nachmelden ist nur bis zum Start der ersten Runde möglich.`
    },
    /** Pace Race: nach dem ersten Start gesperrt */
    gesperrtAusscheiden: (format: string) => `Bei ${format} ist Nachmelden nur bis zum Start der ersten Runde möglich.`,
    gesperrt: {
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

  /** Nach einem Absturz oder Neuladen mitten im Rennen */
  weiter: { titel: 'Rennen läuft weiter.', text: 'Alle Zeiten sind gespeichert, die Uhr ist in der Zwischenzeit weitergelaufen.', schliessen: 'Hinweis schließen' },

  beendet: {
    titel: 'Rennen beendet',
    text: 'Siegerehrung und Endstand stehen im Leaderboard. Zeiten lassen sich weiter korrigieren.',
    zumStand: 'Zur Siegerehrung'
  }
} as const;
