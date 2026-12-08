/*
  Erster Start: die leere App (design/erststart/Erststart_Texte_und_Gestaltung.md; design/AENDERUNGEN.md,
  „Erster Start überarbeitet (Teilpaket 2.14)“). Links der Einstieg mit „Proberennen starten“ als Hauptaktion und
  „Event anlegen“ daneben, rechts „Ein Blick in die App“: fünf direkt anwählbare Vorschauen, ohne automatischen Wechsel.
  Darunter kompakt der Offline- und der Speicherhinweis, dann Impressum und Datenschutz.
  Die Vorschauen sind Bilder mit dem Beispielrennen der Webseite („Lauftreff-Abend“, Pace Up), keine bedienbaren Ansichten.
*/
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent } from 'react';
import type { OfflineStand } from '../app/offline';
import { wegZu } from '../app/weg';
import { QrCode } from '../design/QrCode';
import { scanCodeFuer } from '../rennlogik';
import { t } from '../texte/de';
import './erster-start.css';
import { LogoBild } from '../design/LogoBild';

const tx = t.ersterStart;
const tt = tx.tafeln;
/** Das Beispielrennen ist ein Pace Up */
const FORMAT = t.formate['pace-up'].name;
/** Ab dieser Strecke gilt eine Fingerbewegung als Wischen (in Pixeln). */
const WISCH_STRECKE = 40;

// Reihenfolge nach design/AENDERUNGEN.md („Nachtrag 08.12.“): Formate zuerst, beim Öffnen gewählt
const TAFELN = [
  { id: 'formate', text: tt.formate, Bild: FormateBild },
  { id: 'zeiten', text: tt.zeiten, Bild: ZeitenBild },
  { id: 'wertung', text: tt.wertung, Bild: WertungBild },
  { id: 'startnummern', text: tt.startnummer, Bild: StartnummerBild },
  { id: 'urkunden', text: tt.urkunde, Bild: UrkundeBild }
];

