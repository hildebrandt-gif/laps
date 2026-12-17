/*
  Last One Standing, das vierte Format (Teilpaket 3.1).
  Teil 1 · Anlegen: Kachel und Anleitung, Schritt 2 mit Rundenlänge und „Zeit pro Runde (Startabstand)“ (Vorschlag
  1.000 m alle 8 Minuten), Option „Nächste Runde automatisch starten“, Testlauf, Event-Einstellungen, Proberennen
  (400 m alle 3 Minuten).
  Teil 2 · Durchführen: Zielschluss und Start der nächsten Runde nach der Uhr der App – auch nach Bildschirmsperre,
  Neuladen und ohne Netz –, Wartezeit mit der Zeit bis zum Start, Töne, „Start anhalten“ und „Wieder automatisch
  starten“, Filter „Ausgeschieden“ in einer Leiste, die sich seitlich wischen lässt, Rennende von selbst, Ergebnis nach Rundenzahl.
*/
import { test, expect } from './hilfen';
import type { Page } from '@playwright/test';
import { aktion, bisRennenBereit, kachel, legeEventAn, merkeToene, neuLaden, pruefeAnsicht, start, starten, toene, toeneLeeren } from './hilfen';

const feld = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });
const tippe = async (page: Page, name: string, wert: string) => { await feld(page, name).fill(wert); await feld(page, name).press('Enter'); };
const TAKT = 'Zeit pro Runde (Startabstand)';

