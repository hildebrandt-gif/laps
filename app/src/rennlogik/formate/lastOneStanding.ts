/*
  Pace Race und Last One Standing
  -------------------------------
  Ein Baustein für beide Formate: Wer nicht vor dem Zielschluss zurück ist, scheidet aus.
    Pace Race           Das Limit wird jede Runde kürzer (limitSchritt > 0), die nächste Runde startet von Hand.
    Last One Standing   Festes Limit, Start im festen Takt (Zielschluss = nächster Start).

  Aus 2.1 übernommen. Bewusste Abweichungen (docs/05):
    – Wertung nur nach der Zahl gültig absolvierter Runden; bei gleicher Rundenzahl derselbe Platz.
      Wer als Letzte oder Letzter übrig bleibt, gewinnt allein. (Entscheidung 6)
    – Nach Rundenstart + Limit wird kein Zieleinlauf mehr angenommen, auch nicht 0,5 s später. (Entscheidung 14)
    – Pace Race in der Beta: Start der nächsten Runde nur von Hand; Nachmelden nur bis zum ersten Start
      (docs/05, „Entscheidungen vom 05.12.2026“).
    – Last One Standing: Der Start im Takt lässt sich für die nächste Runde anhalten (z.halt); wann die App von selbst
      startet, steht in automatik.ts (docs/05, „Entscheidungen vom 15.12.2026“).
*/
import { finde, limitFuer, nachStartnummer } from '../gemeinsam';
import { sek } from '../zeit';
import { fehler } from '../typen';
import type { Abschnitt, Format, Kontext, Runde, Status, Wertung, Zeile, Zustand } from '../typen';

interface RundenInfo {
  runde: Runde;
  r: number;
  limit: number;
  aktive: string[];
  imZiel: string[];
  uebrig: string[];
  vollstaendig: boolean;
  zielschlussUm: number;
}
type Aus = Record<string, { runde: number; grund: 'zeit' | 'aufgabe' }>;

/** Geht alle Runden durch: Wer war in Runde r dabei, wer hat es im Limit geschafft, wer ist wann ausgeschieden? */
function verlauf(z: Zustand, k: Kontext): { infos: RundenInfo[]; aus: Aus } {
  const ids = k.teilnehmer.map(p => p.id);
  const aus: Aus = {};
  const infos = z.runden.map((runde, r) => {
    for (const id of ids) { const q = z.raus[id]; if (!aus[id] && q !== undefined && q <= r) aus[id] = { runde: q, grund: 'aufgabe' }; }
    const aktive = ids.filter(id => !aus[id]);
    const limit = runde.limit || limitFuer(k.regeln, r);
    const imZiel = aktive.filter(id => runde.zeiten[id] !== undefined);
    const uebrig = imZiel.filter(id => runde.zeiten[id]! <= limit * 1000);
    const vollstaendig = !!runde.geschlossen || imZiel.length === aktive.length;
    if (vollstaendig) for (const id of aktive) if (!uebrig.includes(id)) aus[id] = { runde: r, grund: 'zeit' };
    return { runde, r, limit, aktive, imZiel, uebrig, vollstaendig, zielschlussUm: runde.start + limit * 1000 };
  });
  // aufgegeben für eine Runde, die noch nicht gestartet ist
  for (const id of ids) { const q = z.raus[id]; if (!aus[id] && q !== undefined) aus[id] = { runde: q, grund: 'aufgabe' }; }
  return { infos, aus };
}

function status(z: Zustand, k: Kontext, V = verlauf(z, k)): Status {
  const n = z.runden.length;
  if (!n) return { phase: 'bereit', naechste: 0, naechstesLimit: limitFuer(k.regeln, 0) };
  const info = V.infos[n - 1]!;
  const gemeinsam = { runde: n - 1, aktive: info.aktive, imZiel: info.imZiel, uebrig: info.uebrig, vollstaendig: info.vollstaendig, limit: info.limit, zielschlussUm: info.zielschlussUm };
  // Start im Takt: Die nächste Runde startet zum Zielschluss – außer ihr Start ist angehalten
  const angehalten = k.regeln.autoStart && z.halt === n;
  const takt = k.regeln.autoStart && !angehalten ? info.zielschlussUm : null;
  if (z.beendet) return { phase: 'beendet', ...gemeinsam };
  if (!info.vollstaendig) return { phase: 'laeuft', ...gemeinsam, naechsterStartUm: takt, ...(angehalten ? { startAngehalten: true } : {}) };
  // Weiter geht es nur, solange mindestens zwei übrig sind (wer für die nächste Runde aufgegeben hat, zählt nicht)
  const weiter = info.uebrig.filter(id => !(z.raus[id] !== undefined && z.raus[id]! <= n));
  if (weiter.length <= 1) return { phase: 'beendet', ...gemeinsam };
  return { phase: 'pause', naechste: n, ...gemeinsam, naechstesLimit: limitFuer(k.regeln, n), naechsterStartUm: takt, ...(angehalten ? { startAngehalten: true } : {}) };
}

