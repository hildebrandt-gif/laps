import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { weckeTon } from './app/ton';

// iPad und iPhone spielen Ton erst nach einer Berührung: bei jedem Tipp aufwecken bzw. wach halten,
// damit Töne auch nach einer Pause ohne Verzögerung kommen
window.addEventListener('pointerdown', weckeTon, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') weckeTon(); });

createRoot(document.getElementById('app')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
