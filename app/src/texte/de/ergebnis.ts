// Leaderboard, Endergebnis, Siegerehrung, Läufer-Details, „Ergebnis teilen“
// (design/screens: LiveNormal, LivePizza, PizzaErgebnis, Siegerehrung, LaeuferDetail; design/AENDERUNGEN.md)

const runden = (n: number): string => (n === 1 ? '1 Runde' : `${n} Runden`);

import { APP_NAME, DATEI_NAME } from '../name';
export const ergebnis = {
  liste: 'Leaderboard',
  /** Hinweis, wenn die Tabelle breiter ist als der Bildschirm */
  wischen: 'Wischen für mehr ›',
  /** Platzwechsel gegenüber der Runde davor, z. B. „▲2“ (gewonnen) oder „▼1“ (verloren) */
  wechsel: {
    kurz: (d: number) => (d > 0 ? `▲${d}` : `▼${-d}`),
    lang: (d: number) => (d > 0 ? `${d} ${d === 1 ? 'Platz' : 'Plätze'} gewonnen` : `${-d} ${d === -1 ? 'Platz' : 'Plätze'} verloren`)
  },
  spalten: {
    platz: 'Pl.', platzEnde: '#', nummer: 'Nr.', abweichungKurz: 'Abw.', name: 'Name', zielzeit: 'Zielzeit', runde: (n: number) => `R${n}`, rundeLang: (n: number) => `Runde ${n}`, rundeLaeuft: (n: number) => `Runde ${n} · läuft`,
    runden: 'Runden', gesamt: 'Gesamt', distanz: 'Distanz', letzte: 'Letzte gültige Runde bei', strafenBisher: 'Strafen bisher', strafen: 'Strafen',
    zeit: 'Zeit', strafe: 'Strafe', praezision: 'Präzision', wertung: 'Wertung'
  },
  zelle: {
    unterwegs: 'unterwegs', ziel: '✓ Ziel', aufgegeben: 'aufgegeben', nichtAngetreten: 'nicht angetreten', fertig: 'läuft nicht mehr mit', setztAus: 'setzt aus',
    ausserWertung: 'außer Wertung', von: (n: number, von: number) => `${n}/${von}`, keine: '–'
  },
  info: {
    imZiel: (n: number, von: number) => `${n} von ${von} im Ziel`,
    vorlaeufig: 'Plätze mit ~ sind vorläufig',
    bestaetigt: (runde: number) => (runde ? `Stand nach Runde ${runde}` : 'Noch keine Runde abgeschlossen'),
    nichtGestartet: 'Noch nicht gestartet',
    endstand: 'Endstand',
    endstandRunden: (n: number) => `Endstand nach ${runden(n)}`,
    minuten: (min: number) => `${min} Minuten`,
    teilnehmer: (n: number) => (n === 1 ? '1 Teilnehmer' : `${n} Teilnehmer`)
  },
  rennzeit: 'Rennzeit',
  rundeLaeuft: (n: number) => `Runde ${n} läuft ·`,
  pause: (n: number) => `Pause nach Runde ${n}`,
  /* Pace Up: Hinweis über der Liste */
  vorlaeufig: {
    marke: '~ Vorläufig',
    text: (runde: number) => `Plätze mit ~ sind vorläufig. Die Strafen für Runde ${runde} stehen erst fest, wenn alle im Ziel sind – dann kann sich die Reihenfolge noch ändern. Neben jeder Rundenzeit steht die Pace pro Kilometer.`,
    textAus: 'Die Liste zeigt den zuletzt bestätigten Stand. Die laufende Runde zählt erst, wenn alle im Ziel sind. Neben jeder Rundenzeit steht die Pace pro Kilometer.',
    textPause: 'Alle Runden bis hierher sind bestätigt. Neben jeder Rundenzeit steht die Pace pro Kilometer.',
    schalter: 'Vorläufige Plätze',
    schalterLang: 'Vorläufige Plätze anzeigen'
  },
  /* Pace Race: Tabelle wie design/screens/LeaderboardPaceRace */
  paceRace: {
    /** zweite Zeile im Spaltenkopf einer Runde: „Limit 6:00 · 5:00/km“, die laufende Runde mit „läuft · “ davor */
    limit: (limit: string, tempo: string, laeuft: boolean) => `${laeuft ? 'läuft · ' : ''}Limit ${limit}${tempo ? ` · ${tempo}/km` : ''}`,
    /** unter der Rundenzeit: Abstand zum Limit */
    imLimit: (abstand: string) => `${abstand} ✓`,
    raus: (abstand: string) => (abstand ? `${abstand} ✕ raus` : '✕ raus'),
    keineZeit: '—',
    beste: (zeit: string) => `beste ${zeit}`,
    /* Kopf über der Tabelle */
    bis: (runde: number) => `Bis zum Zielschluss · Runde ${runde}`,
    rundenzeit: 'Rundenzeit',
    danach: (runde: number, limit: string) => `danach Runde ${runde}: ${limit}`,
    abgeschlossen: (runde: number) => `Runde ${runde} abgeschlossen · Pause seit`,
    naechste: 'Nächste Runde',
    /* Ergebnis */
    letztesLimit: (limit: string) => `Limit in der letzten Runde: ${limit}`,
    alsLetzte: 'Als Letzte(r) im Rennen',
    ausgeschieden: 'Ausgeschieden',
    inRunde: (runde: number) => `Runde ${runde}`,
    /* Läufer-Details */
    note: (limit: string, text: string) => `Limit ${limit} · ${text}`,
    nichtImZiel: 'nicht im Ziel · ✕ raus',
    regel: 'Wer als Letzte oder Letzter im Rennen bleibt, gewinnt. Dahinter zählt die Zahl der geschafften Runden; gleiche Rundenzahl = gleicher Platz.'
  },
  zielLeiste: { titel: 'Ziel-Leiste', nummer: '123', nummerLang: 'Startnummer eingeben', knopf: (nr: string, name: string) => `${nr} ${name} im Ziel erfassen` },
  /* Endergebnis */
  ende: {
    regelPaceUp: 'Wertung = Laufzeit + Strafen. Strafe für jede Runde, die nicht schneller war als die eigene davor: langsamste Zeit der Runde minus eigene Zeit. Kinder und Erwachsene werden dabei getrennt verglichen; ist nur eine Person gewertet, gilt eine Ersatzstrafe von 30 Sekunden pro Kilometer.',
    regelStrecke: 'Wer zuerst im Ziel ist, gewinnt. Gleiche Zeit = gleicher Platz.',
    regelRunden: 'Die kleinste Gesamtzeit über alle Runden gewinnt. Wer nicht alle Runden geschafft hat, steht dahinter.',
    regelZeit: 'Die meisten Runden gewinnen. Bei gleich vielen Runden liegt vorn, wer die letzte gültige Runde früher beendet hat.',
    sieg: 'Sieg',
    keinSieg: 'Keine Wertung',
    keinSiegText: 'Es gibt keine gewertete Runde.',
    keineStrafe: 'keine Strafe',
    strafe: (zeit: string) => `+${zeit} Strafe`,
    jedeSchneller: 'jede Runde schneller',
    praezisionspreis: 'Präzisionspreis',
    abweichung: (s: number) => (s === 0 ? 'keine Abweichung zwischen erster und letzter Runde' : `nur ${s} s Abweichung zwischen erster und letzter Runde`),
    kids: 'Kids-Wertung',
    runden,
    siegerehrung: 'Siegerehrung',
    urkunden: 'Urkunden drucken',
    urkundenAlle: 'Urkunden drucken',
    ansicht: { titel: 'Ansicht', endstand: 'Endstand', alleRunden: 'Alle Runden' },
    teilen: 'Ergebnis teilen',
    geteilt: (n: number) => (n === 1 ? 'Ergebnisbild erzeugt.' : `${n} Ergebnisbilder erzeugt.`),
    teilenFehler: 'Das Ergebnisbild ließ sich nicht erzeugen.',
    uebersicht: 'Zur Übersicht'
  },
  /* Siegerehrung */
  ehrung: {
    kopf: (format: string, info: string) => `${format} · ${info}`,
    gewinnt: (namen: string[]) => (namen.length === 1 ? `${namen[0]} gewinnt!` : `${namen.slice(0, -1).join(', ')} und ${namen[namen.length - 1]} gewinnen!`),
    keine: 'Keine Wertung',
    gesamtzeit: (zeit: string) => `Gesamtzeit ${zeit}`,
    zielzeit: (zeit: string) => `Zielzeit ${zeit}`,
    schnellste: (zeit: string) => `schnellste Runde ${zeit}`,
    rundenWort: (n: number) => (n === 1 ? 'Runde' : 'Runden'),
    geteilt: 'geteilter Platz',
    letzteBei: (zeit: string) => `letzte Runde bei ${zeit}`,
    weitere: 'Weitere Plätze',
    endstand: 'Ganzen Endstand ansehen ›',
    podest: 'Podest',
    platz: (n: number) => `Platz ${n}`
  },
  /* Läufer-Details */
  /* Auswahl der Wertung in Leaderboard und Siegerehrung; es wird immer nur eine gezeigt */
  /* Auswahl der Wertung: Geschlechterwertungen gibt es nur, wo jemand die Angabe hat; dazu jede Wertungsgruppe mit ihrem Namen */
  wertung: { titel: 'Wertung', gesamt: 'Gesamt', kids: 'Kids', damen: 'Damen', herren: 'Herren', divers: 'Divers' },
  detail: {
    schliessen: 'Schließen',
    startnr: (nr: string) => `Startnr. ${nr}`,
    platz: (n: number, geteilt: boolean, vorlaeufig: boolean) => `${vorlaeufig ? 'Vorläufig ' : ''}Platz ${n}${geteilt ? ' (geteilt)' : ''}`,
    ohnePlatz: 'Noch ohne Platz',
    stand: { unterwegs: 'unterwegs', imZiel: 'im Ziel', imRennen: 'im Rennen', aufgegeben: 'aufgegeben', fertig: 'läuft nicht mehr mit', ausserWertung: 'außer Wertung', nichtAngetreten: 'nicht angetreten', beendet: 'Endstand' },
    runde: (n: number) => `Runde ${n}`,
    proKm: (pace: string) => `${pace}/km`,
    note: {
      vorlaeufig: 'vorläufig · noch nicht bestätigt', schneller: '✓ schneller', nichtSchneller: '✗ nicht schneller', strafe: (zeit: string) => `✗ nicht schneller · +${zeit} Strafe`,
      erste: 'Ausgangsrunde', zwischenzeit: (zeit: string) => `nach ${zeit}`, ausgesetzt: 'ausgesetzt', ausserWertung: 'außer Wertung', laeuft: 'unterwegs'
    },
    keineRunden: 'Noch keine Zeit erfasst.',
    werte: { runden: 'Runden', gesamt: 'Gesamt', strafen: 'Strafen', schnellste: 'Schnellste Runde', distanz: 'Distanz', zeit: 'Zeit', pace: 'Pace', strecke: 'Strecke' },
    korrektur: 'Korrektur',
    korrekturVon: (runde: number) => `Korrektur · Runde ${runde}`,
    rundeWaehlen: (runde: number, zeit: string) => `Runde ${runde}, ${zeit}: korrigieren`,
    antippen: 'Runde antippen, um sie zu korrigieren.',
    loeschen: 'Zieleinlauf löschen',
    geloescht: 'Zieleinlauf gelöscht',
    umbuchen: 'Auf andere Person umbuchen',
    zeitRunde: (n: number) => `Zeit Runde ${n}`,
    zielzeit: 'Zielzeit',
    speichern: 'Speichern',
    gespeichert: 'Zeit gespeichert',
    aufgeben: 'Aufgeben',
    aufgebenPaceUp: 'Läuft nicht mehr mit',
    zurueck: 'Wieder ins Rennen holen',
    urkunde: 'Urkunde'
  },
  /* Ergebnisbild */
  bild: {
    ergebnis: 'Ergebnis',
    fuss: `Zeitmessung mit ${APP_NAME}`,
    seite: (nr: number, von: number) => `Seite ${nr} von ${von}`,
    datei: `${DATEI_NAME}-ergebnis`
  }
} as const;
