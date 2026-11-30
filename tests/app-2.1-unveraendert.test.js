/*
  app-2.1/ ist die im Rennen getestete Referenz und bleibt unverändert (siehe CLAUDE.md und PLAN.md).
  Dieser Test schlägt an, sobald dort eine Datei geändert, hinzugefügt oder gelöscht wird.
  Nur nach ausdrücklicher Freigabe einer Änderung: node tests/hilfen/pruefsummen.js --schreiben
*/
import fs from 'node:fs';
import { it, expect } from 'vitest';
import { checksums, LIST_FILE } from './hilfen/pruefsummen.js';

it('app-2.1/ ist unverändert (Prüfsummen aller Dateien)', () => {
  expect(checksums()).toEqual(JSON.parse(fs.readFileSync(LIST_FILE, 'utf8')));
});
