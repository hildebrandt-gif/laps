/*
  Pace Up (in App 2.1: „Pace & Pizza“)
  ------------------------------------
  Alle starten jede Runde gemeinsam. Ab Runde 2 gilt: schneller als die eigene Vorrunde, sonst Strafe
  = langsamste Zeit der Runde − eigene Zeit. Gesamt = Rundenzeiten + Strafen.

  Aus 2.1 übernommen. Bewusste Abweichungen (docs/05):
    – Kinder und Erwachsene werden bei der Strafe getrennt betrachtet.
    – Ist in einer Gruppe nur eine gewertete Person mit Zeit in der Runde, gilt die Ersatzstrafe
      (30 Sekunden pro Kilometer Rundenlänge).
    – Wer außer Wertung mitläuft, beeinflusst keine Strafen und bekommt keine Strafe und keine Gesamtzeit.
    – Es zählen die Zeiten aller, die in der jeweiligen Runde regulär gewertet waren; spätere
      Statuswechsel ändern abgeschlossene Runden nicht.
*/
import { finde, nachStartnummer } from '../gemeinsam';
import { sek } from '../zeit';
import { fehler } from '../typen';
import type { Abschnitt, Format, Kontext, Status, Teilnehmer, Wertung, Zeile, Zustand } from '../typen';

/** Läuft die Person in Runde r nicht mit? („Fertig“ ab einer Runde oder eine ausgesetzte Runde) */
function nichtDabei(z: Zustand, id: string, r: number): boolean {
  const d = z.raus[id];
  if (d !== undefined && d <= r) return true;
  return !!z.pausen[id]?.includes(r);
}

/** Lief die Person in Runde r regulär in der Wertung? Wer vorher eine Runde ausgesetzt hat, läuft außer Wertung. */
function regulaer(z: Zustand, id: string, r: number): boolean {
  if (nichtDabei(z, id, r)) return false;
  return !z.pausen[id]?.some(p => p < r);
}

const gruppe = (p: Teilnehmer): 'kinder' | 'erwachsene' => (p.kind ? 'kinder' : 'erwachsene');

/** Ersatzstrafe bei nur einer gewerteten Person je Gruppe: 30 s pro Kilometer Rundenlänge, auf ganze Sekunden gerundet. */
export const ersatzstrafe = (rundenKm: number): number => Math.round(30 * rundenKm);

interface RundenInfo {
  aktive: string[];
  imZiel: string[];
  vollstaendig: boolean;
  /** Je Gruppe: Zeiten der regulär Gewerteten in dieser Runde (Sekunden). */
  basis: Record<'kinder' | 'erwachsene', number[]>;
}

function rundenInfo(z: Zustand, k: Kontext, r: number): RundenInfo {
  const runde = z.runden[r]!;
  const aktive = k.teilnehmer.filter(p => !nichtDabei(z, p.id, r));
  const imZiel = aktive.filter(p => runde.zeiten[p.id] !== undefined);
  const basis: RundenInfo['basis'] = { kinder: [], erwachsene: [] };
  for (const p of imZiel) if (regulaer(z, p.id, r)) basis[gruppe(p)].push(sek(runde.zeiten[p.id]!));
  return { aktive: aktive.map(p => p.id), imZiel: imZiel.map(p => p.id), vollstaendig: imZiel.length === aktive.length, basis };
}

const max = (werte: number[]): number | null => (werte.length ? Math.max(...werte) : null);

function status(z: Zustand, k: Kontext): Status {
  const n = z.runden.length;
  // Von Hand beendet, bevor eine Runde abgeschlossen war: Es gibt keine gewertete Runde.
  if (n === 0) return z.beendet ? { phase: 'beendet', aktive: [], imZiel: [], vollstaendig: true } : { phase: 'bereit', naechste: 0 };
  const info = rundenInfo(z, k, n - 1);
  const gemeinsam = {
    runde: n - 1, aktive: info.aktive, imZiel: info.imZiel, vollstaendig: info.vollstaendig,
    langsamste: { erwachsene: max(info.basis.erwachsene), kinder: max(info.basis.kinder) }
  };
  if (z.beendet) return { phase: 'beendet', ...gemeinsam };
  if (!info.vollstaendig) return { phase: 'laeuft', ...gemeinsam };
  if (n >= k.regeln.runden) return { phase: 'beendet', ...gemeinsam };
  return { phase: 'pause', naechste: n, ...gemeinsam };
}

