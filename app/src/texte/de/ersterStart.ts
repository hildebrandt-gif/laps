// Erster Start, leere App (design/screens/ErsterStart)
export const ersterStart = {
  titel: 'Dein eigener Wettkampftag. In wenigen Schritten.',
  text: 'Vom Lauftreff-Abend bis zum Spendenlauf: Teilnehmer eintragen, Startschuss, im Ziel antippen. Die App misst, wertet und druckt die Urkunden.',
  schritte: [
    { titel: 'Format wählen', text: 'vom klassischen Rennen bis Pace Up' },
    { titel: 'Teilnehmer eintragen', text: 'Startnummern druckt die App' },
    { titel: 'Loslaufen', text: 'antippen, Nummer eingeben oder scannen' }
  ],
  anlegen: 'Erstes Event anlegen',
  proberennen: 'Proberennen starten',

  /* Bildtafeln: Vorschau auf Ansichten der App, mit Beispieldaten */
  tafeln: {
    bereich: 'So sieht es aus',
    zaehler: (nr: number, von: number) => `${nr} / ${von}`,
    punkt: (nr: number, von: number) => `Ansicht ${nr} von ${von}`,
    weiter: 'Weiter ›',
    vonVorn: 'Von vorn',

    formate: {
      marke: 'WETTKAMPFFORMATE',
      /* Ausblick auf Version 1: alle sechs geplanten Formate, nicht nur die der Beta (design/AENDERUNGEN.md, „Nach Teilpaket 2.7“) */
      titel: 'Sechs Formate, vom Sprint bis zum Spendenlauf.',
      bild: 'Beispielansicht: Liste der Wettkampfformate',
      paceRace: 'Pace Race',
      schaetzlauf: 'Schätzlauf',
      spendenlauf: 'Spendenlauf',
      regeln: {
        klassisch: 'Wer zuerst im Ziel ist, gewinnt.',
        paceUp: 'Jede Runde schneller als die davor.',
        /* vorläufig, nach design/screens (iPhoneNeuesEvent: „Limit wird jede Runde kürzer“); die geprüften Texte folgen mit Teilpaket 2.8 */
        paceRace: 'Das Limit wird jede Runde kürzer.',
        lastOneStanding: 'Jede Runde im Takt. Wer bleibt übrig?',
        schaetzlauf: 'Ohne Uhr die eigene Zeit treffen.',
        spendenlauf: 'Runden sammeln für den guten Zweck.'
      }
    },

    startnummer: {
      marke: 'STARTNUMMERN',
      titel: 'Startnummern mit QR-Code selbst drucken.',
      bild: 'Beispielansicht: Startnummer 001 mit QR-Code',
      event: 'STADTLAUF MÜNCHEN',
      datum: '04.12.2026',
      nummer: '1',
      name: 'MAX MUSTERMANN',
      fuss: (format: string) => `${format} · 5 km · München`,
      verein: 'LAUFTREFF',
      /* Beta; mit Version 1 wieder „A5, A6 oder A4“ und „Eventfarbe & Logo“ */
      angaben: ['A5 oder A4', 'QR-Code inklusive', 'Auf jedem Drucker']
    },

    erfassung: {
      marke: 'ZEITERFASSUNG',
      titel: 'Im Ziel antippen, Nummer eintippen oder scannen.',
      bild: 'Beispielansicht: Zeiterfassung mit Startnummern zum Antippen',
      rennzeit: 'RENNZEIT',
      zeit: '24:07',
      imZiel: '✓ im Ziel',
      antippen: 'antippen',
      kacheln: [
        { nummer: '05', name: 'Andi', imZiel: true },
        { nummer: '16', name: 'Michi', imZiel: true },
        { nummer: '08', name: 'Stefan', imZiel: false },
        { nummer: '06', name: 'Lena', imZiel: false },
        { nummer: '02', name: 'Kai', imZiel: false },
        { nummer: '14', name: 'Clara', imZiel: false }
      ],
      wege: ['Antippen', '123 Nummer', 'QR-Scan']
    },

    leaderboard: {
      marke: 'LEADERBOARD',
      titel: 'Jeder Zieleinlauf landet sofort im Leaderboard.',
      bild: 'Beispielansicht: Endstand eines Last-One-Standing-Rennens mit den Plätzen 1 bis 7',
      stand: (format: string) => `${format} · Endstand`,
      limit: { vor: 'Limit ', zeit: '10:00', nach: ' pro Runde' },
      spalten: { platz: 'PL.', name: 'NAME', runden: ['RUNDE 5', 'RUNDE 6', 'RUNDE 7'], anzahl: 'RD.' },
      raus: '✕ raus',
      /* Last One Standing, Endstand: Jede Person ist in einer anderen Runde ausgeschieden – so gibt es keine geteilten Plätze. */
      zeilen: [
        { name: 'Andi', neben: '05', zeiten: ['08:05', '08:10', '09:04'], runden: 7 },
        { name: 'Michi', neben: '16', zeiten: ['08:20', '08:21', '✕ raus'], runden: 6 },
        { name: 'Stefan', neben: '08', zeiten: ['08:31', '✕ raus', ''], runden: 5 },
        { name: 'Lena', neben: '06', zeiten: ['✕ raus', '', ''], runden: 4 },
        { name: 'Kai', neben: 'raus in Runde 4', zeiten: ['', '', ''], runden: 3 },
        { name: 'Sebastian', neben: 'raus in Runde 3', zeiten: ['', '', ''], runden: 2 },
        { name: 'Clara', neben: 'raus in Runde 2', zeiten: ['', '', ''], runden: 1 }
      ]
    },

    urkunde: {
      marke: 'URKUNDEN',
      titel: 'Für alle eine Urkunde zum Mitnehmen.',
      bild: 'Beispielansicht: Urkunde mit Platz, Rundenzeiten und Gesamtzeit',
      event: 'LAUFTREFF-ABEND',
      urkunde: 'URKUNDE',
      fuer: 'URKUNDE FÜR',
      name: 'Andi',
      zeile: (format: string) => `Startnummer 05 · ${format}`,
      rundenTitel: 'DEINE 7 RUNDEN',
      runden: [
        { runde: 'R1', zeit: '08:20', anteil: 82, beste: false },
        { runde: 'R2', zeit: '07:55', anteil: 78, beste: false },
        { runde: 'R3', zeit: '07:41', anteil: 76, beste: true },
        { runde: 'R4', zeit: '07:58', anteil: 79, beste: false },
        { runde: 'R5', zeit: '08:05', anteil: 80, beste: false },
        { runde: 'R6', zeit: '08:10', anteil: 81, beste: false },
        { runde: 'R7', zeit: '09:04', anteil: 90, beste: false }
      ],
      platz: '1.',
      platzWort: 'PLATZ',
      wertung: 'GESAMTWERTUNG',
      werte: [
        { titel: 'RUNDEN', wert: '7', zusatz: '15,33 km' },
        { titel: 'GESAMTZEIT', wert: '57:13', zusatz: 'Ø 8:10 pro Runde' },
        { titel: 'BESTE RUNDE', wert: '07:41', zusatz: 'Runde 3' }
      ],
      fuss: 'München · Freitag, 4. Dezember 2026 · Bis zum Schluss im Rennen',
      veranstalter: 'LAUFTREFF'
    }
  },

  offline: {
    titel: 'Für Rennen ohne Netz',
    stand: {
      bereit: 'Offline bereit ✓',
      vorbereitung: 'Wird für den Offline-Betrieb vorbereitet …',
      fehler: 'Offline noch nicht bereit'
    },
    text: {
      bereit: 'App einmal mit Internet öffnen, bis „Offline bereit“ erscheint. Zum Home-Bildschirm hinzufügen macht den Start bequemer.',
      vorbereitung: 'App einmal mit Internet öffnen, bis „Offline bereit“ erscheint. Zum Home-Bildschirm hinzufügen macht den Start bequemer.',
      fehler: 'Bitte die App mit Internet noch einmal öffnen, bis „Offline bereit“ erscheint. Zum Home-Bildschirm hinzufügen macht den Start bequemer.'
    }
  },

  konto: {
    titel: 'Kein Konto nötig',
    text: 'Alles bleibt auf diesem Gerät und wird nach jeder Eingabe gespeichert.',
    sicherungLaden: 'Sicherung laden'
  }
} as const;
