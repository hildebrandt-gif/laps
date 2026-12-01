/*
  Erster Start: die leere App (design/screens/ErsterStart, design/AENDERUNGEN.md Nr. 30 und Design-Check 2).
  Links Einstieg und Knöpfe, rechts fünf Bildtafeln mit Beispielansichten der App, unten Offline-Hinweis und
  „Kein Konto nötig“. Die Tafeln sind Bilder mit Beispieldaten, keine bedienbaren Ansichten.
*/
import { useState } from 'react';
import type { CSSProperties } from 'react';
import type { OfflineStand } from '../app/offline';
import { wegZu } from '../app/weg';
import { QrCode } from '../design/QrCode';
import { scanCodeFuer } from '../rennlogik';
import { t } from '../texte/de';
import './erster-start.css';

const tx = t.ersterStart;
const tt = tx.tafeln;
const LOS = t.formate['last-one-standing'].name;

const TAFELN = [
  { text: tt.formate, Bild: FormateBild },
  { text: tt.startnummer, Bild: StartnummerBild },
  { text: tt.erfassung, Bild: ErfassungBild },
  { text: tt.leaderboard, Bild: LeaderboardBild },
  { text: tt.urkunde, Bild: UrkundeBild }
];

export function ErsterStart({ offline, onSicherungLaden, onProberennen }: { offline: OfflineStand; onSicherungLaden: () => void; onProberennen?: () => void }) {
  const [nr, setNr] = useState(0);
  /* TEST-ANFANG */
  const test = (window as unknown as { __es?: { offline?: OfflineStand; probe?: boolean } }).__es;
  if (test) { offline = test.offline ?? offline; if (test.probe) onProberennen = () => {}; }
  /* TEST-ENDE */
  const tafel = TAFELN[nr]!;
  const letzte = nr === TAFELN.length - 1;

  return (
    <main className="es">
      <section className="es-links">
        <div className="es-kopf">
          <span className="es-logo">{t.app.name}</span>
          <span className="es-beta">{t.app.beta}</span>
        </div>
        <h1 className="es-titel">{tx.titel}</h1>
        <p className="es-text">{tx.text}</p>
        <ol className="es-schritte">
          {tx.schritte.map((s, i) => (
            <li key={s.titel}>
              <span className="es-schritt-nr" aria-hidden="true">{i + 1}</span>
              <span><b>{s.titel}</b> <span className="es-neben">{s.text}</span></span>
            </li>
          ))}
        </ol>
        <div className="es-knoepfe">
          <a className="es-knopf haupt" href={wegZu.neu}>{tx.anlegen}</a>
          {onProberennen && <button type="button" className="es-knopf" onClick={onProberennen}>{tx.proberennen}</button>}
        </div>
      </section>

      <section className="es-rechts" aria-label={tt.bereich}>
        <div className="es-karte">
          <div aria-live="polite">
            <div className="es-karte-kopf">
              <span className="es-marke">{tafel.text.marke}</span>
              <span className="es-zaehler">{tt.zaehler(nr + 1, TAFELN.length)}</span>
            </div>
            <h2 className="es-karte-titel">{tafel.text.titel}</h2>
          </div>
          <div className="es-bild" role="img" aria-label={tafel.text.bild}><tafel.Bild /></div>
        </div>
        <div className="es-blaettern">
          <div className="es-punkte">
            {TAFELN.map((_, i) => (
              <button key={i} type="button" className="es-punkt" aria-label={tt.punkt(i + 1, TAFELN.length)} aria-current={i === nr ? 'true' : undefined} onClick={() => setNr(i)}><span /></button>
            ))}
          </div>
          <button type="button" className="es-weiter" onClick={() => setNr(letzte ? 0 : nr + 1)}>{letzte ? tt.vonVorn : tt.weiter}</button>
        </div>
      </section>

      <div className="es-unten">
        <section className="es-offline">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5" /><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" /></svg>
          <div className="es-offline-text">
            <div className="es-offline-kopf">
              <b>{tx.offline.titel}</b>
              <span className={'es-stand ' + offline} role="status">{tx.offline.stand[offline]}</span>
            </div>
            <p>{tx.offline.text[offline]}</p>
          </div>
        </section>
        <section className="es-konto">
          <b>{tx.konto.titel}</b>
          <p>{tx.konto.text} <button type="button" className="es-sicherung" onClick={onSicherungLaden}>{tx.konto.sicherungLaden}</button></p>
        </section>
      </div>
    </main>
  );
}

/* ---------- Tafel 1: Formate ---------- */

const FORMATE = [
  { farbe: 'klassisch', name: t.formate.klassisch.name, regel: tt.formate.regeln.klassisch },
  { farbe: 'pace-up', name: t.formate['pace-up'].name, regel: tt.formate.regeln.paceUp },
  { farbe: 'last-one-standing', name: LOS, regel: tt.formate.regeln.lastOneStanding },
  { farbe: 'schaetzlauf', name: tt.formate.schaetzlauf, regel: tt.formate.regeln.schaetzlauf },
  { farbe: 'spendenlauf', name: tt.formate.spendenlauf, regel: tt.formate.regeln.spendenlauf }
];

