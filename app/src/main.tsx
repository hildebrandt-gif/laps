import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { starteMessung } from './app/messung';
import { merkeTonUhr, weckeTon } from './app/ton';

// iPad und iPhone spielen Ton erst nach einer Berührung: bei jedem Tipp aufwecken bzw. wach halten,
// damit Töne auch nach einer Pause ohne Verzögerung kommen
// (Safari gibt den Ton erst beim Loslassen frei, deshalb auch pointerup, touchend, click und Tasten.)
for (const art of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const) window.addEventListener(art, weckeTon, { capture: true, passive: true });
// Im Hintergrund darf die Uhr des Tonausgangs stehen: beim Zurückkommen neu vergleichen und den Ausgang wecken.
document.addEventListener('visibilitychange', () => { merkeTonUhr(); if (document.visibilityState === 'visible') weckeTon(); });

createRoot(document.getElementById('app')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// Reichweitenmessung: nur in der veröffentlichten Fassung, nach dem Aufbau der App und ohne auf etwas zu warten
starteMessung();
