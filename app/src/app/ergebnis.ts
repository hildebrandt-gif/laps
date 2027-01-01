/*
  Leaderboard, Endergebnis, Siegerehrung und Läufer-Details: was die Ansichten zeigen, aus Stand und Wertung des
  Rennens berechnet. Reine Funktionen, mit Tests abgesichert. Hier wird nur beschriftet und sortiert – Zeiten,
  Strafen und Plätze kommen aus derselben Rennlogik wie in Race Control (design/AENDERUNGEN.md).
*/
import { aufloesungVon, fmtLimit, fmtPace, fmtZeit, limitFuer, mitAusscheiden, plaetzeFortlaufend, platzwechsel, praezision, rundenSoll, startartVon, startzeitVon, teilwertung, welleDer, wertungsart, mitDurchfahrten, nachStartnummer, schnittSek } from '../rennlogik';
import type { Abschnitt, ExportZusatz, Regeln, Teilnehmer, Zeile, Zeitaufloesung } from '../rennlogik';
import { t } from '../texte/de';
import { abstandZumLimit, kopfZeile } from './rennanzeige';
import { wartet, welleFuer } from './startanzeige';
import { abweichungText, aufgedeckt, aufloesung, eigenePrognosen, schnellsteZeit, zeitText, zielzeitFuerAlle } from './schaetzlauf';
import type { Aufloesung } from './schaetzlauf';
import { gruppeVon, laufMinuten, spendeSicht } from './spendenlauf';
import { streckeText } from './uebersicht';
import { uhrzeit } from './useRennen';
import type { RennenSicht } from './useRennen';
import { laengeText } from './zahl';

const tx = t.ergebnis;
const ts = t.schaetzlauf;

/** Zeit wie in den Ergebnis-Screens: ohne führende Null bei den Minuten („8:02“, „39:55“, „1:02:30“). */
/** Zeit ohne führende Null in der gewünschten Auflösung: „9:40“, in Zehnteln „0:12,3“. */
export const kurzIn = (a: Zeitaufloesung) => (s: number | null | undefined): string => fmtZeit(s, a).replace(/^0(\d:)/, '$1');
export const kurz = kurzIn('sekunden');
/** Zeiten dieses Rennens: in der Auflösung des Events (Zehntel nur beim Classic Race und bei der Stoppuhr). */
export const kurzFuer = (s: { rennen: { regeln: Regeln } }) => kurzIn(aufloesungVon(s.rennen.regeln));
const nr = (p: Teilnehmer): string => p.startnummer.padStart(2, '0');
/** „Pace Up · 4 × 2,19 km“ – Format und Strecke ohne die laufende Runde */
const formatZeile = (s: RennenSicht): string => t.rennen.kopf.einfach(t.formate[s.rennen.regeln.format].name, streckeText(s.rennen.regeln));

/**
 * art: Klassen für das Aussehen der Zelle – gross, rechts, blau, gruen, rot, matt, fett, klein; Pace Race: raus
 * (rot markierte Zelle), frisch (Abstand zum Limit in Grün). unter: zweite, kleinere Zeile.
 */
export interface Zelle { text: string; art?: string; unter?: string }
/** unter: zweite Zeile im Spaltenkopf; laeuft: die laufende Runde; nurBreit: im schmalen Endstand (Smartphone) weggelassen */
export interface Spalte { titel: string; breite: string; rechts?: boolean; unter?: string; laeuft?: boolean; nurBreit?: boolean }
export interface TabZeile {
  id: string;
  /** „1“, „~3“ (vorläufig) oder „–“ (ohne Platz) */
  platz: string;
  /** erster, zweiter, dritter: Platznummer in Gold, Silber, Bronze (fester Platz, auch während des Rennens) */
  rang: 'erster' | 'zweiter' | 'dritter' | 'sonst' | 'vorlaeufig' | 'ohne';
  /** Pace Up während des Rennens: Plätze gewonnen (+) oder verloren (−) in der letzten abgeschlossenen Runde gegenüber der Runde davor */
  wechsel?: number;
  name: string;
  nr: string;
  /** hinter der Startnummer, z. B. „raus in Runde 4“ */
  zusatz?: string;
  /** nicht (mehr) im Rennen */
  matt: boolean;
  zellen: Zelle[];
}
/** zweizeilig: Startnummer und Zusatz stehen unter dem Namen (Pace Race) */
export interface Tabelle {
  info: string; infoFett: string; spalten: Spalte[]; zeilen: TabZeile[]; fuss?: string; /** der Fuß steht auch im laufenden Rennen (Schätzlauf: Hinweis, warum nichts zu sehen ist) */ fussImmer?: boolean; zweizeilig?: boolean;
  /** Überschrift der ersten Spalte, wenn dort kein Platz steht (Schätzlauf, solange verdeckt: die Startnummer) */
  platzTitel?: string;
  /** Smartphone: andere Spalten für den Endstand, damit nichts seitlich verschwindet (Schätzlauf: „29:00 → 28:56“ und die Abweichung) */
  schmal?: { spalten: Spalte[]; zellen: Record<string, Zelle[]> };
  /** Spendenlauf: Es gibt keine Plätze – vorn steht die Startnummer, hinter dem Namen (nur auf dem Smartphone) die Gruppe */
  ohnePlaetze?: boolean;
}

/* Gold, Silber und Bronze zeigen sich nur an der Platznummer; die Zeile von Platz 1 wird nicht eingefärbt (design/AENDERUNGEN.md). */
function platzFest(platz: number | null): Pick<TabZeile, 'platz' | 'rang'> {
  if (platz === null) return { platz: tx.zelle.keine, rang: 'ohne' };
  return { platz: String(platz), rang: platz === 1 ? 'erster' : platz === 2 ? 'zweiter' : platz === 3 ? 'dritter' : 'sonst' };
}
const platzVorlaeufig = (platz: number | null, gold = false): Pick<TabZeile, 'platz' | 'rang'> =>
  platz === null ? platzFest(null) : { platz: '~' + platz, rang: gold && platz === 1 ? 'erster' : 'vorlaeufig' };

const ohneWertung = (z: Zeile): string | null =>
  z.status === 'nicht-angetreten' ? tx.zelle.nichtAngetreten : null;

/** Wellen- und Einzelstart: Wer noch nicht gestartet ist, ist nicht „unterwegs“ – „Welle 3 · wartet“ bzw. „am Start“. */
export function wartetText(s: RennenSicht, id: string): string | null {
  if (s.st.phase !== 'laeuft' || !wartet(s, id)) return null;
  const welle = welleFuer(s, id);
  return welle !== null ? t.startarten.rennen.kachel.wartet(welle) : t.startarten.rennen.einzeln.kachel.wartet;
}

/* ---------- Classic Race ---------- */

function klassischTabelle(s: RennenSicht, alleRunden: boolean): Tabelle {
  const kurz = kurzFuer(s);
  const regeln = s.rennen.regeln;
  const art = wertungsart(regeln);
  const L = rundenSoll(regeln);
  const phase = s.st.phase;
  const beendet = phase === 'beendet', gestartet = phase !== 'bereit';
  const gross = (text: string, mehr = ''): Zelle => ({ text, art: 'gross rechts ' + mehr });
  const rest = (z: Zeile): string => ohneWertung(z) ?? (z.status === 'raus' ? tx.zelle.aufgegeben : gestartet && !beendet ? wartetText(s, z.teilnehmer.id) ?? tx.zelle.unterwegs : '');
  const basis = (z: Zeile) => ({ id: z.teilnehmer.id, name: z.teilnehmer.name, nr: nr(z.teilnehmer), matt: z.status !== 'gewertet' });
  const info = kopfZeile(regeln);
  const stand = beendet ? tx.info.endstand : !gestartet ? tx.info.nichtGestartet : tx.info.vorlaeufig;

  if (art === 'strecke') {
    const aktive = s.st.aktive?.length ?? 0, imZiel = s.st.imZiel?.length ?? 0;
    return {
      info, infoFett: beendet ? tx.info.endstand : !gestartet ? tx.info.nichtGestartet : tx.info.imZiel(imZiel, aktive),
      spalten: [{ titel: tx.spalten.zielzeit, breite: '200px', rechts: true }],
      zeilen: s.W.zeilen.map(z => ({
        ...basis(z), ...platzFest(z.imZiel ? z.platz : null),
        zellen: [z.imZiel ? gross(kurz(z.gesamt)) : gross(rest(z), z.status === 'gewertet' && !wartetText(s, z.teilnehmer.id) ? 'blau' : 'matt')]
      })),
      fuss: tx.ende.regelStrecke
    };
  }

  if (art === 'zeit') {
    const km = regeln.rundenKm;
    // „Alle Runden“ (nach dem Ende): jede Rundenzeit jeder Person
    const meiste = beendet && alleRunden ? Math.max(0, ...s.W.zeilen.map(z => z.runden)) : 0;
    const einzeln = (z: Zeile): Zelle[] => Array.from({ length: meiste }, (_, i) => ({ text: i < z.runden ? kurz(z.abschnitte[i]!.sek) : '' }));
    return {
      info: t.rennen.kopf.einfach(t.formate.klassisch.name, tx.info.minuten(Math.round((regeln.dauerSek ?? 0) / 60))), infoFett: stand,
      spalten: [
        ...Array.from({ length: meiste }, (_, i) => ({ titel: tx.spalten.runde(i + 1), breite: '74px' })),
        { titel: tx.spalten.runden, breite: '110px', rechts: true },
        ...(km > 0 ? [{ titel: tx.spalten.distanz, breite: '130px', rechts: true }] : []),
        { titel: tx.spalten.letzte, breite: '220px', rechts: true }
      ],
      zeilen: s.W.zeilen.map(z => {
        const fehlt = ohneWertung(z);
        return {
          ...basis(z), ...(beendet ? platzFest(z.platz) : platzVorlaeufig(z.platz)),
          zellen: fehlt
            ? [...einzeln(z), { text: '' }, ...(km > 0 ? [{ text: '' }] : []), { text: fehlt, art: 'rechts matt' }]
            : [...einzeln(z), gross(String(z.runden)), ...(km > 0 ? [{ text: z.runden ? laengeText(z.runden * km) : '', art: 'rechts' }] : []),
              { text: z.status === 'raus' ? tx.zelle.aufgegeben : z.runden ? kurz(z.gesamt) : wartetText(s, z.teilnehmer.id) ?? '', art: 'rechts' + (z.status === 'raus' || !z.runden ? ' matt' : '') }]
        };
      }),
      fuss: tx.ende.regelZeit
    };
  }

  // feste Rundenzahl: im Rennen und unter „Alle Runden“ mit jeder Rundenzeit, im Endstand kompakt
  const mitRunden = !beendet || alleRunden;
  return {
    info, infoFett: stand,
    spalten: [
      ...(mitRunden ? Array.from({ length: L }, (_, i) => ({ titel: tx.spalten.runde(i + 1), breite: '92px' })) : []),
      { titel: tx.spalten.runden, breite: '80px', rechts: true }, { titel: tx.spalten.gesamt, breite: '110px', rechts: true }
    ],
    zeilen: s.W.zeilen.map(z => {
      const laeuft = z.status === 'gewertet' && gestartet && !beendet && !z.imZiel;
      const runden: Zelle[] = Array.from({ length: L }, (_, i) =>
        i < z.runden ? { text: kurz(z.abschnitte[i]!.sek) } : i === z.runden && laeuft ? (wartetText(s, z.teilnehmer.id) ? { text: wartetText(s, z.teilnehmer.id)!, art: 'matt' } : { text: tx.zelle.unterwegs, art: 'blau fett' }) : { text: '' });
      const fehlt = ohneWertung(z);
      const zahl: Zelle = fehlt ? { text: fehlt, art: 'rechts matt' }
        : z.imZiel ? { text: tx.zelle.ziel, art: 'rechts gruen fett' }
        : z.status === 'raus' ? { text: tx.zelle.aufgegeben, art: 'rechts matt' }
        : { text: gestartet ? tx.zelle.von(z.runden, L) : '', art: 'rechts fett weich' };
      return {
        ...basis(z), ...(z.imZiel || beendet ? platzFest(z.platz) : platzVorlaeufig(z.platz)),
        zellen: [...(mitRunden ? runden : []), zahl, gross(z.runden ? kurz(z.gesamt) : '')]
      };
    }),
    fuss: tx.ende.regelRunden
  };
}

