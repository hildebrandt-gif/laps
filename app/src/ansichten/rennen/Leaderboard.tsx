/*
  Reiter „Leaderboard“ (design/screens: LiveNormal, LivePizza, LeaderboardPaceRace, PizzaErgebnis, Siegerehrung,
  LaeuferDetail; design/AENDERUNGEN.md Nr. 3, 11, Design-Check 2 und „Pace Race für die Beta“).
  Während des Rennens die Live-Tabelle des Formats – beim Classic Race und bei Pace Race mit der Ziel-Leiste,
  bei Pace Up mit dem Schalter „Vorläufige Plätze“, bei Pace Race mit demselben Kopf wie in Race Control. Nach dem Ende die Siegerehrung und, mit einem Tipp, der ganze Endstand.
  Antippen einer Zeile öffnet die Läufer-Details. Alle Zahlen kommen aus derselben Rennlogik wie Race Control.

  Seit Teilpaket 2.17: Im Classic Race steht die Rennzeit groß über der Tabelle (Aufbau wie der Kopf beim Pace Race).
  Gibt es im Event mehr als eine Wertung (heute „Gesamt · Kids“, später die Wertungsgruppen), wählt man oben, welche
  gezeigt wird – Tabelle, Podest, „Teilen“ und „Urkunden drucken“ folgen der Auswahl; es steht immer nur eine da.
*/
import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { dateiName, speichereDateien } from '../../app/datei';
import { leseDatum } from '../../app/datum';
import { bildSeiten, detail, ehrung, fuerWertung, hatAlleRunden, karten, schaetzEhrung, tabelle, wertungen, wertungMit, zielLeiste, WELLE_VOR } from '../../app/ergebnis';
import type { Ehrung, TabZeile, Tabelle, WertungsEintrag, Zelle } from '../../app/ergebnis';
import { aufloesung, zeitText, zielzeitFuerAlle } from '../../app/schaetzlauf';
import { spendeSicht } from '../../app/spendenlauf';
import type { RennenSicht } from '../../app/useRennen';
import { SCHMAL, useMedium } from '../../app/bildschirm';
import { erzeugeErgebnisBild } from '../../app/ergebnisBild';
import { erzeugeSpendenBild, spendenBild } from '../../app/spendenBild';
import { useApp } from '../../app/kontext';
import { wegZu } from '../../app/weg';
import { limitTeile, limitText, paceRacePause } from '../../app/rennanzeige';
import { welleFuer, wellenAnzeige } from '../../app/startanzeige';
import { useMeldung } from '../../design/bausteine';
import { aufloesungVon, fmtZeit, kannRausZurueck, limitFuer, mitAusscheiden, parseZeit, rundenSoll, sek, startartVon, stoppuhrEinzeln, takt, wertungsart, mitDurchfahrten, WELLEN_MAX } from '../../rennlogik';
import { t } from '../../texte/de';
import { restzeit } from '../../texte/de/startarten';
import { Umbuchen } from './Korrektur';
import type { Leitstand } from './Rennleitung';
import { ZeitenKnopf, useAufloesungSetzen } from './Schaetzlauf';
import { SpendenAbschluss, ZielBalken } from './Spendenlauf';
import './leaderboard.css';

const tx = t.ergebnis;
const ts = t.schaetzlauf;

/**
 * Auswahl der Wertung: bis drei Einträge als Knopfreihe, darüber als Auswahlliste. Gibt es nur eine Wertung, steht
 * sie nicht da. Neue Wertungen (Wertungsgruppen, Teilpaket 3.2) brauchen hier nichts – sie kommen über `wertungen`.
 */
