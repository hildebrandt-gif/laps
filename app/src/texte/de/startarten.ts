/*
  Wellenstart und Einzelstart (Teilpaket 3.4b; design/AENDERUNGEN.md, „Wellenstart und Einzelstart“, Vorlagen in
  design/startarten/). Die Frage „Wie wird gestartet?“ beim Anlegen steht bei „Strecke & Regeln“ (assistentStrecke.start).
*/
const personen = (n: number): string => (n === 1 ? '1 Person' : `${n} Personen`);
const wellen = (n: number): string => (n === 1 ? '1 Welle' : `${n} Wellen`);
/** Zeit bis zum nächsten Start: „0:32“, „12:05“ */
export const restzeit = (sek: number): string => `${Math.floor(Math.max(0, sek) / 60)}:${String(Math.max(0, sek) % 60).padStart(2, '0')}`;

export const startarten = {
  welle: (nr: number) => `Welle ${nr}`,
  /** kurz auf der Kachel: „W2“ */
  kurz: (nr: number) => `W${nr}`,
  personen,

  /* Teilnehmerliste: Spalte „Welle“ und Karte „Wellen“ (Vorlagen „teilnehmer“) */
  teilnehmer: {
    spalte: 'Welle',
    wahl: (name: string) => `Welle von ${name}`,
    zaehler: (teilnehmer: string, n: number) => `${teilnehmer} · ${wellen(n)}`,
    einleitung: '. Wähl für jede Person die Welle. Wer keine hat, läuft in Welle 1.',
    karte: {
      titel: 'Wellen',
      stand: (n: number, auto: boolean, abstand: string) => (auto ? `${n} · automatisch alle ${abstand}` : `${n} · von Hand gestartet`),
      /** „Welle 1: 2 Personen · Welle 2: 2 · Welle 3: 2.“ – nur die erste nennt „Personen“ */
      aufteilung: (liste: { nr: number; n: number }[]) => liste.map((w, i) => `Welle ${w.nr}: ${i === 0 ? personen(w.n) : w.n}`).join(' · ') + '.',
      text: 'Neue Wellen entstehen, sobald du einer Person eine höhere Nummer gibst.',
      gesperrt: 'Das Rennen ist gestartet. Wer den Start verpasst hat, lässt sich in Race Control in eine wartende Welle umsetzen.'
    },
    /* Einzelstart: keine Spalte, nur die Karte mit der Reihenfolge */
    einzeln: {
      titel: 'Einzelstart',
      stand: (auto: boolean, sek: number) => (auto ? `automatisch alle ${sek} s` : 'von Hand gestartet'),
      text: 'Gestartet wird in der Reihenfolge dieser Liste, von oben nach unten.'
    }
  },

  /* Korrekturmodus: den Start einer Welle bzw. Person richtigstellen */
  korrektur: {
    marke: 'Startzeit',
    titelWelle: (nr: number) => `Start von Welle ${nr} (Uhrzeit)`,
    titelPerson: (name: string) => `Start von ${name} (Uhrzeit)`,
    hinweisWelle: (nr: number) => `Gilt für alle in Welle ${nr}. Die Zieleinläufe bleiben, die Zeiten werden neu gerechnet.`,
    hinweisPerson: 'Der Zieleinlauf bleibt, die Zeit wird neu gerechnet.',
    knopf: 'Startzeit speichern',
    getanWelle: (nr: number) => `Startzeit von Welle ${nr} geändert`,
    getanPerson: (name: string) => `Startzeit von ${name} geändert`,
    ungueltig: 'Bitte als Uhrzeit eintragen, zum Beispiel 18:05:30.',
    zuSpaet: 'Der Start muss vor dem ersten Zieleinlauf liegen.'
  },

  /* Testlauf und „Rennen bereit“ */
  bereit: {
    titel: 'Startart',
    wellen: (n: number, auto: boolean, abstand: string) => (auto ? `${wellen(n)} · automatisch alle ${abstand}` : `${wellen(n)} · von Hand`),
    einzeln: (auto: boolean, sek: number) => (auto ? `Einzeln · automatisch alle ${sek} s` : 'Einzeln · von Hand'),
    /** Knopf „Rennen starten“ bei Wellen */
    starten: { wellen: (nr: number) => `Welle ${nr}`, einzeln: 'Einzelstart', oeffnen: 'Öffnen', einzelnUnten: (countdown: boolean) => (countdown ? 'jede Uhr startet einzeln · mit Countdown ab 3' : 'jede Uhr startet einzeln · sofort beim Antippen') },
    marke: { wellen: (n: number, auto: boolean, abstand: string) => (auto ? `${wellen(n)} · alle ${abstand}` : `${wellen(n)} · von Hand`), einzeln: (auto: boolean, sek: number) => (auto ? `Einzelstart · alle ${sek} s` : 'Einzelstart · von Hand') },
    /** Kachel in „Rennen bereit“ */
    kachel: (nr: number) => `✓ Welle ${nr}`,
    hinweis: {
      wellen: (nr: number, n: number) => `Zuerst startet Welle ${nr} (${personen(n)}). Die nächsten Wellen startest du in Race Control.`,
      wellenAuto: (nr: number, n: number, abstand: string) => `Zuerst startet Welle ${nr} (${personen(n)}), die nächsten folgen automatisch alle ${abstand}.`,
      /** „Öffnen“ selbst hat keinen Countdown; jeder einzelne Start zählt herunter, wenn der Countdown im Event eingeschaltet ist */
      einzeln: (countdown: boolean) => (countdown
        ? 'Race Control öffnet sich sofort, noch läuft keine Uhr. Jede Person startest du einzeln: 3, 2, 1, dann läuft ihre Uhr.'
        : 'Race Control öffnet sich sofort. Die erste Uhr läuft, sobald du die erste Person startest.'),
      einzelnAuto: (name: string, sek: number) => `${name} startet mit dem Countdown, danach alle ${sek} Sekunden die nächste Person.`
    }
  },

  /* Race Control: Wellen (Vorlagen „welle_hand“ und „welle_auto“) */
  rennen: {
    /** Zeile über der großen Uhr: „· Welle 2“ */
    kopf: (nr: number) => `Welle ${nr}`,
    /** ältere Welle klein neben der großen Uhr */
    aeltere: (nr: number) => `Welle ${nr} ·`,
    warten: personen,
    starten: (nr: number) => `Welle ${nr} starten`,
    startetIn: (nr: number) => `Welle ${nr} startet in`,
    startetInKurz: (nr: number) => `Welle ${nr} in`,
    jetzt: 'Jetzt starten',
    anhalten: 'Anhalten',
    angehalten: (nr: number) => `Welle ${nr} · angehalten`,
    alleGestartet: 'Alle Wellen gestartet',
    filterText: (n: number) => `Wartet ${n}`,
    kachel: {
      wartet: (nr: number) => `Welle ${nr} · wartet`,
      wartetIn: (nr: number, rest: string) => `Welle ${nr} · in ${rest}`,
      unterwegs: (nr: number) => `unterwegs · W${nr}`
    },
    /* Einzelstart (Teil 3) */
    einzeln: {
      kachel: {
        wartet: 'am Start', antippen: 'Start antippen', startetIn: (rest: string) => `startet in ${rest}`, in: (rest: string) => `in ${rest}`, unterwegs: (zeit: string) => `unterwegs · ${zeit}`,
        /** Start von Hand mit Countdown: „startet in 3“ – ein Tipp auf die Kachel bricht ab */
        zaehlt: (sek: number) => `startet in ${sek}`, zaehltLang: (sek: number) => `startet in ${sek} · Tipp bricht ab`
      },
      gestartet: (name: string) => `${name} gestartet`,
      abgebrochen: (name: string) => `Start von ${name} abgebrochen`,
      nochNiemand: 'Noch ist niemand gestartet. Wer startet, erscheint hier.',
      uebersprungen: (name: string) => `${name} rückt ans Ende`,
      /** Zeit-Kasten: „3 von 6“ gestartet */
      kopf: 'Einzelstart', kopfAuto: (sek: number) => `Einzelstart alle ${sek} s`,
      von: (n: number, von: number) => `${n} von ${von}`, vonKurz: (n: number, von: number) => `${n} / ${von}`,
      vonLang: (n: number, von: number) => `${n} von ${von} gestartet`,
      imZiel: 'im Ziel', unterwegsZahl: (n: number) => `${n} unterwegs`, amStartZahl: (n: number) => `${n} am Start`,
      filter: (n: number) => `Am Start ${n}`,
      /** breit: Links steht die Spalte „Am Start“, die Kacheln zeigen nur, wer gestartet ist – der Filter „Alle“ heißt dort so */
      filterGestartet: (n: number) => `Gestartet ${n}`,
      /** Spalte „Am Start“ (breite Ansicht) und Leiste „Als Nächstes“ (Smartphone) */
      spalte: {
        titel: 'Am Start', titelAuto: (sek: number) => `Am Start · alle ${sek} s`, titelHalt: 'Am Start · angehalten', warten: (n: number) => (n === 1 ? '1 wartet' : `${n} warten`),
        naechstes: 'als Nächstes', start: 'Start', startVon: (name: string) => `${name} starten`,
        startetIn: 'Startet in', jetzt: 'Jetzt', jetztVon: (name: string) => `${name} jetzt starten`, ueberspringen: 'Überspringen', ueberspringenVon: (name: string) => `${name} überspringen`,
        hinweis: 'Ein Tipp startet die Uhr dieser Person. Die Reihenfolge ist frei.',
        hinweisCountdown: 'Ein Tipp startet den Countdown: 3, 2, 1, dann läuft die Uhr dieser Person. Die Reihenfolge ist frei.',
        abbrechen: 'Abbrechen', abbrechenVon: (name: string) => `Start von ${name} abbrechen`,
        hinweisAuto: 'Ton bei 3, 2, 1. Wer nicht da ist, rückt mit „Überspringen“ ans Ende.',
        hinweisHalt: 'Der Takt ist angehalten. Der nächste Start von Hand setzt ihn fort.',
        anhalten: 'Takt anhalten', liste: 'Am Start',
        leisteNaechstes: 'Als Nächstes', leisteStartetIn: (rest: string) => `Startet in ${rest}`
      },
      zurueck: (name: string) => `Start von ${name} zurückgenommen`,
      nichtZurueck: (name: string) => `Der Start von ${name} lässt sich nicht mehr zurücknehmen: Es gibt schon eine Erfassung.`,
      nachgeholt: (name: string, uhrzeit: string) => `${name} ist um ${uhrzeit} gestartet (automatisch, nachgeholt).`
    },
    nachgeholt: (nr: number, uhrzeit: string) => `Welle ${nr} ist um ${uhrzeit} gestartet (automatisch, nachgeholt).`,
    /** feste Zeit: Schlusssignal einer Welle */
    schluss: (nr: number) => `Welle ${nr}: Die Laufzeit ist abgelaufen.`,
    /** Countdown im Zeit-Kasten nach „Welle 2 starten“ */
    countdown: (nr: number) => `Welle ${nr} startet in`,
    abbrechen: 'Abbrechen',
    /** Tipp auf eine wartende Kachel */
    /** Leaderboard, Start von Hand */
    wartetNochKurz: (nr: number) => `Welle ${nr} wartet`,
    wartetNoch: (name: string, nr: number) => `${name} wartet noch: Welle ${nr} ist nicht gestartet.`,
    zuletzt: { start: 'Start', zuruecknehmen: (name: string) => `Start von ${name} zurücknehmen` },
    zurueck: (nr: number) => `Start von Welle ${nr} zurückgenommen`,
    nichtZurueck: (nr: number) => `Welle ${nr} lässt sich nicht mehr zurücknehmen: Es gibt schon Erfassungen.`,
    gestartet: (nr: number, n: number) => `Welle ${nr} gestartet · ${personen(n)}`,
    /** zum Vorlesen */
    ansage: { uhr: (nr: number, zeit: string) => `Welle ${nr}: ${zeit}`, verdeckt: (nr: number) => `Welle ${nr}: Zeit verdeckt` },
    /* Start verpasst: in eine wartende Welle umsetzen (Läufer-Details) */
    umsetzen: {
      titel: 'Welle',
      text: 'Start verpasst? Solange noch nichts erfasst ist, lässt sich die Person in eine Welle umsetzen, die noch wartet.',
      knopf: (nr: number) => `In Welle ${nr} umsetzen`,
      getan: (name: string, nr: number) => `${name} läuft jetzt in Welle ${nr}`
    },
    /* Rückfrage „Rennen beenden“ */
    ende: { wartet: (n: number) => (n === 1 ? '1 Person ist noch nicht gestartet:' : `${n} Personen sind noch nicht gestartet:`) },
    /* Nachmeldung */
    nachmeldung: {
      titel: 'Welle', gestartet: (nr: number) => `Welle ${nr} · läuft schon`, wartet: (nr: number) => `Welle ${nr}`, neu: (nr: number) => `Welle ${nr} · neu`,
      hinweis: {
        laeuft: (nr: number) => `Welle ${nr} läuft schon: Die Zeit zählt ab dem Start dieser Welle.`,
        wartet: (nr: number) => `Die Person startet mit Welle ${nr}.`,
        einzeln: 'Die Person stellt sich am Start hinten an.'
      }
    }
  },

  /* Leaderboard und Endstand */
  ergebnis: {
    vorlaeufig: 'vorläufig',
    vorlaeufigText: 'Gewertet wird die Zeit ab dem eigenen Start. Die Plätze stehen fest, wenn alle im Ziel sind.',
    spalte: 'Welle',
    zeitNetto: 'Zeit (Netto)',
    netto: 'Netto-Zeit',
    startzeit: 'Startzeit',
    fussWellen: 'Gewertet wird die Zeit ab dem Start der eigenen Welle. Jede Welle einzeln: Auswahl oben.',
    fussEinzeln: 'Gewertet wird die Zeit ab dem eigenen Start.'
  }
} as const;
