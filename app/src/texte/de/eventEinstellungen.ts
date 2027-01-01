// Event-Einstellungen (design/screens/EventEinstellungen, design/AENDERUNGEN.md Nr. 12): eine scrollbare Seite je Event

import { APP_NAME } from '../name';
export const eventEinstellungen = {
  marke: 'Nur dieses Event',
  titel: 'Einstellungen',
  abschnitte: 'Abschnitte',
  nav: { event: 'Event', format: 'Format & Regeln', teilnehmer: 'Teilnehmer', zieleingabe: 'Zieleingabe', optionen: 'Optionen', druck: 'Drucken & Teilen', daten: 'Daten', reset: 'Zurücksetzen' },
  // Im Entwurf: „Standards, Scanner, Konto und Abo“ – Konto und Abo gibt es in der Beta nicht.
  appEinstellungen: { vor: 'Standards für neue Events, Sicherung aller Events: ', link: 'App-Einstellungen ›' },
  stand: { laeuft: 'Rennen läuft', pause: 'Pause', beendet: 'Rennen beendet' },
  nichtGespeichert: 'Das ließ sich nicht speichern. Bitte noch einmal versuchen.',

  event: { name: 'Eventname', datum: 'Datum', ort: 'Ort (für Urkunden)', start: 'Start', nameFehlt: 'Das Event braucht einen Namen.' },

  format: {
    hinweis: 'änderbar, solange das Rennen nicht gestartet ist',
    gesperrt: 'Das Rennen hat begonnen: Format, Strecke und Rundenzahl bleiben, wie sie sind.',
    gruppe: 'Wettkampfformat',
    regeln: 'Regeln zeigen',
    soLaeuft: 'So läuft das Rennen'
  },

  teilnehmer: {
    titel: 'Teilnehmer',
    hinweis: 'Namen und Startnummern auch während des Rennens änderbar',
    gruppen: { titel: 'Wertungsgruppen', aus: 'zeigt Geschlecht, Wertungsgruppe und „Kind“ · eigene Wertungen', an: 'Kids, Damen, Herren, Divers und jede Gruppe bekommen eine eigene Wertung', gesperrt: 'bei Pace Up nach dem Start nicht mehr änderbar' },
    nummern: {
      titel: 'Startnummern beim Verschieben anpassen',
      an: 'Nummern laufen nach dem Verschieben wieder von oben nach unten durch',
      aus: 'Aus: Jede Person behält beim Verschieben ihre Nummer',
      /* nur, wenn für das Event schon Startnummern gedruckt oder geteilt wurden; „Verschieben“ beim Verschieben, „Ändern“ beim Schalter */
      frage: { titel: 'Startnummern ändern sich.', text: 'Schon gedruckte Startnummern müssen neu gedruckt werden.', ja: 'Ändern', verschieben: 'Verschieben' }
    },
    /* unauffällig am Ende der Liste, nur vor dem Start; zwei Rückfragen nacheinander */
    alleEntfernen: {
      knopf: 'Alle Teilnehmer entfernen',
      frage: {
        titel: (n: number) => (n === 1 ? 'Den einen Teilnehmer entfernen?' : `Alle ${n} Teilnehmer entfernen?`),
        text: 'Die ganze Teilnehmerliste dieses Events wird geleert, mit allen Startnummern.',
        ja: 'Alle entfernen'
      },
      sicher: { titel: 'Wirklich alle entfernen?', text: 'Das lässt sich nicht zurücknehmen.', ja: 'Ja, alle entfernen' },
      getan: (n: number) => (n === 1 ? '1 Teilnehmer entfernt' : `${n} Teilnehmer entfernt`)
    },
    griff: (name: string) => `${name} verschieben`,
    griffHilfe: 'Gedrückt halten und ziehen oder mit den Pfeiltasten nach oben und unten verschieben.',
    verschoben: (name: string, stelle: number, von: number) => `${name} steht jetzt an Stelle ${stelle} von ${von}.`,
    spalten: { nr: 'Nr.', name: 'Name', kind: 'Kind', status: 'Status' },
    liste: 'Teilnehmerliste',
    nummerVon: (name: string) => `Startnummer von ${name}`,
    nameVon: (name: string) => `Name von ${name}`,
    kindFuer: (name: string) => `${name}: Kind`,
    kind: 'Kind',
    entfernen: (name: string) => `${name} entfernen`,
    entfernt: (name: string) => `${name} entfernt`,
    neu: 'Neue Person',
    neuPlatzhalter: '+ Name eintippen, Enter',
    mehrere: '+ Mehrere hinzufügen',
    hinzugefuegt: (n: number) => (n === 1 ? '1 Person hinzugefügt' : `${n} Personen hinzugefügt`),
    drucken: 'Startnummern drucken',
    suchen: 'Name oder Nummer suchen',
    nichtsGefunden: 'Niemand gefunden.',
    leer: 'Noch niemand eingetragen.',
    nachStart: { vor: 'Das Rennen hat begonnen. Weitere Teilnehmer kommen über ', link: '„+“ in Race Control', nach: ' dazu (Nachmelden); entfernen lässt sich jetzt niemand mehr.' },
    status: { bereit: 'bereit', nichtAngetreten: 'nicht angetreten', unterwegs: 'unterwegs', imZiel: 'im Ziel', aufgegeben: 'aufgegeben', fertig: 'fertig', setztAus: 'setzt aus', ausserWertung: 'außer Wertung' },
    nameLeer: 'Der Name darf nicht leer sein.',
    nummer: {
      vergeben: 'Diese Startnummer ist schon vergeben.',
      ungueltig: 'Startnummern sind Zahlen von 1 bis 9999.',
      frage: {
        titel: 'Startnummer ändern?',
        text: (name: string, alt: string, neu: string) => `Das Rennen hat begonnen. ${name} bekommt die Nummer ${neu} statt ${alt}. Schon gedruckte Startnummern und QR-Codes passen dann nicht mehr.`,
        ja: 'Nummer ändern'
      }
    }
  },

  zieleingabe: {
    hinweis: 'was Race Control anbietet',
    gruppe: 'Zieleingabe',
    antippen: { name: 'Antippen', text: 'immer an' },
    /* abschaltbar: Ist eine Eingabe aus, verschwindet ihr Knopf in Race Control (design/AENDERUNGEN.md, „Zieleingabe abschaltbar“) */
    nummer: { name: 'Startnummer eintippen', an: 'Ziffernblock', aus: 'aus · antippen zum Einschalten' },
    kamera: { name: 'Kamera-Scan', an: 'QR-Code mit der Kamera', aus: 'aus · antippen zum Einschalten' },
    scanner: { name: 'Bluetooth-Scanner', an: 'eingeschaltet', aus: 'aus · antippen zum Einschalten' },
    text: 'Was aus ist, verschwindet aus Race Control – Antippen geht immer. Der Bluetooth-Scanner tippt wie eine Tastatur; eingeschaltet hört die App im Rennen auf Scans der Startnummern.',
    testen: 'Scanner testen',
    test: {
      titel: 'Bluetooth-Scanner testen',
      text: 'Scanner verbinden und den QR-Code einer Startnummer oder den Test-QR-Code unten scannen.',
      wartet: 'Wartet auf Scan …',
      schliessen: 'Schließen'
    }
  },

  optionen: {
    hinweis: 'nur für dieses Event, passend zum Format',
    sonne: { name: 'Sonnenmodus', text: 'hell mit starkem Kontrast für draußen · gilt für die ganze App' },
    zielLeiste: { name: 'Ziel-Leiste im Leaderboard', text: 'Namen unten im Leaderboard, zum Antippen im Ziel' },
    // Zeitauflösung (docs/05, „Zeitauflösung in Zehnteln“): nur beim Classic Race über eine Strecke oder Runden und bei der Stoppuhr
    zehntel: {
      name: 'Zeiten in Zehnteln',
      text: '0:12,3 statt 0:12 · gilt für Anzeige, Wertung, Urkunden und Export. Wie genau die Zeiten sind, hängt von der Erfassung ab.',
      textStoppuhr: '0:12,3 statt 0:12 · gilt für Anzeige und Export. Wie genau die Zeiten sind, hängt von der Erfassung ab.',
      frage: {
        titel: 'Zeitauflösung ändern?',
        text: 'Plätze können sich dadurch ändern, gedruckte Urkunden stimmen dann nicht mehr.',
        textStoppuhr: 'Bestzeiten und Durchschnitt werden neu berechnet, gespeicherte Excel-Dateien stimmen dann nicht mehr.',
        ja: 'Umstellen'
      },
      getan: { zehntel: 'Zeiten stehen jetzt in Zehnteln', sekunden: 'Zeiten stehen jetzt in Sekunden' }
    },
    toene: {
      titel: 'Töne testen',
      namen: { countdown: 'Countdown', start: 'Startsignal', ziel: 'Im Ziel', langsamer: 'Nicht schneller', hinweis: 'Hinweis', runde: 'Runde abgeschlossen', glocke: 'Letzte Runde', ende: 'Rennende' },
      abspielen: (name: string) => `Ton „${name}“ abspielen`,
      keinTon: 'Es kam kein Ton. Bitte noch einmal tippen und Lautstärke und Stummschaltung prüfen.'
    }
  },

  druck: {
    hinweis: `Vorlage „${APP_NAME}“ in der Farbe des Formats`,
    startnummern: { titel: 'Startnummern ›', text: 'A5 oder A4, mit QR-Code · vor dem Start', bild: 'Vorschau der Startnummer' },
    urkunden: { titel: 'Urkunden ›', text: 'Für jede Wertung · nach dem Rennen', marke: 'Urkunde', platz: (event: string) => `Platz 1 · ${event}`, beispiel: 'Lena' }
  },

  daten: {
    hinweis: 'alles wird nach jeder Eingabe auf diesem Gerät gespeichert',
    export: {
      titel: 'Ergebnisliste exportieren',
      text: 'Excel-Datei · öffnet auch in Numbers und Google Tabellen',
      gespeichert: 'Ergebnisliste gespeichert',
      /** Name des Tabellenblatts und Dateiname, wenn das Event keinen Namen hat */
      blatt: 'Ergebnisliste'
    },
    sichern: 'Sicherung speichern',
    laden: 'Sicherung laden',
    text: 'Die Sicherung ist eine zusätzliche Kopie als Datei, z. B. für ein zweites Gerät. Zum Ausprobieren gibt es das Proberennen in „Meine Events“.'
  },

  reset: {
    hinweis: 'beides mit Rückfrage',
    zuruecksetzen: { titel: 'Event zurücksetzen', text: 'Zeiten löschen, Teilnehmer und Einstellungen bleiben' },
    loeschen: { titel: 'Event löschen', text: 'mit allen Teilnehmern und Ergebnissen' },
    frageZurueck: {
      titel: 'Event zurücksetzen?',
      text: (name: string) => `Der ganze Rennstand von „${name}“ wird gelöscht: alle Zeiten, Runden und Korrekturen, auch „nicht angetreten“ und „aufgegeben“. Das Event steht danach wieder vor dem Start.`,
      bleibt: 'Teilnehmer, Startnummern und Einstellungen bleiben.',
      laeuft: 'Achtung: Das Rennen läuft gerade.',
      endgueltig: 'Das lässt sich nicht rückgängig machen. Speichere vorher eine Sicherung, wenn du die Zeiten noch brauchst.',
      ja: 'Zurücksetzen'
    },
    frageLoeschen: {
      titel: 'Event löschen?',
      text: (name: string) => `„${name}“ wird mit allen Teilnehmern, Zeiten und Ergebnissen von diesem Gerät gelöscht.`,
      laeuft: 'Achtung: Das Rennen läuft gerade.',
      endgueltig: 'Das lässt sich nicht rückgängig machen. Speichere vorher eine Sicherung, wenn du das Event noch brauchst.',
      ja: 'Event löschen'
    },
    sichern: 'Sicherung speichern',
    zurueckgesetzt: (name: string) => `„${name}“ steht wieder vor dem Start`,
    nichtLeer: 'Es gibt noch keinen Rennstand: Das Event steht schon vor dem Start.'
  }
} as const;