function wertung(z: Zustand, k: Kontext): Wertung {
  const V = verlauf(z, k);
  const zeilen: Zeile[] = k.teilnehmer.map(p => {
    const id = p.id;
    const abschnitte = V.infos.map((info): Abschnitt | null => {
      if (!info.aktive.includes(id)) {
        const o = V.aus[id];
        return o && o.grund === 'aufgabe' && o.runde === info.r ? { zustand: 'gestoppt' } : null;
      }
      const ms = info.runde.zeiten[id];
      if (ms === undefined) return { zustand: info.vollstaendig ? 'zu-spaet' : 'wartet' };
      const s = sek(ms);
      if (ms > info.limit * 1000) return { zustand: 'zu-spaet', sek: s };
      return { zustand: info.vollstaendig ? 'final' : 'vorlaeufig', imLimit: true, sek: s, puffer: info.limit - s, limit: info.limit };
    });
    const geschafft = abschnitte.filter((a, r) => a?.imLimit && V.infos[r]!.vollstaendig).map(a => a!.sek!);
    const aus = V.aus[id] ?? null;
    return {
      teilnehmer: p, abschnitte, aus, runden: geschafft.length, gesamt: geschafft.reduce((a, b) => a + b, 0),
      beste: geschafft.length ? Math.min(...geschafft) : null,
      status: aus ? 'raus' : 'gewertet', platz: null, rueckstand: 0, strafen: 0
    };
  });
  // Reihenfolge der Liste: mehr Runden vorne; bei gleich vielen zuerst, wer noch im Rennen ist, dann nach Startnummer
  const drin = (r: Zeile) => (r.aus ? 1 : 0);
  zeilen.sort((a, b) => (b.runden - a.runden) || (drin(a) - drin(b)) || nachStartnummer(a.teilnehmer, b.teilnehmer));

  const abgeschlossen = V.infos.filter(i => i.vollstaendig).length;
  if (abgeschlossen) {
    // Wer als Letzte oder Letzter übrig bleibt, gewinnt allein. Unter allen anderen zählt nur die Rundenzahl.
    const nochDrin = zeilen.filter(r => !r.aus);
    const sieger = status(z, k, V).phase === 'beendet' && nochDrin.length === 1 ? nochDrin[0]! : null;
    const feld = zeilen.filter(r => r !== sieger);
    if (sieger) sieger.platz = 1;
    for (const r of feld) r.platz = (sieger ? 2 : 1) + feld.filter(o => o.runden > r.runden).length;
  }
  return { zeilen, abgeschlossen };
}