export function ErsterStart({ offline, onSicherungLaden, onProberennen }: { offline: OfflineStand; onSicherungLaden: () => void; onProberennen: () => void }) {
  const [nr, setNr] = useState(0);
  const tafel = TAFELN[nr]!;
  const leiste = useRef<HTMLDivElement>(null);
  // Die gewählte Bezeichnung bleibt sichtbar, wenn die Leiste auf schmalen Displays in sich scrollt (die Seite selbst bewegt sich nicht).
  useEffect(() => {
    const l = leiste.current, r = l?.children[nr] as HTMLElement | undefined;
    if (!l || !r) return;
    const links = r.offsetLeft - l.offsetLeft, rechts = links + r.offsetWidth;
    if (links < l.scrollLeft) l.scrollLeft = Math.floor(links) - 16;
    else if (rechts > l.scrollLeft + l.clientWidth) l.scrollLeft = Math.ceil(rechts) - l.clientWidth + 16;
  }, [nr]);
  // Tastatur: Pfeiltasten wechseln die Vorschau, Pos1 und Ende springen an den Anfang und ans Ende.
  const taste = (e: KeyboardEvent) => {
    const ziel = e.key === 'ArrowRight' ? (nr + 1) % TAFELN.length : e.key === 'ArrowLeft' ? (nr + TAFELN.length - 1) % TAFELN.length : e.key === 'Home' ? 0 : e.key === 'End' ? TAFELN.length - 1 : -1;
    if (ziel < 0) return;
    e.preventDefault();
    setNr(ziel);
    (leiste.current?.children[ziel] as HTMLElement | undefined)?.focus();
  };
  // Wischen mit dem Finger: nach links zur nächsten Vorschau, nach rechts zur vorigen. Senkrechtes Scrollen bleibt möglich.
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
        <h1 className="es-titel"><span>{tx.titel[0]}</span> <span>{tx.titel[1]}</span></h1>
        <p className="es-text">{tx.text}</p>
        <div className="es-knoepfe">
          <button type="button" className="es-knopf haupt" onClick={onProberennen}>{tx.proberennen}</button>
          <a className="es-knopf" href={wegZu.neu}>{tx.anlegen}</a>
        </div>
        <div className="es-zeilen">
          <p className="es-beispiel">{tx.beispiel}</p>
          <p className="es-frei">{tx.beta}</p>
        </div>
      </section>

      <section className="es-rechts" aria-labelledby="es-blick">
        <h2 className="es-blick" id="es-blick">{tt.bereich}</h2>
        <div className="es-wahl" role="tablist" aria-labelledby="es-blick" ref={leiste} onKeyDown={taste}>
          {TAFELN.map((x, i) => (
            <button key={x.id} type="button" role="tab" id={'es-reiter-' + x.id} className="es-reiter" aria-selected={i === nr} aria-controls="es-karte" tabIndex={i === nr ? 0 : -1} onClick={() => setNr(i)}>{x.text.name}</button>
          ))}
        </div>
        <div
          className={'es-karte' + (tafel.text.text ? '' : ' ohne-text')}
          id="es-karte"
          role="tabpanel"
          aria-labelledby={'es-reiter-' + tafel.id}
          onTouchStart={e => { const b = e.touches[0]; beruehrung.current = b ? { x: b.clientX, y: b.clientY } : null; }}
          onTouchEnd={e => { const b = e.changedTouches[0]; if (b) wischEnde(b.clientX, b.clientY); }}
          onTouchCancel={() => { beruehrung.current = null; }}
        >
          <span className="es-marke">{tafel.text.marke}</span>
          <div className="es-karte-kopf">
            <h3 className="es-karte-titel">{tafel.text.titel}</h3>
            {tafel.text.text && <p className="es-karte-text">{tafel.text.text}</p>}
          </div>
          <div className="es-bild" role="img" aria-label={tafel.text.bild}><tafel.Bild /></div>
        </div>
      </section>

      <div className="es-unten">
        <section className="es-hinweis es-offline">
          <div className="es-hinweis-kopf">
            <b>{tx.offline.titel}</b>
            <span className={'es-stand ' + offline} role="status">{tx.offline.stand[offline]}</span>
          </div>
          <p>{tx.offline.text}</p>
          <p className="es-klein">{tx.offline.home}</p>
        </section>
        <section className="es-hinweis es-speicher">
          <b>{tx.speicher.titel}</b>
          <p>{tx.speicher.text}</p>
          <button type="button" className="es-sicherung" onClick={onSicherungLaden}>{tx.speicher.sicherungLaden}</button>
        </section>
        <nav className="es-recht" aria-label={t.rechtliches.leiste}>
          <a href={wegZu.impressum}>{t.rechtliches.impressum.name}</a>
          <a href={wegZu.datenschutz}>{t.rechtliches.datenschutz.name}</a>
        </nav>
      </div>
    </main>
  );
}

/* ---------- Vorschau 1: Zeiten (Race Control in Runde 3, zwei von sechs im Ziel) ---------- */

function ZeitenBild() {
  const z = tt.zeiten;
  return (
    <div className="es-erfassung">
      <div className="es-rennzeit">
        <span><span>{z.runde(FORMAT)}</span><span>{z.imZiel}</span></span>
        <span>{z.zeit}</span>
      </div>
      <div className="es-kacheln">
        {z.kacheln.map(k => (
          <div key={k.nummer} className={'es-kachel' + (k.zeit ? ' im-ziel' : '')}>
            <b>{k.nummer}</b>
            <span>{k.name}</span>
            <span>{k.zeit ? '✓ ' + k.zeit : z.unterwegs}</span>
          </div>
        ))}
      </div>
      <div className="es-drei">{z.wege.map(w => <span key={w}>{w}</span>)}</div>
    </div>
  );
}

/* ---------- Vorschau 2: Wertung (Pace Up, Stand nach Runde 3) ---------- */

