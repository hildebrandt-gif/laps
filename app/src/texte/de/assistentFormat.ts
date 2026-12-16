// Assistent, Schritt 1: Wettkampfformat wählen (design/screens/Assistent)
// Name und Grundregel der Formate stehen zentral unter t.formate.
export const assistentFormat = {
  marke: 'Schritt 1 · Format',
  titel: 'Welches Wettkampfformat?',
  text: 'Wähl ein Format. Strecke, Runden und alles Weitere kommen im nächsten Schritt.',
  auswahl: 'Wettkampfformat',
  /** Stichworte unter der Grundregel */
  stichworte: {
    klassisch: 'Strecke · Runden · feste Zeit',
    'pace-up': 'Gegen dich selbst · gemischte Gruppen · Klassiker',
    'pace-race': 'Gegen die Uhr · Ausscheiden · ähnliches Tempo',
    'last-one-standing': 'Startabstand · Ausscheiden · für Fitte',
    schaetzlauf: 'Präzision · für alle Tempos'
  },
  /** Beta: Hinweis auf die Formate, die mit der ersten Vollversion kommen */
  folgen: { marke: 'Beta', titel: 'Weitere Wettkampfformate folgen', text: 'Diese Formate kommen mit der ersten Vollversion dazu:', formate: [['Spendenlauf', 'spendenlauf']] },
  gewaehlt: (format: string) => `Gewählt: ${format}`,
  fehler: 'Das Format ließ sich nicht speichern. Bitte noch einmal versuchen.'
} as const;