/* ---------- Spendenlauf ---------- */

/**
 * Spendenlauf (design/paket3/spendenlauf, „ipad_stand“): keine Plätze, sortiert nach Startnummer; Spalten Gruppe (mit
 * Wertungsgruppen), Runden und Distanz. Beträge einzelner Personen stehen hier nie – nur Runden und die gemeinsame Summe.
 */
function spendenTabelle(s: RennenSicht): Tabelle {
  const regeln = s.rennen.regeln;
  const km = regeln.rundenKm;
  const x = t.spendenlauf.stand;
  const min = laufMinuten(regeln);
  const mitGruppe = !!s.daten.event.wertungsgruppen && s.W.zeilen.some(z => gruppeVon(s, z.teilnehmer.gruppen));
  const sicht = spendeSicht(s);
  const wertSpalten: Spalte[] = [{ titel: x.spalten.runden, breite: km > 0 ? '110px' : '170px', rechts: true }, ...(km > 0 ? [{ titel: x.spalten.distanz, breite: '150px', rechts: true }] : [])];
  const zellen = (z: Zeile): Zelle[] => {
    if (z.status === 'nicht-angetreten') return km > 0 ? [{ text: '' }, { text: x.nichtAngetreten, art: 'rechts matt' }] : [{ text: x.nichtAngetreten, art: 'rechts matt' }];
    return [{ text: String(z.runden), art: 'gross rechts' }, ...(km > 0 ? [{ text: z.runden ? laengeText(z.runden * km) : '', art: 'rechts' }] : [])];
  };
  return {
    info: min === null ? x.info.offen : x.info.fest(min),
    infoFett: s.st.phase === 'bereit' ? x.nichtGestartet : x.runden(sicht.stand.runden) + sicht.betrag + x.erlaufen,
    platzTitel: x.spalten.nr, ohnePlaetze: true,
    spalten: [...(mitGruppe ? [{ titel: x.spalten.gruppe, breite: '150px', rechts: true }] : []), ...wertSpalten],
    zeilen: s.W.zeilen.map(z => ({
      id: z.teilnehmer.id, platz: nr(z.teilnehmer), rang: 'ohne' as const, name: z.teilnehmer.name, nr: gruppeVon(s, z.teilnehmer.gruppen), matt: z.status !== 'gewertet',
      ...(z.status === 'raus' ? { zusatz: x.detail.aufgegeben } : wartetText(s, z.teilnehmer.id) ? { zusatz: wartetText(s, z.teilnehmer.id)! } : {}),
      zellen: [...(mitGruppe ? [{ text: gruppeVon(s, z.teilnehmer.gruppen), art: 'rechts' }] : []), ...zellen(z)]
    })),
    // Smartphone: Die Gruppe steht klein hinter dem Namen, rechts Runden und Distanz – nichts verschwindet seitlich
    schmal: {
      spalten: wertSpalten.map((sp, i) => ({ ...sp, breite: i === 0 ? '64px' : '82px' })),
      zellen: Object.fromEntries(s.W.zeilen.map(z => [z.teilnehmer.id, zellen(z)]))
    },
    fuss: x.fuss
  };
}

/* ---------- Schätzlauf ---------- */

/** Was eine Person statt einer Zeit zeigt: „nicht angetreten“, „aufgegeben“, während des Rennens „unterwegs“. */
function schaetzRest(s: RennenSicht, z: Zeile): Zelle {
  const laeuft = s.st.phase === 'laeuft';
  const fehlt = ohneWertung(z);
  if (fehlt) return { text: fehlt, art: 'rechts matt' };
  if (z.status === 'raus') return { text: tx.zelle.aufgegeben, art: 'rechts matt' };
  const wartend = wartetText(s, z.teilnehmer.id);
  if (wartend) return { text: wartend, art: 'rechts matt' };
  return laeuft ? { text: tx.zelle.unterwegs, art: 'rechts blau' } : { text: s.st.phase === 'beendet' ? ts.ende.kachel.nichtImZiel : '', art: 'rechts matt' };
}

/**
 * Schätzlauf (design/AENDERUNGEN.md, „Schätzlauf: Regeln und Screens“). Bis zur Auflösung eine Liste nach Startnummer
 * ohne Plätze: verdeckt nur „unterwegs“ / „✓ im Ziel“, mit „Zeiten zeigen“ Prognose und gelaufene Zeit – Abweichung
 * und Plätze erst nach der Auflösung. Danach der Endstand mit Prognose, Gelaufen und Abweichung.
 */
function schaetzTabelle(s: RennenSicht, zeigen: boolean): Tabelle {
  const regeln = s.rennen.regeln;
  const eigene = eigenePrognosen(regeln);
  const c = ts.control;
  const phase = s.st.phase;
  const info = kopfZeile(regeln);
  const aktive = s.st.aktive?.length ?? 0, imZiel = s.st.imZiel?.length ?? 0;
  const basis = (z: Zeile) => ({ id: z.teilnehmer.id, name: z.teilnehmer.name, nr: nr(z.teilnehmer), matt: z.status === 'raus' || z.status === 'nicht-angetreten' });
  const prognose = (z: Zeile): string => (z.prognose != null ? zeitText(z.prognose) : tx.zelle.keine);

  if (aufloesung(s).stand !== 'fertig') {
    const zeilen = [...s.W.zeilen].sort((a, b) => nachStartnummer(a.teilnehmer, b.teilnehmer));
    const infoFett = phase === 'bereit' ? tx.info.nichtGestartet : tx.info.imZiel(imZiel, aktive);
    const zeile = (z: Zeile, zellen: Zelle[]): TabZeile => ({ ...basis(z), nr: '', platz: nr(z.teilnehmer), rang: 'sonst', zellen });
    if (!zeigen) {
      return {
        info, infoFett, platzTitel: tx.spalten.nummer, spalten: [{ titel: c.liste.stand, breite: '200px', rechts: true }],
        zeilen: zeilen.map(z => zeile(z, [z.imZiel ? { text: c.imZiel, art: 'rechts gruen fett' } : phase === 'bereit' && z.status !== 'nicht-angetreten' ? { text: '' } : schaetzRest(s, z)])),
        fuss: c.liste.hinweis, fussImmer: true
      };
    }
    return {
      info, infoFett, platzTitel: tx.spalten.nummer,
      spalten: [...(eigene ? [{ titel: c.spalten.prognose, breite: '120px', rechts: true }] : []), { titel: c.spalten.gelaufen, breite: '150px', rechts: true }],
      zeilen: zeilen.map(z => zeile(z, [
        ...(eigene ? [{ text: z.status === 'nicht-angetreten' ? '' : prognose(z), art: 'rechts weich' }] : []),
        z.imZiel ? { text: kurz(z.gesamt), art: 'gross rechts' } : phase === 'bereit' && z.status !== 'nicht-angetreten' ? { text: '' } : schaetzRest(s, z)
      ])),
      // Smartphone: Prognose und Zeit in einer Spalte („27:30 → 27:18“, „27:30 → unterwegs“)
      ...(eigene ? { schmal: {
        spalten: [{ titel: ts.aufloesung.spalteBeides, breite: 'auto', rechts: true }],
        zellen: Object.fromEntries(zeilen.map(z => [z.teilnehmer.id, [
          z.status === 'nicht-angetreten' || phase === 'bereit' ? (phase === 'bereit' && z.status !== 'nicht-angetreten' ? { text: prognose(z), art: 'rechts weich' } : schaetzRest(s, z))
            : { text: ts.aufloesung.pfeil(prognose(z), z.imZiel ? kurz(z.gesamt) : schaetzRest(s, z).text), art: 'rechts' }
        ]]))
      } } : {}),
      fuss: c.liste.hinweisGezeigt, fussImmer: true
    };
  }

  const abweichung = (z: Zeile): Zelle => (z.abweichung != null && z.platz !== null ? { text: abweichungText(z.abweichung), art: 'gross rechts' }
    : z.status === 'ausser-wertung' && z.imZiel ? { text: ts.aufloesung.ausserWertungKurz, art: 'rechts matt klein' } : { text: '' });
  const gelaufen = (z: Zeile): Zelle => (z.imZiel ? { text: kurz(z.gesamt), art: 'rechts' } : schaetzRest(s, z));
  const zielzeit = zielzeitFuerAlle(s);
  return {
    info, infoFett: tx.info.endstand,
    spalten: [...(eigene ? [{ titel: c.spalten.prognose, breite: '120px', rechts: true }] : []), { titel: c.spalten.gelaufen, breite: '130px', rechts: true }, { titel: c.spalten.abweichung, breite: '150px', rechts: true }],
    zeilen: s.W.zeilen.map(z => ({
      ...basis(z), ...platzFest(z.platz),
      zellen: [...(eigene ? [{ text: z.status === 'nicht-angetreten' ? '' : prognose(z), art: 'rechts weich' }] : []), gelaufen(z), abweichung(z)]
    })),
    // Smartphone: Prognose und Zeit in einer Spalte, damit nichts seitlich verschwindet
    schmal: {
      spalten: [{ titel: eigene ? ts.aufloesung.spalteBeides : c.spalten.gelaufen, breite: 'auto', rechts: true }, { titel: tx.spalten.abweichungKurz, breite: '74px', rechts: true }],
      zellen: Object.fromEntries(s.W.zeilen.map(z => [z.teilnehmer.id, [
        z.imZiel ? { text: eigene ? ts.aufloesung.pfeil(prognose(z), kurz(z.gesamt)) : kurz(z.gesamt), art: 'rechts' } : schaetzRest(s, z),
        abweichung(z)
      ]]))
    },
    fuss: eigene ? ts.aufloesung.regel : ts.aufloesung.regelGemeinsam(zielzeit !== null ? zeitText(zielzeit) : '')
  };
}

