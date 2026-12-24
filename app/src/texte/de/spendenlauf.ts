// Spendenlauf (Teilpaket 3.4): Regeln und Vorlagen in design/AENDERUNGEN.md („Spendenlauf: Regeln und Screens“) und
// design/paket3/spendenlauf. Die Wortwahl ist neutral („Teilnehmende“, „Gruppe“), weil der Spendenlauf auch für
// Vereine und Firmen gedacht ist (von Michi am 24.12.2026 mit dem Plan bestätigt).
import { fmtEuro } from '../../rennlogik/spenden';
import { APP_NAME, DATEI_NAME } from '../name';

const runden = (n: number): string => (n === 1 ? '1 Runde' : `${n} Runden`);
const sponsoren = (n: number): string => (n === 1 ? '1 Sponsor' : `${n} Sponsoren`);
const teilnehmende = (n: number): string => (n === 1 ? '1 Person' : `${n} Teilnehmende`);
const minuten = (n: number): string => (n === 1 ? '1 Minute' : `${n} Minuten`);
/** Zahl mit Komma und höchstens drei Nachkommastellen, ohne Nullen am Ende */
const zahl = (n: number): string => String(Math.round(n * 1000) / 1000).replace('.', ',');
const distanz = (meter: number): string => (meter >= 1000 ? `${zahl(meter / 1000)} km` : `${meter} m`);