function wertung(z: Zustand, k: Kontext): Wertung {
  const infos = z.runden.map((_, r) => rundenInfo(z, k, r));
  const abgeschlossen = infos.filter(i => i.vollstaendig).length;
  const ersatz = ersatzstrafe(k.regeln.rundenKm);

  const zeilen: Zeile[] = k.teilnehmer.map(p => {
    const abschnitte: Abschnitt[] = [];
    let strafen = 0, gesamt = 0, runden = 0;
    let vorher: number | null = null;
    infos.forEach((info, r) => {
      if (nichtDabei(z, p.id, r)) {
        const pause = !!z.pausen[p.id]?.includes(r);
        abschnitte.push({ zustand: pause ? 'pause' : z.raus[p.id] === r ? 'gestoppt' : 'raus' });
        return;
      }
      const ms = z.runden[r]!.zeiten[p.id];
      if (ms === undefined) { abschnitte.push({ zustand: 'wartet' }); return; }
      const s = sek(ms);
      const gewertet = regulaer(z, p.id, r);
      const a: Abschnitt = { zustand: info.vollstaendig ? 'final' : 'vorlaeufig', sek: s, vergleich: null, strafe: 0 };
      if (!gewertet) a.ausserWertung = true;
      // Verglichen wird mit der letzten tatsächlich gelaufenen Runde (nach einer Pause also mit der Runde davor)
      if (vorher !== null) {
        const schneller = s < vorher;
        a.vergleich = schneller ? 'schneller' : 'nicht-schneller';
        if (!schneller && info.vollstaendig && gewertet) {
          const basis = info.basis[gruppe(p)];
          a.strafe = basis.length >= 2 ? Math.max(...basis) - s : ersatz;
        }
      }
      if (info.vollstaendig) { strafen += a.strafe!; gesamt += s + a.strafe!; runden++; }
      vorher = s;
      abschnitte.push(a);
    });
    const st: Zeile['status'] = z.raus[p.id] !== undefined ? 'raus' : z.pausen[p.id]?.length ? 'ausser-wertung' : 'gewertet';
    // Außer Wertung: Zeiten und Vergleich bleiben sichtbar, aber keine Gesamtzeit
    return { teilnehmer: p, abschnitte, strafen, gesamt: st === 'ausser-wertung' ? null : gesamt, runden, status: st, platz: null, rueckstand: 0 };
  });

  const ORD = { gewertet: 0, 'ausser-wertung': 1, raus: 2, 'nicht-angetreten': 3 } as const;
  zeilen.sort((a, b) => (ORD[a.status] - ORD[b.status]) || (b.runden - a.runden) || ((a.gesamt ?? 0) - (b.gesamt ?? 0)) || nachStartnummer(a.teilnehmer, b.teilnehmer));

  const gewertete = zeilen.filter(r => r.status === 'gewertet' && r.runden > 0);
  const beste = gewertete.length ? Math.min(...gewertete.map(r => r.gesamt!)) : 0;
  for (const r of gewertete) {
    r.platz = 1 + gewertete.filter(o => o.gesamt! < r.gesamt!).length; // gleiche Zeit = gleicher Platz
    r.rueckstand = r.gesamt! - beste;
  }

  // Runden mit fehlender Zeit, obwohl schon eine spätere Runde gestartet wurde (docs/05, Entscheidung 10)
  const lueckenhaft = infos.map((i, r) => (!i.vollstaendig && r < infos.length - 1 ? r : -1)).filter(r => r >= 0);
  return { zeilen, abgeschlossen, lueckenhaft };
}

