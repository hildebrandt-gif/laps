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
    regel: {
      kennzahl: 'Ohne Wertung',
      name: 'eine Uhr für alle',
      text: 'Jeder Tipp hält eine Zeit fest. Es gibt keine Plätze und keine Siegerehrung; am Ende steht für jede Person eine Übersicht mit Bestzeit und Durchschnitt.'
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