export const spendenlauf = {
  runden,
  sponsoren,
  teilnehmende,
  minuten,
  euro: fmtEuro,

  /* Assistent, Schritt 2 (Vorlage „anlegen“) */
  anlegen: {
    frage: 'Wie lange wird gelaufen?',
    art: { fest: 'Feste Zeit', offen: 'Bis ich beende' },
    erklaerung: {
      fest: 'Nach dem Schlusssignal zählen keine Runden mehr. Wer genau zum Signal über die Linie läuft, zählt noch.',
      offen: 'Es gibt kein Schlusssignal. Die Runden zählen, bis du das Rennen beendest.'
    },
    ziel: {
      titel: 'Spendenziel (freiwillig)',
      einheit: '€',
      hinweis: 'Der Stand zum Ziel wird im Lauf und am Ende gezeigt.',
      /** Anzeige im Feld, solange kein Ziel gesetzt ist */
      ohne: '–'
    },
    regel: {
      fest: { kennzahl: (min: number) => `${min} min`, name: 'Laufzeit' },
      offen: { kennzahl: 'Offen', name: 'bis du beendest' },
      text: (rundeM: number) => `Jede Runde à ${distanz(rundeM)} zählt für den guten Zweck. Es gibt keine Plätze; am Ende steht die gemeinsame Spendensumme.`
    },
    /** Zeile unter dem Namen auf der Startnummer und in den Übersichten */
    kurz: { fest: (min: number) => `${min} min`, offen: 'ohne feste Zeit' }
  },

  /* Testlauf (Schritt 4) und „Rennen bereit“: die Zeile zum Spendenziel */
  testlauf: { ziel: 'Spendenziel' },
  /** Nachmelden im laufenden Spendenlauf */
  nachmeldung: 'Wer jetzt dazukommt, läuft sofort mit. Die Runden zählen ab der ersten Erfassung; Sponsoren trägst du danach in den Einstellungen ein.',

  /* Teilnehmerliste (Vorlagen „teilnehmer“) und das Sponsoren-Fenster („sponsoren“) */
  sponsorenListe: {
    spalte: 'Sponsoren',
    gruppe: 'Gruppe',
    knopf: sponsoren,
    /** Smartphone: „2 Sp.“ */
    kurz: (n: number) => `${n} Sp.`,
    ohne: '+ Sponsor',
    /** zum Vorlesen */
    fuer: (wer: string, n: number) => (n ? `Sponsoren von ${wer}: ${n}` : `Sponsor für ${wer} eintragen`),
    /** Kopf von Schritt 3: „6 Teilnehmende · 9 Sponsoren“ und der Satz dahinter */
    zaehler: (n: number, sp: number) => `${teilnehmende(n)} · ${sponsoren(sp)}`,
    einleitung: '. Sponsoren kannst du jetzt, während des Laufs oder danach eintragen.',
    karte: {
      titel: 'Sponsoren',
      stand: (n: number, mit: number, alle: number) => (alle ? `${n} bei ${mit} von ${alle} Teilnehmenden` : 'noch niemand eingetragen'),
      text: 'Pro Person beliebig viele: Betrag pro Runde oder Festbetrag, auf Wunsch mit Höchstbetrag. Der Name ist freiwillig; Adressen und Kontaktdaten werden nicht gespeichert.'
    },
    gruppenUnter: 'z. B. Klassen oder Teams',
    gruppenText: 'Jede Gruppe bekommt ihre eigene Summe an Runden und Spenden.',
    /** Event-Einstellungen nach dem Start: Runden und Betrag der Person neben dem Knopf */
    stand: (n: number, betrag: string) => `${runden(n)} · ${betrag}`
  },
  fenster: {
    /** „Startnr. 02 · 3a · Sponsoren“ */
    unter: (nummer: string, gruppe: string) => [`Startnr. ${nummer}`, gruppe, 'Sponsoren'].filter(Boolean).join(' · '),
    spalten: { sponsor: 'Sponsor', art: 'Art', betrag: 'Betrag', hoechstens: 'Höchstens' },
    spaltenKurz: 'Name · Art · Betrag · Höchstens',
    name: 'Name (freiwillig)',
    nameVon: (n: number) => `Name von Sponsor ${n}`,
    artVon: (n: number) => `Art von Sponsor ${n}`,
    art: { runde: 'pro Runde', fest: 'fest' },
    betragVon: (n: number) => `Betrag von Sponsor ${n} in Euro`,
    hoechstVon: (n: number) => `Höchstbetrag von Sponsor ${n} in Euro`,
    betragLeer: '0,00',
    kein: 'kein',
    euro: '€',
    entfernen: (n: number) => `Sponsor ${n} entfernen`,
    zusammen: 'So viel kommt zusammen',
    bei: (n: number, betrag: string) => `bei ${runden(n)}: ${betrag}`,
    bisher: 'Bisher erlaufen',
    erlaufen: 'Erlaufen',
    stand: (n: number, betrag: string) => `${runden(n)}: ${betrag}`,
    hinzufuegen: '+ Sponsor hinzufügen',
    fertig: 'Fertig',
    hinweis: 'Der Name ist freiwillig. Bitte keine Adressen und Kontaktdaten eintragen.',
    ungueltig: 'Bitte einen Betrag in Euro eintragen, zum Beispiel 0,50 oder 10.',
    fehler: 'Das ließ sich nicht speichern. Bitte noch einmal versuchen.'
  },

  /* Race Control (Vorlagen „live“): zwei Kacheln unter der Uhr */
  live: {
    runden: 'Runden',
    /** hinter der Rundenzahl: „= 17,2 km“ */
    gleich: (distanz: string) => `= ${distanz}`,
    erlaufen: 'Erlaufen',
    ziel: (betrag: string) => `Ziel ${betrag}`,
    zielErreicht: (betrag: string) => `✓ Ziel ${betrag} erreicht`,
    /** zum Vorlesen */
    stand: (n: number, betrag: string) => `${runden(n)}, ${betrag} erlaufen`,
    /** „Bis ich beende“: steht, wo sonst die Restzeit steht */
    offen: 'ohne feste Zeit · endet mit „Rennen beenden“'
  },

  /* Leaderboard ohne Plätze (Vorlagen „stand“) */
  stand: {
    info: { fest: (min: number) => `Spendenlauf · ${minuten(min)}`, offen: 'Spendenlauf · ohne feste Zeit' },
    /** „43 Runden · “ + Betrag in Grün + „ erlaufen“ */
    runden: (n: number) => `${runden(n)} · `,
    erlaufen: ' erlaufen',
    nichtGestartet: 'noch nicht gestartet',
    alle: 'Alle',
    spalten: { nr: 'Nr.', gruppe: 'Gruppe', runden: 'Runden', distanz: 'Distanz' },
    nichtAngetreten: 'nicht angetreten',
    fuss: 'Es gibt keine Plätze. Die Liste ist nach Startnummer sortiert. Beträge einzelner Personen stehen nur in der Abrechnung.',
    detail: { beendet: 'Lauf beendet', unterwegs: 'unterwegs', aufgegeben: 'aufgegeben', nichtAngetreten: 'nicht angetreten' }
  },

  /** Race Control nach dem Ende */
  beendet: { text: 'Die gemeinsame Summe steht im Leaderboard. Runden lassen sich weiter korrigieren, Sponsoren weiter eintragen.', zumStand: 'Zum Abschluss' },

  /* Abschluss statt Siegerehrung (Vorlagen „abschluss“) */
  abschluss: {
    marke: 'Spendenlauf · geschafft',
    titel: 'Gemeinsam erlaufen',
    /** „6 Teilnehmende · 30 Minuten · 9 Sponsoren“ */
    zeile: (n: number, min: number | null, sp: number) => [teilnehmende(n), min ? minuten(min) : '', sponsoren(sp)].filter(Boolean).join(' · '),
    summe: 'Gemeinsam erlaufene Summe',
    zielErreicht: '✓ Ziel erreicht',
    zielOffen: (betrag: string) => `Noch ${betrag} bis zum Ziel`,
    ziel: (betrag: string) => `Ziel ${betrag}`,
    kacheln: {
      runden: 'Runden', rundenUnter: (laenge: string) => (laenge ? `à ${laenge}` : 'gezählt'),
      distanz: 'Distanz', distanzUnter: 'zusammen',
      teilnehmende: 'Teilnehmende', teilnehmendeUnter: 'am Start'
    },
    jeGruppe: 'Je Gruppe',
    gruppe: (n: number, betrag: string) => `${runden(n)} · ${betrag}`,
    ohneGruppe: 'ohne Gruppe',
    alleRunden: 'Runden aller Teilnehmenden ansehen ›',
    abrechnung: 'Abrechnung drucken',
    urkunden: 'Dankes-Urkunden',
    teilen: 'Ergebnis teilen',
    uebersicht: 'Meine Events',
    /** zurück aus der Liste der Runden */
    zurueck: 'Abschluss',
    karte: { marke: 'Gemeinsam erlaufen', text: (n: number, distanz: string) => [runden(n), distanz].filter(Boolean).join(' · ') }
  },

  /* Dankes-Urkunde (Vorlage „urkunde“): für alle gleich aufgebaut, mit der gemeinsamen Summe, ohne eigenen Betrag */
  urkunde: {
    gelaufen: 'Gelaufen',
    inMinuten: (distanz: string, min: number) => (distanz ? `${distanz} in ${minuten(min)}` : `in ${minuten(min)}`),
    gemeinsam: 'Gemeinsam erlaufen',
    /** „von 6 Teilnehmenden der Gruppen 3a und 3b“; bei mehr als drei Gruppen ohne deren Namen */
    von: (n: number, gruppen: string[]) => `von ${n === 1 ? '1 Person' : `${n} Teilnehmenden`}`
      + (gruppen.length === 1 ? ` der Gruppe ${gruppen[0]}` : gruppen.length > 1 && gruppen.length <= 3 ? ` der Gruppen ${gruppen.slice(0, -1).join(', ')} und ${gruppen[gruppen.length - 1]}` : gruppen.length > 3 ? ` aus ${gruppen.length} Gruppen` : ''),
    danke: 'Danke!',
    dankeZeile: 'für jede Runde für den guten Zweck',
    distanz: 'Distanz', laufzeit: 'Laufzeit', min: 'min', gruppe: 'Gruppe',
    /** Druckseite */
    titel: 'Dankes-Urkunden', vorschau: 'Dankes-Urkunde · Vorschau', hinweis: 'Für alle gleich aufgebaut: die eigenen Runden und die gemeinsame Summe. Der Betrag einzelner Personen steht nicht darauf.',
    alle: (n: number) => (n === 1 ? 'Dankes-Urkunde drucken' : `Alle ${n} Dankes-Urkunden drucken`)
  },

  /* Event-Einstellungen: Abschnitte „Drucken“ und „Daten“ */
  druck: {
    urkunden: 'Für alle gleich: eigene Runden und die gemeinsame Summe.',
    excel: 'Die Spendenliste als Excel-Datei, mit den Beträgen je Person und Sponsor. Nur für euch.'
  },

  /* Ergebnisbild (Vorlage „ergebnisbild“): ohne Namen und ohne Beträge einzelner Personen */
  bild: {
    /** „Spendenlauf · 30 Minuten · 6 Teilnehmende“ */
    zeile: (min: number | null, n: number) => ['Spendenlauf', min !== null ? minuten(min) : '', teilnehmende(n)].filter(Boolean).join(' · '),
    runden: (n: number) => (n === 1 ? 'Runde' : 'Runden'),
    sponsoren: (n: number) => (n === 1 ? 'Sponsor' : 'Sponsoren')
  },

  /* Abrechnung (Vorlage „abrechnung“): Spendenliste für den Veranstalter und ein Blatt je Person zum Mitgeben */
  abrechnung: {
    titel: 'Abrechnung drucken',
    vorschau: 'Abrechnung · Vorschau',
    nochNicht: 'Die Abrechnung gibt es nach dem Ende des Laufs.',
    liste: {
      titel: 'Spendenliste',
      /** „Spendenlauf · 30 Minuten · 400 m pro Runde · Spendenziel 100 €“ */
      unter: (min: number | null, laenge: string, ziel: string) => ['Spendenlauf', min !== null ? minuten(min) : '', laenge ? `${laenge} pro Runde` : '', ziel ? `Spendenziel ${ziel}` : ''].filter(Boolean).join(' · '),
      spalten: { nr: 'Nr.', name: 'Name', gruppe: 'Gruppe', runden: 'Runden', sponsoren: 'Sponsoren', betrag: 'Betrag' },
      nichtAngetreten: 'nicht angetreten',
      /** „73 Runden · 29,2 km · 9 Sponsoren“ */
      summe: (n: number, distanz: string, sp: number) => [runden(n), distanz, sponsoren(sp)].filter(Boolean).join(' · '),
      gruppe: (name: string, n: number, personen: number) => [name || 'ohne Gruppe', runden(n), teilnehmende(personen)].join(' · '),
      fuss: 'Nur für den Veranstalter. Nicht aushängen.',
      weiter: (seite: number, von: number) => `Spendenliste · Seite ${seite} von ${von}`
    },
    blatt: {
      titel: (name: string) => `Abrechnung für ${name}`,
      unter: (nummer: string, gruppe: string) => [`Startnummer ${nummer}`, gruppe].filter(Boolean).join(' · '),
      runden: (n: number) => (n === 1 ? 'Runde' : 'Runden'), gelaufen: 'gelaufen', laufzeit: 'Laufzeit', min: (n: number) => `${n} min`,
      spalten: { sponsor: 'Sponsor', vereinbart: 'Vereinbart', betrag: 'Betrag' },
      sponsor: (nr: number) => `Sponsor ${nr}`,
      /** „0,50 € pro Runde × 15“, „1,00 € pro Runde × 15, höchstens 10,00 €“ */
      proRunde: (betrag: string, n: number, hoechst: string) => `${betrag} pro Runde × ${n}` + (hoechst ? `, höchstens ${hoechst}` : ''),
      fest: 'Festbetrag',
      weitere: (n: number) => (n === 1 ? '… und 1 weiterer Sponsor' : `… und ${n} weitere Sponsoren`),
      summe: (name: string) => `Summe für ${name}`,
      dank: 'Vielen Dank an alle Sponsoren!'
    },
    fuss: `Zeitmessung mit ${APP_NAME}`,
    seite: (nr: number, von: number) => `Seite ${nr} von ${von}`,
    seiteListe: 'Spendenliste', seiteBlaetter: 'Abrechnungen',
    inhalt: 'Inhalt',
    inhaltText: (liste: number, blaetter: number, ohne: number) => `${liste === 1 ? '1 Seite' : `${liste} Seiten`} Spendenliste`
      + (blaetter ? ` und ${blaetter === 1 ? '1 Abrechnung' : `${blaetter} Abrechnungen`} zum Mitgeben (zwei pro A4, zum Durchschneiden)` : '')
      + (ohne ? `. ${ohne === 1 ? '1 Person hat' : `${ohne} Personen haben`} keinen Sponsor und bekommt kein eigenes Blatt.` : '.'),
    vertraulich: 'Vertraulich',
    vertraulichText: 'Die Abrechnung enthält die Beträge einzelner Personen. Sie ist nur für euch und die Sponsoren gedacht – bitte nicht aushängen.',
    alles: (seiten: number) => `Alles drucken (${seiten === 1 ? '1 Seite' : `${seiten} Seiten`})`,
    nurListe: 'Nur Spendenliste', nurBlaetter: 'Nur Abrechnungen',
    pdf: 'Als PDF teilen', excel: 'Excel-Datei',
    datei: `${DATEI_NAME}-abrechnung`, dateiExcel: 'Spendenliste',
    fehler: 'Das ließ sich nicht erzeugen. Bitte noch einmal versuchen.',
    /** Excel: eine Zeile je Sponsor; die Summe der Person steht in ihrer ersten Zeile */
    tabelle: {
      blatt: 'Spendenliste',
      spalten: ['Startnummer', 'Name', 'Gruppe', 'Runden', 'Distanz (km)', 'Sponsor', 'Art', 'Vereinbart (€)', 'Höchstens (€)', 'Betrag (€)', 'Summe Person (€)'],
      art: { runde: 'pro Runde', fest: 'fest' }, summe: 'Summe', nichtAngetreten: 'nicht angetreten', ohneSponsor: 'kein Sponsor'
    }
  },

  /* Spenden-QR-Code für Zuschauer: AnyRace nimmt kein Geld an; Spenden über den Link zählen nicht in die Summe */
  qr: {
    feld: 'Spendenlink (freiwillig)',
    platzhalter: 'https://',
    hinweis: 'Spenden über diesen Link laufen direkt an euch und erscheinen nicht in der Summe.',
    testen: 'Link testen',
    fehler: { 'kein-https': 'Der Link muss mit https:// beginnen.', ungueltig: 'Das ist kein gültiger Link. Bitte prüfen.', 'zu-lang': 'Der Link ist zu lang (höchstens 300 Zeichen).' },
    titel: 'Jetzt mitspenden',
    direkt: 'Die Spende geht direkt an den Veranstalter.',
    /** Text, der beim Teilen des Ergebnisbilds mitgeht – der Link ist darin antippbar */
    teilenText: (link: string) => `Jetzt mitspenden: ${link}`,
    aushang: {
      knopf: 'Aushang mit QR-Code', vorschau: 'Aushang · Vorschau', drucken: 'Aushang drucken', teilen: 'Als Bild teilen', datei: `${DATEI_NAME}-aushang`,
      scannen: 'QR-Code mit der Handykamera scannen',
      text: 'Ein Blatt A4 für Zuschauer: Wer den QR-Code scannt, landet auf eurer Spendenseite. Ihr könnt es schon vor dem Lauf drucken oder als Bild verschicken.',
      ohneLink: 'Für den Aushang fehlt der Spendenlink. Du trägst ihn in den Einstellungen des Events ein.',
      fehler: 'Der Aushang ließ sich nicht erzeugen. Bitte noch einmal versuchen.'
    }
  }
} as const;
