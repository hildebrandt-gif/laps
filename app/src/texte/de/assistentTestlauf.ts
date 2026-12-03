// Assistent, Schritt 4: Testlauf (design/screens/AssistentTest)
export const assistentTestlauf = {
  marke: 'Schritt 4 · Testlauf',
  titel: 'Alles bereit? Kurzer Test vor dem Start.',
  text: 'Nichts davon ist Pflicht – aber jeder Punkt erspart Stress am Renntag.',
  liste: 'Prüfungen',
  erledigt: 'erledigt',
  offen: 'noch offen',

  antippen: {
    name: 'Zieleingabe testen',
    offen: 'Probe-Läufer antippen und seine Startnummer 16 eintippen – so erfasst du im Rennen jemanden im Ziel.',
    /** Stand der beiden Wege (design/screens/AssistentTest: „Antippen ✓ · Startnummer ✓“) */
    stand: (getippt: boolean, nummer: boolean) => `Antippen ${getippt ? '✓' : 'noch offen'} · Startnummer ${nummer ? '✓' : 'noch offen'}`,
    falsch: (nummer: string) => `Unbekannte Startnummer. Der Probe-Läufer hat die ${nummer}.`,
    feld: 'Startnummer des Probe-Läufers',
    platzhalter: 'Nr.',
    bestaetigen: 'Im Ziel',
    /** Der Probe-Läufer: nur zum Ausprobieren, er steht nicht in der Teilnehmerliste. */
    nummer: '16',
    laeufer: 'Probe-Läufer',
    unterwegs: 'unterwegs',
    imZiel: '✓ im Ziel',
    knopf: (nummer: string, name: string) => `${name} mit Startnummer ${nummer} antippen`
  },
  scanner: {
    name: 'Bluetooth-Scanner testen',
    offen: 'Scanner verbinden und den QR-Code einer Startnummer oder den Test-QR-Code scannen.',
    testErkannt: 'Test-QR-Code gelesen – der Scanner funktioniert.',
    testKnopf: 'Test-QR-Code zeigen',
    testTitel: 'Test-QR-Code',
    testText: 'Diesen Code mit dem Bluetooth-Scanner vom Bildschirm lesen. Er prüft nur den Scanner und zählt nie als Teilnehmer.',
    testBild: 'Test-QR-Code für den Scanner',
    testZu: 'Schließen',
    erkannt: (code: string, nummer: number, name?: string) => `Zuletzt gescannt: ${code} · Startnummer ${nummer}${name ? ' · ' + name : ''}`,
    unbekannt: (code: string) => `„${code}“ ist kein Code einer Startnummer. Bitte den QR-Code einer Startnummer oder den Test-QR-Code scannen.`,
    wartet: 'Wartet auf Scan',
    nummer: (nummer: number) => `Nr. ${nummer}`
  },
  ton: {
    name: 'Töne testen',
    offen: 'Countdown und Startsignal abspielen und die Lautstärke prüfen.',
    erledigt: 'Countdown und Startsignal gehört',
    stumm: 'Es kam kein Ton. Bitte noch einmal tippen und Lautstärke und Stummschaltung prüfen.',
    laeuft: 'Ton wird gestartet …',
    abspielen: '▶ Abspielen',
    nochmal: '▶ Nochmal'
  },

  geraet: {
    name: 'iPad vorbereiten',
    text: 'Hinweis: Automatische Sperre aus · Akku über 50 %',
    erledigt: 'Anleitung gelesen · Automatische Sperre aus, Akku über 50 %',
    knopf: 'Anleitung',
    verstanden: 'Verstanden',
    schritte: [
      'Einstellungen des Geräts öffnen: „Anzeige & Helligkeit“ → „Automatische Sperre“ → „Nie“. So geht der Bildschirm während des Rennens nicht aus.',
      'Akku über 50 % oder Ladegerät bzw. Powerbank bereithalten.',
      'Helligkeit hoch stellen; in der Sonne hilft der Sonnenmodus der App.',
      'Nach dem Rennen die automatische Sperre wieder einschalten.'
    ]
  },

  zusammenfassung: 'Zusammenfassung',
  zeile: { format: 'Format', strecke: 'Strecke', laufzeit: 'Laufzeit', runde: 'Runde', start: 'Start', teilnehmer: 'Teilnehmer' },
  /** Streckenlänge: unter 1 km in Metern */
  laenge: (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km.toLocaleString('de-DE', { maximumFractionDigits: 2 })} km`),
  rundenA: (runden: number, laenge: string) => (runden === 1 ? `1 Runde à ${laenge}` : `${runden} Runden à ${laenge}`),
  dauer: (sek: number) => {
    const min = Math.floor(sek / 60), rest = Math.round(sek % 60);
    if (rest) return `${min}:${String(rest).padStart(2, '0')} min`;
    return min === 1 ? '1 Minute' : `${min} Minuten`;
  },
  wochentage: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
  monate: ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'],
  datum: (wochentag: string, tag: number, monat: string) => `${wochentag}, ${tag}. ${monat}`,
  datumOffen: 'Datum offen',
  teilnehmer: (alle: number, kinder: number) =>
    alle === 0 ? 'noch keine' : kinder === 0 ? `${alle}` : `${alle} · ${kinder === 1 ? '1 Kind' : kinder + ' Kinder'}`,
  hinweis: 'Bis zum Start lässt sich alles noch ändern. Danach bleiben Nachmeldungen, Korrekturen und unkritische Einstellungen möglich.',

  freiwillig: 'Alles freiwillig – du kannst auch direkt speichern.',
  speichern: 'Event speichern',
  fehler: 'Das Event ließ sich nicht speichern. Bitte noch einmal versuchen.'
} as const;
