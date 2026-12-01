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
      bild: 'Beispielansicht: Startnummer 001 mit QR-Code',
      event: 'STADTLAUF MÜNCHEN',
      datum: '04.12.2026',
      nummer: '1',
      name: 'MAX MUSTERMANN',
      scannen: 'IM ZIEL SCANNEN',
      fuss: (format: string) => `${format} · 5 km · München`,
      verein: 'LAUFTREFF',
      angaben: ['A5, A6 oder A4', 'QR-Code inklusive', 'Eventfarbe & Logo']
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
      bild: 'Beispielansicht: Leaderboard eines Pace-Up-Rennens mit Rundenzeiten und den Plätzen 1 bis 7',
      stand: (format: string) => `${format} · nach Runde 3 von 4`,
      legende: { schneller: 'schneller', strafe: 'Strafzeit' },
      spalten: { platz: 'PL.', name: 'NAME', runde1: 'RUNDE 1', runde2: 'RUNDE 2', runde3: 'RUNDE 3', gesamt: 'GESAMT' },
      /* Pace Up: Plätze nach Gesamtzeit einschließlich Strafen, bewusst ohne geteilte Plätze */
      zeilen: [
        { name: 'Andi', nummer: '05', r1: '9:40', r2: '9:31', r2Schneller: true, r3: '9:22', r3Schneller: true, gesamt: '28:33' },
        { name: 'Stefan', nummer: '08', r1: '9:55', r2: '9:49', r2Schneller: true, r3: '9:51', r3Schneller: false, gesamt: '29:35' },
        { name: 'Lena', nummer: '06', r1: '10:05', r2: '9:58', r2Schneller: true, r3: '9:50', r3Schneller: true, gesamt: '29:53' },
        { name: 'Michi', nummer: '16', r1: '9:48', r2: '9:52', r2Schneller: false, r3: '9:41', r3Schneller: true, gesamt: '30:41' },
        { name: 'Sebastian', nummer: '14', r1: '10:30', r2: '10:22', r2Schneller: true, r3: '10:15', r3Schneller: true, gesamt: '31:07' },
        { name: 'Kai', nummer: '02', r1: '10:01', r2: '10:06', r2Schneller: false, r3: '9:59', r3Schneller: true, gesamt: '31:12' },
        { name: 'Clara', nummer: '01', r1: '10:40', r2: '10:35', r2Schneller: true, r3: '10:31', r3Schneller: true, gesamt: '31:46' }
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
