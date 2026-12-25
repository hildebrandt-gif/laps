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

  /* Testlauf und „Rennen bereit“ */
  bereit: {
    titel: 'Startart',
    wellen: (n: number, auto: boolean, abstand: string) => (auto ? `${wellen(n)} · automatisch alle ${abstand}` : `${wellen(n)} · von Hand`),
    einzeln: (auto: boolean, sek: number) => (auto ? `Einzeln · automatisch alle ${sek} s` : 'Einzeln · von Hand'),
    /** Knopf „Rennen starten“ bei Wellen */
    starten: { wellen: (nr: number) => `Welle ${nr}`, einzeln: 'Start öffnen' },
    marke: { wellen: (n: number, auto: boolean, abstand: string) => (auto ? `${wellen(n)} · alle ${abstand}` : `${wellen(n)} · von Hand`), einzeln: (auto: boolean, sek: number) => (auto ? `Einzelstart · alle ${sek} s` : 'Einzelstart · von Hand') },
    /** Kachel in „Rennen bereit“ */
    kachel: (nr: number) => `✓ Welle ${nr}`,
    hinweis: {
      wellen: (nr: number, n: number) => `Zuerst startet Welle ${nr} (${personen(n)}). Die nächsten Wellen startest du in Race Control.`,
      wellenAuto: (nr: number, n: number, abstand: string) => `Zuerst startet Welle ${nr} (${personen(n)}), die nächsten folgen automatisch alle ${abstand}.`,
      einzeln: 'Race Control öffnet sich ohne Countdown. Die erste Uhr läuft, sobald du die erste Person startest.',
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
      kachel: { wartet: 'am Start' },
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
    zeitNetto: 'Zeit (Netto)'
  }
} as const;
