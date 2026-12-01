/*
  Race Control (design/screens/RaceControl, design/AENDERUNGEN.md Nr. 8 und Design-Check 2).
  Oben fest: Uhr und Stand des Rennens, daneben die Zieleingabe. Darunter die Läufer als Kacheln in fester
  Reihenfolge nach Startnummer: Antippen erfasst den Zieleinlauf im Moment des Tipps. Wer im Ziel ist, ändert
  das Aussehen, springt aber nicht. Unten „Zuletzt im Ziel“ zum direkten Zurücknehmen und „Rennen beenden“.
  Gezeichnet ist der Screen für Last One Standing; für Klassisches Rennen und Pace Up gilt derselbe Aufbau mit
  den Angaben des jeweiligen Formats (kein Zielschluss).
*/
import { useMemo, useState } from 'react';
import { kachelStand, kopfZeile, nochUnterwegs, zuletztImZiel } from '../../app/rennanzeige';
import { uhrzeit } from '../../app/useRennen';
import { useMeldung } from '../../design/bausteine';
import { fmtZeit, nachStartnummer, rundenSoll, sek, wertungsart } from '../../rennlogik';
import { t } from '../../texte/de';
import { Nachmeldung } from './Nachmeldung';
import type { Leitstand } from './Rennleitung';

const tx = t.rennen.control;
type Filter = 'alle' | 'unterwegs' | 'im-ziel';

