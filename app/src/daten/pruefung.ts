/*
  Prüfung gespeicherter Daten
  ---------------------------
  Eine Sicherung oder ein gespeichertes Event wird vollständig geprüft, bevor die App damit arbeitet
  (docs/05, Entscheidungen 11 und 12): Aufbau, Wertebereiche und ob Teilnehmer, Lauf und Protokoll
  zusammenpassen. Widersprüchliche Daten werden mit einer Liste von Befunden abgelehnt, nie stillschweigend
  „repariert“.
*/
import { FORMATE, SPONSOR_CENT_MAX, SPONSOR_NAME_MAX, SPENDENZIEL_EURO_MAX, WELLEN_MAX, startartVon, zustand } from '../rennlogik';
import type { Regeln } from '../rennlogik';
import { DATEN_VERSION, nameOderNummer, spendenlinkFehler } from './typen';
import type { EventDaten, Sicherung } from './typen';

export type Befund =
  | 'kein-objekt' | 'keine-sicherung' | 'version-zu-neu' | 'version-unbekannt'
  | 'event' | 'lauf' | 'regeln' | 'personen' | 'teilnahmen' | 'protokoll'
  | 'doppelte-kennung' | 'verweis' | 'nicht-berechenbar';

const istObjekt = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const istText = (v: unknown): v is string => typeof v === 'string';
const istKennung = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const istZahl = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const istZeit = (v: unknown): v is number => istZahl(v) && v >= 0;
/** Ja/Nein-Angabe, die fehlen darf. */
const istOptional = (v: unknown): boolean => v === undefined || typeof v === 'boolean';

function regelnGueltig(r: unknown): r is Regeln {
  if (!istObjekt(r)) return false;
  return istText(r.format) && r.format in FORMATE
    && Number.isInteger(r.runden) && (r.runden as number) >= 1 && (r.runden as number) <= 999
    && istZahl(r.rundenKm) && r.rundenKm >= 0 && r.rundenKm < 1000
    && istZahl(r.limitSek) && r.limitSek >= 0 && istZahl(r.limitSchritt) && r.limitSchritt >= 0
    && typeof r.autoStart === 'boolean' && typeof r.scansperre === 'boolean' && typeof r.nachfrage === 'boolean' && typeof r.laufrichtung === 'boolean'
    && (r.wertungsart === undefined || r.wertungsart === 'strecke' || r.wertungsart === 'runden' || r.wertungsart === 'zeit')
    && (r.dauerSek === undefined || (istZahl(r.dauerSek) && r.dauerSek >= 0 && r.dauerSek <= 7 * 86400))
    && (r.gleichstand === undefined || r.gleichstand === 'ueberspringen' || r.gleichstand === 'fortlaufend')
    && (r.zeitaufloesung === undefined || r.zeitaufloesung === 'auto' || r.zeitaufloesung === 'sekunden' || r.zeitaufloesung === 'zehntel')
    && (r.schaetzung === undefined || r.schaetzung === 'eigene' || r.schaetzung === 'gemeinsam')
    && (r.zielzeitSek === undefined || (Number.isInteger(r.zielzeitSek) && (r.zielzeitSek as number) > 0 && (r.zielzeitSek as number) < 86400))
    && (r.spendenzielCent === undefined || (Number.isInteger(r.spendenzielCent) && (r.spendenzielCent as number) >= 0 && (r.spendenzielCent as number) <= SPENDENZIEL_EURO_MAX * 100))
    && (r.startart === undefined || r.startart === 'gemeinsam' || r.startart === 'wellen' || r.startart === 'einzeln')
    && istOptional(r.startAuto)
    && (r.startAbstandSek === undefined || (Number.isInteger(r.startAbstandSek) && (r.startAbstandSek as number) >= 1 && (r.startAbstandSek as number) <= 3600));
}

/** Wellenstart: eine Wellennummer von 1 bis WELLEN_MAX. */
export const istWelle = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= WELLEN_MAX;

