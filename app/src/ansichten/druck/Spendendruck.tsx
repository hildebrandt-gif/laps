/*
  Spendenlauf: „Abrechnung drucken“ (Spendenliste und Abrechnungen je Person) und der Aushang mit dem Spenden-QR-Code
  (design/paket3/spendenlauf, „abrechnung“; design/AENDERUNGEN.md, „Spendenlauf: Regeln und Screens“).
  Links die Vorschau zum Durchblättern, rechts die Knöpfe – wie bei Startnummern und Urkunden. Gedruckt wird über das
  Druckfenster des Geräts; kann ein Browser nicht drucken, entsteht dieselbe Seite als PDF fürs Teilen-Menü.
*/
import { useMemo, useState } from 'react';
import { abrechnung, aushang, spendenTabelle } from '../../app/abrechnung';
import type { Blatt } from '../../app/blatt';
import { blaetterPdf, blattBild } from '../../app/blattBild';
import { dateiName, eventDateiName, speichereBlob } from '../../app/datei';
import { useRennenSicht } from '../../app/useRennen';
import { XLSX_TYP, xlsxDatei } from '../../app/xlsx';
import type { EventDaten } from '../../daten';
import { useMeldung } from '../../design/bausteine';
import { t } from '../../texte/de';
import { BlattBild } from './Blatt';
import { Blaettern, Druckrahmen, MitEvent } from './Druckseiten';
import { useDruck } from './drucker';
import './druck.css';

const tx = t.spendenlauf;

const boegen = (blaetter: Blatt[]) => blaetter.map((blatt, i) => <div key={i} className="dr-bogen"><BlattBild blatt={blatt} /></div>);

/* ---------- Abrechnung ---------- */

export function AbrechnungDrucken({ id }: { id: string }) {
  return <MitEvent id={id}>{(daten, neuLaden) => <Abrechnung daten={daten} neuLaden={neuLaden} />}</MitEvent>;
}

function Abrechnung({ daten, neuLaden }: { daten: EventDaten; neuLaden: () => Promise<void> }) {
  const a = tx.abrechnung;
  const sicht = useRennenSicht(daten, neuLaden);
  const beendet = sicht.st.phase === 'beendet' && daten.lauf.regeln.format === 'spendenlauf';
  const inhalt = useMemo(() => abrechnung(sicht), [sicht]);
  const alle = useMemo(() => [...inhalt.liste, ...inhalt.blaetter], [inhalt]);
  const [nr, setNr] = useState(0);
  const { drucke, bereich, direkt, beschaeftigt } = useDruck();
  const melde = useMeldung();
  const [teilt, setTeilt] = useState(false);
  const seite = alle[Math.min(nr, alle.length - 1)];
  const istListe = Math.min(nr, alle.length - 1) < inhalt.liste.length;

  const alsPdf = (blaetter: Blatt[], was: string) => ({ name: dateiName(a.datei, daten.event.name, new Date(), 'pdf'), stand: `${was}-${blaetter.length}`, pdf: () => blaetterPdf(blaetter) });
  const druckeTeil = (blaetter: Blatt[], was: string) => drucke(boegen(blaetter), alsPdf(blaetter, was));
  async function teile(was: 'pdf' | 'excel') {
    if (teilt) return;
    setTeilt(true);
    try {
      if (was === 'pdf') await speichereBlob(dateiName(a.datei, daten.event.name, new Date(), 'pdf'), await blaetterPdf(alle));
      else {
        const tabelle = spendenTabelle(sicht);
        await speichereBlob(eventDateiName(daten.event.name, daten.event.datum, 'xlsx', a.tabelle.blatt), new Blob([xlsxDatei(tabelle.zeilen, { blatt: a.tabelle.blatt, kopfzeile: tabelle.kopfzeile })], { type: XLSX_TYP }));
      }
    } catch { melde(a.fehler, true); }
    setTeilt(false);
  }

  return (
    <Druckrahmen daten={daten} neuLaden={neuLaden} was={a.vorschau}>
      <main className="dr">
        <section className="dr-links">
          {!beendet || !seite ? <p className="dr-leer">{a.nochNicht}</p> : (
            <>
              <div className="dr-vorschau dr-hoch"><div className="dr-skaliert"><BlattBild blatt={seite} titel={a.titel} /></div></div>
              <Blaettern text={istListe ? a.seiteListe : a.seiteBlaetter} neben={a.seite(Math.min(nr, alle.length - 1) + 1, alle.length)} nr={nr} anzahl={alle.length} setNr={setNr} />
            </>
          )}
        </section>
        <aside className="dr-seite-rechts">
          <section className="dr-karte">
            <h2 className="dr-marke-titel">{a.inhalt}</h2>
            <span className="dr-text">{a.inhaltText(inhalt.liste.length, inhalt.personen, inhalt.ohneSponsor)}</span>
          </section>
          <section className="dr-karte">
            <h2 className="dr-marke-titel">{a.vertraulich}</h2>
            <span className="dr-text">{a.vertraulichText}</span>
          </section>
          <div className="dr-knoepfe">
            <button type="button" className="dr-haupt" disabled={!beendet || beschaeftigt} onClick={() => druckeTeil(alle, 'alles')}>{a.alles(alle.length)}</button>
            <div className="dr-zwei">
              <button type="button" className="rl-knopf" disabled={!beendet || beschaeftigt} onClick={() => druckeTeil(inhalt.liste, 'liste')}>{a.nurListe}</button>
              <button type="button" className="rl-knopf" disabled={!beendet || beschaeftigt || !inhalt.blaetter.length} onClick={() => druckeTeil(inhalt.blaetter, 'blaetter')}>{a.nurBlaetter}</button>
            </div>
            <div className="dr-zwei">
              <button type="button" className="rl-knopf" disabled={!beendet || teilt} onClick={() => void teile('pdf')}>{a.pdf}</button>
              <button type="button" className="rl-knopf" disabled={!beendet || teilt} onClick={() => void teile('excel')}>{a.excel}</button>
            </div>
            <span className="dr-hinweis">{direkt ? t.druck.hinweisDrucken : t.druck.hinweisOhneDruck}</span>
          </div>
        </aside>
        {bereich}
      </main>
    </Druckrahmen>
  );
}

