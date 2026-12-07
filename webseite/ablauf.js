// Ablauf am Desktop: vier Schritte links, rechts eine große Ansicht, ein Klick wechselt sie.
// Ohne dieses Skript und auf dem Smartphone stehen die vier Schritte untereinander, jeder mit seinem Bild.
(function () {
  var liste = document.getElementById('schritte');
  if (!liste || !window.matchMedia) return;
  var schritte = Array.prototype.slice.call(liste.querySelectorAll('.schritt'));
  var breit = window.matchMedia('(min-width: 861px)');
  var gewaehlt = 0;

  function zeige(i) {
    gewaehlt = i;
    schritte.forEach(function (schritt, k) {
      schritt.classList.toggle('aktiv', k === i);
      var knopf = schritt.querySelector('.schritt-wahl');
      if (knopf) knopf.setAttribute('aria-pressed', k === i ? 'true' : 'false');
    });
  }

  function stelle() {
    var an = breit.matches;
    liste.classList.toggle('wechsel', an);
    schritte.forEach(function (schritt, k) {
      var titel = schritt.querySelector('h3');
      var knopf = titel.querySelector('.schritt-wahl');
      var bild = schritt.querySelector('img');
      if (an && !knopf) {
        knopf = document.createElement('button');
        knopf.type = 'button';
        knopf.className = 'schritt-wahl';
        knopf.textContent = titel.textContent;
        knopf.addEventListener('click', function () { zeige(k); });
        titel.textContent = '';
        titel.appendChild(knopf);
        if (bild) bild.loading = 'eager'; // die Ansicht soll beim Klick sofort da sein
      } else if (!an && knopf) {
        titel.textContent = knopf.textContent;
      }
    });
    if (an) zeige(gewaehlt); else schritte.forEach(function (schritt) { schritt.classList.remove('aktiv'); });
  }

  if (breit.addEventListener) breit.addEventListener('change', stelle); else breit.addListener(stelle);
  stelle();
})();