/* ---------- Pace Up ---------- */

/** Rundenzeit mit Pace und dem Vergleich zur eigenen Vorrunde: „9:31 / 4:21 ✓“. */
function rundenZelle(a: Abschnitt | null | undefined, km: number, laeuft: boolean): Zelle {
  if (!a) return { text: '' };
  if (a.sek === undefined) {
    if (a.zustand === 'wartet') return { text: tx.zelle.unterwegs, art: 'matt fett' };
    if (a.zustand === 'pause') return { text: tx.zelle.setztAus, art: 'matt' };
    return { text: a.zustand === 'gestoppt' ? tx.zelle.fertig : '', art: 'matt' };
  }
  const zeit = kurz(a.sek) + (km > 0 ? ' / ' + fmtPace(a.sek, km) : '');
  const farbe = a.vergleich === 'schneller' ? 'gruen' : a.vergleich === 'nicht-schneller' ? 'rot' : '';
  const zeichen = a.vergleich === 'schneller' ? ' ✓' : a.vergleich === 'nicht-schneller' ? ' ✗' : '';
  return { text: zeit + zeichen, art: farbe + (laeuft ? ' fett' : '') };
}

/**
 * Pace Up während des Rennens. Mit „vorläufigen Plätzen“ zählt die laufende Runde schon mit: Wer in ihr im Ziel ist,
 * steht vorn (nach vorläufiger Wertungszeit), die Strafen der Runde folgen erst mit ihrem Ende. Ohne sie zeigt die
 * Liste den zuletzt bestätigten Stand.
 */
function paceUpLive(s: RennenSicht, vorlaeufig: boolean): Tabelle {
  const regeln = s.rennen.regeln;
  const km = regeln.rundenKm;
  const n = s.z.runden.length;
  const laeuft = s.st.phase === 'laeuft';
  const r = n - 1;
  const live = laeuft && vorlaeufig;
  const spalten: Spalte[] = [
    ...Array.from({ length: n }, (_, i) => (laeuft && i === r ? { titel: tx.spalten.rundeLaeuft(i + 1), breite: '160px' } : { titel: tx.spalten.rundeLang(i + 1), breite: '140px' })),
    { titel: s.st.phase === 'beendet' ? tx.spalten.strafen : tx.spalten.strafenBisher, breite: '130px', rechts: true }, { titel: tx.spalten.gesamt, breite: '110px', rechts: true }
  ];

  // vorläufige Wertungszeit: bestätigte Runden mit Strafen plus die Zeit der laufenden Runde, sofern schon im Ziel
  const stand = s.W.zeilen.map(z => {
    const jetzt = live ? z.abschnitte[r] : undefined;
    const da = jetzt?.sek !== undefined;
    return { z, da, zeit: (z.gesamt ?? 0) + (da ? jetzt!.sek! : 0), mitPlatz: live && z.status === 'gewertet' && (da || z.runden > 0) };
  });
  if (live) {
    const ordnung = (x: typeof stand[number]) => (x.mitPlatz ? 0 : x.z.status === 'gewertet' ? 1 : 2);
    stand.sort((a, b) => (ordnung(a) - ordnung(b)) || (Number(b.da) - Number(a.da)) || (a.mitPlatz ? a.zeit - b.zeit : 0));
  }
  const besser = (o: typeof stand[number], x: typeof stand[number]) => o.mitPlatz && (Number(o.da) > Number(x.da) || (o.da === x.da && o.zeit < x.zeit));

  // vorläufige Plätze: gleiche vorläufige Wertungszeit = gleicher Platz; die Gleichstands-Auswahl des Events gilt auch hier
  const roh = stand.map(x => ({ platz: x.mitPlatz ? 1 + stand.filter(o => besser(o, x)).length : null }));
  const vorlaeufigePlaetze = (regeln.gleichstand === 'fortlaufend' ? plaetzeFortlaufend(roh) : roh).map(r => r.platz);
  // Platzwechsel wie in App 2.1: Platz nach der letzten abgeschlossenen Runde gegenüber dem nach der Runde davor
  const wechsel = s.st.phase !== 'beendet' ? platzwechsel(s.z, kontext(s)).gesamt : {};

  const zeilen: TabZeile[] = stand.map((x, i) => {
    const { z } = x;
    const fehlt = ohneWertung(z);
    const platz = live ? platzVorlaeufig(vorlaeufigePlaetze[i]!, true) : platzFest(z.platz);
    const gesamt: Zelle = fehlt ? { text: fehlt, art: 'rechts matt klein' }
      : z.status === 'ausser-wertung' ? { text: tx.zelle.ausserWertung, art: 'rechts matt klein' }
      : live ? { text: x.da || z.runden ? kurz(x.zeit) + (x.da || z.abschnitte[r]?.zustand !== 'wartet' ? '' : ' +') : '', art: 'gross rechts' + (x.da ? '' : ' weich') }
      : { text: z.runden ? kurz(z.gesamt) : '', art: 'gross rechts' };
    return {
      id: z.teilnehmer.id, name: z.teilnehmer.name, nr: nr(z.teilnehmer), matt: z.status === 'raus' || z.status === 'nicht-angetreten', ...platz,
      ...(z.status === 'gewertet' && wechsel[z.teilnehmer.id] ? { wechsel: wechsel[z.teilnehmer.id] } : {}),
      zellen: [
        ...Array.from({ length: n }, (_, i) => rundenZelle(z.abschnitte[i], km, laeuft && i === r)),
        z.strafen > 0 ? { text: '+' + kurz(z.strafen), art: 'rechts rot fett' } : { text: tx.zelle.keine, art: 'rechts matt' },
        gesamt
      ]
    };
  });
  return {
    info: kopfZeile(regeln, Math.max(0, r)),
    infoFett: n === 0 ? tx.info.nichtGestartet : live ? tx.info.vorlaeufig : tx.info.bestaetigt(s.W.abgeschlossen),
    spalten, zeilen
  };
}

/** Kontext der Rennlogik ohne die, die nicht angetreten sind (wie in der Wertung) – und nur mit denen der gezeigten Wertung. */
const kontext = (s: RennenSicht) => {
  const dabei = new Set(s.W.zeilen.map(z => z.teilnehmer.id));
  return { regeln: s.rennen.regeln, teilnehmer: s.rennen.teilnehmer.filter(p => !s.z.dns[p.id] && dabei.has(p.id)) };
};
const laufzeit = (z: Zeile): number => z.abschnitte.reduce((summe, a) => summe + (a?.sek ?? 0), 0);