/** Spendenlauf: ein Betrag in ganzen Cent, von 0,01 € bis 9.999,99 €. */
const istBetrag = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0 && (v as number) <= SPONSOR_CENT_MAX;
const SPONSOR_FELDER = new Set(['id', 'name', 'art', 'cent', 'hoechstCent']);
/** Spendenlauf: die Sponsoren einer Person. Fehlt bei Personen ohne Sponsor. */
function sponsorenGueltig(v: unknown): boolean {
  if (v === undefined) return true;
  // Ein Sponsor hat genau diese Felder – keine Kontaktdaten, auch nicht über eine geladene Sicherung (Datenschutz, CLAUDE.md)
  if (!Array.isArray(v) || !v.every(s => istObjekt(s) && Object.keys(s).every(k => SPONSOR_FELDER.has(k)) && istKennung(s.id) && istText(s.name) && (s.name as string).length <= SPONSOR_NAME_MAX
    && (s.art === 'runde' || s.art === 'fest') && istBetrag(s.cent) && (s.hoechstCent === undefined || istBetrag(s.hoechstCent)))) return false;
  return new Set(v.map(s => (s as { id: string }).id)).size === v.length;
}

/** Schätzlauf: eine Prognose in ganzen Sekunden, unter 24 Stunden. */
export const istPrognose = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0 && (v as number) < 86400;

const ARTEN = new Set(['start', 'start-zurueck', 'erfassung', 'entscheidung', 'letzte-zurueck', 'zurueck', 'zeit', 'raus', 'zielschluss', 'start-halt', 'ende', 'nicht-angetreten', 'nachmeldung', 'erfassung-zeit', 'zielzeit', 'umbuchen', 'prognose', 'startzeit', 'ueberspringen', 'welle']);
const GESCHLECHTER = new Set(['w', 'm', 'd']);
/** Wertungsgruppen eines Events: Liste aus Kennung und Name, jede Kennung nur einmal. Fehlt bei Events ohne Gruppen. */
function gruppenGueltig(v: unknown): boolean {
  if (v === undefined) return true;
  if (!Array.isArray(v) || !v.every(g => istObjekt(g) && istKennung(g.id) && istText(g.name) && g.name.trim().length > 0)) return false;
  return new Set(v.map(g => (g as { id: string }).id)).size === v.length;
}
const QUELLEN = new Set(['tippen', 'nummer', 'scan', 'rennleitung', 'automatik']);

