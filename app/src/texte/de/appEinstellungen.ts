// App-Einstellungen (design/screens/Einstellungen, design/AENDERUNGEN.md): gelten für alle Events; Stand der Beta.
// Proberennen (ersetzt das Mini-Rennen): ein normales Event mit Beispiel-Läufern, das nie als Event zählt.

import { APP_NAME, DATEI_NAME } from '../name';
export const appEinstellungen = {
  zurueck: 'Meine Events',
  zurueckLang: 'Zurück zu „Meine Events“',
  oeffnen: 'App-Einstellungen',
  titel: 'App-Einstellungen',
  untertitel: '· gelten für alle Events',
  version: 'Version 3.0 Beta',
  stand: (stand: string) => `Stand ${stand}`,

  beta: {
    marke: 'Kostenlose Beta',
    titel: 'Alles ist freigeschaltet',
    text: `Kein Konto, keine Bezahlfunktionen. Deine Rückmeldung hilft, ${APP_NAME} besser zu machen.`,
    feedback: 'Feedback senden',
    /** Betreff der Feedback-E-Mail, mit Version und Stand der App */
    betreff: (version: string, stand: string) => `${APP_NAME} Beta – Feedback (${version}, Stand ${stand})`
  },

  daten: {
    titel: 'Daten auf diesem Gerät',
    sichern: { name: 'Sicherung speichern', text: 'alle Events als Datei, z. B. vor einem Gerätewechsel', knopf: 'Speichern' },
    laden: { name: 'Sicherung laden', text: 'Events aus einer gespeicherten Datei zurückholen', knopf: 'Laden' },
    datei: `${DATEI_NAME}-sicherung-alle`,
    dateiName: 'events',
    gespeichert: (n: number) => (n === 1 ? 'Sicherung mit 1 Event gespeichert' : `Sicherung mit ${n} Events gespeichert`),
    nichtLesbar: (n: number) => (n === 1 ? ' · 1 Event ließ sich nicht lesen und fehlt in der Datei' : ` · ${n} Events ließen sich nicht lesen und fehlen in der Datei`),
    keine: 'Es gibt noch kein Event zum Sichern.',
    offline: {
      bereit: 'Offline bereit',
      vorbereitung: 'Wird vorbereitet …',
      fehler: 'Offline noch nicht bereit'
    },
    offlineText: {
      bereit: 'Die App ist vollständig geladen und läuft auch ohne Internet. Alles wird nach jeder Eingabe auf diesem Gerät gespeichert.',
      vorbereitung: 'Die App wird für den Offline-Betrieb auf diesem Gerät abgelegt. Bitte kurz mit Internet geöffnet lassen.',
      fehler: 'Die App ist noch nicht vollständig auf diesem Gerät. Bitte mit Internet noch einmal öffnen, bis „Offline bereit“ erscheint.'
    }
  },

  probe: { name: 'Erst ausprobieren?', text: 'Proberennen mit Beispiel-Läufern, zählt nicht als Event', knopf: 'Proberennen starten' },

  standards: {
    titel: 'Standards für neue Events',
    hinweis: 'gilt für Events, die du ab jetzt anlegst',
    countdown: { name: 'Start-Countdown', text: 'ab 3 Sekunden (3, 2, 1), dann das Startsignal' },
    toene: { name: 'Töne', text: 'Countdown, Startsignal, Zieleinlauf, Hinweise' },
    hinweise: { name: 'Hinweis bei zu schnellen Zeiten', text: 'ungewöhnlich schnelle Zeiten zählen erst nach „Trotzdem zählen“' }
  },
  an: 'An',
  aus: 'Aus',

  geraet: {
    titel: 'Scanner (dieses Gerät)',
    scanner: { name: 'Bluetooth-Scanner', text: 'koppeln in den Bluetooth-Einstellungen des Geräts, hier testen', knopf: 'Testen' },
    /* Die Zeile erscheint nur auf Geräten, die den Bildschirm nicht selbst wach halten können. */
    wach: {
      name: 'Bildschirm wach halten',
      aus: 'dieses Gerät unterstützt das nicht: bitte „Automatische Sperre: Nie“ einstellen'
    },
    wachAus: 'Nicht möglich'
  },

  darstellung: { titel: 'Darstellung', sonne: { name: 'Sonnenmodus', text: 'Hell mit starkem Kontrast für draußen' } },
  hinweis: 'Einstellungen für ein einzelnes Event (Format, Optionen, Zurücksetzen) findest du im Event unter „Einstellungen“.'
} as const;

export const proberennen = {
  name: 'Proberennen',
  leiste: 'Proberennen',
  neuStarten: 'Neu starten',
  beenden: 'Beenden',
  neuGestartet: 'Proberennen zurückgesetzt',
  beendet: 'Proberennen beendet',
  wahl: { titel: 'Proberennen', text: 'Welches Format möchtest du ausprobieren?', abbrechen: 'Abbrechen' },
  fehler: 'Das Proberennen ließ sich nicht anlegen.',
  /** Direktlink von der Webseite, während schon ein Proberennen läuft */
  neuStartenFrage: {
    titel: 'Proberennen neu starten?',
    text: (laeuft: string, neu: string) => (laeuft === neu
      ? `Es läuft schon ein Proberennen (${laeuft}). Soll es neu gestartet werden? Die Zeiten des laufenden Proberennens gehen dabei verloren.`
      : `Es läuft schon ein Proberennen (${laeuft}). Soll ein neues mit ${neu} gestartet werden? Die Zeiten des laufenden Proberennens gehen dabei verloren.`),
    ja: 'Neu starten',
    nein: 'Laufendes fortsetzen'
  },
  /** sechs erfundene Beispiel-Läufer */
  laeufer: ['Mia', 'Noah', 'Lina', 'Paul', 'Ella', 'Finn'],
  /** Schätzlauf über 200 m: ihre Prognosen in Sekunden (0:30, 0:20, 0:45, 0:35, 0:25); Finn läuft ohne Prognose */
  prognosen: [30, 20, 45, 35, 25, null],
  /**
   * Spendenlauf: das Beispiel der Vorlage (design/paket3/spendenlauf) – zwei Gruppen und neun erfundene Sponsoren bei fünf
   * von sechs Personen, Beträge in Cent. Mit 12, 15, 10, 13, 14 und 9 Runden ergibt es 73 Runden und 113,50 €.
   */
  spendenlauf: {
    gruppen: ['3a', '3b'],
    /** zu jedem Namen die Stelle seiner Gruppe */
    zuordnung: [0, 0, 1, 1, 0, 1],
    sponsoren: [
      [{ name: 'Eltern', art: 'runde', cent: 100 }, { name: 'Tante Eva', art: 'fest', cent: 1000 }],
      [{ name: 'Eltern', art: 'runde', cent: 50 }, { name: 'Opa', art: 'runde', cent: 100, hoechstCent: 1000 }],
      [{ name: 'Oma', art: 'runde', cent: 200, hoechstCent: 1500 }],
      [{ name: 'Eltern', art: 'runde', cent: 100 }, { name: 'Nachbarin', art: 'fest', cent: 500 }],
      [{ name: 'Oma und Opa', art: 'runde', cent: 150 }, { name: 'Bäckerei Huber', art: 'fest', cent: 2000 }],
      []
    ]
  }
} as const;
