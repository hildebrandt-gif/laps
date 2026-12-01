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
      titel: 'Fünf Formate, vom Sprint bis zum Spendenlauf.',
      bild: 'Beispielansicht: Liste der Wettkampfformate',
      schaetzlauf: 'Schätzlauf',
      spendenlauf: 'Spendenlauf',
      regeln: {
        klassisch: 'Wer zuerst im Ziel ist, gewinnt.',
        paceUp: 'Jede Runde schneller als die davor.',
        lastOneStanding: 'Jede Runde im Takt. Wer bleibt übrig?',
        schaetzlauf: 'Ohne Uhr die eigene Zeit treffen.',
        spendenlauf: 'Runden sammeln für den guten Zweck.'
      }
    },

    startnummer: {
      marke: 'STARTNUMMERN',
      titel: 'Startnummern mit QR-Code selbst drucken.',
      bild: 'Beispielansicht: Startnummer 16 mit QR-Code',
      event: 'LAUFTREFF-ABEND',
      datum: '04.12.2026',
      nummer: '16',
      name: 'MICHI',
      scannen: 'IM ZIEL SCANNEN',
      fuss: (format: string) => `${format} · Runden à 2,19 km · Bad Wörishofen`,
      angaben: ['A5, A6 oder A4', 'QR-Code 5 cm', 'Eventfarbe & Logo']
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
      bild: 'Beispielansicht: Leaderboard eines Last One Standing mit Rundenzeiten',
      stand: (format: string) => `${format} · Runde 6`,
      zielschluss: 'Zielschluss',
      zielschlussZeit: '01:12',
      spalten: { platz: 'PL.', name: 'NAME', runde4: 'RUNDE 4', runde5: 'RUNDE 5', runde6: 'RUNDE 6', runden: 'RD.' },
      /* Last One Standing: gleiche Rundenzahl = gleicher Platz */
      zeilen: [
        { platz: '1', name: 'Andi', nummer: '05', r4: '07:58', r5: '08:05', r6: '08:10 ✓', runden: '6', stand: 'geschafft' },
        { platz: '1', name: 'Michi', nummer: '16', r4: '08:12', r5: '08:20', r6: '08:21 ✓', runden: '6', stand: 'geschafft' },
        { platz: '1', name: 'Stefan', nummer: '08', r4: '08:19', r5: '08:31', r6: '08:39 ✓', runden: '6', stand: 'geschafft' },
        { platz: '1', name: 'Lena', nummer: '06', r4: '08:41', r5: '08:52', r6: '08:47 ✓', runden: '6', stand: 'geschafft' },
        { platz: '5', name: 'Kai', nummer: '02', r4: '09:02', r5: '09:15', r6: 'unterwegs', runden: '5', stand: 'unterwegs' },
        { platz: '5', name: 'Sebastian', nummer: '14', r4: '09:21', r5: '09:40', r6: 'unterwegs', runden: '5', stand: 'unterwegs' },
        { platz: '7', name: 'Clara', nummer: '01', r4: '09:48', r5: '✕ raus', r6: '', runden: '4', stand: 'raus' }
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
      fuss: 'Bad Wörishofen · Freitag, 4. Dezember 2026 · Bis zum Schluss im Rennen',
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