/** Prüft die Daten eines Events. Leere Liste = alles in Ordnung. */
export function pruefeEventDaten(d: unknown): Befund[] {
  const befunde = new Set<Befund>();
  if (!istObjekt(d)) return ['kein-objekt'];
  const { event, lauf, personen, teilnahmen, protokoll } = d;

  if (!istObjekt(event) || !istKennung(event.id) || !istText(event.name) || !istText(event.datum) || !istText(event.ort)
    || !istZeit(event.erstelltAm) || !istZeit(event.geaendertAm) || !/^(\d{4}-\d{2}-\d{2})?$/.test(event.datum as string)
    || !(event.startzeit === undefined || (istText(event.startzeit) && /^(\d{2}:\d{2})?$/.test(event.startzeit)))
    || !(event.vorbereitung === undefined || (Number.isInteger(event.vorbereitung) && (event.vorbereitung as number) >= 1 && (event.vorbereitung as number) <= 4))
    || !istOptional(event.wertungsgruppen) || !istOptional(event.nummernAnpassen) || !istOptional(event.probe) || !istOptional(event.startnummernGedruckt)
    || !gruppenGueltig(event.gruppen)
    || !(event.spendenlink === undefined || (istText(event.spendenlink) && event.spendenlink.length > 0 && spendenlinkFehler(event.spendenlink) === null))) befunde.add('event');
  if (!istObjekt(lauf) || !istKennung(lauf.id) || !istKennung(lauf.eventId)) befunde.add('lauf');
  else if (!regelnGueltig(lauf.regeln)) befunde.add('regeln');
  else if (!(lauf.optionen === undefined || (istObjekt(lauf.optionen) && Object.values(lauf.optionen).every(v => typeof v === 'boolean')))) befunde.add('lauf');
  else if (!(lauf.aufloesung === undefined || (istObjekt(lauf.aufloesung) && Number.isInteger(lauf.aufloesung.bisPlatz) && (lauf.aufloesung.bisPlatz as number) >= 1))) befunde.add('lauf');
  if (!Array.isArray(personen) || !personen.every(p => istObjekt(p) && istKennung(p.id) && istText(p.vorname) && istText(p.nachname))) befunde.add('personen');
  if (!Array.isArray(teilnahmen) || !teilnahmen.every(t => istObjekt(t) && istKennung(t.id) && istKennung(t.eventId) && istKennung(t.laufId)
    && istKennung(t.personId) && istZahl(t.reihenfolge) && istText(t.startnummer) && istText(t.vorname) && istText(t.nachname) && typeof t.kind === 'boolean' && istOptional(t.nummerFest)
    && (t.geschlecht === undefined || GESCHLECHTER.has(t.geschlecht as string)) && (t.gruppen === undefined || (Array.isArray(t.gruppen) && t.gruppen.every(istKennung)))
    && (t.prognoseSek === undefined || istPrognose(t.prognoseSek)) && sponsorenGueltig(t.sponsoren) && (t.welle === undefined || istWelle(t.welle)))) befunde.add('teilnahmen');
  if (!Array.isArray(protokoll) || !protokoll.every(e => istObjekt(e) && istKennung(e.id) && istKennung(e.laufId) && Number.isInteger(e.nr)
    && istText(e.art) && ARTEN.has(e.art) && istText(e.quelle) && QUELLEN.has(e.quelle) && istZahl(e.zeit))) befunde.add('protokoll');
  if (befunde.size) return [...befunde];

  const D = d as unknown as EventDaten;
  // Jede Kennung nur einmal
  const doppelt = (ids: string[]) => new Set(ids).size !== ids.length;
  if (doppelt(D.personen.map(p => p.id)) || doppelt(D.teilnahmen.map(t => t.id)) || doppelt(D.protokoll.map(e => e.id)) || doppelt(D.protokoll.map(e => String(e.nr)))) befunde.add('doppelte-kennung');
  // Alles gehört zu diesem Event und diesem Lauf
  const personIds = new Set(D.personen.map(p => p.id)), teilnahmeIds = new Set(D.teilnahmen.map(t => t.id)), eintragIds = new Set(D.protokoll.map(e => e.id));
  if (D.lauf.eventId !== D.event.id) befunde.add('verweis');
  if (D.teilnahmen.some(t => t.eventId !== D.event.id || t.laufId !== D.lauf.id || !personIds.has(t.personId))) befunde.add('verweis');
  for (const e of D.protokoll) {
    if (e.laufId !== D.lauf.id) befunde.add('verweis');
    if ('teilnehmer' in e && e.teilnehmer !== undefined && !teilnahmeIds.has(e.teilnehmer)) befunde.add('verweis');
    if ((e.art === 'start' || e.art === 'start-zurueck' || e.art === 'startzeit') && !(e.welle === undefined || istWelle(e.welle))) befunde.add('protokoll');
    if ((e.art === 'start' || e.art === 'start-zurueck' || e.art === 'startzeit') && !(e.teilnehmer === undefined || istKennung(e.teilnehmer))) befunde.add('protokoll');
    if (e.art === 'startzeit' && !istZahl(e.neueZeit)) befunde.add('protokoll');
    if (e.art === 'ueberspringen' && !istKennung(e.teilnehmer)) befunde.add('protokoll');
    if (e.art === 'welle' && !(istKennung(e.teilnehmer) && istWelle(e.welle))) befunde.add('protokoll');
    if (e.art === 'entscheidung' && !eintragIds.has(e.erfassung)) befunde.add('verweis');
    if (e.art === 'zeit' && !(Number.isInteger(e.runde) && e.runde >= 0 && (e.sek === null || (istZahl(e.sek) && e.sek > 0)))) befunde.add('protokoll');
    if ((e.art === 'raus' || e.art === 'nicht-angetreten') && typeof e.an !== 'boolean') befunde.add('protokoll');
    if (e.art === 'erfassung-zeit' && !eintragIds.has(e.erfassung)) befunde.add('verweis');
    if (e.art === 'umbuchen' && (!teilnahmeIds.has(e.von) || !teilnahmeIds.has(e.nach))) befunde.add('verweis');
    if (e.art === 'umbuchen' && !(Number.isInteger(e.runde) && e.runde >= 0)) befunde.add('protokoll');
    if (e.art === 'erfassung-zeit' && !istZahl(e.neueZeit)) befunde.add('protokoll');
    if (e.art === 'prognose' && !(e.sek === null || istPrognose(e.sek))) befunde.add('protokoll');
    if (e.art === 'zielzeit' && !istPrognose(e.sek)) befunde.add('protokoll');
    if (e.art === 'erfassung' && e.zustand !== undefined && !['gueltig', 'offen', 'abgelehnt'].includes(e.zustand)) befunde.add('protokoll');
  }
  if (befunde.size) return [...befunde];

  // Lässt sich der Stand aus dem Protokoll berechnen?
  try { zustand(alsRennen(D)); } catch { befunde.add('nicht-berechenbar'); }
  return [...befunde];
}