export const lastOneStanding: Format = {
  status: (z, k) => status(z, k),
  wertung,

  starten(z, k, zeit, limitAusProtokoll) {
    const V = verlauf(z, k);
    const st = status(z, k, V);
    if (st.phase === 'laeuft') return fehler('laeuft-bereits');
    if (st.phase === 'beendet') return fehler('beendet');
    if (!k.teilnehmer.length) return fehler('keine-teilnehmer');
    const r = z.runden.length;
    const aktive = r === 0 ? k.teilnehmer.map(p => p.id).filter(id => z.raus[id] === undefined) : st.uebrig!.filter(id => !(z.raus[id]! <= r));
    if (!aktive.length) return fehler('keine-aktiven');
    // Start im Takt: Vor dem geplanten Zeitpunkt startet die Runde nicht von Hand – dafür wird der Start angehalten (wie 2.1)
    if (st.naechsterStartUm != null && zeit < st.naechsterStartUm) return fehler('noch-nicht');
    const limit = limitAusProtokoll ?? limitFuer(k.regeln, r); // das Limit gilt, wie es beim Start eingestellt war
    z.runden.push({ start: zeit, zeiten: {}, reihenfolge: [], limit });
    return { ok: true, runde: r, limit };
  },

  startZurueck(z, k) {
    const letzte = z.runden[z.runden.length - 1];
    if (!letzte) return fehler('nicht-gestartet');
    if (Object.keys(letzte.zeiten).length) return fehler('schon-erfassungen');
    z.runden.pop();
    // Start im Takt: Die zurückgenommene Runde startet nicht gleich wieder von selbst, sondern von Hand
    if (k.regeln.autoStart && z.runden.length) z.halt = z.runden.length;
    return { ok: true };
  },

  zaehlen(z, k, id, zeit) {
    if (!finde(k.teilnehmer, id)) return fehler('unbekannt');
    const st = status(z, k);
    if (st.phase !== 'laeuft') return fehler('keine-runde');
    const runde = z.runden[st.runde!]!;
    if (!st.aktive!.includes(id)) return fehler(z.raus[id] !== undefined ? 'aufgegeben' : 'ausgeschieden');
    if (runde.zeiten[id] !== undefined) return fehler('schon-erfasst');
    const ms = zeit - runde.start;
    if (ms <= 0) return fehler('ungueltige-zeit');
    if (ms > st.limit! * 1000) return fehler('limit-ueberschritten');
    runde.zeiten[id] = ms;
    runde.reihenfolge.push(id);
    return { ok: true, runde: st.runde!, sek: sek(ms) };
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
    if (!verlauf(z, k).infos[r]!.aktive.includes(id)) return fehler('nicht-mitgelaufen');
    if (s == null) {
      delete runde.zeiten[id];
      runde.reihenfolge = runde.reihenfolge.filter(x => x !== id);
      return { ok: true };
    }
    if (!(s > 0)) return fehler('ungueltige-zeit');
    runde.zeiten[id] = s * 1000;
    return { ok: true };
  },

  raus(z, k, id, an) {
    if (!finde(k.teilnehmer, id)) return fehler('unbekannt');
    const V = verlauf(z, k);
    const st = status(z, k, V);
    if (an) {
      if (z.raus[id] !== undefined) return fehler('schon-raus');
      if (st.phase === 'beendet') return fehler('beendet');
      if (V.aus[id]) return fehler('ausgeschieden');
      let r = st.phase === 'laeuft' ? st.runde! : z.runden.length;
      if (st.phase === 'laeuft' && z.runden[r]!.zeiten[id] !== undefined) r++;
      z.raus[id] = r;
      return { ok: true, runde: r };
    }
    const r = z.raus[id];
    if (r === undefined) return fehler('nicht-raus');
    if (!kannZurueck(z, k, id)) return fehler('zu-spaet');
    delete z.raus[id];
    return { ok: true, runde: r, versehen: true };
  },

  kannRausZurueck: kannZurueck,

  zielschluss(z, k, zeit) {
    const st = status(z, k);
    if (st.phase !== 'laeuft') return fehler('keine-runde');
    const runde = z.runden[st.runde!]!;
    if (runde.geschlossen || zeit < st.zielschlussUm!) return fehler('noch-nicht');
    runde.geschlossen = true;
    return { ok: true, ausgeschieden: st.aktive!.filter(id => runde.zeiten[id] === undefined) };
  },

  // Rennen von Hand beenden (z. B. die Zeit ist um). Während einer Runde: sofortiger Zielschluss.
  beenden(z, k) {
    const st = status(z, k);
    if (st.phase === 'bereit') return fehler('nicht-gestartet');
    if (st.phase === 'beendet') return fehler('beendet');
    if (st.phase === 'laeuft') z.runden[st.runde!]!.geschlossen = true;
    z.beendet = true;
    return { ok: true };
  },

  bezug(z, k, id) {
    const st = status(z, k);
    if (st.phase !== 'laeuft' || !st.aktive!.includes(id)) return null;
    return z.runden[st.runde!]!.start;
  }
};

function kannZurueck(z: Zustand, k: Kontext, id: string): boolean {
  const d = z.raus[id];
  if (d === undefined || z.beendet) return false;
  const n = z.runden.length;
  if (d >= n) return true; // diese Runde wurde noch nicht gestartet
  const letzte = verlauf(z, k).infos[n - 1]!;
  return d === n - 1 && !letzte.vollstaendig;
}
