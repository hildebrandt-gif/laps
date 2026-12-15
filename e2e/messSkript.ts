/*
  Nachbau des Mess-Skripts von Vercel Web Analytics für die Browser-Tests (e2e/messung/, e2e/webseite/messung.spec.ts).
  Das echte Skript gibt es nur auf Vercel, und es schaltet sich in einem ferngesteuerten Browser selbst ab. Der Nachbau
  hat dieselbe Schnittstelle (gelesen am 15.12.2026 aus dem Skript, Fassung 0.1.3): Er übernimmt die Warteschlange
  „window.vaq“, lässt jeden Aufruf durch die Funktion laufen, die App oder Webseite mit „beforeSend“ angemeldet haben,
  und sendet dann an die eigene Adresse – den Seitenaufruf an /_vercel/insights/view, einen Zählpunkt an
  /_vercel/insights/event; „o“ ist die Adresse, „en“ der Name des Zählpunkts, „ed“ seine Angaben.
*/
export const NACHBAU = `(() => {
  let bereinige = aufruf => aufruf;
  const sende = (art, payload) => {
    const aufruf = bereinige({ type: art, url: location.href, ...(payload ? { payload } : {}) });
    if (aufruf === null || aufruf === false) return;
    fetch('/_vercel/insights/' + (art === 'pageview' ? 'view' : 'event'), { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ o: aufruf.url, ...(aufruf.payload ? { en: aufruf.payload.name, ed: aufruf.payload.data } : {}) }) }).catch(() => {});
  };
  const wartend = window.vaq || [];
  window.va = (art, e) => { if (art === 'beforeSend') bereinige = e; else if (art === 'event' && e) sende('event', { name: e.name, data: e.data }); };
  wartend.forEach(([art, e]) => window.va(art, e));
  sende('pageview');
})();`;
