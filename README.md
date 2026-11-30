# LAPS by THISDAY

Offline nutzbare Web-App für Zeitmessung und Wettkampfmanagement (Race Timing & Management) mit klassischen und besonderen Wettkampfformaten wie Pace & Pizza, Last One Standing, Schätzlauf und Spendenlauf.

Privates Projekt, technisch getrennt von THISDAY.

## Aufbau

| Ordner / Datei | Inhalt |
| --- | --- |
| `CLAUDE.md` | Arbeitsregeln für Claude Code |
| `PLAN.md` | Arbeitspakete und Stand |
| `docs/` | Projektsteckbrief, Produktkonzept, Entscheidungen, Rennlogik von 2.1, Technikvorschlag |
| `app-2.1/` | Bisherige App (Version 2.1, Pace & Pizza Run 7.11.2026), Referenz für die Rennlogik. Bleibt unverändert. |
| `tests/` | Automatisierte Tests der Rennlogik von App 2.1 |
| `package.json`, `vitest.config.js` | Testumgebung. Vercel liefert weiterhin nur `app-2.1/` aus. |

## Tests

```bash
npm install
```

```bash
npm test
```

GitHub führt die Tests bei jedem Push automatisch aus. Was sie festhalten, steht in `docs/rennlogik-2.1.md`.

Die neue App entsteht ab Paket 1 in einem eigenen Ordner.