export const paceUp: Format = {
  status,
  wertung,

  starten(z, k, zeit) {
    const st = status(z, k);
    if (st.phase === 'laeuft') return fehler('laeuft-bereits');
    if (st.phase === 'beendet') return fehler('beendet');
    if (!k.teilnehmer.length) return fehler('keine-teilnehmer');
    const r = z.runden.length;
    if (k.teilnehmer.every(p => nichtDabei(z, p.id, r))) return fehler('keine-aktiven');
    z.runden.push({ start: zeit, zeiten: {}, reihenfolge: [] });
    return { ok: true, runde: r };
  },

  startZurueck(z) {
    const letzte = z.runden[z.runden.length - 1];
    if (!letzte) return fehler('nicht-gestartet');
    if (Object.keys(letzte.zeiten).length) return fehler('schon-erfassungen');
    z.runden.pop();
    return { ok: true };
  },

  zaehlen(z, k, id, zeit) {
    if (!finde(k.teilnehmer, id)) return fehler('unbekannt');
    const st = status(z, k);
    if (st.phase !== 'laeuft') return fehler('keine-runde');
    const r = st.runde!;
    const runde = z.runden[r]!;
    if (nichtDabei(z, id, r)) return fehler('fertig');
    if (runde.zeiten[id] !== undefined) return fehler('schon-erfasst');
    const ms = zeit - runde.start;
    if (ms <= 0) return fehler('ungueltige-zeit');
    runde.zeiten[id] = ms;
    runde.reihenfolge.push(id);
    return { ok: true, runde: r, sek: sek(ms) };
  },

  letzteZurueck(z) {
    const runde = z.runden[z.runden.length - 1];
    if (!runde || !runde.reihenfolge.length) return fehler('nichts-zurueckzunehmen');
    const id = runde.reihenfolge.pop()!;
    delete runde.zeiten[id];
    return { ok: true, teilnehmer: id };
  },

  zurueck(z, _k, id) {
    const runde = z.runden[z.runden.length - 1];
    if (!runde || runde.zeiten[id] === undefined) return fehler('nicht-in-runde');
    delete runde.zeiten[id];
    runde.reihenfolge = runde.reihenfolge.filter(x => x !== id);
    return { ok: true, teilnehmer: id };
  },

  zeitSetzen(z, k, id, r, s) {
    const runde = z.runden[r];
    if (!runde) return fehler('runde-nicht-gestartet');
    if (!finde(k.teilnehmer, id)) return fehler('unbekannt');
    if (nichtDabei(z, id, r)) return fehler('nicht-mitgelaufen');
    if (s == null) {
      delete runde.zeiten[id];
      runde.reihenfolge = runde.reihenfolge.filter(x => x !== id);
      return { ok: true };
    }
    if (!(s > 0)) return fehler('ungueltige-zeit');
    runde.zeiten[id] = s * 1000;
    return { ok: true };
  },

  /*
    „Fertig“ (an): Person wird ab der laufenden Runde nicht mehr erwartet
      (war sie in der laufenden Runde schon im Ziel, ab der nächsten).
    „Weiterlaufen“ (aus): steigt ab der nächsten Runde, die gestartet wird, wieder ein.
      Ausgelassene Runden werden als Pause gespeichert, die Person ist danach außer Wertung.
    versehen: „Fertig“ war ein Versehen – zurück in die Runde, in der es gesetzt wurde (nur ohne Zeit darin).
  */
  raus(z, k, id, an, versehen) {
    if (!finde(k.teilnehmer, id)) return fehler('unbekannt');
    const st = status(z, k);
    const L = k.regeln.runden;

    if (an) {
      if (z.raus[id] !== undefined) return fehler('schon-raus');
      if (st.phase === 'beendet') return fehler('beendet');
      let r = st.phase === 'laeuft' ? st.runde! : z.runden.length;
      if (st.phase === 'laeuft' && z.runden[r]!.zeiten[id] !== undefined) r++;
      if (r >= L) return fehler('im-ziel');
      z.raus[id] = r;
      return { ok: true, runde: r };
    }

    const ab = z.raus[id];
    if (ab === undefined) return fehler('nicht-raus');
    if (z.beendet) return fehler('zu-spaet'); // von Hand beendet: Es startet keine Runde mehr
    const letzte = z.runden.length - 1;

    if (versehen) {
      const runde = z.runden[ab];
      if (ab !== letzte || !runde || runde.zeiten[id] !== undefined) return fehler('zu-spaet');
      delete z.raus[id];
      return { ok: true, runde: ab, versehen: true };
    }

    const wieder = st.phase === 'laeuft' ? st.runde! + 1 : z.runden.length;
    if (wieder <= ab) { delete z.raus[id]; return { ok: true, runde: ab }; } // noch keine Runde verpasst
    if (wieder >= L) return fehler('keine-runde-uebrig');
    const liste = z.pausen[id] ?? [];
    for (let r = ab; r < wieder; r++) if (!liste.includes(r)) liste.push(r);
    z.pausen[id] = liste;
    delete z.raus[id];
    return { ok: true, runde: wieder };
  },

  kannRausZurueck(z, _k, id) {
    const ab = z.raus[id];
    if (ab === undefined || z.beendet) return false;
    const runde = z.runden[ab];
    return ab === z.runden.length - 1 && !!runde && runde.zeiten[id] === undefined;
  },

  zielschluss: () => fehler('falsches-format'),
  /*
    „Rennen beenden“ von Hand (docs/05, Entscheidungen vom 01.12.2026): Gewertet werden nur die abgeschlossenen
    Runden. Eine laufende Runde zählt nicht – sie entfällt für alle, auch für die, die schon im Ziel waren.
    Ihre Erfassungen bleiben im Protokoll und stehen im Erfassungsverlauf als „nicht gezählt“.
  */
  beenden(z, k) {
    const st = status(z, k);
    if (st.phase === 'bereit') return fehler('nicht-gestartet');
    if (st.phase === 'beendet') return fehler('beendet');
    if (st.phase === 'laeuft') {
      const runde = z.runden.pop()!;
      for (const e of z.erfassungen) {
        if (e.zeit >= runde.start && (e.zustand === 'gueltig' || e.zustand === 'bestaetigt')) { e.zustand = 'abgelehnt'; e.grund = 'beendet'; }
      }
      // Wer erst in der entfallenen Runde aufgehört oder ausgesetzt hat, ist alle gewerteten Runden mitgelaufen.
      const n = z.runden.length;
      for (const [id, ab] of Object.entries(z.raus)) if (ab >= n) delete z.raus[id];
      for (const [id, liste] of Object.entries(z.pausen)) {
        const bleibt = liste.filter(r => r < n);
        if (bleibt.length) z.pausen[id] = bleibt; else delete z.pausen[id];
      }
    }
    z.beendet = true;
    return { ok: true };
  },

  bezug(z, k, id) {
    const st = status(z, k);
    if (st.phase !== 'laeuft') return null;
    return z.runden[st.runde!]!.start;
  }
};