test.describe('Last One Standing anlegen', () => {
  test('Schritt 1: vierte Kachel; als „folgen“ steht nur noch der Spendenlauf; „So funktioniert’s“ erklärt Takt und Ausscheiden', async ({ page }) => {
    await start(page);
    await page.getByRole('link', { name: 'Event anlegen' }).click();
    const wahl = page.getByRole('radio', { name: /Last One Standing/ });
    await expect(wahl).toContainText('Startabstand · Ausscheiden · für Fitte');
    await expect(page.getByRole('radio')).toHaveCount(5);
    await expect(page.locator('.formatwahl-folgen')).toContainText('Spendenlauf');
    await expect(page.locator('.formatwahl-folgen')).not.toContainText('Last One Standing');
    await pruefeAnsicht(page);

    await page.getByRole('button', { name: 'Regeln zu Last One Standing' }).click();
    const fenster = page.getByRole('dialog', { name: 'Last One Standing' });
    await expect(fenster).toContainText('Alle laufen im festen Takt eine Runde nach der anderen. Wer zu spät zurück ist, scheidet aus.');
    await expect(fenster).toContainText('Wer als Letzte oder Letzter übrig bleibt, gewinnt.');
    await pruefeAnsicht(page);
    await fenster.getByRole('button', { name: 'Dieses Format wählen' }).click();
    await expect(wahl).toBeChecked();
  });

  test('Schritt 2: zwei Felder mit den Vorschlagswerten 1.000 m alle 8 Minuten; Auto-Start ist an; Testlauf und „Dein Rennen steht!“ nennen den Startabstand', async ({ page }) => {
    await start(page);
    await legeEventAn(page, 'Hofrunde', { format: 'Last One Standing', bis: 2 });
    await expect(feld(page, 'Länge einer Runde')).toHaveValue('1000');
    await expect(feld(page, TAKT)).toHaveValue('8');
    await expect(page.getByText('alle 8 Minuten startet eine neue Runde')).toBeVisible();
    await expect(feld(page, 'Jede Runde kürzer um')).toHaveCount(0); // gehört zum Pace Race
    await expect(feld(page, 'Anzahl Runden')).toHaveCount(0);        // die Rundenzahl steht nicht fest
    await expect(page.getByRole('list', { name: 'So wird das Limit kürzer' })).toHaveCount(0);
    await expect(page.getByText('Wer beim nächsten Start nicht zurück ist, scheidet aus. Das Rennen endet, wenn höchstens eine Person übrig ist.')).toBeVisible();
    await expect(page.locator('.sr-kennzahl')).toHaveText('8:00 pro Runde');
    await expect(page.getByText('Alle 8 Minuten startet eine Runde à 1 km. Wer zuletzt übrig ist, gewinnt.')).toBeVisible();
    await expect(page.getByText('Nötig: schneller als 8:00 min/km')).toBeVisible();
    await pruefeAnsicht(page);

    // Eintippen: Minuten oder „7:30“; mindestens 1:00
    await tippe(page, 'Länge einer Runde', '400');
    await tippe(page, TAKT, '7:30');
    await expect(feld(page, TAKT)).toHaveValue('7:30');
    await expect(page.locator('.sr-kennzahl')).toHaveText('7:30 pro Runde');
    await tippe(page, TAKT, '0:20');
    await expect(feld(page, TAKT)).toHaveValue('1');
    await expect(page.getByText('jede Minute startet eine neue Runde')).toBeVisible();
    await tippe(page, TAKT, '3');
    await expect(page.getByText('Alle 3 Minuten startet eine Runde à 400 m. Wer zuletzt übrig ist, gewinnt.')).toBeVisible();
    await expect(page.getByText('Nötig: schneller als 7:30 min/km')).toBeVisible();

    // Optionen: der automatische Start ist eingeschaltet und lässt sich ausschalten
    await page.getByRole('button', { name: /^Optionen/ }).click();
    const optionen = page.getByRole('dialog');
    await expect(optionen.getByRole('switch', { name: 'Nächste Runde automatisch starten' })).toBeChecked();
    await expect(optionen).toContainText('automatisch, wenn höchstens eine Person übrig ist');
    await pruefeAnsicht(page);
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: 'Weiter: Teilnehmer' }).click();
    await page.getByLabel('Person hinzufügen').fill('Anna');
    await page.getByLabel('Person hinzufügen').press('Enter');
    await page.getByRole('button', { name: 'Weiter: Testlauf' }).click();
    await expect(page.getByText('3:00 pro Runde (7:30 min/km)')).toBeVisible();
    await page.getByRole('button', { name: 'Event speichern' }).click();
    await expect(page.getByText('Alle 3 Minuten startet eine neue Runde (schneller als 7:30 min/km). Wer zu spät ist, scheidet aus.')).toBeVisible();
    await pruefeAnsicht(page);
  });

  test('Event-Einstellungen: dieselben zwei Felder; Proberennen: 400 m alle 3 Minuten', async ({ page }) => {
    await start(page);
    await page.getByRole('button', { name: 'Proberennen starten' }).click();
    const wahl = page.getByRole('alertdialog', { name: 'Proberennen' });
    await expect(wahl.getByRole('button', { name: /Last One Standing/ })).toBeVisible();
    await pruefeAnsicht(page);
    await wahl.getByRole('button', { name: /Last One Standing/ }).click();
    await expect(page.getByRole('region', { name: 'Proberennen' })).toContainText('Proberennen · Last One Standing');
    await expect(page.getByText('Last One Standing · Runde 1 · 400 m')).toBeVisible();
    await expect(page.getByText('Limit 3:00 · schneller als 7:30 min/km')).toBeVisible();
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Einstellungen' }).click();
    await expect(page.getByLabel('Länge einer Runde')).toHaveValue('400');
    await expect(page.getByLabel(TAKT)).toHaveValue('3');
    await expect(page.getByLabel('Jede Runde kürzer um')).toHaveCount(0);
    await pruefeAnsicht(page);
  });
});

const zielschluss = (page: Page) => page.getByRole('timer', { name: 'Zeit bis zum Zielschluss' });
const startUhr = (page: Page) => page.getByRole('timer', { name: 'Zeit bis zum Start der nächsten Runde' });
/** Hält die Uhr der Seite an: Ab jetzt vergeht Zeit nur noch über fastForward und runFor. */
const halteUhrAn = async (page: Page) => page.clock.pauseAt(await page.evaluate(() => Date.now()) + 1000);
const FUENF = ['Anna', 'Ben', 'Cleo', 'Dana', 'Emil'];
const person = (page: Page, name: string) => page.getByRole('list', { name: 'Läufer' }).getByRole('listitem').filter({ hasText: name });
/** Wo Suche, Filterreihe und die Knöpfe der Zieleingabe stehen (in ganzen Pixeln). */
const filterzeile = (page: Page, handy: boolean) => page.evaluate(handy => {
  const kasten = (el: Element | null) => { const r = el!.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), breite: Math.round(r.width), links: Math.round(r.left), rechts: Math.round(r.right) }; };
  const reihe = document.querySelector('.rc-filter > .rc-filterknoepfe')!;
  const knoepfe = [...reihe.querySelectorAll('.rc-filterknopf')];
  // „Startnummer“ und „Kamera“: auf dem Smartphone unten beim Daumen, sonst rechts neben den Filtern
  const eingabe = [...document.querySelectorAll(handy ? '.rc-daumen > button' : '.rc-filter-eingabe > button')].map(kasten);
  return {
    suche: kasten(document.querySelector('.rc-filter .rl-suche')), reihe: kasten(reihe), eingabe, fenster: window.innerWidth,
    zeilen: new Set(knoepfe.map(k => Math.round(k.getBoundingClientRect().top))).size, letzter: kasten(knoepfe[knoepfe.length - 1]!)
  };
}, handy);

