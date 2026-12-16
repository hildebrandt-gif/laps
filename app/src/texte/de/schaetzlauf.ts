// Schätzlauf (Teilpaket 3.3): Texte nach design/AENDERUNGEN.md („Schätzlauf: Regeln und Screens“) und den Vorlagen in design/paket3/schaetzlauf.
const prognosen = (n: number, von: number) => `${n} von ${von} Prognosen`;
/** Abweichung als Wort: „4 Sekunden“, „1 Sekunde“, ab einer Minute „1:12 Minuten“ */
export const abweichungWort = (sek: number): string => (sek === 1 ? '1 Sekunde' : sek < 60 ? `${sek} Sekunden` : `${Math.floor(sek / 60)}:${String(sek % 60).padStart(2, '0')} Minuten`);

export const schaetzlauf = {
  /* Eingabefeld für eine Prognose (Teilnehmerliste, „Rennen bereit“, Fenster beim Start, Nachmeldung, Korrekturmodus) */
  feld: {
    spalte: 'Prognose',
    platzhalter: 'min:sek',
    fuer: (name: string) => `Prognose von ${name}`,
    ungueltig: 'Bitte als Minuten und Sekunden eintragen, zum Beispiel 27:30.',
    fehler: 'Die Prognose ließ sich nicht speichern. Bitte noch einmal versuchen.',
    gesperrt: 'Seit dem Start gesperrt. Tippfehler korrigierst du im Korrekturmodus.'
  },
  prognosen,

  /* Assistent, Schritt 3 (Vorlage „prognosen“) */
  teilnehmer: {
    titel: 'Wer läuft mit – und wie schnell?',
    /** fett vor dem Satz: „6 Teilnehmer · 5 von 6 Prognosen“ */
    zaehler: (teilnehmer: string, n: number, von: number) => `${teilnehmer} · ${prognosen(n, von)}`,
    einleitung: (strecke: string) => (strecke ? `. Trag zu jeder Person die geschätzte Zeit für die ${strecke} ein.` : '. Trag zu jeder Person die geschätzte Zeit ein.'),
    karte: {
      titel: 'Prognosen',
      stand: (n: number, von: number) => `${n} von ${von} eingetragen`,
      text: 'Fehlende Prognosen kannst du bis zum Start nachtragen, auch über „Prognosen“ in „Rennen bereit“. Wer keine hat, läuft außer Wertung mit.',
      gesperrt: 'Das Rennen ist gestartet: Die Prognosen sind gesperrt. Tippfehler korrigierst du im Korrekturmodus.'
    }
  },
  /* „Rennen bereit“ (Vorlage „bereit“) */
  bereit: {
    zeitenVerdeckt: 'Zeiten verdeckt',
    zielzeit: (zeit: string) => `Zielzeit für alle ${zeit}`,
    hinweis: 'Wer fehlt? Person antippen: Sie gilt dann als „nicht angetreten“. Ohne Prognose läuft man außer Wertung mit. Die Prognosen bleiben verdeckt; über „Prognosen“ trägst du sie bis zum Start nach.',
    mitPrognose: '✓ Prognose',
    ohnePrognose: 'Prognose fehlt',
    /** zum Vorlesen: „Finn: am Start, Prognose fehlt – antippen für ‚nicht angetreten‘“ */
    kachel: (name: string, mitPrognose: boolean) => `${name}: am Start, ${mitPrognose ? 'mit Prognose' : 'Prognose fehlt'} – antippen für „nicht angetreten“`,
    knopf: (n: number, von: number) => `Prognosen · ${n} von ${von}`,
    fenster: {
      marke: 'Vor dem Start',
      titel: 'Prognosen',
      text: 'Bis zum Start lässt sich jede Prognose eintragen und ändern. Danach sind sie gesperrt.',
      nichtAngetreten: 'nicht angetreten',
      fertig: 'Fertig'
    }
  },

  /* Fenster beim Start, wenn Prognosen fehlen (Vorlage „startfrage“) */
  startfrage: {
    marke: 'Vor dem Start',
    titel: (n: number) => (n === 1 ? 'Eine Prognose fehlt' : `${n} Prognosen fehlen`),
    text: (n: number) => (n === 1
      ? 'Trag sie jetzt ein oder wähl die Person ab. Wer ohne Prognose startet, läuft außer Wertung mit.'
      : 'Trag sie jetzt ein oder wähl die Personen ab. Wer ohne Prognose startet, läuft außer Wertung mit.'),
    nichtAngetreten: 'Nicht angetreten',
    nichtAngetretenVon: (name: string) => `${name}: nicht angetreten`,
    zurueck: 'Zurück',
    ohne: 'Ohne Prognose starten',
    starten: 'Rennen starten'
  },

  /* Race Control und Leaderboard im Rennen (Vorlagen „laeuft“, „gezeigt“, „gemeinsam“) */
  control: {
    uhrVerdeckt: '••:••',
    uhrVerdecktLang: 'Rennzeit verdeckt',
    kopfVerdeckt: 'Uhr verdeckt',
    kopfSichtbar: 'Zeiten sichtbar',
    zielzeit: (zeit: string) => `Zielzeit für alle ${zeit}`,
    zeigen: 'Zeiten zeigen',
    verbergen: 'Zeiten verbergen',
    imZiel: '✓ im Ziel',
    /** in der Leiste „Zuletzt“ und in Meldungen, solange die Zeiten verdeckt sind */
    imZielOhneZeit: 'im Ziel',
    prognose: (zeit: string) => `Prognose ${zeit}`,
    ohnePrognose: 'ohne Prognose',
    imZielMit: (zeit: string, prognose: string) => `✓ ${zeit} · Prognose ${prognose}`,
    imZielOhne: (zeit: string) => `✓ ${zeit} · ohne Prognose`,
    /** Leaderboard, solange verdeckt: Liste nach Startnummer */
    liste: { stand: 'Stand', unterwegs: 'unterwegs', hinweis: 'Zeiten und Plätze bleiben bis zur Auflösung verdeckt.', hinweisGezeigt: 'Abweichung und Plätze zeigt erst die Auflösung.' },
    spalten: { prognose: 'Prognose', gelaufen: 'Gelaufen', abweichung: 'Abweichung', zielzeit: 'Zielzeit' },
    detailVerdeckt: 'Die Zeit bleibt bis zur Auflösung verdeckt.'
  },

  /* Nach dem letzten Zieleinlauf (Vorlage „alle“) */
  ende: {
    marke: { alle: 'Alle im Ziel', aufloesung: 'Auflösung' },
    titelAlle: 'Alle im Ziel',
    titelBeendet: 'Rennen beendet',
    zahl: (n: number, von: number) => `${n} von ${von}`,
    verdeckt: 'Zeiten und Plätze noch verdeckt',
    laeuft: 'Die Auflösung läuft',
    aufgeloest: 'Aufgelöst',
    hinweis: 'Hol alle zusammen. Erst die Auflösung zeigt, wer wie schnell war und wer am besten geschätzt hat.',
    start: { oben: 'Auflösung', wort: 'Starten', unten: 'Platz für Platz aufdecken' },
    weiter: { oben: 'Auflösung', wort: 'Weiter', unten: 'Platz für Platz aufdecken' },
    alleZeigen: 'Alle auf einmal zeigen',
    /** kurzer Knopf im Leaderboard */
    starten: 'Auflösung starten',
    zurAufloesung: 'Zur Siegerehrung',
    kachel: { imZiel: '✓ im Ziel', nichtImZiel: 'nicht im Ziel', aufgegeben: 'aufgegeben', nichtAngetreten: 'nicht angetreten' }
  },

  /* Auflösung Platz für Platz (Vorlagen „aufdecken“ und „aufloesung“) */
  aufloesung: {
    kopf: 'Schätzlauf · Auflösung',
    frage: 'Wer hat am besten geschätzt?',
    /** unter der Überschrift, während aufgedeckt wird */
    stand: (strecke: string, aufgedeckt: number[], podestFolgt: boolean) => {
      const von = Math.min(...aufgedeckt), bis = Math.max(...aufgedeckt);
      const was = !aufgedeckt.length ? 'Noch ist alles verdeckt. Es geht von hinten nach vorn'
        : aufgedeckt.length === 1 ? `Platz ${von} ist aufgedeckt`
        : aufgedeckt.length === 2 ? `Platz ${von} und ${bis} sind aufgedeckt` : `Platz ${von} bis ${bis} sind aufgedeckt`;
      return [strecke, was + (aufgedeckt.length && podestFolgt ? ', jetzt kommt das Podest.' : '.')].filter(Boolean).join(' · ');
    },
    schon: 'Schon aufgedeckt',
    nochNichts: 'Noch ist niemand aufgedeckt.',
    aufdecken: (platz: number) => `Platz ${platz} aufdecken`,
    alleZeigen: 'Alle zeigen',
    zurueck: 'Einen Platz zurück',
    verdeckt: '?',
    verdecktLang: (platz: number) => `Platz ${platz}: noch verdeckt`,
    ohnePrognose: 'ohne Prognose',
    /** unter „… gewinnt!“: „5 km · beste Schätzung: nur 4 Sekunden neben der eigenen Prognose“ */
    beste: (sek: number, gemeinsam: boolean) => {
      const ziel = gemeinsam ? 'der Zielzeit' : 'der eigenen Prognose';
      return sek === 0 ? `beste Schätzung: Punktlandung, genau ${gemeinsam ? 'die Zielzeit' : 'die eigene Prognose'}` : `beste Schätzung: ${sek < 60 ? 'nur ' : ''}${abweichungWort(sek)} neben ${ziel}`;
    },
    /** Karte „Sieg“ im Endstand: „nur 4 Sekunden neben der Prognose“ */
    sieg: (sek: number, gemeinsam: boolean) => (sek === 0 ? 'Punktlandung' : `${sek < 60 ? 'nur ' : ''}${abweichungWort(sek)} neben der ${gemeinsam ? 'Zielzeit' : 'Prognose'}`),
    /** unter dem Namen auf dem Podest */
    werte: (prognose: string, zeit: string) => `geschätzt ${prognose} · gelaufen ${zeit}`,
    werteGemeinsam: (zeit: string) => `gelaufen ${zeit}`,
    schnellste: 'Schnellste Zeit',
    /** Karte „Schnellste Zeit“ im Endstand: „24:41 · Platz 4 in der Wertung“ */
    schnellsteText: (zeit: string, platz: number | null) => (platz === null ? `${zeit} · ohne Prognose gelaufen` : `${zeit} · Platz ${platz} in der Wertung`),
    /** geteilter Podestplatz, eine Person schneller, eine langsamer: „±0:04“ */
    betrag: (zeit: string) => `±${zeit}`,
    /** Spalte „Abweichung“ bei einer Person ohne Prognose; die Fußzeile erklärt die Abkürzung */
    ausserWertungKurz: 'a. W.',
    regel: 'Wer am nächsten an der eigenen Prognose liegt, gewinnt. Minus = schneller als geschätzt, Plus = langsamer. a. W. = außer Wertung (ohne Prognose).',
    regelGemeinsam: (zeit: string) => `Wer am nächsten an der Zielzeit ${zeit} liegt, gewinnt. Minus = schneller, Plus = langsamer.`,
    /** Smartphone: Prognose und Zeit in einer Spalte */
    pfeil: (prognose: string, zeit: string) => `${prognose} → ${zeit}`,
    spalteBeides: 'Prognose → Zeit',
    fehler: 'Das ließ sich nicht speichern. Bitte noch einmal versuchen.',
    erstNachAufloesung: { titel: 'Erst nach der Auflösung', text: 'Urkunden, Ergebnisbild und Excel-Datei gibt es beim Schätzlauf erst, wenn die Auflösung gezeigt wurde – vorher würden sie Zeiten und Plätze verraten.', knopf: 'Zum Rennen' }
  },

  /* Korrekturmodus */
  korrektur: {
    prognose: 'Prognose',
    speichern: 'Prognose speichern',
    prognoseText: 'Seit dem Start gesperrt. Hier korrigierst du Tippfehler oder trägst eine Prognose nach.',
    gespeichert: (name: string) => `Prognose von ${name} gespeichert`,
    entfernt: (name: string) => `Prognose von ${name} entfernt`,
    zielzeit: { knopf: (zeit: string) => `Zielzeit für alle · ${zeit}`, titel: 'Zielzeit für alle korrigieren', text: 'Die Zielzeit ist seit dem Start gesperrt. Eine Korrektur gilt für alle und rechnet die Plätze neu.', feld: 'Zielzeit für alle', speichern: 'Zielzeit speichern', gespeichert: (zeit: string) => `Zielzeit für alle: ${zeit}` }
  },

  /* Assistent, Schritt 4: Zeile in der Zusammenfassung */
  testlauf: { zeile: 'Wertung', eigene: 'Eigene Prognose' },

  /* Ergebnisbild (Vorlage „ergebnisbild“) */
  bild: { ohneUhr: 'ohne Uhr', geschaetzt: 'Geschätzt', gelaufen: 'Gelaufen', abweichung: 'Abweichung', schnellste: 'Schnellste Zeit' },

  /* Nachmeldung */
  nachmeldung: {
    feld: 'Prognose (min:sek)',
    hinweisEigene: 'Das Rennen läuft: Die Person läuft außer Wertung mit, bis du ihre Prognose im Korrekturmodus nachträgst. Ihre Zeit zählt ab dem gemeinsamen Start.',
    hinweisGemeinsam: 'Das Rennen läuft: Die Zeit der Person zählt ab dem gemeinsamen Start.'
  }
} as const;