/* ---------- Präzisionswertung ---------- */

export interface PraezisionsZeile {
  zeile: Zeile;
  dabei: boolean;
  platz: number | null;
  verstoesse?: number;
  differenz?: number;
  erste?: number;
  letzte?: number;
}

/*
  Zweite Wertung: Wer schätzt seine Pace am besten ein?
  1. Weniger Regelverstöße (Runde nicht schneller als die vorherige) liegen vorne.
  2. Bei gleicher Anzahl: kleinste Differenz zwischen Runde 1 und der letzten vollständigen Runde.
  Ohne Strafzeiten. Nur regulär Gewertete, ab zwei vollständigen Runden.
*/
export function praezision(z: Zustand, k: Kontext, W: Wertung = wertung(z, k)): { liste: PraezisionsZeile[]; abgeschlossen: number; letzteVolle: number } {
  const voll = z.runden.map((_, r) => rundenInfo(z, k, r).vollstaendig);
  const letzteVolle = voll.lastIndexOf(true); // die letzte tatsächlich vollständige Runde (docs/05, Entscheidung 10)
  const C = W.abgeschlossen;
  const liste: PraezisionsZeile[] = W.zeilen.map(zeile => {
    const erste = zeile.abschnitte[0], letzte = letzteVolle >= 0 ? zeile.abschnitte[letzteVolle] : null;
    if (zeile.status !== 'gewertet' || C < 2 || erste?.sek == null || letzte?.sek == null) return { zeile, dabei: false, platz: null };
    let verstoesse = 0;
    for (let i = 1; i <= letzteVolle; i++) if (voll[i] && zeile.abschnitte[i]?.vergleich === 'nicht-schneller') verstoesse++;
    return { zeile, dabei: true, verstoesse, differenz: Math.abs(erste.sek - letzte.sek), erste: erste.sek, letzte: letzte.sek, platz: null };
  });
  const dabei = liste.filter(e => e.dabei);
  const besser = (a: PraezisionsZeile, b: PraezisionsZeile) => a.verstoesse! < b.verstoesse! || (a.verstoesse === b.verstoesse && a.differenz! < b.differenz!);
  for (const e of dabei) e.platz = 1 + dabei.filter(o => besser(o, e)).length;
  const raus = (e: PraezisionsZeile) => (e.zeile.status === 'raus' ? 1 : 0);
  liste.sort((a, b) => (Number(b.dabei) - Number(a.dabei)) || ((a.platz ?? 0) - (b.platz ?? 0)) || (raus(a) - raus(b)) || nachStartnummer(a.zeile.teilnehmer, b.zeile.teilnehmer));
  return { liste, abgeschlossen: C, letzteVolle };
}

