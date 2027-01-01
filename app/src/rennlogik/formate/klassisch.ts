/*
  Classic Race (in App 2.1: „Normales Rennen“)
  --------------------------------------------------
  Ein gemeinsamer Start, alle Runden am Stück. Jede Zieldurchfahrt zählt eine Runde.
  Wellenstart und Einzelstart (startarten.ts): Jede Person hat ihre eigene Startzeit; die Durchfahrten zählen ab ihr.
  Aus 2.1 übernommen. Abweichung (docs/05, Entscheidung 13): Auch nachgetragene Durchfahrten stehen
  in der Reihenfolge der Durchfahrten.

  Drei Wertungsarten (docs/05, Entscheidungen vom 01.12.2026):
    Strecke          eine Distanz, einmal im Ziel erfassen (Rundenzahl 1)
    feste Rundenzahl wie in 2.1
    feste Zeit       die meisten Runden gewinnen; bei gleicher Rundenzahl liegt vorn, wer die letzte gültige
                     Runde früher abgeschlossen hat. Eine Runde zählt nur, wenn sie vor Ablauf der Laufzeit
                     erfasst wird. Spätere Erfassungen zählen nicht, stehen aber im Erfassungsverlauf.
*/
import { finde, laufzeitMs, nachStartnummer, rundenSoll } from '../gemeinsam';
import { eroeffneEinzelstart, startartenLeeren, startartVon, startePerson, starteWelle, startStand, startVon, startZurueckFuer, welleIn } from '../startarten';
import { aufloesungVon, glatt, inAufloesung, sek } from '../zeit';
import { fehler } from '../typen';
import type { Abschnitt, Format, Kontext, Status, Wertung, Zeile, Zustand } from '../typen';

const durchfahrten = (z: Zustand, id: string): number[] => z.durchfahrten[id] ?? [];

function status(z: Zustand, k: Kontext): Status {
  if (z.start === null) return { phase: 'bereit', naechste: 0 };
  const L = rundenSoll(k.regeln);
  const D = laufzeitMs(k.regeln);
  const aktive = k.teilnehmer.map(p => p.id).filter(id => z.raus[id] === undefined);
  const imZiel = aktive.filter(id => durchfahrten(z, id).length >= L);
  const vollstaendig = imZiel.length === aktive.length;
  const basis: Status = { phase: z.beendet || vollstaendig ? 'beendet' : 'laeuft', runde: 0, aktive, imZiel, vollstaendig };
  if (startartVon(k.regeln) !== 'gemeinsam') return { ...basis, ...startStand(z, k) };
  return { ...basis, ...(D !== null ? { endeUm: z.start + D } : {}) };
}

function zurueck(z: Zustand, id: string) {
  const sp = z.durchfahrten[id];
  if (!sp || !sp.length) return fehler('nichts-zurueckzunehmen');
  sp.pop();
  const i = z.folge.lastIndexOf(id);
  if (i >= 0) z.folge.splice(i, 1);
  return { ok: true as const, teilnehmer: id };
}

function wertung(z: Zustand, k: Kontext): Wertung {
  const L = rundenSoll(k.regeln);
  const art = startartVon(k.regeln);
  const a = aufloesungVon(k.regeln);
  const zeilen: Zeile[] = k.teilnehmer.map(p => {
    const sp = durchfahrten(z, p.id);
    const abschnitte: Abschnitt[] = [];
    let vorher = 0;
    for (let i = 0; i < sp.length && i < L; i++) {
      const kum = sek(sp[i]!, a), s = glatt(kum - vorher); // Rundenzeit = Differenz der abgerundeten Zwischenzeiten
      abschnitte.push({ zustand: 'final', sek: s, kumuliert: kum });
      vorher = kum;
    }
    const runden = abschnitte.length;
    const aufgegeben = z.raus[p.id] !== undefined;
    const zeiten = abschnitte.map(a => a.sek!);
    return {
      teilnehmer: p, abschnitte, runden, gesamt: runden ? abschnitte[runden - 1]!.kumuliert! : 0, imZiel: runden >= L,
      status: aufgegeben ? 'raus' : 'gewertet', platz: null, rueckstand: 0, strafen: 0,
      beste: zeiten.length ? Math.min(...zeiten) : null,
      ...(art === 'wellen' ? { welle: welleIn(z, p) } : {}), ...(art !== 'gemeinsam' ? { start: startVon(z, k, p.id) } : {})
    };
  });
  // Position im Rennen: mehr Runden vorne, bei gleich vielen zählt, wer die Runde früher beendet hat
  const raus = (r: Zeile) => (r.status === 'raus' ? 1 : 0);
  const besser = (a: Zeile, b: Zeile) => a.runden > b.runden || (a.runden === b.runden && a.gesamt! < b.gesamt!);
  zeilen.sort((a, b) => (raus(a) - raus(b)) || (b.runden - a.runden) || (a.gesamt! - b.gesamt!) || nachStartnummer(a.teilnehmer, b.teilnehmer));
  const gewertete = zeilen.filter(r => r.status === 'gewertet' && r.runden > 0);
  for (const r of gewertete) r.platz = 1 + gewertete.filter(o => besser(o, r)).length;
  const erste = gewertete.find(r => r.imZiel);
  for (const r of gewertete) if (erste && r.imZiel) r.rueckstand = glatt(r.gesamt! - erste.gesamt!);
  return { zeilen, abgeschlossen: Math.max(0, ...zeilen.map(r => r.runden)) };
}