/* ---------- Aushang mit dem Spenden-QR-Code ---------- */

export function AushangDrucken({ id }: { id: string }) {
  return <MitEvent id={id}>{(daten, neuLaden) => <Aushang daten={daten} neuLaden={neuLaden} />}</MitEvent>;
}

function Aushang({ daten, neuLaden }: { daten: EventDaten; neuLaden: () => Promise<void> }) {
  const q = tx.qr;
  const blatt = useMemo(() => aushang(daten.event), [daten.event]);
  const { drucke, bereich, direkt, beschaeftigt } = useDruck();
  const melde = useMeldung();
  const [teilt, setTeilt] = useState(false);
  const name = (endung: string) => dateiName(q.aushang.datei, daten.event.name, new Date(), endung);
  async function teile() {
    if (teilt || !blatt) return;
    setTeilt(true);
    try { await speichereBlob(name('png'), await blattBild(blatt)); } catch { melde(q.aushang.fehler, true); }
    setTeilt(false);
  }
  return (
    <Druckrahmen daten={daten} neuLaden={neuLaden} was={q.aushang.vorschau}>
      <main className="dr">
        <section className="dr-links">
          {blatt ? <div className="dr-vorschau dr-hoch"><div className="dr-skaliert"><BlattBild blatt={blatt} titel={q.aushang.knopf} /></div></div> : <p className="dr-leer">{q.aushang.ohneLink}</p>}
        </section>
        <aside className="dr-seite-rechts">
          <section className="dr-karte">
            <h2 className="dr-marke-titel">{q.titel}</h2>
            <span className="dr-text">{q.aushang.text}</span>
            <span className="dr-text">{q.hinweis}</span>
          </section>
          <div className="dr-knoepfe">
            <button type="button" className="dr-haupt" disabled={!blatt || beschaeftigt} onClick={() => blatt && drucke(boegen([blatt]), { name: name('pdf'), stand: daten.event.spendenlink ?? '', pdf: () => blaetterPdf([blatt]) })}>{q.aushang.drucken}</button>
            <button type="button" className="rl-knopf dr-breit" disabled={!blatt || teilt} onClick={() => void teile()}>{q.aushang.teilen}</button>
            <span className="dr-hinweis">{direkt ? t.druck.hinweisDrucken : t.druck.hinweisOhneDruck}</span>
          </div>
        </aside>
        {bereich}
      </main>
    </Druckrahmen>
  );
}
