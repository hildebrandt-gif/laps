// Assistent, Schritt 2: Strecke & Regeln (design/screens/StreckeNormal, StreckePizza)

/** Zahl mit Komma und höchstens drei Nachkommastellen, ohne Nullen am Ende: 5 · 2,5 · 8,76 · 1,234 */
const zahl = (n: number): string => String(Math.round(n * 1000) / 1000).replace('.', ',');
/** Länge in Metern als Text: unter 1 km in Metern, darüber in Kilometern. */
const distanz = (meter: number): string => (meter >= 1000 ? `${zahl(meter / 1000)} km` : `${meter} m`);
const runden = (n: number): string => (n === 1 ? '1 Runde' : `${n} Runden`);

export const assistentStrecke = {
  marke: 'Schritt 2 · Strecke & Regeln',
  formatAendern: 'Format ändern',
  nichtGespeichert: 'Das ließ sich nicht speichern. Bitte noch einmal versuchen.',

  event: {
    titel: 'Event',
    name: 'Eventname',
    datum: 'Datum',
    ort: 'Ort (für Urkunden)',
    start: 'Start',
    nameFehlt: 'Das Event braucht einen Namen. Der bisherige Name bleibt.'
  },

  wertung: {
    titel: 'Strecke & Wertung',
    frage: 'Wie wird gewertet?',
    art: { strecke: 'Strecke', runden: 'Feste Rundenzahl', zeit: 'Feste Zeit' },
    erklaerung: {
      strecke: 'Eine Distanz von Start bis Ziel. Jede Person wird im Ziel einmal erfasst. Wer zuerst ankommt, gewinnt.',
      runden: 'Alle laufen gleich viele Runden. Jede Zieldurchfahrt wird erfasst, die App zählt mit.',
      zeit: 'Gelaufen wird eine feste Zeit. Wer die meisten Runden schafft, gewinnt.'
    },
    paceUpHinweis: 'Alle starten jede Runde gemeinsam. Die nächste Runde startest du von Hand, wenn alle im Ziel sind.'
  },

  feld: {
    strecke: { titel: 'Länge der Strecke', hinweis: 'Unter 1 km in Metern, z. B. 100 m für einen Sprint.' },
    runde: { titel: 'Länge einer Runde' },
    anzahl: { titel: 'Anzahl Runden', hinweisPaceUp: 'Runde 1 ist die Ausgangsrunde ohne Strafe' },
    laufzeit: { titel: 'Laufzeit', hinweis: 'danach zählt die letzte vollständige Runde' },
    einheit: { m: 'm', km: 'km', min: 'min', runden: (n: number) => (n === 1 ? 'Runde' : 'Runden') },
    verringern: (feld: string) => `${feld} verringern`,
    erhoehen: (feld: string) => `${feld} erhöhen`,
    /** Wert im Eingabefeld der Streckenlänge, wenn sie in Kilometern steht */
    kilometer: zahl
  },

  vorschau: {
    titel: 'Dein Rennen',
    startnummer: 'Vorschau der Startnummer',
    beispielName: 'Max Mustermann',
    beispielNummer: '1',
    zeile: (format: string, kennzahl: string) => `${format} · ${kennzahl}`
  },

  /* Große Kennzahl, Bezeichnung und ein Satz Regel – rechnet mit den Eingaben mit */
  regel: {
    strecke: {
      kennzahl: (meter: number) => distanz(meter),
      name: 'Strecke',
      text: 'Alle starten gemeinsam. Wer zuerst im Ziel ist, gewinnt.'
    },
    runden: {
      kennzahl: (rundeM: number, anzahl: number) => distanz(rundeM * anzahl),
      name: 'Gesamtstrecke',
      text: (rundeM: number, anzahl: number) => `${runden(anzahl)} à ${distanz(rundeM)}. Wer zuerst alle Runden schafft, gewinnt.`
    },
    zeit: {
      kennzahl: (minuten: number) => `${minuten} min`,
      name: 'Laufzeit',
      text: (rundeM: number) => `Runden à ${distanz(rundeM)}. Die meisten Runden gewinnen; bei Gleichstand, wer früher dort war.`
    },
    paceUp: {
      kennzahl: (rundeM: number, anzahl: number) => distanz(rundeM * anzahl),
      name: 'Gesamtstrecke',
      text: (rundeM: number, anzahl: number) =>
        `${runden(anzahl)} à ${distanz(rundeM)}. Jede Runde muss schneller sein als die eigene davor – sonst Strafe: langsamste Zeit der Runde minus eigene Zeit, für Kinder und Erwachsene getrennt. Die kleinste Gesamtzeit gewinnt.`
    }
  },

  optionen: {
    titel: 'Optionen',
    einleitung: 'Voreingestellt nach deinen Standards (Zahnrad in „Meine Events“). Änderungen hier gelten nur für dieses Event.',
    /* Vorschau auf dem Knopf: die ersten zwei Optionen mit „an“/„aus“, dahinter die Zahl der übrigen */
    an: (kurz: string) => `${kurz} an`,
    aus: (kurz: string) => `${kurz} aus`,
    weitere: (n: number) => `+${n}`,
    schalter: {
      vorlaeufig: { name: 'Vorläufiger Platz während der Runde', text: 'grau mit „Strafen folgen“, endgültig nach Rundenende', kurz: 'Vorläufiger Platz' },
      praezision: { name: 'Präzisionswertung', text: 'zweite Wertung: wer seine Runden am gleichmäßigsten steigert', kurz: 'Präzisionswertung' },
      glocke: { name: 'Glocke zur letzten Runde', text: 'sobald die führende Person in die letzte Runde geht', kurz: 'Glocke' },
      countdown: { name: 'Start-Countdown', text: 'ab 10 Sekunden, Töne ab 3, dann das Startsignal', kurz: 'Countdown' },
      toene: { name: 'Töne', text: 'Countdown, Startsignal, Zieleinlauf, Hinweise', kurz: 'Töne' },
      // ein Schalter für Scansperre und Sicherheitsnachfrage (Entscheidung vom 02.12.2026); der Doppelscanschutz bleibt immer an
      hinweise: { name: 'Hinweis bei zu schnellen Zeiten', text: 'Ungewöhnlich schnelle Zeiten werden zurückgehalten und zählen erst nach „Trotzdem zählen“. Keine Erfassung geht verloren.', kurz: 'Hinweise' },
      // Im Entwurf: „Koppeln und testen in den App-Einstellungen“ – die kommen mit Teilpaket 2.6; bis dahin prüft der Testlauf den Scanner.
      scanner: { name: 'Bluetooth-Scanner', text: 'QR-Codes mit einem Handscanner erfassen. Geprüft wird er im Testlauf.', kurz: 'Bluetooth-Scanner' }
    },
    gleichstand: {
      titel: 'Bei Gleichstand',
      text: 'Gleiche Leistung ist immer derselbe Platz.',
      wahl: { ueberspringen: 'Nächster Platz wird übersprungen (1, 1, 3)', fortlaufend: 'Plätze fortlaufend (1, 1, 2)' }
    }
  }
} as const;
