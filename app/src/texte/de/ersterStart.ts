// Erster Start, leere App (design/erststart/Erststart_Texte_und_Gestaltung.md, Abschnitte 2 bis 4; design/AENDERUNGEN.md,
// „Erster Start überarbeitet (Teilpaket 2.14)“). Die Vorschauen zeigen das Beispielrennen der Webseite: „Lauftreff-Abend“,
// Pace Up, 3 Runden à 1 km, sechs Personen. tests/neu/erststart.test.ts rechnet es mit der Rennlogik nach.
import { CLAIM } from '../name';
export const ersterStart = {
  /** steht nur hier: unter dem Logo */
  claim: CLAIM,
  /** zwei Zeilen */
  titel: ['Euer Rennen', 'beginnt hier.'],
  /** wortgleich mit dem Einstieg der Webseite (webseite/index.html) */
  text: 'Organisiere euren eigenen Wettkampf. AnyRace verbindet Zeitmessung und automatische Wertung mit klassischen und besonderen Rennformaten. Startnummern, Ergebnisse und Urkunden gehören dazu.',
  proberennen: 'Proberennen starten',
  anlegen: 'Event anlegen',
  beispiel: 'Im Proberennen sind sechs Beispielteilnehmer schon dabei.',
  beta: 'Kostenlose Beta · Ohne Konto',

  /* Vorschauen: Ansichten der App mit dem Beispielrennen. Bilder, nichts davon ist bedienbar. */
  tafeln: {
    bereich: 'Ein Blick in die App',

    zeiten: {
      name: 'Zeiten',
      marke: 'ZEITERFASSUNG',
      titel: 'Zeiten erfassen. Direkt am Ziel.',
      text: 'Erfasse Runden und Zieleinläufe per Antippen, Startnummer oder QR-Scan.',
      bild: 'Beispielansicht: Zeiterfassung in Runde 3, zwei von sechs sind im Ziel',
      runde: (format: string) => `${format} · Runde 3 von 3`,
      imZiel: '2 von 6 im Ziel',
      zeit: '04:25',
      unterwegs: 'unterwegs',
      /* in der Reihenfolge der Startnummern, wie in Race Control */
      kacheln: [
        { nummer: '02', name: 'Kai', zeit: '' },
        { nummer: '05', name: 'Andi', zeit: '04:12' },
        { nummer: '06', name: 'Lena', zeit: '' },
        { nummer: '08', name: 'Stefan', zeit: '' },
        { nummer: '14', name: 'Clara', zeit: '' },
        { nummer: '16', name: 'Michi', zeit: '04:25' }
      ],
      wege: ['Antippen', 'Startnummer', 'QR-Scan']
    },

    wertung: {
      name: 'Wertung',
      marke: 'WERTUNG',
      titel: 'Den Rennstand im Blick.',
      text: 'AnyRace berechnet Zeiten, Runden und Platzierungen nach den Regeln eures Formats.',
      bild: 'Beispielansicht: Stand eines Pace-Up-Rennens nach Runde 3 mit den Plätzen 1 bis 6',
      stand: (format: string) => `${format} · Stand nach Runde 3`,
      strecke: '3 × 1 km',
      spalten: { platz: 'PL.', name: 'NAME', runden: ['RUNDE 1', 'RUNDE 2', 'RUNDE 3'], strafe: 'STRAFE', gesamt: 'GESAMT' },
      keineStrafe: '–',
      /* Alle außer Clara laufen jede Runde schneller; Clara ist in Runde 3 langsamer als in Runde 2 und bekommt 0:07 Strafe. */
      zeilen: [
        { name: 'Andi', nummer: '05', runden: ['4:26', '4:13', '4:12'], strafe: '', gesamt: '12:51' },
        { name: 'Michi', nummer: '16', runden: ['4:29', '4:26', '4:25'], strafe: '', gesamt: '13:20' },
        { name: 'Lena', nummer: '06', runden: ['4:38', '4:35', '4:31'], strafe: '', gesamt: '13:44' },
        { name: 'Stefan', nummer: '08', runden: ['4:44', '4:41', '4:37'], strafe: '', gesamt: '14:02' },
        { name: 'Clara', nummer: '14', runden: ['4:50', '4:46', '4:48'], strafe: '+0:07', gesamt: '14:31' },
        { name: 'Kai', nummer: '02', runden: ['5:03', '5:00', '4:55'], strafe: '', gesamt: '14:58' }
      ]
    },

    startnummer: {
      name: 'Startnummern',
      marke: 'STARTNUMMERN',
      titel: 'Eure Namen. Eure Startnummern.',
      text: 'Drucke eure Startnummern mit Namen und QR-Code direkt aus der App.',
      bild: 'Beispielansicht: Startnummer 06 von Lena mit QR-Code',
      event: 'Lauftreff-Abend',
      datum: '04.12.2026',
      nummer: '6',
      person: 'Lena',
      fuss: (format: string) => `${format} · 3 × 1 km`,
      angaben: ['A5 oder A4', 'QR-Code inklusive']
    },

    urkunde: {
      name: 'Urkunden',
      marke: 'URKUNDEN',
      titel: 'Ein Ergebnis zum Mitnehmen.',
      text: 'Drucke persönliche Urkunden mit den Ergebnissen eures Rennens.',
      bild: 'Beispielansicht: Urkunde von Andi mit Platz 1, drei Rundenzeiten und Wertung',
      event: 'Lauftreff-Abend',
      urkunde: 'URKUNDE',
      fuer: 'URKUNDE FÜR',
      person: 'Andi',
      zeile: (format: string) => `Startnummer 05 · ${format}`,
      rundenTitel: 'DEINE 3 RUNDEN',
      runden: [
        { runde: 'R1', zeit: '4:26', anteil: 100, beste: false },
        { runde: 'R2', zeit: '4:13', anteil: 95, beste: false },
        { runde: 'R3', zeit: '4:12', anteil: 95, beste: true }
      ],
      schnellste: 'schnellste Runde',
      platz: '1.',
      platzWort: 'PLATZ',
      wertung: 'GESAMTWERTUNG',
      werte: [
        { titel: 'RUNDEN', wert: '3', zusatz: '3 km' },
        { titel: 'WERTUNG', wert: '12:51', zusatz: 'ohne Strafe' },
        { titel: 'SCHNELLSTE RUNDE', wert: '4:12', zusatz: 'Runde 3 · 4:12 min/km' }
      ],
      fuss: 'Freitag, 4. Dezember 2026 · 3 × 1 km'
    },

    /* Nur die Formate, die es gibt. Mit Paket 3 kommen die weiteren dazu, sobald sie nutzbar sind. */
    formate: {
      name: 'Formate',
      marke: 'RENNFORMATE',
      titel: 'Welches Rennen passt zu euch?',
      text: '',
      bild: 'Beispielansicht: die drei Rennformate',
      regeln: {
        klassisch: 'Eine feste Strecke, eine Rundenzahl oder möglichst viele Runden in einer vorgegebenen Zeit.',
        paceUp: 'Jede Runde schneller. Sonst kann eine Zeitstrafe dazukommen.',
        paceRace: 'Das Zeitlimit wird jede Runde kürzer. Wer es verpasst, scheidet aus.'
      },
      abschluss: 'Alle drei Formate kannst du im Proberennen ausprobieren.',
      // geplante Formate, nur als eine zurückhaltende Zeile (design/AENDERUNGEN.md, „Nachtrag 08.12. (geplante Formate)“);
      // sobald eines nutzbar ist, wandert es aus dieser Zeile nach oben zu den Formaten
      bald: 'Bald dabei: Last One Standing, Schätzlauf, Spendenlauf.'
    }
  },

  offline: {
    titel: 'Auch ohne Netz startklar.',
    text: 'Öffne die App vor eurem Rennen mit Internet. Sobald „Offline bereit“ erscheint, funktionieren Zeiterfassung und Auswertung auch ohne Netz.',
    /* der echte Stand dieses Geräts */
    stand: {
      bereit: 'Offline bereit ✓',
      vorbereitung: 'Wird für den Offline-Betrieb vorbereitet …',
      fehler: 'Offline noch nicht bereit'
    },
    home: 'Auf dem Home-Bildschirm ist AnyRace schneller zur Hand.'
  },

  speicher: {
    titel: 'Auf diesem Gerät gespeichert.',
    text: 'Deine Eingaben werden automatisch im Browser gespeichert. Für eine zusätzliche Kopie nutze „Sicherung speichern“ in der App.',
    sicherungLaden: 'Sicherung laden'
  }
} as const;
