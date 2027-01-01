// Stoppuhr (Teilpaket 3.5): Vorlagen in design/paket3/freie-zeitmessung, Regeln in docs/05 („Stoppuhr“).
// Die Wortwahl ist bewusst ohne „Rennen“ und „laufen“: Die Stoppuhr ist auch für Rad, Ski oder Schwimmen gedacht.
import type { Einheit } from '../../rennlogik';

/** Was gezählt wird: Einzahl und Mehrzahl. So heißen die Zeiten überall in der App und im Export. */
const WORT: Record<Einheit, readonly [string, string]> = { runden: ['Runde', 'Runden'], bahnen: ['Bahn', 'Bahnen'], zeiten: ['Zeit', 'Zeiten'] };
const eine = (e: Einheit): string => WORT[e][0];
const mehrere = (e: Einheit): string => WORT[e][1];
/** „1 Runde“, „5 Runden“, „3 Bahnen“ */
const anzahl = (e: Einheit, n: number): string => `${n} ${WORT[e][n === 1 ? 0 : 1]}`;

export const stoppuhr = {
  eine,
  mehrere,
  anzahl,
  /** „Runden à 400 m“; ohne Länge nur „Runden“ */
  strecke: (e: Einheit, laenge: string) => (laenge ? `${mehrere(e)} à ${laenge}` : mehrere(e)),
  ohneWertung: 'ohne Wertung',
  durchgang: (n: number) => `Durchgang ${n}`,

  /* Assistent, Schritt 2 (Vorlage „anlegen“) */
  anlegen: {
    /** Schritt 3: Die Stoppuhr ist nicht nur fürs Laufen da */
    teilnehmer: 'Wer macht mit?',
    frage: 'Was wird gezählt?',
    art: { runden: 'Runden', bahnen: 'Bahnen', zeiten: 'Zeiten' } satisfies Record<Einheit, string>,
    erklaerung: 'So heißen die Zeiten in der App und im Export. Gewertet wird nichts.',
    laenge: {
      titel: { runden: 'Länge einer Runde (freiwillig)', bahnen: 'Länge einer Bahn (freiwillig)', zeiten: 'Strecke je Zeit (freiwillig)' } satisfies Record<Einheit, string>,
      hinweis: 'Mit Länge zeigt die App auch Distanz und Tempo.',
      /** Anzeige im Feld, solange keine Länge eingetragen ist */
      ohne: '–'
    },
    /** „Wie wird gestartet?“: Erklärung unter der Auswahl (die Namen der Auswahl stehen beim Assistenten) */
    start: {
      gemeinsam: 'Ein Start, eine Uhr für alle. Mit „Neuer Durchgang“ beginnt sie wieder bei null.',
      einzeln: 'Jeder Versuch hat seinen eigenen Start und Stopp: Ein Tipp startet die Uhr der Person, der nächste hält ihre Zeit fest.'
    },
    regel: {
      kennzahl: 'Ohne Wertung',
      name: 'eine Uhr für alle',
      text: 'Jeder Tipp hält eine Zeit fest. Es gibt keine Plätze und keine Siegerehrung; am Ende steht für jede Person eine Übersicht mit Bestzeit und Durchschnitt.'
    },
    regelEinzeln: {
      kennzahl: 'Ohne Wertung',
      name: 'jeder einzeln',
      text: 'Ein Tipp startet die Uhr einer Person, der nächste hält ihre Zeit fest. Mehrere können gleichzeitig unterwegs sein. Es gibt keine Plätze und keine Siegerehrung; am Ende steht für jede Person eine Übersicht mit Bestzeit und Durchschnitt.'
    }
  },

  /** Der Reiter neben „Race Control“: ohne Wertung gibt es kein Leaderboard */
  reiter: 'Übersicht',

  /* Assistent, Schritt 4: Zusammenfassung */
  testlauf: {
    gezaehlt: 'Gezählt werden',
    laenge: { runden: 'Länge einer Runde', bahnen: 'Länge einer Bahn', zeiten: 'Strecke je Zeit' } satisfies Record<Einheit, string>,
    ohneLaenge: 'keine Angabe'
  },

  /* Vor dem Start, Countdown und Race Control (Vorlagen „live“) */
  rennen: {
    marke: { laeuft: 'Uhr läuft', beendet: 'Beendet', uhr: (zeit: string) => `Uhr läuft · ${zeit}` },
    bereit: {
      /** über „Starten“ auf dem großen Knopf */
      start: 'Stoppuhr',
      hinweis: 'Die Uhr startet für alle gemeinsam. Wer nicht da ist, bekommt einfach keine Zeit.',
      kachel: 'bereit'
    },
    countdown: { start: 'Start', durchgang: (n: number) => `Durchgang ${n}` },
    nachmeldung: 'Die erste Zeit zählt ab dem Start des laufenden Durchgangs.',
    /** Nummerneingabe: der grüne Knopf – bei der Stoppuhr ist niemand „im Ziel“ */
    nummer: { leer: 'Zeit nehmen', bestaetigen: (name: string) => `✓ Zeit für ${name}` },
    /* „Einzeln“ (Teilpaket 3.5b): jeder Versuch mit eigenem Start und Stopp */
    einzeln: {
      /** über dem großen Knopf vor dem Start und als Marke daneben */
      marke: 'Einzeln gestartet',
      hinweis: (countdown: boolean) => (countdown
        ? 'Race Control öffnet sich sofort, noch läuft keine Uhr. Ein Tipp startet den Countdown einer Person (3, 2, 1), der nächste hält ihre Zeit fest. Wer nicht da ist, bekommt einfach keine Zeit.'
        : 'Race Control öffnet sich sofort. Ein Tipp startet die Uhr einer Person, der nächste hält ihre Zeit fest. Wer nicht da ist, bekommt einfach keine Zeit.'),
      /** Zeile über dem Zeit-Kasten: „Stoppuhr · Runden à 400 m · einzeln gestartet“ */
      kopf: 'einzeln gestartet',
      /** Zeit-Kasten: „2 von 6“ – daneben „unterwegs · 4 am Start“ */
      unterwegs: 'unterwegs',
      vonLang: (n: number, von: number) => `${n} von ${von} unterwegs`,
      /** Spalte „Am Start“ bzw. Leiste „Als Nächstes“, wenn gerade niemand wartet */
      alleUnterwegs: 'Alle sind unterwegs.',
      nachmeldung: 'Die Person steht danach am Start, hinten in der Reihe.',
      /** „Meine Events“: über der Zeit, seit der die Stoppuhr geöffnet ist */
      offenSeit: 'Geöffnet seit',
      /** Rückfrage vor dem Beenden, wenn noch jemand unterwegs ist */
      beenden: (namen: string, n: number) => `Noch unterwegs: ${namen}. ${n === 1 ? 'Dieser Versuch bekommt' : 'Diese Versuche bekommen'} keine Zeit.`
    },
    /** Ansage der großen Uhr */
    uhr: 'Zeit seit dem Start des Durchgangs',
    durchgang: 'Durchgang',
    gesamt: (e: Einheit, n: number) => `${anzahl(e, n)} gesamt`,
    /** Kachel einer Person: groß „5 Runden · zuletzt 1:53“, auf dem Smartphone „5 Runden · 1:53“, kompakt „5 · 1:53“ */
    kachel: {
      gross: (e: Einheit, n: number, letzte: string) => (letzte ? `${anzahl(e, n)} · zuletzt ${letzte}` : anzahl(e, n)),
      kurz: (e: Einheit, n: number, letzte: string) => (letzte ? `${anzahl(e, n)} · ${letzte}` : anzahl(e, n)),
      knapp: (n: number, letzte: string) => (letzte ? `${n} · ${letzte}` : String(n))
    },
    /** Meldung nach einer Erfassung: „Runde 3 · 1:40“ (gezählt im laufenden Durchgang) */
    erfasst: (e: Einheit, n: number, zeit: string) => `${eine(e)} ${n} · ${zeit}`,
    neuerDurchgang: {
      knopf: 'Neuer Durchgang',
      frage: {
        titel: (n: number) => `Durchgang ${n} starten?`,
        text: 'Die Uhr beginnt bei null. Alle bisherigen Zeiten bleiben und zählen weiter für Anzahl, Bestzeit und Durchschnitt.',
        ja: (n: number) => `Durchgang ${n} starten`
      },
      gestartet: (n: number) => `Durchgang ${n} läuft`,
      zurueck: {
        knopf: (n: number) => `Durchgang ${n} zurücknehmen`,
        frage: { titel: (n: number) => `Durchgang ${n} zurücknehmen?`, text: (davor: number) => `Die Uhr von Durchgang ${davor} läuft dann weiter, als wäre nichts gewesen.`, ja: 'Zurücknehmen' },
        erledigt: (n: number) => `Durchgang ${n} zurückgenommen`,
        zuSpaet: 'Der Durchgang lässt sich nicht mehr zurücknehmen: Es ist schon eine Zeit erfasst.'
      }
    },
    beenden: {
      knopf: 'Beenden',
      titel: 'Stoppuhr beenden?',
      text: 'Danach zählt keine Zeit mehr. Alle Zeiten bleiben und lassen sich weiter korrigieren.',
      weiter: 'Weiter messen',
      ja: 'Beenden'
    }
  },

  /* Reiter „Übersicht“ (Vorlagen „uebersicht“): Tabelle nach Startnummer, ohne Plätze */
  uebersicht: {
    liste: 'Übersicht',
    /** unter der Strecke: „Durchgang 2 · ohne Wertung“; vor dem Start und nach dem Beenden ohne Durchgang */
    kopf: (durchgang: number | null) => (durchgang ? `Durchgang ${durchgang} · ohne Wertung` : 'Ohne Wertung'),
    /** einzeln gestartet, solange gemessen wird: neben „2 von 6“ */
    kopfEinzeln: 'unterwegs · ohne Wertung',
    beendet: 'Beendet · ohne Wertung',
    wahl: { titel: 'Durchgang', alle: 'Alle', durchgang: (n: number) => `Durchgang ${n}`, kurz: (n: number) => `D${n}`, lang: (n: number) => `Durchgang ${n}` },
    spalten: { nr: 'Nr.', name: 'Name', beste: 'Beste', schnitt: 'Durchschnitt', schnittKurz: 'Schnitt', letzte: 'Letzte', tempo: 'Bestes Tempo' },
    /** Ansage des Spaltenkopfs „Beste“: ein Tipp sortiert nach Bestzeit, ein weiterer zurück nach Startnummer */
    sortieren: { nachBeste: 'Nach Bestzeit sortieren', nachNummer: 'Nach Startnummer sortieren' },
    tempo: (pace: string) => `${pace}/km`,
    keine: '–',
    /** Leiste unter der Tabelle: Ein Tipp hält für die Person eine Zeit fest (einzeln gestartet: wer am Start steht, startet) */
    leisteTitel: 'Zeit nehmen',
    leiste: (nr: string, name: string) => `${nr} ${name}: Zeit festhalten`,
    leisteStart: (nr: string, name: string) => `${nr} ${name}: starten`,
    leisteAbbrechen: (nr: string, name: string) => `${nr} ${name}: Start abbrechen`
  },

  /* Karte einer Person (Vorlagen „person“): alle Zeiten, Bestzeit, Korrektur */
  person: {
    /** mit Länge steht die Distanz dabei („Stoppuhr · 3 Runden · 1,2 km · ohne Wertung“) */
    stand: (e: Einheit, n: number, distanz = '') => ['Stoppuhr', anzahl(e, n), distanz, 'ohne Wertung'].filter(Boolean).join(' · '),
    /** einzeln gestartet: Der nächste Versuch läuft schon */
    unterwegs: (uhr: string) => `unterwegs seit ${uhr}`,
    /** „D1 · Runde 1“; mit nur einem Durchgang „Runde 1“ */
    zeile: (e: Einheit, durchgang: number | null, n: number) => (durchgang ? `D${durchgang} · ${eine(e)} ${n}` : `${eine(e)} ${n}`),
    nummer: (e: Einheit, n: number) => `${eine(e)} ${n}`,
    bestzeit: 'Bestzeit',
    keine: 'Noch keine Zeit erfasst.',
    korrektur: (zeile: string) => `Korrektur · ${zeile}`,
    antippen: (e: Einheit) => `${eine(e)} antippen, um sie zu korrigieren.`,
    waehlen: (zeile: string, zeit: string) => `${zeile}, ${zeit}: korrigieren`,
    zeit: (zeile: string) => `Zeit ${zeile}`,
    loeschen: 'Zeit löschen',
    geloescht: 'Zeit gelöscht'
  },

  /* Korrekturmodus: dieselben Wege wie überall, nur ohne „aufgegeben“ und „nicht angetreten“ */
  korrektur: {
    bannerNach: ', die Uhr läuft im Hintergrund weiter.',
    bannerRuhe: 'Antippen öffnet die Korrektur. Bestzeit und Durchschnitt werden nach jeder Änderung neu berechnet.',
    /** einzeln gestartet: den Start des laufenden Versuchs ändern */
    start: { hinweis: 'Der Versuch läuft weiter; seine Zeit zählt ab diesem Moment.', zuSpaet: 'Der Start kann nicht in der Zukunft liegen.' },
    zeit: (e: Einheit) => (e === 'zeiten' ? 'Zeit' : `Zeit dieser ${eine(e)}`),
    loeschen: { titel: 'Zeit löschen', getan: (name: string) => `Zeit von ${name} gelöscht` },
    umbuchen: {
      wahl: (name: string) => `Zeit von ${name} umbuchen auf …`,
      getan: (von: string, nach: string) => `Zeit von ${von} auf ${nach} umgebucht`
    },
    nachtragen: {
      zeile: 'Zeit nachtragen',
      /** Auswahl, in welchen Durchgang die Zeit gehört (nur bei mehreren Durchgängen) */
      wohin: 'In welchen Durchgang?',
      feld: (e: Einheit) => (e === 'zeiten' ? 'Zeit' : `Zeit der ${eine(e)}`),
      hinweis: 'Die Zeit zählt ab der vorigen Zeit der Person in diesem Durchgang, sonst ab seinem Start.'
    }
  },

  /* Event-Einstellungen, „Optionen“: Der Reiter heißt hier „Übersicht“ */
  optionen: { zielLeiste: { name: '„Zeit nehmen“ in der Übersicht', text: 'Namen unten in der Übersicht, zum Antippen' } },

  /* Excel-Datei: zwei Blätter. Zeiten stehen als Text wie in der App, daneben in Sekunden zum Weiterrechnen. */
  export: {
    titel: 'Übersicht exportieren',
    gespeichert: 'Übersicht gespeichert',
    uebersicht: 'Übersicht',
    alleZeiten: 'Alle Zeiten',
    nr: 'Startnummer', name: 'Name', beste: 'Beste', schnitt: 'Durchschnitt', letzte: 'Letzte', summe: 'Summe', tempo: 'Bestes Tempo (min/km)',
    distanz: 'Distanz (km)',
    jeDurchgang: (n: number, spalte: string) => `Durchgang ${n} · ${spalte}`,
    durchgang: 'Durchgang', zeit: 'Zeit', sekunden: 'Sekunden', tempoZeit: 'Tempo (min/km)', uhr: 'Uhr im Durchgang',
    /** einzeln gestartet: Uhrzeit, zu der die Zeit festgehalten wurde */
    gestoppt: 'Gestoppt um'
  },

  /* Nach „Beenden“ */
  beendet: {
    titel: 'Stoppuhr beendet',
    text: 'Alle Zeiten stehen in der Übersicht und lassen sich weiter korrigieren.',
    zurUebersicht: 'Zur Übersicht',
    export: 'Als Excel-Datei speichern'
  },

  /* Abschluss des Assistenten */
  fertig: {
    titel: ['Deine Stoppuhr', 'steht!'],
    /** Wer dabei ist – der Formatname folgt direkt danach. */
    wer: (n: number) => (n === 0 ? 'Noch ohne Teilnehmer:' : n === 1 ? '1 Person ·' : `${n} Leute ·`),
    strecke: (zaehlt: string) => `mit ${zaehlt}`,
    regel: 'Jeder Tipp hält eine Zeit fest. Gewertet wird nichts.',
    start: { titel: 'Zum Start', text: 'Uhr bereit machen und loslegen' }
  }
} as const;
