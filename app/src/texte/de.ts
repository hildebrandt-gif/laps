// Alle nutzerseitigen Texte stehen hier, an einer Stelle (docs/05, Abschnitt 7).
// Eigennamen wie „Pace Up“ bleiben in jeder Sprache gleich.
export const de = {
  app: {
    name: 'LAPS',
    zusatz: 'BY THISDAY',
    inArbeit: 'Die neue App entsteht gerade. Hier erscheint bald „Meine Events“.'
  }
} as const;

export type Texte = typeof de;
export const t: Texte = de;