/** Endstand Pace Up – die Präzisionswertung ist immer dabei (Entscheidung vom 05.12.2026). */
function paceUpEnde(s: RennenSicht): Tabelle {
  const prae = new Map(praezision(s.z, kontext(s), s.W).liste.map(e => [e.zeile.teilnehmer.id, e]));
  return {
    info: formatZeile(s), infoFett: tx.info.endstandRunden(s.W.abgeschlossen),
    spalten: [
      { titel: tx.spalten.zeit, breite: '90px', rechts: true }, { titel: tx.spalten.strafe, breite: '90px', rechts: true },
      ...(prae ? [{ titel: tx.spalten.praezision, breite: '100px', rechts: true }] : []), { titel: tx.spalten.wertung, breite: '110px', rechts: true }
    ],
    zeilen: s.W.zeilen.map(z => {
      const fehlt = ohneWertung(z);
      const p = prae?.get(z.teilnehmer.id);
      return {
        id: z.teilnehmer.id, name: z.teilnehmer.name, nr: nr(z.teilnehmer), matt: z.status === 'raus' || z.status === 'nicht-angetreten', ...platzFest(z.platz),
        zellen: [
          { text: z.runden ? kurz(laufzeit(z)) : '', art: 'rechts weich' },
          z.strafen > 0 ? { text: '+' + kurz(z.strafen), art: 'rechts rot fett' } : { text: fehlt ? '' : tx.zelle.keine, art: 'rechts matt' },
          ...(prae ? [{ text: p?.dabei ? kurz(p.differenz) : fehlt ? '' : tx.zelle.keine, art: 'rechts weich' }] : []),
          fehlt ? { text: fehlt, art: 'rechts matt klein' }
            : z.status === 'ausser-wertung' ? { text: tx.zelle.ausserWertung, art: 'rechts matt klein' }
            : { text: z.runden ? kurz(z.gesamt) : tx.zelle.keine, art: 'gross rechts' }
        ]
      };
    }),
    fuss: tx.ende.regelPaceUp
  };
}

/* ---------- Pace Race ---------- */

/** Limit einer Runde (0 = erste), wie es bei ihrem Start galt. */
const limitVon = (s: RennenSicht, r: number): number => s.z.runden[r]?.limit || limitFuer(s.rennen.regeln, r);
/** Limit der letzten geschafften Runde einer Person, z. B. „5:00“; ohne geschaffte Runde leer. */
export const letztesLimit = (s: RennenSicht, z: Zeile): string => (z.runden > 0 ? fmtLimit(limitVon(s, z.runden - 1)) : '');
/** „Limit in der letzten Runde: 6:30“ – nur, wenn das Limit von Runde zu Runde kürzer wird. Bei festem Takt (Last One Standing) sagt es nichts. */
const letztesLimitText = (s: RennenSicht, z: Zeile): string => (z.runden > 0 && s.rennen.regeln.limitSchritt > 0 ? tx.paceRace.letztesLimit(letztesLimit(s, z)) : '');
/** Gewinnt allein, weil sie oder er als Letzte(r) im Rennen geblieben ist? */
export const alsLetzteImRennen = (s: RennenSicht, z: Zeile): boolean => s.st.phase === 'beendet' && z.platz === 1 && !z.aus && z.status === 'gewertet';

/** Rundenzeit mit dem Abstand zum Limit darunter: „04:47“ und „−1:13 ✓“; wer ausgeschieden ist, als rot markierte Zelle. */
function limitZelle(a: Abschnitt | null | undefined, limit: number, frisch: boolean): Zelle {
  const p = tx.paceRace;
  if (!a) return { text: '' };
  if (a.zustand === 'gestoppt') return { text: p.keineZeit, unter: tx.zelle.aufgegeben, art: 'raus' };
  if (a.sek === undefined) return a.zustand === 'wartet' ? { text: tx.zelle.unterwegs, art: 'matt' } : { text: p.keineZeit, unter: p.raus(''), art: 'raus' };
  const abstand = abstandZumLimit(a.sek, limit);
  return a.imLimit ? { text: fmtZeit(a.sek), unter: p.imLimit(abstand), ...(frisch ? { art: 'frisch' } : {}) } : { text: fmtZeit(a.sek), unter: p.raus(abstand), art: 'raus' };
}

/**
 * Pace Race (design/screens/LeaderboardPaceRace): die letzten drei Runden – unter „Alle Runden“ alle – mit Limit und
 * Tempo im Spaltenkopf, rechts die Zahl der geschafften Runden mit der besten Rundenzeit. Keine Gesamtzeit.
 * Während einer Runde zählt sie schon, sobald die Person im Limit im Ziel ist; wer noch unterwegs ist, steht dahinter.
 */
function paceRaceTabelle(s: RennenSicht, alleRunden: boolean): Tabelle {
  const regeln = s.rennen.regeln;
  const p = tx.paceRace;
  const n = s.z.runden.length;
  const laeuft = s.st.phase === 'laeuft', beendet = s.st.phase === 'beendet';
  const letzte = n - 1;
  const gezeigt = Array.from({ length: alleRunden ? n : Math.min(3, n) }, (_, i) => n - (alleRunden ? n : Math.min(3, n)) + i);
  const stand = s.W.zeilen.map(z => ({ z, runden: z.runden + (laeuft && z.abschnitte[letzte]?.imLimit ? 1 : 0) }));
  // die Reihenfolge der Wertung bleibt (im Rennen vor ausgeschieden, dann Startnummer); vorn steht, wer mehr Runden hat
  if (laeuft) stand.sort((a, b) => b.runden - a.runden);
  const mitPlatz = (x: typeof stand[number]) => x.z.status !== 'nicht-angetreten' && x.runden > 0;
  const roh = stand.map(x => ({ platz: mitPlatz(x) ? 1 + stand.filter(o => mitPlatz(o) && o.runden > x.runden).length : null }));
  const live = (regeln.gleichstand === 'fortlaufend' ? plaetzeFortlaufend(roh) : roh).map(r => r.platz);

  const spalten: Spalte[] = [
    ...gezeigt.map(r => {
      const limit = limitVon(s, r);
      const jetzt = laeuft && r === letzte;
      return { titel: tx.spalten.rundeLang(r + 1), unter: p.limit(fmtLimit(limit), regeln.rundenKm > 0 ? fmtPace(limit, regeln.rundenKm) : '', jetzt), breite: 'minmax(124px, 1fr)', nurBreit: true, ...(jetzt ? { laeuft: true } : {}) };
    }),
    { titel: tx.spalten.runden, breite: '110px', rechts: true }
  ];
  const zeilen: TabZeile[] = stand.map((x, i) => {
    const { z } = x;
    const fehlt = ohneWertung(z);
    const zeiten = z.abschnitte.filter(a => a?.imLimit && a.sek !== undefined).map(a => a!.sek!);
    // im Rennen: Medaillenfarben nur für die, die noch dabei sind; im Endstand für die Plätze 1 bis 3
    const platz = laeuft ? live[i]! : z.platz;
    const rang = beendet || !z.aus ? platzFest(platz) : { ...platzFest(platz), rang: platz === null ? 'ohne' as const : 'sonst' as const };
    return {
      id: z.teilnehmer.id, name: z.teilnehmer.name, nr: nr(z.teilnehmer), ...rang,
      ...(z.aus && !fehlt ? { zusatz: z.aus.grund === 'aufgabe' ? tx.zelle.aufgegeben : t.rennen.paceRace.kachel.raus(z.aus.runde + 1) } : {}),
      matt: !!fehlt || (!beendet && !!z.aus),
      zellen: [
        ...gezeigt.map(r => (fehlt ? { text: '' } : limitZelle(z.abschnitte[r], limitVon(s, r), !beendet && r === letzte))),
        fehlt ? { text: fehlt, art: 'rechts matt klein' } : { text: n ? String(x.runden) : '', art: 'gross rechts', ...(zeiten.length ? { unter: p.beste(fmtZeit(Math.min(...zeiten))) } : {}) }
      ]
    };
  });
  return {
    info: beendet ? formatZeile(s) : kopfZeile(regeln, n ? letzte : undefined),
    infoFett: beendet ? tx.info.endstandRunden(s.W.abgeschlossen) : n === 0 ? tx.info.nichtGestartet : tx.info.bestaetigt(s.W.abgeschlossen),
    spalten, zeilen, fuss: p.regel, zweizeilig: true
  };
}

/** Die Tabelle des Leaderboards: live während des Rennens, danach der Endstand. */
export function tabelle(s: RennenSicht, alleRunden = false, /** Schätzlauf: Ist „Zeiten zeigen“ eingeschaltet? */ zeigen = false): Tabelle {
  if (s.rennen.regeln.format === 'schaetzlauf') return mitWelle(s, schaetzTabelle(s, zeigen));
  if (s.rennen.regeln.format === 'spendenlauf') return mitWelle(s, spendenTabelle(s));
  if (mitDurchfahrten(s.rennen.regeln.format)) return mitWelle(s, klassischTabelle(s, alleRunden));
  if (mitAusscheiden(s.rennen.regeln.format)) return paceRaceTabelle(s, alleRunden && s.st.phase === 'beendet');
  if (s.st.phase !== 'beendet') return paceUpLive(s, s.optionen.vorlaeufig);
  // „Alle Runden“: dieselbe Tabelle wie im laufenden Rennen, mit den endgültigen Plätzen
  return alleRunden ? { ...paceUpLive(s, false), info: formatZeile(s), infoFett: tx.info.endstandRunden(s.W.abgeschlossen), fuss: tx.ende.regelPaceUp } : paceUpEnde(s);
}

/**
 * Wellenstart und Einzelstart im Endstand (design/startarten, Vorlagen „endstand“): Gewertet ist die Netto-Zeit – das sagt
 * der Fuß. Bei Wellen kommt vor den Werten die Spalte „Welle“ dazu; auf dem Smartphone nur, wo sonst eine einzige Spalte
 * steht (#, Name, Welle, Zeit), damit nichts seitlich verschwindet.
 */
