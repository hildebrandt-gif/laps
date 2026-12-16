// Schätzlauf (Teilpaket 3.3): Texte nach design/AENDERUNGEN.md („Schätzlauf: Regeln und Screens“) und den Vorlagen in design/paket3/schaetzlauf.
const prognosen = (n: number, von: number) => `${n} von ${von} Prognosen`;

export const schaetzlauf = {
  /* Eingabefeld für eine Prognose (Teilnehmerliste, „Rennen bereit“, Fenster beim Start, Nachmeldung, Korrekturmodus) */
  feld: {
    spalte: 'Prognose',
    platzhalter: 'min:sek',
    fuer: (name: string) => `Prognose von ${name}`,
    ungueltig: 'Bitte als Minuten und Sekunden eintragen, zum Beispiel 27:30.',
    fehler: 'Die Prognose ließ sich nicht speichern. Bitte noch einmal versuchen.',
    gesperrt: 'Seit dem Start gesperrt. Tippfehler korrigierst du im Korrekturmodus.'
  },
  prognosen,

  /* Assistent, Schritt 3 (Vorlage „prognosen“) */
  teilnehmer: {
    titel: 'Wer läuft mit – und wie schnell?',
    /** fett vor dem Satz: „6 Teilnehmer · 5 von 6 Prognosen“ */
    zaehler: (teilnehmer: string, n: number, von: number) => `${teilnehmer} · ${prognosen(n, von)}`,
    einleitung: (strecke: string) => (strecke ? `. Trag zu jeder Person die geschätzte Zeit für die ${strecke} ein.` : '. Trag zu jeder Person die geschätzte Zeit ein.'),
    karte: {
      titel: 'Prognosen',
      stand: (n: number, von: number) => `${n} von ${von} eingetragen`,
      text: 'Fehlende Prognosen kannst du bis zum Start nachtragen, auch über „Prognosen“ in „Rennen bereit“. Wer keine hat, läuft außer Wertung mit.',
      gesperrt: 'Das Rennen ist gestartet: Die Prognosen sind gesperrt. Tippfehler korrigierst du im Korrekturmodus.'
    }
  }
} as const;
