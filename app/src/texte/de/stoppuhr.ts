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