function mitWelle(s: RennenSicht, tab: Tabelle): Tabelle {
  const startart = startartVon(s.rennen.regeln);
  if (startart === 'gemeinsam' || s.st.phase !== 'beendet') return tab;
  const te = t.startarten.ergebnis;
  const strecke = s.rennen.regeln.format === 'klassisch' && wertungsart(s.rennen.regeln) === 'strecke';
  const netto = startart === 'wellen' ? te.fussWellen : te.fussEinzeln;
  const fuss = strecke || !tab.fuss ? netto : `${netto} ${tab.fuss}`;
  const spalten = strecke ? tab.spalten.map(sp => ({ ...sp, titel: te.zeitNetto })) : tab.spalten;
  if (startart !== 'wellen') return { ...tab, spalten, fuss };
  const zelle = (id: string): Zelle => ({ text: String(welleDer(s.rennen, id)), art: 'rechts weich' });
  return {
    ...tab, fuss,
    spalten: [{ titel: te.spalte, breite: '110px', rechts: true }, ...spalten],
    zeilen: tab.zeilen.map(z => ({ ...z, zellen: [zelle(z.id), ...z.zellen] })),
    ...(tab.schmal ? { schmal: tab.schmal } : spalten.length === 1 ? {
      schmal: { spalten: [{ titel: te.spalte, breite: '56px', rechts: true }, { ...spalten[0]!, breite: 'auto' }], zellen: Object.fromEntries(tab.zeilen.map(z => [z.id, [zelle(z.id), ...z.zellen]])) }
    } : {})
  };
}

/** Gibt es auf der Ergebnisseite den Umschalter „Endstand / Alle Runden“? (bei mehreren Runden) */
export function hatAlleRunden(s: RennenSicht): boolean {
  const regeln = s.rennen.regeln;
  // Spendenlauf: Es zählt die Rundenzahl; die einzelnen Rundenzeiten stehen in den Läufer-Details
  if (regeln.format === 'spendenlauf') return false;
  // Pace Race: Der Endstand zeigt die letzten drei Runden – „Alle Runden“ erst, wenn es mehr gab
  if (mitAusscheiden(regeln.format)) return s.z.runden.length > 3;
  return regeln.format === 'pace-up' ? s.z.runden.length > 0 : rundenSoll(regeln) > 1;
}

/* ---------- Auswahl der Wertung ---------- */

/**
 * Eine Wertung, die Leaderboard und Siegerehrung zeigen können (design/AENDERUNGEN.md, Teilpaket 2.17 Nr. 10).
 * Es wird immer nur eine gezeigt, voreingestellt „Gesamt“. Die Wertungsgruppen aus Teilpaket 3.2 kommen in
 * `wertungen` als weitere Einträge dazu – alles andere (Tabelle, Podest, Ergebnisbild, Urkunden) folgt der Auswahl.
 */
export interface WertungsEintrag {
  id: string;
  name: string;
  /** Wer zu dieser Wertung gehört; fehlt bei der Gesamtwertung */
  auswahl?: (p: Teilnehmer) => boolean;
}
export const GESAMT: WertungsEintrag = { id: 'gesamt', name: tx.wertung.gesamt };

/** Die Wertungen dieses Events; mit nur einem Eintrag gibt es keine Auswahl. */
export function wertungen(s: RennenSicht): WertungsEintrag[] {
  // Spendenlauf: keine Wertung, nur eine Auswahl – „Alle“ und die Wertungsgruppen (design/paket3/spendenlauf, „ipad_stand“)
  if (s.rennen.regeln.format === 'spendenlauf') {
    const gruppen = s.daten.event.wertungsgruppen ? teilWertungen(s).filter(w => w.id.startsWith(GRUPPE_VOR)) : [];
    return [{ ...GESAMT, name: t.spendenlauf.stand.alle }, ...gruppen, ...wellenWertungen(s)];
  }
  return [GESAMT, ...(s.daten.event.wertungsgruppen ? teilWertungen(s) : []), ...wellenWertungen(s)];
}
/**
 * Wellenstart: jede Welle einzeln („Gesamt · Welle 1 · Welle 2 …“) – dieselbe Reihenfolge, Plätze neu gezählt.
 * Nur in der Auswahl der Ansicht: Auf der Urkunde und in der Excel-Datei gibt es keinen „Platz in der Welle“.
 */
export function wellenWertungen(s: RennenSicht): Required<WertungsEintrag>[] {
  if (startartVon(s.rennen.regeln) !== 'wellen') return [];
  const welle = new Map(s.rennen.teilnehmer.map(p => [p.id, welleDer(s.rennen, p.id)]));
  const nummern = [...new Set(s.rennen.teilnehmer.filter(p => !s.z.dns[p.id]).map(p => welle.get(p.id)!))].sort((a, b) => a - b);
  return nummern.length < 2 ? [] : nummern.map(nr => ({ id: WELLE_VOR + nr, name: t.startarten.welle(nr), auswahl: (p: Teilnehmer) => welle.get(p.id) === nr }));
}
export const WELLE_VOR = 'welle-';
/** Die Wertungen neben „Gesamt“: Kids, Damen, Herren, Divers und jede Wertungsgruppe – nur, was Angaben hat. */
export function teilWertungen(s: RennenSicht): Required<WertungsEintrag>[] {
  const w = tx.wertung;
  // Reihenfolge: Gesamt, Kids, Damen, Herren, Divers, dann jede Wertungsgruppe, wie sie angelegt wurde (Teilpaket 3.2)
  const moegliche: Required<WertungsEintrag>[] = [
    { id: 'kids', name: w.kids, auswahl: p => p.kind },
    { id: 'damen', name: w.damen, auswahl: p => p.geschlecht === 'w' },
    { id: 'herren', name: w.herren, auswahl: p => p.geschlecht === 'm' },
    { id: 'divers', name: w.divers, auswahl: p => p.geschlecht === 'd' },
    ...(s.daten.event.gruppen ?? []).map(g => ({ id: GRUPPE_VOR + g.id, name: g.name, auswahl: (p: Teilnehmer) => !!p.gruppen?.includes(g.id) }))
  ];
  // Nur, was Angaben hat: Eine Wertung ohne eine einzige Person steht nicht in der Auswahl (docs/05, Abschnitt 4).
  return moegliche.filter(m => s.rennen.teilnehmer.some(m.auswahl));
}
/** So beginnt die Kennung der Wertung einer frei benannten Wertungsgruppe. */
export const GRUPPE_VOR = 'gruppe-';

/**
 * Excel-Datei bei Events mit Wertungsgruppen: hinter dem Namen „Geschlecht“ und „Wertungsgruppe“ (nur, wo es Angaben
 * gibt), am Ende je Wertung der Platz darin.
 */
export function exportZusatz(s: RennenSicht): ExportZusatz {
  const liste = s.daten.event.wertungsgruppen ? teilWertungen(s) : [];
  const alle = s.rennen.teilnehmer;
  const gruppen = new Map((s.daten.event.gruppen ?? []).map(g => [g.id, g.name]));
  const a = t.wertungsgruppen;
  // Wellenstart und Einzelstart: die Welle und der eigene Start als Uhrzeit – die Zeiten der Liste sind Netto-Zeiten
  const startart = startartVon(s.rennen.regeln), te = t.startarten.ergebnis;
  const start = (p: Teilnehmer): string => { const um = s.z.dns[p.id] ? null : startzeitVon(s.rennen, p.id); return um !== null ? uhrzeit(um) : ''; };
  return {
    spalten: [
      ...(startart === 'wellen' ? [{ titel: te.spalte, wert: (p: Teilnehmer) => String(welleDer(s.rennen, p.id)) }] : []),
      ...(startart !== 'gemeinsam' && s.z.start !== null ? [{ titel: te.startzeit, wert: start }] : []),
      ...(alle.some(p => p.geschlecht) ? [{ titel: a.spalten.geschlecht, wert: (p: Teilnehmer) => (p.geschlecht ? a.geschlecht[p.geschlecht] : '') }] : []),
      ...(alle.some(p => p.gruppen?.length) ? [{ titel: a.spalten.gruppe, wert: (p: Teilnehmer) => (p.gruppen ?? []).map(g => gruppen.get(g) ?? '').filter(Boolean).join(', ') }] : [])
    ],
    wertungen: liste
  };
}
export const wertungMit = (s: RennenSicht, id: string | undefined): WertungsEintrag => wertungen(s).find(w => w.id === id) ?? GESAMT;

/**
 * Das Rennen aus Sicht einer Wertung: dieselben Kriterien und dieselbe Reihenfolge wie die Gesamtwertung,
 * Plätze neu gezählt unter den Ausgewählten (docs/05, Entscheidung 4). Am Rennen selbst ändert sich nichts.
 */
export function fuerWertung(s: RennenSicht, w: WertungsEintrag): RennenSicht {
  return w.auswahl ? { ...s, W: { ...s.W, zeilen: teilwertung(s.W, w.auswahl) } } : s;
}

/* ---------- Endergebnis: Sieg und Präzisionspreis ---------- */

/** Die Leistung einer Person in einem Satz, je nach Format und Wertungsart. */
function leistung(s: RennenSicht, z: Zeile): string {
  const kurz = kurzFuer(s);
  const regeln = s.rennen.regeln;
  if (regeln.format === 'schaetzlauf') return z.abweichung != null ? abweichungText(z.abweichung) : '';
  if (regeln.format === 'pace-up') return kurz(z.gesamt);
  if (mitAusscheiden(regeln.format)) return tx.ende.runden(z.runden);
  const art = wertungsart(regeln);
  if (art === 'zeit') return tx.ende.runden(z.runden);
  return z.runden ? kurz(z.gesamt) : '';
}

export interface Platzierte { /** null: ohne Platz (Schätzlauf ohne Prognose) */ platz: number | null; name: string; text: string }
export interface Karten {
  sieg: { namen: string[]; text: string } | null;
  praezision: { namen: string[]; text: string } | null;
  /** Schätzlauf: die schnellste gelaufene Zeit – eine Auszeichnung, kein Platz */
  schnellste?: { namen: string[]; zeit: string; text: string } | null;
}

