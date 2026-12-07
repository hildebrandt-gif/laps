/*
  Erster Start: die leere App (design/screens/ErsterStart, design/AENDERUNGEN.md Nr. 30 und Design-Check 2).
  Links Einstieg und Knöpfe, rechts fünf Bildtafeln mit Beispielansichten der App, unten Offline-Hinweis und
  „Kein Konto nötig“. Die Tafeln sind Bilder mit Beispieldaten, keine bedienbaren Ansichten.
*/
import { useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { OfflineStand } from '../app/offline';
import { wegZu } from '../app/weg';
import { QrCode } from '../design/QrCode';
import { scanCodeFuer } from '../rennlogik';
import { t } from '../texte/de';
import './erster-start.css';
import { LogoBild } from '../design/LogoBild';

const tx = t.ersterStart;
const tt = tx.tafeln;
const LOS = t.formate['last-one-standing'].name;
/** Ab dieser Strecke gilt eine Fingerbewegung als Wischen (in Pixeln). */
const WISCH_STRECKE = 40;

const TAFELN = [
  { text: tt.formate, Bild: FormateBild },
  { text: tt.startnummer, Bild: StartnummerBild },
  { text: tt.erfassung, Bild: ErfassungBild },
  { text: tt.leaderboard, Bild: LeaderboardBild },
  { text: tt.urkunde, Bild: UrkundeBild }
];

export function ErsterStart({ offline, onSicherungLaden, onProberennen }: { offline: OfflineStand; onSicherungLaden: () => void; onProberennen?: () => void }) {
  const [nr, setNr] = useState(0);
  const tafel = TAFELN[nr]!;
  const letzte = nr === TAFELN.length - 1;
  // Wischen mit dem Finger: nach links zur nächsten Tafel, nach rechts zur vorigen. Senkrechtes Scrollen bleibt möglich.
  const beruehrung = useRef<{ x: number; y: number } | null>(null);
  const wischEnde = (x: number, y: number) => {
    const von = beruehrung.current;
    beruehrung.current = null;
    if (!von) return;
    const dx = x - von.x, dy = y - von.y;
    if (Math.abs(dx) < WISCH_STRECKE || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    setNr(n => Math.max(0, Math.min(TAFELN.length - 1, n + (dx < 0 ? 1 : -1))));
  };

  return (
    <main className="es">
      <section className="es-links">
        <div className="es-kopf">
          <LogoBild hoehe={40} />
          <span className="es-beta">{t.app.beta}</span>
        </div>
        <p className="es-claim">{tx.claim}</p>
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
        <div
          className="es-karte"
          onTouchStart={e => { const b = e.touches[0]; beruehrung.current = b ? { x: b.clientX, y: b.clientY } : null; }}
          onTouchEnd={e => { const b = e.changedTouches[0]; if (b) wischEnde(b.clientX, b.clientY); }}
          onTouchCancel={() => { beruehrung.current = null; }}
        >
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
        <nav className="es-recht" aria-label={t.rechtliches.leiste}>
          <a href={wegZu.impressum}>{t.rechtliches.impressum.name}</a>
          <a href={wegZu.datenschutz}>{t.rechtliches.datenschutz.name}</a>
        </nav>
      </div>
    </main>
  );
}

/* ---------- Tafel 1: Formate ---------- */

// Bewusst als Ausblick: alle geplanten Formate von Version 1, nicht nur die der Beta (design/AENDERUNGEN.md,
// „Nach Teilpaket 2.7“, von Michi am 03.12.2026 korrigiert). Im Assistenten steht dazu „Weitere Wettkampfformate folgen“.
const FORMATE = [
  { farbe: 'klassisch', name: t.formate.klassisch.name, regel: tt.formate.regeln.klassisch },
  { farbe: 'pace-up', name: t.formate['pace-up'].name, regel: tt.formate.regeln.paceUp },
  { farbe: 'pace-race', name: t.formate['pace-race'].name, regel: tt.formate.regeln.paceRace },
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
      <div className="es-nummer-buehne">
        <div className="es-zettel">
          <span className="es-loch ol" /><span className="es-loch or" /><span className="es-loch ul" /><span className="es-loch ur" />
          <div className="es-nummer-band">
            <span className="es-nummer-event"><span>{s.event}</span><span>{s.datum}</span></span>
            <LogoBild einfarbig="dunkel" hoehe="calc(22 * var(--e))" />
          </div>
          <div className="es-nummer-mitte">
            <span className="es-nummer-links"><b>{s.nummer.padStart(3, '0')}</b><b>{s.name}</b></span>
            <span className="es-nummer-rechts">
              {/* wie auf der gedruckten Startnummer: unter dem QR-Code steht nichts (AENDERUNGEN, „Rückmeldungen nach Teilpaket 2.5“) */}
              {code && <span className="es-nummer-qr"><QrCode inhalt={code} groesse="100%" /></span>}
            </span>
          </div>
          <div className="es-nummer-fuss"><span>{s.fuss(t.formate.klassisch.name)}</span><span className="es-verein"><span />{s.verein}</span></div>
        </div>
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
        <span><span className="es-board-punkt" />{l.stand(t.formate['last-one-standing'].name)}</span>
        <span>{l.limit.vor}<b>{l.limit.zeit}</b>{l.limit.nach}</span>
      </div>
      <div className="es-board-zeile es-board-titel">
        <span>{l.spalten.platz}</span><span>{l.spalten.name}</span>
        {l.spalten.runden.map((r, i) => <span key={r} className={i === 0 ? 'r1' : ''}>{r}</span>)}
        <span className="gesamt">{l.spalten.anzahl}</span>
      </div>
      {l.zeilen.map((z, i) => (
        <div key={z.name} className={'es-board-zeile' + (i === 0 ? ' erster' : i < 3 ? ' vorn' : '') + (i >= 4 ? ' matt' : '')}>
          <b className="platz">{i + 1}</b>
          <span className="name"><b>{z.name}</b><span>{z.neben}</span></span>
          {z.zeiten.map((zeit, n) => <span key={n} className={(n === 0 ? 'r1 ' : '') + (zeit === l.raus ? 'strafe' : i === 0 && n === 2 ? 'schneller' : 'zeit')}>{zeit}</span>)}
          <b className="gesamt">{z.runden}</b>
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
        <LogoBild einfarbig="dunkel" hoehe="calc(19 * var(--e))" />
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
