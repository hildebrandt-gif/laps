// Wertungsgruppen und Geschlecht (Teilpaket 3.2): Spalten der Teilnehmerliste, Kasten „Wertungsgruppen“, Nachmeldung.
// Die Namen der Wertungen selbst („Damen“, „Herren“, „Divers“) stehen bei den Ergebnissen (ergebnis.wertung).
const personen = (n: number): string => (n === 1 ? '1 Person' : `${n} Personen`);

export const wertungsgruppen = {
  spalten: { geschlecht: 'Geschlecht', gruppe: 'Wertungsgruppe' },
  geschlecht: { w: 'weiblich', m: 'männlich', d: 'divers', keine: 'keine Angabe' },
  /** in der schmalen Spalte der Liste, wenn nichts gewählt ist */
  geschlechtLeer: '–',
  geschlechtVon: (name: string) => `Geschlecht von ${name}`,
  gruppeVon: (name: string) => `Wertungsgruppe von ${name}`,
  keineGruppe: 'keine',
  /** letzter Eintrag der Auswahl in der Liste: legt eine Gruppe an und trägt die Person gleich ein */
  neueGruppe: '+ Neue Gruppe …',

  kasten: {
    liste: 'Wertungsgruppen dieses Events',
    personen,
    neu: '+ Neue Gruppe',
    neuTitel: 'Neue Wertungsgruppe',
    neuFeld: 'Name der Gruppe',
    neuPlatzhalter: 'z. B. Jugend',
    anlegen: 'Anlegen',
    angelegt: (name: string) => `Gruppe „${name}“ angelegt`,
    umbenennen: (name: string) => `Gruppe ${name} umbenennen`,
    nameFeld: (name: string) => `Name der Gruppe ${name}`,
    loeschen: (name: string) => `Gruppe ${name} löschen`,
    frage: {
      titel: (name: string) => `Gruppe „${name}“ löschen?`,
      text: (n: number) => (n === 0 ? 'In dieser Gruppe ist niemand.' : `${personen(n)} ${n === 1 ? 'steht' : 'stehen'} danach auf „keine“. Zeiten und Gesamtwertung bleiben, wie sie sind.`),
      ja: 'Gruppe löschen'
    },
    geloescht: (name: string) => `Gruppe „${name}“ gelöscht`,
    hinweis: 'Kinder über „Kind“ markieren; Damen, Herren und Divers ergeben sich aus dem Geschlecht. Jede Person ist in höchstens einer Gruppe. Jede Wertung zählt ihre Plätze für sich, die Gesamtwertung enthält immer alle.',
    fehler: {
      'name-fehlt': 'Bitte einen Namen eintragen.',
      'name-zu-lang': 'Der Name ist zu lang (höchstens 24 Zeichen).',
      'gruppe-vorhanden': 'Diesen Namen gibt es schon als Wertung.',
      sonst: 'Das hat nicht geklappt. Bitte noch einmal versuchen.'
    }
  }
} as const;
