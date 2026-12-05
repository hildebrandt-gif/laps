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
    'pace-race': 'Gegen die Uhr · Ausscheiden · ähnliches Tempo'
  },
  /** Beta: Hinweis auf die Formate, die mit der ersten Vollversion kommen */
  folgen: { marke: 'Beta', titel: 'Weitere Wettkampfformate folgen', text: 'In der Beta gibt es drei Formate. Diese kommen mit der ersten Vollversion dazu:', formate: [['Last One Standing', 'last-one-standing'], ['Schätzlauf', 'schaetzlauf'], ['Spendenlauf', 'spendenlauf']] },
  gewaehlt: (format: string) => `Gewählt: ${format}`,
  fehler: 'Das Format ließ sich nicht speichern. Bitte noch einmal versuchen.'
} as const;