export function karten(s: RennenSicht): Karten {
  const kurz = kurzFuer(s);
  const regeln = s.rennen.regeln;
  const erste = s.W.zeilen.filter(z => z.platz === 1);
  let sieg: Karten['sieg'] = null;
  if (erste.length) {
    const z = erste[0]!;
    let text: string;
    if (regeln.format === 'schaetzlauf') {
      text = ts.aufloesung.sieg(Math.abs(z.abweichung ?? 0), !eigenePrognosen(regeln));
    } else if (regeln.format === 'pace-up') {
      const alleSchneller = z.abschnitte.length > 1 && z.abschnitte.slice(1).every(a => a?.vergleich === 'schneller');
      text = [kurz(z.gesamt), z.strafen ? tx.ende.strafe(kurz(z.strafen)) : tx.ende.keineStrafe, ...(alleSchneller ? [tx.ende.jedeSchneller] : [])].join(' · ');
    } else if (mitAusscheiden(regeln.format)) {
      // statt einer Gesamtzeit: die geschafften Runden und das Limit der letzten
      text = [tx.ende.runden(z.runden), letztesLimitText(s, z), alsLetzteImRennen(s, z) ? tx.paceRace.alsLetzte : ''].filter(Boolean).join(' · ');
    } else {
      const art = wertungsart(regeln);
      text = art === 'strecke' ? tx.ehrung.zielzeit(kurz(z.gesamt))
        : art === 'zeit' ? [tx.ende.runden(z.runden), laengeText(z.runden * regeln.rundenKm)].filter(Boolean).join(' · ')
        : [tx.ehrung.gesamtzeit(kurz(z.gesamt)), z.beste != null ? tx.ehrung.schnellste(kurz(z.beste)) : ''].filter(Boolean).join(' · ');
    }
    // Wellenstart: hinter der Leistung die Welle („24:41 · Welle 2“)
    if (startartVon(regeln) === 'wellen' && erste.length === 1) text = `${text} · ${t.startarten.welle(welleDer(s.rennen, z.teilnehmer.id))}`;
    sieg = { namen: erste.map(x => x.teilnehmer.name), text };
  }
  let preis: Karten['praezision'] = null;
  if (regeln.format === 'pace-up') {
    const beste = praezision(s.z, kontext(s), s.W).liste.filter(e => e.dabei && e.platz === 1);
    if (beste.length) preis = { namen: beste.map(e => e.zeile.teilnehmer.name), text: tx.ende.abweichung(beste[0]!.differenz ?? 0) };
  }
  if (regeln.format === 'schaetzlauf') {
    const schnell = schnellsteZeit(s);
    return { sieg, praezision: null, schnellste: schnell ? { namen: schnell.namen, zeit: kurz(schnell.sek), text: ts.aufloesung.schnellsteText(kurz(schnell.sek), schnell.platz) } : null };
  }
  return { sieg, praezision: preis };
}

/* ---------- Siegerehrung ---------- */

export interface Stufe {
  platz: number;
  personen: { name: string; text: string }[];
  /** große Angabe auf der Stufe, z. B. „38:12“ oder „26“ */
  gross: string;
  /** Schätzlauf während der Auflösung: Dieser Platz ist noch nicht aufgedeckt. */
  verdeckt?: boolean;
  /** Wort hinter der großen Angabe, z. B. „Runden“ */
  einheit: string;
  hinweis: string;
}
export interface Ehrung { kopf: string; titel: string; zeile: string; stufen: Stufe[]; weitere: Platzierte[]; /** Schätzlauf: Karte „Schnellste Zeit“ */ schnellste?: { namen: string[]; zeit: string } | null }

/**
 * Siegerehrung: Podest für die Plätze 1 bis 3. Gleichstände stehen gemeinsam auf einer Stufe; die Plätze laufen
 * danach weiter wie in der Wertung (1, 1, 3 bzw. 1, 2, 2, 4).
 */
export function ehrung(s: RennenSicht): Ehrung {
  const kurz = kurzFuer(s);
  const regeln = s.rennen.regeln;
  if (regeln.format === 'schaetzlauf') return schaetzEhrung(s, aufloesung(s));
  const paceUp = regeln.format === 'pace-up';
  const ausscheiden = mitAusscheiden(regeln.format);
  const art = paceUp || ausscheiden ? null : wertungsart(regeln);
  const k = karten(s);
  const gewertete = s.W.zeilen.filter(z => z.platz !== null);
  const stufen: Stufe[] = [...new Set(gewertete.map(z => z.platz!).filter(p => p <= 3))].sort((a, b) => a - b).map(platz => {
    const gruppe = gewertete.filter(z => z.platz === platz);
    const z = gruppe[0]!;
    const geteilt = gruppe.length > 1 ? tx.ehrung.geteilt : '';
    if (ausscheiden) {
      // groß die geschafften Runden; daneben, wer als Letzte(r) im Rennen blieb bzw. in welcher Runde jemand ausschied
      const neben = (x: Zeile): string => (alsLetzteImRennen(s, x) ? tx.paceRace.alsLetzte : !x.aus ? '' : x.aus.grund === 'aufgabe' ? tx.zelle.aufgegeben : t.rennen.paceRace.kachel.raus(x.aus.runde + 1));
      return { platz, personen: gruppe.map(x => ({ name: x.teilnehmer.name, text: neben(x) })), gross: String(z.runden), einheit: tx.ehrung.rundenWort(z.runden),
        hinweis: [laengeText(z.runden * regeln.rundenKm), geteilt].filter(Boolean).join(' · ') };
    }
    if (art === 'zeit') {
      return { platz, personen: gruppe.map(x => ({ name: x.teilnehmer.name, text: tx.ehrung.letzteBei(kurz(x.gesamt)) })), gross: String(z.runden), einheit: tx.ehrung.rundenWort(z.runden),
        hinweis: [laengeText(z.runden * regeln.rundenKm), geteilt].filter(Boolean).join(' · ') };
    }
    const neben = (x: Zeile): string => (paceUp ? (x.strafen ? tx.ende.strafe(kurz(x.strafen)) : tx.ende.keineStrafe) : art === 'runden' && x.beste != null ? tx.ehrung.schnellste(kurz(x.beste)) : '');
    return { platz, personen: gruppe.map(x => ({ name: x.teilnehmer.name, text: neben(x) })), gross: kurz(z.gesamt), einheit: '', hinweis: geteilt };
  });
  const aufPodest = new Set(stufen.flatMap(st => gewertete.filter(z => z.platz === st.platz).map(z => z.teilnehmer.id)));
  const weitere = gewertete.filter(z => !aufPodest.has(z.teilnehmer.id)).slice(0, 4).map(z => ({ platz: z.platz!, name: z.teilnehmer.name, text: leistung(s, z) }));
  const info = paceUp || ausscheiden ? tx.info.endstandRunden(s.W.abgeschlossen) : tx.info.endstand;
  const erster = gewertete.find(z => z.platz === 1);
  let zeile: string = tx.ende.keinSiegText;
  if (erster) {
    const n = erster.runden;
    const teile = ausscheiden ? [tx.ende.runden(n), laengeText(n * regeln.rundenKm), letztesLimitText(s, erster), erster.beste != null ? tx.ehrung.schnellste(kurz(erster.beste)) : '']
      : art === 'strecke' ? [laengeText(regeln.rundenKm), tx.ehrung.zielzeit(kurz(erster.gesamt))]
      : art === 'zeit' ? [tx.ende.runden(n), laengeText(n * regeln.rundenKm), tx.ehrung.letzteBei(kurz(erster.gesamt))]
      : [tx.ende.runden(n), laengeText(n * regeln.rundenKm), tx.ehrung.gesamtzeit(kurz(erster.gesamt)),
        paceUp ? (erster.strafen ? tx.ende.strafe(kurz(erster.strafen)) : tx.ende.keineStrafe) : erster.beste != null ? tx.ehrung.schnellste(kurz(erster.beste)) : ''];
    zeile = teile.filter(Boolean).join(' · ');
  }
  return {
    kopf: tx.ehrung.kopf(t.formate[regeln.format].name, info),
    titel: k.sieg ? tx.ehrung.gewinnt(k.sieg.namen) : tx.ehrung.keine,
    zeile,
    stufen, weitere
  };
}

/**
 * Schätzlauf: Siegerehrung nach der Auflösung – und während sie läuft dieselbe Ansicht mit verdecktem Podest („?“).
 * Groß die Abweichung, klein „geschätzt … · gelaufen …“. `a` ist der Stand der Auflösung der Gesamtwertung; die
 * Wertungen daneben (Kids, Gruppen) gibt es erst, wenn alles aufgedeckt ist.
 */