function FormateBild() {
  return (
    <div className="es-formate">
      {FORMATE.map(f => (
        <div key={f.farbe} className="es-format" style={{ '--es-farbe': `var(--format-${f.farbe})` } as CSSProperties}>
          <span className="es-format-punkt" />
          <span className="es-format-text"><b>{f.name}</b><span>{f.regel}</span></span>
        </div>
      ))}
    </div>
  );
}

/* ---------- Tafel 2: Startnummer mit QR-Code ---------- */

function StartnummerBild() {
  const s = tt.startnummer;
  const code = scanCodeFuer(s.nummer);
  return (
    <div className="es-nummer">
      <div className="es-papier">
        <div className="es-nummer-band">
          <span className="es-nummer-event"><span>{s.event}</span><span>{s.datum}</span></span>
          <span className="es-nummer-logo">{t.app.name}</span>
        </div>
        <div className="es-nummer-mitte">
          <span className="es-nummer-links"><b>{s.nummer}</b><b>{s.name}</b></span>
          <span className="es-nummer-rechts">
            {code && <span className="es-nummer-qr"><QrCode inhalt={code} groesse="100%" /></span>}
            <span>{s.scannen}</span>
          </span>
        </div>
        <div className="es-nummer-fuss">{s.fuss(LOS)}</div>
      </div>
      <div className="es-drei">{s.angaben.map(a => <span key={a}>{a}</span>)}</div>
    </div>
  );
}

/* ---------- Tafel 3: Zeiterfassung ---------- */

function ErfassungBild() {
  const e = tt.erfassung;
  return (
    <div className="es-erfassung">
      <div className="es-rennzeit"><span>{e.rennzeit}</span><span>{e.zeit}</span></div>
      <div className="es-kacheln">
        {e.kacheln.map(k => (
          <div key={k.nummer} className={'es-kachel' + (k.imZiel ? ' im-ziel' : '')}>
            <b>{k.nummer}</b>
            <span>{k.name}</span>
            <span>{k.imZiel ? e.imZiel : e.antippen}</span>
          </div>
        ))}
      </div>
      <div className="es-drei">{e.wege.map(w => <span key={w}>{w}</span>)}</div>
    </div>
  );
}

/* ---------- Tafel 4: Leaderboard (Last One Standing mit Rundenzeiten) ---------- */

function LeaderboardBild() {
  const l = tt.leaderboard;
  return (
    <div className="es-board">
      <div className="es-board-stand">
        <span><span className="es-board-punkt" />{l.stand(LOS)}</span>
        <span>{l.zielschluss} <b>{l.zielschlussZeit}</b></span>
      </div>
      <div className="es-board-zeile kopf">
        <span>{l.spalten.platz}</span><span>{l.spalten.name}</span><span className="r4">{l.spalten.runde4}</span>
        <span>{l.spalten.runde5}</span><span className="aktuell">{l.spalten.runde6}</span><span className="runden">{l.spalten.runden}</span>
      </div>
      {l.zeilen.map(z => (
        <div key={z.nummer} className={'es-board-zeile ' + z.stand}>
          <b className="platz">{z.platz}</b>
          <span className="name"><b>{z.name}</b><span>{z.nummer}</span></span>
          <span className="r4">{z.r4}</span>
          <span className="r5">{z.r5}</span>
          <span className="r6">{z.r6}</span>
          <b className="runden">{z.runden}</b>
        </div>
      ))}
    </div>
  );
}

/* ---------- Tafel 5: Urkunde ---------- */

function UrkundeBild() {
  const u = tt.urkunde;
  return (
    <div className="es-urkunde es-papier">
      <div className="es-urkunde-band">
        <span className="es-urkunde-event"><span>{u.event}</span><span>{u.urkunde}</span></span>
        <span className="es-urkunde-logo">{t.app.name}</span>
      </div>
      <div className="es-urkunde-inhalt">
        <div className="es-urkunde-oben">
          <div className="es-urkunde-wer">
            <span>{u.fuer}</span>
            <b>{u.name}</b>
            <span>{u.zeile(LOS)}</span>
          </div>
          <div className="es-urkunde-runden">
            <span className="es-urkunde-runden-titel">{u.rundenTitel}<span /></span>
            {u.runden.map(r => (
              <div key={r.runde} className={'es-urkunde-runde' + (r.beste ? ' beste' : '')}>
                <b>{r.runde}</b>
                <span><span style={{ width: r.anteil + '%' }} /></span>
                <b>{r.zeit}</b>
              </div>
            ))}
          </div>
        </div>
        <div className="es-urkunde-unten">
          <span className="es-urkunde-platz">
            <span><b>{u.platz}</b><span /></span>
            <span><b>{u.platzWort}</b><span>{u.wertung}</span></span>
          </span>
          <span className="es-urkunde-werte">
            {u.werte.map(w => <span key={w.titel}><span>{w.titel}</span><b>{w.wert}</b><span>{w.zusatz}</span></span>)}
          </span>
        </div>
        <div className="es-urkunde-fuss">
          <span>{u.fuss}</span>
          <span><span />{u.veranstalter}</span>
        </div>
      </div>
    </div>
  );
}