test.describe('Last One Standing durchführen', () => {
  test('ein ganzes Rennen: Zielschluss und nächster Start von selbst, Wartezeit mit Countdown, Töne, Start anhalten, Filter „Ausgeschieden“, Rennende und Ergebnis', async ({ page }, info) => {
    test.setTimeout(120_000);
    const handy = info.project.name === 'Smartphone';
    await merkeToene(page);
    await page.clock.install();
    await bisRennenBereit(page, 'Hofrunde', { format: 'Last One Standing', teilnehmer: FUENF });
    await halteUhrAn(page);
    await starten(page);

    // Runde 1 läuft: die Zeit bis zum Zielschluss, der zugleich der Start von Runde 2 ist
    const kasten = page.locator('.pr-uhr');
    await expect(zielschluss(page)).toHaveText('08:00');
    await expect(kasten).toContainText('Last One Standing · Runde 1 · 1 km');
    await expect(kasten).toContainText('Bis Zielschluss · dann startet Runde 2');
    await expect(kasten).toContainText('Limit 8:00 · 8:00 min/km');
    await expect(page.getByRole('region', { name: 'Das Limit wird kürzer' })).toHaveCount(0);
    // solange niemand ausgeschieden ist, gibt es drei Filter
    const filter = page.locator('.rc-filter .rc-filterknopf');
    await expect(filter).toHaveText(['Alle 5', 'Unterwegs 5', 'Im Ziel 0']);
    const vorher = await filterzeile(page, handy);
    await pruefeAnsicht(page);

    // Vier sind rechtzeitig zurück, Emil nicht: Um 8:00 schließt die Runde und Runde 2 startet im selben Moment.
    await page.clock.fastForward(300_000);
    for (const name of ['Anna', 'Ben', 'Cleo', 'Dana']) await kachel(page, name).click();
    await expect(kachel(page, 'Anna')).toContainText('✓ 05:00 · −3:00');
    await page.clock.fastForward(176_000);
    await toeneLeeren(page);
    await page.clock.runFor(5_000);
    await expect(kasten).toContainText('Last One Standing · Runde 2 · 1 km');
    await expect(zielschluss(page)).toHaveText(/07:5\d/);
    // drei Ticks, dann das Startsignal – kein Ton „Runde abgeschlossen“ dazwischen
    expect(await toene(page)).toEqual(['countdown', 'countdown', 'countdown', 'start']);
    // Emil ist in Runde 1 ausgeschieden: In Runde 2 steht er nicht mehr bei den Kacheln. Dafür gibt es jetzt den
    // vierten Filter „Ausgeschieden 1“ neben „Im Ziel“ – kein eigener Knopf zum Einblenden mehr.
    await expect(filter).toHaveText(['Alle 4', 'Unterwegs 4', 'Im Ziel 0', 'Ausgeschieden 1']);
    await expect(page.getByRole('button', { name: /Ausgeschiedene/ })).toHaveCount(0);
    await expect(kachel(page, 'Emil')).toHaveCount(0);
    // Die Leiste bleibt eine Zeile und lässt sich seitlich wischen; Suche, „Startnummer“ und „Kamera“ stehen, wo sie standen.
    const nachher = await filterzeile(page, handy);
    expect(nachher.suche.y).toBe(vorher.suche.y);
    expect(nachher.suche.x).toBe(vorher.suche.x);
    expect(nachher.suche.breite).toBeGreaterThanOrEqual(140);
    expect(nachher.eingabe).toEqual(vorher.eingabe);
    expect(nachher.zeilen).toBe(1);
    expect(nachher.reihe.rechts).toBeLessThanOrEqual(nachher.fenster + 1);
    await page.getByRole('button', { name: 'Ausgeschieden 1' }).click();
    await expect(page.getByRole('button', { name: 'Ausgeschieden 1' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('list', { name: 'Läufer' }).getByRole('listitem')).toHaveCount(1);
    await expect(person(page, 'Emil')).toContainText('raus in Runde 1');
    // der angetippte Filter steht ganz im Bild, auch wenn er vorher angeschnitten war
    const gewaehlt = await filterzeile(page, handy);
    expect(gewaehlt.letzter.links).toBeGreaterThanOrEqual(gewaehlt.reihe.links - 1);
    expect(gewaehlt.letzter.rechts).toBeLessThanOrEqual(gewaehlt.reihe.rechts + 1);
    await pruefeAnsicht(page);
    await page.getByRole('button', { name: 'Alle 4' }).click();
    await expect(page.getByRole('list', { name: 'Läufer' }).getByRole('listitem')).toHaveCount(4);

    // Runde 2: Alle vier sind nach 5:00 zurück. Wartezeit: groß die Zeit bis zum Start von Runde 3.
    await page.clock.fastForward(295_000);
    for (const name of ['Anna', 'Ben', 'Cleo', 'Dana']) await kachel(page, name).click();
    const ruht = page.locator('.pr-ruht');
    await expect(ruht).toContainText('Runde 2 abgeschlossen');
    await expect(ruht).toContainText('Runde 3 startet in');
    await expect(startUhr(page)).toHaveText(/03:0\d/);
    await expect(ruht).toContainText(/Runde 3 startet von selbst um \d\d:\d\d:\d\d\./);
    await expect(page.getByRole('button', { name: 'Runde 3 starten' })).toHaveCount(0); // vor dem Takt kein Start von Hand
    await expect(page.getByRole('button', { name: 'Start anhalten' })).toBeVisible();
    await pruefeAnsicht(page);
    // Leaderboard in der Wartezeit: dieselbe Zeit bis zum Start statt des Startknopfs
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Leaderboard' }).click();
    await expect(page.locator('.lb-pr-takt')).toContainText('Runde 3 startet in');
    await expect(startUhr(page)).toHaveText(/03:0\d/);
    await expect(page.getByRole('button', { name: 'Runde 3 starten' })).toHaveCount(0);
    await pruefeAnsicht(page);
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Race Control' }).click();
    await expect(ruht).toContainText('Runde 3 startet in');

    // Start anhalten: Die Uhr läuft ab, ohne dass Runde 3 startet. Dann von Hand.
    await page.getByRole('button', { name: 'Start anhalten' }).click();
    await expect(page.getByText('Automatischer Start angehalten')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Runde 3 starten' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Wieder automatisch starten' })).toBeVisible();
    await expect(ruht).toContainText('Der automatische Start ist angehalten: Runde 3 startest du von Hand.');
    await pruefeAnsicht(page);
    // wieder der Uhr überlassen und noch einmal anhalten
    await page.getByRole('button', { name: 'Wieder automatisch starten' }).click();
    await expect(startUhr(page)).toBeVisible();
    await page.getByRole('button', { name: 'Start anhalten' }).click();
    await expect(page.getByRole('button', { name: 'Runde 3 starten' })).toBeVisible();
    await page.clock.fastForward(240_000); // der geplante Start ist vorbei
    await page.clock.runFor(1_000);
    await expect(ruht).toContainText('Runde 2 abgeschlossen');
    await expect(page.getByRole('button', { name: 'Wieder automatisch starten' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Runde 3 starten' }).click();
    await expect(kasten).toContainText('Last One Standing · Runde 3 · 1 km');
    // der Halt galt nur für diesen Start: Runde 4 kommt wieder von selbst
    await expect(kasten).toContainText('Bis Zielschluss · dann startet Runde 4');

    // Während der Runde liegt „Start anhalten“ bei den seltenen Aktionen
    if (handy) await page.getByRole('button', { name: /^Mehr:/ }).click();
    await page.getByRole('button', { name: 'Start anhalten' }).click();
    await expect(kasten).toContainText('Bis zum Zielschluss · Start angehalten');
    if (handy) await page.getByRole('button', { name: /^Mehr:/ }).click();
    await page.getByRole('button', { name: 'Wieder automatisch starten' }).click();
    await expect(kasten).toContainText('Bis Zielschluss · dann startet Runde 4');

    // Runde 3: Cleo gibt auf, Dana kommt nicht zurück. Anna und Ben warten; Runde 4 startet von selbst.
    await page.clock.fastForward(300_000);
    await kachel(page, 'Anna').click();
    await kachel(page, 'Ben').click();
    await page.clock.fastForward(176_000);
    await toeneLeeren(page);
    await page.clock.runFor(5_000);
    await expect(kasten).toContainText('Last One Standing · Runde 4 · 1 km');
    await expect(kasten).toContainText('2 von 5 noch im Rennen');
    expect(await toene(page)).toEqual(['countdown', 'countdown', 'countdown', 'start']);
    await expect(filter).toHaveText(['Alle 2', 'Unterwegs 2', 'Im Ziel 0', 'Ausgeschieden 3']); // Emil, Cleo und Dana – auch aus früheren Runden

    // Runde 4: nur Anna schafft es. Beim Zielschluss ist höchstens eine Person übrig – das Rennen endet von selbst.
    await page.clock.fastForward(240_000);
    await kachel(page, 'Anna').click();
    await page.clock.fastForward(240_000);
    await page.clock.runFor(1_000);
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();

    // Ergebnis: nach Rundenzahl; bei festem Takt steht kein „Limit in der letzten Runde“
    await page.getByRole('navigation', { name: 'Event' }).getByRole('link', { name: 'Leaderboard' }).click();
    await expect(page.getByText('Last One Standing · Endstand nach 4 Runden')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Anna gewinnt!' })).toBeVisible();
    await expect(page.getByText(/^4 Runden · 4 km · schnellste Runde \d:\d\d$/)).toBeVisible();
    const podest = page.getByRole('list', { name: 'Podest' });
    await expect(podest.getByRole('listitem', { name: 'Platz 1' })).toContainText('Als Letzte(r) im Rennen');
    await expect(podest.getByRole('listitem', { name: 'Platz 2' })).toContainText('Ben');
    await expect(podest.getByRole('listitem', { name: 'Platz 3' })).toContainText('geteilter Platz'); // Cleo und Dana: je 2 Runden
    await expect(page.getByText(/Limit in der letzten Runde/)).toHaveCount(0);
    await pruefeAnsicht(page);
  });

  test('der Start kommt nach der Uhr der App: nach Bildschirmsperre und nach Neuladen ohne Netz zum geplanten Zeitpunkt; ist eine ganze Runde verpasst, startet nichts von selbst', async ({ page, context }) => {
    test.setTimeout(120_000);
    await merkeToene(page);
    await page.clock.install();
    await start(page);
    await expect(page.getByRole('status').filter({ hasText: 'Offline bereit' })).toBeVisible({ timeout: 20_000 });
    await bisRennenBereit(page, 'Hofrunde', { format: 'Last One Standing', teilnehmer: FUENF });
    await context.setOffline(true);
    await halteUhrAn(page);
    await starten(page);
    const kasten = page.locator('.pr-uhr');
    await page.clock.fastForward(300_000);
    for (const name of ['Anna', 'Ben', 'Cleo', 'Dana']) await kachel(page, name).click();

    // Bildschirmsperre bis 10:00 nach dem Start: Zielschluss und Start von Runde 2 werden zu 8:00 nachgeholt.
    await toeneLeeren(page);
    await page.clock.setSystemTime(await page.evaluate(() => Date.now()) + 300_000);
    await page.clock.runFor(400);
    await expect(kasten).toContainText('Last One Standing · Runde 2 · 1 km');
    await expect(zielschluss(page)).toHaveText(/05:5\d|06:00/); // Runde 2 läuft seit 2:00
    await expect(page.getByText(/Runde 2 läuft seit \d\d:\d\d:\d\d · Start nachgeholt/)).toBeVisible();
    expect(await toene(page)).not.toContain('start'); // kein Startsignal zwei Minuten zu spät
    await expect(kasten).toContainText('4 von 5 noch im Rennen');

    // Neuladen in der Wartezeit, ohne Netz: Die Zeit bis zum Start stimmt weiter, Runde 3 startet von selbst.
    await page.clock.fastForward(120_000);
    for (const name of ['Anna', 'Ben', 'Cleo', 'Dana']) await kachel(page, name).click();
    await expect(startUhr(page)).toHaveText(/03:5\d|04:00/);
    await neuLaden(page);
    await page.clock.runFor(400);
    await expect(startUhr(page)).toHaveText(/03:5\d|04:00/);
    // Die App ist beim geplanten Start geschlossen und wird eine Minute später geöffnet: Runde 3 läuft seit einer Minute.
    await page.clock.fastForward(300_000);
    await neuLaden(page);
    await page.clock.runFor(400);
    await expect(kasten).toContainText('Last One Standing · Runde 3 · 1 km');
    await expect(zielschluss(page)).toHaveText(/06:5\d|07:00/);

    // Alle zurück, dann bleibt das Gerät länger als eine ganze Runde gesperrt: Runde 4 startet nicht von selbst.
    await page.clock.fastForward(120_000);
    for (const name of ['Anna', 'Ben', 'Cleo', 'Dana']) await kachel(page, name).click();
    await page.clock.setSystemTime(await page.evaluate(() => Date.now()) + 900_000);
    await page.clock.runFor(400);
    const ruht = page.locator('.pr-ruht');
    await expect(ruht).toContainText('Runde 3 abgeschlossen');
    await expect(ruht).toContainText(/Der geplante Start um \d\d:\d\d:\d\d ist verstrichen: Runde 4 startest du von Hand\./);
    await pruefeAnsicht(page);
    await page.getByRole('button', { name: 'Runde 4 starten' }).click();
    await expect(kasten).toContainText('Last One Standing · Runde 4 · 1 km');
    await expect(zielschluss(page)).toHaveText(/07:5\d|08:00/);
    await context.setOffline(false);
  });

  test('ohne „Nächste Runde automatisch starten“: Zielschluss von selbst, den Start gibst du; „Rennen beenden“ fragt nach', async ({ page }) => {
    await page.clock.install();
    await bisRennenBereit(page, 'Hofrunde', {
      format: 'Last One Standing', teilnehmer: ['Anna', 'Ben', 'Cleo'],
      aus: ['Start-Countdown', 'Hinweis bei zu schnellen Zeiten', 'Nächste Runde automatisch starten']
    });
    await halteUhrAn(page);
    await starten(page);
    const kasten = page.locator('.pr-uhr');
    await expect(kasten).toContainText('Bis zum Zielschluss');
    await expect(kasten).not.toContainText('dann startet');
    await page.clock.fastForward(300_000);
    await kachel(page, 'Anna').click();
    await kachel(page, 'Ben').click();
    await page.clock.fastForward(181_000);
    await page.clock.runFor(400);
    const ruht = page.locator('.pr-ruht');
    await expect(ruht).toContainText('Runde 1 abgeschlossen');
    await expect(ruht).toContainText('Cleo war beim Zielschluss nicht zurück.');
    await expect(page.getByRole('button', { name: 'Start anhalten' })).toHaveCount(0);
    await page.clock.fastForward(600_000);
    await page.clock.runFor(400);
    await expect(ruht).toContainText('Runde 1 abgeschlossen'); // nichts startet von selbst
    await page.getByRole('button', { name: 'Runde 2 starten' }).click();
    await expect(kasten).toContainText('Last One Standing · Runde 2 · 1 km');
    await page.clock.fastForward(200_000);
    await kachel(page, 'Anna').click();
    await aktion(page, 'Rennen beenden');
    const frage = page.getByRole('alertdialog');
    await expect(frage).toContainText('Ben (02)');
    await frage.getByRole('button', { name: 'Rennen beenden' }).click();
    await expect(page.getByText('Rennen beendet').first()).toBeVisible();
  });
});
