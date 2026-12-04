// Texte des Assistenten „Neues Event“: Rahmen (Schrittleiste, Zurück, Weiter).
export const assistent = {
  neuesEvent: 'Neues Event',
  // oben links, mit Pfeil: führt eine Ebene zurück zu „Meine Events“
  zurueckOben: '‹ Neues Event',
  zurueckObenLang: 'Zurück zu „Meine Events“',
  schritte: { titel: 'Schritte', namen: ['Format', 'Strecke & Regeln', 'Teilnehmer', 'Testlauf'] },
  zurueck: 'Zurück',
  weiter: (ziel: string) => `Weiter: ${ziel}`,
  /** Name eines neuen Events, bis der Veranstalter ihn ändert */
  ohneName: 'Mein Event',
  nichtGefunden: { titel: 'Dieses Event gibt es nicht mehr', text: 'Es wurde gelöscht oder liegt auf einem anderen Gerät.' },
  schonGestartet: 'Das Rennen hat schon begonnen. Änderungen findest du im Event unter „Einstellungen“.'
} as const;
