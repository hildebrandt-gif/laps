# LAPS by THISDAY

Offline nutzbare Web-App für Zeitmessung und Wettkampfmanagement (Race Timing & Management) mit klassischen und besonderen Wettkampfformaten wie Pace & Pizza, Last One Standing, Schätzlauf und Spendenlauf.

Privates Projekt, technisch getrennt von THISDAY.

## Aufbau

| Ordner / Datei | Inhalt |
| --- | --- |
| `CLAUDE.md` | Arbeitsregeln für Claude Code |
| `PLAN.md` | Arbeitspakete und Stand |
| `docs/` | Projektsteckbrief, Produktkonzept, Entscheidungen, Rennlogik von 2.1, Technikwahl |
| `design/` | Design-Dateien des Prototyps und die verbindlichen Änderungen |
| `app/` | Die neue App (TypeScript, React, Vite). `src/rennlogik` Regeln ohne Oberfläche · `src/daten` Datenmodell und Speicher · `src/design` Design-System · `src/texte` alle Texte · `src/ansichten` Screens |
| `app-2.1/` | Bisherige App (Version 2.1, Pace & Pizza Run 7.11.2026), Referenz für die Rennlogik. Bleibt unverändert. |
| `tests/` | Tests der Rennlogik: dieselben Testfälle für App 2.1 und die neue App, dazu die neuen Regeln (`tests/neu/`) |
| `e2e/` | Browser-Tests der neuen App (iPad, Smartphone, Desktop, offline) |

Vercel: Das Projekt „laps“ liefert `app-2.1/` aus, ein zweites Projekt mit Root Directory `app` die neue App (`app/vercel.json`). Im Repository-Stamm darf keine `vercel.json` liegen.

## Befehle

```bash
npm install
```

```bash
npm test
```

```bash
npm run e2e
```

```bash
npm run dev
```

`npm test` prüft die Rennlogik, `npm run e2e` die neue App im Browser, `npm run dev` startet sie zum Ausprobieren. GitHub führt Typprüfung, Tests, Build und Browser-Tests bei jedem Push automatisch aus. Was die Tests festhalten, steht in `docs/rennlogik-2.1.md` und `PLAN.md`.