export function schaetzEhrung(s: RennenSicht, a: Aufloesung): Ehrung {
  const regeln = s.rennen.regeln;
  const eigene = eigenePrognosen(regeln);
  const x = ts.aufloesung;
  const fertig = a.stand === 'fertig';
  const gewertete = s.W.zeilen.filter(z => z.platz !== null);
  const werte = (z: Zeile): string => (eigene && z.prognose != null ? x.werte(zeitText(z.prognose), kurz(z.gesamt)) : x.werteGemeinsam(kurz(z.gesamt)));
  const stufen: Stufe[] = [...new Set(gewertete.map(z => z.platz!).filter(p => p <= 3))].sort((p, q) => p - q).map(platz => {
    const gruppe = gewertete.filter(z => z.platz === platz);
    if (!aufgedeckt(a, gruppe[0]!)) return { platz, personen: [], gross: '', einheit: '', hinweis: '', verdeckt: true };
    // geteilter Platz mit −0:04 und +0:04: groß der gemeinsame Betrag als „±0:04“
    const erste = gruppe[0]!.abweichung ?? 0;
    const gross = gruppe.every(z => (z.abweichung ?? 0) === erste) ? abweichungText(erste) : ts.aufloesung.betrag(abweichungText(Math.abs(erste)).slice(1));
    return { platz, personen: gruppe.map(z => ({ name: z.teilnehmer.name, text: werte(z) })), gross, einheit: '', hinweis: gruppe.length > 1 ? tx.ehrung.geteilt : '' };
  });
  const podest = new Set(stufen.map(st => st.platz));
  // weitere Plätze: die nächsten hinter dem Podest; während der Auflösung die zuletzt aufgedeckten. Dahinter, wer ohne Prognose im Ziel ist.
  const dahinter = gewertete.filter(z => !podest.has(z.platz!) && aufgedeckt(a, z));
  const ohne = s.W.zeilen.filter(z => z.platz === null && z.imZiel);
  const weitere: Platzierte[] = [
    // (während des Aufdeckens alle – die Karte „Schon aufgedeckt“ rollt)
    ...dahinter.slice(0, fertig ? 4 : undefined).map(z => ({ platz: z.platz, name: z.teilnehmer.name, text: abweichungText(z.abweichung ?? 0) })),
    ...ohne.slice(0, fertig ? 2 : undefined).map(z => ({ platz: null, name: z.teilnehmer.name, text: x.ohnePrognose }))
  ];
  const strecke = laengeText(regeln.rundenKm);
  const erster = gewertete.find(z => z.platz === 1);
  const offen = [...new Set(gewertete.filter(z => aufgedeckt(a, z)).map(z => z.platz!))];
  const schnell = fertig ? schnellsteZeit(s) : null;
  return {
    kopf: x.kopf,
    titel: !fertig ? x.frage : erster ? tx.ehrung.gewinnt(gewertete.filter(z => z.platz === 1).map(z => z.teilnehmer.name)) : tx.ehrung.keine,
    zeile: !fertig ? x.stand(strecke, offen, a.naechster !== null && a.naechster <= 3 && offen.every(p => p > 3))
      : erster ? [strecke, x.beste(Math.abs(erster.abweichung ?? 0), !eigene)].filter(Boolean).join(' · ') : tx.ende.keinSiegText,
    stufen, weitere,
    schnellste: schnell ? { namen: schnell.namen, zeit: kurz(schnell.sek) } : null
  };
}

/* ---------- Läufer-Details ---------- */

/**
 * Stoppuhr (design/paket3/freie-zeitmessung, Vorlagen „person“): alle Zeiten der Person mit Durchgang und Nummer
 * („D1 · Runde 1“), die Bestzeit markiert, darunter Anzahl, Beste und Durchschnitt. Kein Platz, keine Wertung.
 */
function stoppuhrDetail(s: RennenSicht, z: Zeile): Detail {
  const kurz = kurzFuer(s);
  const regeln = s.rennen.regeln;
  const e = regeln.einheit ?? 'runden', km = regeln.rundenKm, su = t.stoppuhr;
  const mehrere = (s.st.durchgaenge?.length ?? 0) > 1;
  const zaehler = new Map<number, number>();
  let bestzeit = false;
  const runden: DetailRunde[] = [];
  z.abschnitte.forEach((a, i) => {
    if (!a || a.sek === undefined) return;
    const dg = a.durchgang ?? 0;
    const n = (zaehler.get(dg) ?? 0) + 1;
    zaehler.set(dg, n);
    // bei gleicher Zeit trägt die frühere die Marke
    const beste = !bestzeit && z.abschnitte.length > 1 && a.sek === z.beste;
    if (beste) bestzeit = true;
    runden.push({
      runde: i + 1, titel: su.person.zeile(e, mehrere ? dg + 1 : null, n), kurz: su.person.nummer(e, n), zeit: kurz(a.sek), pace: km > 0 ? fmtPace(a.sek, km) : '',
      hinweis: beste ? su.person.bestzeit : '', art: beste ? 'bestzeit' : 'neutral', sek: a.sek
    });
  });
  const letzte = runden.length ? { runde: runden[runden.length - 1]!.runde - 1, sek: runden[runden.length - 1]!.sek! } : null;
  const zeit = (sekunden: number | null) => (sekunden === null ? su.uebersicht.keine : kurz(sekunden));
  const sp = su.uebersicht.spalten;
  return {
    // einzeln gestartet: Läuft gerade ein Versuch, steht sein Start dabei
    teilnehmer: z.teilnehmer, stand: su.person.stand(e, runden.length, km > 0 && runden.length ? laengeText(runden.length * km) : '') + (z.start != null && s.st.phase === 'laeuft' ? ' · ' + su.person.unterwegs(uhrzeit(z.start)) : ''), runden, letzte, eineStrecke: false,
    werte: [{ titel: su.mehrere(e), wert: String(runden.length) }, { titel: sp.beste, wert: zeit(z.beste ?? null) }, { titel: sp.schnitt, kurz: sp.schnittKurz, wert: zeit(schnittSek(z.gesamt ?? 0, runden.length, aufloesungVon(regeln))) }]
  };
}

export interface DetailRunde { runde: number; zeit: string; pace: string; hinweis: string; art: 'gruen' | 'rot' | 'neutral' | 'bestzeit'; /** Rundenzeit in Sekunden; fehlt, wenn es (noch) keine Zeit gibt */ sek?: number; /** Stoppuhr: „D2 · Runde 1“ statt „Runde 4“ */ titel?: string; /** Stoppuhr: „Runde 1“ – die Nummer im eigenen Durchgang */ kurz?: string }
export interface Detail {
  teilnehmer: Teilnehmer;
  /** z. B. „Platz 2 (geteilt) · im Ziel“ */
  stand: string;
  runden: DetailRunde[];
  werte: { titel: string; wert: string; /** Smartphone: kürzerer Titel („Schnitt“) */ kurz?: string }[];
  /** letzte erfasste Runde (0 = erste), deren Zeit sich hier korrigieren lässt */
  letzte: { runde: number; sek: number } | null;
  /** Classic Race über eine Strecke: Es gibt keine Runden zu zeigen – nur Zeit, Pace und Strecke. */
  eineStrecke: boolean;
}