function WertungBild() {
  const w = tt.wertung;
  return (
    <div className="es-board">
      <div className="es-board-stand">
        <span><span className="es-board-punkt" />{w.stand(FORMAT)}</span>
        <span>{w.strecke}</span>
      </div>
      <div className="es-board-zeile es-board-titel">
        <span>{w.spalten.platz}</span><span>{w.spalten.name}</span>
        {w.spalten.runden.map((r, i) => <span key={r} className={'r' + (i + 1)}>{r}</span>)}
        <span className="strafe-spalte">{w.spalten.strafe}</span>
        <span className="gesamt">{w.spalten.gesamt}</span>
      </div>
      {w.zeilen.map((z, i) => (
        <div key={z.name} className={'es-board-zeile' + (i === 0 ? ' erster' : i < 3 ? ' vorn' : '')}>
          <b className="platz">{i + 1}</b>
          <span className="name"><b>{z.name}</b><span>{z.nummer}</span></span>
          {/* wie im Leaderboard: Eine Runde, die schneller war als die davor, ist grün; die langsamere kostet eine Strafe */}
          {z.runden.map((zeit, n) => <span key={n} className={`r${n + 1} ` + (n === 0 ? 'zeit' : n === 2 && z.strafe ? 'strafe' : 'schneller')}>{zeit}</span>)}
          <span className={'strafe-spalte ' + (z.strafe ? 'strafe' : 'zeit')}>{z.strafe || w.keineStrafe}</span>
          <b className="gesamt">{z.gesamt}</b>
        </div>
      ))}
    </div>
  );
}

/* ---------- Vorschau 3: Startnummer mit QR-Code ---------- */

function StartnummerBild() {
  const s = tt.startnummer;
  const code = scanCodeFuer(s.nummer);
  return (
    <div className="es-nummer">
      <div className="es-nummer-buehne">
        <div className="es-zettel">
          <span className="es-loch ol" /><span className="es-loch or" /><span className="es-loch ul" /><span className="es-loch ur" />
          <div className="es-nummer-band">
            <span className="es-nummer-event">{s.event}</span>
            <LogoBild einfarbig="dunkel" hoehe="calc(22 * var(--e))" />
          </div>
          <div className="es-nummer-mitte">
            <span className="es-nummer-links"><b>{s.nummer.padStart(2, '0')}</b><b>{s.person}</b></span>
            <span className="es-nummer-rechts">
              {/* wie auf der gedruckten Startnummer: unter dem QR-Code steht nichts (AENDERUNGEN, „Rückmeldungen nach Teilpaket 2.5“) */}
              {code && <span className="es-nummer-qr"><QrCode inhalt={code} groesse="100%" /></span>}
            </span>
          </div>
          {/* wie im Druck: Format links, Datum rechts (AENDERUNGEN, „Startnummer: Datum in die Fußzeile“) */}
          <div className="es-nummer-fuss"><span>{s.fuss(FORMAT)}</span><span>{s.datum}</span></div>
        </div>
      </div>
      <div className="es-drei zwei">{s.angaben.map(a => <span key={a}>{a}</span>)}</div>
    </div>
  );
}

/* ---------- Vorschau 4: Urkunde (Andi, Platz 1, drei Runden) ---------- */

function UrkundeBild() {
  const u = tt.urkunde;
  return (
    <div className="es-urkunde-buehne"><div className="es-urkunde es-papier">
      <div className="es-urkunde-band">
        <span className="es-urkunde-event"><span>{u.event}</span><span>{u.urkunde}</span></span>
        <LogoBild einfarbig="dunkel" hoehe="calc(19 * var(--e))" />
      </div>
      <div className="es-urkunde-inhalt">
        <div className="es-urkunde-oben">
          <div className="es-urkunde-wer">
            <span>{u.fuer}</span>
            <b>{u.person}</b>
            <span>{u.zeile(FORMAT)}</span>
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
            <span className="es-urkunde-legende"><span />{u.schnellste}</span>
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
        <div className="es-urkunde-fuss"><span>{u.fuss}</span></div>
      </div>
    </div></div>
  );
}

/* ---------- Vorschau 5: Formate (nur die drei, die es gibt) ---------- */

const FORMATE = [
  { farbe: 'klassisch', name: t.formate.klassisch.name, regel: tt.formate.regeln.klassisch },
  { farbe: 'pace-up', name: t.formate['pace-up'].name, regel: tt.formate.regeln.paceUp },
  { farbe: 'pace-race', name: t.formate['pace-race'].name, regel: tt.formate.regeln.paceRace }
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
      <p className="es-formate-schluss">{tt.formate.abschluss}</p>
      <p className="es-formate-bald">{tt.formate.bald}</p>
    </div>
  );
}