/** Stand, als hätte es nur die ersten n Runden gegeben (für die Platzierungspfeile). */
function nachRunden(z: Zustand, n: number): Zustand {
  const raus = Object.fromEntries(Object.entries(z.raus).filter(([, d]) => d < n));
  const pausen = Object.fromEntries(Object.entries(z.pausen).map(([id, l]) => [id, l.filter(r => r < n)]));
  return { ...z, runden: z.runden.slice(0, n), raus, pausen };
}

/** Platzierungspfeile: Platz nach der letzten gewerteten Runde im Vergleich zur Runde davor (positiv = verbessert). */
export function platzwechsel(z: Zustand, k: Kontext): { gesamt: Record<string, number>; praezision: Record<string, number> } {
  const W = wertung(z, k);
  const C = W.abgeschlossen;
  const gesamt: Record<string, number> = {}, prae: Record<string, number> = {};
  if (C >= 2) {
    const davor = Object.fromEntries(wertung(nachRunden(z, C - 1), k).zeilen.map(r => [r.teilnehmer.id, r.platz]));
    for (const r of W.zeilen) { const alt = davor[r.teilnehmer.id]; if (r.platz && alt) gesamt[r.teilnehmer.id] = alt - r.platz; }
  }
  if (C >= 3) {
    const zd = nachRunden(z, C - 1);
    const davor = Object.fromEntries(praezision(zd, k).liste.map(e => [e.zeile.teilnehmer.id, e.platz]));
    for (const e of praezision(z, k, W).liste) { const alt = davor[e.zeile.teilnehmer.id]; if (e.platz && alt) prae[e.zeile.teilnehmer.id] = alt - e.platz; }
  }
  return { gesamt, praezision: prae };
}

/**
 * Laufrichtung (Option, Standard aus): ungerade Startnummer läuft Runde 1 im Uhrzeigersinn, gerade dagegen;
 * nach jeder Runde wird getauscht. Ohne Startnummer keine Richtung.
 */
export function laufrichtung(startnummer: string, runde: number): 'uhrzeigersinn' | 'gegen' | null {
  const n = parseInt(startnummer, 10);
  if (Number.isNaN(n)) return null;
  const ungerade = Math.abs(n) % 2 === 1;
  return ungerade === (runde % 2 === 0) ? 'uhrzeigersinn' : 'gegen';
}