export function RaceControl({ leit }: { leit: Leitstand }) {
  const { s, jetzt, erfasse, oeffneNummer } = leit;
  const melde = useMeldung();
  const { z, st } = s;
  const regeln = s.rennen.regeln;
  const [suche, setSuche] = useState('');
  const [filter, setFilter] = useState<Filter>('alle');
  const [beenden, setBeenden] = useState(false);
  const [nachmeldung, setNachmeldung] = useState(false);

  const klassisch = regeln.format === 'klassisch';
  const art = klassisch ? wertungsart(regeln) : null;
  const runde = z.runden[z.runden.length - 1];
  const beginn = klassisch ? z.start ?? jetzt : runde?.start ?? jetzt;
  const laufzeit = Math.max(0, sek(jetzt - beginn));

  // Feste Reihenfolge nach Startnummer: Kacheln behalten während der Erfassung ihren Platz.
  const laeufer = useMemo(() => [...s.rennen.teilnehmer].sort(nachStartnummer).map(p => ({ p, stand: kachelStand(s, p) })), [s]);
  const anzahl = { alle: laeufer.length, unterwegs: laeufer.filter(l => l.stand.art === 'unterwegs').length, imZiel: laeufer.filter(l => l.stand.art === 'im-ziel').length };
  const q = suche.trim().toLowerCase();
  const sichtbar = laeufer.filter(l => (filter === 'alle' || l.stand.art === filter) && (!q || l.p.name.toLowerCase().includes(q) || l.p.startnummer.padStart(2, '0').includes(q)));
  const zuletzt = zuletztImZiel(s);
  const letzte = zuletzt[0]?.teilnehmer;

  // Fortschritt: bei fester Zeit die abgelaufene Laufzeit, sonst der Anteil derer, die im Ziel sind
  const aktive = st.aktive?.length ?? 0;
  const imZiel = st.imZiel?.length ?? 0;
  const dauerMs = st.endeUm !== undefined && z.start !== null ? st.endeUm - z.start : 0;
  const anteil = art === 'zeit' ? (dauerMs ? Math.min(1, (jetzt - (z.start ?? jetzt)) / dauerMs) : 0) : aktive ? imZiel / aktive : 0;
  const rest = st.endeUm !== undefined ? Math.max(0, Math.ceil((st.endeUm - jetzt) / 1000)) : null;
  const soll = rundenSoll(regeln);
  const fuehrung = klassisch && art === 'runden' ? Math.min(soll, Math.max(0, ...Object.values(z.durchfahrten).map(sp => sp.length)) + 1) : null;
  const zahl = art === 'zeit' ? null : tx.imZiel(imZiel, aktive);

  async function nimmZurueck(teilnehmer: string, name: string) {
    const a = await s.eingabe({ art: 'zurueck', teilnehmer });
    if (a.ok) melde(tx.zurueckgenommen(name));
    else melde(t.rennen.nichtGezaehlt(name, t.rennen.grund[a.grund] ?? t.rennen.grundSonst), true);
  }

  async function beende() {
    const a = await s.eingabe({ art: 'ende' });
    setBeenden(false);
    if (!a.ok) melde(a.grund === 'offene-erfassungen' ? t.rennen.ende.offen : t.rennen.grund[a.grund] ?? t.rennen.grundSonst, true);
  }

  const unterwegs = nochUnterwegs(s);
  const e = t.rennen.ende;

  return (
    <main className="rc">
      <div className="rc-oben">
        <section className="rc-uhr">
          <div className="rl-zeile">{kopfZeile(regeln, st.runde)}</div>
          <div className="rc-uhr-zeile">
            <div className="rc-zeit" role="timer" aria-label={tx.rennzeit}>{fmtZeit(laufzeit)}</div>
            <div className="rc-stand">
              {zahl && <span><b>{zahl.zahl}</b> {zahl.rest}</span>}
              {fuehrung !== null && <span className="klein">{tx.fuehrung(fuehrung, soll)}</span>}
            </div>
          </div>
          <div className="rc-balken" aria-hidden="true"><div style={{ width: `${Math.round(anteil * 100)}%` }} /></div>
        </section>
        <section className="rc-eingabe">
          {rest !== null ? (
            <div className="rc-rest">
              <div><div className="rl-marke">{rest > 0 ? tx.noch : tx.abgelaufen}</div><div className="rc-rest-zeit">{fmtZeit(rest)}</div></div>
              <span>{tx.bis(uhrzeit(st.endeUm!))}</span>
            </div>
          ) : (
            <div className="rc-rest">
              <div><div className="rl-marke">{tx.zieleingabe}</div><div className="rc-eingabe-text">{tx.zieleingabeText}</div></div>
            </div>
          )}
          <div className="rc-eingabe-knoepfe">
            <button type="button" className="rc-nummer" onClick={oeffneNummer}><span>123</span>{tx.startnummer}</button>
          </div>
        </section>
      </div>

      <div className="rc-filter">
        <label className="rl-suche">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input aria-label={tx.suchen} placeholder={tx.suchen} value={suche} onChange={ev => setSuche(ev.target.value)} autoComplete="off" />
        </label>
        {([['alle', tx.filter.alle(anzahl.alle)], ['unterwegs', tx.filter.unterwegs(anzahl.unterwegs)], ['im-ziel', tx.filter.imZiel(anzahl.imZiel)]] as [Filter, string][])
          .filter(([f]) => f !== 'im-ziel' || art !== 'zeit')
          .map(([f, text]) => <button key={f} type="button" className="rc-filterknopf" aria-pressed={filter === f} onClick={() => setFilter(f)}>{text}</button>)}
      </div>

      <div className="rc-liste" role="list" aria-label={tx.liste}>
        {sichtbar.map(({ p, stand }) => (
          <div key={p.id} role="listitem">
            <button type="button" className={'rc-kachel ' + stand.art + (letzte === p.id ? ' zuletzt' : '') + (stand.offen ? ' offen' : '') + (stand.nichtSchneller ? ' langsamer' : '')}
              onClick={() => void erfasse(p.id, 'tippen')}>
              <span className="nr">{p.startnummer.padStart(2, '0')}</span>
              <span className="wer"><span className="name">{p.name}</span><span className="stand">{stand.text}</span></span>
            </button>
          </div>
        ))}
        {sichtbar.length === 0 && <p className="rc-leer">{tx.nichtsGefunden}</p>}
      </div>

      <div className="rc-unten">
        <div className="rc-zuletzt">
          <span className="rl-marke">{tx.zuletzt}</span>
          <div>
            {zuletzt.map((c, i) => (
              <button key={c.erfassung} type="button" className={i === 0 ? 'neu' : ''} aria-label={tx.zuruecknehmen(c.name)} onClick={() => void nimmZurueck(c.teilnehmer, c.name)}>
                <b>{c.name}</b><span>{c.zeit}</span><span className="pfeil" aria-hidden="true">↶</span>
              </button>
            ))}
          </div>
        </div>
        <button type="button" className="rl-knopf" onClick={() => setNachmeldung(true)}>{t.rennen.bereit.nachmeldung}</button>
        <button type="button" className="rl-knopf" onClick={leit.oeffneKorrektur}>{tx.korrekturAus}</button>
        {klassisch && <button type="button" className="rc-beenden" onClick={() => setBeenden(true)}>{tx.beenden}</button>}
      </div>

      {beenden && (
        <div className="rl-schleier">
          <section className="rc-frage" role="alertdialog" aria-modal="true" aria-labelledby="rc-frage-titel">
            <h2 id="rc-frage-titel">{e.titel}</h2>
            <p>
              {st.offen.length > 0 ? e.offen : unterwegs.length === 0 ? e.alleDa : (
                <><b>{e.unterwegs(unterwegs.length)}</b> {unterwegs.slice(0, 6).map(p => `${p.name} (${p.startnummer.padStart(2, '0')})`).join(', ')}{unterwegs.length > 6 ? ' …' : ''}. {e.folge}</>
              )}
            </p>
            <div>
              <button type="button" className="rl-knopf" onClick={() => setBeenden(false)}>{e.weiter}</button>
              <button type="button" className="rc-frage-ja" disabled={st.offen.length > 0} onClick={() => void beende()}>{e.beenden}</button>
            </div>
          </section>
        </div>
      )}
      {nachmeldung && <Nachmeldung leit={leit} onSchliessen={() => setNachmeldung(false)} />}
    </main>
  );
}