export function detail(s: RennenSicht, id: string, /** Schätzlauf: Ist „Zeiten zeigen“ eingeschaltet? */ zeigen = false): Detail | null {
  const kurz = kurzFuer(s);
  const z = s.W.zeilen.find(x => x.teilnehmer.id === id);
  if (!z) return null;
  const regeln = s.rennen.regeln;
  if (regeln.format === 'stoppuhr') return stoppuhrDetail(s, z);
  const paceUp = regeln.format === 'pace-up';
  const ausscheiden = mitAusscheiden(regeln.format);
  const km = regeln.rundenKm;
  const d = tx.detail;
  const beendet = s.st.phase === 'beendet';
  // Schätzlauf: Bis zur Auflösung gibt es keinen Platz zu zeigen, und ohne „Zeiten zeigen“ auch keine Zeit.
  const schaetz = regeln.format === 'schaetzlauf';
  const aufgeloest = !schaetz || aufloesung(s).stand === 'fertig';
  const zeile = aufgeloest ? tabelle(s).zeilen.find(x => x.id === id) : undefined;
  const vorlaeufig = !!zeile?.platz.startsWith('~');
  const platzZahl = zeile && zeile.rang !== 'ohne' ? Number(zeile.platz.replace('~', '')) : null;
  const geteilt = platzZahl !== null && tabelle(s).zeilen.filter(x => x.platz === zeile!.platz).length > 1;
  const zustand = z.status === 'nicht-angetreten' ? d.stand.nichtAngetreten
    : z.aus ? (z.aus.grund === 'aufgabe' ? d.stand.aufgegeben : t.rennen.paceRace.kachel.raus(z.aus.runde + 1))
    : z.status === 'raus' ? (paceUp ? d.stand.fertig : d.stand.aufgegeben)
    : z.status === 'ausser-wertung' ? d.stand.ausserWertung
    : beendet ? d.stand.beendet : z.imZiel ? d.stand.imZiel : s.st.phase === 'bereit' ? '' : paceUp || ausscheiden ? d.stand.imRennen : wartetText(s, id) ?? d.stand.unterwegs;
  // Spendenlauf: Es gibt keine Plätze, also auch kein „ohne Platz“
  const stand = [platzZahl !== null ? d.platz(platzZahl, geteilt, vorlaeufig) : s.st.phase === 'bereit' || !aufgeloest || regeln.format === 'spendenlauf' ? '' : d.ohnePlatz, zustand].filter(Boolean).join(' · ');

  const runden: DetailRunde[] = [];
  z.abschnitte.forEach((a, i) => {
    if (!a) return;
    if (ausscheiden) {
      // Pace Race: je Runde das Limit und der Abstand dazu – „Limit 6:00 · −1:13 ✓“
      const limit = limitVon(s, i);
      const note = (text: string) => tx.paceRace.note(fmtLimit(limit), text);
      if (a.sek === undefined) {
        if (a.zustand === 'wartet') runden.push({ runde: i + 1, zeit: '–', pace: '', hinweis: note(d.note.laeuft), art: 'neutral' });
        else runden.push({ runde: i + 1, zeit: '–', pace: '', hinweis: a.zustand === 'gestoppt' ? tx.zelle.aufgegeben : tx.paceRace.nichtImZiel, art: 'rot' });
        return;
      }
      const abstand = abstandZumLimit(a.sek, limit);
      runden.push({ runde: i + 1, zeit: kurz(a.sek), pace: km > 0 ? fmtPace(a.sek, km) : '', hinweis: note(a.imLimit ? tx.paceRace.imLimit(abstand) : tx.paceRace.raus(abstand)), art: a.imLimit ? 'gruen' : 'rot', sek: a.sek });
      return;
    }
    if (a.sek === undefined) {
      if (a.zustand === 'pause') runden.push({ runde: i + 1, zeit: '–', pace: '', hinweis: d.note.ausgesetzt, art: 'neutral' });
      else if (a.zustand === 'wartet') runden.push({ runde: i + 1, zeit: '–', pace: '', hinweis: d.note.laeuft, art: 'neutral' });
      return;
    }
    let hinweis = '', art: DetailRunde['art'] = 'neutral';
    if (paceUp) {
      if (a.zustand === 'vorlaeufig') hinweis = d.note.vorlaeufig;
      else if (a.vergleich === 'schneller') { hinweis = d.note.schneller; art = 'gruen'; }
      else if (a.vergleich === 'nicht-schneller') { hinweis = a.strafe ? d.note.strafe(kurz(a.strafe)) : d.note.nichtSchneller; art = 'rot'; }
      else hinweis = d.note.erste;
      if (a.ausserWertung) hinweis += ' · ' + d.note.ausserWertung;
    } else if (rundenSoll(regeln) !== 1 && a.kumuliert !== undefined) hinweis = d.note.zwischenzeit(kurz(a.kumuliert));
    runden.push({ runde: i + 1, zeit: kurz(a.sek), pace: km > 0 ? fmtPace(a.sek, km) : '', hinweis, art, sek: a.sek });
  });

  const erfasst = z.abschnitte.map((a, i) => ({ a, i })).filter(x => x.a?.sek !== undefined);
  const letzte = erfasst.length ? { runde: erfasst[erfasst.length - 1]!.i, sek: erfasst[erfasst.length - 1]!.a!.sek! } : null;
  // Classic Race über eine Strecke: Zeit, Pace und Strecke – keine „Schnellste Runde“ (Teilpaket 2.17 Nr. 9)
  const eineStrecke = mitDurchfahrten(regeln.format) && rundenSoll(regeln) === 1;
  const imZiel = z.gesamt !== null && z.runden > 0;
  // Pace Race: keine Gesamtzeit – Runden, schnellste Runde und in welcher Runde jemand ausgeschieden ist
  if (schaetz) {
    const sichtbar = aufgeloest || zeigen;
    const eigene = eigenePrognosen(regeln);
    const c = ts.control.spalten;
    const werteSchaetz = !sichtbar ? [] : [
      { titel: eigene ? c.prognose : c.zielzeit, wert: z.prognose != null ? zeitText(z.prognose) : tx.zelle.keine },
      { titel: c.gelaufen, wert: imZiel ? kurz(z.gesamt) : tx.zelle.keine },
      ...(aufgeloest ? [{ titel: c.abweichung, wert: z.abweichung != null && z.platz !== null ? abweichungText(z.abweichung) : z.status === 'ausser-wertung' ? tx.zelle.ausserWertung : tx.zelle.keine }] : []),
      ...(km > 0 && aufgeloest ? [{ titel: d.werte.pace, wert: imZiel && z.gesamt! > 0 ? d.proKm(fmtPace(z.gesamt!, km)) : tx.zelle.keine }] : [])
    ];
    return { teilnehmer: z.teilnehmer, stand, runden: sichtbar ? runden : [], werte: werteSchaetz, letzte: sichtbar ? letzte : null, eineStrecke };
  }
  const werte = eineStrecke ? [
    { titel: d.werte.zeit, wert: imZiel ? kurz(z.gesamt) : tx.zelle.keine },
    ...(km > 0 ? [{ titel: d.werte.pace, wert: imZiel && z.gesamt! > 0 ? d.proKm(fmtPace(z.gesamt!, km)) : tx.zelle.keine }, { titel: d.werte.strecke, wert: laengeText(km) }] : [])
  ] : ausscheiden ? [
    { titel: d.werte.runden, wert: String(z.runden) },
    { titel: d.werte.schnellste, wert: z.beste != null ? kurz(z.beste) : tx.zelle.keine },
    { titel: tx.paceRace.ausgeschieden, wert: z.aus ? tx.paceRace.inRunde(z.aus.runde + 1) : tx.zelle.keine }
  ] : [
    { titel: d.werte.runden, wert: String(z.runden) },
    { titel: d.werte.gesamt, wert: z.gesamt !== null && z.runden ? kurz(z.gesamt) : tx.zelle.keine },
    paceUp ? { titel: d.werte.strafen, wert: z.strafen ? '+' + kurz(z.strafen) : tx.zelle.keine }
      : wertungsart(regeln) === 'zeit' && km > 0 ? { titel: d.werte.distanz, wert: z.runden ? laengeText(z.runden * km) : tx.zelle.keine }
      : { titel: d.werte.schnellste, wert: z.beste != null ? kurz(z.beste) : tx.zelle.keine }
  ];
  return { teilnehmer: z.teilnehmer, stand, runden, werte, letzte, eineStrecke };
}

/* ---------- Ziel-Leiste ---------- */

/**
 * Wer im Classic Race oder in der laufenden Runde eines Pace Race noch erfasst werden kann – in fester
 * Reihenfolge nach Startnummer, damit kein Knopf springt.
 */
export function zielLeiste(s: RennenSicht): Teilnehmer[] {
  const format = s.rennen.regeln.format;
  if ((!mitDurchfahrten(format) && !mitAusscheiden(format)) || s.st.phase !== 'laeuft') return [];
  const imZiel = new Set(s.st.imZiel ?? []);
  const aktive = new Set(s.st.aktive ?? []);
  // Wellen- und Einzelstart: Wer noch nicht gestartet ist, steht nicht in der Ziel-Leiste
  return s.rennen.teilnehmer.filter(p => aktive.has(p.id) && !imZiel.has(p.id) && !s.z.dns[p.id] && !wartet(s, p.id));
}

/* ---------- Ergebnisbild ---------- */

export interface BildDaten {
  event: string; unter: string; format: string; stand: string;
  zeilen: { platz: string; name: string; text: string; /** Schätzlauf: Prognose und gelaufene Zeit; `text` ist die Abweichung */ geschaetzt?: string; gelaufen?: string }[];
  /** bei mehreren Bildern: welches von wie vielen (1 = erstes) */
  seite: number; seiten: number;
  /**
   * Schätzlauf: eigener Aufbau als Tabelle mit Geschätzt, Gelaufen und Abweichung (design/AENDERUNGEN.md, „Ergebnisbild“).
   * `mitPrognose` fehlt bei „Gleiche Zielzeit für alle“ – dann entfällt die Spalte „Geschätzt“.
   */
  schaetzlauf?: { kopf: string; datumOrt: string; mitPrognose: boolean; schnellste: { namen: string; zeit: string } | null };
}

/** Zeilen auf dem ersten Bild und auf jedem weiteren. */
export const BILD_ZEILEN = { erstes: 10, weitere: 15 };

/**
 * Inhalt der Ergebnisbilder („Ergebnis teilen“): Event, Format und alle Teilnehmer mit Platz und Leistung.
 * Bis zehn Personen ein Bild; sonst das erste mit den ersten Plätzen und weitere Bilder für die übrigen.
 */
export function bildSeiten(s: RennenSicht, datumOrt: string, /** Name der gezeigten Wertung, wenn es nicht die Gesamtwertung ist */ wertung = ''): BildDaten[] {
  const kurz = kurzFuer(s);
  const regeln = s.rennen.regeln;
  const zustand = (z: Zeile): string => z.status === 'nicht-angetreten' ? tx.zelle.nichtAngetreten : z.status === 'ausser-wertung' ? tx.zelle.ausserWertung
    : z.status === 'raus' ? (regeln.format === 'pace-up' ? tx.zelle.fertig : tx.zelle.aufgegeben) : '';
  const schaetz = regeln.format === 'schaetzlauf';
  const eigene = eigenePrognosen(regeln);
  const alle: BildDaten['zeilen'] = s.W.zeilen.map(z => ({
    platz: z.platz === null ? tx.zelle.keine : String(z.platz), name: z.teilnehmer.name,
    text: z.platz !== null ? leistung(s, z) : schaetz && z.imZiel ? ts.aufloesung.ohnePrognose : zustand(z),
    ...(schaetz && z.imZiel ? { geschaetzt: z.prognose != null ? zeitText(z.prognose) : tx.zelle.keine, gelaufen: kurz(z.gesamt) } : {})
  }));
  const schnell = schaetz ? schnellsteZeit(s) : null;
  const zielzeit = zielzeitFuerAlle(s);
  const teile = [alle.slice(0, BILD_ZEILEN.erstes)];
  for (let i = BILD_ZEILEN.erstes; i < alle.length; i += BILD_ZEILEN.weitere) teile.push(alle.slice(i, i + BILD_ZEILEN.weitere));
  const kopf = {
    event: s.daten.event.name, unter: datumOrt, format: mitDurchfahrten(regeln.format) ? tabelle(s).info : formatZeile(s),
    stand: [mitDurchfahrten(regeln.format) ? tx.info.endstand : tx.info.endstandRunden(s.W.abgeschlossen), wertung, startartVon(regeln) !== 'gemeinsam' && regeln.format !== 'spendenlauf' ? t.startarten.ergebnis.netto : ''].filter(Boolean).join(' · ')
  };
  const schaetzlauf: BildDaten['schaetzlauf'] = schaetz ? {
    kopf: [t.formate.schaetzlauf.name, [streckeText(regeln), ts.bild.ohneUhr].filter(Boolean).join(' '), zielzeit !== null ? ts.control.zielzeit(zeitText(zielzeit)) : '', wertung].filter(Boolean).join(' · '),
    datumOrt, mitPrognose: eigene, schnellste: schnell ? { namen: schnell.namen.join(', '), zeit: kurz(schnell.sek) } : null
  } : undefined;
  return teile.map((zeilen, i) => ({ ...kopf, zeilen, seite: i + 1, seiten: teile.length, ...(schaetzlauf ? { schaetzlauf } : {}) }));
}
