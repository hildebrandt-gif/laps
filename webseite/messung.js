// Reichweitenmessung mit Vercel Web Analytics (Datenschutzerklärung, Nr. 5): zählt Seitenaufrufe, ohne Cookies und
// ohne Speicher im Browser. Nur auf der veröffentlichten Webseite; in Vorschau-Versionen und Tests wird nichts
// geladen und nichts gesendet. Das Mess-Skript kommt von der eigenen Adresse und sendet nur dorthin.
(function () {
  var ort = window.location;
  if (ort.hostname !== 'anyrace.app' && ort.hostname !== 'www.anyrace.app') return;
  // Übertragen wird nur die Seite selbst: keine Zusätze hinter „?“ oder „#“ (dort können Kennungen fremder Dienste stehen).
  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  window.va('beforeSend', function (aufruf) {
    aufruf.url = ort.origin + ort.pathname;
    return aufruf;
  });
  var skript = document.createElement('script');
  skript.defer = true;
  skript.src = '/_vercel/insights/script.js';
  document.head.appendChild(skript);
})();
