/*
  Spendenlauf (Teilpaket 3.4, design/paket3/spendenlauf): die zwei Kacheln unter der Uhr in Race Control („Runden“ und
  „Erlaufen“, mit dem Balken zum Spendenziel) und der Abschluss „Gemeinsam erlaufen“, der beim Spendenlauf an die
  Stelle der Siegerehrung tritt. Gezeigt wird nur die gemeinsame Summe – Beträge einzelner Personen stehen allein in
  der Sponsorenliste und in der Abrechnung.
*/
import { gruppenSummen, laufMinuten, spendeSicht } from '../../app/spendenlauf';
import type { SpendeSicht } from '../../app/spendenlauf';
import type { RennenSicht } from '../../app/useRennen';
import { wegZu } from '../../app/weg';
import { laengeText } from '../../app/zahl';
import { QrCode } from '../../design/QrCode';
import { t } from '../../texte/de';
import './spendenlauf.css';

const tx = t.spendenlauf;

/** Balken zum Spendenziel: über dem Ziel bleibt er voll. */
export function ZielBalken({ ziel }: { ziel: NonNullable<SpendeSicht['ziel']> }) {
  return <div className={'spl-balken' + (ziel.erreicht ? ' voll' : '')} aria-hidden="true"><div style={{ width: `${Math.round(ziel.anteil * 100)}%` }} /></div>;
}

/** Race Control: „Runden 43 = 17,2 km“ und „Erlaufen 87,50 €“; der Balken „Ziel 100 €“ nur mit Spendenziel. */
export function SpendenKacheln({ s }: { s: RennenSicht }) {
  const x = tx.live;
  const sicht = spendeSicht(s);
  return (
    <div className={'spl-kacheln' + (sicht.ziel ? ' mit-ziel' : '')} role="group" aria-label={x.stand(sicht.stand.runden, sicht.betrag)}>
      <section className="spl-kachel">
        <div className="rl-zeile">{x.runden}</div>
        <div className="spl-wert"><b>{sicht.stand.runden}</b>{sicht.distanz && <span>{x.gleich(sicht.distanz)}</span>}</div>
      </section>
      <section className="spl-kachel geld">
        <div className="spl-geld">
          <div className="rl-zeile">{x.erlaufen}</div>
          <b className="spl-summe">{sicht.betrag}</b>
        </div>
        {sicht.ziel && (
          <div className="spl-ziel">
            <ZielBalken ziel={sicht.ziel} />
            <span>{sicht.ziel.erreicht ? x.zielErreicht(sicht.ziel.text) : x.ziel(sicht.ziel.text)}</span>
          </div>
        )}
      </section>
    </div>
  );
}

/**
 * Abschluss statt Siegerehrung (Vorlagen „ipad_abschluss“, „phone_abschluss“): die gemeinsame Summe groß in Grün,
 * Runden, Distanz und Teilnehmende, rechts die Summen je Gruppe und die Aktionen. `wahl`: die Auswahl „Alle · 3a · 3b“
 * gehört zur Liste der Runden, nicht hierher – der Abschluss zeigt immer alle.
 */
export function SpendenAbschluss({ s, onRunden, onTeilen }: { s: RennenSicht; onRunden: () => void; onTeilen: () => void }) {
  const x = tx.abschluss;
  const regeln = s.rennen.regeln;
  const sicht = spendeSicht(s);
  const gruppen = gruppenSummen(s, true);
  const link = s.daten.event.spendenlink?.trim() ?? '';
  return (
    <main className="se spl-abschluss">
      <section className="se-links">
        <div className="se-kopf">
          <div className="se-marke">{x.marke}</div>
          <h1>{x.titel}</h1>
          <p>{x.zeile(sicht.amStart, laufMinuten(regeln), sicht.stand.sponsoren)}</p>
        </div>
        <section className="spl-karte" aria-label={x.summe}>
          <div className="spl-karte-oben">
            <div className="spl-karte-summe">
              <b className="spl-gross">{sicht.betrag}</b>
              {sicht.ziel && (
                <>
                  <ZielBalken ziel={sicht.ziel} />
                  <div className="spl-zielzeile">
                    <span className={sicht.ziel.erreicht ? 'erreicht' : ''}>{sicht.ziel.erreicht ? x.zielErreicht : x.zielOffen(sicht.ziel.fehlt)}</span>
                    <span>{x.ziel(sicht.ziel.text)}</span>
                  </div>
                </>
              )}
            </div>
            {link && (
              <div className="spl-qr">
                <QrCode inhalt={link} groesse={132} stufe="M" titel={tx.qr.titel} />
                <div><b>{tx.qr.titel}</b><span>{tx.qr.direkt}</span></div>
              </div>
            )}
          </div>
        </section>
        <div className="spl-drei">
            <div><span className="lb-marke">{x.kacheln.runden}</span><b>{sicht.stand.runden}</b><span>{x.kacheln.rundenUnter(laengeText(regeln.rundenKm))}</span></div>
            {sicht.distanz && <div><span className="lb-marke">{x.kacheln.distanz}</span><b>{sicht.distanz}</b><span>{x.kacheln.distanzUnter}</span></div>}
          <div><span className="lb-marke">{x.kacheln.teilnehmende}</span><b>{sicht.amStart}</b><span>{x.kacheln.teilnehmendeUnter}</span></div>
        </div>
      </section>
      <aside className="se-seite">
        <section className="lb-karte spl-gruppen">
          {gruppen.length > 0 && <h2 className="lb-marke">{x.jeGruppe}</h2>}
          {gruppen.map(g => <div key={g.id}><b>{g.name || x.ohneGruppe}</b><span>{x.gruppe(g.runden, g.betrag)}</span></div>)}
          <button type="button" className="se-endstand" onClick={onRunden}>{x.alleRunden}</button>
        </section>
        <a className="se-haupt" href={wegZu.eventAbrechnung(s.id)}>{x.abrechnung}</a>
        <div className="se-knoepfe">
          <a className="rl-knopf" href={wegZu.eventUrkunden(s.id)}>{x.urkunden}</a>
          <button type="button" className="rl-knopf" onClick={onTeilen}>{x.teilen}</button>
        </div>
        <a className="spl-uebersicht" href={wegZu.events}>{x.uebersicht}</a>
      </aside>
    </main>
  );
}
