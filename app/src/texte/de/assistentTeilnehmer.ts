// Assistent, Schritt 3: Teilnehmer (design/screens/AssistentTeilnehmer)
export const assistentTeilnehmer = {
  marke: 'Schritt 3 · Teilnehmer',
  titel: 'Wer läuft mit?',
  anzahl: (n: number) => (n === 1 ? '1 Teilnehmer' : `${n} Teilnehmer`),
  /** Satz hinter der Anzahl; dazwischen steht das Zeichen des Griffs. */
  einleitung: { vorGriff: '. Startnummern werden automatisch vergeben. Reihenfolge ändern: Griff', nachGriff: 'gedrückt halten und ziehen.' },
  leer: 'Noch niemand eingetragen. Tippe unten den ersten Namen ein – die Startnummern werden automatisch vergeben.',

  liste: 'Teilnehmerliste',
  spalten: { nr: 'Nr.', name: 'Name', kids: 'Kids' },
  griff: (name: string) => `${name} verschieben`,
  griffHilfe: 'Gedrückt halten und ziehen oder mit den Pfeiltasten nach oben und unten verschieben.',
  verschoben: (name: string, stelle: number, von: number) => `${name} steht jetzt an Stelle ${stelle} von ${von}.`,
  kind: 'Kind',
  kindFuer: (name: string) => `${name}: Kind`,
  entfernen: (name: string) => `${name} entfernen`,
  entfernt: (name: string) => `${name} entfernt`,
  weitere: (n: number) => (n === 1 ? '1 weiteren anzeigen' : `${n} weitere anzeigen`),
  weniger: 'Weniger anzeigen',

  neu: {
    feld: 'Person hinzufügen',
    platzhalter: (nr: string) => `Name eintippen und Enter – bekommt Nr. ${nr}`,
    knopf: 'Hinzufügen'
  },

  mehrere: {
    knopf: 'Mehrere hinzufügen',
    marke: 'Mehrere hinzufügen',
    titel: 'Namensliste einfügen',
    feld: 'Namensliste',
    platzhalter: 'Eine Person pro Zeile, z. B. aus Forms',
    erkannt: (n: number) => (n === 0 ? 'Noch keine Namen erkannt' : n === 1 ? '1 Name erkannt' : `${n} Namen erkannt`),
    hinzufuegen: (n: number) => (n === 0 ? 'Hinzufügen' : `${n} Teilnehmer hinzufügen`),
    hinzugefuegt: (n: number) => `${n} Teilnehmer hinzugefügt`
  },

  gruppen: {
    titel: 'Wertungsgruppen',
    unter: 'Kids-Wertung',
    aus: 'Aus: nur Gesamtwertung. Markierungen gehen beim Ausschalten nicht verloren.',
    an: 'Kinder über „Kind“ markieren. Sie bekommen eine eigene Wertung, die Gesamtwertung enthält immer alle.',
    gesperrt: 'Bei Pace Up nach dem Start nicht mehr änderbar: Der Schalter bestimmt, ob Kinder und Erwachsene bei den Strafen getrennt verglichen werden.'
  },
  nummern: {
    titel: 'Startnummern beim Verschieben anpassen',
    text: 'Sind die Startnummern schon gedruckt, fragt die App vorher nach – sonst passen die QR-Codes nicht mehr.'
  },

  fehler: 'Das hat nicht geklappt. Bitte noch einmal versuchen.'
} as const;
