// Assistent, Schritt 2: Strecke & Regeln (design/screens/StreckeNormal, StreckePizza, StreckePaceRace, AssistentStrecke)

/** Zahl mit Komma und höchstens drei Nachkommastellen, ohne Nullen am Ende: 5 · 2,5 · 8,76 · 1,234 */
const zahl = (n: number): string => String(Math.round(n * 1000) / 1000).replace('.', ',');
/** Länge in Metern als Text: unter 1 km in Metern, darüber in Kilometern. */
const distanz = (meter: number): string => (meter >= 1000 ? `${zahl(meter / 1000)} km` : `${meter} m`);
const runden = (n: number): string => (n === 1 ? '1 Runde' : `${n} Runden`);
/** Startabstand als Text: „8 Minuten“, „1 Minute“, sonst mit Sekunden „7:30 Minuten“. */
export const startabstand = (sek: number): string => (sek % 60 ? `${Math.floor(sek / 60)}:${String(sek % 60).padStart(2, '0')} Minuten` : sek === 60 ? '1 Minute' : `${sek / 60} Minuten`);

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
    nameFehlt: 'Das Event braucht einen Namen.'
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
    paceUpHinweis: 'Alle starten jede Runde gemeinsam. Die nächste Runde startest du von Hand, wenn alle im Ziel sind.',
    paceRaceHinweis: 'Wer das Limit nicht schafft, scheidet aus. Die nächste Runde startest du von Hand, sobald alle zurück sind oder das Limit abgelaufen ist.',
    losHinweis: 'Wer beim nächsten Start nicht zurück ist, scheidet aus. Das Rennen endet, wenn höchstens eine Person übrig ist.',
    /* Schätzlauf (design/paket3/schaetzlauf, Vorlagen „anlegen_eigene“ und „anlegen_gemeinsam“) */
    schaetzung: {
      frage: 'Was wird geschätzt?',
      art: { eigene: 'Eigene Prognose', gemeinsam: 'Gleiche Zielzeit für alle' },
      erklaerung: {
        eigene: 'Jede Person schätzt vor dem Start ihre eigene Zeit. Fair für alle Tempos.',
        gemeinsam: (zielzeit: string) => `Alle laufen auf dieselbe Zielzeit, zum Beispiel ${zielzeit}. Gut für Schulklassen und Gruppen.`
      }
    }
  },
  /*
    Wellenstart und Einzelstart (design/AENDERUNGEN.md, „Wellenstart und Einzelstart“; Vorlagen „anlegen“ in design/startarten).
    Nur bei Classic Race, Schätzlauf und Spendenlauf. „Alle gemeinsam“ ist die Voreinstellung.
  */
  start: {
    frage: 'Wie wird gestartet?',
    art: { gemeinsam: 'Alle gemeinsam', wellen: 'In Wellen', einzeln: 'Einzeln' },
    erklaerung: {
      gemeinsam: 'Ein Start für alle, eine Uhr.',
      wellen: 'Gruppen starten nacheinander, z. B. erst die Kinder. Bei den Teilnehmern legst du fest, wer in welcher Welle läuft.',
      einzeln: 'Jede Person startet für sich, in der Reihenfolge der Teilnehmerliste. Ihre Uhr läuft ab dem eigenen Start.'
    },
    /** steht statt der Erklärung, wenn „Einzeln“ fehlt, weil eine feste Zeit gelaufen wird */
    ohneEinzeln: 'Bei fester Zeit gibt es keinen Einzelstart.',
    wie: { wellen: 'Wellen starten', einzeln: 'Einzeln starten' },
    hand: 'Von Hand',
    auto: 'Automatisch',
    abstand: 'Abstand (nur automatisch)',
    einheit: { wellen: 'min', einzeln: 's' },
    /* Zeile unter „Startart“ in Testlauf, „Rennen bereit“ und Einstellungen */
    kurz: {
      gemeinsam: 'Alle gemeinsam',
      wellen: (auto: boolean, sek: number) => (auto ? `In Wellen · automatisch alle ${startabstand(sek)}` : 'In Wellen · von Hand'),
      einzeln: (auto: boolean, sek: number) => (auto ? `Einzeln · automatisch alle ${sek} s` : 'Einzeln · von Hand')
    },
    /* Regel in „Dein Rennen“: wie gestartet wird und was gewertet wird */
    regel: {
      wellen: (auto: boolean, sek: number) => `${auto ? `Die Wellen starten automatisch im Abstand von ${startabstand(sek)}.` : 'Jede Welle startet für sich, von Hand.'} Gewertet wird die Zeit ab dem Start der eigenen Welle, alle zusammen in einer Wertung.`,
      einzeln: (auto: boolean, sek: number) => `${auto ? `Alle ${sek} Sekunden startet die nächste Person.` : 'Jede Person startet einzeln, von Hand.'} Gewertet wird die Zeit ab dem eigenen Start, alle zusammen in einer Wertung.`,
      /** feste Zeit mit Wellen: Die Laufzeit gilt je Welle */
      wellenZeit: (auto: boolean, sek: number) => `${auto ? `Die Wellen starten automatisch im Abstand von ${startabstand(sek)}.` : 'Jede Welle startet für sich, von Hand.'} Die Laufzeit zählt für jede Welle ab ihrem Start.`
    }
  },

  /* Textlink am Ende des Erklärungstexts, öffnet „So funktioniert’s“ */
  regelnAnzeigen: 'Regeln anzeigen',

  feld: {
    strecke: { titel: 'Länge der Strecke', hinweis: 'Unter 1 km in Metern, z. B. 100 m für einen Sprint.', hinweisSchaetzlauf: 'Unter 1 km in Metern, z. B. 400 m.' },
    zielzeit: { titel: 'Zielzeit für alle', hinweis: 'Diese Zeit sollen alle möglichst genau treffen.' },
    runde: { titel: 'Länge einer Runde' },
    anzahl: { titel: 'Anzahl Runden', hinweisPaceUp: 'Runde 1 ist die Ausgangsrunde ohne Strafe' },
    laufzeit: { titel: 'Laufzeit', hinweis: 'danach zählt die letzte vollständige Runde' },
    limit: { titel: 'Zeitlimit in Runde 1', hinweis: 'so lange haben alle für die erste Runde' },
    kuerzer: { titel: 'Jede Runde kürzer um', hinweis: 'in Sekunden' },
    /** Last One Standing: Der Startabstand ist zugleich das Zeitlimit jeder Runde */
    takt: { titel: 'Zeit pro Runde (Startabstand)', hinweis: (sek: number) => (sek === 60 ? 'jede Minute startet eine neue Runde' : `alle ${startabstand(sek)} startet eine neue Runde`) },
    einheit: { m: 'm', km: 'km', min: 'min', minSek: 'min:sek', s: 's', runden: (n: number) => (n === 1 ? 'Runde' : 'Runden') },
    verringern: (feld: string) => `${feld} verringern`,
    erhoehen: (feld: string) => `${feld} erhöhen`,
    /** Wert im Eingabefeld der Streckenlänge, wenn sie in Kilometern steht */
    kilometer: zahl
  },

  /* Pace Race: Vorschau der ersten acht Runden – je Runde das Limit und darunter das nötige Tempo */
  verlauf: {
    titel: 'So wird das Limit kürzer',
    limit: 'Limit',
    pace: 'Pace',
    runde: (r: number) => `R${r}`,
    hinweis: 'Pace in min/km, die für die Runde mindestens nötig ist',
    /** zum Vorlesen, eine Runde */
    zeile: (r: number, limit: string, pace: string) => `Runde ${r}: Limit ${limit}, ${pace} min/km`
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
      text: (rundeM: number, anzahl: number) => `${runden(anzahl)} à ${distanz(rundeM)}. Wer zuerst alle Runden schafft, gewinnt.`,
      /** nur die Strecke – bei Wellen- und Einzelstart folgt, wie gestartet und gewertet wird */
      kurz: (rundeM: number, anzahl: number) => `${runden(anzahl)} à ${distanz(rundeM)}.`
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
    },
    paceRace: {
      kennzahl: (limit: string) => limit,
      name: 'Limit in Runde 1',
      text: (rundeM: number, limit: string, kuerzer: number) =>
        `Jede Runde à ${distanz(rundeM)} muss im Limit geschafft sein. Es beginnt bei ${limit} und wird jede Runde ${kuerzer} s kürzer. Wer zuletzt übrig ist, gewinnt.`,
      /** Wo ein Limit steht, steht das nötige Tempo dabei */
      tempo: (pace: string) => `Nötig in Runde 1: schneller als ${pace} min/km`
    },
    los: {
      kennzahl: (limit: string) => limit,
      name: 'pro Runde',
      text: (rundeM: number, sek: number) => `${sek === 60 ? 'Jede Minute' : `Alle ${startabstand(sek)}`} startet eine Runde à ${distanz(rundeM)}. Wer zuletzt übrig ist, gewinnt.`,
      tempo: (pace: string) => `Nötig: schneller als ${pace} min/km`
    },
    schaetzlauf: {
      eigene: {
        kennzahl: (meter: number) => distanz(meter),
        name: 'ohne Uhr',
        text: 'Gelaufen wird ohne Uhr. Wer am nächsten an der eigenen Prognose ankommt, gewinnt. Die Zeiten bleiben bis zur Auflösung verdeckt.'
      },
      gemeinsam: {
        kennzahl: (zielzeit: string) => zielzeit,
        name: 'Zielzeit für alle',
        text: (meter: number, zielzeit: string) => `Gelaufen wird ohne Uhr über ${distanz(meter)}. Wer am nächsten an ${zielzeit} ankommt, gewinnt. Die Zeiten bleiben bis zur Auflösung verdeckt.`
      }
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
      // Last One Standing (design/screens/AssistentStrecke)
      autoStart: { name: 'Nächste Runde automatisch starten', text: 'mit Countdown, sobald der Startabstand um ist', kurz: 'Auto-Start' },
      vorlaeufig: { name: 'Vorläufiger Platz während der Runde', text: 'grau mit „Strafen folgen“, endgültig nach Rundenende', kurz: 'Vorläufiger Platz' },
      glocke: { name: 'Glocke zur letzten Runde', text: 'sobald die führende Person in die letzte Runde geht', kurz: 'Glocke' },
      countdown: { name: 'Start-Countdown', text: 'ab 3 Sekunden (3, 2, 1), dann das Startsignal', kurz: 'Countdown' },
      toene: { name: 'Töne', text: 'Countdown, Startsignal, Zieleinlauf, Hinweise', kurz: 'Töne' },
      // ein Schalter für Scansperre und Sicherheitsnachfrage (Entscheidung vom 02.12.2026); der Doppelscanschutz bleibt immer an
      hinweise: { name: 'Hinweis bei zu schnellen Zeiten', text: 'Ungewöhnlich schnelle Zeiten werden zurückgehalten und zählen erst nach „Trotzdem zählen“. Keine Erfassung geht verloren.', kurz: 'Hinweise' },
      scanner: { name: 'Bluetooth-Scanner', text: 'QR-Codes mit einem Handscanner erfassen. Testen im Testlauf oder in den App-Einstellungen.', kurz: 'Bluetooth-Scanner' }
    },
    /* feste Regeln des Formats als Zeilen, nicht einstellbar */
    fest: {
      // der Präzisionspreis ist bei Pace Up immer dabei, ohne Schalter (Entscheidung vom 05.12.2026)
      'pace-up': [['Präzisionspreis', 'zweite Wertung, immer dabei']],
      'pace-race': [
        ['Nächste Runde', 'startest du von Hand'],
        ['Rennende', 'automatisch, wenn höchstens eine Person übrig ist'],
        ['Kürzestes Limit', '1:00, danach bleibt es gleich']
      ],
      'last-one-standing': [['Rennende', 'automatisch, wenn höchstens eine Person übrig ist']]
    },
    gleichstand: {
      titel: 'Bei Gleichstand',
      wert: { ueberspringen: '1, 1, 3', fortlaufend: '1, 1, 2' },
      wahl: { ueberspringen: '1, 1, 3 · nächster Platz wird übersprungen', fortlaufend: '1, 1, 2 · Plätze fortlaufend' }
    }
  }
} as const;