export const klassisch: Format = {
  status,
  wertung,

  starten(z, k, zeit, _limit, ziel) {
    const st = status(z, k);
    if (st.phase === 'beendet') return fehler('beendet');
    const art = startartVon(k.regeln);
    // Wellenstart: Jeder Start startet eine Welle. Einzelstart: Ein Start mit Person startet diese Person.
    if (art === 'wellen') return starteWelle(z, k, zeit, ziel?.welle);
    if (art === 'einzeln' && ziel?.teilnehmer !== undefined) return startePerson(z, k, zeit, ziel.teilnehmer);
    if (st.phase === 'laeuft') return fehler('laeuft-bereits');
    if (!k.teilnehmer.length) return fehler('keine-teilnehmer');
    if (k.teilnehmer.every(p => z.raus[p.id] !== undefined)) return fehler('keine-aktiven');
    z.start = zeit;
    z.durchfahrten = {};
    z.folge = [];
    if (art === 'einzeln') eroeffneEinzelstart(z, zeit);
    return { ok: true, runde: 0 };
  },

  startZurueck(z, k, ziel) {
    if (z.start === null) return fehler('nicht-gestartet');
    if (ziel?.welle !== undefined || ziel?.teilnehmer !== undefined) return startZurueckFuer(z, k, ziel);
    if (z.folge.length) return fehler('schon-erfassungen');
    z.start = null;
    startartenLeeren(z);
    return { ok: true };
  },

  zaehlen(z, k, id, zeit, nachtraeglich) {
    if (!finde(k.teilnehmer, id)) return fehler('unbekannt');
    const st = status(z, k);
    if (st.phase === 'bereit') return fehler('nicht-gestartet');
    // Wellenstart, Einzelstart: Wer noch auf seinen Start wartet, kann nicht ins Ziel kommen.
    const start = startVon(z, k, id);
    if (start === null) return fehler(st.phase === 'beendet' && !nachtraeglich ? 'beendet' : 'wartet');
    const ms = zeit - start;
    // Einzelstart mit Countdown: Vor dem eigenen Startsignal kann niemand ins Ziel kommen.
    if (ms < 0 && !nachtraeglich && startartVon(k.regeln) === 'einzeln') return fehler('wartet');
    // Feste Zeit: Eine Runde zählt nur, wenn sie vor Ablauf der Laufzeit erfasst wird.
    const D = laufzeitMs(k.regeln);
    if (D !== null && ms > D) return fehler('zeit-abgelaufen');
    // Nach dem Rennende zählt nichts mehr – außer einer Erfassung, die nachträglich bestätigt oder richtiggestellt wird.
    if (st.phase === 'beendet' && !nachtraeglich) return fehler('beendet');
    if (z.raus[id] !== undefined) return fehler('aufgegeben');
    const L = rundenSoll(k.regeln);
    const a = aufloesungVon(k.regeln);
    const sp = (z.durchfahrten[id] ??= []);
    if (sp.length >= L) return fehler('im-ziel');
    const vorher = sp.length ? sp[sp.length - 1]! : 0;
    if (ms <= vorher) {
      // Eine nachträglich bestätigte Erfassung kann vor bereits gezählten Durchfahrten liegen: an der richtigen Stelle einsortieren
      if (!nachtraeglich || ms <= 0 || sp.includes(ms)) return fehler('ungueltige-zeit');
      sp.push(ms);
      sp.sort((a, b) => a - b);
      z.folge.push(id);
      const i = sp.indexOf(ms);
      return { ok: true, runde: i, sek: glatt(sek(ms, a) - (i ? sek(sp[i - 1]!, a) : 0)), gesamt: sek(ms, a), imZiel: sp.length >= L };
    }
    sp.push(ms);
    z.folge.push(id);
    return { ok: true, runde: sp.length - 1, sek: glatt(sek(ms, a) - sek(vorher, a)), gesamt: sek(ms, a), imZiel: sp.length >= L };
  },

  letzteZurueck(z) {
    if (!z.folge.length) return fehler('nichts-zurueckzunehmen');
    return zurueck(z, z.folge[z.folge.length - 1]!);
  },

  zurueck: (z, _k, id) => zurueck(z, id),

  // Korrektur: Rundenzeit i ändern (spätere Durchfahrten verschieben sich mit) oder eine fehlende Runde am Ende nachtragen
  zeitSetzen(z, k, id, i, s) {
    if (z.start === null) return fehler('nicht-gestartet');
    if (!finde(k.teilnehmer, id)) return fehler('unbekannt');
    if (startVon(z, k, id) === null) return fehler('wartet');
    const sp = (z.durchfahrten[id] ??= []);
    if (s == null) {
      // Jede erfasste Durchfahrt lässt sich löschen, nicht nur die letzte (design/AENDERUNGEN.md, „Rückmeldungen nach
      // Prüfpunkt B“; App 2.1 erlaubte nur die letzte). Die Runde davor und die danach werden dadurch zu einer Runde.
      if (!sp.length) return fehler('nichts-zurueckzunehmen');
      if (i < 0 || i >= sp.length) return fehler('nicht-in-runde');
      if (i === sp.length - 1) { const r = zurueck(z, id); return r.ok ? { ok: true } : r; }
      sp.splice(i, 1);
      // in der Reihenfolge der Zieleinläufe den passenden Eintrag dieser Person entfernen (ihren i-ten)
      let n = -1;
      const stelle = z.folge.findIndex(x => x === id && ++n === i);
      if (stelle >= 0) z.folge.splice(stelle, 1);
      return { ok: true };
    }
    // Die gesetzte Rundenzeit zählt in der Auflösung des Events: in Sekunden-Events ganze Sekunden, sonst Zehntel.
    const a = aufloesungVon(k.regeln);
    s = inAufloesung(s, a);
    if (!(s > 0)) return fehler('ungueltige-zeit');
    if (i > sp.length || i >= rundenSoll(k.regeln)) return fehler('reihenfolge');
    const vorherMs = i ? sp[i - 1]! : 0;
    const D = laufzeitMs(k.regeln);
    if (i === sp.length) {
      const neu = Math.round((sek(vorherMs, a) + s) * 1000);
      if (D !== null && neu > D) return fehler('zeit-abgelaufen');
      sp.push(neu);
      z.folge.push(id);
      return { ok: true };
    }
    const delta = Math.round((s - (sek(sp[i]!, a) - sek(vorherMs, a))) * 1000);
    if (D !== null && sp[sp.length - 1]! + delta > D) return fehler('zeit-abgelaufen');
    for (let n = i; n < sp.length; n++) sp[n]! += delta;
    return { ok: true };
  },

  raus(z, k, id, an) {
    if (!finde(k.teilnehmer, id)) return fehler('unbekannt');
    const st = status(z, k);
    if (an) {
      if (z.raus[id] !== undefined) return fehler('schon-raus');
      const gelaufen = durchfahrten(z, id).length;
      // Nach dem Ende ändert sich nichts mehr – außer für jemanden ohne jede Erfassung nach dem Beenden von Hand:
      // Der Status lässt sich im Korrekturmodus noch richtigstellen (Teilpaket 2.17 Nr. 14).
      if (st.phase === 'beendet' && !(z.beendet && gelaufen === 0)) return fehler('beendet');
      if (z.start !== null && gelaufen >= rundenSoll(k.regeln)) return fehler('im-ziel');
      z.raus[id] = gelaufen;
      return { ok: true, runde: gelaufen };
    }
    const r = z.raus[id];
    if (r === undefined) return fehler('nicht-raus');
    if (z.beendet && durchfahrten(z, id).length > 0) return fehler('zu-spaet');
    delete z.raus[id];
    return { ok: true, runde: r, versehen: true };
  },

  kannRausZurueck: (z, _k, id) => z.raus[id] !== undefined && (!z.beendet || durchfahrten(z, id).length === 0),

  zielschluss: () => fehler('falsches-format'),

  beenden(z, k) {
    const st = status(z, k);
    if (st.phase === 'bereit') return fehler('nicht-gestartet');
    if (st.phase === 'beendet') return fehler('beendet');
    z.beendet = true;
    return { ok: true };
  },

  bezug(z, k, id) {
    if (status(z, k).phase !== 'laeuft') return null;
    const start = startVon(z, k, id);
    if (start === null) return null;
    const sp = durchfahrten(z, id);
    return start + (sp.length ? sp[sp.length - 1]! : 0);
  }
};