function WertungWahl({ liste, wert, onWahl }: { liste: WertungsEintrag[]; wert: string; onWahl: (id: string) => void }) {
  if (liste.length < 2) return null;
  // bis drei Einträge als Umschalter – vier, wenn es „Gesamt“ und drei Wellen sind (design/startarten, Vorlagen „endstand“)
  const wenige = liste.length <= 3 || (liste.length === 4 && liste.slice(1).every(w => w.id.startsWith(WELLE_VOR)));
  if (!wenige) {
    return (
      <label className="lb-wertung-liste">
        <span>{tx.wertung.titel}</span>
        <select value={wert} onChange={ev => onWahl(ev.target.value)}>{liste.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
      </label>
    );
  }
  return (
    <div className="lb-umschalter lb-wertung" role="radiogroup" aria-label={tx.wertung.titel}>
      {liste.map(w => <button key={w.id} type="button" role="radio" aria-checked={w.id === wert} onClick={() => onWahl(w.id)}>{w.name}</button>)}
    </div>
  );
}

export function Leaderboard({ leit }: { leit: Leitstand }) {
  const { s } = leit;
  const { speicher } = useApp();
  const melde = useMeldung();
  const phase = s.st.phase;
  const beendet = phase === 'beendet';
  const paceUp = s.rennen.regeln.format === 'pace-up';
  const paceRace = mitAusscheiden(s.rennen.regeln.format);
  // Welche Wertung gezeigt wird: voreingestellt „Gesamt“; alles darunter rechnet mit `sw`, dem Rennen aus Sicht dieser Wertung.
  const [wertungId, setWertungId] = useState('gesamt');
  // Schätzlauf: Bis zur Auflösung gibt es keine Plätze – also auch keine Auswahl der Wertung. Aufgelöst wird die Gesamtwertung,
  // die übrigen Wertungen stehen danach über die Auswahl bereit.
  const schaetzlauf = s.rennen.regeln.format === 'schaetzlauf';
  // Spendenlauf: keine Plätze, kein Podest – nach dem Ende der Abschluss „Gemeinsam erlaufen“ statt der Siegerehrung
  const spendenlauf = s.rennen.regeln.format === 'spendenlauf';
  const stufe = aufloesung(s);
  const aufgeloest = stufe.stand === 'fertig';
  const setzeAufloesung = useAufloesungSetzen(leit);
  // Mit dem letzten „Platz aufdecken“ und mit „Alle zeigen“ springt die Seite nach oben, damit „… gewinnt!“ zu sehen ist
  // (auf dem Smartphone blieb sie sonst unten stehen)
  const warAufgeloest = useRef(aufgeloest);
  useEffect(() => {
    if (aufgeloest && !warAufgeloest.current) window.scrollTo(0, 0);
    warAufgeloest.current = aufgeloest;
  }, [aufgeloest]);
  const wertung = wertungMit(s, aufgeloest ? wertungId : 'gesamt');
  const sw = fuerWertung(s, wertung);
  const mehrereWertungen = aufgeloest && wertungen(s).length > 1;
  // Spendenlauf: Die Auswahl „Alle · 3a · 3b“ steht während des Laufs im Kopf neben der Uhr, sonst über der Liste
  const wahl = aufgeloest ? <WertungWahl liste={wertungen(s)} wert={wertung.id} onWahl={setWertungId} /> : null;
  // Nach dem Ende zuerst die Siegerehrung; mit einem Tipp zum ganzen Endstand und zurück.
  const [ehrungAn, setEhrung] = useState(true);
  const [gewaehlt, setGewaehlt] = useState<string | null>(null);
  // Ergebnisseite: „Endstand“ oder „Alle Runden“ (alle Rundenzeiten aller Personen)
  const [alleRunden, setAlleRunden] = useState(false);
  const tab = tabelle(sw, beendet && alleRunden, leit.zeiten);
  // Spendenlauf: Runden und gemeinsame Summe der gezeigten Auswahl („Alle“ oder eine Gruppe); das Ziel gilt nur für alle
  const spende = spendenlauf ? spendeSicht(sw, sw.W.zeilen, !wertung.auswahl) : null;
  const spendeText = spende && <>{t.spendenlauf.stand.runden(spende.stand.runden)}<span className="spl-betrag">{spende.betrag}</span>{t.spendenlauf.stand.erlaufen}</>;

  async function teile() {
    try {
      const tag = leseDatum(s.daten.event.datum);
      const wann = tag ? tag.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
      // alle Teilnehmer: bei mehr als zehn Personen mehrere Bilder, die zusammen ins Teilen-Menü gehen
      // das Ergebnisbild zeigt die gewählte Wertung und nennt sie, wenn es nicht „Gesamt“ ist
      const unter = [wann, s.daten.event.ort.trim()].filter(Boolean).join(' · ');
      const name = dateiName(tx.bild.datei, s.daten.event.name, new Date(), 'png');
      const dateien: { name: string; blob: Blob }[] = [];
      if (spendenlauf) {
        // Spendenlauf: ein Bild mit der gemeinsamen Summe, ohne Namen; der Spendenlink geht zusätzlich als antippbarer Text mit
        const link = s.daten.event.spendenlink?.trim() ?? '';
        dateien.push({ name, blob: await erzeugeSpendenBild(spendenBild(s, unter)) });
        await speichereDateien(dateien, link ? { text: t.spendenlauf.qr.teilenText(link) } : undefined);
        melde(tx.ende.geteilt(1));
        return;
      }
      const seiten = bildSeiten(sw, unter, wertung.auswahl ? wertung.name : '');
      for (const seite of seiten) dateien.push({ name: seiten.length > 1 ? name.replace(/\.png$/, `-${seite.seite}.png`) : name, blob: await erzeugeErgebnisBild(seite) });
      await speichereDateien(dateien);
      melde(tx.ende.geteilt(dateien.length));
    } catch { melde(tx.ende.teilenFehler, true); }
  }

  const fenster = gewaehlt && <LaeuferDetail leit={leit} sicht={sw} id={gewaehlt} aufgeloest={aufgeloest} onSchliessen={() => setGewaehlt(null)} />;
  // „Urkunden drucken“ öffnet die Urkunden der gewählten Wertung
  const urkunden = wegZu.eventUrkunden(s.id, undefined, wertung.auswahl ? wertung.id : undefined);

  // Schätzlauf, die Auflösung läuft: Platz für Platz von hinten nach vorn, das Podest zum Schluss
  if (stufe.stand === 'laeuft') {
    return <Aufdecken e={schaetzEhrung(s, stufe)} naechster={stufe.naechster} onAufdecken={() => void setzeAufloesung(stufe.naechster ?? 1)} onAlle={() => void setzeAufloesung(1)} onZurueck={stufe.zurueck === null ? undefined : () => void setzeAufloesung(stufe.zurueck)} />;
  }

  if (beendet && spendenlauf && ehrungAn) return <SpendenAbschluss s={s} onRunden={() => setEhrung(false)} onTeilen={() => void teile()} />;

  if (beendet && aufgeloest && ehrungAn) return <><Siegerehrung sicht={sw} wahl={wahl} urkunden={urkunden} onEndstand={() => setEhrung(false)} onTeilen={() => void teile()} />{fenster}</>;

  if (beendet && aufgeloest) {
    const k = karten(sw);
    const breit = alleRunden && hatAlleRunden(s);
    return (
      <main className="lb ende">
        {/* Kopf: links der Umschalter, rechts die Aktionen – einzeilig, nicht am Seitenende („Rückmeldungen nach Teilpaket 2.5“) */}
        <div className="lb-kopf-ende">
          <div className="lb-kopf-links">
            {/* oben links eine Ebene zurück: zur Siegerehrung, aus der man hierher kam („Zurück-Wege“) */}
            <button type="button" className="lb-zurueck" onClick={() => setEhrung(true)}>‹ {spendenlauf ? t.spendenlauf.abschluss.zurueck : tx.ende.siegerehrung}</button>
            {hatAlleRunden(s) && (
              <div className="lb-umschalter" role="radiogroup" aria-label={tx.ende.ansicht.titel}>
                <button type="button" role="radio" aria-checked={!alleRunden} onClick={() => setAlleRunden(false)}>{tx.ende.ansicht.endstand}</button>
                <button type="button" role="radio" aria-checked={alleRunden} onClick={() => setAlleRunden(true)}>{tx.ende.ansicht.alleRunden}</button>
              </div>
            )}
            {wahl}
          </div>
          <div className="lb-aktionen">
            {spendenlauf
              ? <a className="lb-haupt" href={wegZu.eventAbrechnung(s.id)}>{t.spendenlauf.abschluss.abrechnung}</a>
              : <a className="lb-haupt" href={urkunden}>{tx.ende.urkundenAlle}</a>}
            <button type="button" className="rl-knopf" onClick={() => void teile()}>{tx.ende.teilen}</button>
          </div>
        </div>
        <div className={'lb-spalten' + (breit ? ' breit' : '')}>
          <div className="lb-haupt-spalte">
            <Tafel tab={tab} endstand kompakt={!alleRunden} onZeile={setGewaehlt} />
          </div>
          <aside className="lb-seite">
            {/* Die hervorgehobene Sieger-Karte gehört zum Endstand, nicht zu „Alle Runden“. */}
            {/* Spendenlauf: statt einer Sieger-Karte die gemeinsame Summe der gezeigten Auswahl */}
            {spende && (
              <section className="lb-karte spl-seite">
                <div className="lb-marke">{wertung.auswahl ? wertung.name : t.spendenlauf.abschluss.karte.marke}</div>
                <div className="lb-karte-name spl-betrag">{spende.betrag}</div>
                <div className="lb-karte-text">{t.spendenlauf.abschluss.karte.text(spende.stand.runden, spende.distanz)}</div>
              </section>
            )}
            {!breit && !spendenlauf && (
              <section className={'lb-sieg' + (k.sieg ? '' : ' ohne')}>
                <div className="lb-marke">{k.sieg ? tx.ende.sieg : tx.ende.keinSieg}</div>
                <div className="lb-sieg-name">{k.sieg ? k.sieg.namen.join(' · ') : ''}</div>
                <div className="lb-sieg-text">{k.sieg ? k.sieg.text : tx.ende.keinSiegText}</div>
              </section>
            )}
            {/* Der Präzisionspreis ist ein Preis des ganzen Rennens: Er steht bei „Gesamt“. */}
            {k.praezision && !wertung.auswahl && (
              <section className="lb-karte">
                <div className="lb-marke">{tx.ende.praezisionspreis}</div>
                <div className="lb-karte-name">{k.praezision.namen.join(' · ')}</div>
                <div className="lb-karte-text">{k.praezision.text}</div>
              </section>
            )}
            {/* Schätzlauf: die schnellste gelaufene Zeit – eine Auszeichnung, kein Platz */}
            {k.schnellste && (
              <section className="lb-karte" aria-label={ts.aufloesung.schnellste}>
                <div className="lb-marke">{ts.aufloesung.schnellste}</div>
                <div className="lb-karte-name">{k.schnellste.namen.join(' · ')}</div>
                <div className="lb-karte-text">{k.schnellste.text}</div>
              </section>
            )}
          </aside>
        </div>
        {fenster}
      </main>
    );
  }

  const laeuft = phase === 'laeuft';
  const leiste = zielLeiste(s);
  const v = tx.vorlaeufig;
  // Classic Race im Rennen: die Rennzeit groß, daneben Format und Strecke und „8 von 14 im Ziel“ (Teilpaket 2.17 Nr. 8)
  const uhr = laeuft && !paceUp && !paceRace && s.z.start !== null;
  const art = wertungsart(s.rennen.regeln);
  const imZiel = art === 'zeit' ? tab.infoFett : tx.info.imZiel(s.st.imZiel?.length ?? 0, s.st.aktive?.length ?? 0);
  const zielzeit = zielzeitFuerAlle(s);
  // Wellenstart: die Uhr der zuletzt gestarteten Welle, die älteren klein daneben; gewertet wird nach Netto-Zeit –
  // solange jemand unterwegs ist oder wartet, sind die Plätze vorläufig
  const wa = wellenAnzeige(s, leit.jetzt, leit.zeiten);
  const uhrStart = wa?.aktuell?.start ?? s.z.start ?? leit.jetzt;
  const tw = t.startarten;
  const wellenUhren = wa && laeuft && (wa.aktuell || wa.naechste) && (
    <div className="lb-wellen">
      {wa.aktuell && <span className="lb-welle aktuell">{tw.rennen.kopf(wa.aktuell.nr)}</span>}
      {wa.aeltere.map(w => <span key={w.nr} className="lb-welle" role="timer" aria-label={leit.zeiten ? tw.rennen.ansage.uhr(w.nr, w.uhr) : tw.rennen.ansage.verdeckt(w.nr)}>{tw.rennen.aeltere(w.nr)} <b>{w.uhr}</b></span>)}
      {wa.naechste && <span className="lb-welle wartet">{wa.naechste.inSek !== null ? <>{tw.rennen.startetIn(wa.naechste.nr)} <b role="timer">{restzeit(wa.naechste.inSek)}</b></> : tw.rennen.wartetNochKurz(wa.naechste.nr)}</span>}
      {art !== 'zeit' && (wa.wartet > 0 || (s.st.aktive?.length ?? 0) > (s.st.imZiel?.length ?? 0)) && <span className="lb-welle vorlaeufig" title={tw.ergebnis.vorlaeufigText}>{tw.ergebnis.vorlaeufig}</span>}
    </div>
  );
  // Einzelstart: keine gemeinsame Uhr – groß steht, wie viele schon gestartet sind („3 von 6“)
  const te = tw.rennen.einzeln;
  const einzeln = laeuft && startartVon(s.rennen.regeln) === 'einzeln';
  const amStartZahl = s.st.amStart?.length ?? 0, aktivZahl = s.st.aktive?.length ?? 0;
  const von = einzeln && <div className="lb-pr-zeit lb-von" role="status" aria-label={te.vonLang(aktivZahl - amStartZahl, aktivZahl)}>{te.von(aktivZahl - amStartZahl, aktivZahl)}</div>;
  const einzelnStand = einzeln && (
    <div className="lb-wellen">
      {amStartZahl > 0 && <span className="lb-welle">{te.amStartZahl(amStartZahl)}</span>}
      {art !== 'zeit' && aktivZahl > (s.st.imZiel?.length ?? 0) && <span className="lb-welle vorlaeufig" title={tw.ergebnis.vorlaeufigText}>{tw.ergebnis.vorlaeufig}</span>}
    </div>
  );
  return (
    <main className="lb">
      {schaetzlauf && phase !== 'bereit' ? (
        // Schätzlauf bis zur Auflösung: die Uhr verdeckt („••:••“) oder in Lila, daneben der Knopf „Zeiten zeigen“;
        // nach dem Ende statt der Uhr „Auflösung starten“
        <section className="lb-pr lb-uhr sl-uhr">
          {von || laeuft && (leit.zeiten
            ? <div className="lb-pr-zeit sichtbar" role="timer" aria-label={tx.rennzeit}>{fmtZeit(Math.max(0, sek(leit.jetzt - uhrStart)))}</div>
            : <div className="lb-pr-zeit verdeckt" role="img" aria-label={ts.control.uhrVerdecktLang}>{ts.control.uhrVerdeckt}</div>)}
          <div className="lb-pr-text">
            <span>{tab.info}{zielzeit !== null ? ' · ' + ts.control.zielzeit(zeitText(zielzeit)) : ''}</span>
            <b>{imZiel}</b>
            {wellenUhren}{einzelnStand}
          </div>
          <div className="sl-knoepfe">
            <ZeitenKnopf eventId={s.id} an={leit.zeiten} />
            {beendet && <button type="button" className="sl-starten" onClick={() => void setzeAufloesung(stufe.anfang)}>{ts.ende.starten}</button>}
          </div>
        </section>
      ) : uhr ? (
        <section className="lb-pr lb-uhr">
          {von || <div className="lb-pr-zeit" role="timer" aria-label={tx.rennzeit}>{fmtZeit(Math.max(0, sek(leit.jetzt - uhrStart)))}</div>}
          <div className="lb-pr-text">
            <span>{tab.info}</span>
            {/* feste Rundenzahl: der Hinweis auf die vorläufigen Plätze bleibt stehen */}
            {spendeText ? <b>{spendeText}</b> : art === 'runden' ? <span><b>{imZiel}</b> · {tab.infoFett}</span> : <b>{imZiel}</b>}
            {wellenUhren}{einzelnStand}
          </div>
          {spende?.ziel && <div className="spl-kopf-ziel"><ZielBalken ziel={spende.ziel} /><span>{spende.ziel.erreicht ? t.spendenlauf.live.zielErreicht(spende.ziel.text) : t.spendenlauf.live.ziel(spende.ziel.text)}</span></div>}
          {wahl}
        </section>
      ) : paceUp && phase !== 'bereit' ? (
        <div className="lb-hinweis">
          {laeuft && s.optionen.vorlaeufig && <span className="lb-hinweis-marke">{v.marke}</span>}
          <span className="lb-hinweis-text">{!laeuft ? v.textPause : s.optionen.vorlaeufig ? v.text((s.st.runde ?? 0) + 1) : v.textAus}</span>
          <span className="lb-schalter-feld">{v.schalter}
            <button type="button" className="lb-schalter" role="switch" aria-checked={s.optionen.vorlaeufig} aria-label={v.schalterLang}
              onClick={() => void speicher.optionenAendern(s.id, { vorlaeufig: !s.optionen.vorlaeufig }).then(s.neuLaden)}><span /></button>
          </span>
        </div>
      ) : paceRace && phase !== 'bereit' ? (
        <PaceRaceKopf leit={leit} />
      ) : (
        <div className="lb-info"><span>{tab.info} · <b>{phase !== 'bereit' && spendeText ? spendeText : tab.infoFett}</b></span></div>
      )}
      {/* außerhalb des großen Kopfs steht die Auswahl der Wertung in einer eigenen Zeile über der Tabelle */}
      {!uhr && mehrereWertungen && <div className="lb-wertung-zeile">{wahl}</div>}
      <Tafel tab={tab} onZeile={setGewaehlt} />
      {!paceUp && laeuft && s.optionen.zielLeiste && (
        <div className="lb-leiste">
          <span className="rl-marke">{tx.zielLeiste.titel}</span>
          <div className="lb-leiste-knoepfe">
            {leiste.map(p => {
              const nummer = p.startnummer.padStart(2, '0');
              return <button key={p.id} type="button" aria-label={tx.zielLeiste.knopf(nummer, p.name)} onClick={() => void leit.erfasse(p.id, 'tippen')}><span>{nummer}</span> {p.name}</button>;
            })}
          </div>
          {s.optionen.nummer && <button type="button" className="lb-123" aria-label={tx.zielLeiste.nummerLang} onClick={leit.oeffneNummer}>{tx.zielLeiste.nummer}</button>}
        </div>
      )}
      {fenster}
    </main>
  );
}

/**
 * Pace Race: über der Tabelle derselbe Kopf wie in Race Control (design/screens/LeaderboardPaceRace). Läuft eine Runde,
 * steht groß die Zeit bis zum Zielschluss mit Limit und Tempo; in der Pause die Bilanz der Runde, das nächste Limit
 * und der Knopf „Runde n starten“.
 */
function PaceRaceKopf({ leit }: { leit: Leitstand }) {
  const { s, jetzt } = leit;
  const { st } = s;
  const regeln = s.rennen.regeln;
  const p = tx.paceRace;
  const pr = t.rennen.paceRace;
  const ruht = paceRacePause(s);
  // Last One Standing: Solange der Start im Takt geplant ist, steht hier die Zeit bis dahin statt des Startknopfs.
  const tk = takt(s.rennen, jetzt);
  if (ruht) {
    const naechste = st.naechste ?? ruht.runde + 1;
    const teile = limitTeile(regeln, st.naechstesLimit ?? limitFuer(regeln, naechste), true);
    return (
      <section className="lb-pr ruht">
        <div className="lb-pr-text">
          <span className="lb-pr-marke">{p.abgeschlossen(ruht.runde + 1)} <span role="timer">{fmtZeit(Math.max(0, sek(jetzt - ruht.seit)))}</span></span>
          <b className="lb-pr-bilanz">{pr.pause.bilanz(ruht.weiter, ruht.raus)}</b>
        </div>
        <div className="lb-pr-neben">
          <span className="lb-pr-marke leise">{p.naechste}</span>
          <span>{teile.vor}<b>{teile.limit}</b>{teile.nach}</span>
        </div>
        {tk.art === 'geplant' || tk.art === 'faellig' ? (
          <div className="lb-pr-neben lb-pr-takt">
            <span className="lb-pr-marke">{t.rennen.los.startetIn(naechste + 1)}</span>
            <b role="timer" aria-label={t.rennen.los.startUhr}>{fmtZeit(Math.max(0, Math.ceil((tk.um - jetzt) / 1000)))}</b>
          </div>
        ) : <button type="button" className="lb-pr-starten" onClick={leit.starte}>{pr.pause.starten(naechste + 1)}</button>}
      </section>
    );
  }
  const r = st.runde ?? 0;
  const limit = st.limit ?? limitFuer(regeln, r);
  const rest = st.zielschlussUm !== undefined ? Math.max(0, Math.ceil((st.zielschlussUm - jetzt) / 1000)) : 0;
  const laufzeit = Math.max(0, sek(jetzt - (s.z.runden[r]?.start ?? jetzt)));
  const teile = limitTeile(regeln, limit);
  const imZiel = t.rennen.control.imZiel(st.imZiel?.length ?? 0, st.aktive?.length ?? 0);
  return (
    <section className={'lb-pr' + (rest <= 10 ? ' knapp' : '')}>
      <div className="lb-pr-zeit" role="timer" aria-label={pr.zielschluss}>{fmtZeit(rest)}</div>
      <div className="lb-pr-text">
        <span className="lb-pr-marke">{rest === 0 && st.offen.length > 0 ? pr.wartet : p.bis(r + 1)}</span>
        <span>{teile.vor}<b>{teile.limit}</b>{teile.nach} · {p.rundenzeit} <b>{fmtZeit(Math.min(laufzeit, limit))}</b></span>
      </div>
      <div className="lb-pr-neben">
        <span><b>{imZiel.zahl}</b> {imZiel.rest}</span>
        <span className="klein">{p.danach(r + 2, limitText(regeln, limitFuer(regeln, r + 1)))}</span>
      </div>
    </section>
  );
}

/**
 * Die Tabelle. Beim Querscrollen bleiben Platz, Name und Startnummer stehen; ist sie breiter als der Bildschirm, zeigt
 * rechts ein Verlauf mit „Wischen für mehr ›“, dass es weitergeht. Hat sie nur eine Wertspalte, passt sie auf dem
 * Smartphone immer ohne Wischen (Rückmeldung zu 2.18 vom 13.12.2026). Der Endstand passt auf dem Smartphone ohne Wischen:
 * Die Hauptzahl (z. B. Wertung) steht rechts, die übrigen Werte klein unter dem Namen (design/AENDERUNGEN.md).
 */
function Tafel({ tab: roh, endstand, kompakt, onZeile }: { tab: Tabelle; endstand?: boolean; kompakt?: boolean; onZeile: (id: string) => void }) {
  const schmal = useMedium(SCHMAL);
  // Smartphone, Tabelle mit eigenen Spalten (Schätzlauf: „29:00 → 28:56“ und die Abweichung): nichts verschwindet seitlich
  const eigene = schmal && !!roh.schmal;
  const tab: Tabelle = eigene ? { ...roh, spalten: roh.schmal!.spalten, zeilen: roh.zeilen.map(z => ({ ...z, zellen: roh.schmal!.zellen[z.id] ?? z.zellen })) } : roh;
  const knapp = !!kompakt && schmal && !eigene && tab.spalten.length > 1;
  // Smartphone während des Rennens (Pace Race): von den Rundenspalten nur die neueste – sie passt ohne Wischen neben Platz, Name und Runden
  const neueste = tab.spalten.map(sp => !!sp.nurBreit).lastIndexOf(true);
  const gezeigt = tab.spalten.map((sp, i) => i).filter(i => !(schmal && !endstand && tab.spalten[i]!.nurBreit && i !== neueste));
  const zelle = (c: Zelle) => (c.unter !== undefined ? <><b>{c.text}</b><span>{c.unter}</span></> : c.text);
  // Smartphone, Pace Race im Rennen: Platz, Name, die neueste Runde und die Rundenzahl passen ohne Wischen
  const eng = schmal && !endstand && !!tab.zweizeilig;
  // Smartphone, nur eine Wertspalte (Classic Race über eine Strecke: „Zielzeit“): passt ohne Wischen in die Breite
  const eine = schmal && !knapp && !eng && !eigene && gezeigt.length === 1;
  const rollen = useRef<HTMLDivElement>(null);
  const [mehr, setMehr] = useState(false);
  useEffect(() => {
    const el = rollen.current;
    if (!el) return;
    const pruefe = () => setMehr(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
    pruefe();
    el.addEventListener('scroll', pruefe, { passive: true });
    const beobachter = new ResizeObserver(pruefe);
    beobachter.observe(el);
    if (el.firstElementChild) beobachter.observe(el.firstElementChild);
    return () => { el.removeEventListener('scroll', pruefe); beobachter.disconnect(); };
  }, [tab, knapp, eine]);

  // die Hauptspalte: die mit der großen Zahl (Wertung, Gesamt, Runden …), sonst die letzte
  const gross = tab.zeilen.map(z => z.zellen.findIndex(c => c.art?.includes('gross'))).find(i => i >= 0);
  const haupt = gross ?? tab.spalten.length - 1;
  const spalten = knapp
    ? '30px minmax(0, 1fr) auto'
    : eine ? '40px minmax(0, 1fr) auto'
    : eigene ? `30px minmax(0, 1fr) ${tab.spalten.map(sp => sp.breite).join(' ')}`
    : eng ? `36px minmax(96px, 1.6fr) ${gezeigt.map(i => (tab.spalten[i]!.nurBreit ? 'minmax(84px, 1fr)' : '58px')).join(' ')}`
    : `${endstand ? '48px' : '60px'} minmax(150px, 1fr) ${gezeigt.map(i => tab.spalten[i]!.breite).join(' ')}`;
  const platz = (z: TabZeile) => (
    <b className="lb-platz lb-fest eins">
      {z.platz}
      {z.wechsel ? <span className={'lb-wechsel ' + (z.wechsel > 0 ? 'hoch' : 'runter')} role="img" aria-label={tx.wechsel.lang(z.wechsel)}>{tx.wechsel.kurz(z.wechsel)}</span> : null}
    </b>
  );
  return (
    <section className={'lb-tafel' + (endstand ? ' endstand' : '') + (knapp ? ' knapp' : '') + (mehr ? ' mehr' : '') + (tab.zweizeilig ? ' zweizeilig' : '') + (eng ? ' eng' : '') + (eine ? ' eine' : '') + (eigene ? ' eigene' : '') + (tab.ohnePlaetze ? ' ohne-plaetze' : '')} aria-label={tx.liste}>
      <div className="lb-rollen" ref={rollen}>
        <div className="lb-kopfzeile" style={{ gridTemplateColumns: spalten }}>
          <span className="lb-fest eins">{tab.ohnePlaetze ? tab.platzTitel : endstand ? tx.spalten.platzEnde : tab.platzTitel ?? tx.spalten.platz}</span>
          <span className="lb-fest zwei">{tx.spalten.name}</span>
          {knapp
            ? <span className="rechts">{tab.spalten[haupt]?.titel}</span>
            : gezeigt.map(i => tab.spalten[i]!).map(sp => <span key={sp.titel} className={(sp.rechts ? 'rechts' : '') + (sp.laeuft ? ' laeuft' : '')}>{sp.titel}{sp.unter && <span className="lb-kopf-unter">{sp.unter}</span>}</span>)}
        </div>
        {tab.zeilen.map(z => {
          const klasse = 'lb-zeile ' + z.rang + (z.matt ? ' matt' : '');
          // ohne Plätze (Spendenlauf): vorn steht schon die Startnummer – neben dem Namen auf dem Smartphone klein die Gruppe
          const nummer = tab.ohnePlaetze ? [schmal ? z.nr : '', z.zusatz ?? ''].filter(Boolean).join(' · ') : z.zusatz ? `${z.nr} · ${z.zusatz}` : z.nr;
          if (knapp) {
            const hauptZelle = z.zellen[haupt];
            const neben = z.zellen.map((c, i) => ({ c, sp: tab.spalten[i] })).filter(({ c, sp }, i) => i !== haupt && c.text && !sp?.nurBreit);
            return (
              <button key={z.id} type="button" className={klasse} style={{ gridTemplateColumns: spalten }} onClick={() => onZeile(z.id)}>
                {platz(z)}
                <span className="lb-name lb-fest zwei">
                  <span className="lb-name-zeile"><b>{z.name}</b><span>{nummer}</span></span>
                  {neben.length > 0 && <span className="lb-neben">{neben.map(({ c, sp }, i) => <span key={i} className={c.art ?? ''}>{sp ? `${sp.titel} ` : ''}{c.text}</span>)}</span>}
                </span>
                {hauptZelle ? <span className={'lb-zelle ' + (hauptZelle.art ?? '') + (hauptZelle.unter !== undefined ? ' zwei' : '')}>{zelle(hauptZelle)}</span> : <span />}
              </button>
            );
          }
          return (
            <button key={z.id} type="button" className={klasse} style={{ gridTemplateColumns: spalten }} onClick={() => onZeile(z.id)}>
              {platz(z)}
              <span className="lb-name lb-fest zwei"><b>{z.name}</b><span>{nummer}</span></span>
              {gezeigt.map(i => z.zellen[i]!).map((c, i) => <span key={i} className={'lb-zelle ' + (c.art ?? '') + (c.unter !== undefined ? ' zwei' : '')}>{zelle(c)}</span>)}
            </button>
          );
        })}
      </div>
      {mehr && <span className="lb-wischen" aria-hidden="true">{tx.wischen}</span>}
      {(endstand || tab.fussImmer) && tab.fuss && <div className="lb-fuss">{tab.fuss}</div>}
    </section>
  );
}

const stufenFarbe = (platz: number): string => (platz === 1 ? 'gold' : platz === 2 ? 'silber' : platz === 3 ? 'bronze' : 'sonst');

/**
 * Siegerehrung: Podest mit den Plätzen 1 bis 3 (Gleichstände gemeinsam auf einer Stufe) und die weiteren Plätze –
 * immer genau ein Podest, das der gewählten Wertung. Die Auswahl steht oben über dem Titel.
 */
function Siegerehrung({ sicht, wahl, urkunden, onEndstand, onTeilen }: { /** das Rennen aus Sicht der gewählten Wertung */ sicht: RennenSicht; wahl: ReactNode; urkunden: string; onEndstand: () => void; onTeilen: () => void }) {
  const e = ehrung(sicht);
  const h = tx.ehrung;
  return (
    <main className="se">
      <section className="se-links">
        {wahl}
        <div className="se-kopf">
          <div className="se-marke">{e.kopf}</div>
          <h1>{e.titel}</h1>
          <p>{e.zeile}</p>
        </div>
        <Podest e={e} />
      </section>
      <aside className="se-seite">
        <section className="lb-karte se-weitere">
          {e.weitere.length > 0 && <h2 className="lb-marke">{h.weitere}</h2>}
          <Weitere e={e} />
          <button type="button" className="se-endstand" onClick={onEndstand}>{h.endstand}</button>
        </section>
        {/* Schätzlauf: die schnellste gelaufene Zeit – eine Auszeichnung, kein Platz */}
        {e.schnellste && (
          <section className="lb-karte se-schnellste" aria-label={ts.aufloesung.schnellste}>
            <div className="lb-marke">{ts.aufloesung.schnellste}</div>
            <div><span className="name">{e.schnellste.namen.join(' · ')}</span><b>{e.schnellste.zeit}</b></div>
          </section>
        )}
        <a className="se-haupt" href={urkunden}>{tx.ende.urkunden}</a>
        <div className="se-knoepfe">
          <button type="button" className="rl-knopf" onClick={onTeilen}>{tx.ende.teilen}</button>
          <a className="rl-knopf" href={wegZu.events}>{tx.ende.uebersicht}</a>
        </div>
      </aside>
    </main>
  );
}

/** Podest der Siegerehrung. Schätzlauf während der Auflösung: Was noch nicht aufgedeckt ist, zeigt „?“ und „••:••“. */
function Podest({ e }: { e: Ehrung }) {
  const h = tx.ehrung;
  return (
    <div className="se-podest" role="list" aria-label={h.podest} style={{ gridTemplateColumns: e.stufen.map(st => `minmax(0, ${1 + 0.35 * (Math.max(1, st.personen.length) - 1)}fr)`).join(' ') }}>
      {e.stufen.map(st => (
        <div key={st.platz} role="listitem" aria-label={st.verdeckt ? ts.aufloesung.verdecktLang(st.platz) : h.platz(st.platz)} className={'se-stufe platz-' + Math.min(3, st.platz) + (st.verdeckt ? ' verdeckt' : '')}>
          <span className={'se-kreis ' + stufenFarbe(st.platz)}>{st.platz}</span>
          <div className="se-personen">
            {st.verdeckt ? <span><b aria-hidden="true">{ts.aufloesung.verdeckt}</b></span> : st.personen.map(p => <span key={p.name}><b>{p.name}</b>{p.text && <span>{p.text}</span>}</span>)}
          </div>
          <div className={'se-block ' + stufenFarbe(st.platz)}>
            <span className="se-gross" aria-hidden={st.verdeckt || undefined}>{st.verdeckt ? ts.control.uhrVerdeckt : st.gross}{st.einheit && <span> {st.einheit}</span>}</span>
            {st.hinweis && <span className="se-hinweis">{st.hinweis}</span>}
          </div>
        </div>
      ))}
    </div>
  );
}

const Weitere = ({ e }: { e: Ehrung }) => <>{e.weitere.map(w => <div key={w.name + w.platz}><b>{w.platz ?? tx.zelle.keine}</b><span className="name">{w.name}</span><span className="wert">{w.text}</span></div>)}</>;

/**
 * Schätzlauf, Auflösung (Vorlage „aufdecken“): ein Tipp pro Platz, von hinten nach vorn; daneben „Alle zeigen“ und
 * „Einen Platz zurück“. Der Stand ist gespeichert – nach dem Neuladen geht es beim selben Platz weiter.
 */
function Aufdecken({ e, naechster, onAufdecken, onAlle, onZurueck }: { e: Ehrung; naechster: number | null; onAufdecken: () => void; onAlle: () => void; onZurueck?: () => void }) {
  const x = ts.aufloesung;
  return (
    <main className="se sl-aufdecken">
      <section className="se-links">
        <div className="se-kopf">
          <div className="se-marke">{e.kopf}</div>
          <h1>{e.titel}</h1>
          <p>{e.zeile}</p>
        </div>
        <Podest e={e} />
      </section>
      <aside className="se-seite">
        <section className="lb-karte se-weitere" aria-label={x.schon}>
          <h2 className="lb-marke">{x.schon}</h2>
          {e.weitere.length ? <Weitere e={e} /> : <p>{x.nochNichts}</p>}
        </section>
        <button type="button" className="se-haupt" onClick={onAufdecken}>{x.aufdecken(naechster ?? 1)}</button>
        <div className="se-knoepfe">
          <button type="button" className="rl-knopf" onClick={onAlle}>{x.alleZeigen}</button>
          <button type="button" className="rl-knopf" disabled={!onZurueck} onClick={onZurueck}>{x.zurueck}</button>
        </div>
      </aside>
    </main>
  );
}

/**
 * Läufer-Details: alle Runden einer Person, bestätigte und die vorläufige klar unterschieden. Jede Runde lässt sich
 * antippen und korrigieren (Zeit ändern, löschen, umbuchen); alles Abhängige wird danach neu berechnet.
 */
export function LaeuferDetail({ leit, sicht, id, aufgeloest, onSchliessen }: { leit: Leitstand; /** das Rennen aus Sicht der gewählten Wertung: Der Platz im Fenster ist der aus der Tabelle */ sicht: RennenSicht; id: string; /** Schätzlauf: Ist die Auflösung gezeigt? (sonst immer) */ aufgeloest: boolean; onSchliessen: () => void }) {
  const { s } = leit;
  const melde = useMeldung();
  const titelId = useId();
  const ref = useRef<HTMLElement>(null);
  const [umbuchen, setUmbuchen] = useState(false);
  const schmal = useMedium(SCHMAL);
  useEffect(() => {
    const taste = (e: KeyboardEvent) => { if (e.key === 'Escape' && !umbuchen) onSchliessen(); };
    document.addEventListener('keydown', taste);
    return () => document.removeEventListener('keydown', taste);
  }, [onSchliessen, umbuchen]);
  useEffect(() => { ref.current?.focus(); }, []);
  const d = detail(sicht, id, leit.zeiten);
  const x = tx.detail;
  const k = t.rennen.korrektur;
  // Welche Runde korrigiert wird (0 = erste); ohne Auswahl die zuletzt erfasste
  const [wahl, setWahl] = useState<number | null>(null);
  const [zeit, setZeit] = useState<string | null>(null);
  if (!d) return null;
  const p = d.teilnehmer;
  const regeln = s.rennen.regeln;
  const paceUp = regeln.format === 'pace-up';
  const klassisch = mitDurchfahrten(regeln.format);
  const strecke = klassisch && rundenSoll(regeln) === 1;
  // Stoppuhr: Die Zeilen heißen „D1 · Runde 1“, es gibt kein „aufgegeben“ und keine Urkunde
  const stoppuhr = regeln.format === 'stoppuhr';
  const sp = t.stoppuhr.person;
  const raus = s.z.raus[p.id] !== undefined;
  const imZiel = klassisch && (s.z.durchfahrten[p.id]?.length ?? 0) >= rundenSoll(regeln);
  // Pace Race: Wer am Zeitlimit ausgeschieden ist, kann nicht mehr aufgeben.
  const ausgeschieden = !!s.W.zeilen.find(zeile => zeile.teilnehmer.id === p.id)?.aus;
  const kannAufgeben = !stoppuhr && !raus && !ausgeschieden && !s.z.dns[p.id] && s.st.phase !== 'beendet' && s.st.phase !== 'bereit' && !imZiel;
  const fehlerText = (grund: keyof typeof k.fehler) => k.fehler[grund] ?? t.rennen.grund[grund] ?? k.fehlerSonst;
  const mitZeit = d.runden.filter(r => r.sek !== undefined);
  const gewaehlt = mitZeit.find(r => r.runde - 1 === wahl) ?? mitZeit[mitZeit.length - 1];
  const waehle = (runde: number) => { setWahl(runde); setZeit(null); };
  // Wellenstart, Start verpasst: Solange nichts erfasst ist, lässt sich die Person in eine Welle umsetzen, die noch
  // wartet – wartet keine mehr, in eine neue (docs/05, „Wellenstart und Einzelstart“).
  const tu = t.startarten.rennen.umsetzen;
  const wellen = s.st.wellen ?? [];
  const eigeneWelle = welleFuer(s, p.id);
  const umsetzbar = eigeneWelle !== null && s.st.phase === 'laeuft' && !raus && !s.z.dns[p.id] && !(s.z.durchfahrten[p.id]?.length) && !s.st.offen.some(e => e.teilnehmer === p.id);
  const wartende = wellen.filter(w => w.start === null && w.nr !== eigeneWelle).map(w => w.nr);
  const neueWelle = Math.max(0, ...wellen.map(w => w.nr)) + 1;
  const ziele = !umsetzbar ? [] : wartende.length ? wartende : neueWelle <= WELLEN_MAX && wellen.find(w => w.nr === eigeneWelle)?.start != null ? [neueWelle] : [];
  async function setzeUm(nr: number) {
    const a = await s.eingabe({ art: 'welle', teilnehmer: p.id, welle: nr, zeit: Date.now() });
    if (a.ok) melde(tu.getan(p.name, nr)); else melde(fehlerText(a.grund as keyof typeof k.fehler), true);
  }

  async function speichern(ev: FormEvent) {
    ev.preventDefault();
    if (!gewaehlt) return;
    const aufl = aufloesungVon(regeln);
    const sekunden = parseZeit(zeit ?? '', aufl);
    if (zeit === null) return;
    if (sekunden === null) { melde(aufl === 'zehntel' ? k.zeitUngueltigZehntel : k.zeitUngueltig, true); return; }
    const a = await s.eingabe({ art: 'zeit', teilnehmer: p.id, runde: gewaehlt.runde - 1, sek: sekunden });
    if (a.ok) { setZeit(null); melde(x.gespeichert); } else melde(fehlerText(a.grund), true);
  }
  async function loesche() {
    if (!gewaehlt) return;
    const a = await s.eingabe({ art: 'zeit', teilnehmer: p.id, runde: gewaehlt.runde - 1, sek: null });
    if (a.ok) { setWahl(null); setZeit(null); melde(stoppuhr ? sp.geloescht : x.geloescht); } else melde(fehlerText(a.grund), true);
  }
  async function schalteRaus(an: boolean) {
    const a = await s.eingabe({ art: 'raus', teilnehmer: p.id, an, ...(paceUp && !an ? { versehen: true } : {}) });
    if (!a.ok) melde(fehlerText(a.grund), true);
  }

  return (
    <div className="ld-grund" onClick={e => { if (e.target === e.currentTarget) onSchliessen(); }}>
      <section className="ld" role="dialog" aria-modal="true" aria-labelledby={titelId} tabIndex={-1} ref={ref}>
        <button type="button" className="ld-zu" aria-label={x.schliessen} onClick={onSchliessen}>✕</button>
        <div>
          <h2 id={titelId}>{p.name}</h2>
          <div className="ld-nr">{x.startnr(p.startnummer.padStart(2, '0'))}</div>
          {d.stand && <div className={'ld-stand' + (stoppuhr ? ' su-stand' : '')}>{d.stand}</div>}
        </div>
        {/* Classic Race über eine Strecke: keine Rundenliste – Zeit, Pace und Strecke stehen darunter */}
        {!d.eineStrecke && <div className="ld-runden">
          {d.runden.length === 0 && <p>{stoppuhr ? sp.keine : x.keineRunden}</p>}
          {d.runden.map(r => {
            const inhalt = (
              <>
                <span className="ld-runde">{r.titel ?? x.runde(r.runde)}</span>
                <b>{r.zeit}</b>
                <span className="ld-pace">{r.pace && x.proKm(r.pace)}</span>
                <span className={'ld-note ' + r.art}>{r.hinweis}</span>
              </>
            );
            return r.sek === undefined
              ? <div key={r.runde} className="ld-zeile">{inhalt}</div>
              : <button key={r.runde} type="button" className={'ld-zeile' + (gewaehlt === r ? ' gewaehlt' : '')} aria-pressed={gewaehlt === r} aria-label={r.titel ? sp.waehlen(r.titel, r.zeit) : x.rundeWaehlen(r.runde, r.zeit)} onClick={() => waehle(r.runde - 1)}>{inhalt}</button>;
          })}
        </div>}
        {/* Schätzlauf: Solange die Zeiten verdeckt sind, steht hier nichts, was sie verrät. */}
        {d.werte.length > 0
          ? <div className="ld-werte">{d.werte.map(w => <div key={w.titel}><div>{schmal && w.kurz ? w.kurz : w.titel}</div><div>{w.wert}</div></div>)}</div>
          : regeln.format === 'schaetzlauf' && <p className="ld-klein">{ts.control.detailVerdeckt}</p>}
        {ziele.length > 0 && (
          <div className="ld-korrektur ld-welle">
            <span className="rl-marke">{tu.titel}</span>
            <span className="ld-klein">{tu.text}</span>
            <div className="ld-welle-knoepfe">{ziele.map(nr => <button key={nr} type="button" className="rl-knopf" onClick={() => void setzeUm(nr)}>{tu.knopf(nr)}</button>)}</div>
          </div>
        )}
        {(gewaehlt || kannAufgeben || (raus && kannRausZurueck(s.rennen, p.id))) && (
          <div className="ld-korrektur">
            <span className="rl-marke">{gewaehlt?.titel ? sp.korrektur(gewaehlt.titel) : gewaehlt && !strecke ? x.korrekturVon(gewaehlt.runde) : x.korrektur}</span>
            {gewaehlt && (
              <>
                {mitZeit.length > 1 && <span className="ld-klein">{stoppuhr ? sp.antippen(regeln.einheit ?? 'runden') : x.antippen}</span>}
                <form onSubmit={ev => void speichern(ev)}>
                  <label htmlFor={titelId + 'zeit'}>{gewaehlt.kurz ?? (strecke ? x.zielzeit : x.runde(gewaehlt.runde))}</label>
                  <input id={titelId + 'zeit'} key={gewaehlt.runde} aria-label={gewaehlt.titel ? sp.zeit(gewaehlt.titel) : strecke ? x.zielzeit : x.zeitRunde(gewaehlt.runde)} inputMode="decimal" autoComplete="off"
                    value={zeit ?? fmtZeit(gewaehlt.sek, aufloesungVon(regeln))} onChange={ev => setZeit(ev.target.value)} />
                  <button type="submit" className="rl-knopf">{x.speichern}</button>
                </form>
              </>
            )}
            <div className="ld-knoepfe">
              {gewaehlt && <button type="button" className="rl-knopf" onClick={() => void loesche()}>{stoppuhr ? sp.loeschen : x.loeschen}</button>}
              {/* Stoppuhr, einzeln gestartet: Jede Zeit gehört zu ihrem eigenen Start – umbuchen gibt es dort nicht. */}
              {gewaehlt && !stoppuhrEinzeln(regeln) && <button type="button" className="rl-knopf" onClick={() => setUmbuchen(true)}>{x.umbuchen}</button>}
              {kannAufgeben && <button type="button" className="rc-beenden" onClick={() => void schalteRaus(true)}>{paceUp ? x.aufgebenPaceUp : x.aufgeben}</button>}
              {raus && kannRausZurueck(s.rennen, p.id) && <button type="button" className="rl-knopf" onClick={() => void schalteRaus(false)}>{x.zurueck}</button>}
            </div>
          </div>
        )}
        {/* „Urkunde“ erst nach Rennende */}
        {s.st.phase === 'beendet' && aufgeloest && !stoppuhr && mitZeit.length > 0 && <a className="rl-knopf ld-urkunde" href={wegZu.eventUrkunden(s.id, p.id)}>{x.urkunde}</a>}
      </section>
      {umbuchen && gewaehlt && (
        <Umbuchen leit={leit} von={p} runde={gewaehlt.runde - 1} onZu={() => setUmbuchen(false)} onFertig={() => { setUmbuchen(false); setWahl(null); setZeit(null); }} />
      )}
    </div>
  );
}
