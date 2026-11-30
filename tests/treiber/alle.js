/*
  Dieselben Testfälle für beide Apps
  ----------------------------------
  fuerTreiber(...) führt einen Block von Tests zweimal aus: einmal gegen App 2.1 (unverändert, im
  simulierten Browser) und einmal gegen die neue Rennlogik (app/src/rennlogik).

    it      gilt für beide: Die neue Logik muss dasselbe Ergebnis liefern wie 2.1.
    it21    hält nur das Verhalten von 2.1 fest – dort, wo die neue App bewusst abweicht (docs/05)
            oder wo es um die Bedienoberfläche von 2.1 geht.
    itNeu   die neue Regel an derselben Stelle, mit Verweis auf die Entscheidung.
*/
import { describe, it } from 'vitest';
import { openApp as openApp21 } from './app21.js';
import { openApp as openAppNeu } from './neu.ts';

const nichts = () => {};
nichts.each = () => nichts;

export function fuerTreiber(body) {
  describe('App 2.1', () => body({ openApp: openApp21, neu: false, it21: it, itNeu: nichts, describe21: describe, describeNeu: nichts }));
  describe('Neue App', () => body({ openApp: openAppNeu, neu: true, it21: nichts, itNeu: it, describe21: nichts, describeNeu: describe }));
}