/** Prüft eine Sicherungsdatei (bereits als Daten eingelesen). */
export function pruefeSicherung(d: unknown): Befund[] {
  if (!istObjekt(d)) return ['kein-objekt'];
  if (d.art !== 'laps-sicherung') return ['keine-sicherung'];
  if (!Number.isInteger(d.version) || (d.version as number) < 1) return ['version-unbekannt'];
  if ((d.version as number) > DATEN_VERSION) return ['version-zu-neu'];
  return pruefeEventDaten(d);
}

/** Liest den Text einer Sicherungsdatei. */
export function leseSicherung(text: string): { ok: true; sicherung: Sicherung } | { ok: false; befunde: Befund[] } {
  let d: unknown;
  try { d = JSON.parse(text); } catch { return { ok: false, befunde: ['kein-objekt'] }; }
  const befunde = pruefeSicherung(d);
  return befunde.length ? { ok: false, befunde } : { ok: true, sicherung: d as Sicherung };
}

/**
 * Liest eine Sicherungsdatei mit einem Event oder mit allen Events. Jedes Event wird vollständig geprüft;
 * passt eines nicht, wird die ganze Datei abgelehnt und nichts geändert.
 */
export function leseSicherungen(text: string): { ok: true; sicherungen: Sicherung[] } | { ok: false; befunde: Befund[] } {
  let d: unknown;
  try { d = JSON.parse(text); } catch { return { ok: false, befunde: ['kein-objekt'] }; }
  if (!istObjekt(d) || d.art !== 'laps-sicherung-alle') {
    const befunde = pruefeSicherung(d);
    return befunde.length ? { ok: false, befunde } : { ok: true, sicherungen: [d as Sicherung] };
  }
  if (!Number.isInteger(d.version) || (d.version as number) < 1) return { ok: false, befunde: ['version-unbekannt'] };
  if ((d.version as number) > DATEN_VERSION) return { ok: false, befunde: ['version-zu-neu'] };
  if (!Array.isArray(d.events)) return { ok: false, befunde: ['kein-objekt'] };
  for (const event of d.events) { const befunde = pruefeSicherung(event); if (befunde.length) return { ok: false, befunde }; }
  return { ok: true, sicherungen: d.events as Sicherung[] };
}

/** Die Daten eines Events in der Form, die die Rennlogik braucht. */
export function alsRennen(d: EventDaten) {
  const gruppenIds = new Set((d.event.gruppen ?? []).map(g => g.id));
  return {
    regeln: d.lauf.regeln,
    teilnehmer: [...d.teilnahmen].sort((a, b) => a.reihenfolge - b.reihenfolge).map(t => ({
      // Ohne „Wertungsgruppen“ hat die Markierung „Kind“ keine Wirkung – auch nicht auf die Strafen bei Pace Up.
      // Die Markierung bleibt gespeichert (docs/05, Entscheidung vom 02.12.2026).
      // Wurde der Name entfernt, steht überall „Startnummer 07“ (design/AENDERUNGEN.md, „Namen entfernen“).
      id: t.id, name: nameOderNummer(t), startnummer: t.startnummer, kind: !!d.event.wertungsgruppen && t.kind,
      // Geschlecht und Wertungsgruppe wirken wie „Kind“ nur mit dem Schalter; eine gelöschte Gruppe zählt nicht.
      ...(d.event.wertungsgruppen && t.geschlecht ? { geschlecht: t.geschlecht } : {}),
      // Schätzlauf: die eigene Prognose; in anderen Formaten bleibt sie gespeichert, zählt aber nicht
      ...(d.lauf.regeln.format === 'schaetzlauf' && t.prognoseSek ? { prognoseSek: t.prognoseSek } : {}),
      // Spendenlauf: die Sponsoren; in anderen Formaten bleiben sie gespeichert, zählen aber nicht
      ...(d.lauf.regeln.format === 'spendenlauf' && t.sponsoren?.length ? { sponsoren: t.sponsoren } : {}),
      // Wellenstart: die Welle; bei anderen Startarten bleibt sie gespeichert, zählt aber nicht
      ...(startartVon(d.lauf.regeln) === 'wellen' && t.welle ? { welle: t.welle } : {}),
      ...(d.event.wertungsgruppen && t.gruppen?.some(g => gruppenIds.has(g)) ? { gruppen: t.gruppen.filter(g => gruppenIds.has(g)) } : {})
    })),
    protokoll: [...d.protokoll].sort((a, b) => a.nr - b.nr)
  };
}
